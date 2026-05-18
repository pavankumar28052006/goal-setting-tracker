"""
routes/auth_routes.py — Login, register, and /me.
"""

from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from database import get_db
from auth import hash_password, verify_password, create_access_token, get_current_user, require_role
from models import UserCreate, UserOut, TokenResponse, LoginRequest
from datetime import datetime
from bson import ObjectId

router = APIRouter(prefix="/auth", tags=["auth"])


def serialize_user(user: dict) -> UserOut:
    return UserOut(
        id=str(user["_id"]),
        name=user["name"],
        email=user["email"],
        role=user["role"],
        department=user.get("department"),
        manager_id=str(user["manager_id"]) if user.get("manager_id") else None,
        historical_completion_rate=user.get("historical_completion_rate", 0.0),
        created_at=user.get("created_at", datetime.utcnow()),
    )


@router.post("/login", response_model=TokenResponse)
async def login(form: LoginRequest, db=Depends(get_db)):
    user = await db.users.find_one({"email": form.email})
    if not user or not verify_password(form.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Wrong email or password"
        )
    
    token = create_access_token({"sub": str(user["_id"]), "role": user["role"]})
    return TokenResponse(access_token=token, user=serialize_user(user))


@router.post("/register", response_model=UserOut)
async def register(data: UserCreate, db=Depends(get_db), _=Depends(require_role("admin"))):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already in use")
    
    doc = {
        "name": data.name,
        "email": data.email,
        "hashed_password": hash_password(data.password),
        "role": data.role,
        "department": data.department,
        "manager_id": ObjectId(data.manager_id) if data.manager_id else None,
        "historical_completion_rate": 0.0,
        "created_at": datetime.utcnow(),
    }
    result = await db.users.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_user(doc)


@router.get("/me", response_model=UserOut)
async def get_me(current_user=Depends(get_current_user)):
    return serialize_user(current_user)
