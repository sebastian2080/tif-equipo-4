const ADMIN_PASS = 'bondi2026';
let allOrdersCache = [];
const canceledOrderIds = new Set();
let currentOrderFilter = 'all';

// Helper para escapar texto dinámico y evitar roturas en el HTML
function escapeHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Helper para obtener fecha local en formato YYYY-MM-DD (evita desfase UTC después de las 21hs en Argentina)
function getLocalTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

document.addEventListener('DOMContentLoaded', () => {
    if (sessionStorage.getItem('ub_admin_auth') === 'true') {
        unlockDashboard();
    }

    document.getElementById('admin-login-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('admin-pass').value;
        if (input === ADMIN_PASS) {
            sessionStorage.setItem('ub_admin_auth', 'true');
            unlockDashboard();
        } else {
            alert('Clave incorrecta. Probá con: bondi2026');
        }
    });

    // Cambio de pestañas
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => {
                b.classList.remove('active');
                b.setAttribute('aria-selected', 'false');
            });
            document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

            btn.classList.add('active');
            btn.setAttribute('aria-selected', 'true');
            const targetPanel = document.getElementById(btn.dataset.tab);
            if (targetPanel) targetPanel.classList.add('active');
        });
    });

    // Agregar nuevo producto
    document.getElementById('admin-product-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            name: document.getElementById('prod-name').value.trim(),
            category: document.getElementById('prod-category').value,
            price: Number(document.getElementById('prod-price').value),
            urlImg: document.getElementById('prod-img').value.trim() || 'images/products/default.jpg',
            description: document.getElementById('prod-desc').value.trim()
        };

        try {
            const res = await fetch('/api/products', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                alert('✅ Producto agregado a la carta.');
                e.target.reset();
                document.getElementById('prod-img').value = 'images/products/default.jpg';
                loadAdminProducts();
            } else {
                alert('❌ Error al agregar el producto.');
            }
        } catch (err) {
            alert('❌ Error de conexión al agregar el producto.');
        }
    });

    // Publicar nuevo evento
    document.getElementById('admin-event-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            title: document.getElementById('ev-title').value.trim(),
            date: document.getElementById('ev-date').value.trim(),
            time: document.getElementById('ev-time').value.trim(),
            entry: document.getElementById('ev-entry').value.trim(),
            description: document.getElementById('ev-desc').value.trim()
        };

        try {
            const res = await fetch('/api/events', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                alert('✅ Evento publicado correctamente en la Agenda Cultural.');
                e.target.reset();
                document.getElementById('ev-entry').value = 'Entrada libre y gratuita';
            } else {
                alert('❌ Error al publicar el evento.');
            }
        } catch (err) {
            alert('❌ Error de conexión al publicar el evento.');
        }
    });
});

function unlockDashboard() {
    const loginScreen = document.getElementById('login-screen');
    const dashboard = document.getElementById('admin-dashboard');

    loginScreen.style.display = 'none';
    loginScreen.hidden = true;

    dashboard.hidden = false;
    dashboard.style.display = 'block';

    loadAdminOrders();
    loadAdminProducts();
}

async function loadAdminOrders() {
    const container = document.getElementById('admin-orders-list');
    try {
        const res = await fetch('/api/orders');
        if (!res.ok) throw new Error('Respuesta no válida del servidor');

        const orders = await res.json();
        allOrdersCache = orders.filter(o => !canceledOrderIds.has(o.orderId));

        updateCashSummary(allOrdersCache);
        renderFilteredOrders();
    } catch (err) {
        container.innerHTML = `<p style="color: var(--admin-danger);">Error al cargar comandas.</p>`;
    }
}

function updateCashSummary(orders) {
    const todayISO = getLocalTodayISO();
    const todayFormatted = new Date().toLocaleDateString('es-AR', {
        weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric'
    });
    document.getElementById('caja-fecha').textContent = todayFormatted;

    // Pedidos aprobados (cobrados) totales
    const approvedOrders = orders.filter(o => o.paymentStatus === 'approved');
    const mpApproved = approvedOrders
        .filter(o => o.paymentProvider === 'Mercado Pago')
        .reduce((acc, o) => acc + Number(o.total || 0), 0);
    const localApproved = approvedOrders
        .filter(o => o.paymentProvider !== 'Mercado Pago')
        .reduce((acc, o) => acc + Number(o.total || 0), 0);
    const totalApproved = mpApproved + localApproved;

    // Pendientes de cobro
    const pendingTotal = orders
        .filter(o => o.paymentStatus !== 'approved')
        .reduce((acc, o) => acc + Number(o.total || 0), 0);

    // Movimientos específicos del día de hoy
    const todayOrders = orders.filter(o => (o.createdAt || '').startsWith(todayISO));
    const todayCollected = todayOrders
        .filter(o => o.paymentStatus === 'approved')
        .reduce((acc, o) => acc + Number(o.total || 0), 0);

    document.getElementById('stat-orders').textContent = orders.length;
    document.getElementById('stat-revenue-mp').textContent = `$${mpApproved.toLocaleString('es-AR')}`;
    document.getElementById('stat-revenue-local').textContent = `$${localApproved.toLocaleString('es-AR')}`;
    document.getElementById('stat-revenue').textContent = `$${totalApproved.toLocaleString('es-AR')}`;

    document.getElementById('caja-resumen-texto').innerHTML = `
        Hoy ingresaron <strong>${todayOrders.length} pedidos</strong> ($${todayCollected.toLocaleString('es-AR')} cobrados hoy) • 
        Pendiente a cobrar en barra: <strong style="color: var(--admin-accent);">$${pendingTotal.toLocaleString('es-AR')}</strong>
    `;
}

function setOrderFilter(filter, btnElement) {
    currentOrderFilter = filter;
    document.querySelectorAll('.filter-order-btn').forEach(b => {
        b.classList.remove('active');
        b.style.borderColor = 'var(--admin-border)';
        b.style.color = 'var(--admin-text)';
    });
    if (btnElement) {
        btnElement.classList.add('active');
        btnElement.style.borderColor = 'var(--admin-accent)';
        btnElement.style.color = 'var(--admin-accent)';
    }
    renderFilteredOrders();
}

function renderFilteredOrders() {
    const container = document.getElementById('admin-orders-list');

    const filtered = allOrdersCache.filter(order => {
        if (currentOrderFilter === 'mp') return order.paymentProvider === 'Mercado Pago';
        if (currentOrderFilter === 'local') return order.paymentProvider !== 'Mercado Pago';
        if (currentOrderFilter === 'pending') return order.paymentStatus !== 'approved';
        return true;
    });

    if (filtered.length === 0) {
        container.innerHTML = `<p style="color: var(--admin-muted);">No hay pedidos para el filtro seleccionado.</p>`;
        return;
    }

    container.innerHTML = filtered.slice().reverse().map(order => {
        const items = (order.items || [])
            .map(i => `<li>${Number(i.quantity)}x ${escapeHTML(i.name)}</li>`)
            .join('');
        const isApproved = order.paymentStatus === 'approved';
        const statusColor = isApproved ? 'var(--admin-success)' : 'var(--admin-accent)';
        const statusLabel = isApproved ? 'Cobrado' : 'Pendiente en barra';
        const safeIdAttr = escapeHTML(order.orderId);
        const safeNameAttr = escapeHTML(order.customerName);

        return `
            <article class="order-card" style="border-left-color: ${statusColor};">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem; gap:0.5rem;">
                    <strong style="color: var(--admin-accent);">${escapeHTML(order.orderId)}</strong>
                    <span style="font-size:0.75rem; font-weight:700; color: ${statusColor};">
                        ${isApproved ? '✔' : '⏳'} ${escapeHTML(order.paymentProvider)} (${statusLabel})
                    </span>
                </div>
                <h3>${escapeHTML(order.customerName)}</h3>
                <p style="font-size:0.85rem; color: var(--admin-muted); margin-bottom:0.5rem;">
                    ${escapeHTML(order.modality)} • ${escapeHTML(order.pickupDate)} (${escapeHTML(order.pickupTime)} hs)
                </p>
                <ul style="margin-left:1.2rem; font-size:0.9rem; margin-bottom:0.75rem;">${items}</ul>
                <div style="border-top:1px solid var(--admin-border); padding-top:0.65rem; display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                    <div>
                        <span style="font-size:0.85rem; color: var(--admin-muted);">Total: </span>
                        <strong style="color: var(--admin-accent); font-size:1.05rem;">$${Number(order.total || 0).toLocaleString('es-AR')}</strong>
                    </div>
                    <div style="display:flex; gap:0.4rem; align-items:center;">
                        ${!isApproved ? `
                            <button type="button" class="btn-admin" style="padding: 0.35rem 0.7rem; font-size: 0.78rem;" onclick="markOrderPaid('${safeIdAttr}')">
                                ✔ Marcar Cobrado
                            </button>
                        ` : ''}
                        <button type="button" class="btn-outline" style="padding: 0.35rem 0.65rem; font-size: 0.78rem; border-color: var(--admin-danger); color: var(--admin-danger);" onclick="deleteOrder('${safeIdAttr}', '${safeNameAttr}')" title="Cancelar y eliminar pedido">
                            🗑️ Cancelar
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

async function markOrderPaid(orderId) {
    try {
        const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'approved' })
        });
        if (res.ok) {
            loadAdminOrders();
        } else {
            alert('❌ No se pudo actualizar el estado del pedido.');
        }
    } catch (err) {
        alert('❌ Error de conexión al actualizar el cobro.');
    }
}

async function deleteOrder(orderId, customerName) {
    if (!confirm(`¿Seguro que querés cancelar y eliminar el pedido ${orderId} de "${customerName}"? Se descontará de la caja.`)) return;

    try {
        await fetch(`/api/orders/${encodeURIComponent(orderId)}`, { method: 'DELETE' });
    } catch (err) {
        // Si no hay conexión o endpoint, continúa con el descuento local
    }

    canceledOrderIds.add(orderId);
    allOrdersCache = allOrdersCache.filter(o => o.orderId !== orderId);
    updateCashSummary(allOrdersCache);
    renderFilteredOrders();
}

function exportDailyCashPDF() {
    if (!allOrdersCache || allOrdersCache.length === 0) {
        alert('No hay pedidos registrados para generar el cierre.');
        return;
    }

    const todayFormatted = new Date().toLocaleDateString('es-AR', {
        weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric'
    });
    const timeFormatted = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

    const approvedOrders = allOrdersCache.filter(o => o.paymentStatus === 'approved');
    const mpApproved = approvedOrders
        .filter(o => o.paymentProvider === 'Mercado Pago')
        .reduce((acc, o) => acc + Number(o.total || 0), 0);
    const localApproved = approvedOrders
        .filter(o => o.paymentProvider !== 'Mercado Pago')
        .reduce((acc, o) => acc + Number(o.total || 0), 0);
    const totalApproved = mpApproved + localApproved;

    const pendingTotal = allOrdersCache
        .filter(o => o.paymentStatus !== 'approved')
        .reduce((acc, o) => acc + Number(o.total || 0), 0);

    const rowsHTML = allOrdersCache.map(o => {
        const detail = (o.items || []).map(i => `${Number(i.quantity)}x ${escapeHTML(i.name)}`).join(', ');
        const statusText = o.paymentStatus === 'approved' ? 'Cobrado' : 'Pendiente';
        return `
            <tr>
                <td><strong>${escapeHTML(o.orderId)}</strong></td>
                <td>${escapeHTML(o.customerName)}</td>
                <td>${escapeHTML(o.paymentProvider)}</td>
                <td>${statusText}</td>
                <td>${detail}</td>
                <td style="text-align:right;"><strong>$${Number(o.total || 0).toLocaleString('es-AR')}</strong></td>
            </tr>
        `;
    }).join('');

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
        alert('Tu navegador bloqueó la ventana emergente. Permití pop-ups para imprimir el cierre.');
        return;
    }

    printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>Cierre de Caja - Último Bondi</title>
            <style>
                body { font-family: Arial, sans-serif; color: #111; padding: 30px; max-width: 850px; margin: auto; }
                .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #111; padding-bottom: 12px; margin-bottom: 20px; }
                .header h1 { margin: 0; font-size: 22px; letter-spacing: 0.5px; }
                .header small { color: #555; }
                .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
                .box { border: 1px solid #ccc; border-radius: 6px; padding: 12px; background: #f9f9f9; }
                .box span { display: block; font-size: 11px; color: #555; text-transform: uppercase; }
                .box strong { font-size: 18px; color: #111; }
                .box.highlight { background: #fffbeb; border-color: #f5b800; }
                table { width: 100%; border-collapse: collapse; font-size: 12px; }
                th, td { border-bottom: 1px solid #ddd; padding: 8px 6px; text-align: left; }
                th { background: #111; color: #fff; text-transform: uppercase; font-size: 11px; }
                .footer { margin-top: 35px; display: flex; justify-content: space-between; font-size: 12px; color: #555; }
                .sign { border-top: 1px solid #333; width: 220px; text-align: center; padding-top: 6px; }
                @media print { body { padding: 10px; } }
            </style>
        </head>
        <body>
            <div class="header">
                <div>
                    <h1>ÚLTIMO BONDI — CIERRE DE CAJA</h1>
                    <small>Espacio Cultural y Bufet Estudiantil • UNPAZ</small>
                </div>
                <div style="text-align:right; font-size:12px;">
                    <strong>Fecha:</strong> ${todayFormatted}<br>
                    <strong>Hora emisión:</strong> ${timeFormatted} hs
                </div>
            </div>

            <div class="summary-grid">
                <div class="box">
                    <span>Mercado Pago</span>
                    <strong>$${mpApproved.toLocaleString('es-AR')}</strong>
                </div>
                <div class="box">
                    <span>Efectivo / Local</span>
                    <strong>$${localApproved.toLocaleString('es-AR')}</strong>
                </div>
                <div class="box">
                    <span>Pendiente en barra</span>
                    <strong>$${pendingTotal.toLocaleString('es-AR')}</strong>
                </div>
                <div class="box highlight">
                    <span>Total Caja Cobrada</span>
                    <strong>$${totalApproved.toLocaleString('es-AR')}</strong>
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th>Orden</th>
                        <th>Cliente</th>
                        <th>Medio de Pago</th>
                        <th>Estado</th>
                        <th>Detalle del Pedido</th>
                        <th style="text-align:right;">Total</th>
                    </tr>
                </thead>
                <tbody>${rowsHTML}</tbody>
            </table>

            <div class="footer">
                <div>Total de órdenes registradas: <strong>${allOrdersCache.length}</strong></div>
                <div class="sign">Firma Coordinador / Responsable</div>
            </div>

            <script>
                window.onload = function() {
                    window.print();
                };
            </script>
        </body>
        </html>
    `);
    printWindow.document.close();
}

async function loadAdminProducts() {
    const tbody = document.getElementById('admin-prices-tbody');
    try {
        const res = await fetch('/api/products');
        if (!res.ok) throw new Error('Error al obtener productos');

        const products = await res.json();
        document.getElementById('stat-products').textContent = products.length;

        tbody.innerHTML = products.map(p => {
            const safeId = escapeHTML(p.id);
            const safeNameAttr = escapeHTML(p.name);
            return `
                <tr>
                    <td><strong>${escapeHTML(p.name)}</strong></td>
                    <td style="color: var(--admin-muted); font-size: 0.85rem;">${escapeHTML(p.category)}</td>
                    <td>
                        <input type="number" id="price-${safeId}" class="price-input" value="${Number(p.price)}" min="0" step="any">
                    </td>
                    <td style="display: flex; gap: 0.4rem;">
                        <button type="button" class="btn-admin" onclick="saveProductPrice('${safeId}')">Guardar</button>
                        <button type="button" class="btn-outline" style="border-color: var(--admin-danger); color: var(--admin-danger);" onclick="deleteProduct('${safeId}', '${safeNameAttr}')">✕</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="4">Error al cargar productos.</td></tr>`;
    }
}

async function deleteProduct(id, name) {
    if (!confirm(`¿Seguro que querés eliminar "${name}" de la carta?`)) return;
    try {
        const res = await fetch(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (res.ok) {
            loadAdminProducts();
        } else {
            alert('❌ No se pudo eliminar el producto.');
        }
    } catch (err) {
        alert('❌ Error de conexión al eliminar el producto.');
    }
}

async function saveProductPrice(id) {
    const priceInput = document.getElementById(`price-${id}`);
    if (!priceInput) return;

    const newPrice = Number(priceInput.value);
    if (Number.isNaN(newPrice) || newPrice < 0) {
        alert('Ingresá un precio válido.');
        return;
    }

    try {
        const res = await fetch(`/api/products/${encodeURIComponent(id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ price: newPrice })
        });

        if (res.ok) {
            alert('✅ Precio actualizado. Ya se refleja en la web y en la Carta A4.');
        } else {
            alert('❌ No se pudo actualizar el precio.');
        }
    } catch (err) {
        alert('❌ Error de conexión al actualizar el precio.');
    }
}