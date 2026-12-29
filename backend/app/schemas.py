from typing import Optional, List, Any
from pydantic import BaseModel, Field


class LoginIn(BaseModel):
    user_id: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    role: str
    active: bool
    cc_default: bool

    class Config:
        from_attributes = True


class UserCreate(BaseModel):
    id: str
    name: str
    email: str
    role: str
    password: str
    cc_default: bool = False


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    active: Optional[bool] = None
    cc_default: Optional[bool] = None
    password: Optional[str] = None


# --- Projects ---

class ProjectCreate(BaseModel):
    code: str
    name: str
    client: Optional[str] = None
    lots: int = 1


class ProjectOut(BaseModel):
    code: str
    name: str
    client: Optional[str]
    lots: int
    totals: Any = {}
    created_at: int

    class Config:
        from_attributes = True


# --- Requests ---

class RequestCreate(BaseModel):
    type: str  # domestic | international
    project_code: str
    project_name: Optional[str] = None
    location: Optional[str] = None
    destination: Optional[str] = None
    special_requests: Optional[str] = None
    vehicle_size: Optional[str] = None
    approx_weight: Optional[float] = None
    weight: Optional[float] = None
    container_size: Optional[str] = None
    dispatch_date: Optional[int] = None
    lot: Optional[int] = 1
    do_no: Optional[str] = None
    do_lines: Optional[list] = None
    freight: Optional[str] = "ievo"
    unloading: Optional[str] = "ievo"


class DispatchDecision(BaseModel):
    accept: bool
    vehicle_size: Optional[str] = None
    trucks_needed: Optional[int] = None
    note: Optional[str] = None


class ApproverDecision(BaseModel):
    approve: bool
    note: Optional[str] = None


class InfoRequest(BaseModel):
    note: str


class TruckCreate(BaseModel):
    truck_no: Optional[str] = None
    transporter: Optional[str] = None
    condition: Optional[str] = None
    eta: Optional[int] = None
    driver_name: Optional[str] = None
    driver_phone: Optional[str] = None
    vehicle_size: Optional[str] = None
    dest: Optional[str] = None
    km: Optional[float] = None
    km_rate: Optional[float] = None
    owner: Optional[str] = "ievo"
    vendor_id: Optional[int] = None


class TruckDriverUpdate(BaseModel):
    truck_no: Optional[str] = None
    condition: Optional[str] = None
    eta: Optional[int] = None
    driver_name: Optional[str] = None
    driver_phone: Optional[str] = None
    location: Optional[str] = None


class TruckStatusUpdate(BaseModel):
    status: Optional[str] = None
    location: Optional[str] = None
    km_done: Optional[float] = None
    note: Optional[str] = None
    factory_in: Optional[int] = None
    factory_out: Optional[int] = None
    dispatched_at: Optional[int] = None
    delivered_at: Optional[int] = None
    reached_at: Optional[int] = None
    loaded_at: Optional[int] = None
    out_note: Optional[str] = None


class TruckDocsUpdate(BaseModel):
    inv_no: Optional[str] = None
    inv_date: Optional[str] = None
    invoice: Optional[bool] = None
    eway: Optional[bool] = None
    packing: Optional[bool] = None


class WaterTestIn(BaseModel):
    passed: bool


class ContainerCreate(BaseModel):
    booking_no: str
    container_no: str
    size: str
    stuffing_location: Optional[str] = None
    shipping_line: Optional[str] = None
    vehicle: Optional[str] = None
    booking_loc: Optional[str] = None


class ContainerStatusIn(BaseModel):
    status: str  # Accepted | Needs repair | Returned


# --- Expenses ---

class ExpenseCreate(BaseModel):
    kind: str
    amount: float
    expense_type: Optional[str] = "request"
    ref: Optional[str] = None
    owner: Optional[str] = "ievo"
    note: Optional[str] = None


class ExpenseOut(BaseModel):
    id: int
    request_id: str
    project_code: Optional[str]
    kind: str
    ref: Optional[str]
    expense_type: Optional[str]
    owner: Optional[str]
    amount: float
    note: Optional[str]
    actor_id: Optional[str]
    created_at: int

    class Config:
        from_attributes = True


# --- Track Entries ---

class TrackCreate(BaseModel):
    truck_id: Optional[int] = None
    truck_no: Optional[str] = None
    status: Optional[str] = None
    location: Optional[str] = None
    note: Optional[str] = None


class TrackOut(BaseModel):
    id: int
    request_id: str
    truck_id: Optional[int]
    truck_no: Optional[str]
    status: Optional[str]
    location: Optional[str]
    note: Optional[str]
    actor_name: Optional[str]
    created_at: int

    class Config:
        from_attributes = True


# --- Vendors ---

class VendorCreate(BaseModel):
    name: str
    contact: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    region: Optional[str] = None
    vehicle_types: Optional[list] = []


class VendorOut(BaseModel):
    id: int
    name: str
    contact: Optional[str]
    phone: Optional[str]
    email: Optional[str]
    region: Optional[str]
    vehicle_types: Any = []
    rating: Optional[float]
    active: bool
    created_at: int

    class Config:
        from_attributes = True


# --- Fleet Vehicles ---

class VehicleCreate(BaseModel):
    number: str
    vehicle_size: Optional[str] = None
    driver_name: Optional[str] = None
    driver_phone: Optional[str] = None
    km_rate: Optional[float] = None


class VehicleOut(BaseModel):
    id: int
    number: str
    vehicle_size: Optional[str]
    driver_name: Optional[str]
    driver_phone: Optional[str]
    km_rate: Optional[float]
    active: bool
    created_at: int

    class Config:
        from_attributes = True


# --- Output models ---

class RequestOut(BaseModel):
    id: str
    type: str
    project_code: str
    project_name: Optional[str]
    location: Optional[str]
    destination: Optional[str]
    special_requests: Optional[str]
    requester_id: str
    stage: str
    vehicle_size: Optional[str]
    approx_weight: Optional[float]
    trucks_needed: Optional[int]
    weight: Optional[float]
    container_size: Optional[str]
    dispatch_date: Optional[int]
    flagged: bool
    approver_note: Optional[str]
    lot: Optional[int]
    do_no: Optional[str]
    do_lines: Any = []
    freight: Optional[str]
    unloading: Optional[str]
    created_at: int
    closed_at: Optional[int]

    class Config:
        from_attributes = True


class TruckOut(BaseModel):
    id: int
    request_id: str
    truck_no: Optional[str]
    transporter: Optional[str]
    condition: Optional[str]
    eta: Optional[int]
    driver_name: Optional[str]
    driver_phone: Optional[str]
    water_test: str
    status: str
    location: Optional[str]
    loaded: bool
    factory_in: Optional[int]
    factory_out: Optional[int]
    vehicle_size: Optional[str]
    km: Optional[float]
    km_done: Optional[float]
    dest: Optional[str]
    owner: Optional[str]
    km_rate: Optional[float]
    docs: Any = {}
    dispatched_at: Optional[int]
    delivered_at: Optional[int]
    reached_at: Optional[int]
    loaded_at: Optional[int]
    items: Any = []
    out_note: Optional[str]
    vendor_id: Optional[int]

    class Config:
        from_attributes = True


class ContainerOut(BaseModel):
    id: int
    request_id: str
    booking_no: Optional[str]
    container_no: Optional[str]
    size: Optional[str]
    stuffing_location: Optional[str]
    shipping_line: Optional[str]
    vehicle: Optional[str]
    water_test: str
    status: str
    factory_in: Optional[int]
    accepted_at: Optional[int]
    deadline: Optional[int]
    exited_at: Optional[int]
    exit_late: bool
    alert_sent: bool
    booking_loc: Optional[str]
    booked_at: Optional[int]

    class Config:
        from_attributes = True


class AuditOut(BaseModel):
    id: int
    request_id: str
    actor_name: str
    action: str
    field: Optional[str]
    old_value: Optional[str]
    new_value: Optional[str]
    created_at: int

    class Config:
        from_attributes = True


class NotificationOut(BaseModel):
    id: int
    request_id: Optional[str]
    to_emails: List[str]
    cc_emails: List[str]
    subject: str
    body: str
    kind: str
    created_at: int

    class Config:
        from_attributes = True


class RequestDetail(RequestOut):
    trucks: List[TruckOut] = []
    containers: List[ContainerOut] = []
    logs: List[AuditOut] = []
    expenses: List[ExpenseOut] = []
    track_entries: List[TrackOut] = []
