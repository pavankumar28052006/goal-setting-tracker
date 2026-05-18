"""
database.py — Motor async client setup.
Keeping this simple: one client, one db, accessed via dependency injection.
"""

from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING
import os
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "atomquest_goals")

client: AsyncIOMotorClient = None
db = None


async def connect_db():
    global client, db
    client = AsyncIOMotorClient(MONGO_URI)
    db = client[DB_NAME]
    await create_indexes()
    print(f"Connected to MongoDB: {DB_NAME}")


async def close_db():
    global client
    if client:
        client.close()


async def create_indexes():
    """Create indexes upfront — saves us headaches later with large datasets."""
    await db.users.create_index([("email", ASCENDING)], unique=True)
    await db.goals.create_index([("owner_id", ASCENDING)])
    await db.goals.create_index([("status", ASCENDING)])
    await db.checkins.create_index([("goal_id", ASCENDING), ("quarter", ASCENDING)])
    await db.audit_logs.create_index([("entity_id", ASCENDING), ("timestamp", DESCENDING)])
    await db.notifications.create_index([("user_id", ASCENDING), ("read", ASCENDING)])


def get_db():
    return db
