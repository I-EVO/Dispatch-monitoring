from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from .. import models, schemas
from ..database import get_db
from ..auth import get_current_user
from ..models import now_ms

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("", response_model=list[schemas.ProjectOut])
def list_projects(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return db.query(models.Project).order_by(models.Project.created_at.desc()).all()


@router.get("/{code}", response_model=schemas.ProjectOut)
def get_project(code: str, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    p = db.query(models.Project).filter(models.Project.code == code).first()
    if not p:
        raise HTTPException(404, "Project not found")
    return p


@router.post("", response_model=schemas.ProjectOut)
def create_project(body: schemas.ProjectCreate, db: Session = Depends(get_db),
                    user: models.User = Depends(get_current_user)):
    if db.query(models.Project).filter(models.Project.code == body.code).first():
        raise HTTPException(409, "Project code already exists")
    p = models.Project(
        code=body.code, name=body.name, client=body.client,
        lots=body.lots, created_at=now_ms(), created_by=user.id,
    )
    db.add(p)
    db.commit()
    db.refresh(p)
    return p


@router.get("/{code}/summary")
def project_summary(code: str, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    p = db.query(models.Project).filter(models.Project.code == code).first()
    if not p:
        raise HTTPException(404, "Project not found")
    reqs = db.query(models.DispatchRequest).filter(models.DispatchRequest.project_code == code).all()
    total_expenses = 0
    for r in reqs:
        exps = db.query(func.sum(models.Expense.amount)).filter(models.Expense.request_id == r.id).scalar()
        total_expenses += float(exps or 0)
    return {
        "project": {"code": p.code, "name": p.name, "client": p.client, "lots": p.lots},
        "dispatch_count": len(reqs),
        "domestic": sum(1 for r in reqs if r.type == "domestic"),
        "international": sum(1 for r in reqs if r.type == "international"),
        "open": sum(1 for r in reqs if r.stage != "DONE"),
        "done": sum(1 for r in reqs if r.stage == "DONE"),
        "total_expenses": total_expenses,
    }
