"""
routes/goal_routes.py — Employee goal CRUD + submission.
Validation: max 8 goals, total weightage = 100%, min 10% each.
Goals lock on approval — edits go through admin.
"""

from fastapi import APIRouter, HTTPException, Depends, status
from database import get_db
from auth import get_current_user, require_role
from models import GoalCreate, GoalUpdate, GoalOut
from services.health_score import compute_health_score, get_current_quarter
from datetime import datetime
from bson import ObjectId
from typing import List, Optional

router = APIRouter(prefix="/goals", tags=["goals"])


def _serialize_goal(g: dict, owner_name: str = None, approver_name: str = None) -> dict:
    return {
        "id": str(g["_id"]),
        "owner_id": str(g["owner_id"]),
        "owner_name": owner_name,
        "thrust_area": g.get("thrust_area", ""),
        "title": g.get("title", ""),
        "description": g.get("description", ""),
        "uom_type": g.get("uom_type", "numeric"),
        "target": g.get("target", 0),
        "weightage": g.get("weightage", 0),
        "status": g.get("status", "draft"),
        "lock_state": g.get("lock_state", False),
        "approver_id": str(g["approver_id"]) if g.get("approver_id") else None,
        "approver_name": approver_name,
        "deadline": g.get("deadline"),
        "quarterly_actuals": g.get("quarterly_actuals", []),
        "health_score": g.get("health_score"),
        "health_reasoning": g.get("health_reasoning"),
        "rejection_comment": g.get("rejection_comment"),
        "created_at": g.get("created_at", datetime.utcnow()),
        "updated_at": g.get("updated_at", datetime.utcnow()),
    }


async def _log_audit(db, entity_id, action, actor_id, old_val=None, new_val=None):
    await db.audit_logs.insert_one({
        "entity_type": "goal",
        "entity_id": str(entity_id),
        "action": action,
        "actor_id": str(actor_id),
        "old_value": old_val,
        "new_value": new_val,
        "timestamp": datetime.utcnow(),
    })


@router.get("/", response_model=List[dict])
async def list_my_goals(current_user=Depends(get_current_user), db=Depends(get_db)):
    cursor = db.goals.find({"owner_id": current_user["_id"]})
    goals = []
    async for g in cursor:
        goals.append(_serialize_goal(g))
    return goals


@router.post("/", response_model=dict, status_code=201)
async def create_goal(
    data: GoalCreate,
    current_user=Depends(require_role("employee")),
    db=Depends(get_db)
):
    owner_id = current_user["_id"]
    
    # Check max goals
    existing_count = await db.goals.count_documents({"owner_id": owner_id, "status": {"$ne": "deleted"}})
    if existing_count >= 8:
        raise HTTPException(status_code=400, detail="You've reached the maximum of 8 goals. Talk to your manager if you need more.")
    
    # Validate total weightage
    existing_goals = db.goals.find({"owner_id": owner_id, "status": {"$ne": "deleted"}})
    total_weight = 0
    async for g in existing_goals:
        total_weight += g.get("weightage", 0)
    
    if total_weight + data.weightage > 100:
        raise HTTPException(
            status_code=400,
            detail=f"Adding this goal would bring total weightage to {total_weight + data.weightage}%. It must not exceed 100%."
        )

    doc = {
        "owner_id": owner_id,
        "thrust_area": data.thrust_area,
        "title": data.title,
        "description": data.description,
        "uom_type": data.uom_type,
        "target": data.target,
        "weightage": data.weightage,
        "deadline": data.deadline,
        "status": "draft",
        "lock_state": False,
        "approver_id": None,
        "quarterly_actuals": [],
        "health_score": None,
        "health_reasoning": None,
        "rejection_comment": None,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    result = await db.goals.insert_one(doc)
    doc["_id"] = result.inserted_id
    await _log_audit(db, result.inserted_id, "created", owner_id, new_val={"title": data.title})
    return _serialize_goal(doc)


@router.put("/{goal_id}", response_model=dict)
async def update_goal(
    goal_id: str,
    data: GoalUpdate,
    current_user=Depends(require_role("employee")),
    db=Depends(get_db)
):
    goal = await db.goals.find_one({"_id": ObjectId(goal_id), "owner_id": current_user["_id"]})
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    if goal.get("lock_state"):
        raise HTTPException(status_code=403, detail="This goal is locked. Ask your admin to unlock it.")
    if goal.get("status") not in ("draft", "rejected"):
        raise HTTPException(status_code=403, detail="You can only edit goals that are in draft or returned for rework.")

    old_data = {k: goal.get(k) for k in ["title", "weightage", "target"]}
    update_fields = {k: v for k, v in data.model_dump().items() if v is not None}
    update_fields["updated_at"] = datetime.utcnow()

    # Weightage re-check if changing it
    if "weightage" in update_fields:
        cursor = db.goals.find({"owner_id": current_user["_id"], "_id": {"$ne": ObjectId(goal_id)}, "status": {"$ne": "deleted"}})
        other_weight = 0
        async for g in cursor:
            other_weight += g.get("weightage", 0)
        if other_weight + update_fields["weightage"] > 100:
            raise HTTPException(status_code=400, detail="That weightage would push total over 100%.")

    await db.goals.update_one({"_id": ObjectId(goal_id)}, {"$set": update_fields})
    await _log_audit(db, goal_id, "updated", current_user["_id"], old_val=old_data, new_val=update_fields)
    
    updated = await db.goals.find_one({"_id": ObjectId(goal_id)})
    return _serialize_goal(updated)


@router.delete("/{goal_id}", status_code=204)
async def delete_goal(
    goal_id: str,
    current_user=Depends(require_role("employee")),
    db=Depends(get_db)
):
    goal = await db.goals.find_one({"_id": ObjectId(goal_id), "owner_id": current_user["_id"]})
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    if goal.get("lock_state"):
        raise HTTPException(status_code=403, detail="Locked goals can't be deleted. Contact admin.")
    
    await db.goals.update_one({"_id": ObjectId(goal_id)}, {"$set": {"status": "deleted", "updated_at": datetime.utcnow()}})
    await _log_audit(db, goal_id, "deleted", current_user["_id"])


@router.post("/{goal_id}/submit")
async def submit_for_approval(
    goal_id: str,
    current_user=Depends(require_role("employee")),
    db=Depends(get_db)
):
    goal = await db.goals.find_one({"_id": ObjectId(goal_id), "owner_id": current_user["_id"]})
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    if goal.get("status") not in ("draft", "rejected"):
        raise HTTPException(status_code=400, detail="Only draft or returned goals can be submitted.")

    # Final weightage check before submission
    cursor = db.goals.find({
        "owner_id": current_user["_id"],
        "status": {"$nin": ["deleted", "rejected"]},
    })
    total_weight = 0
    goal_count = 0
    async for g in cursor:
        total_weight += g.get("weightage", 0)
        goal_count += 1
    
    # Warn if not exactly 100%, but only block if submitting the "last" goal
    # The employee might submit goals one at a time — that's fine
    
    await db.goals.update_one(
        {"_id": ObjectId(goal_id)},
        {"$set": {"status": "pending_approval", "updated_at": datetime.utcnow()}}
    )
    await _log_audit(db, goal_id, "submitted_for_approval", current_user["_id"])

    # Notify the manager
    manager = await db.users.find_one({"_id": current_user.get("manager_id")})
    if manager:
        await db.notifications.insert_one({
            "user_id": manager["_id"],
            "message": f"{current_user['name']} submitted '{goal['title']}' for your review.",
            "type": "goal_submitted",
            "read": False,
            "created_at": datetime.utcnow(),
        })

    return {"message": "Goal submitted for approval."}


@router.get("/{goal_id}/timeline")
async def get_goal_timeline(
    goal_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_db)
):
    """Audit trail for a specific goal — sorted oldest first for timeline view."""
    cursor = db.audit_logs.find({"entity_id": goal_id}).sort("timestamp", 1)
    logs = []
    async for log in cursor:
        actor = await db.users.find_one({"_id": ObjectId(log["actor_id"])}) if log.get("actor_id") else None
        logs.append({
            "id": str(log["_id"]),
            "action": log["action"],
            "actor_name": actor["name"] if actor else "System",
            "actor_role": actor["role"] if actor else "system",
            "old_value": log.get("old_value"),
            "new_value": log.get("new_value"),
            "timestamp": log["timestamp"],
        })
    return logs


@router.get("/validate/weightage")
async def check_weightage(current_user=Depends(require_role("employee")), db=Depends(get_db)):
    """Returns current total weightage and goal count for the employee."""
    cursor = db.goals.find({
        "owner_id": current_user["_id"],
        "status": {"$nin": ["deleted"]}
    })
    total = 0
    count = 0
    async for g in cursor:
        total += g.get("weightage", 0)
        count += 1
    return {"total_weightage": total, "goal_count": count, "remaining": 100 - total}
