from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..auth import get_current_user
from ..services import add_log
from ..models import now_ms

router = APIRouter(prefix="/requests/{req_id}/expenses", tags=["expenses"])


@router.get("", response_model=list[schemas.ExpenseOut])
def list_expenses(req_id: str, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return db.query(models.Expense).filter(models.Expense.request_id == req_id).order_by(models.Expense.created_at.desc()).all()


@router.post("", response_model=schemas.ExpenseOut)
def add_expense(req_id: str, body: schemas.ExpenseCreate, db: Session = Depends(get_db),
                user: models.User = Depends(get_current_user)):
    req = db.query(models.DispatchRequest).filter(models.DispatchRequest.id == req_id).first()
    if not req:
        raise HTTPException(404, "Request not found")
    exp = models.Expense(
        request_id=req_id, project_code=req.project_code,
        kind=body.kind, ref=body.ref, expense_type=body.expense_type,
        owner=body.owner, amount=body.amount, note=body.note,
        actor_id=user.id, created_at=now_ms(),
    )
    db.add(exp)
    add_log(db, req, user, f"Expense added: {body.kind} - Rs {body.amount}")
    db.commit()
    db.refresh(exp)
    return exp


@router.delete("/{exp_id}")
def delete_expense(req_id: str, exp_id: int, db: Session = Depends(get_db),
                   user: models.User = Depends(get_current_user)):
    exp = db.query(models.Expense).filter(models.Expense.id == exp_id, models.Expense.request_id == req_id).first()
    if not exp:
        raise HTTPException(404, "Expense not found")
    db.delete(exp)
    db.commit()
    return {"ok": True}
