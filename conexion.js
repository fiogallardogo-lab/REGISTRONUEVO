/*
 * conexion.js
 * Lógica principal del Sistema de Pedidos Pro con dashboard profesional.
 * MODIFICADO: Ahora usa PHP (api.php) y archivos TXT en lugar de localStorage.
 */

// --- Variables Globales ---
// Estas variables ahora se llenarán desde el servidor
let users = [], clients = [], orders = [], salesChart, qrCodeInstance, auditLog = [];
let orderModal, clientModal, deleteConfirmModal, forgotPasswordModal, receiptModal;

// Base de datos de productos (tortas) - (Esto sigue igual)
const products = [
    { name: "Torta de Chocolate Fudge", description: "Intenso bizcocho de chocolate húmedo, relleno y cubierto con un cremoso fudge de cacao.", image: "https://images.pexels.com/photos/291528/pexels-photo-291528.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1", price: 55.00, size: "Mediano", portions: "12-15 porciones", addons: [{ name: "Velas de cumpleaños", price: 5.00 }, { name: "Topper personalizado", price: 15.00 }] },
    { name: "Cheesecake de Fresa", description: "Clásico cheesecake cremoso sobre una base de galleta, coronado con mermelada de fresas frescas.", image: "https://images.pexels.com/photos/1126359/pexels-photo-1126359.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1", price: 65.00, size: "Grande", portions: "10-12 porciones", addons: [{ name: "Frutos rojos mixtos", price: 10.00 }] },
    { name: "Pastel Red Velvet", description: "Suave bizcocho de terciopelo rojo con frosting de queso crema.", image: "https://images.pexels.com/photos/1400172/pexels-photo-1400172.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1", price: 60.00, size: "Mediano", portions: "12-15 porciones", addons: [{ name: "Nueces pecanas", price: 6.00 }] },
    { name: "Tiramisú Clásico", description: "Capas de bizcocho mojado en café y licor, con crema de mascarpone.", image: "placeholder.png", price: 40.00, size: "Individual", portions: "8 porciones", addons: [] },
    { name: "Pie de Limón Merengado", description: "Base de galleta crujiente con relleno de limón y cubierta de merengue horneado.", image: "placeholder.png", price: 50.00, size: "Mediano", portions: "10 porciones", addons: [] },
    { name: "Mousse de Maracuyá", description: "Mousse ligero y ácido de maracuyá, ideal para el verano.", image: "placeholder.png", price: 45.00, size: "Mediano", portions: "12 porciones", addons: [] },
];
// Mensajes predefinidos para recibos
const predefinedMessages = ["¡Gracias por elegirnos!", "¡Feliz cumpleaños!", "¡Que disfrutes tu celebración!"];

// --- Evento Principal de Inicialización ---
// MODIFICADO: Ahora es 'async' para esperar la carga de datos del servidor
document.addEventListener('DOMContentLoaded', async () => {
    orderModal = new bootstrap.Modal('#orderModal'); clientModal = new bootstrap.Modal('#clientModal'); deleteConfirmModal = new bootstrap.Modal('#deleteConfirmModal'); forgotPasswordModal = new bootstrap.Modal('#forgotPasswordModal'); receiptModal = new bootstrap.Modal('#receiptModal');
    
    // Inicializar EmailJS (Esto sigue igual)
    (function(){
        emailjs.init({ publicKey: "service_r53plo1" }); 
    })();

    // MODIFICADO: Llama a la nueva función para cargar datos desde api.php
    await loadDataFromServer();
    
    // El resto de la lógica de inicio es la misma
    if (sessionStorage.getItem('loggedInUser')) {
        // Pasa 'true' a showView para indicar que los datos ya están cargados
        showView('dashboardView', document.querySelector('.sidebar .nav-link.active'), true);
    }
});

// --- Gestión de Vistas y Navegación ---
// MODIFICADO: 'dataAlreadyLoaded' evita recargas innecesarias
function showView(viewId, element, dataAlreadyLoaded = false) {
    document.querySelectorAll('.main-content > div').forEach(v => v.classList.add('d-none'));
    document.getElementById(viewId).classList.remove('d-none');
    
    if (element && element.classList) {
        document.querySelectorAll('.sidebar .nav-link').forEach(l => l.classList.remove('active'));
        element.classList.add('active');
    }

    const loggedIn = !!sessionStorage.getItem('loggedInUser');
    document.getElementById('authContainer').classList.toggle('d-none', loggedIn);
    document.getElementById('dashboard').classList.toggle('d-none', !loggedIn);
    
    if (loggedIn) {
        // MODIFICADO: No vuelve a cargar datos si ya se cargaron al inicio
        if (!dataAlreadyLoaded) {
            // No necesitamos 'await' aquí, la carga es para actualizar vistas
            loadDataFromServer(); 
        }
        
        if (viewId === 'dashboardView') refreshDashboard();
        if (viewId === 'productsView') loadProductCatalog();
        if (viewId === 'ordersView') {
            loadAllOrders();
            renderRecentOrders();
        }
        if (viewId === 'clientsView') loadAllClients();
        if (viewId === 'reportsView') renderAuditLog();
        const username = sessionStorage.getItem('loggedInUser');
        document.getElementById('welcomeMessage').textContent = `Hola, ${username}`;
        document.getElementById('userNameSidebar').textContent = username;
    }
}
function refreshDashboard() { updateDashboardCards(); updateSalesChart(); }

// --- Lógica de Autenticación ---
// MODIFICADO: No hay cambios aquí, ya que 'users' se carga desde el servidor
function login(event) { 
    event.preventDefault(); 
    const email = document.getElementById('loginEmail').value; 
    const password = document.getElementById('loginPassword').value; 
    // La variable 'users' fue llenada por loadDataFromServer()
    const user = users.find(u => u.email === email && u.password === password); 
    if (user) { 
        sessionStorage.setItem('loggedInUser', user.name); 
        showView('dashboardView', document.querySelector('.sidebar .nav-link.active'), true); // Pasa true
    } else { 
        showToast('Error', 'Credenciales incorrectas.', 'danger'); 
    } 
}

// MODIFICADO: Ahora es 'async' porque llama a saveDataToServer
async function registerUser(event) { 
    event.preventDefault(); 
    const name = document.getElementById('registerName').value; 
    const email = document.getElementById('registerEmail').value; 
    const password = document.getElementById('registerPassword').value; 
    if (users.some(u => u.email === email)) { 
        showToast('Error', 'Este correo ya está registrado.', 'danger'); 
        return; 
    } 
    users.push({ name, email, password }); 
    
    // MODIFICADO: Llama a la función de guardado en servidor
    await saveDataToServer(); 
    
    showToast('Éxito', 'Usuario registrado.', 'success'); 
    bootstrap.Tab.getOrCreateInstance(document.querySelector('#authTabs button[data-bs-target="#login-pane"]')).show(); 
}
function forgotPassword(event) { event.preventDefault(); showToast('Información', `Si existe una cuenta, recibirás un enlace.`, 'info'); forgotPasswordModal.hide(); }
function logout() { sessionStorage.removeItem('loggedInUser'); showView('login-pane', document.body); window.location.reload(); }

// --- Gestión de Bases de Datos (localStorage) ---
// MODIFICADAS: Reemplazadas por funciones de API

// NUEVO: Carga todos los datos desde api.php
async function loadDataFromServer() {
    try {
        const formData = new FormData();
        formData.append('action', 'loadAllData');

        const response = await fetch('api.php', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`Error de red: ${response.statusText}`);
        }

        const data = await response.json();
        
        // Llena las variables globales con los datos del servidor
        users = data.users || [{name: 'Admin', email: 'admin', password: '123456'}]; // Fallback
        clients = data.clients || [];
        orders = data.orders || [];
        auditLog = data.auditLog || [];
        
        console.log("Datos cargados desde el servidor.");

    } catch (error) {
        console.error("Error al cargar datos desde el servidor:", error);
        showToast('Error Fatal', 'No se pudo conectar al servidor.', 'danger');
        // Carga el admin por defecto si falla la conexión para permitir el login
        if (users.length === 0) {
             users = [{name: 'Admin', email: 'admin', password: '123456'}];
        }
    }
}

// NUEVO: Guarda todos los datos en api.php
async function saveDataToServer() {
    try {
        // Empaqueta todos los datos locales
        const dataPayload = {
            users: users,
            clients: clients,
            orders: orders,
            auditLog: auditLog
        };

        const formData = new FormData();
        formData.append('action', 'saveAllData');
        formData.append('data', JSON.stringify(dataPayload)); // Envía todo como un string JSON

        const response = await fetch('api.php', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`Error de red: ${response.statusText}`);
        }

        const result = await response.json();
        if (result.success) {
            console.log("Datos guardados en el servidor.");
        } else {
            throw new Error(result.message || "Error desconocido al guardar.");
        }

    } catch (error) {
        console.error("Error al guardar datos en el servidor:", error);
        showToast('Error', 'No se pudo guardar la información en el servidor.', 'danger');
    }
}


// --- Lógica del Dashboard y Vistas ---
// (Sin cambios en esta sección)
function updateDashboardCards() { const completed = orders.filter(o => o.status === 'completed'); const totalRevenue = completed.reduce((sum, o) => sum + o.finalAmount, 0); const pendingCount = orders.filter(o => o.status === 'pending').length; document.getElementById('totalRevenue').textContent = `$${totalRevenue.toFixed(2)}`; document.getElementById('totalOrders').textContent = orders.length; document.getElementById('newCustomers').textContent = clients.length; document.getElementById('pendingOrders').textContent = pendingCount; }
function updateSalesChart() { const ctx = document.getElementById('salesChart').getContext('2d'); const labels = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']; const salesData = [120, 190, 300, 500, 230, 340, 410]; if (salesChart) salesChart.destroy(); salesChart = new Chart(ctx, { type: 'bar', data: { labels, datasets: [{ label: "Ingresos", backgroundColor: "#4e73df", data: salesData }] }, options: { maintainAspectRatio: false, scales: { y: { beginAtZero: true } }, plugins: { legend: { display: false } } } }); }
function renderRecentOrders() { const tableBody = document.getElementById('recentOrdersTableBody'); tableBody.innerHTML = ''; const recentOrders = orders.slice(-5).reverse(); if (recentOrders.length === 0) { tableBody.innerHTML = '<tr><td colspan="3" class="text-center">No hay pedidos recientes.</td></tr>'; return; } recentOrders.forEach(order => { const status = getStatusInfo(order.status); tableBody.innerHTML += `<tr><td>${order.client.name}</td><td>$${order.finalAmount.toFixed(2)}</td><td><span class="badge text-bg-${status.color}">${status.text}</span></td></tr>`; }); }
function loadAllOrders(filter = '') { const list = document.getElementById('allOrdersList'); list.innerHTML = ''; const filtered = orders.filter(o => o.client.name.toLowerCase().includes(filter.toLowerCase()) || o.details.toLowerCase().includes(filter.toLowerCase())); if (filtered.length === 0) { list.innerHTML = '<p class="text-center text-muted p-4">No se encontraron pedidos.</p>'; return; } filtered.forEach(order => { const status = getStatusInfo(order.status); list.innerHTML += `<div class="list-group-item"><div class="d-flex w-100 justify-content-between"><div><h5 class="mb-1 fw-bold">${order.client.name} - Pedido #${order.id}</h5><p class="mb-1">${order.details} - <strong class="text-success">$${order.finalAmount.toFixed(2)}</strong></p></div><small class="text-muted">Entrega: ${order.deliveryDate}</small></div><div class="d-flex justify-content-between align-items-center mt-2"><span class="badge text-bg-${status.color}" style="cursor:pointer;" onclick="toggleOrderStatus('${order.id}')">${status.text}</span><div><button class="btn btn-sm btn-outline-secondary" onclick="viewReceipt('${order.id}')" title="Ver Recibo"><i class="bi bi-receipt"></i></button><button class="btn btn-sm btn-outline-success ms-1" onclick="showEditOrderModal('${order.id}')" title="Editar"><i class="bi bi-pencil-square"></i></button><button class="btn btn-sm btn-outline-danger ms-1" onclick="showDeleteConfirmation('${order.id}')" title="Eliminar"><i class="bi bi-trash3-fill"></i></button></div></div></div>`; }); }
function loadAllClients() { const tableBody = document.getElementById('allClientsTableBody'); tableBody.innerHTML = ''; if (clients.length === 0) { tableBody.innerHTML = '<tr><td colspan="5" class="text-center">No hay clientes.</td></tr>'; return; } clients.forEach(c => { tableBody.innerHTML += `<tr><td>${c.name}</td><td>${c.email}</td><td>${c.phone}</td><td>${c.address}</td><td><button class="btn btn-sm btn-outline-success" onclick="prepareEditClientModal(${c.id})"><i class="bi bi-pencil-square"></i></button></td></tr>`; }); }
function loadProductCatalog() { const catalog = document.getElementById('product-catalog'); catalog.innerHTML = ''; products.forEach(p => { const imgSrc = p.image === "placeholder.png" ? 'https://images.pexels.com/photos/1039891/pexels-photo-1039891.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&dpr=1' : p.image; let addons = p.addons.map(a => `<li class="list-group-item d-flex justify-content-between"><span>${a.name}</span><span class="badge bg-success rounded-pill">$${a.price.toFixed(2)}</span></li>`).join(''); catalog.innerHTML += `<div class="col-xl-4 col-md-6 mb-4"><div class="card h-100 shadow-sm product-card"><img src="${imgSrc}" class="card-img-top" alt="${p.name}"><span class="badge bg-success price-badge">$${p.price.toFixed(2)}</span><div class="card-body d-flex flex-column"><h5 class="card-title">${p.name}</h5><p class="card-text text-muted small">${p.description}</p><ul class="list-group list-group-flush mt-auto"><li class="list-group-item"><strong>Tamaño:</strong> ${p.size} (${p.portions})</li></ul></div>${addons ? `<div class="card-footer"><h6 class="mb-2">Adicionales:</h6><ul class="list-group list-group-flush">${addons}</ul></div>` : ''}</div></div>`; }); }

// TA15/TA16: Reporte de Auditoría (Sin cambios)
function renderAuditLog() {
    const tableBody = document.getElementById('auditLogTableBody');
    tableBody.innerHTML = '';
    const reversedLog = [...auditLog].reverse();
    if (reversedLog.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center">No hay registros de auditoría.</td></tr>';
        return;
    }
    reversedLog.forEach(log => {
        const date = new Date(log.timestamp).toLocaleString();
        const details = log.details ? Object.entries(log.details).map(([k, v]) => `${k}: ${v}`).join(', ') : 'N/A';
        let rowClass = '';
        if (log.action === 'CREATE') rowClass = 'table-success';
        else if (log.action === 'UPDATE') rowClass = 'table-warning';
        else if (log.action === 'DELETE') rowClass = 'table-danger';
        tableBody.innerHTML += `<tr class="${rowClass}">
            <td>${date}</td>
            <td>${log.user}</td>
            <td>${log.action}</td>
            <td>${log.entityType} #${log.entityId}</td>
            <td>${details}</td>
        </tr>`;
    });
}

// --- Funcionalidad CRUD ---

// (Sin cambios)
function prepareNewOrderModal() { 
    document.querySelector('#orderModal form').reset(); 
    document.getElementById('orderModalTitle').textContent = 'Crear Nuevo Pedido'; 
    document.getElementById('editingOrderId').value = ''; 
    populateClientDatalist(); 
    document.getElementById('editClientBtn').disabled = true; 
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('deliveryDate').min = today;
}
// (Sin cambios)
function showEditOrderModal(orderId) { 
    const o = orders.find(o => o.id === orderId); 
    if (!o) return; 
    prepareNewOrderModal(); 
    document.getElementById('orderModalTitle').textContent = `Editar Pedido #${o.id}`; 
    document.getElementById('editingOrderId').value = o.id; 
    document.getElementById('clientSearchInput').value = o.client.name; 
    document.getElementById('orderDetails').value = o.details; 
    document.getElementById('orderAmount').value = o.amount; 
    document.getElementById('orderDiscount').value = o.discount; 
    document.getElementById('deliveryDate').value = o.deliveryDate; 
    document.getElementById('orderCustomMessage').value = o.receiptMessage || ''; 
    document.getElementById('editClientBtn').disabled = false; 
    orderModal.show(); 
}

// MODIFICADO: Ahora es 'async'
async function saveOrder(event) { 
    event.preventDefault(); 
    const id = document.getElementById('editingOrderId').value; 
    const clientName = document.getElementById('clientSearchInput').value; 
    const client = clients.find(c => c.name === clientName); 
    const amount = parseFloat(document.getElementById('orderAmount').value);
    let discount = parseFloat(document.getElementById('orderDiscount').value);
    const customMessage = document.getElementById('orderCustomMessage').value;

    if (!client || !document.getElementById('orderDetails').value || isNaN(amount) || amount <= 0 || !document.getElementById('deliveryDate').value) {
        showToast('Error', 'Debe seleccionar un cliente y completar todos los campos obligatorios (Detalles, Monto, Fecha de Entrega).', 'danger');
        return;
    }
    
    if (isNaN(discount) || discount < 0 || discount > 100) {
        showToast('Error', 'El descuento debe ser un valor entre 0% y 100%.', 'danger');
        return;
    }

    const finalAmount = amount - (amount * (discount / 100)); 
    const orderData = { 
        client, 
        details: document.getElementById('orderDetails').value, 
        amount, 
        discount, 
        finalAmount, 
        deliveryDate: document.getElementById('deliveryDate').value,
        receiptMessage: customMessage
    }; 
    
    if (id) { 
        const index = orders.findIndex(o => o.id === id); 
        orders[index] = { ...orders[index], ...orderData }; 
        showToast('Éxito', `Pedido #${id} actualizado.`, 'success'); 
        await logAudit('UPDATE', id, 'Order', { client: clientName, amount: finalAmount }); // MODIFICADO: 'await'
    } else { 
        orderData.id = 'p' + String(Date.now()).slice(-5); 
        orderData.status = 'pending'; 
        orderData.date = new Date().toLocaleDateString(); 
        orders.push(orderData); 
        showToast('Éxito', `Nuevo pedido #${orderData.id} creado.`, 'success'); 
        await logAudit('CREATE', orderData.id, 'Order', { client: clientName, amount: finalAmount }); // MODIFICADO: 'await'
    } 
    
    // MODIFICADO: Llama a la función de guardado en servidor
    await saveDataToServer(); 
    
    orderModal.hide(); 
    refreshDashboard(); 
    loadAllOrders(); 
}

// (Sin cambios)
function showDeleteConfirmation(orderId) { document.getElementById('orderIdToDelete').value = orderId; deleteConfirmModal.show(); }

// MODIFICADO: Ahora es 'async'
async function confirmDelete() { 
    const orderId = document.getElementById('orderIdToDelete').value; 
    await logAudit('DELETE', orderId, 'Order'); // MODIFICADO: 'await'
    
    orders = orders.filter(o => o.id !== orderId); 
    
    // MODIFICADO: Llama a la función de guardado en servidor
    await saveDataToServer(); 
    
    deleteConfirmModal.hide(); 
    showToast('Información', `El pedido #${orderId} fue eliminado.`, 'info'); 
    refreshDashboard(); 
    loadAllOrders(); 
}

// (Sin cambios)
function prepareNewClientModal() { document.querySelector('#clientModal form').reset(); document.getElementById('clientModalTitle').textContent = 'Crear Nuevo Cliente'; document.getElementById('editingClientId').value = ''; }
function prepareEditClientModal(clientId) { const client = clients.find(c => c.id === clientId); if (!client) return; document.querySelector('#clientModal form').reset(); document.getElementById('clientModalTitle').textContent = 'Editar Cliente'; document.getElementById('editingClientId').value = client.id; document.getElementById('clientName').value = client.name; document.getElementById('clientEmail').value = client.email; document.getElementById('clientPhone').value = client.phone; document.getElementById('clientAddress').value = client.address; clientModal.show(); }
function editSelectedClient() { const clientName = document.getElementById('clientSearchInput').value; const client = clients.find(c => c.name === clientName); if (client) prepareEditClientModal(client.id); }

// MODIFICADO: Ahora es 'async'
async function saveClient(event) { 
    event.preventDefault(); 
    const id = document.getElementById('editingClientId').value; 
    const clientData = { 
        name: document.getElementById('clientName').value, 
        email: document.getElementById('clientEmail').value, 
        phone: document.getElementById('clientPhone').value, 
        address: document.getElementById('clientAddress').value 
    }; 
    
    if (!clientData.name || !clientData.email || !clientData.phone) {
        showToast('Error', 'Nombre, Email y Teléfono son obligatorios.', 'danger');
        return;
    }

    if (id) { 
        const index = clients.findIndex(c => c.id == id); 
        clients[index] = { ...clients[index], ...clientData }; 
        showToast('Éxito', `Cliente actualizado.`, 'success'); 
        await logAudit('UPDATE', id, 'Client', { name: clientData.name }); // MODIFICADO: 'await'
    } else { 
        clientData.id = Date.now(); 
        clients.push(clientData); 
        showToast('Éxito', `Cliente "${clientData.name}" guardado.`, 'success'); 
        await logAudit('CREATE', clientData.id, 'Client', { name: clientData.name }); // MODIFICADO: 'await'
    } 
    
    // MODIFICADO: Llama a la función de guardado en servidor
    await saveDataToServer(); 
    
    clientModal.hide(); 
    loadAllClients(); 
}

// --- Gestión de Recibos y EmailJS ---
// (Sin cambios)
function viewReceipt(orderId) { 
    const order = orders.find(o => o.id === orderId); 
    if (!order) return; 
    document.getElementById('receiptOrderId').textContent = `#${order.id}`; 
    document.getElementById('receiptContentWrapper').innerHTML = `<div id="print-area">${generateReceiptHTML(order)}</div>`; 
    document.getElementById('customMessageInput').value = order.receiptMessage || ''; 
    document.getElementById('emailStatus').textContent = ''; 
    const msgContainer = document.getElementById('predefinedMessages'); 
    msgContainer.innerHTML = ''; 
    predefinedMessages.forEach(msg => { 
        msgContainer.innerHTML += `<button class="btn btn-sm btn-outline-secondary me-1 mb-1" onclick="setPredefinedMessage('${msg}')">${msg}</button>`; 
    }); 
    const qrContainer = document.getElementById('qrcode'); 
    qrContainer.innerHTML = ""; 
    qrCodeInstance = new QRCode(qrContainer, { text: `Pedido #${order.id}\nCliente: ${order.client.name}\nTotal: $${order.finalAmount.toFixed(2)}`, width: 128, height: 128 }); 
    receiptModal.show(); 
}
// (Sin cambios)
function generateReceiptHTML(order) { 
    const status = getStatusInfo(order.status); 
    let discountHTML = ''; 
    if (order.discount > 0) { 
        discountHTML = `<li class="list-group-item d-flex justify-content-between"><span>Subtotal:</span><span>$${order.amount.toFixed(2)}</span></li><li class="list-group-item d-flex justify-content-between"><span class="text-danger">Descuento (${order.discount}%):</span><span class="text-danger">-$${(order.amount * order.discount / 100).toFixed(2)}</span></li>`; 
    } 
    const baseProduct = products.find(p => order.details.toLowerCase().includes(p.name.toLowerCase()));
    let productBaseHTML = '';
    if (baseProduct) {
         productBaseHTML = `<li class="list-group-item"><strong>Producto Base:</strong> ${baseProduct.name} ($${baseProduct.price.toFixed(2)})</li>`;
    }
    let messageHTML = '';
    if (order.receiptMessage && order.receiptMessage.trim() !== '') {
        messageHTML = `<li class="list-group-item list-group-item-light"><strong>Mensaje Personalizado:</strong> ${order.receiptMessage}</li>`;
    }
    return `<ul class="list-group list-group-flush">
        <li class="list-group-item"><strong>Fecha:</strong> ${order.date}</li>
        <li class="list-group-item"><strong>Cliente:</strong> ${order.client.name}</li>
        <li class="list-group-item"><strong>Contacto:</strong> ${order.client.email} | ${order.client.phone}</li>
        <li class="list-group-item"><strong>Dirección:</strong> ${order.client.address}</li>
        ${productBaseHTML}
        <li class="list-group-item"><strong>Detalles Específicos:</strong> ${order.details}</li>
        ${messageHTML}
        ${discountHTML}
        <li class="list-group-item d-flex justify-content-between align-items-center">
            <strong>Monto Total:</strong><span class="fs-4 fw-bold text-success">$${order.finalAmount.toFixed(2)}</span>
        </li>
        <li class="list-group-item"><strong>Estado:</strong> <span class="badge text-bg-${status.color}">${status.text}</span></li>
    </ul>`; 
}

// MODIFICADO: Ahora es 'async'
async function saveCustomMessage() { 
    const orderId = document.getElementById('receiptOrderId').textContent.replace('#', ''); 
    const order = orders.find(o => o.id === orderId); 
    if (order) { 
        order.receiptMessage = document.getElementById('customMessageInput').value; 
        
        // MODIFICADO: Llama a la función de guardado en servidor
        await saveDataToServer(); 
        
        showToast('Guardado', 'Mensaje guardado.', 'success'); 
    } 
}

// (Sin cambios)
function sendReceiptEmail() {
    const statusEl = document.getElementById('emailStatus');
    statusEl.textContent = 'Enviando...';
    const orderId = document.getElementById('receiptOrderId').textContent.replace('#', '');
    const order = orders.find(o => o.id === orderId);
    if (!order) {
        statusEl.textContent = 'Error: Pedido no encontrado.';
        return;
    }
    const templateParams = {
        order_id: order.id,
        client_name: order.client.name,
        client_email: order.client.email,
        details: order.details,
        delivery_date: order.deliveryDate,
        amount: order.finalAmount.toFixed(2),
        custom_message: document.getElementById('customMessageInput').value || "No hay mensajes adicionales."
    };
    
    emailjs.send('service_r53plo1', 'template_3dqyi49', templateParams)
        .then(() => {
            statusEl.textContent = 'Enviado exitosamente.';
            showToast('Correo Enviado', `Enviado a ${order.client.email}.`, 'success');
        }, (error) => {
            console.error("Error al enviar el correo:", error); 
            statusEl.textContent = 'Error al enviar. Revisa tus credenciales.';
            showToast('Error', 'No se pudo enviar el correo.', 'danger');
        });
}
// (Sin cambios)
function printReceipt() {
    const printContent = document.getElementById('receiptContentWrapper').innerHTML;
    const printWindow = window.open('', '', 'height=600,width=800');
    printWindow.document.write('<html><head><title>Recibo de Pedido</title>');
    printWindow.document.write('<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">');
    printWindow.document.write('</head><body>');
    printWindow.document.write('<div class="container mt-5 p-4 border rounded shadow-sm">');
    printWindow.document.write('<h3 class="mb-4 text-center">Recibo de Pedido RS</h3>');
    printWindow.document.write(printContent);
    printWindow.document.write('</div></body></html>');
    printWindow.document.close();
    
    printWindow.onload = function() {
        printWindow.print();
        printWindow.close();
    };
    setTimeout(() => {
        printWindow.print();
        printWindow.close();
    }, 500);
}

// MODIFICADO: Ahora es 'async'
async function logAudit(action, entityId, entityType, details = {}) {
    const user = sessionStorage.getItem('loggedInUser') || 'Sistema';
    auditLog.push({
        timestamp: new Date().toISOString(),
        user,
        action, 
        entityType, 
        entityId,
        details
    });
    
    // MODIFICADO: Llama a la función de guardado en servidor
    // Nota: 'saveDataToServer' se llamará en la función principal (saveOrder, etc.)
    // Para evitar guardados duplicados, comentamos esta línea.
    // La función que llama a 'logAudit' (ej: saveOrder) se encargará de llamar a 'saveDataToServer'
    // await saveDataToServer(); 
}

// --- Funciones Auxiliares ---
// (Sin cambios)
function showToast(title, message, type = 'info') { const toast = document.createElement('div'); toast.className = `toast align-items-center text-bg-${type} border-0`; toast.innerHTML = `<div class="d-flex"><div class="toast-body">${message}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button></div>`; document.querySelector('.toast-container').appendChild(toast); new bootstrap.Toast(toast, { delay: 3000 }).show(); }

// MODIFICADO: Ahora es 'async'
async function toggleOrderStatus(id) { 
    const order = orders.find(o => o.id === id); 
    if (order) { 
        order.status = getStatusInfo(order.status).next; 
        
        // MODIFICADO: Llama a la función de guardado en servidor
        await saveDataToServer(); 
        
        refreshDashboard(); 
        loadAllOrders(); 
    } 
}

// (Sin cambios)
function getStatusInfo(status) { const statuses = { pending: { text: 'Pendiente', color: 'warning', next: 'in_progress' }, in_progress: { text: 'En Proceso', color: 'success', next: 'completed' }, completed: { text: 'Completado', color: 'success', next: 'pending' } }; return statuses[status] || statuses.pending; }
function populateClientDatalist() { const datalist = document.getElementById('clientDatalist'); datalist.innerHTML = ''; clients.forEach(c => { datalist.innerHTML += `<option value="${c.name}"></option>`; }); }
function handleClientSelection() { document.getElementById('editClientBtn').disabled = !clients.some(c => c.name === document.getElementById('clientSearchInput').value); }
function setPredefinedMessage(message) { document.getElementById('customMessageInput').value = message; }