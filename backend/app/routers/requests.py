from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..auth import get_current_user, require_role
from ..domain import STAGE, stage_of, LEAD_TIME_MS, TAT_MS, NOTIFY
from ..services import add_log, send_mail
from ..models import now_ms

router = APIRouter(prefix="/requests", tags=["requests"])


def next_id(db: Session, type_: str) -> str:
    prefix = "DOM" if type_ == "domestic" else "INT"
    count = db.query(models.DispatchRequest).filter(models.DispatchRequest.type == type_).count()
    return f"{prefix}-{count + 1:04d}"


def get_or_404(db: Session, req_id: str) -> models.DispatchRequest:
    req = db.query(models.DispatchRequest).filter(models.DispatchRequest.id == req_id).first()
    if not req:
        raise HTTPException(404, "Request not found")
    return req


def assert_actor(req: models.DispatchRequest, user: models.User):
    """G-4/G-5: only the role whose turn it is (or superadmin) can act, and only in the current stage."""
    actor = stage_of(req)["actor"]
    if user.role != "superadmin" and user.role != actor:
        raise HTTPException(403, f"This request is waiting on {actor}, not {user.role}")


@router.get("", response_model=list[schemas.RequestOut])
def list_requests(
    type: Optional[str] = Query(None),
    stage: Optional[str] = None,
    project_code: Optional[str] = None,
    location: Optional[str] = None,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """U-1..U-5 Unified dashboard: domestic/international split, filterable."""
    q = db.query(models.DispatchRequest)
    if type:
        q = q.filter(models.DispatchRequest.type == type)
    if stage:
        q = q.filter(models.DispatchRequest.stage == stage)
    if project_code:
        q = q.filter(models.DispatchRequest.project_code == project_code)
    if location:
        q = q.filter(models.DispatchRequest.location == location)
    if user.role == "pmc":
        q = q.filter(models.DispatchRequest.requester_id == user.id)
    return q.order_by(models.DispatchRequest.created_at.desc()).all()


@router.get("/{req_id}", response_model=schemas.RequestDetail)
def get_request(req_id: str, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return get_or_404(db, req_id)


@router.post("", response_model=schemas.RequestDetail)
def create_request(body: schemas.RequestCreate, db: Session = Depends(get_db),
                    user: models.User = Depends(require_role("pmc"))):
    """Step 1: PMC raises request. D-1/I-1: mandatory fields enforced; international gets the 72h lead-time check."""
    if body.type not in ("domestic", "international"):
        raise HTTPException(400, "type must be 'domestic' or 'international'")

    if body.type == "domestic":
        if not body.project_code or not body.location:
            raise HTTPException(400, "Project code and location are mandatory for a domestic request")
        stage, flagged = "D1", False
    else:
        if not body.project_code or not body.dispatch_date:
            raise HTTPException(400, "Project code and dispatch date are mandatory for an international request")
        if body.container_size not in ("20", "40"):
            raise HTTPException(400, "Container size must be 20 or 40 (I-2)")
        lead = body.dispatch_date - now_ms()
        flagged = lead < LEAD_TIME_MS
        stage = "I0" if flagged else "I1"  # I-3: <72h is flagged for Ojas's approval

    req = models.DispatchRequest(
        id=next_id(db, body.type),
        type=body.type,
        project_code=body.project_code,
        project_name=body.project_name,
        location=body.location,
        destination=body.destination,
        special_requests=body.special_requests,
        requester_id=user.id,
        stage=stage,
        vehicle_size=body.vehicle_size,
        approx_weight=body.approx_weight,
        weight=body.weight,
        container_size=body.container_size,
        dispatch_date=body.dispatch_date,
        flagged=flagged,
        lot=body.lot or 1,
        do_no=body.do_no,
        do_lines=body.do_lines or [],
        freight=body.freight or "ievo",
        unloading=body.unloading or "ievo",
        created_at=now_ms(),
    )
    db.add(req)
    db.flush()
    add_log(db, req, user, f"Request raised ({body.type})")
    send_mail(db, req, NOTIFY["request_raised"], f"New {body.type} DO raised: {req.id}",
              f"{user.name} raised {req.id} for project {req.project_code}.")
    if flagged:
        add_log(db, req, None, "FLAGGED: less than 72 hours notice. Sent to Ojas for approval")
        send_mail(db, req, NOTIFY["lead_time_flag"], f"FLAGGED: {req.id} has less than 72h notice",
                  f"{req.id} was raised with only {round((body.dispatch_date - now_ms()) / 3600000, 1)}h notice "
                  f"(72h required). Needs Ojas's approval.", kind="alert")
    db.commit()
    db.refresh(req)
    return req


# ---------- Domestic workflow ----------

@router.post("/{req_id}/dispatch-decision", response_model=schemas.RequestDetail)
def dispatch_decision(req_id: str, body: schemas.DispatchDecision, db: Session = Depends(get_db),
                       user: models.User = Depends(require_role("dispatch"))):
    """Step 2: Dispatch team accepts or returns the request (D-1)."""
    req = get_or_404(db, req_id)
    assert_actor(req, user)
    if req.type != "domestic":
        raise HTTPException(400, "Only domestic requests use dispatch-decision")
    if body.accept:
        req.stage = "D2"
        req.vehicle_size = body.vehicle_size or req.vehicle_size
        req.trucks_needed = body.trucks_needed or req.trucks_needed or 1
        add_log(db, req, user, "Accepted by Dispatch. Sent to Logistics", "stage", "D1", "D2")
        send_mail(db, req, NOTIFY["dispatch_decision"], f"Dispatch accepted {req.id}",
                   f"Vehicles: {req.trucks_needed} x {req.vehicle_size}.")
    else:
        req.stage = "DR"
        add_log(db, req, user, f"Returned by Dispatch: {body.note or 'no reason given'}", "stage", "D1", "DR")
        send_mail(db, req, NOTIFY["dispatch_decision"], f"Request returned by Dispatch: {req.id}", body.note or "")
    db.commit()
    db.refresh(req)
    return req


@router.post("/{req_id}/trucks", response_model=schemas.TruckOut)
def book_truck(req_id: str, body: schemas.TruckCreate, db: Session = Depends(get_db),
               user: models.User = Depends(require_role("logistics"))):
    """Step 3: Logistics calls a truck and books it (D2 -> D3 once driver details land)."""
    req = get_or_404(db, req_id)
    assert_actor(req, user)
    if req.type != "domestic":
        raise HTTPException(400, "Only domestic requests have trucks")
    t = models.Truck(
        request_id=req.id, truck_no=body.truck_no, transporter=body.transporter,
        condition=body.condition, eta=body.eta, driver_name=body.driver_name,
        driver_phone=body.driver_phone, water_test="pending", status="booked",
        vehicle_size=body.vehicle_size, dest=body.dest, km=body.km,
        km_rate=body.km_rate, owner=body.owner or "ievo",
        vendor_id=body.vendor_id,
        created_at=now_ms(), updated_at=now_ms(),
    )
    db.add(t)
    req.stage = "D3"
    add_log(db, req, user, f"Truck booked: {body.truck_no or '(number pending)'}", "stage", "D2", "D3")
    send_mail(db, req, NOTIFY["truck_details"], f"Truck booked for {req.id}", f"Truck {body.truck_no} booked.")
    db.commit()
    db.refresh(t)
    return t


@router.patch("/{req_id}/trucks/{truck_id}/driver", response_model=schemas.TruckOut)
def update_driver_details(req_id: str, truck_id: int, body: schemas.TruckDriverUpdate,
                           db: Session = Depends(get_db),
                           user: models.User = Depends(require_role("coordinator"))):
    """Step 4: Truck Coordinator (Meerut) enters driver/truck fields only (D-2 fixed template)."""
    req = get_or_404(db, req_id)
    t = db.query(models.Truck).filter(models.Truck.id == truck_id, models.Truck.request_id == req.id).first()
    if not t:
        raise HTTPException(404, "Truck not found")
    assert_actor(req, user)
    for field in ("truck_no", "condition", "eta", "driver_name", "driver_phone", "location"):
        val = getattr(body, field)
        if val is not None:
            old = getattr(t, field)
            setattr(t, field, val)
            if field == "eta" and old is not None:
                # D-4: ETA changes are logged as new versions, never silently overwritten
                add_log(db, req, user, "ETA changed", "eta", old, val)
    t.updated_at = now_ms()
    req.stage = "D4"
    add_log(db, req, user, f"Driver/truck details entered for {t.truck_no}", "stage", "D3", "D4")
    send_mail(db, req, NOTIFY["truck_details"], f"Driver details entered for {req.id}",
              f"Truck {t.truck_no}, driver {t.driver_name} ({t.driver_phone}), ETA set.")
    db.commit()
    db.refresh(t)
    return t


@router.post("/{req_id}/trucks/{truck_id}/water-test", response_model=schemas.TruckOut)
def truck_water_test(req_id: str, truck_id: int, body: schemas.WaterTestIn, db: Session = Depends(get_db),
                      user: models.User = Depends(require_role("quality"))):
    """Step 5: Quality team records pass/fail (D-3: fail returns the request to Logistics)."""
    req = get_or_404(db, req_id)
    t = db.query(models.Truck).filter(models.Truck.id == truck_id, models.Truck.request_id == req.id).first()
    if not t:
        raise HTTPException(404, "Truck not found")
    assert_actor(req, user)
    t.water_test = "passed" if body.passed else "failed"
    t.updated_at = now_ms()
    if body.passed:
        req.stage = "D5"
        add_log(db, req, user, f"Water test PASSED for {t.truck_no}", "stage", "D4", "D5")
    else:
        req.stage = "D2"
        add_log(db, req, user, f"Water test FAILED for {t.truck_no}. Returned to Logistics", "stage", "D4", "D2")
    send_mail(db, req, NOTIFY["water_test"], f"Water test result for {req.id}",
              f"Truck {t.truck_no}: {'passed' if body.passed else 'failed'}.")
    db.commit()
    db.refresh(t)
    return t


@router.post("/{req_id}/trucks/{truck_id}/load", response_model=schemas.TruckOut)
def confirm_loading(req_id: str, truck_id: int, db: Session = Depends(get_db),
                     user: models.User = Depends(require_role("dispatch"))):
    """Step 6: Dispatch confirms final loading. Water test must have passed first (D-3)."""
    req = get_or_404(db, req_id)
    t = db.query(models.Truck).filter(models.Truck.id == truck_id, models.Truck.request_id == req.id).first()
    if not t:
        raise HTTPException(404, "Truck not found")
    assert_actor(req, user)
    if t.water_test != "passed":
        raise HTTPException(400, "Water test must pass before loading can be confirmed (D-3)")
    t.loaded = True
    t.status = "dispatched"
    t.updated_at = now_ms()
    add_log(db, req, user, f"{t.truck_no} loaded and dispatched")
    send_mail(db, req, NOTIFY["loading_complete"], f"Truck loaded for {req.id}", f"{t.truck_no} loaded and dispatched.")
    db.commit()
    db.refresh(t)
    return t


@router.post("/{req_id}/facility-status", response_model=schemas.RequestDetail)
def facility_status(req_id: str, db: Session = Depends(get_db),
                     user: models.User = Depends(require_role("dispatch"))):
    """Step 7: Dispatch updates facility status on the dashboard — closes the request."""
    req = get_or_404(db, req_id)
    if req.type != "domestic":
        raise HTTPException(400, "Only domestic requests use facility-status")
    trucks = db.query(models.Truck).filter(models.Truck.request_id == req.id).all()
    if not trucks or any(t.status != "dispatched" for t in trucks):
        raise HTTPException(400, "All trucks must be loaded and dispatched first")
    req.stage = "DONE"
    req.closed_at = now_ms()
    add_log(db, req, user, "Facility status updated. Dispatch completed", "stage", "D5", "DONE")
    send_mail(db, req, NOTIFY["loading_complete"], f"Dispatch completed: {req.id}", "All trucks dispatched.")
    db.commit()
    db.refresh(req)
    return req


# ---------- International workflow ----------

@router.post("/{req_id}/approver-decision", response_model=schemas.RequestDetail)
def approver_decision(req_id: str, body: schemas.ApproverDecision, db: Session = Depends(get_db),
                       user: models.User = Depends(require_role("approver"))):
    """I-3: Ojas approves or rejects a flagged (<72h) international request."""
    req = get_or_404(db, req_id)
    assert_actor(req, user)
    if req.type != "international" or req.stage != "I0":
        raise HTTPException(400, "Not waiting on approver decision")
    req.approver_note = body.note
    if body.approve:
        req.stage = "I1"
        add_log(db, req, user, f"Flagged request approved by Ojas: {body.note or ''}", "stage", "I0", "I1")
    else:
        req.stage = "IR"
        add_log(db, req, user, f"Flagged request rejected by Ojas: {body.note or ''}", "stage", "I0", "IR")
    send_mail(db, req, NOTIFY["container_status"], f"Flagged request {'approved' if body.approve else 'rejected'}: {req.id}",
              body.note or "")
    db.commit()
    db.refresh(req)
    return req


@router.post("/{req_id}/containers", response_model=schemas.ContainerOut)
def book_container(req_id: str, body: schemas.ContainerCreate, db: Session = Depends(get_db),
                    user: models.User = Depends(require_role("export"))):
    """Step 3 (international): Dinesh books a container."""
    req = get_or_404(db, req_id)
    assert_actor(req, user)
    if req.type != "international":
        raise HTTPException(400, "Only international requests have containers")
    c = models.Container(
        request_id=req.id, booking_no=body.booking_no, container_no=body.container_no,
        size=body.size, stuffing_location=body.stuffing_location, shipping_line=body.shipping_line,
        vehicle=body.vehicle, water_test="pending", status="Booked",
        created_at=now_ms(), updated_at=now_ms(),
    )
    db.add(c)
    add_log(db, req, user, f"Container booked: {body.container_no} (booking {body.booking_no})")
    send_mail(db, req, NOTIFY["container_status"], f"Container booked for {req.id}", f"Container {body.container_no} booked.")
    db.commit()
    db.refresh(c)
    return c


@router.post("/{req_id}/containers/{cid}/water-test", response_model=schemas.ContainerOut)
def container_water_test(req_id: str, cid: int, body: schemas.WaterTestIn, db: Session = Depends(get_db),
                          user: models.User = Depends(require_role("export"))):
    """Step 4 (international): Dinesh records pass/fail on the container."""
    req = get_or_404(db, req_id)
    c = db.query(models.Container).filter(models.Container.id == cid, models.Container.request_id == req.id).first()
    if not c:
        raise HTTPException(404, "Container not found")
    assert_actor(req, user)
    c.water_test = "passed" if body.passed else "failed"
    c.updated_at = now_ms()
    add_log(db, req, user, f"Water test {'PASSED' if body.passed else 'FAILED'} for container {c.container_no}")
    send_mail(db, req, NOTIFY["container_status"], f"Container water test for {req.id}",
              f"Container {c.container_no}: {'passed' if body.passed else 'failed'}.")
    db.commit()
    db.refresh(c)
    return c


@router.post("/{req_id}/containers/{cid}/status", response_model=schemas.ContainerOut)
def container_status(req_id: str, cid: int, body: schemas.ContainerStatusIn, db: Session = Depends(get_db),
                      user: models.User = Depends(require_role("export"))):
    """Step 5 (international): Accepted / Needs repair / Returned. Accepted starts the 24h TAT timer (I-4)."""
    req = get_or_404(db, req_id)
    c = db.query(models.Container).filter(models.Container.id == cid, models.Container.request_id == req.id).first()
    if not c:
        raise HTTPException(404, "Container not found")
    assert_actor(req, user)
    if body.status not in ("Accepted", "Needs repair", "Returned"):
        raise HTTPException(400, "status must be Accepted, Needs repair or Returned")
    c.status = body.status
    c.updated_at = now_ms()
    if body.status == "Accepted":
        c.accepted_at = now_ms()
        c.deadline = c.accepted_at + TAT_MS
        req.stage = "I3"
        add_log(db, req, user, f"Container {c.container_no} accepted. 24-hour exit timer started", "stage", "I2", "I3")
    else:
        add_log(db, req, user, f"Container {c.container_no} status: {body.status}")
    send_mail(db, req, NOTIFY["container_status"], f"Container status change for {req.id}",
              f"Container {c.container_no}: {body.status}.")
    db.commit()
    db.refresh(c)
    return c


@router.post("/{req_id}/containers/{cid}/exit", response_model=schemas.ContainerOut)
def container_exit(req_id: str, cid: int, db: Session = Depends(get_db),
                    user: models.User = Depends(require_role("export"))):
    """Step 6 (international): mark container Exited. Closes the request once all containers have exited."""
    req = get_or_404(db, req_id)
    c = db.query(models.Container).filter(models.Container.id == cid, models.Container.request_id == req.id).first()
    if not c:
        raise HTTPException(404, "Container not found")
    assert_actor(req, user)
    c.exited_at = now_ms()
    c.exit_late = c.deadline is not None and c.exited_at > c.deadline
    c.status = "Exited"
    c.updated_at = now_ms()
    add_log(db, req, user, f"Container {c.container_no} exited" + (" (late — past 24h TAT)" if c.exit_late else " within 24 hours"))

    all_containers = db.query(models.Container).filter(models.Container.request_id == req.id).all()
    if all(x.status == "Exited" for x in all_containers):
        req.stage = "DONE"
        req.closed_at = now_ms()
        add_log(db, req, None, "All containers exited. International DO completed", "stage", "I3", "DONE")
        send_mail(db, req, NOTIFY["loading_complete"], f"International DO completed: {req.id}", "All containers exited.")
    db.commit()
    db.refresh(c)
    return c


@router.post("/check-tat-alerts")
def check_tat_alerts(db: Session = Depends(get_db), _: models.User = Depends(get_current_user)):
    """I-4: alert Ojas and Dinesh if a container is not marked Exited within 24h of acceptance.
    Call periodically (APScheduler job, see main.py) or on demand."""
    now = now_ms()
    breached = (
        db.query(models.Container)
        .filter(models.Container.status != "Exited", models.Container.deadline.isnot(None),
                models.Container.deadline < now, models.Container.alert_sent == False)  # noqa: E712
        .all()
    )
    sent = []
    for c in breached:
        req = db.query(models.DispatchRequest).filter(models.DispatchRequest.id == c.request_id).first()
        c.alert_sent = True
        add_log(db, req, None, f"ALERT: container {c.container_no} not exited within 24h of acceptance")
        send_mail(db, req, NOTIFY["container_breach"], f"ALERT: container {c.container_no} overdue for exit (fine risk)",
                  f"Container {c.container_no} was accepted at {c.accepted_at} and is overdue "
                  f"(deadline was {c.deadline}).", kind="alert")
        sent.append(c.id)
    db.commit()
    return {"alerted_containers": sent}


@router.get("/{req_id}/audit", response_model=list[schemas.AuditOut])
def get_audit(req_id: str, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    get_or_404(db, req_id)
    return (
        db.query(models.AuditLog)
        .filter(models.AuditLog.request_id == req_id)
        .order_by(models.AuditLog.created_at)
        .all()
    )


# ---------- INFO stage (more info needed) ----------

@router.post("/{req_id}/info-needed", response_model=schemas.RequestDetail)
def request_info(req_id: str, body: schemas.InfoRequest, db: Session = Depends(get_db),
                 user: models.User = Depends(get_current_user)):
    req = get_or_404(db, req_id)
    prev = req.stage
    req.stage = "INFO"
    add_log(db, req, user, f"More info requested: {body.note}", "stage", prev, "INFO")
    send_mail(db, req, NOTIFY["info_needed"], f"More info needed for {req.id}", body.note)
    db.commit()
    db.refresh(req)
    return req


@router.post("/{req_id}/info-reply", response_model=schemas.RequestDetail)
def reply_info(req_id: str, body: schemas.InfoRequest, db: Session = Depends(get_db),
               user: models.User = Depends(require_role("pmc"))):
    req = get_or_404(db, req_id)
    if req.stage != "INFO":
        raise HTTPException(400, "Request is not waiting for info")
    req.stage = "D1"
    add_log(db, req, user, f"Info provided: {body.note}", "stage", "INFO", "D1")
    db.commit()
    db.refresh(req)
    return req


# ---------- Truck status updates ----------

@router.patch("/{req_id}/trucks/{truck_id}/status", response_model=schemas.TruckOut)
def update_truck_status(req_id: str, truck_id: int, body: schemas.TruckStatusUpdate,
                        db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    req = get_or_404(db, req_id)
    t = db.query(models.Truck).filter(models.Truck.id == truck_id, models.Truck.request_id == req.id).first()
    if not t:
        raise HTTPException(404, "Truck not found")
    for field in ("status", "location", "km_done", "factory_in", "factory_out",
                  "dispatched_at", "delivered_at", "reached_at", "loaded_at", "out_note"):
        val = getattr(body, field, None)
        if val is not None:
            setattr(t, field, val)
    if body.note:
        add_log(db, req, user, f"Truck {t.truck_no} update: {body.note}")
    t.updated_at = now_ms()
    if body.km_done:
        t.km_done_at = now_ms()
    db.commit()
    db.refresh(t)
    return t


# ---------- Truck docs ----------

@router.patch("/{req_id}/trucks/{truck_id}/docs", response_model=schemas.TruckOut)
def update_truck_docs(req_id: str, truck_id: int, body: schemas.TruckDocsUpdate,
                      db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    req = get_or_404(db, req_id)
    t = db.query(models.Truck).filter(models.Truck.id == truck_id, models.Truck.request_id == req.id).first()
    if not t:
        raise HTTPException(404, "Truck not found")
    docs = dict(t.docs or {})
    for field in ("inv_no", "inv_date", "invoice", "eway", "packing"):
        val = getattr(body, field, None)
        if val is not None:
            docs[field] = val
    t.docs = docs
    t.updated_at = now_ms()
    add_log(db, req, user, f"Finance docs updated for truck {t.truck_no}")
    db.commit()
    db.refresh(t)
    return t


# ---------- Security gate ----------

@router.post("/{req_id}/trucks/{truck_id}/gate-in", response_model=schemas.TruckOut)
def truck_gate_in(req_id: str, truck_id: int, db: Session = Depends(get_db),
                  user: models.User = Depends(get_current_user)):
    req = get_or_404(db, req_id)
    t = db.query(models.Truck).filter(models.Truck.id == truck_id, models.Truck.request_id == req.id).first()
    if not t:
        raise HTTPException(404, "Truck not found")
    t.factory_in = now_ms()
    t.updated_at = now_ms()
    add_log(db, req, user, f"Truck {t.truck_no} entered factory gate")
    db.commit()
    db.refresh(t)
    return t


@router.post("/{req_id}/trucks/{truck_id}/gate-out", response_model=schemas.TruckOut)
def truck_gate_out(req_id: str, truck_id: int, db: Session = Depends(get_db),
                   user: models.User = Depends(get_current_user)):
    req = get_or_404(db, req_id)
    t = db.query(models.Truck).filter(models.Truck.id == truck_id, models.Truck.request_id == req.id).first()
    if not t:
        raise HTTPException(404, "Truck not found")
    t.factory_out = now_ms()
    t.updated_at = now_ms()
    add_log(db, req, user, f"Truck {t.truck_no} exited factory gate")
    db.commit()
    db.refresh(t)
    return t
