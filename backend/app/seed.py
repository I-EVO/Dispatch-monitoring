"""Seeds default users, projects and demo data — matching the prototype's cast."""
from .database import SessionLocal, engine, Base
from . import models
from .auth import hash_password
from .models import now_ms

DEMO_PW = "ievo@123"

DEFAULT_USERS = [
    {"id": "admin", "name": "Super Admin", "role": "superadmin", "email": "admin@ievo.co.in", "cc": False},
    {"id": "pmc", "name": "PMC Team", "role": "pmc", "email": "pmc_communication@ievo.co.in", "cc": False},
    {"id": "dispatch", "name": "Dispatch Team", "role": "dispatch", "email": "dispatch@ievo.co.in", "cc": False},
    {"id": "logistics", "name": "Logistics Team", "role": "logistics", "email": "logistics@ievo.co.in", "cc": False},
    {"id": "coordinator", "name": "Truck Coordinator (Meerut)", "role": "coordinator", "email": "coordinator.meerut@ievo.co.in", "cc": False},
    {"id": "quality", "name": "Quality Team", "role": "quality", "email": "quality@ievo.co.in", "cc": False},
    {"id": "finance", "name": "Finance Team", "role": "finance", "email": "finance@ievo.co.in", "cc": False},
    {"id": "dinesh", "name": "Dinesh (Export Shipping)", "role": "export", "email": "dinesh@ievo.co.in", "cc": False},
    {"id": "ojas", "name": "Ojas", "role": "approver", "email": "ojas@ievo.co.in", "cc": False},
    {"id": "ravi", "name": "Ravi Taparia", "role": "cfo", "email": "ravi.taparia@ievo.co.in", "cc": True},
    {"id": "ujjwal", "name": "Ujjwal", "role": "cfo", "email": "ujjwal@ievo.co.in", "cc": True},
    {"id": "mk", "name": "MK", "role": "cfo", "email": "mk@ievo.co.in", "cc": False},
    {"id": "purchase", "name": "Purchase Team", "role": "purchase", "email": "purchase@ievo.co.in", "cc": False},
    {"id": "install", "name": "Installation Team", "role": "installation", "email": "install@ievo.co.in", "cc": False},
    {"id": "security", "name": "Security Gate", "role": "security", "email": "security@ievo.co.in", "cc": False},
]

DEFAULT_PROJECTS = [
    {"code": "PC2526_1402", "name": "Hotel Aurelia", "client": "Aurelia Group", "lots": 2},
    {"code": "PC2526_1105", "name": "Ritz Residences", "client": "Ritz Hotels", "lots": 1},
    {"code": "PC2526_0901", "name": "Skyline Tower", "client": "Skyline Developers", "lots": 3},
]


def run():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(models.User).count() > 0:
            return
        for u in DEFAULT_USERS:
            db.add(models.User(
                id=u["id"], name=u["name"], email=u["email"], role=u["role"],
                password_hash=hash_password(DEMO_PW), active=True, cc_default=u["cc"],
                created_at=now_ms(),
            ))
        for p in DEFAULT_PROJECTS:
            db.add(models.Project(
                code=p["code"], name=p["name"], client=p["client"],
                lots=p["lots"], created_at=now_ms(), created_by="admin",
            ))
        db.commit()
        print("Seeded", len(DEFAULT_USERS), "users and", len(DEFAULT_PROJECTS), "projects. Demo password:", DEMO_PW)
    finally:
        db.close()


if __name__ == "__main__":
    run()
