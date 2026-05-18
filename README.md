# AtomQuest 1.0 — Goal Setting & Tracking Portal

A production-ready goal management system built for the AtomQuest 1.0 hackathon. Supports 3 roles (Employee, Manager, Admin), quarterly check-ins, real-time health scores, and a full audit trail.

---

## Demo Accounts

| Name | Email | Password | Role |
|---|---|---|---|
| Priya Sharma | priya@atomquest.in | demo123 | Employee |
| Arjun Nair | arjun@atomquest.in | demo123 | Manager |
| Kavitha HR | kavitha@atomquest.in | demo123 | Admin |

Use the **Demo Mode** switcher (bottom-right corner) to jump between roles instantly during a demo.

---

## Local Setup

### Prerequisites
- Python 3.11+
- Node.js 18+
- MongoDB running on `localhost:27017`

### 1. Backend

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Copy env (edit if needed)
cp .env.example .env

# Seed demo data
python seed.py

# Start the API
uvicorn main:app --reload --port 8000
```

API available at: `http://localhost:8000`  
Docs at: `http://localhost:8000/docs`

### 2. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

App available at: `http://localhost:5173`

---

## Architecture

```
backend/
├── main.py              # FastAPI app + CORS
├── database.py          # Motor async MongoDB client
├── auth.py              # JWT + bcrypt
├── models.py            # All Pydantic schemas
├── seed.py              # Demo data
├── routes/
│   ├── auth_routes.py
│   ├── goal_routes.py
│   ├── checkin_routes.py
│   ├── manager_routes.py
│   ├── admin_routes.py
│   ├── shared_goal_routes.py
│   └── notification_routes.py
└── services/
    ├── health_score.py  # Goal Health Score engine
    └── export.py        # CSV report generator

frontend/
├── src/
│   ├── api/client.js    # Axios client + all endpoints
│   ├── contexts/        # AuthContext, DemoContext
│   ├── components/
│   │   ├── layout/      # Sidebar, TopBar, AppLayout
│   │   ├── shared/      # GoalCard, HealthScore, AuditTimeline, CountdownTimer
│   │   └── demo/        # RoleSwitcher (floating panel)
│   └── pages/
│       ├── auth/        # Login
│       ├── employee/    # Dashboard, GoalCreate, GoalDetail, CheckIn
│       ├── manager/     # TeamDashboard, GoalReview, BlindSpotPanel, SharedGoals
│       └── admin/       # CycleManagement, AuditLog, ExportReports, UserManagement
```

---

## Unique Features

### 1. Goal Health Score
Composite score (0–100) factoring in:
- Progress vs time elapsed in the quarter
- Recency decay (penalizes inactivity over 14 days)
- Employee's historical completion rate

Hover the score to see a plain-English explanation: *"Slightly behind — 27.5% done with 40% of the quarter elapsed."*

### 2. Manager Blind Spot Panel
Three detection categories:
- **Stale**: No goal update in 14+ days
- **Zero progress**: No check-ins past the Q1 midpoint (day 45)
- **Concentration risk**: Single goal holds 60%+ of total weightage

### 3. Shared Goal Contribution Aggregation
Manager pushes a KPI to multiple employees. Each person's achievement adds up automatically. The manager sees: *"Team Sales Target: ₹1.5Cr → Collected: ₹11L (7.3%) across 2 contributors."*

### 4. Audit Trail as Visual Timeline
Per-goal timeline showing every state change (like GitHub commits). Available to employees, managers, and admins. The admin sees a system-wide log too.

### 5. Escalation Countdown UI
Live countdown per check-in window. Color shifts from blue → amber → red as the deadline approaches. Built in `CountdownTimer.jsx` with minute-level updates.

### 6. One-Click Demo Role Switcher
Floating panel in the bottom-right corner. Click a persona → instantly logs you in as Priya, Arjun, or Kavitha with a real API call. No session pollution between roles.

---

## Validation Rules

- Max 8 goals per employee
- Min 10% weightage per goal
- Total weightage must equal exactly 100% before submission
- Goals lock on approval — unlocked only by Admin

## Check-in Schedule

| Period | Window |
|---|---|
| Goal Setting | By May 1st |
| Q1 Check-in | July |
| Q2 Check-in | October |
| Q3 Check-in | January |
| Q4 / Annual | March–April |

---

## Deployment

### Backend → Render
1. Create a new Web Service, connect repo, set `Root Directory` to `backend`
2. Build command: `pip install -r requirements.txt`
3. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Add environment variables: `MONGO_URI`, `SECRET_KEY`, `DB_NAME`

### Frontend → Vercel
1. Import repo, set `Root Directory` to `frontend`
2. Add `VITE_API_URL=https://your-render-api.onrender.com`
3. Deploy

---

*Built for AtomQuest 1.0 hackathon.*
