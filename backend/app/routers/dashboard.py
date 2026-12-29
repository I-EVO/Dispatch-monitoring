from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from ..auth import get_current_user
from ..domain import stage_of, TAT_MS
from ..models import now_ms

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


def flag_color(req: models.DispatchRequest) -> str:
    """U-6: Red = breached/flagged, Amber = pending, Green = on track."""
    if req.stage == "DONE":
        return "green"
    if req.stage in ("I0", "IR", "DR", "INFO"):
        return "red"
    if req.type == "international":
        overdue = any(
            c.status != "Exited" and c.deadline is not None and c.deadline < now_ms()
            for c in req.containers
        )
        if overdue:
            return "red"
    return "amber"


@router.get("/summary")
def summary(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    """U-2: per-request stage, owner, time-in-stage, overdue/flag indicators, split Domestic/International."""
    reqs = db.query(models.DispatchRequest).all()
    out = {"domestic": [], "international": []}
    now = now_ms()
    for r in reqs:
        out[r.type].append({
            "id": r.id,
            "project_code": r.project_code,
            "stage": r.stage,
            "stage_label": stage_of(r)["label"],
            "owner": stage_of(r)["actor"],
            "time_in_stage_ms": now - r.created_at,
            "flag": flag_color(r),
            "created_at": r.created_at,
            "closed_at": r.closed_at,
        })
    return out


@router.get("/counts")
def counts(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    reqs = db.query(models.DispatchRequest).all()
    c = {"domestic_open": 0, "domestic_done": 0, "international_open": 0, "international_done": 0, "flagged": 0, "overdue": 0}
    for r in reqs:
        done = r.stage == "DONE"
        c[f"{r.type}_{'done' if done else 'open'}"] += 1
        if r.flagged:
            c["flagged"] += 1
        if flag_color(r) == "red" and not done:
            c["overdue"] += 1
    return c
