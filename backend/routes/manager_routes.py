"""
routes/manager_routes.py — Team view, approvals, blind spot detection.
"""

from fastapi import APIRouter, HTTPException, Depends
from database import get_db
from auth import get_current_user, require_role
from models import GoalApproval, ManagerComment
from datetime import datetime, timezone, timedelta
from bson import ObjectId
from typing import List

router = APIRouter(prefix="/manager", tags=["manager"])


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


@router.get("/team")
async def get_team(current_user=Depends(require_role("manager", "admin")), db=Depends(get_db)):
    """All employees under this manager, with their goal summaries."""
    query = {"manager_id": current_user["_id"], "role": "employee"}
    if current_user["role"] == "admin":
        query = {"role": "employee"}  # Admin sees everyone
    
    cursor = db.users.find(query)
    team = []
    async for member in cursor:
        goals_cursor = db.goals.find({
            "owner_id": member["_id"],
            "status": {"$nin": ["deleted"]}
        })
        goals = []
        total_health = 0
        health_count = 0
        async for g in goals_cursor:
            h = g.get("health_score")
            if h is not None:
                total_health += h
                health_count += 1
            goals.append({
                "id": str(g["_id"]),
                "title": g.get("title", ""),
                "status": g.get("status", ""),
                "weightage": g.get("weightage", 0),
                "health_score": h,
                "uom_type": g.get("uom_type", ""),
                "target": g.get("target", 0),
                "quarterly_actuals": g.get("quarterly_actuals", []),
            })
        
        avg_health = round(total_health / health_count) if health_count > 0 else None
        team.append({
            "id": str(member["_id"]),
            "name": member["name"],
            "email": member["email"],
            "department": member.get("department"),
            "avg_health_score": avg_health,
            "goals": goals,
            "goal_count": len(goals),
        })
    
    return team


@router.get("/pending-approvals")
async def get_pending_approvals(current_user=Depends(require_role("manager", "admin")), db=Depends(get_db)):
    """Goals waiting for this manager's review."""
    # Find employees under this manager
    if current_user["role"] == "manager":
        team_ids = []
        async for member in db.users.find({"manager_id": current_user["_id"]}):
            team_ids.append(member["_id"])
        query = {"status": "pending_approval", "owner_id": {"$in": team_ids}}
    else:
        query = {"status": "pending_approval"}
    
    cursor = db.goals.find(query).sort("updated_at", -1)
    goals = []
    async for g in cursor:
        owner = await db.users.find_one({"_id": g["owner_id"]})
        goals.append({
            "id": str(g["_id"]),
            "owner_name": owner["name"] if owner else "Unknown",
            "owner_id": str(g["owner_id"]),
            "thrust_area": g.get("thrust_area", ""),
            "title": g.get("title", ""),
            "description": g.get("description", ""),
            "uom_type": g.get("uom_type", ""),
            "target": g.get("target", 0),
            "weightage": g.get("weightage", 0),
            "deadline": g.get("deadline"),
            "created_at": g.get("created_at"),
            "updated_at": g.get("updated_at"),
        })
    return goals


@router.post("/goals/{goal_id}/approve")
async def approve_or_reject_goal(
    goal_id: str,
    data: GoalApproval,
    current_user=Depends(require_role("manager", "admin")),
    db=Depends(get_db)
):
    goal = await db.goals.find_one({"_id": ObjectId(goal_id), "status": "pending_approval"})
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found or not pending approval")
    
    if data.action == "reject" and not data.comment:
        raise HTTPException(status_code=400, detail="A comment is required when returning a goal for rework.")
    
    if data.action == "approve":
        new_status = "approved"
        lock_state = True
        update = {
            "status": new_status,
            "lock_state": lock_state,
            "approver_id": current_user["_id"],
            "rejection_comment": None,
            "updated_at": datetime.utcnow(),
        }
    else:
        new_status = "rejected"
        update = {
            "status": new_status,
            "lock_state": False,
            "approver_id": current_user["_id"],
            "rejection_comment": data.comment,
            "updated_at": datetime.utcnow(),
        }

    await db.goals.update_one({"_id": ObjectId(goal_id)}, {"$set": update})
    await _log_audit(
        db, goal_id, 
        f"goal_{data.action}d", 
        current_user["_id"],
        old_val={"status": "pending_approval"},
        new_val={"status": new_status, "comment": data.comment}
    )

    # Notify the employee
    owner = await db.users.find_one({"_id": goal["owner_id"]})
    if owner:
        msg = (
            f"Your goal '{goal['title']}' was approved by {current_user['name']}." 
            if data.action == "approve" 
            else f"'{goal['title']}' was returned for rework: {data.comment}"
        )
        await db.notifications.insert_one({
            "user_id": owner["_id"],
            "message": msg,
            "type": f"goal_{data.action}d",
            "read": False,
            "created_at": datetime.utcnow(),
        })

    return {"message": f"Goal {data.action}d successfully."}


@router.get("/blind-spots")
async def get_blind_spots(current_user=Depends(require_role("manager", "admin")), db=Depends(get_db)):
    """
    The Blind Spot Panel — surfaces things a manager might miss:
    1. Team members with no goal updates in 14+ days
    2. Goals with 0% progress past Q1 midpoint (day 45 of 90)
    3. Weightage concentration risk: any goal > 60% weight
    """
    # Get team
    if current_user["role"] == "manager":
        team_members = []
        async for m in db.users.find({"manager_id": current_user["_id"], "role": "employee"}):
            team_members.append(m)
    else:
        team_members = []
        async for m in db.users.find({"role": "employee"}):
            team_members.append(m)

    stale_members = []
    zero_progress_goals = []
    concentration_risks = []

    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=14)

    for member in team_members:
        member_id = member["_id"]
        
        # Check for any goal updated in last 14 days
        recent_goal = await db.goals.find_one({
            "owner_id": member_id,
            "status": "approved",
            "updated_at": {"$gte": cutoff}
        })
        
        if not recent_goal:
            # Find most recent update across all goals
            latest_goal = await db.goals.find_one(
                {"owner_id": member_id, "status": "approved"},
                sort=[("updated_at", -1)]
            )
            last_update = latest_goal["updated_at"] if latest_goal else None
            if last_update and last_update.tzinfo is None:
                last_update = last_update.replace(tzinfo=timezone.utc)
            days_since = (now - last_update).days if last_update else None
            stale_members.append({
                "employee_id": str(member_id),
                "employee_name": member["name"],
                "days_since_update": days_since,
            })

        # Check for goals with 0 actuals
        async for g in db.goals.find({"owner_id": member_id, "status": "approved"}):
            actuals = g.get("quarterly_actuals", [])
            if not actuals:
                created = g.get("created_at", now)
                if created.tzinfo is None:
                    created = created.replace(tzinfo=timezone.utc)
                days_old = (now - created).days
                if days_old > 45:  # Past Q1 midpoint
                    zero_progress_goals.append({
                        "goal_id": str(g["_id"]),
                        "goal_title": g.get("title", ""),
                        "employee_name": member["name"],
                        "employee_id": str(member_id),
                        "days_with_no_update": days_old,
                    })

            # Concentration risk
            if g.get("weightage", 0) >= 60:
                concentration_risks.append({
                    "goal_id": str(g["_id"]),
                    "goal_title": g.get("title", ""),
                    "employee_name": member["name"],
                    "employee_id": str(member_id),
                    "weightage": g.get("weightage", 0),
                })

    return {
        "stale_members": stale_members,
        "zero_progress_goals": zero_progress_goals,
        "concentration_risks": concentration_risks,
        "summary": {
            "stale_count": len(stale_members),
            "zero_progress_count": len(zero_progress_goals),
            "concentration_risk_count": len(concentration_risks),
        }
    }


@router.get("/team/{employee_id}/goals")
async def get_employee_goals(
    employee_id: str,
    current_user=Depends(require_role("manager", "admin")),
    db=Depends(get_db)
):
    """Planned vs actual view for a specific team member."""
    employee = await db.users.find_one({"_id": ObjectId(employee_id)})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    goals = []
    async for g in db.goals.find({"owner_id": ObjectId(employee_id), "status": {"$ne": "deleted"}}):
        checkins = []
        async for ci in db.checkins.find({"goal_id": g["_id"]}):
            checkins.append({
                "quarter": ci["quarter"],
                "actual_value": ci.get("actual_value", 0),
                "status": ci.get("status", "not_started"),
                "manager_comment": ci.get("manager_comment"),
            })
        goals.append({
            "id": str(g["_id"]),
            "title": g.get("title", ""),
            "thrust_area": g.get("thrust_area", ""),
            "uom_type": g.get("uom_type", ""),
            "target": g.get("target", 0),
            "weightage": g.get("weightage", 0),
            "status": g.get("status", ""),
            "health_score": g.get("health_score"),
            "health_reasoning": g.get("health_reasoning"),
            "quarterly_actuals": g.get("quarterly_actuals", []),
            "checkins": checkins,
        })
    
    return {"employee": {"id": employee_id, "name": employee["name"]}, "goals": goals}
