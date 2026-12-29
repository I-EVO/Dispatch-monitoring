from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..auth import get_current_user
from ..models import now_ms

router = APIRouter(prefix="/vendors", tags=["vendors"])


@router.get("", response_model=list[schemas.VendorOut])
def list_vendors(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return db.query(models.Vendor).order_by(models.Vendor.name).all()


@router.post("", response_model=schemas.VendorOut)
def create_vendor(body: schemas.VendorCreate, db: Session = Depends(get_db),
                  user: models.User = Depends(get_current_user)):
    v = models.Vendor(
        name=body.name, contact=body.contact, phone=body.phone,
        email=body.email, region=body.region,
        vehicle_types=body.vehicle_types or [],
        created_at=now_ms(),
    )
    db.add(v)
    db.commit()
    db.refresh(v)
    return v


@router.get("/{vid}", response_model=schemas.VendorOut)
def get_vendor(vid: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    v = db.query(models.Vendor).filter(models.Vendor.id == vid).first()
    if not v:
        raise HTTPException(404, "Vendor not found")
    return v


@router.patch("/{vid}", response_model=schemas.VendorOut)
def update_vendor(vid: int, body: schemas.VendorCreate, db: Session = Depends(get_db),
                  user: models.User = Depends(get_current_user)):
    v = db.query(models.Vendor).filter(models.Vendor.id == vid).first()
    if not v:
        raise HTTPException(404, "Vendor not found")
    for field in ("name", "contact", "phone", "email", "region", "vehicle_types"):
        val = getattr(body, field, None)
        if val is not None:
            setattr(v, field, val)
    db.commit()
    db.refresh(v)
    return v
