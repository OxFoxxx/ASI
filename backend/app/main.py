from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc, asc
from typing import List, Optional
from . import crud, models, database_models, export_utils
from . database import get_db, engine
import os


database_models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Repair Management System API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Repair Management System API is working!"}

@app.get("/health")
def health_check():
    return {"status": "healthy"}

# Клиенты
@app.post("/clients/", response_model=models.Client)
def create_client(client: models.ClientCreate, db: Session = Depends(get_db)):
    return crud.create_client(db=db, client=client)

@app.get("/clients/", response_model=List[models.Client])
def read_clients(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    clients = crud.get_clients(db, skip=skip, limit=limit)
    return clients

@app.get("/clients/{client_id}", response_model=models.Client)
def read_client(client_id: int, db: Session = Depends(get_db)):
    client = crud.get_client(db, client_id=client_id)
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    return client

@app.delete("/clients/{client_id}")
def delete_client(client_id: int, db: Session = Depends(get_db)):
    success = crud.delete_client(db, client_id=client_id)
    if not success:
        raise HTTPException(status_code=404, detail="Client not found")
    return {"message": "Client deleted successfully"}

# Устройства
@app.post("/devices/", response_model=models.Device)
def create_device(device: models.DeviceCreate, db: Session = Depends(get_db)):
    return crud.create_device(db=db, device=device)

@app.get("/devices/", response_model=List[models.Device])
def read_devices(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    devices = crud.get_devices(db, skip=skip, limit=limit)
    return devices

@app.get("/devices/{device_id}", response_model=models.Device)
def read_device(device_id: int, db: Session = Depends(get_db)):
    device = crud.get_device(db, device_id=device_id)
    if device is None:
        raise HTTPException(status_code=404, detail="Device not found")
    return device

@app.delete("/devices/{device_id}")
def delete_device(device_id: int, db: Session = Depends(get_db)):
    success = crud.delete_device(db, device_id=device_id)
    if not success:
        raise HTTPException(status_code=404, detail="Device not found")
    return {"message": "Device deleted successfully"}

@app.get("/repair-orders/", response_model=List[models.RepairOrder])
def read_repair_orders(
    skip: int = 0,
    limit: int = 100,
    sort_by: str = Query("created_at", description="Поле для сортировки"),
    sort_order: str = Query("desc", description="Порядок сортировки: asc или desc"),
    status: Optional[str] = Query(None, description="Фильтр по статусу"),
    priority: Optional[str] = Query(None, description="Фильтр по приоритету"),
    db: Session = Depends(get_db)
):
    query = db.query(database_models.RepairOrder)
    

    if status:
        query = query.filter(database_models.RepairOrder.status == status)
    if priority:
        query = query.filter(database_models.RepairOrder.priority == priority)
    
    
    sort_field = get_sort_field(sort_by)
    if sort_order.lower() == "asc":
        query = query.order_by(asc(sort_field))
    else:
        query = query.order_by(desc(sort_field))
    
    orders = query.offset(skip).limit(limit).all()
    return orders

def get_sort_field(sort_by: str):
    sort_fields = {
        "created_at": database_models.RepairOrder.created_at,
        "updated_at": database_models.RepairOrder.updated_at,
        "status": database_models.RepairOrder.status,
        "priority": database_models.RepairOrder.priority,
        "estimated_cost": database_models.RepairOrder.estimated_cost,
        "order_number": database_models.RepairOrder.order_number
    }
    return sort_fields.get(sort_by, database_models.RepairOrder.created_at)

@app.post("/repair-orders/", response_model=models.RepairOrder)
def create_repair_order(order: models.RepairOrderCreate, db: Session = Depends(get_db)):
    return crud.create_repair_order(db=db, order=order)

@app.get("/repair-orders/{order_id}", response_model=models.RepairOrder)
def read_repair_order(order_id: int, db: Session = Depends(get_db)):
    order = crud.get_repair_order(db, order_id=order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return order

@app.put("/repair-orders/{order_id}", response_model=models.RepairOrder)
def update_repair_order(order_id: int, order_update: models.RepairOrderUpdate, db: Session = Depends(get_db)):
    updated_order = crud.update_repair_order(db, order_id=order_id, order_update=order_update)
    if updated_order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return updated_order

@app.delete("/repair-orders/{order_id}")
def delete_repair_order(order_id: int, db: Session = Depends(get_db)):
    success = crud.delete_repair_order(db, order_id=order_id)
    if not success:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"message": "Order deleted successfully"}

# Полная информация о заказе
@app.get("/repair-orders/{order_id}/full")
def read_repair_order_full(order_id: int, db: Session = Depends(get_db)):
    order = db.query(database_models.RepairOrder).filter(database_models.RepairOrder.id == order_id).first()
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    
    device = db.query(database_models.Device).filter(database_models.Device.id == order.device_id).first()
    client = db.query(database_models.Client).filter(database_models.Client.id == device.client_id).first() if device else None
    
    return {
        "order": order,
        "device": device,
        "client": client
    }

# Опции для сортировки и фильтрации
@app.get("/repair-orders/options")
def get_order_options(db: Session = Depends(get_db)):
    statuses = db.query(database_models.RepairOrder.status).distinct().all()
    priorities = db.query(database_models.RepairOrder.priority).distinct().all()
    
    return {
        "sort_options": [
            {"value": "created_at", "label": "Дата создания"},
            {"value": "updated_at", "label": "Дата обновления"},
            {"value": "status", "label": "Статус"},
            {"value": "priority", "label": "Приоритет"},
            {"value": "estimated_cost", "label": "Стоимость"},
            {"value": "order_number", "label": "Номер заказа"}
        ],
        "statuses": [status[0] for status in statuses],
        "priorities": [priority[0] for priority in priorities]
    }

# Статистика
@app.get("/stats/dashboard")
def get_dashboard_stats(db: Session = Depends(get_db)):
    try:
        total_orders = db.query(database_models.RepairOrder).count()
        in_progress = db.query(database_models.RepairOrder).filter(
            database_models.RepairOrder.status == "in_progress"
        ).count()
        completed = db.query(database_models.RepairOrder).filter(
            database_models.RepairOrder.status == "completed"
        ).count()
        new_orders = db.query(database_models.RepairOrder).filter(
            database_models.RepairOrder.status == "new"
        ).count()
        
        return {
            "total_orders": total_orders,
            "in_progress": in_progress,
            "completed": completed,
            "new_orders": new_orders
        }
    except Exception as e:
        return {
            "total_orders": 0,
            "in_progress": 0,
            "completed": 0,
            "new_orders": 0
        }

# Новый эндпоинт для экспорта документов
@app.post("/export/")
async def export_document(export_request: models.ExportRequest, db: Session = Depends(get_db)):
    print(f"🔍 Получен запрос на экспорт: {export_request.document_type}, формат: {export_request.format}, order_id: {export_request.order_id}")
    
    try:
        if export_request.document_type == "acceptance_act" and export_request.order_id:
            print(f"📄 Генерация акта приема-передачи для заказа {export_request.order_id}")
            file_path = await export_utils.generate_acceptance_act(db, export_request.order_id, export_request.format)
        elif export_request.document_type == "orders_list":
            print("📊 Генерация списка заказов")
            file_path = await export_utils.generate_orders_list(db, export_request.format)
        elif export_request.document_type == "certificate":
            print("🏅 Генерация сертификата")
            file_path = await export_utils.generate_certificate(export_request.format)
        else:
            print(f"❌ Неверный тип документа: {export_request.document_type}")
            raise HTTPException(status_code=400, detail="Неверный тип документа или параметры")
        
        print(f"✅ Документ создан: {file_path}")
        filename = os.path.basename(file_path)
        return FileResponse(file_path, filename=filename, media_type='application/octet-stream')
    
    except Exception as e:
        print(f"❌ Ошибка при создании документа: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Ошибка при создании документа: {str(e)}")

# Эндпоинт для проверки работы экспорта
@app.get("/export/test")
def test_export():
    return {
        "message": "Экспорт работает!",
        "available_documents": {
            "acceptance_act": ["docx", "pdf"],
            "orders_list": ["xlsx", "pdf"], 
            "certificate": ["pdf"]
        }
    }