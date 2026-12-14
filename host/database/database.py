"""SQLite data layer for offline Smart Glasses profiles and face templates.

The database stores normalized 512D vectors directly as float32 BLOBs. One
person may own several templates (frontal, profile, or validated synthetic
views). Legacy .npy paths are metadata only; cleanup never deletes a valid
vector merely because its cache file is absent.
"""

import argparse
import json
import os
import shutil
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

import numpy as np


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "smart_glasses.db"
SCHEMA_VERSION = 3
EMBEDDING_DIMENSION = 512


def _connect(path=None):
    conn = sqlite3.connect(str(path or DB_PATH), timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


@contextmanager
def database_connection(path=None):
    conn = _connect(path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _table_columns(conn, table):
    return {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}


def _table_exists(conn, table):
    return conn.execute(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
        (table,),
    ).fetchone() is not None


def _schema_needs_upgrade(conn):
    if not _table_exists(conn, "Users") or not _table_exists(
        conn, "Face_Embeddings"
    ):
        return True
    user_columns = _table_columns(conn, "Users")
    face_columns = _table_columns(conn, "Face_Embeddings")
    return not {
        "age",
        "gender",
        "introduction",
        "experience",
    }.issubset(user_columns) or not {
        "source_image_path",
        "pose_label",
        "embedding_model",
        "embedding_dimension",
        "embedding",
        "is_synthetic",
        "updated_at",
    }.issubset(face_columns)


def backup_database(destination=None):
    """Create a transactionally consistent backup using SQLite's backup API."""
    if not DB_PATH.exists():
        return None
    if destination is None:
        backup_dir = BASE_DIR / "backups"
        backup_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
        destination = backup_dir / f"smart_glasses_{stamp}.db"
    destination = Path(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    source = _connect()
    target = sqlite3.connect(str(destination))
    try:
        source.backup(target)
    finally:
        target.close()
        source.close()
    check = sqlite3.connect(str(destination))
    try:
        result = check.execute("PRAGMA integrity_check").fetchone()[0]
    finally:
        check.close()
    if result != "ok":
        destination.unlink(missing_ok=True)
        raise RuntimeError(f"Backup integrity check failed: {result}")
    return destination


def initialize_database(path=None):
    """Create or migrate a database while preserving existing records."""
    path = Path(path or DB_PATH)
    backup_path = None
    if path.exists():
        conn = sqlite3.connect(str(path))
        try:
            if _schema_needs_upgrade(conn):
                backup_dir = path.parent / "backups"
                backup_dir.mkdir(parents=True, exist_ok=True)
                backup_path = backup_dir / (
                    f"{path.stem}_before_migration_"
                    f"{datetime.now():%Y%m%d_%H%M%S_%f}.db"
                )
                target = sqlite3.connect(str(backup_path))
                try:
                    conn.backup(target)
                finally:
                    target.close()
        finally:
            conn.close()

    with database_connection(path) as conn:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.execute("PRAGMA synchronous = NORMAL")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS Users (
                user_id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                age INTEGER,
                gender TEXT,
                introduction TEXT,
                experience TEXT
            );

            CREATE TABLE IF NOT EXISTS Face_Embeddings (
                face_id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                embedding_path TEXT NOT NULL,
                source_image_path TEXT,
                pose_label TEXT,
                embedding_model TEXT NOT NULL DEFAULT 'buffalo_l',
                embedding_dimension INTEGER,
                embedding BLOB,
                is_synthetic INTEGER NOT NULL DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME,
                FOREIGN KEY (user_id) REFERENCES Users(user_id)
                    ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS Profile_Facts (
                fact_id INTEGER PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES Users(user_id)
                    ON DELETE CASCADE,
                category TEXT NOT NULL,
                field TEXT NOT NULL,
                value TEXT NOT NULL,
                source_title TEXT NOT NULL,
                source_url TEXT NOT NULL,
                source_type TEXT NOT NULL,
                checked_on TEXT NOT NULL,
                note TEXT NOT NULL,
                UNIQUE(user_id, category, field, value, source_url)
            );
            """
        )
        for column, data_type in {
            "age": "INTEGER",
            "gender": "TEXT",
            "introduction": "TEXT",
            "experience": "TEXT",
        }.items():
            if column not in _table_columns(conn, "Users"):
                conn.execute(
                    f"ALTER TABLE Users ADD COLUMN {column} {data_type}"
                )
        for column, data_type in {
            "source_image_path": "TEXT",
            "pose_label": "TEXT",
            "embedding_model": "TEXT",
            "embedding_dimension": "INTEGER",
            "embedding": "BLOB",
            "is_synthetic": "INTEGER NOT NULL DEFAULT 0",
            "updated_at": "DATETIME",
        }.items():
            if column not in _table_columns(conn, "Face_Embeddings"):
                conn.execute(
                    f"ALTER TABLE Face_Embeddings ADD COLUMN "
                    f"{column} {data_type}"
                )

        conn.execute(
            """
            UPDATE Face_Embeddings
            SET pose_label = COALESCE(pose_label, 'frontal_legacy'),
                embedding_model = COALESCE(embedding_model, 'buffalo_l'),
                embedding_dimension = COALESCE(
                    embedding_dimension, 512
                ),
                updated_at = COALESCE(
                    updated_at, created_at, CURRENT_TIMESTAMP
                )
            """
        )
        pending = conn.execute(
            """
            SELECT face_id, embedding_path FROM Face_Embeddings
            WHERE embedding IS NULL
            """
        ).fetchall()
        for row in pending:
            cache = path.parent / row["embedding_path"]
            if not cache.exists():
                continue
            try:
                vector = np.load(cache).astype(np.float32).reshape(-1)
            except Exception:
                continue
            if vector.size != EMBEDDING_DIMENSION:
                continue
            norm = np.linalg.norm(vector)
            if norm < 1e-10:
                continue
            vector /= norm
            conn.execute(
                """
                UPDATE Face_Embeddings
                SET embedding = ?, embedding_dimension = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE face_id = ?
                """,
                (sqlite3.Binary(vector.tobytes()), vector.size, row["face_id"]),
            )

        conn.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS ux_users_name "
            "ON Users(name COLLATE NOCASE)"
        )
        conn.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS ux_face_user_path "
            "ON Face_Embeddings(user_id, embedding_path)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS ix_face_user_id "
            "ON Face_Embeddings(user_id)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS ix_face_pose_label "
            "ON Face_Embeddings(pose_label)"
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS App_Metadata (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            INSERT INTO App_Metadata(key, value)
            VALUES ('schema_version', ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (str(SCHEMA_VERSION),),
        )
        conn.execute(
            """
            CREATE VIEW IF NOT EXISTS v_face_templates AS
            SELECT u.user_id, u.name, f.face_id, f.embedding_path,
                   f.source_image_path, f.pose_label, f.embedding_model,
                   f.embedding_dimension, f.is_synthetic,
                   f.created_at, f.updated_at
            FROM Users AS u
            JOIN Face_Embeddings AS f ON f.user_id = u.user_id
            """
        )
        conn.execute(
            """
            CREATE VIEW IF NOT EXISTS v_person_profiles AS
            SELECT user_id, name, age, gender, introduction,
                   experience, created_at
            FROM Users
            """
        )
    return backup_path


def _normalized_vector(embedding):
    vector = np.asarray(embedding, dtype=np.float32).reshape(-1)
    if vector.size != EMBEDDING_DIMENSION:
        raise ValueError(
            f"Expected {EMBEDDING_DIMENSION}D embedding, "
            f"got {vector.shape}"
        )
    norm = np.linalg.norm(vector)
    if norm < 1e-10:
        raise ValueError("Embedding cannot be a zero vector")
    return vector / norm


def _relative_path(path):
    if path is None:
        return None
    path = Path(path)
    if path.is_absolute():
        path = path.resolve().relative_to(BASE_DIR.resolve())
    return path.as_posix()


def register_user(name):
    name = name.strip()
    if not name:
        raise ValueError("User name cannot be empty")
    with database_connection() as conn:
        conn.execute(
            "INSERT INTO Users(name) VALUES (?) "
            "ON CONFLICT(name COLLATE NOCASE) DO NOTHING",
            (name,),
        )
        row = conn.execute(
            "SELECT user_id FROM Users "
            "WHERE name = ? COLLATE NOCASE",
            (name,),
        ).fetchone()
    return row["user_id"]


def get_users():
    with database_connection() as conn:
        return conn.execute(
            "SELECT * FROM Users ORDER BY user_id"
        ).fetchall()


def get_user_by_name(name):
    with database_connection() as conn:
        return conn.execute(
            "SELECT * FROM Users WHERE name = ? COLLATE NOCASE",
            (name,),
        ).fetchone()


def get_user_id(name):
    user = get_user_by_name(name)
    return None if user is None else user["user_id"]


def get_user_record(user_id):
    with database_connection() as conn:
        row = conn.execute(
            "SELECT * FROM Users WHERE user_id = ?", (user_id,)
        ).fetchone()
    return None if row is None else dict(row)


def update_user_profile(name, age, gender, introduction, experience):
    user_id = register_user(name)
    with database_connection() as conn:
        conn.execute(
            """
            UPDATE Users
            SET age = ?, gender = ?, introduction = ?, experience = ?
            WHERE user_id = ?
            """,
            (age, gender, introduction, experience, user_id),
        )
    return user_id


def get_user_profile(name):
    user = get_user_by_name(name)
    if user is None:
        return None
    return (
        user["name"],
        user["age"],
        user["gender"],
        user["introduction"],
        user["experience"],
    )


def get_user_embeddings(user_id):
    with database_connection() as conn:
        rows = conn.execute(
            "SELECT embedding_path FROM Face_Embeddings "
            "WHERE user_id = ? ORDER BY face_id",
            (user_id,),
        ).fetchall()
    return [row["embedding_path"] for row in rows]


def get_templates_for_user(user_id):
    with database_connection() as conn:
        rows = conn.execute(
            """
            SELECT face_id, embedding_path, source_image_path,
                   pose_label, embedding_model, embedding_dimension,
                   is_synthetic, created_at, updated_at
            FROM Face_Embeddings
            WHERE user_id = ?
            ORDER BY face_id
            """,
            (user_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def add_embedding(
    user_id,
    embedding_path,
    source_image_path=None,
    pose_label=None,
    embedding_model="buffalo_l",
    embedding_dimension=None,
    embedding=None,
    is_synthetic=False,
):
    embedding_path = _relative_path(embedding_path)
    source_image_path = _relative_path(source_image_path)
    vector = None
    if embedding is not None:
        vector = _normalized_vector(embedding)
        embedding_dimension = vector.size
    elif embedding_dimension is None:
        embedding_dimension = EMBEDDING_DIMENSION

    with database_connection() as conn:
        conn.execute(
            """
            INSERT INTO Face_Embeddings (
                user_id, embedding_path, source_image_path,
                pose_label, embedding_model, embedding_dimension,
                embedding, is_synthetic, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id, embedding_path) DO UPDATE SET
                source_image_path = excluded.source_image_path,
                pose_label = excluded.pose_label,
                embedding_model = excluded.embedding_model,
                embedding_dimension = excluded.embedding_dimension,
                embedding = excluded.embedding,
                is_synthetic = excluded.is_synthetic,
                updated_at = CURRENT_TIMESTAMP
            """,
            (
                user_id,
                embedding_path,
                source_image_path,
                pose_label,
                embedding_model,
                embedding_dimension,
                (
                    sqlite3.Binary(vector.tobytes())
                    if vector is not None
                    else None
                ),
                int(bool(is_synthetic)),
            ),
        )
        row = conn.execute(
            """
            SELECT face_id FROM Face_Embeddings
            WHERE user_id = ? AND embedding_path = ?
            """,
            (user_id, embedding_path),
        ).fetchone()
    return row["face_id"]


def get_embedding_records():
    with database_connection() as conn:
        return conn.execute(
            """
            SELECT u.user_id, u.name, f.face_id, f.embedding_path,
                   f.source_image_path, f.pose_label,
                   f.embedding_model, f.embedding_dimension,
                   f.embedding, f.is_synthetic,
                   f.created_at, f.updated_at
            FROM Users AS u
            JOIN Face_Embeddings AS f ON f.user_id = u.user_id
            ORDER BY u.name, f.face_id
            """
        ).fetchall()


def get_all_known_embeddings():
    known = []
    for record in get_embedding_records():
        if record["embedding"] is None:
            print("Template has no stored vector:", record["embedding_path"])
            continue
        vector = np.frombuffer(
            record["embedding"], dtype=np.float32
        ).reshape(-1)
        if vector.size != EMBEDDING_DIMENSION:
            print(
                "Skipped non-512D embedding:",
                record["embedding_path"],
                vector.shape,
            )
            continue
        norm = np.linalg.norm(vector)
        if norm < 1e-10:
            continue
        known.append((record["name"], vector / norm))
    return known


def find_matching_embedding(user_id, embedding, atol=1e-6):
    candidate = np.asarray(embedding, dtype=np.float32).reshape(-1)
    with database_connection() as conn:
        rows = conn.execute(
            """
            SELECT embedding_path, embedding FROM Face_Embeddings
            WHERE user_id = ? ORDER BY face_id
            """,
            (user_id,),
        ).fetchall()
    for row in rows:
        if row["embedding"] is None:
            continue
        existing = np.frombuffer(
            row["embedding"], dtype=np.float32
        ).reshape(-1)
        if existing.shape == candidate.shape and np.allclose(
            existing, candidate, atol=atol, rtol=0
        ):
            return row["embedding_path"]
    return None


def merge_users(source_user_id, target_user_id):
    """Merge non-empty profile fields, move templates, remove duplicate."""
    if source_user_id == target_user_id:
        return 0
    with database_connection() as conn:
        source = conn.execute(
            "SELECT * FROM Users WHERE user_id = ?",
            (source_user_id,),
        ).fetchone()
        target = conn.execute(
            "SELECT * FROM Users WHERE user_id = ?",
            (target_user_id,),
        ).fetchone()
        if source is None or target is None:
            raise ValueError("Both source and target users must exist")
        merged_profile = {}
        for column in ("age", "gender", "introduction", "experience"):
            merged_profile[column] = (
                target[column]
                if target[column] not in (None, "")
                else source[column]
            )
        conn.execute(
            """
            UPDATE Users
            SET age = ?, gender = ?, introduction = ?, experience = ?
            WHERE user_id = ?
            """,
            (
                merged_profile["age"],
                merged_profile["gender"],
                merged_profile["introduction"],
                merged_profile["experience"],
                target_user_id,
            ),
        )
        conn.execute(
            """
            UPDATE OR IGNORE Profile_Facts
            SET user_id = ?
            WHERE user_id = ?
            """,
            (target_user_id, source_user_id),
        )
        conn.execute(
            "DELETE FROM Profile_Facts WHERE user_id = ?",
            (source_user_id,),
        )
        moved = conn.execute(
            """
            UPDATE OR IGNORE Face_Embeddings
            SET user_id = ?
            WHERE user_id = ?
            """,
            (target_user_id, source_user_id),
        ).rowcount
        conn.execute(
            "DELETE FROM Face_Embeddings WHERE user_id = ?",
            (source_user_id,),
        )
        conn.execute(
            "DELETE FROM Users WHERE user_id = ?", (source_user_id,)
        )
    return moved


def import_profiles_from_json():
    file_path = BASE_DIR / "profiles.json"
    profiles = json.loads(file_path.read_text(encoding="utf-8"))
    for person in profiles:
        update_user_profile(
            person["name"],
            person.get("age"),
            person.get("gender"),
            person.get("introduction"),
            person.get("experience"),
        )
    print("Profile import completed:", len(profiles), "records")


def cleanup_old_data():
    """Remove only templates that have neither a BLOB nor a legacy cache."""
    deleted = 0
    with database_connection() as conn:
        rows = conn.execute(
            """
            SELECT face_id, embedding_path, embedding
            FROM Face_Embeddings
            """
        ).fetchall()
        for row in rows:
            cache_exists = (BASE_DIR / row["embedding_path"]).exists()
            if row["embedding"] is None and not cache_exists:
                conn.execute(
                    "DELETE FROM Face_Embeddings WHERE face_id = ?",
                    (row["face_id"],),
                )
                deleted += 1
    print("Removed unrecoverable embedding rows:", deleted)


def health_check(path=None):
    path = Path(path or DB_PATH)
    if not path.is_file():
        raise FileNotFoundError(path)
    conn = sqlite3.connect(str(path))
    try:
        integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
        foreign_keys = conn.execute("PRAGMA foreign_key_check").fetchall()
        users = conn.execute("SELECT COUNT(*) FROM Users").fetchone()[0]
        templates = conn.execute(
            "SELECT COUNT(*) FROM Face_Embeddings"
        ).fetchone()[0]
        vectors = conn.execute(
            """
            SELECT COUNT(*) FROM Face_Embeddings
            WHERE embedding IS NOT NULL
              AND length(embedding) = 2048
            """
        ).fetchone()[0]
        orphan_templates = conn.execute(
            """
            SELECT COUNT(*) FROM Face_Embeddings AS f
            LEFT JOIN Users AS u ON u.user_id = f.user_id
            WHERE u.user_id IS NULL
            """
        ).fetchone()[0]
    finally:
        conn.close()
    report = {
        "database": str(path),
        "integrity": integrity,
        "foreign_key_errors": len(foreign_keys),
        "users": users,
        "templates": templates,
        "valid_512d_vectors": vectors,
        "orphan_templates": orphan_templates,
        "schema_version": SCHEMA_VERSION,
    }
    if (
        integrity != "ok"
        or foreign_keys
        or orphan_templates
        or vectors != templates
    ):
        raise RuntimeError(json.dumps(report, ensure_ascii=False))
    return report


def database_summary():
    with database_connection() as conn:
        users = conn.execute("SELECT COUNT(*) FROM Users").fetchone()[0]
        templates = conn.execute(
            "SELECT COUNT(*) FROM Face_Embeddings"
        ).fetchone()[0]
        without = conn.execute(
            """
            SELECT u.user_id, u.name FROM Users AS u
            WHERE NOT EXISTS (
                SELECT 1 FROM Face_Embeddings AS f
                WHERE f.user_id = u.user_id
            )
            ORDER BY u.user_id
            """
        ).fetchall()
        poses = conn.execute(
            """
            SELECT COALESCE(pose_label, 'unknown'), COUNT(*)
            FROM Face_Embeddings
            GROUP BY COALESCE(pose_label, 'unknown')
            ORDER BY 1
            """
        ).fetchall()
        synthetic = conn.execute(
            """
            SELECT COUNT(*) FROM Face_Embeddings
            WHERE is_synthetic = 1
            """
        ).fetchone()[0]
    print("Database:", DB_PATH)
    print("Users:", users)
    print("Face templates:", templates)
    print("Users without templates:", [tuple(row) for row in without])
    print("Pose distribution:", [tuple(row) for row in poses])
    print("Synthetic templates:", synthetic)


def main():
    parser = argparse.ArgumentParser(
        description="Smart Glasses SQLite database tools"
    )
    parser.add_argument(
        "command",
        nargs="?",
        default="init",
        choices=[
            "init",
            "summary",
            "health",
            "backup",
            "import-profiles",
            "cleanup",
            "merge",
        ],
    )
    parser.add_argument("--source-id", type=int)
    parser.add_argument("--target-id", type=int)
    parser.add_argument("--output")
    args = parser.parse_args()

    backup = initialize_database()
    if backup:
        print("Migration backup:", backup)
    if args.command in {"init", "import-profiles"}:
        import_profiles_from_json()
    elif args.command == "cleanup":
        cleanup_old_data()
    elif args.command == "backup":
        print("Backup:", backup_database(args.output))
    elif args.command == "health":
        print(
            json.dumps(
                health_check(), ensure_ascii=False, indent=2
            )
        )
    elif args.command == "merge":
        if args.source_id is None or args.target_id is None:
            parser.error("merge requires --source-id and --target-id")
        moved = merge_users(args.source_id, args.target_id)
        print("Merged users; moved templates:", moved)
    database_summary()


if __name__ == "__main__":
    main()
