from pydantic import BaseModel
from datetime import datetime, date
from typing import Optional

class ClientBase(BaseModel):
    full_name: str
    email: Optional[str] = None
    phone: str
    address: Optional[str] = None
    company_name: Optional[str] = None

class ClientCreate(ClientBase):
    pass

class Client(ClientBase):
    id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

class DeviceBase(BaseModel):
    device_type: str
    brand: str
    model: str
    serial_number: Optional[str] = None
    problem_description: str
    accessories: Optional[str] = None

class DeviceCreate(DeviceBase):
    client_id: int

class Device(DeviceBase):
    id: int
    client_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

class RepairOrderBase(BaseModel):
    diagnosis: Optional[str] = None
    repair_description: Optional[str] = None
    estimated_cost: Optional[float] = None
    priority: str = "medium"
    status: str = "new"

class RepairOrderCreate(RepairOrderBase):
    device_id: int
    technician_id: int = 1

class RepairOrderUpdate(BaseModel):
    diagnosis: Optional[str] = None
    repair_description: Optional[str] = None
    estimated_cost: Optional[float] = None
    final_cost: Optional[float] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    estimated_completion_date: Optional[date] = None
    actual_completion_date: Optional[date] = None

class RepairOrder(RepairOrderBase):
    id: int
    order_number: str
    device_id: int
    technician_id: int
    final_cost: Optional[float] = None
    estimated_completion_date: Optional[date] = None
    actual_completion_date: Optional[date] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

# Новые модели для экспорта
class ExportRequest(BaseModel):
    document_type: str
    order_id: Optional[int] = None
    format: str