import json
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import models
from ..database import get_db
from ..auth import get_current_user

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("")
def list_notifications(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    """Each person sees only mail sent or copied to them; Super Admin sees all."""
    rows = db.query(models.Notification).order_by(models.Notification.created_at.desc()).all()
    out = []
    needle = f"<{user.email}>"
    for n in rows:
        to = json.loads(n.to_emails)
        cc = json.loads(n.cc_emails)
        if user.role != "superadmin" and not any(needle in x for x in to + cc):
            continue
        out.append({
            "id": n.id, "request_id": n.request_id, "to": to, "cc": cc,
            "subject": n.subject, "body": n.body, "kind": n.kind, "created_at": n.created_at,
        })
    return out
