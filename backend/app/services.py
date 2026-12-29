import json
from sqlalchemy.orm import Session
from . import models
from .models import now_ms


def add_log(db: Session, req: models.DispatchRequest, actor: models.User, action: str,
            field: str | None = None, old_value=None, new_value=None):
    """G-2 Immutable audit log: append-only, server-timestamped. Never updated or deleted."""
    entry = models.AuditLog(
        request_id=req.id,
        actor_id=actor.id if actor else None,
        actor_name=actor.name if actor else "System",
        action=action,
        field=field,
        old_value=str(old_value) if old_value is not None else None,
        new_value=str(new_value) if new_value is not None else None,
        created_at=now_ms(),
    )
    db.add(entry)
    return entry


def resolve_recipients(db: Session, req: models.DispatchRequest, groups: list[str]) -> tuple[list[str], list[str]]:
    """Resolve a notification-matrix group list (role names, '@req' requester, '@cc' default CC) to emails."""
    to = set()
    for g in groups:
        if g == "@req":
            u = db.query(models.User).filter(models.User.id == req.requester_id).first()
            if u and u.active:
                to.add(f"{u.name} <{u.email}>")
        elif g == "@cc":
            for u in db.query(models.User).filter(models.User.active == True, models.User.cc_default == True):
                to.add(f"{u.name} <{u.email}>")
        else:
            for u in db.query(models.User).filter(models.User.active == True, models.User.role == g):
                to.add(f"{u.name} <{u.email}>")
    return sorted(to), []


def send_mail(db: Session, req: models.DispatchRequest | None, groups: list[str], subject: str, body: str,
              kind: str = "info"):
    """G-3 Email at each stage. Stored as a Notification row (simulated inbox); wire real SMTP here later."""
    to, cc = ([], [])
    if req is not None:
        to, cc = resolve_recipients(db, req, groups)
    n = models.Notification(
        request_id=req.id if req else None,
        to_emails=json.dumps(to),
        cc_emails=json.dumps(cc),
        subject=(f"[{req.id}] " if req else "") + subject,
        body=body,
        kind=kind,
        created_at=now_ms(),
    )
    db.add(n)
    return n
