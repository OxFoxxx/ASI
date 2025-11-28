Установка и запуск

Предварительные требования

Python 3.8+
PostgreSQL 12+


1\. Установка зависимостей Python

bash

python -m venv venv

source venv/bin/activate  # Linux/MacOS

venv\\Scripts\\activate     # Windows



pip install fastapi uvicorn sqlalchemy psycopg2-binary python-docx reportlab openpyxl python-multipart

2\. Запуск сервера

bash
python run.py

3\. Запуск клиентской части

Откройте файл index.html в браузере 


API Endpoints

GET / - Проверка API
GET /health - Статус системы
GET /repair-orders/ - Список заказов
POST /repair-orders/ - Создание заказа
GET /clients/ - Список клиентов
GET /devices/ - Список устройств
POST /export/ - Экспорт документов

