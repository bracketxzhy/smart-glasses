"""Build a deterministic, fictional database for development and tests."""

from pathlib import Path

import numpy as np

import database


DEMO_PEOPLE = [
    (
        "示例人物甲",
        {
            "age": 20,
            "gender": "未指定",
            "introduction": "虚构的课程演示人物。\n研究方向：离线视觉系统",
            "experience": "无真实个人经历",
        },
        [
            ("frontal", 11),
            ("left_profile", 12),
        ],
    ),
    (
        "示例人物乙",
        {
            "age": 21,
            "gender": "未指定",
            "introduction": "虚构的测试人物，仅用于软件演示。",
            "experience": "无真实个人经历",
        },
        [("frontal", 21)],
    ),
]


def main():
    database.DB_PATH = database.BASE_DIR / "demo_smart_glasses.db"
    database.DB_PATH.unlink(missing_ok=True)
    database.initialize_database()

    for index, (name, profile, poses) in enumerate(DEMO_PEOPLE, start=1):
        user_id = database.update_user_profile(
            name,
            profile["age"],
            profile["gender"],
            profile["introduction"],
            profile["experience"],
        )
        for pose, seed in poses:
            rng = np.random.default_rng(seed)
            vector = rng.normal(size=512).astype(np.float32)
            database.add_embedding(
                user_id,
                f"demo_embeddings/{index}_{pose}.npy",
                source_image_path=f"demo_images/{index}_{pose}.jpg",
                pose_label=pose,
                embedding_model="demo_random_vector",
                embedding=vector,
            )

    with database.database_connection() as conn:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        conn.execute("VACUUM")
    print(database.health_check())


if __name__ == "__main__":
    main()
