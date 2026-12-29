from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..auth import get_current_user, require_role, hash_password
from ..models import now_ms

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[schemas.UserOut])
def list_users(db: Session = Depends(get_db), _: models.User = Depends(get_current_user)):
    # Oversight roles are read-only here too (G-4); anyone signed in may see the directory to pick recipients.
    return db.query(models.User).order_by(models.User.name).all()


@router.post("", response_model=schemas.UserOut)
def create_user(body: schemas.UserCreate, db: Session = Depends(get_db),
                 admin: models.User = Depends(require_role("superadmin"))):
    if db.query(models.User).filter(models.User.id == body.id).first():
        raise HTTPException(400, "User id already exists")
    u = models.User(
        id=body.id, name=body.name, email=body.email, role=body.role,
        password_hash=hash_password(body.password), active=True,
        cc_default=body.cc_default, created_at=now_ms(),
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


@router.patch("/{user_id}", response_model=schemas.UserOut)
def update_user(user_id: str, body: schemas.UserUpdate, db: Session = Depends(get_db),
                 admin: models.User = Depends(require_role("superadmin"))):
    u = db.query(models.User).filter(models.User.id == user_id).first()
    if not u:
        raise HTTPException(404, "User not found")
    data = body.model_dump(exclude_unset=True)
    if "password" in data and data["password"]:
        u.password_hash = hash_password(data.pop("password"))
    for k, v in data.items():
        setattr(u, k, v)
    db.commit()
    db.refresh(u)
    return u
