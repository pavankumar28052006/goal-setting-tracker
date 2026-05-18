"""
routes/checkin_routes.py — Quarterly achievement logging.
Window enforcement: employees can only log during active windows (admin can override).
"""

from fastapi import APIRouter, HTTPException, Depends
from database import get_db
from auth import get_current_user, require_role
from models import CheckInCreate, CheckInManagerComment
from services.health_score import compute_health_score, get_current_quarter
from datetime import datetime, timezone
from bson import ObjectId
from typing import List

router = APIRouter(prefix="/checkins", tags=["checkins"])


async def _get_active_cycle(db):
    """Returns the currently active cycle or None."""
    return await db.cycles.find_one({"active": True})


async def _is_window_open(db, quarter: str) -> bool:
    """Check if the given quarter's check-in window is currently open."""
    cycle = await _get_active_cycle(db)
    if not cycle:
        return False
    
    now = datetime.now(timezone.utc)
    for q in cycle.get("quarters", []):
        if q["name"] == quarter:
            start = q["window_start"]
            end = q["window_end"]
            if start.tzinfo is None:
                start = start.replace(tzinfo=timezone.utc)
            if end.tzinfo is None:
                end = end.replace(tzinfo=timezone.utc)
            return start <= now <= end
    return False


@router.post("/", status_code=201)
async def log_checkin(
    data: CheckInCreate,
    current_user=Depends(require_role("employee")),
    db=Depends(get_db)
):
    # Verify goal belongs to user
    goal = await db.goals.find_one({
        "_id": ObjectId(data.goal_id),
        "owner_id": current_user["_id"],
        "status": "approved",
    })
    if not goal:
        raise HTTPException(status_code=404, detail="Approved goal not found. You can only log check-ins for approved goals.")

    # Window check (admin can bypass)
    window_open = await _is_window_open(db, data.quarter)
    if not window_open:
        raise HTTPException(
            status_code=403,
            detail=f"The {data.quarter} check-in window isn't open right now. Contact your admin if this is urgent."
        )

    # Upsert the check-in for this goal+quarter
    existing = await db.checkins.find_one({
        "goal_id": ObjectId(data.goal_id),
        "employee_id": current_user["_id"],
        "quarter": data.quarter,
    })

    checkin_doc = {
        "goal_id": ObjectId(data.goal_id),
        "employee_id": current_user["_id"],
        "quarter": data.quarter,
        "actual_value": data.actual_value,
        "status": data.status,
        "note": data.note,
        "updated_at": datetime.utcnow(),
    }

    if existing:
        await db.checkins.update_one({"_id": existing["_id"]}, {"$set": checkin_doc})
        checkin_id = existing["_id"]
    else:
        checkin_doc["created_at"] = datetime.utcnow()
        result = await db.checkins.insert_one(checkin_doc)
        checkin_id = result.inserted_id

    # Update goal's quarterly_actuals array
    # Remove old entry for this quarter if exists, then push new one
    await db.goals.update_one(
        {"_id": ObjectId(data.goal_id)},
        {"$pull": {"quarterly_actuals": {"quarter": data.quarter}}}
    )
    await db.goals.update_one(
        {"_id": ObjectId(data.goal_id)},
        {
            "$push": {"quarterly_actuals": {
                "quarter": data.quarter,
                "value": data.actual_value,
                "logged_at": datetime.utcnow(),
            }},
            "$set": {"updated_at": datetime.utcnow()}
        }
    )

    # Recompute health score
    user = await db.users.find_one({"_id": current_user["_id"]})
    cycle = await _get_active_cycle(db)
    health = compute_health_score(
        uom_type=goal.get("uom_type", "numeric"),
        target=goal.get("target", 1),
        actual=data.actual_value,
        last_updated=datetime.utcnow(),
        historical_completion_rate=user.get("historical_completion_rate", 0.7) if user else 0.7,
        current_quarter=data.quarter,
        cycle_year=cycle["year"] if cycle else datetime.now().year,
        deadline=goal.get("deadline"),
    )
    await db.goals.update_one(
        {"_id": ObjectId(data.goal_id)},
        {"$set": {
            "health_score": health["score"],
            "health_reasoning": health["reasoning"],
        }}
    )

    # Notify manager
    manager = await db.users.find_one({"_id": current_user.get("manager_id")})
    if manager:
        await db.notifications.insert_one({
            "user_id": manager["_id"],
            "message": f"{current_user['name']} logged {data.quarter} achievement for '{goal['title']}'.",
            "type": "checkin_logged",
            "read": False,
            "created_at": datetime.utcnow(),
        })

    return {"message": "Check-in saved.", "health_score": health["score"], "health_reasoning": health["reasoning"]}


@router.get("/goal/{goal_id}")
async def get_checkins_for_goal(
    goal_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_db)
):
    cursor = db.checkins.find({"goal_id": ObjectId(goal_id)}).sort("quarter", 1)
    checkins = []
    async for ci in cursor:
        checkins.append({
            "id": str(ci["_id"]),
            "goal_id": str(ci["goal_id"]),
            "employee_id": str(ci["employee_id"]),
            "quarter": ci["quarter"],
            "actual_value": ci.get("actual_value", 0),
            "status": ci.get("status", "not_started"),
            "manager_comment": ci.get("manager_comment"),
            "note": ci.get("note"),
            "created_at": ci.get("created_at", datetime.utcnow()),
        })
    return checkins


@router.get("/window/active")
async def get_active_window(current_user=Depends(get_current_user), db=Depends(get_db)):
    """Returns the current check-in window info + countdown."""
    cycle = await _get_active_cycle(db)
    if not cycle:
        return {"active_window": None, "message": "No active goal cycle found."}

    now = datetime.now(timezone.utc)
    
    # Check goal setting window
    deadline = cycle.get("goal_setting_deadline")
    if deadline:
        if deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=timezone.utc)
        if now < deadline:
            days_left = (deadline - now).days
            return {
                "active_window": "goal_setting",
                "quarter": None,
                "deadline": deadline.isoformat(),
                "days_left": days_left,
                "message": f"Goal setting is open — {days_left} days left.",
            }

    # Check quarterly windows
    for q in cycle.get("quarters", []):
        start = q["window_start"]
        end = q["window_end"]
        if start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)
        if end.tzinfo is None:
            end = end.replace(tzinfo=timezone.utc)
        if start <= now <= end:
            days_left = (end - now).days
            return {
                "active_window": "checkin",
                "quarter": q["name"],
                "deadline": end.isoformat(),
                "days_left": days_left,
                "message": f"{q['name']} check-in is open — closes in {days_left} days.",
            }

    return {
        "active_window": None,
        "quarter": None,
        "message": "No check-in window is open right now.",
    }


@router.post("/{checkin_id}/comment")
async def add_manager_comment(
    checkin_id: str,
    data: CheckInManagerComment,
    current_user=Depends(require_role("manager", "admin")),
    db=Depends(get_db)
):
    result = await db.checkins.update_one(
        {"_id": ObjectId(checkin_id)},
        {"$set": {"manager_comment": data.comment, "reviewed_at": datetime.utcnow()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Check-in not found")
    return {"message": "Comment added."}


@router.get("/admin/override/{goal_id}/{quarter}")
async def admin_log_checkin(
    goal_id: str,
    quarter: str,
    actual_value: float,
    current_user=Depends(require_role("admin")),
    db=Depends(get_db)
):
    """Admin can log check-ins outside of windows."""
    goal = await db.goals.find_one({"_id": ObjectId(goal_id)})
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    
    await db.goals.update_one(
        {"_id": ObjectId(goal_id)},
        {
            "$pull": {"quarterly_actuals": {"quarter": quarter}},
        }
    )
    await db.goals.update_one(
        {"_id": ObjectId(goal_id)},
        {
            "$push": {"quarterly_actuals": {"quarter": quarter, "value": actual_value, "logged_at": datetime.utcnow()}},
            "$set": {"updated_at": datetime.utcnow()}
        }
    )
    return {"message": f"Admin override: {quarter} actual set to {actual_value}"}
