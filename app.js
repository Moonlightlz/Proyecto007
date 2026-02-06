"use strict";
// --- Tipos y Modelos (Sin 'any') ---
// --- Servicio de Datos (Simulando Backend con LocalStorage) ---
class OrderService {
    constructor() {
        this.STORAGE_KEY = 'market_orders_v1';
    }
    getOrders() {
        const data = localStorage.getItem(this.STORAGE_KEY);
        if (!data)
            return [];
        try {
            return JSON.parse(data);
        }
        catch (_a) {
            return [];
        }
    }
    saveOrder(order) {
        const orders = this.getOrders();
        orders.push(order);
        this.persist(orders);
    }
    confirmReceived(orderId) {
        const orders = this.getOrders();
        const idx = orders.findIndex(o => o.id === orderId);
        if (idx !== -1) {
            orders[idx].confirmed = true;
            this.persist(orders);
        }
    }
    updateStatus(orderId, newStatus) {
        const orders = this.getOrders();
        const orderIndex = orders.findIndex(o => o.id === orderId);
        if (orderIndex !== -1) {
            // Regla de Negocio: Gestor solo 1 pedido activo
            if (newStatus === 'En proceso') {
                const hasActiveOrder = orders.some(o => o.status === 'En proceso');
                if (hasActiveOrder) {
                    alert("Error: Ya tienes un pedido en proceso. Termínalo antes de tomar otro.");
                    return;
                }
            }
            orders[orderIndex].status = newStatus;
            this.persist(orders);
        }
    }
    persist(orders) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(orders));
    }
}
// --- Lógica de UI ---
class App {
    constructor() {
        this.currentRole = 'client';
        this.service = new OrderService();
        const el = document.getElementById('main-container');
        if (!el)
            throw new Error('Root container not found');
        this.container = el;
        this.renderRoleSelector();
        this.renderView();
    }
    renderRoleSelector() {
        const header = document.querySelector('header');
        if (!header)
            return;
        // Si ya existe en el HTML (fallback) solo enlazamos handlers
        let btnClient = document.getElementById('btn-role-client');
        let btnManager = document.getElementById('btn-role-manager');
        if (!btnClient || !btnManager) {
            const div = document.createElement('div');
            div.id = 'role-selector';
            div.className = 'role-selector';
            div.innerHTML = `
            <button id="btn-role-client" type="button">Soy Cliente</button>
            <button id="btn-role-manager" type="button">Soy Gestor</button>
        `;
            header.appendChild(div);
            btnClient = document.getElementById('btn-role-client');
            btnManager = document.getElementById('btn-role-manager');
        }

        if (btnClient && btnManager) {
            try {
                btnClient.onclick = () => this.switchRole('client', btnClient, btnManager);
                btnManager.onclick = () => this.switchRole('manager', btnManager, btnClient);
                // Estado inicial visual
                this.switchRole('client', btnClient, btnManager);
            }
            catch (e) {
                console.error('Error enlazando role selector', e);
            }
        }
    }
    switchRole(role, activeBtn, inactiveBtn) {
        this.currentRole = role;
        activeBtn.classList.add('active');
        inactiveBtn.classList.remove('active');
        this.renderView();
    }
    renderView() {
        this.container.innerHTML = '';
        if (this.currentRole === 'client') {
            this.renderClientView();
        }
        else {
            this.renderManagerView();
        }
    }
    // --- Vistas de Cliente ---
    renderClientView() {
        const html = `
            <div class="card">
                <h2 style="margin-top:0">📝 Hacer un Pedido</h2>
                <form id="order-form">
                    <div class="form-group">
                        <label>¿Qué necesitas?</label>
                        <textarea id="desc" rows="3" placeholder="Ej: 1kg de arroz, 2 tomates..." required></textarea>
                    </div>
                    <div class="form-group">
                        <label>¿Para cuándo?</label>
                        <select id="timing">
                            <option value="Ahora">Lo necesito Ahora</option>
                            <option value="Para una hora">Para dentro de una hora</option>
                        </select>
                    </div>
                    <button type="submit" class="btn btn-primary">Enviar Pedido</button>
                </form>
            </div>
            <div style="margin-top: 2rem;">
                <h3>Mis Pedidos Recientes</h3>
                <div id="client-orders" class="order-list"></div>
            </div>
        `;
        this.container.innerHTML = html;
        const form = document.getElementById('order-form');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleCreateOrder();
        });
        this.renderClientOrderList();
    }
    handleCreateOrder() {
        const descInput = document.getElementById('desc');
        const timingInput = document.getElementById('timing');
        const newOrder = {
            id: Date.now().toString(),
            description: descInput.value,
            timing: timingInput.value,
            status: 'Nuevo',
            createdAt: Date.now(),
            clientName: 'Cliente Demo', // En v2 esto vendrá del login
            confirmed: false
        };
        this.service.saveOrder(newOrder);
        descInput.value = '';
        this.renderClientOrderList();
        alert('¡Pedido enviado!');
    }
    renderClientOrderList() {
        const listContainer = document.getElementById('client-orders');
        if (!listContainer)
            return;
        const orders = this.service.getOrders().reverse(); // Más recientes primero
        if (orders.length === 0) {
            listContainer.innerHTML = '<div class="empty-state">No has hecho pedidos aún.</div>';
            return;
        }
        listContainer.innerHTML = orders.map(order => `
            <div class="card status-${order.status.replace(' ', '-')}" id="order-${order.id}">
                <div class="card-header">
                    <span class="badge">${order.status}</span>
                    <small>${new Date(order.createdAt).toLocaleTimeString()}</small>
                </div>
                <div class="card-body">
                    <p><strong>Pedido:</strong> ${order.description}</p>
                    <p><strong>Tiempo:</strong> ${order.timing}</p>
                </div>
                ${order.status === 'Entregado' ? `
                <div class="card-actions">
                    ${order.confirmed ? `<span style="color:var(--success)">Recibido ✓</span>` : `<button class="btn btn-success btn-confirm" data-order-id="${order.id}">Confirmar Recibido</button>`}
                </div>` : ''}
            </div>
        `).join('');

        // Adjuntar listeners para confirmar recepción
        const confirmButtons = listContainer.querySelectorAll('.btn-confirm');
        confirmButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = btn.getAttribute('data-order-id');
                if (id) {
                    this.service.confirmReceived(id);
                    this.renderClientOrderList();
                    alert('¡Gracias! Hemos registrado que recibiste el pedido.');
                }
            });
        });
    }
    // --- Vistas de Gestor ---
    renderManagerView() {
        const orders = this.service.getOrders();
        // Regla: Gestor solo puede tener 1 en proceso
        const activeOrder = orders.find(o => o.status === 'En proceso');
        const isBusy = !!activeOrder;
        const html = `
            <div class="manager-dashboard">
                <h3>📋 Pedidos Entrantes</h3>
                ${isBusy ? `<div class="card status-En-proceso" style="margin-bottom:20px; border:2px solid var(--warning)">
                    <strong>⚠️ Tienes un pedido activo.</strong><br>
                    Debes entregarlo antes de tomar otro.
                </div>` : ''}
                <div id="manager-orders" class="order-list"></div>
            </div>
        `;
        this.container.innerHTML = html;
        this.renderManagerOrderList(orders, isBusy);
    }
    renderManagerOrderList(orders, isBusy) {
        const listContainer = document.getElementById('manager-orders');
        if (!listContainer)
            return;
        // Filtrar: Mostrar Nuevos y En Proceso arriba. Historial (Entregados) abajo o ocultos en v1.
        // Para v1 mostramos todos pero ordenados.
        const sortedOrders = [...orders].sort((a, b) => b.createdAt - a.createdAt);
        if (sortedOrders.length === 0) {
            listContainer.innerHTML = '<div class="empty-state">No hay pedidos en el sistema.</div>';
            return;
        }
        listContainer.innerHTML = '';
        sortedOrders.forEach(order => {
            const card = document.createElement('div');
            card.className = `card status-${order.status.replace(' ', '-')}`;
            let actionButton = '';
            if (order.status === 'Nuevo') {
                // Solo habilitar si no está ocupado
                const disabledAttr = isBusy ? 'disabled title="Termina tu pedido actual primero"' : '';
                actionButton = `<button class="btn btn-primary" ${disabledAttr}>🚀 Tomar Pedido</button>`;
            }
            else if (order.status === 'En proceso') {
                actionButton = `<button class="btn btn-success">Marcar Entregado</button>`;
            }
            else {
                actionButton = `<span style="color:var(--success)">✔ Finalizado</span>`;
            }
            card.innerHTML = `
                <div class="card-header">
                    <span class="badge">${order.status}</span>
                    <small>#${order.id.slice(-4)}</small>
                </div>
                <div class="card-body">
                    <p><strong>Cliente:</strong> ${order.clientName}</p>
                    <p><strong>Detalle:</strong> ${order.description}</p>
                    <p><strong>Preferencia:</strong> ${order.timing}</p>
                </div>
                <div class="card-actions">
                    ${actionButton}
                </div>
            `;
            // Event Listeners para los botones
            const btn = card.querySelector('button');
            if (btn) {
                btn.onclick = () => {
                    const nextStatus = order.status === 'Nuevo' ? 'En proceso' : 'Entregado';
                    this.service.updateStatus(order.id, nextStatus);
                    this.renderManagerView(); // Re-renderizar para actualizar estados y bloqueos
                };
            }
            listContainer.appendChild(card);
        });
    }
}
// Inicializar App
document.addEventListener('DOMContentLoaded', () => {
    new App();
});
