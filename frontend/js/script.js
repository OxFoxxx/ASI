const API_BASE = 'http://localhost:8000';

// Переменные для сортировки и фильтрации
let currentSort = { by: 'created_at', order: 'desc' };
let currentFilters = { status: '', priority: '' };

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    initializeTabs();
    loadDashboard();
    initializeSorting();
});

// Управление табами
function initializeTabs() {
    document.querySelectorAll('.nav-btn').forEach(button => {
        button.addEventListener('click', function() {
            // Убираем активный класс у всех кнопок и вкладок
            document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
            
            // Добавляем активный класс текущей кнопке и вкладке
            this.classList.add('active');
            const tabId = this.getAttribute('data-tab');
            document.getElementById(tabId).classList.add('active');
            
            // Загружаем данные для активной вкладки
            if (tabId === 'orders') loadOrders();
            else if (tabId === 'clients') loadClients();
            else if (tabId === 'devices') loadDevices();
            else if (tabId === 'dashboard') loadDashboard();
        });
    });
}

// Модальное окно
const modal = document.getElementById('modal');
const closeBtn = document.querySelector('.close');

if (closeBtn) {
    closeBtn.onclick = () => {
        modal.style.display = 'none';
    };
}

window.onclick = (event) => {
    if (event.target === modal) {
        modal.style.display = 'none';
    }
}

// Загрузка дашборда
async function loadDashboard() {
    try {
        console.log('Loading dashboard...');
        
        // Загружаем статистику
        const stats = await fetchData('/stats/dashboard');
        console.log('Dashboard stats:', stats);
        
        // Обновляем статистику на странице
        if (document.getElementById('total-orders')) {
            document.getElementById('total-orders').textContent = stats.total_orders || 0;
        }
        if (document.getElementById('in-progress')) {
            document.getElementById('in-progress').textContent = stats.in_progress || 0;
        }
        if (document.getElementById('completed')) {
            document.getElementById('completed').textContent = stats.completed || 0;
        }
        if (document.getElementById('new-orders')) {
            document.getElementById('new-orders').textContent = stats.new_orders || 0;
        }
        
        // Загружаем последние заказы
        const orders = await fetchData('/repair-orders/?sort_by=created_at&sort_order=desc&limit=5');
        const recentOrders = orders.slice(0, 5);
        
        const ordersList = document.getElementById('recent-orders-list');
        if (ordersList) {
            if (recentOrders.length === 0) {
                ordersList.innerHTML = '<p>Нет заказов</p>';
                return;
            }
            
            ordersList.innerHTML = recentOrders.map(order => `
                <div class="order-card status-${order.status}">
                    <div class="order-header">
                        <h4>Заказ #${order.order_number}</h4>
                        <span class="status-badge status-${order.status}">${getStatusText(order.status)}</span>
                    </div>
                    <p><strong>Приоритет:</strong> ${getPriorityText(order.priority)}</p>
                    <p><strong>Дата:</strong> ${new Date(order.created_at).toLocaleDateString()}</p>
                    <div class="order-actions">
                        <button class="btn-secondary" onclick="exportDocument('acceptance_act', ${order.id}, 'docx')">Акт DOCX</button>
                        <button class="btn-secondary" onclick="exportDocument('acceptance_act', ${order.id}, 'pdf')">Акт PDF</button>
                    </div>
                </div>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
        showError('Ошибка загрузки дашборда');
    }
}

// Загрузка заказов с сортировкой и фильтрацией
async function loadOrders() {
    try {
        // Формируем URL с параметрами
        const params = new URLSearchParams({
            sort_by: currentSort.by,
            sort_order: currentSort.order,
            ...(currentFilters.status && { status: currentFilters.status }),
            ...(currentFilters.priority && { priority: currentFilters.priority })
        });

        const orders = await fetchData(`/repair-orders/?${params}`);
        console.log('Orders loaded with sorting:', currentSort, 'filters:', currentFilters);
        
        displayOrders(orders);
        updateSortIndicators();
        
    } catch (error) {
        console.error('Error loading orders:', error);
        const ordersList = document.getElementById('orders-list');
        if (ordersList) {
            ordersList.innerHTML = '<p class="error">Ошибка загрузки заказов. Проверьте подключение к серверу.</p>';
        }
    }
}

// Отображение заказов
function displayOrders(orders) {
    const ordersList = document.getElementById('orders-list');
    if (ordersList) {
        if (orders.length === 0) {
            ordersList.innerHTML = `
                <div class="no-orders">
                    <p>Нет заказов, соответствующих выбранным фильтрам</p>
                    <button class="btn-primary" onclick="clearFilters()">Сбросить фильтры</button>
                </div>
            `;
            return;
        }
        
        ordersList.innerHTML = orders.map(order => `
            <div class="order-card status-${order.status}">
                <div class="order-header">
                    <div>
                        <h4>Заказ #${order.order_number}</h4>
                        <span class="order-date">${new Date(order.created_at).toLocaleDateString()}</span>
                    </div>
                    <span class="status-badge status-${order.status}">${getStatusText(order.status)}</span>
                </div>
                
                <div class="order-priority priority-${order.priority}">
                    Приоритет: <strong>${getPriorityText(order.priority)}</strong>
                </div>
                
                <div class="order-details">
                    <p><strong>Диагностика:</strong> ${order.diagnosis || 'Не указана'}</p>
                    <p><strong>Стоимость:</strong> ${order.estimated_cost ? order.estimated_cost + ' руб.' : 'Не оценена'}</p>
                    <p><strong>Обновлено:</strong> ${new Date(order.updated_at).toLocaleDateString()}</p>
                </div>
                
                <div class="order-actions">
                    <button class="btn-primary" onclick="editOrder(${order.id})">Редактировать</button>
                    <button class="btn-secondary" onclick="viewOrderDetails(${order.id})">Подробнее</button>
                    <button class="btn-secondary" onclick="exportDocument('acceptance_act', ${order.id}, 'docx')">Акт DOCX</button>
                    <button class="btn-secondary" onclick="exportDocument('acceptance_act', ${order.id}, 'pdf')">Акт PDF</button>
                    <button class="btn-danger" onclick="deleteOrder(${order.id}, '${order.order_number}')">Удалить</button>
                </div>
            </div>
        `).join('');
    }
}

// Загрузка клиентов
async function loadClients() {
    try {
        console.log('Loading clients...');
        const clients = await fetchData('/clients/');
        
        const clientsList = document.getElementById('clients-list');
        if (clientsList) {
            if (clients.length === 0) {
                clientsList.innerHTML = '<p>Нет клиентов в базе</p>';
                return;
            }
            
            clientsList.innerHTML = clients.map(client => `
                <div class="client-card">
                    <div class="card-header">
                        <h4>${client.full_name}</h4>
                        <button class="btn-danger" onclick="deleteClient(${client.id}, '${client.full_name}')">Удалить</button>
                    </div>
                    <p><strong>Телефон:</strong> ${client.phone}</p>
                    <p><strong>Email:</strong> ${client.email || 'Не указан'}</p>
                    <p><strong>Компания:</strong> ${client.company_name || 'Не указана'}</p>
                    <p><strong>Адрес:</strong> ${client.address || 'Не указан'}</p>
                    <p><strong>Дата регистрации:</strong> ${new Date(client.created_at).toLocaleDateString()}</p>
                </div>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading clients:', error);
        const clientsList = document.getElementById('clients-list');
        if (clientsList) {
            clientsList.innerHTML = '<p class="error">Ошибка загрузки клиентов</p>';
        }
    }
}

// Загрузка устройств
async function loadDevices() {
    try {
        console.log('Loading devices...');
        const devices = await fetchData('/devices/');
        
        const devicesList = document.getElementById('devices-list');
        if (devicesList) {
            if (devices.length === 0) {
                devicesList.innerHTML = '<p>Нет устройств в базе</p>';
                return;
            }
            
            devicesList.innerHTML = devices.map(device => `
                <div class="device-card">
                    <div class="card-header">
                        <h4>${device.brand} ${device.model}</h4>
                        <button class="btn-danger" onclick="deleteDevice(${device.id}, '${device.brand} ${device.model}')">Удалить</button>
                    </div>
                    <p><strong>Тип:</strong> ${device.device_type}</p>
                    <p><strong>Проблема:</strong> ${device.problem_description}</p>
                    <p><strong>Серийный номер:</strong> ${device.serial_number || 'Не указан'}</p>
                    <p><strong>Комплектация:</strong> ${device.accessories || 'Не указана'}</p>
                    <p><strong>Дата добавления:</strong> ${new Date(device.created_at).toLocaleDateString()}</p>
                </div>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading devices:', error);
        const devicesList = document.getElementById('devices-list');
        if (devicesList) {
            devicesList.innerHTML = '<p class="error">Ошибка загрузки устройств</p>';
        }
    }
}

// Инициализация сортировки и фильтрации
async function initializeSorting() {
    try {
        const options = await fetchData('/repair-orders/options');
        
        // Обновляем фильтры статусов
        const statusFilter = document.getElementById('status-filter');
        if (statusFilter) {
            statusFilter.innerHTML = `
                <option value="">Все статусы</option>
                ${options.statuses.map(status => `
                    <option value="${status}">${getStatusText(status)}</option>
                `).join('')}
            `;
        }
        
        // Обновляем фильтры приоритетов
        const priorityFilter = document.getElementById('priority-filter');
        if (priorityFilter) {
            priorityFilter.innerHTML = `
                <option value="">Все приоритеты</option>
                ${options.priorities.map(priority => `
                    <option value="${priority}">${getPriorityText(priority)}</option>
                `).join('')}
            `;
        }
        
    } catch (error) {
        console.error('Error loading sorting options:', error);
    }
}

// Функции сортировки
function applySort(sortBy, sortOrder = null) {
    if (sortOrder) {
        currentSort.order = sortOrder;
    } else {
        // Если порядок не указан, переключаем между asc и desc
        currentSort.order = currentSort.by === sortBy && currentSort.order === 'asc' ? 'desc' : 'asc';
    }
    currentSort.by = sortBy;
    loadOrders();
}

// Функции фильтрации
function applyFilter(filterType, value) {
    currentFilters[filterType] = value;
    loadOrders();
}

function clearFilters() {
    currentFilters = { status: '', priority: '' };
    // Сбрасываем значения select'ов
    const statusFilter = document.getElementById('status-filter');
    const priorityFilter = document.getElementById('priority-filter');
    if (statusFilter) statusFilter.value = '';
    if (priorityFilter) priorityFilter.value = '';
    loadOrders();
}

// Обновление индикаторов сортировки
function updateSortIndicators() {
    // Убираем стрелки у всех кнопок
    document.querySelectorAll('.sort-btn').forEach(btn => {
        btn.classList.remove('sort-asc', 'sort-desc');
    });
    
    // Добавляем стрелку к активной кнопке
    const activeButton = document.querySelector(`[data-sort="${currentSort.by}"]`);
    if (activeButton) {
        activeButton.classList.add(`sort-${currentSort.order}`);
    }
}

// Поиск заказов
function searchOrders() {
    const searchTerm = document.getElementById('search-orders').value.toLowerCase();
    const orderCards = document.querySelectorAll('.order-card');
    
    orderCards.forEach(card => {
        const text = card.textContent.toLowerCase();
        card.style.display = text.includes(searchTerm) ? 'block' : 'none';
    });
}

// Экспорт документов
async function exportDocument(documentType, orderId = null, format) {
    console.log(`🔄 Запуск экспорта: ${documentType}, orderId: ${orderId}, format: ${format}`);
    
    try {
        const exportData = {
            document_type: documentType,
            order_id: orderId,
            format: format
        };

        console.log('📤 Отправка данных:', exportData);
        console.log('🔗 URL:', `${API_BASE}/export/`);

        const response = await fetch(`${API_BASE}/export/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(exportData)
        });

        console.log('📥 Ответ сервера:', response.status, response.statusText);

        if (response.ok) {
            const blob = await response.blob();
            console.log('📄 Получен blob:', blob.size, 'bytes');
            
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;
            
            // Генерируем имя файла
            const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
            let filename = `${documentType}_${timestamp}`;
            
            if (documentType === 'acceptance_act' && orderId) {
                filename = `acceptance_act_${orderId}_${timestamp}`;
            }
            
            a.download = `${filename}.${format}`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            
            console.log('✅ Документ успешно экспортирован');
        } else {
            const errorText = await response.text();
            console.error('❌ Ошибка от сервера:', errorText);
            throw new Error(`Ошибка при экспорте документа: ${response.status} ${response.statusText}`);
        }
    } catch (error) {
        console.error('💥 Ошибка экспорта:', error);
        alert(`Ошибка при экспорте документа: ${error.message}`);
    }
}

// Вспомогательные функции
async function fetchData(endpoint) {
    try {
        console.log(`Fetching: ${API_BASE}${endpoint}`);
        const response = await fetch(`${API_BASE}${endpoint}`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Fetch error:', error);
        throw error;
    }
}

function getStatusText(status) {
    const statuses = {
        'new': 'Новый',
        'in_progress': 'В работе',
        'completed': 'Завершен',
        'cancelled': 'Отменен'
    };
    return statuses[status] || status;
}

function getPriorityText(priority) {
    const priorities = {
        'low': 'Низкий',
        'medium': 'Средний',
        'high': 'Высокий',
        'urgent': 'Срочный'
    };
    return priorities[priority] || priority;
}

function showError(message) {
    console.error('Error:', message);
    // Можно добавить уведомление на страницу
    alert(message);
}

// Модальные окна
function showAddOrderModal() {
    const modalBody = document.getElementById('modal-body');
    if (modalBody) {
        modalBody.innerHTML = `
            <h3>Новый заказ на ремонт</h3>
            <form id="add-order-form">
                <div class="form-group">
                    <label for="device-id">Устройство:</label>
                    <select id="device-id" required>
                        <option value="">Загрузка устройств...</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="diagnosis">Диагностика:</label>
                    <textarea id="diagnosis" rows="3"></textarea>
                </div>
                <div class="form-group">
                    <label for="priority">Приоритет:</label>
                    <select id="priority">
                        <option value="low">Низкий</option>
                        <option value="medium" selected>Средний</option>
                        <option value="high">Высокий</option>
                        <option value="urgent">Срочный</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="estimated-cost">Примерная стоимость:</label>
                    <input type="number" id="estimated-cost" step="0.01">
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn-primary">Создать заказ</button>
                    <button type="button" class="btn-secondary" onclick="closeModal()">Отмена</button>
                </div>
            </form>
        `;
        
        // Загружаем устройства для выбора
        loadDevicesForOrderSelect();
        
        // Назначаем обработчик формы
        document.getElementById('add-order-form').addEventListener('submit', createOrder);
    }
    modal.style.display = 'block';
}

function showAddClientModal() {
    const modalBody = document.getElementById('modal-body');
    if (modalBody) {
        modalBody.innerHTML = `
            <h3>Новый клиент</h3>
            <form id="add-client-form">
                <div class="form-group">
                    <label for="full-name">ФИО:</label>
                    <input type="text" id="full-name" required>
                </div>
                <div class="form-group">
                    <label for="phone">Телефон:</label>
                    <input type="tel" id="phone" required>
                </div>
                <div class="form-group">
                    <label for="email">Email:</label>
                    <input type="email" id="email">
                </div>
                <div class="form-group">
                    <label for="company-name">Компания:</label>
                    <input type="text" id="company-name">
                </div>
                <div class="form-group">
                    <label for="address">Адрес:</label>
                    <textarea id="address" rows="2"></textarea>
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn-primary">Добавить клиента</button>
                    <button type="button" class="btn-secondary" onclick="closeModal()">Отмена</button>
                </div>
            </form>
        `;
        
        document.getElementById('add-client-form').addEventListener('submit', createClient);
    }
    modal.style.display = 'block';
}

function showAddDeviceModal() {
    const modalBody = document.getElementById('modal-body');
    if (modalBody) {
        modalBody.innerHTML = `
            <h3>Новое устройство</h3>
            <form id="add-device-form">
                <div class="form-group">
                    <label for="device-client">Клиент:</label>
                    <select id="device-client" required>
                        <option value="">Загрузка клиентов...</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="device-type">Тип устройства:</label>
                    <select id="device-type" required>
                        <option value="">Выберите тип</option>
                        <option value="phone">Телефон</option>
                        <option value="laptop">Ноутбук</option>
                        <option value="tablet">Планшет</option>
                        <option value="computer">Компьютер</option>
                        <option value="other">Другое</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="device-brand">Бренд:</label>
                    <input type="text" id="device-brand" required>
                </div>
                <div class="form-group">
                    <label for="device-model">Модель:</label>
                    <input type="text" id="device-model" required>
                </div>
                <div class="form-group">
                    <label for="device-serial">Серийный номер:</label>
                    <input type="text" id="device-serial">
                </div>
                <div class="form-group">
                    <label for="device-problem">Описание проблемы:</label>
                    <textarea id="device-problem" rows="3" required></textarea>
                </div>
                <div class="form-group">
                    <label for="device-accessories">Комплектация:</label>
                    <textarea id="device-accessories" rows="2" placeholder="Зарядное устройство, кабель, чехол..."></textarea>
                </div>
                <div class="form-actions">
                    <button type="submit" class="btn-primary">Добавить устройство</button>
                    <button type="button" class="btn-secondary" onclick="closeModal()">Отмена</button>
                </div>
            </form>
        `;
        
        loadClientsForDeviceSelect();
        document.getElementById('add-device-form').addEventListener('submit', createDevice);
    }
    modal.style.display = 'block';
}

// Загрузка данных для выпадающих списков
async function loadDevicesForOrderSelect() {
    try {
        const devices = await fetchData('/devices/');
        const select = document.getElementById('device-id');
        select.innerHTML = '<option value="">Выберите устройство</option>';
        
        devices.forEach(device => {
            const option = document.createElement('option');
            option.value = device.id;
            option.textContent = `${device.brand} ${device.model} (${device.device_type})`;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading devices for select:', error);
    }
}

async function loadClientsForDeviceSelect() {
    try {
        const clients = await fetchData('/clients/');
        const select = document.getElementById('device-client');
        select.innerHTML = '<option value="">Выберите клиента</option>';
        
        clients.forEach(client => {
            const option = document.createElement('option');
            option.value = client.id;
            option.textContent = `${client.full_name} (${client.phone})`;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading clients for select:', error);
    }
}

// Функции создания данных
async function createOrder(event) {
    event.preventDefault();
    
    try {
        const formData = {
            device_id: parseInt(document.getElementById('device-id').value),
            technician_id: 1,
            diagnosis: document.getElementById('diagnosis').value || null,
            priority: document.getElementById('priority').value,
            estimated_cost: document.getElementById('estimated-cost').value ? 
                parseFloat(document.getElementById('estimated-cost').value) : null
        };
        
        const response = await fetch(`${API_BASE}/repair-orders/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });
        
        if (response.ok) {
            closeModal();
            loadOrders();
            if (document.getElementById('dashboard').classList.contains('active')) {
                loadDashboard();
            }
            alert('Заказ успешно создан!');
        } else {
            throw new Error('Ошибка создания заказа');
        }
    } catch (error) {
        console.error('Error creating order:', error);
        alert('Ошибка при создании заказа');
    }
}

async function createClient(event) {
    event.preventDefault();
    
    try {
        const formData = {
            full_name: document.getElementById('full-name').value,
            phone: document.getElementById('phone').value,
            email: document.getElementById('email').value || null,
            company_name: document.getElementById('company-name').value || null,
            address: document.getElementById('address').value || null
        };
        
        const response = await fetch(`${API_BASE}/clients/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });
        
        if (response.ok) {
            closeModal();
            loadClients();
            alert('Клиент успешно добавлен!');
        } else {
            throw new Error('Ошибка добавления клиента');
        }
    } catch (error) {
        console.error('Error creating client:', error);
        alert('Ошибка при добавлении клиента');
    }
}

async function createDevice(event) {
    event.preventDefault();
    
    try {
        const formData = {
            client_id: parseInt(document.getElementById('device-client').value),
            device_type: document.getElementById('device-type').value,
            brand: document.getElementById('device-brand').value,
            model: document.getElementById('device-model').value,
            serial_number: document.getElementById('device-serial').value || null,
            problem_description: document.getElementById('device-problem').value,
            accessories: document.getElementById('device-accessories').value || null
        };
        
        const response = await fetch(`${API_BASE}/devices/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });
        
        if (response.ok) {
            closeModal();
            loadDevices();
            alert('Устройство успешно добавлено!');
        } else {
            throw new Error('Ошибка добавления устройства');
        }
    } catch (error) {
        console.error('Error creating device:', error);
        alert('Ошибка при добавлении устройства');
    }
}

// Редактирование заказа
async function editOrder(orderId) {
    try {
        // Загружаем полную информацию о заказе
        const orderData = await fetchData(`/repair-orders/${orderId}/full`);
        const order = orderData.order;
        const device = orderData.device;
        const client = orderData.client;
        
        const modalBody = document.getElementById('modal-body');
        if (modalBody) {
            modalBody.innerHTML = `
                <h3>Редактирование заказа #${order.order_number}</h3>
                <div class="order-info">
                    <p><strong>Клиент:</strong> ${client?.full_name || 'Не указан'}</p>
                    <p><strong>Устройство:</strong> ${device?.brand || ''} ${device?.model || ''}</p>
                    <p><strong>Проблема:</strong> ${device?.problem_description || 'Не указана'}</p>
                </div>
                <form id="edit-order-form">
                    <div class="form-group">
                        <label for="edit-status">Статус:</label>
                        <select id="edit-status">
                            <option value="new" ${order.status === 'new' ? 'selected' : ''}>Новый</option>
                            <option value="in_progress" ${order.status === 'in_progress' ? 'selected' : ''}>В работе</option>
                            <option value="completed" ${order.status === 'completed' ? 'selected' : ''}>Завершен</option>
                            <option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>Отменен</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="edit-priority">Приоритет:</label>
                        <select id="edit-priority">
                            <option value="low" ${order.priority === 'low' ? 'selected' : ''}>Низкий</option>
                            <option value="medium" ${order.priority === 'medium' ? 'selected' : ''}>Средний</option>
                            <option value="high" ${order.priority === 'high' ? 'selected' : ''}>Высокий</option>
                            <option value="urgent" ${order.priority === 'urgent' ? 'selected' : ''}>Срочный</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="edit-diagnosis">Диагностика:</label>
                        <textarea id="edit-diagnosis" rows="3">${order.diagnosis || ''}</textarea>
                    </div>
                    <div class="form-group">
                        <label for="edit-repair-description">Описание ремонта:</label>
                        <textarea id="edit-repair-description" rows="3">${order.repair_description || ''}</textarea>
                    </div>
                    <div class="form-group">
                        <label for="edit-estimated-cost">Примерная стоимость:</label>
                        <input type="number" id="edit-estimated-cost" step="0.01" value="${order.estimated_cost || ''}">
                    </div>
                    <div class="form-group">
                        <label for="edit-final-cost">Финальная стоимость:</label>
                        <input type="number" id="edit-final-cost" step="0.01" value="${order.final_cost || ''}">
                    </div>
                    <div class="form-group">
                        <label for="edit-completion-date">Дата завершения:</label>
                        <input type="date" id="edit-completion-date" value="${order.estimated_completion_date || ''}">
                    </div>
                    <div class="form-actions">
                        <button type="submit" class="btn-primary">Сохранить изменения</button>
                        <button type="button" class="btn-secondary" onclick="closeModal()">Отмена</button>
                    </div>
                </form>
            `;
            
            document.getElementById('edit-order-form').addEventListener('submit', (e) => saveOrderChanges(e, orderId));
        }
        modal.style.display = 'block';
        
    } catch (error) {
        console.error('Error loading order for edit:', error);
        alert('Ошибка загрузки данных заказа');
    }
}

// Сохранение изменений заказа
async function saveOrderChanges(event, orderId) {
    event.preventDefault();
    
    try {
        const formData = {
            status: document.getElementById('edit-status').value,
            priority: document.getElementById('edit-priority').value,
            diagnosis: document.getElementById('edit-diagnosis').value || null,
            repair_description: document.getElementById('edit-repair-description').value || null,
            estimated_cost: document.getElementById('edit-estimated-cost').value ? 
                parseFloat(document.getElementById('edit-estimated-cost').value) : null,
            final_cost: document.getElementById('edit-final-cost').value ? 
                parseFloat(document.getElementById('edit-final-cost').value) : null,
            estimated_completion_date: document.getElementById('edit-completion-date').value || null
        };
        
        const response = await fetch(`${API_BASE}/repair-orders/${orderId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });
        
        if (response.ok) {
            closeModal();
            loadOrders();
            if (document.getElementById('dashboard').classList.contains('active')) {
                loadDashboard();
            }
            alert('Изменения сохранены успешно!');
        } else {
            throw new Error('Ошибка сохранения изменений');
        }
    } catch (error) {
        console.error('Error saving order changes:', error);
        alert('Ошибка при сохранении изменений');
    }
}

function viewOrderDetails(orderId) {
    editOrder(orderId);
}

function closeModal() {
    modal.style.display = 'none';
}
// Функции удаления
async function deleteOrder(orderId, orderNumber) {
    if (!confirm(`Вы уверены, что хотите удалить заказ #${orderNumber}?`)) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/repair-orders/${orderId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            loadOrders();
            if (document.getElementById('dashboard').classList.contains('active')) {
                loadDashboard();
            }
            alert('Заказ успешно удален!');
        } else {
            throw new Error('Ошибка удаления заказа');
        }
    } catch (error) {
        console.error('Error deleting order:', error);
        alert('Ошибка при удалении заказа');
    }
}

async function deleteClient(clientId, clientName) {
    if (!confirm(`Вы уверены, что хотите удалить клиента "${clientName}"?`)) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/clients/${clientId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            loadClients();
            alert('Клиент успешно удален!');
        } else {
            throw new Error('Ошибка удаления клиента');
        }
    } catch (error) {
        console.error('Error deleting client:', error);
        alert('Ошибка при удалении клиента');
    }
}
async function deleteDevice(deviceId, deviceName) {
    if (!confirm(`Вы уверены, что хотите удалить устройство "${deviceName}"?`)) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/devices/${deviceId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            loadDevices();
            alert('Устройство успешно удалено!');
        } else {
            throw new Error('Ошибка удаления устройства');
        }
    } catch (error) {
        console.error('Error deleting device:', error);
        alert('Ошибка при удалении устройства');
    }
}
console.log('Repair Management System initialized successfully!');