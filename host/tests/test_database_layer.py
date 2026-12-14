import sqlite3
import tempfile
import unittest
from pathlib import Path

import numpy as np

import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "database"))

import database  # noqa: E402


class DatabaseLayerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.original_base = database.BASE_DIR
        self.original_db = database.DB_PATH
        database.BASE_DIR = self.root
        database.DB_PATH = self.root / "test.db"
        database.initialize_database()

    def tearDown(self):
        database.BASE_DIR = self.original_base
        database.DB_PATH = self.original_db
        self.tmp.cleanup()

    def test_one_person_can_have_multiple_templates(self):
        user_id = database.register_user("Demo User")
        first = np.random.default_rng(1).normal(size=512)
        second = np.random.default_rng(2).normal(size=512)
        database.add_embedding(
            user_id, "front.npy", pose_label="frontal", embedding=first
        )
        database.add_embedding(
            user_id, "side.npy", pose_label="left_profile", embedding=second
        )
        self.assertEqual(len(database.get_user_embeddings(user_id)), 2)
        self.assertEqual(len(database.get_all_known_embeddings()), 2)

    def test_missing_cache_does_not_delete_stored_vector(self):
        user_id = database.register_user("Demo User")
        database.add_embedding(
            user_id,
            "missing.npy",
            embedding=np.random.default_rng(3).normal(size=512),
        )
        database.cleanup_old_data()
        self.assertEqual(len(database.get_user_embeddings(user_id)), 1)

    def test_merge_preserves_profile_and_moves_templates(self):
        target = database.update_user_profile(
            "Canonical", None, None, "canonical profile", None
        )
        source = database.update_user_profile(
            "Alias", 22, None, None, "source experience"
        )
        database.add_embedding(
            source,
            "alias.npy",
            embedding=np.random.default_rng(4).normal(size=512),
        )
        moved = database.merge_users(source, target)
        self.assertEqual(moved, 1)
        profile = database.get_user_profile("Canonical")
        self.assertEqual(profile[1], 22)
        self.assertEqual(profile[3], "canonical profile")
        self.assertEqual(profile[4], "source experience")
        self.assertEqual(len(database.get_user_embeddings(target)), 1)

    def test_backup_uses_sqlite_snapshot_and_is_healthy(self):
        database.register_user("Demo User")
        backup = database.backup_database(self.root / "backup.db")
        self.assertIsNotNone(backup)
        conn = sqlite3.connect(backup)
        try:
            self.assertEqual(
                conn.execute("PRAGMA integrity_check").fetchone()[0], "ok"
            )
            self.assertEqual(
                conn.execute("SELECT COUNT(*) FROM Users").fetchone()[0], 1
            )
        finally:
            conn.close()

    def test_health_check_accepts_valid_schema(self):
        user_id = database.register_user("Demo User")
        database.add_embedding(
            user_id,
            "front.npy",
            embedding=np.random.default_rng(5).normal(size=512),
        )
        report = database.health_check()
        self.assertEqual(report["valid_512d_vectors"], 1)
        self.assertEqual(report["foreign_key_errors"], 0)


if __name__ == "__main__":
    unittest.main()
