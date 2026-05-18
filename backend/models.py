"""
models.py — All Pydantic models in one place.
MongoDB doesn't enforce schemas, so we do it here.
"""

from pydantic import BaseModel, Field, EmailStr, field_validator
from typing import Optional, List, Literal, Any
from datetime import datetime
from bson import ObjectId


# ── Helpers ──────────────────────────────────────────────────────────────────

class PyObjectId(str):
    @classmethod
    def __get_validators__(cls):
        yield cls.validate

    @classmethod
    def validate(cls, v):
        if not ObjectId.is_valid(v):
            raise ValueError("Invalid ObjectId")
        return str(v)


# ── Users ─────────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: Literal["employee", "manager", "admin"] = "employee"
    department: Optional[str] = None
    manager_id: Optional[str] = None  # ObjectId as string


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    role: str
    department: Optional[str] = None
    manager_id: Optional[str] = None
    historical_completion_rate: float = 0.0
    created_at: datetime


# ── Goals ─────────────────────────────────────────────────────────────────────

class QuarterlyActual(BaseModel):
    quarter: Literal["Q1", "Q2", "Q3", "Q4"]
    value: float
    logged_at: datetime = Field(default_factory=datetime.utcnow)
    note: Optional[str] = None


class GoalCreate(BaseModel):
    thrust_area: str
    title: str
    description: str
    uom_type: Literal["numeric", "percent", "timeline", "zero_based"]
    target: float
    weightage: float  # must be >= 10
    # timeline-specific
    deadline: Optional[datetime] = None

    @field_validator("weightage")
    @classmethod
    def check_weightage(cls, v):
        if v < 10:
            raise ValueError("Minimum weightage per goal is 10%")
        return v


class GoalUpdate(BaseModel):
    thrust_area: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    uom_type: Optional[Literal["numeric", "percent", "timeline", "zero_based"]] = None
    target: Optional[float] = None
    weightage: Optional[float] = None
    deadline: Optional[datetime] = None


class GoalOut(BaseModel):
    id: str
    owner_id: str
    owner_name: Optional[str] = None
    thrust_area: str
    title: str
    description: str
    uom_type: str
    target: float
    weightage: float
    status: str
    lock_state: bool
    approver_id: Optional[str] = None
    approver_name: Optional[str] = None
    deadline: Optional[datetime] = None
    quarterly_actuals: List[QuarterlyActual] = []
    health_score: Optional[float] = None
    health_reasoning: Optional[str] = None
    rejection_comment: Optional[str] = None
    created_at: datetime
    updated_at: datetime


# ── Check-ins ────────────────────────────────────────────────────────────────

class CheckInCreate(BaseModel):
    goal_id: str
    quarter: Literal["Q1", "Q2", "Q3", "Q4"]
    actual_value: float
    status: Literal["not_started", "on_track", "completed"]
    note: Optional[str] = None


class CheckInManagerComment(BaseModel):
    comment: str


class CheckInOut(BaseModel):
    id: str
    goal_id: str
    employee_id: str
    quarter: str
    actual_value: float
    status: str
    manager_comment: Optional[str] = None
    note: Optional[str] = None
    created_at: datetime


# ── Shared Goals ─────────────────────────────────────────────────────────────

class SharedGoalRecipient(BaseModel):
    employee_id: str
    weightage: float


class SharedGoalCreate(BaseModel):
    title: str
    description: str
    thrust_area: str
    uom_type: Literal["numeric", "percent", "timeline", "zero_based"]
    target: float
    primary_owner_id: str
    recipients: List[SharedGoalRecipient]


# ── Cycles ────────────────────────────────────────────────────────────────────

class QuarterWindow(BaseModel):
    name: Literal["Q1", "Q2", "Q3", "Q4"]
    window_start: datetime
    window_end: datetime


class CycleCreate(BaseModel):
    name: str
    year: int
    goal_setting_deadline: datetime
    quarters: List[QuarterWindow]


class CycleOut(BaseModel):
    id: str
    name: str
    year: int
    goal_setting_deadline: datetime
    quarters: List[QuarterWindow]
    active: bool
    created_at: datetime


# ── Audit Logs ────────────────────────────────────────────────────────────────

class AuditLogOut(BaseModel):
    id: str
    entity_type: str
    entity_id: str
    action: str
    actor_id: str
    actor_name: Optional[str] = None
    old_value: Optional[Any] = None
    new_value: Optional[Any] = None
    timestamp: datetime


# ── Notifications ──────────────────────────────────────────────────────────

class NotificationOut(BaseModel):
    id: str
    user_id: str
    message: str
    type: str
    read: bool
    created_at: datetime


# ── Auth ──────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ── Manager actions ──────────────────────────────────────────────────────────

class GoalApproval(BaseModel):
    action: Literal["approve", "reject"]
    comment: Optional[str] = None  # required if rejecting


class ManagerComment(BaseModel):
    comment: str
