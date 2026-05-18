"""
routes/shared_goal_routes.py — Manager pushes KPIs to multiple employees.
Primary owner's achievement syncs across all linked sheets.
"""

from fastapi import APIRouter, HTTPException, Depends
from database import get_db
from auth import get_current_user, require_role
from models import SharedGoalCreate
from datetime import datetime
from bson import ObjectId

router = APIRouter(prefix="/shared-goals", tags=["shared-goals"])


@router.post("/", status_code=201)
async def create_shared_goal(
    data: SharedGoalCreate,
    current_user=Depends(require_role("manager", "admin")),
    db=Depends(get_db)
):
    """
    Manager creates a shared KPI and pushes it to multiple employees.
    Each recipient gets their own goal entry, linked to the primary owner.
    """
    # Validate recipients
    recipient_ids = [r.employee_id for r in data.recipients]
    
    # Insert the shared goal template
    template = {
        "title": data.title,
        "description": data.description,
        "thrust_area": data.thrust_area,
        "uom_type": data.uom_type,
        "target": data.target,
        "primary_owner_id": ObjectId(data.primary_owner_id),
        "manager_id": current_user["_id"],
        "recipients": [{"employee_id": ObjectId(r.employee_id), "weightage": r.weightage} for r in data.recipients],
        "aggregated_achievement": 0,
        "created_at": datetime.utcnow(),
    }
    shared_result = await db.shared_goals.insert_one(template)
    shared_goal_id = shared_result.inserted_id

    # Create individual goal entries for each recipient
    created_goals = []
    for recipient in data.recipients:
        employee = await db.users.find_one({"_id": ObjectId(recipient.employee_id)})
        if not employee:
            continue
        
        goal_doc = {
            "owner_id": ObjectId(recipient.employee_id),
            "thrust_area": data.thrust_area,
            "title": data.title,
            "description": data.description,
            "uom_type": data.uom_type,
            "target": data.target,
            "weightage": recipient.weightage,
            "status": "approved",  # Shared goals are pre-approved
            "lock_state": True,
            "is_shared": True,
            "shared_goal_id": shared_goal_id,
            "is_primary_owner": str(recipient.employee_id) == data.primary_owner_id,
            "approver_id": current_user["_id"],
            "quarterly_actuals": [],
            "health_score": None,
            "health_reasoning": None,
            "rejection_comment": None,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
        }
        result = await db.goals.insert_one(goal_doc)
        created_goals.append(str(result.inserted_id))

    return {
        "shared_goal_id": str(shared_goal_id),
        "goal_count": len(created_goals),
        "message": f"Shared KPI pushed to {len(created_goals)} team members."
    }


@router.get("/")
async def list_shared_goals(current_user=Depends(require_role("manager", "admin")), db=Depends(get_db)):
    """Aggregated view of all shared goals for this manager."""
    query = {"manager_id": current_user["_id"]}
    if current_user["role"] == "admin":
        query = {}
    
    shared_goals = []
    async for sg in db.shared_goals.find(query):
        # Compute aggregated achievement from individual goal actuals
        total_actual = 0
        contributor_details = []
        
        for recipient in sg.get("recipients", []):
            emp_id = recipient["employee_id"]
            employee = await db.users.find_one({"_id": emp_id})
            
            # Get latest actual for the primary owner's goal (which syncs)
            goal = await db.goals.find_one({
                "owner_id": emp_id,
                "shared_goal_id": sg["_id"]
            })
            
            latest_actual = 0
            if goal and goal.get("quarterly_actuals"):
                latest_actual = goal["quarterly_actuals"][-1]["value"]
                total_actual += latest_actual
            
            contributor_details.append({
                "employee_id": str(emp_id),
                "employee_name": employee["name"] if employee else "Unknown",
                "actual": latest_actual,
                "weightage": recipient.get("weightage", 0),
            })
        
        # Update aggregated achievement
        await db.shared_goals.update_one(
            {"_id": sg["_id"]},
            {"$set": {"aggregated_achievement": total_actual}}
        )
        
        target = sg.get("target", 1)
        shared_goals.append({
            "id": str(sg["_id"]),
            "title": sg.get("title", ""),
            "description": sg.get("description", ""),
            "thrust_area": sg.get("thrust_area", ""),
            "uom_type": sg.get("uom_type", ""),
            "target": target,
            "aggregated_achievement": total_actual,
            "progress_pct": round((total_actual / target) * 100, 1) if target > 0 else 0,
            "contributor_count": len(contributor_details),
            "contributors": contributor_details,
            "created_at": sg.get("created_at"),
        })
    
    return shared_goals


@router.get("/{shared_goal_id}")
async def get_shared_goal(
    shared_goal_id: str,
    current_user=Depends(get_current_user),
    db=Depends(get_db)
):
    sg = await db.shared_goals.find_one({"_id": ObjectId(shared_goal_id)})
    if not sg:
        raise HTTPException(status_code=404, detail="Shared goal not found")
    return sg
