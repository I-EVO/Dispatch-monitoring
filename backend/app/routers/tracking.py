from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..auth import get_current_user
from ..models import now_ms

router = APIRouter(prefix="/requests/{req_id}/track", tags=["tracking"])


@router.get("", response_model=list[schemas.TrackOut])
def list_track(req_id: str, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return db.query(models.TrackEntry).filter(models.TrackEntry.request_id == req_id).order_by(models.TrackEntry.created_at.desc()).all()


@router.post("", response_model=schemas.TrackOut)
def add_track(req_id: str, body: schemas.TrackCreate, db: Session = Depends(get_db),
              user: models.User = Depends(get_current_user)):
    req = db.query(models.DispatchRequest).filter(models.DispatchRequest.id == req_id).first()
    if not req:
        raise HTTPException(404, "Request not found")
    t = models.TrackEntry(
        request_id=req_id, truck_id=body.truck_id, truck_no=body.truck_no,
        status=body.status, location=body.location, note=body.note,
        actor_id=user.id, actor_name=user.name, created_at=now_ms(),
    )
    db.add(t)
    if body.truck_id:
        truck = db.query(models.Truck).filter(models.Truck.id == body.truck_id).first()
        if truck:
            if body.status:
                truck.status = body.status
            if body.location:
                truck.location = body.location
            truck.updated_at = now_ms()
    db.commit()
    db.refresh(t)
    return t
