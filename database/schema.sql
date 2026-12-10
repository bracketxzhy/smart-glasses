BEGIN;

CREATE TABLE Users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    age INTEGER,
    gender TEXT,
    introduction TEXT,
    experience TEXT
);

CREATE UNIQUE INDEX ux_users_name
ON Users(name COLLATE NOCASE);

-- One user may own multiple face templates. The canonical vector is stored
-- directly in SQLite; embedding_path is retained only for interoperability
-- with legacy .npy exports.
CREATE TABLE Face_Embeddings (
    face_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    embedding_path TEXT NOT NULL,
    source_image_path TEXT,
    pose_label TEXT,
    embedding_model TEXT NOT NULL DEFAULT 'buffalo_l',
    embedding_dimension INTEGER NOT NULL,
    embedding BLOB,
    is_synthetic INTEGER NOT NULL DEFAULT 0
        CHECK (is_synthetic IN (0, 1)),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE,
    UNIQUE (user_id, embedding_path)
);

CREATE INDEX ix_face_user_id
ON Face_Embeddings(user_id);

CREATE INDEX ix_face_pose_label
ON Face_Embeddings(pose_label);

CREATE TABLE Profile_Facts (
    fact_id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES Users(user_id) ON DELETE CASCADE,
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

CREATE TABLE App_Metadata (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

INSERT INTO App_Metadata(key, value)
VALUES ('schema_version', '3');

CREATE VIEW v_face_templates AS
SELECT
    u.user_id,
    u.name,
    f.face_id,
    f.embedding_path,
    f.source_image_path,
    f.pose_label,
    f.embedding_model,
    f.embedding_dimension,
    f.is_synthetic,
    f.created_at,
    f.updated_at
FROM Users AS u
JOIN Face_Embeddings AS f ON f.user_id = u.user_id;

COMMIT;
