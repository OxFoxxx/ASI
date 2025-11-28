from sqlalchemy import Column, Integer, String, Text, DateTime, Date, Numeric, ForeignKey
from sqlalchemy.sql import func
from .database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True)
    email = Column(String(100), unique=True, index=True)
    password_hash = Column(String(255))
    role = Column(String(20), default="technician")
    full_name = Column(String(100))
    phone = Column(String(20))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Client(Base):
    __tablename__ = "clients"
    
    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100))
    email = Column(String(100))
    phone = Column(String(20))
    address = Column(Text)
    company_name = Column(String(100))
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Device(Base):
    __tablename__ = "devices"
    
    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"))
    device_type = Column(String(50))
    brand = Column(String(50))
    model = Column(String(50))
    serial_number = Column(String(100))
    problem_description = Column(Text)
    accessories = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class RepairOrder(Base):
    __tablename__ = "repair_orders"
    
    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(20), unique=True, index=True)
    device_id = Column(Integer, ForeignKey("devices.id"))
    technician_id = Column(Integer, ForeignKey("users.id"), default=1)
    status = Column(String(20), default="new")
    priority = Column(String(10), default="medium")
    diagnosis = Column(Text)
    repair_description = Column(Text)
    estimated_cost = Column(Numeric(10, 2))
    final_cost = Column(Numeric(10, 2))
    estimated_completion_date = Column(Date)
    actual_completion_date = Column(Date)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())