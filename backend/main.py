"""
main.py — FastAPI app entry point.
Registers all routers and sets up CORS for frontend dev.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import connect_db, close_db

from routes.auth_routes import router as auth_router
from routes.goal_routes import router as goal_router
from routes.checkin_routes import router as checkin_router
from routes.manager_routes import router as manager_router
from routes.admin_routes import router as admin_router
from routes.shared_goal_routes import router as shared_goal_router
from routes.notification_routes import router as notification_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    yield
    await close_db()


app = FastAPI(
    title="AtomQuest 1.0 — Goal Tracking API",
    description="Backend for the AtomQuest hackathon Goal Setting & Tracking Portal",
    version="1.0.0",
    lifespan=lifespan,
)

# Allow all origins in dev; tighten this for production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(goal_router)
app.include_router(checkin_router)
app.include_router(manager_router)
app.include_router(admin_router)
app.include_router(shared_goal_router)
app.include_router(notification_router)


@app.get("/")
async def root():
    return {
        "name": "AtomQuest Goal Tracking API",
        "version": "1.0.0",
        "docs": "/docs",
    }


@app.get("/health")
async def health():
    return {"status": "ok"}
