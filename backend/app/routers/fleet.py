from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..auth import get_current_user
from ..models import now_ms

router = APIRouter(prefix="/fleet", tags=["fleet"])


@router.get("", response_model=list[schemas.VehicleOut])
def list_vehicles(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return db.query(models.Vehicle).order_by(models.Vehicle.number).all()


@router.post("", response_model=schemas.VehicleOut)
def add_vehicle(body: schemas.VehicleCreate, db: Session = Depends(get_db),
                user: models.User = Depends(get_current_user)):
    v = models.Vehicle(
        number=body.number, vehicle_size=body.vehicle_size,
        driver_name=body.driver_name, driver_phone=body.driver_phone,
        km_rate=body.km_rate, created_at=now_ms(),
    )
    db.add(v)
    db.commit()
    db.refresh(v)
    return v


@router.get("/{vid}", response_model=schemas.VehicleOut)
def get_vehicle(vid: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    v = db.query(models.Vehicle).filter(models.Vehicle.id == vid).first()
    if not v:
        raise HTTPException(404, "Vehicle not found")
    return v


@router.patch("/{vid}", response_model=schemas.VehicleOut)
def update_vehicle(vid: int, body: schemas.VehicleCreate, db: Session = Depends(get_db),
                   user: models.User = Depends(get_current_user)):
    v = db.query(models.Vehicle).filter(models.Vehicle.id == vid).first()
    if not v:
        raise HTTPException(404, "Vehicle not found")
    for field in ("number", "vehicle_size", "driver_name", "driver_phone", "km_rate"):
        val = getattr(body, field, None)
        if val is not None:
            setattr(v, field, val)
    db.commit()
    db.refresh(v)
    return v


@router.delete("/{vid}")
def delete_vehicle(vid: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    v = db.query(models.Vehicle).filter(models.Vehicle.id == vid).first()
    if not v:
        raise HTTPException(404, "Vehicle not found")
    v.active = False
    db.commit()
    return {"ok": True}
