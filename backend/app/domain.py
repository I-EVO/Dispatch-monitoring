"""Core workflow constants — mirrors the prototype's STAGE map, roles and notification matrix,
and the PRD's domestic/international flow (D-1..D-4, I-1..I-5, notifications matrix S7)."""

H = 3600 * 1000  # one hour in ms
TAT_MS = 24 * H  # I-4: container must exit within 24h of factory-in
LEAD_TIME_MS = 72 * H  # I-3: 72h notice required for international dispatch

ROLE_LABEL = {
    "superadmin": "Super admin",
    "pmc": "PMC",
    "dispatch": "Dispatch team",
    "logistics": "Logistics team",
    "coordinator": "Truck coordinator (Meerut)",
    "quality": "Quality team",
    "finance": "Finance team",
    "export": "Export shipping (Dinesh)",
    "approver": "Approver (Ojas)",
    "cfo": "Leadership (Ravi Taparia / MK)",
    "viewer": "View only",
    "vendor": "Truck vendor",
    "purchase": "Purchase team",
    "installation": "Installation / site team",
    "security": "Security (factory gate)",
}

STAGE = {
    "D1": {"label": "With Dispatch team", "actor": "dispatch"},
    "D2": {"label": "Logistics: book trucks", "actor": "logistics"},
    "D3": {"label": "Coordinator: driver details", "actor": "coordinator"},
    "D4": {"label": "Quality: water test", "actor": "quality"},
    "D5": {"label": "Dispatch: final loading", "actor": "dispatch"},
    "DR": {"label": "Rejected by Dispatch: PMC to re-raise", "actor": "pmc"},
    "INFO": {"label": "More info needed from PMC", "actor": "pmc"},
    "I0": {"label": "Flagged: waiting for Ojas", "actor": "approver"},
    "IR": {"label": "Rejected: PMC to re-raise", "actor": "pmc"},
    "I1": {"label": "Dinesh: container booking", "actor": "export"},
    "I2": {"label": "Dinesh: water test", "actor": "export"},
    "I3": {"label": "Container exit tracking (24h TAT)", "actor": "export"},
    "DONE": {"label": "Completed", "actor": None},
}

SEE = {
    "pmc": ["pmc", "superadmin"],
    "dispatch": ["dispatch", "superadmin"],
    "logistics": ["logistics", "superadmin"],
    "coordinator": ["coordinator", "superadmin"],
    "quality": ["quality", "superadmin"],
    "export": ["export", "superadmin"],
    "finance": ["finance", "superadmin"],
    "purchase": ["purchase", "superadmin"],
    "installation": ["installation", "superadmin"],
    "security": ["security", "superadmin"],
    "vendor": ["vendor", "superadmin"],
    "viewonly": ["approver", "cfo", "viewer", "superadmin"],
}


def stage_of(req):
    return STAGE.get(req.stage, {"label": req.stage, "actor": None})


NOTIFY = {
    "request_raised": ["dispatch", "@cc", "@req"],
    "dispatch_decision": ["logistics", "@req", "@cc"],
    "truck_details": ["dispatch", "@req", "@cc"],
    "water_test": ["dispatch", "@req"],
    "loading_complete": ["@req", "approver", "cfo", "@cc"],
    "lead_time_flag": ["approver", "export", "@cc"],
    "container_status": ["approver", "export", "@req"],
    "container_breach": ["approver", "export"],
    "info_needed": ["pmc", "@req", "@cc"],
    "expense_added": ["finance", "@cc"],
    "track_update": ["dispatch", "@req", "@cc"],
}
