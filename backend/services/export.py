"""
services/export.py — CSV export for the achievement report.
Uses pandas because doing this in raw Python with a 100-row dataset is painful.
"""

import pandas as pd
import io
from datetime import datetime


def build_achievement_report(goals: list, users: dict, checkins: list) -> bytes:
    """
    Generates a Planned vs Actual CSV for all employees.
    
    Args:
        goals: list of goal dicts from MongoDB
        users: dict of {user_id: user_doc}
        checkins: list of checkin dicts
    
    Returns:
        bytes: UTF-8 encoded CSV
    """
    # Build a checkin lookup: {(goal_id, quarter): actual_value}
    checkin_map = {}
    for ci in checkins:
        key = (str(ci["goal_id"]), ci["quarter"])
        checkin_map[key] = ci.get("actual_value", 0)

    rows = []
    for goal in goals:
        goal_id = str(goal["_id"])
        owner = users.get(str(goal.get("owner_id", "")), {})
        
        row = {
            "Employee Name": owner.get("name", "Unknown"),
            "Department": owner.get("department", "—"),
            "Thrust Area": goal.get("thrust_area", ""),
            "Goal Title": goal.get("title", ""),
            "UoM": goal.get("uom_type", ""),
            "Target": goal.get("target", 0),
            "Weightage (%)": goal.get("weightage", 0),
            "Status": goal.get("status", ""),
            "Q1 Actual": checkin_map.get((goal_id, "Q1"), "—"),
            "Q2 Actual": checkin_map.get((goal_id, "Q2"), "—"),
            "Q3 Actual": checkin_map.get((goal_id, "Q3"), "—"),
            "Q4 Actual": checkin_map.get((goal_id, "Q4"), "—"),
        }
        rows.append(row)

    if not rows:
        rows = [{"Note": "No approved goals found in this cycle."}]

    df = pd.DataFrame(rows)
    buffer = io.BytesIO()
    df.to_csv(buffer, index=False, encoding="utf-8")
    return buffer.getvalue()
