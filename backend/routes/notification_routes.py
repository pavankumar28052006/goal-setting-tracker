"""
routes/notification_routes.py — In-app notifications.
"""

from fastapi import APIRouter, Depends
from database import get_db
from auth import get_current_user
from datetime import datetime
from bson import ObjectId

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("/")
async def get_my_notifications(current_user=Depends(get_current_user), db=Depends(get_db)):
    notifs = []
    async for n in db.notifications.find(
        {"user_id": current_user["_id"]}
    ).sort("created_at", -1).limit(30):
        notifs.append({
            "id": str(n["_id"]),
            "message": n.get("message", ""),
            "type": n.get("type", ""),
            "read": n.get("read", False),
            "created_at": n.get("created_at"),
        })
    return notifs


@router.post("/{notif_id}/read")
async def mark_read(notif_id: str, current_user=Depends(get_current_user), db=Depends(get_db)):
    await db.notifications.update_one(
        {"_id": ObjectId(notif_id), "user_id": current_user["_id"]},
        {"$set": {"read": True}}
    )
    return {"message": "Marked as read."}


@router.post("/read-all")
async def mark_all_read(current_user=Depends(get_current_user), db=Depends(get_db)):
    await db.notifications.update_many(
        {"user_id": current_user["_id"]},
        {"$set": {"read": True}}
    )
    return {"message": "All notifications marked as read."}


@router.get("/unread-count")
async def get_unread_count(current_user=Depends(get_current_user), db=Depends(get_db)):
    count = await db.notifications.count_documents({"user_id": current_user["_id"], "read": False})
    return {"count": count}
