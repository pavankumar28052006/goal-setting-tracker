"""
routes/admin_routes.py — Cycle management, goal unlock, audit logs, exports.
Admins see everything and can override most restrictions.
"""

from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse
from database import get_db
from auth import require_role
from models import CycleCreate
from services.export import build_achievement_report
from datetime import datetime
from bson import ObjectId
import io

router = APIRouter(prefix="/admin", tags=["admin"])


async def _log_audit(db, entity_type, entity_id, action, actor_id, old_val=None, new_val=None):
    await db.audit_logs.insert_one({
        "entity_type": entity_type,
        "entity_id": str(entity_id),
        "action": action,
        "actor_id": str(actor_id),
        "old_value": old_val,
        "new_value": new_val,
        "timestamp": datetime.utcnow(),
    })


# ── Cycles ────────────────────────────────────────────────────────────────────

@router.get("/cycles")
async def list_cycles(current_user=Depends(require_role("admin")), db=Depends(get_db)):
    cycles = []
    async for c in db.cycles.find().sort("year", -1):
        cycles.append({
            "id": str(c["_id"]),
            "name": c.get("name", ""),
            "year": c.get("year"),
            "goal_setting_deadline": c.get("goal_setting_deadline"),
            "quarters": c.get("quarters", []),
            "active": c.get("active", False),
            "created_at": c.get("created_at"),
        })
    return cycles


@router.post("/cycles", status_code=201)
async def create_cycle(
    data: CycleCreate,
    current_user=Depends(require_role("admin")),
    db=Depends(get_db)
):
    # Deactivate all existing cycles first
    await db.cycles.update_many({}, {"$set": {"active": False}})
    
    doc = {
        "name": data.name,
        "year": data.year,
        "goal_setting_deadline": data.goal_setting_deadline,
        "quarters": [q.model_dump() for q in data.quarters],
        "active": True,
        "created_at": datetime.utcnow(),
    }
    result = await db.cycles.insert_one(doc)
    doc["_id"] = result.inserted_id
    await _log_audit(db, "cycle", result.inserted_id, "cycle_created", current_user["_id"], new_val={"name": data.name})
    return {"id": str(result.inserted_id), "message": f"Cycle '{data.name}' created and set as active."}


@router.put("/cycles/{cycle_id}/activate")
async def activate_cycle(
    cycle_id: str,
    current_user=Depends(require_role("admin")),
    db=Depends(get_db)
):
    await db.cycles.update_many({}, {"$set": {"active": False}})
    await db.cycles.update_one({"_id": ObjectId(cycle_id)}, {"$set": {"active": True}})
    return {"message": "Cycle activated."}


# ── Goal Unlock ──────────────────────────────────────────────────────────────

@router.post("/goals/{goal_id}/unlock")
async def unlock_goal(
    goal_id: str,
    reason: str = "Admin unlock",
    current_user=Depends(require_role("admin")),
    db=Depends(get_db)
):
    goal = await db.goals.find_one({"_id": ObjectId(goal_id)})
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    
    await db.goals.update_one(
        {"_id": ObjectId(goal_id)},
        {"$set": {"lock_state": False, "status": "draft", "updated_at": datetime.utcnow()}}
    )
    await _log_audit(
        db, "goal", goal_id, "admin_unlocked",
        current_user["_id"],
        old_val={"lock_state": True, "status": goal.get("status")},
        new_val={"lock_state": False, "status": "draft", "reason": reason}
    )
    
    # Notify the owner
    owner = await db.users.find_one({"_id": goal["owner_id"]})
    if owner:
        await db.notifications.insert_one({
            "user_id": owner["_id"],
            "message": f"Your goal '{goal['title']}' was unlocked by admin. You can now edit it.",
            "type": "goal_unlocked",
            "read": False,
            "created_at": datetime.utcnow(),
        })
    
    return {"message": "Goal unlocked and returned to draft."}


# ── Audit Logs ────────────────────────────────────────────────────────────────

@router.get("/audit-logs")
async def get_audit_logs(
    limit: int = 100,
    entity_type: str = None,
    current_user=Depends(require_role("admin")),
    db=Depends(get_db)
):
    query = {}
    if entity_type:
        query["entity_type"] = entity_type
    
    cursor = db.audit_logs.find(query).sort("timestamp", -1).limit(limit)
    logs = []
    async for log in cursor:
        actor = None
        if log.get("actor_id"):
            try:
                actor = await db.users.find_one({"_id": ObjectId(log["actor_id"])})
            except:
                pass
        logs.append({
            "id": str(log["_id"]),
            "entity_type": log.get("entity_type", ""),
            "entity_id": log.get("entity_id", ""),
            "action": log.get("action", ""),
            "actor_id": log.get("actor_id", ""),
            "actor_name": actor["name"] if actor else "System",
            "actor_role": actor["role"] if actor else "system",
            "old_value": log.get("old_value"),
            "new_value": log.get("new_value"),
            "timestamp": log.get("timestamp"),
        })
    return logs


# ── Reports & Export ─────────────────────────────────────────────────────────

@router.get("/reports/export")
async def export_achievement_report(
    current_user=Depends(require_role("admin")),
    db=Depends(get_db)
):
    """Download planned vs actual CSV for all employees."""
    goals = []
    async for g in db.goals.find({"status": {"$nin": ["draft", "deleted"]}}):
        goals.append(g)
    
    # Build user lookup
    users = {}
    async for u in db.users.find({"role": "employee"}):
        users[str(u["_id"])] = u
    
    checkins = []
    async for ci in db.checkins.find():
        checkins.append(ci)
    
    csv_bytes = build_achievement_report(goals, users, checkins)
    
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=achievement_report.csv"}
    )


@router.get("/dashboard")
async def get_admin_dashboard(current_user=Depends(require_role("admin")), db=Depends(get_db)):
    """High-level completion stats for the admin dashboard."""
    total_employees = await db.users.count_documents({"role": "employee"})
    total_goals = await db.goals.count_documents({"status": {"$ne": "deleted"}})
    approved_goals = await db.goals.count_documents({"status": "approved"})
    pending_goals = await db.goals.count_documents({"status": "pending_approval"})
    draft_goals = await db.goals.count_documents({"status": "draft"})
    
    # Check-in completion by quarter
    checkin_stats = {}
    for q in ["Q1", "Q2", "Q3", "Q4"]:
        count = await db.checkins.count_documents({"quarter": q})
        checkin_stats[q] = count
    
    # Health score distribution
    healthy = await db.goals.count_documents({"health_score": {"$gte": 75}})
    moderate = await db.goals.count_documents({"health_score": {"$gte": 50, "$lt": 75}})
    at_risk = await db.goals.count_documents({"health_score": {"$lt": 50, "$ne": None}})
    
    return {
        "total_employees": total_employees,
        "total_goals": total_goals,
        "goal_breakdown": {
            "approved": approved_goals,
            "pending": pending_goals,
            "draft": draft_goals,
        },
        "checkin_stats": checkin_stats,
        "health_distribution": {
            "healthy": healthy,
            "moderate": moderate,
            "at_risk": at_risk,
        }
    }


# ── User Management ───────────────────────────────────────────────────────────

@router.get("/users")
async def list_users(current_user=Depends(require_role("admin")), db=Depends(get_db)):
    users = []
    async for u in db.users.find().sort("name", 1):
        users.append({
            "id": str(u["_id"]),
            "name": u["name"],
            "email": u["email"],
            "role": u["role"],
            "department": u.get("department"),
            "manager_id": str(u["manager_id"]) if u.get("manager_id") else None,
            "historical_completion_rate": u.get("historical_completion_rate", 0.0),
            "created_at": u.get("created_at"),
        })
    return users


@router.get("/notifications/all")
async def get_all_notifications(current_user=Depends(require_role("admin")), db=Depends(get_db)):
    notifs = []
    async for n in db.notifications.find().sort("created_at", -1).limit(50):
        notifs.append({
            "id": str(n["_id"]),
            "user_id": str(n["user_id"]),
            "message": n.get("message", ""),
            "type": n.get("type", ""),
            "read": n.get("read", False),
            "created_at": n.get("created_at"),
        })
    return notifs
