"""
services/health_score.py

Goal Health Score engine.
The score tries to answer: "Is this goal actually going well, or just not updated yet?"

Formula:
  progress_ratio  = actual / target (capped at 1.0)
  time_ratio      = elapsed_days / total_quarter_days
  recency_decay   = max(0, 1 - days_since_update / 14)  # inactivity penalty
  history_factor  = employee's historical completion rate (0–1)

  raw = (progress_ratio * 0.45 + recency_decay * 0.30 + history_factor * 0.25)
  normalized = raw / max(time_ratio, 0.1)  # don't divide by near-zero at quarter start
  score = min(100, round(normalized * 100))

The reasoning string is generated from the actual numbers — not templates.
It's supposed to feel like a real observation.
"""

from datetime import datetime, timezone
from typing import Optional


QUARTER_DATE_RANGES = {
    "Q1": {"start_month": 4, "end_month": 6},   # April–June
    "Q2": {"start_month": 7, "end_month": 9},    # July–September
    "Q3": {"start_month": 10, "end_month": 12},  # October–December
    "Q4": {"start_month": 1, "end_month": 3},    # January–March
}


def get_current_quarter() -> str:
    month = datetime.now().month
    if 4 <= month <= 6:
        return "Q1"
    elif 7 <= month <= 9:
        return "Q2"
    elif 10 <= month <= 12:
        return "Q3"
    else:
        return "Q4"


def get_quarter_progress_pct(quarter: str, year: int) -> float:
    """How far through the quarter are we right now? Returns 0.0–1.0."""
    now = datetime.now(timezone.utc)
    q = QUARTER_DATE_RANGES[quarter]
    start_month = q["start_month"]
    end_month = q["end_month"]
    
    # Handle Q4 which spans years
    if quarter == "Q4":
        q_year = year + 1 if now.month <= 3 else year
        start = datetime(q_year, 1, 1, tzinfo=timezone.utc)
        end = datetime(q_year, 3, 31, tzinfo=timezone.utc)
    else:
        start = datetime(year, start_month, 1, tzinfo=timezone.utc)
        end = datetime(year, end_month, 30, tzinfo=timezone.utc)
    
    if now < start:
        return 0.0
    if now > end:
        return 1.0
    
    total_days = (end - start).days
    elapsed_days = (now - start).days
    return round(elapsed_days / max(total_days, 1), 3)


def compute_progress_ratio(uom_type: str, actual: float, target: float, 
                           actual_date: Optional[datetime] = None,
                           deadline: Optional[datetime] = None) -> float:
    """Returns 0.0–1.0 representing goal completion."""
    if target == 0:
        return 1.0
    
    if uom_type in ("numeric", "percent"):
        return min(actual / target, 1.0)
    
    elif uom_type == "zero_based":
        # Zero-based: achievement = 0 means full score
        return 1.0 if actual == 0 else 0.0
    
    elif uom_type == "timeline":
        # Did they complete before the deadline?
        if deadline and actual_date:
            now = datetime.now(timezone.utc)
            if actual_date.tzinfo is None:
                actual_date = actual_date.replace(tzinfo=timezone.utc)
            if deadline.tzinfo is None:
                deadline = deadline.replace(tzinfo=timezone.utc)
            if actual_date <= deadline:
                return 1.0
            else:
                # Penalize proportionally to how late
                overdue_days = (actual_date - deadline).days
                return max(0.0, 1.0 - (overdue_days / 30))
        return actual / target if target > 0 else 1.0
    
    return 0.0


def compute_health_score(
    uom_type: str,
    target: float,
    actual: float,
    last_updated: datetime,
    historical_completion_rate: float = 0.7,
    current_quarter: str = None,
    cycle_year: int = None,
    deadline: Optional[datetime] = None,
) -> dict:
    """
    Returns:
        score: int 0–100
        reasoning: human-readable string explaining the score
    """
    if current_quarter is None:
        current_quarter = get_current_quarter()
    if cycle_year is None:
        cycle_year = datetime.now().year

    # 1. Progress
    progress_ratio = compute_progress_ratio(uom_type, actual, target, last_updated, deadline)

    # 2. Time elapsed in quarter
    time_ratio = get_quarter_progress_pct(current_quarter, cycle_year)

    # 3. Recency — how long since last update?
    now = datetime.now(timezone.utc)
    if last_updated.tzinfo is None:
        last_updated = last_updated.replace(tzinfo=timezone.utc)
    days_since_update = (now - last_updated).days
    recency_decay = max(0.0, 1.0 - days_since_update / 14.0)

    # 4. Historical factor
    history_factor = max(0.0, min(1.0, historical_completion_rate))

    # 5. Composite
    raw = (progress_ratio * 0.45) + (recency_decay * 0.30) + (history_factor * 0.25)
    normalized = raw / max(time_ratio, 0.10)
    score = min(100, max(0, round(normalized * 100)))

    # 6. Reasoning string — written to feel like a real observation
    reasoning = _build_reasoning(
        progress_ratio, time_ratio, days_since_update, 
        recency_decay, history_factor, score, actual, target
    )

    return {
        "score": score,
        "reasoning": reasoning,
        "progress_ratio": round(progress_ratio * 100, 1),
        "time_ratio": round(time_ratio * 100, 1),
        "days_since_update": days_since_update,
    }


def _build_reasoning(progress_ratio, time_ratio, days_since_update,
                     recency_decay, history_factor, score, actual, target) -> str:
    """
    Generates a reasoning string. Written as observations, not template fill-in.
    The goal is to feel like something a smart colleague noticed.
    """
    progress_pct = round(progress_ratio * 100)
    time_pct = round(time_ratio * 100)

    parts = []

    # Main comparison: progress vs time
    gap = progress_pct - time_pct
    if time_pct == 0:
        parts.append("Quarter just started — nothing to judge yet.")
    elif gap >= 15:
        parts.append(f"Ahead of schedule — {progress_pct}% done with {time_pct}% of the quarter gone.")
    elif gap >= 0:
        parts.append(f"{progress_pct}% done, {time_pct}% through the quarter. Keeping pace.")
    elif gap >= -20:
        parts.append(f"Slightly behind — {progress_pct}% done but already {time_pct}% through the quarter.")
    else:
        parts.append(f"Falling behind — only {progress_pct}% done with {time_pct}% of the quarter elapsed.")

    # Recency warning
    if days_since_update >= 14:
        parts.append(f"No update in {days_since_update} days — that's pulling the score down.")
    elif days_since_update >= 7:
        parts.append(f"Last update was {days_since_update} days ago. A quick check-in would help.")

    # Historical context
    if history_factor < 0.4:
        parts.append("Historical completion rate is low — watch this one closely.")
    elif history_factor > 0.8:
        parts.append("Strong track record on past goals.")

    return " ".join(parts) if parts else "Insufficient data to assess."


def get_score_color(score: int) -> str:
    """Returns a color token for the score."""
    if score >= 75:
        return "emerald"
    elif score >= 50:
        return "amber"
    else:
        return "rose"
