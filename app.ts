// --- Tipos y Modelos (Sin 'any') ---

type OrderStatus = 'Nuevo' | 'En proceso' | 'Entregado';
type OrderTiming = 'Ahora' | 'Para una hora';
type UserRole = 'client' | 'manager';

interface Order {
    id: string;
    description: string;
    timing: OrderTiming;
    status: OrderStatus;
    createdAt: number;
    clientName: string; // Simplificación para v1
    confirmed?: boolean; // Si el cliente confirmó la recepción
}

// --- Servicio de Datos (Simulando Backend con LocalStorage) ---

class OrderService {
    private readonly STORAGE_KEY = 'market_orders_v1';

    getOrders(): Order[] {
        const data = localStorage.getItem(this.STORAGE_KEY);
        if (!data) return [];
        try {
            return JSON.parse(data) as Order[];
        } catch {
            return [];
        }
    }

    saveOrder(order: Order): void {
        const orders = this.getOrders();
        orders.push(order);
        this.persist(orders);
    }

    confirmReceived(orderId: string): void {
        const orders = this.getOrders();
        const idx = orders.findIndex(o => o.id === orderId);
        if (idx !== -1) {
            orders[idx].confirmed = true;
            this.persist(orders);
        }
    }

    updateStatus(orderId: string, newStatus: OrderStatus): void {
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

    private persist(orders: Order[]): void {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(orders));
    }
}

// --- Lógica de UI ---

class App {
    private service: OrderService;
    private currentRole: UserRole = 'client';
    private container: HTMLElement;

    constructor() {
        this.service = new OrderService();
        const el = document.getElementById('main-container');
        if (!el) throw new Error('Root container not found');
        this.container = el;
        
        this.renderRoleSelector();
        this.renderView();
    }

    private renderRoleSelector(): void {
        const header = document.querySelector('header');
        if (!header) return;

        // Evitar duplicar selector si se recarga
        if (document.getElementById('role-selector')) return;

        const div = document.createElement('div');
        div.id = 'role-selector';
        div.className = 'role-selector';
        div.innerHTML = `
            <button id="btn-role-client">Soy Cliente</button>
            <button id="btn-role-manager">Soy Gestor</button>
        `;
        header.appendChild(div);

        const btnClient = document.getElementById('btn-role-client') as HTMLButtonElement;
        const btnManager = document.getElementById('btn-role-manager') as HTMLButtonElement;

        btnClient.onclick = () => this.switchRole('client', btnClient, btnManager);
        btnManager.onclick = () => this.switchRole('manager', btnManager, btnClient);

        // Estado inicial visual
        this.switchRole('client', btnClient, btnManager);
    }

    private switchRole(role: UserRole, activeBtn: HTMLButtonElement, inactiveBtn: HTMLButtonElement): void {
        this.currentRole = role;
        activeBtn.classList.add('active');
        inactiveBtn.classList.remove('active');
        this.renderView();
    }

    private renderView(): void {
        this.container.innerHTML = '';
        if (this.currentRole === 'client') {
            this.renderClientView();
        } else {
            this.renderManagerView();
        }
    }

    // --- Vistas de Cliente ---

    private renderClientView(): void {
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

        const form = document.getElementById('order-form') as HTMLFormElement;
        form.addEventListener('submit', (e: Event) => {
            e.preventDefault();
            this.handleCreateOrder();
        });

        this.renderClientOrderList();
    }

    private handleCreateOrder(): void {
        const descInput = document.getElementById('desc') as HTMLTextAreaElement;
        const timingInput = document.getElementById('timing') as HTMLSelectElement;

        const newOrder: Order = {
            id: Date.now().toString(),
            description: descInput.value,
            timing: timingInput.value as OrderTiming,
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

    private renderClientOrderList(): void {
        const listContainer = document.getElementById('client-orders');
        if (!listContainer) return;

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
            btn.addEventListener('click', (e: Event) => {
                const id = (btn as HTMLElement).getAttribute('data-order-id');
                if (id) {
                    this.service.confirmReceived(id);
                    this.renderClientOrderList();
                    alert('¡Gracias! Hemos registrado que recibiste el pedido.');
                }
            });
        });
    }

    // --- Vistas de Gestor ---

    private renderManagerView(): void {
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

    private renderManagerOrderList(orders: Order[], isBusy: boolean): void {
        const listContainer = document.getElementById('manager-orders');
        if (!listContainer) return;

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
            } else if (order.status === 'En proceso') {
                actionButton = `<button class="btn btn-success">Marcar Entregado</button>`;
            } else {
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
                    const nextStatus: OrderStatus = order.status === 'Nuevo' ? 'En proceso' : 'Entregado';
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