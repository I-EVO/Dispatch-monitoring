from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler

from .database import engine, Base, SessionLocal
from . import seed
from .routers import auth, users, requests as requests_router, dashboard, notifications
from .routers import projects, expenses, tracking, vendors, fleet
from .routers.requests import check_tat_alerts
from .auth import get_current_user


def run_tat_check():
    db = SessionLocal()
    try:
        # internal call: bypasses the HTTP auth dependency since this runs server-side
        from . import models
        from .domain import TAT_MS
        from .models import now_ms
        from .services import add_log, send_mail
        from .domain import NOTIFY
        now = now_ms()
        breached = (
            db.query(models.Container)
            .filter(models.Container.status != "Exited", models.Container.deadline.isnot(None),
                    models.Container.deadline < now, models.Container.alert_sent == False)  # noqa: E712
            .all()
        )
        for c in breached:
            req = db.query(models.DispatchRequest).filter(models.DispatchRequest.id == c.request_id).first()
            c.alert_sent = True
            add_log(db, req, None, f"ALERT: container {c.container_no} not exited within 24h of acceptance")
            send_mail(db, req, NOTIFY["container_breach"],
                      f"ALERT: container {c.container_no} overdue for exit (fine risk)",
                      f"Container {c.container_no} was accepted at {c.accepted_at} and is overdue.", kind="alert")
        if breached:
            db.commit()
    finally:
        db.close()


scheduler = BackgroundScheduler()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed.run()
    scheduler.add_job(run_tat_check, "interval", minutes=15, id="tat_check")
    scheduler.start()
    yield
    scheduler.shutdown()


app = FastAPI(title="I.EVO Dispatch & Logistics Platform", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(requests_router.router)
app.include_router(dashboard.router)
app.include_router(notifications.router)
app.include_router(projects.router)
app.include_router(expenses.router)
app.include_router(tracking.router)
app.include_router(vendors.router)
app.include_router(fleet.router)


@app.get("/")
def root():
    return {"name": "I.EVO Dispatch & Logistics Platform API", "status": "ok"}
