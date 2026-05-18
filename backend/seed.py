"""
seed.py — Populates the DB with demo data for all 3 roles.
Run: python seed.py

Creates:
  - Priya Sharma (employee, priya@atomquest.in / demo123)
  - Arjun Nair (manager, arjun@atomquest.in / demo123)
  - Kavitha HR (admin, kavitha@atomquest.in / demo123)
  - A 2026 goal cycle with all quarterly windows
  - Goals for Priya (mix of approved, pending, draft)
  - Check-ins for Q1
  - A shared KPI
  - Audit log history
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import os
from dotenv import load_dotenv
from passlib.context import CryptContext
from jose import jwt

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "atomquest_goals")
SECRET_KEY = os.getenv("SECRET_KEY", "super-secret-change-this")
ALGORITHM = "HS256"

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_pw(pw: str) -> str:
    return pwd_context.hash(pw)


def make_token(user_id: str, role: str) -> str:
    return jwt.encode({"sub": user_id, "role": role}, SECRET_KEY, algorithm=ALGORITHM)


async def seed():
    client = AsyncIOMotorClient(MONGO_URI)
    db = client[DB_NAME]

    print("Clearing existing data...")
    for col in ["users", "goals", "checkins", "shared_goals", "cycles", "audit_logs", "notifications"]:
        await db[col].drop()

    print("Creating users...")

    arjun_id = ObjectId()
    priya_id = ObjectId()
    rahul_id = ObjectId()
    kavitha_id = ObjectId()

    users = [
        {
            "_id": arjun_id,
            "name": "Arjun Nair",
            "email": "arjun@atomquest.in",
            "hashed_password": hash_pw("demo123"),
            "role": "manager",
            "department": "Sales & Revenue",
            "manager_id": None,
            "historical_completion_rate": 0.88,
            "created_at": datetime.utcnow(),
        },
        {
            "_id": priya_id,
            "name": "Priya Sharma",
            "email": "priya@atomquest.in",
            "hashed_password": hash_pw("demo123"),
            "role": "employee",
            "department": "Sales & Revenue",
            "manager_id": arjun_id,
            "historical_completion_rate": 0.74,
            "created_at": datetime.utcnow(),
        },
        {
            "_id": rahul_id,
            "name": "Rahul Verma",
            "email": "rahul@atomquest.in",
            "hashed_password": hash_pw("demo123"),
            "role": "employee",
            "department": "Sales & Revenue",
            "manager_id": arjun_id,
            "historical_completion_rate": 0.55,  # lower — triggers blind spot flags
            "created_at": datetime.utcnow() - timedelta(days=180),
        },
        {
            "_id": kavitha_id,
            "name": "Kavitha HR",
            "email": "kavitha@atomquest.in",
            "hashed_password": hash_pw("demo123"),
            "role": "admin",
            "department": "HR",
            "manager_id": None,
            "historical_completion_rate": 0.92,
            "created_at": datetime.utcnow(),
        },
    ]
    await db.users.insert_many(users)
    print(f"  Created {len(users)} users")

    print("Creating 2026 goal cycle...")
    cycle_id = ObjectId()
    cycle = {
        "_id": cycle_id,
        "name": "FY 2026",
        "year": 2026,
        "goal_setting_deadline": datetime(2026, 5, 1, 23, 59, 0),
        "quarters": [
            {
                "name": "Q1",
                "window_start": datetime(2026, 7, 1, 0, 0, 0),
                "window_end": datetime(2026, 7, 31, 23, 59, 0),
            },
            {
                "name": "Q2",
                "window_start": datetime(2026, 10, 1, 0, 0, 0),
                "window_end": datetime(2026, 10, 31, 23, 59, 0),
            },
            {
                "name": "Q3",
                "window_start": datetime(2027, 1, 1, 0, 0, 0),
                "window_end": datetime(2027, 1, 31, 23, 59, 0),
            },
            {
                "name": "Q4",
                "window_start": datetime(2027, 3, 1, 0, 0, 0),
                "window_end": datetime(2027, 4, 15, 23, 59, 0),
            },
        ],
        "active": True,
        "created_at": datetime.utcnow(),
    }
    await db.cycles.insert_one(cycle)

    print("Creating Priya's goals...")
    g1_id = ObjectId()
    g2_id = ObjectId()
    g3_id = ObjectId()
    g4_id = ObjectId()

    goals = [
        {
            "_id": g1_id,
            "owner_id": priya_id,
            "thrust_area": "Revenue Growth",
            "title": "Achieve ₹40L in new client revenue",
            "description": "Source and close new enterprise accounts in the Pune/Mumbai corridor. Focus on SaaS and fintech verticals.",
            "uom_type": "numeric",
            "target": 4000000,
            "weightage": 35,
            "deadline": None,
            "status": "approved",
            "lock_state": True,
            "approver_id": arjun_id,
            "quarterly_actuals": [
                {"quarter": "Q1", "value": 1100000, "logged_at": datetime.utcnow() - timedelta(days=5)},
            ],
            "health_score": 68,
            "health_reasoning": "Slightly behind — 27.5% done with 40% of the quarter elapsed. Last update was 5 days ago.",
            "rejection_comment": None,
            "created_at": datetime.utcnow() - timedelta(days=45),
            "updated_at": datetime.utcnow() - timedelta(days=5),
        },
        {
            "_id": g2_id,
            "owner_id": priya_id,
            "thrust_area": "Customer Success",
            "title": "Maintain NPS above 72",
            "description": "Run quarterly satisfaction surveys for the top 20 accounts. Act on detractor feedback within 2 weeks.",
            "uom_type": "numeric",
            "target": 72,
            "weightage": 25,
            "deadline": None,
            "status": "approved",
            "lock_state": True,
            "approver_id": arjun_id,
            "quarterly_actuals": [
                {"quarter": "Q1", "value": 78, "logged_at": datetime.utcnow() - timedelta(days=2)},
            ],
            "health_score": 87,
            "health_reasoning": "Ahead of schedule — 108% done, NPS at 78 against target 72. Strong track record on past goals.",
            "rejection_comment": None,
            "created_at": datetime.utcnow() - timedelta(days=45),
            "updated_at": datetime.utcnow() - timedelta(days=2),
        },
        {
            "_id": g3_id,
            "owner_id": priya_id,
            "thrust_area": "Team Development",
            "title": "Complete 3 sales training modules",
            "description": "Finish the Challenger Sale, SPIN Selling, and Value Proposition Design courses on Coursera.",
            "uom_type": "numeric",
            "target": 3,
            "weightage": 20,
            "deadline": datetime(2026, 12, 31),
            "status": "pending_approval",
            "lock_state": False,
            "approver_id": None,
            "quarterly_actuals": [],
            "health_score": None,
            "health_reasoning": None,
            "rejection_comment": None,
            "created_at": datetime.utcnow() - timedelta(days=3),
            "updated_at": datetime.utcnow() - timedelta(days=3),
        },
        {
            "_id": g4_id,
            "owner_id": priya_id,
            "thrust_area": "Process Improvement",
            "title": "Reduce deal cycle time by 15%",
            "description": "Audit current pipeline stages and identify bottlenecks. Implement a standardized follow-up cadence.",
            "uom_type": "percent",
            "target": 15,
            "weightage": 20,
            "deadline": None,
            "status": "rejected",
            "lock_state": False,
            "approver_id": arjun_id,
            "quarterly_actuals": [],
            "health_score": None,
            "health_reasoning": None,
            "rejection_comment": "The target isn't measurable as written. Please define what 'cycle time' means here — days from first contact to close? Add a baseline number.",
            "created_at": datetime.utcnow() - timedelta(days=10),
            "updated_at": datetime.utcnow() - timedelta(days=1),
        },
    ]
    await db.goals.insert_many(goals)

    print("Creating Rahul's goals (for blind spot demo)...")
    r_g1_id = ObjectId()
    rahul_goals = [
        {
            "_id": r_g1_id,
            "owner_id": rahul_id,
            "thrust_area": "Revenue Growth",
            "title": "Close 5 SME accounts in Q1",
            "description": "Target businesses in the 50–200 employee range in Hyderabad and Bangalore.",
            "uom_type": "numeric",
            "target": 5,
            "weightage": 70,  # Concentration risk flag!
            "deadline": None,
            "status": "approved",
            "lock_state": True,
            "approver_id": arjun_id,
            "quarterly_actuals": [],  # Zero progress past 45 days
            "health_score": 22,
            "health_reasoning": "Falling behind — 0% done with significant time elapsed. No update in 60 days — that's pulling the score down.",
            "rejection_comment": None,
            "created_at": datetime.utcnow() - timedelta(days=60),
            "updated_at": datetime.utcnow() - timedelta(days=60),
        },
    ]
    await db.goals.insert_many(rahul_goals)

    print("Creating check-ins...")
    checkins = [
        {
            "goal_id": g1_id,
            "employee_id": priya_id,
            "quarter": "Q1",
            "actual_value": 1100000,
            "status": "on_track",
            "note": "Closed two accounts in April. Pipeline looks good for the next two months.",
            "manager_comment": "Good start, Priya. Push the Infosys deal before June.",
            "created_at": datetime.utcnow() - timedelta(days=5),
        },
        {
            "goal_id": g2_id,
            "employee_id": priya_id,
            "quarter": "Q1",
            "actual_value": 78,
            "status": "on_track",
            "note": "Ran the April survey. Detractor from TechMahindra resolved.",
            "manager_comment": None,
            "created_at": datetime.utcnow() - timedelta(days=2),
        },
    ]
    await db.checkins.insert_many(checkins)

    print("Creating shared goal...")
    shared_goal_id = ObjectId()
    await db.shared_goals.insert_one({
        "_id": shared_goal_id,
        "title": "Team Sales Target: ₹1.5Cr",
        "description": "Combined new business revenue target for the Sales & Revenue team — FY2026.",
        "thrust_area": "Revenue Growth",
        "uom_type": "numeric",
        "target": 15000000,
        "primary_owner_id": priya_id,
        "manager_id": arjun_id,
        "recipients": [
            {"employee_id": priya_id, "weightage": 30},
            {"employee_id": rahul_id, "weightage": 30},
        ],
        "aggregated_achievement": 1100000,
        "created_at": datetime.utcnow() - timedelta(days=45),
    })

    print("Creating audit logs...")
    audit_logs = [
        {
            "entity_type": "goal",
            "entity_id": str(g1_id),
            "action": "created",
            "actor_id": str(priya_id),
            "old_value": None,
            "new_value": {"title": "Achieve ₹40L in new client revenue"},
            "timestamp": datetime.utcnow() - timedelta(days=45),
        },
        {
            "entity_type": "goal",
            "entity_id": str(g1_id),
            "action": "submitted_for_approval",
            "actor_id": str(priya_id),
            "old_value": {"status": "draft"},
            "new_value": {"status": "pending_approval"},
            "timestamp": datetime.utcnow() - timedelta(days=40),
        },
        {
            "entity_type": "goal",
            "entity_id": str(g1_id),
            "action": "goal_approved",
            "actor_id": str(arjun_id),
            "old_value": {"status": "pending_approval"},
            "new_value": {"status": "approved", "comment": None},
            "timestamp": datetime.utcnow() - timedelta(days=38),
        },
        {
            "entity_type": "goal",
            "entity_id": str(g4_id),
            "action": "created",
            "actor_id": str(priya_id),
            "old_value": None,
            "new_value": {"title": "Reduce deal cycle time by 15%"},
            "timestamp": datetime.utcnow() - timedelta(days=10),
        },
        {
            "entity_type": "goal",
            "entity_id": str(g4_id),
            "action": "submitted_for_approval",
            "actor_id": str(priya_id),
            "old_value": {"status": "draft"},
            "new_value": {"status": "pending_approval"},
            "timestamp": datetime.utcnow() - timedelta(days=8),
        },
        {
            "entity_type": "goal",
            "entity_id": str(g4_id),
            "action": "goal_rejected",
            "actor_id": str(arjun_id),
            "old_value": {"status": "pending_approval"},
            "new_value": {"status": "rejected", "comment": "Not measurable as written."},
            "timestamp": datetime.utcnow() - timedelta(days=1),
        },
    ]
    await db.audit_logs.insert_many(audit_logs)

    print("Creating notifications...")
    notifications = [
        {
            "user_id": priya_id,
            "message": "Your goal 'Achieve ₹40L in new client revenue' was approved by Arjun Nair.",
            "type": "goal_approved",
            "read": True,
            "created_at": datetime.utcnow() - timedelta(days=38),
        },
        {
            "user_id": priya_id,
            "message": "'Reduce deal cycle time by 15%' was returned for rework: The target isn't measurable as written.",
            "type": "goal_rejected",
            "read": False,
            "created_at": datetime.utcnow() - timedelta(days=1),
        },
        {
            "user_id": arjun_id,
            "message": "Priya Sharma submitted 'Complete 3 sales training modules' for your review.",
            "type": "goal_submitted",
            "read": False,
            "created_at": datetime.utcnow() - timedelta(days=3),
        },
    ]
    await db.notifications.insert_many(notifications)

    print("\nSeeding complete!")
    print("\n--- Demo Login Credentials ---")
    print("Employee: priya@atomquest.in / demo123")
    print("Manager:  arjun@atomquest.in / demo123")
    print("Admin:    kavitha@atomquest.in / demo123")
    
    # Print demo tokens for the role switcher
    priya_token = make_token(str(priya_id), "employee")
    arjun_token = make_token(str(arjun_id), "manager")
    kavitha_token = make_token(str(kavitha_id), "admin")
    
    print("\n--- Pre-generated Demo Tokens (for role switcher) ---")
    print(f"PRIYA:   {priya_token[:60]}...")
    print(f"ARJUN:   {arjun_token[:60]}...")
    print(f"KAVITHA: {kavitha_token[:60]}...")
    
    client.close()


if __name__ == "__main__":
    asyncio.run(seed())
