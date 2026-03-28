// ============================================================
// ABC Technologies ICT Inventory System - script.js (Improved)
// ============================================================

// ── Global State ─────────────────────────────────────────────
let currentUser = null;
let items = [];
let employees = [];
let assignments = [];
let currentItemId = null;
let currentEmployeeId = null;
let currentAssignmentId = null;
let currentPage = 1;
let itemsPerPage = 10;
let filters = { category: '', status: '', search: '' };
let employeeFilters = { department: '', status: '', type: '', hasAssets: '' };
let assignmentFilters = { status: '', department: '' };

// Low-stock / alert thresholds
const LOW_STOCK_THRESHOLD = 3;          // alert when available items per category < this
const WARRANTY_ALERT_DAYS  = 30;        // warn if warranty expires within this many days

// ── Bootstrap ────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    setupEventListeners();
    loadPageSpecificData();
});

function initializeApp() {
    const savedUser = sessionStorage.getItem('currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        showDashboard();
    } else {
        showLogin();
    }

    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-theme');
        document.querySelector('.theme-toggle i')?.classList.replace('fa-moon', 'fa-sun');
    }
}

function setupEventListeners() {
    // Login
    document.getElementById('loginForm')?.addEventListener('submit', handleLogin);

    // Search inputs (all pages)
    const searches = {
        globalSearch:      handleGlobalSearch,
        inventorySearch:   handleInventorySearch,
        employeeSearch:    handleEmployeeSearch,
        assignmentSearch:  handleAssignmentSearch,
        maintenanceSearch: handleMaintenanceSearch,
    };
    for (const [id, handler] of Object.entries(searches)) {
        document.getElementById(id)?.addEventListener('input', debounce(handler, 350));
    }

    // Repeat maintenance toggle
    document.getElementById('repeatMaintenance')?.addEventListener('change', function () {
        document.getElementById('repeatOptions').style.display = this.checked ? 'block' : 'none';
    });
}

function loadPageSpecificData() {
    const path = window.location.pathname;
    if (path.includes('dashboard.html'))   loadDashboardData();
    else if (path.includes('inventory.html'))   loadInventoryData();
    else if (path.includes('employees.html'))   loadEmployeesData();
    else if (path.includes('assignments.html')) loadAssignmentsData();
    else if (path.includes('reports.html'))     loadReportsData();
    else if (path.includes('maintenance.html')) loadMaintenanceData();
}

// ── Auth ─────────────────────────────────────────────────────
async function handleLogin(e) {
    e.preventDefault();
    const email    = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    if (email === 'admin@abctech.com' && password === 'admin123') {
        showLoading('Logging in…');
        setTimeout(() => {
            currentUser = { name: 'John Doe', email, role: 'ICT Administrator' };
            sessionStorage.setItem('currentUser', JSON.stringify(currentUser));
            hideLoading();
            showToast('Login successful!', 'success');
            setTimeout(() => (window.location.href = 'dashboard.html'), 800);
        }, 1200);
    } else {
        showToast('Invalid email or password', 'error');
    }
}

function logout() {
    showLoading('Logging out…');
    setTimeout(() => {
        sessionStorage.removeItem('currentUser');
        currentUser = null;
        hideLoading();
        window.location.href = 'index.html';
    }, 800);
}

function showLogin() {
    document.getElementById('loginContainer')?.style && (document.getElementById('loginContainer').style.display = 'flex');
    document.getElementById('dashboardContainer') && (document.getElementById('dashboardContainer').style.display = 'none');
}

function showDashboard() {
    document.getElementById('loginContainer') && (document.getElementById('loginContainer').style.display = 'none');
    document.getElementById('dashboardContainer') && (document.getElementById('dashboardContainer').style.display = 'flex');
    if (currentUser) {
        document.querySelectorAll('#userName').forEach(el => (el.textContent = currentUser.name));
    }
}

// ── Sidebar / UI ──────────────────────────────────────────────
function toggleSidebar() {
    const sidebar     = document.getElementById('sidebar');
    const mainContent = document.getElementById('mainContent') || document.getElementById('maincontent');
    const isMobile    = window.innerWidth <= 768;

    if (isMobile) {
        sidebar.classList.toggle('mobile-active');
        let overlay = document.querySelector('.sidebar-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.className = 'sidebar-overlay';
            overlay.onclick = () => {
                sidebar.classList.remove('mobile-active');
                overlay.classList.remove('active');
                document.body.style.overflow = '';
            };
            document.body.appendChild(overlay);
        }
        const active = sidebar.classList.contains('mobile-active');
        overlay.classList.toggle('active', active);
        document.body.style.overflow = active ? 'hidden' : '';
    } else {
        sidebar.classList.toggle('collapsed');
        mainContent?.classList.toggle('expanded');
        window.dispatchEvent(new Event('resize'));
    }
}

window.addEventListener('resize', () => {
    const sidebar     = document.getElementById('sidebar');
    const mainContent = document.getElementById('mainContent') || document.getElementById('maincontent');
    if (!sidebar) return;

    if (window.innerWidth <= 768) {
        sidebar.classList.remove('collapsed');
        mainContent?.classList.remove('expanded');
    } else {
        sidebar.classList.remove('mobile-active');
        document.body.style.overflow = '';
    }
    document.querySelector('.sidebar-overlay')?.remove();
});

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', function (e) {
            const href = this.getAttribute('href');
            if (href && !this.classList.contains('active')) {
                e.preventDefault();
                showLoading('Loading…');
                setTimeout(() => (window.location.href = href), 300);
            }
        });
    });
});

function toggleTheme() {
    document.body.classList.toggle('dark-theme');
    const icon = document.querySelector('.theme-toggle i');
    const dark  = document.body.classList.contains('dark-theme');
    icon?.classList.replace(dark ? 'fa-moon' : 'fa-sun', dark ? 'fa-sun' : 'fa-moon');
    localStorage.setItem('theme', dark ? 'dark' : 'light');
}

function togglePassword() {
    const input = document.getElementById('password');
    const icon  = document.querySelector('.toggle-password');
    if (input.type === 'password') {
        input.type = 'text';
        icon?.classList.replace('fa-eye', 'fa-eye-slash');
    } else {
        input.type = 'password';
        icon?.classList.replace('fa-eye-slash', 'fa-eye');
    }
}

// ── Loading / Toast / Modal ───────────────────────────────────
function showLoading() {
    const el = document.getElementById('loadingOverlay');
    if (el) el.style.display = 'flex';
}
function hideLoading() {
    const el = document.getElementById('loadingOverlay');
    if (el) el.style.display = 'none';
}

function showToast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle',
                    warning: 'fa-exclamation-triangle', info: 'fa-info-circle' };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <i class="fas ${icons[type] || icons.info}"></i>
        <span class="toast-message">${message}</span>
        <button class="toast-close" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>
    `;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.parentElement && toast.remove(), 300);
    }, duration);
}

function showModal(id) {
    document.getElementById(id)?.classList.add('active');
}
function closeModal(id) {
    document.getElementById(id)?.classList.remove('active');
}

function showNotifications() {
    // Show real low-stock + warranty alerts
    const alerts = buildAlerts();
    if (alerts.length === 0) {
        showToast('No new notifications', 'info');
    } else {
        alerts.slice(0, 3).forEach(a => showToast(a.message, a.type, 5000));
    }
}

// ── Alert Engine ─────────────────────────────────────────────
/**
 * Returns an array of {type, message} alert objects based on current data.
 * Covers: low available stock per category, expiring warranties.
 */
function buildAlerts() {
    const alerts = [];

    // Low stock per category
    const cats = {};
    items.forEach(item => {
        if (!cats[item.category]) cats[item.category] = 0;
        if (item.status === 'available') cats[item.category]++;
    });
    for (const [cat, count] of Object.entries(cats)) {
        if (count < LOW_STOCK_THRESHOLD) {
            alerts.push({
                type: 'warning',
                message: `⚠️ Low stock: only ${count} ${capitalize(cat)}(s) available!`
            });
        }
    }

    // Expiring warranties
    const today = new Date();
    items.forEach(item => {
        if (!item.warrantyExpiry) return;
        const expiry  = new Date(item.warrantyExpiry);
        const daysLeft = Math.ceil((expiry - today) / 86400000);
        if (daysLeft >= 0 && daysLeft <= WARRANTY_ALERT_DAYS) {
            alerts.push({
                type: daysLeft <= 7 ? 'error' : 'warning',
                message: `🔔 Warranty expiring in ${daysLeft} day(s): ${item.assetTag} (${item.model})`
            });
        } else if (daysLeft < 0) {
            alerts.push({
                type: 'error',
                message: `❌ Warranty EXPIRED: ${item.assetTag} (${item.model})`
            });
        }
    });

    // Overdue assignments
    assignments.forEach(a => {
        if (!a.expectedReturn || a.status !== 'active') return;
        const due      = new Date(a.expectedReturn);
        const daysOver = Math.ceil((today - due) / 86400000);
        if (daysOver > 0) {
            alerts.push({
                type: 'error',
                message: `🚨 Overdue: ${a.itemName} assigned to ${a.employeeName} (${daysOver}d overdue)`
            });
        }
    });

    return alerts;
}

/** Updates the notification badge with real count */
function updateNotificationBadge() {
    const count = buildAlerts().length;
    document.querySelectorAll('.badge').forEach(badge => {
        badge.textContent = count;
        badge.style.display = count === 0 ? 'none' : '';
    });
}

// ── Dashboard ─────────────────────────────────────────────────
async function loadDashboardData() {
    showLoading();
    try {
        await loadInventoryData(false);
        await loadEmployeesData(false);
        await loadAssignmentsData(false);
        updateDashboardStats();
        initializeCharts();
        loadRecentActivity();
        updateNotificationBadge();
    } catch (err) {
        showToast('Error loading dashboard data', 'error');
        console.error(err);
    } finally {
        hideLoading();
    }
}

function updateDashboardStats() {
    const statsContainer = document.getElementById('dashboardStats');
    if (!statsContainer) return;

    const total      = items.length;
    const available  = items.filter(i => i.status === 'available').length;
    const assigned   = items.filter(i => i.status === 'assigned').length;
    const empCount   = employees.length;

    statsContainer.innerHTML = `
        <div class="stat-card">
            <div class="stat-info"><h3>Total Items</h3><span class="stat-number">${total}</span></div>
            <div class="stat-icon"><i class="fas fa-boxes"></i></div>
        </div>
        <div class="stat-card">
            <div class="stat-info"><h3>Available</h3><span class="stat-number">${available}</span></div>
            <div class="stat-icon" style="background:linear-gradient(135deg,#10b981,#059669)"><i class="fas fa-check-circle"></i></div>
        </div>
        <div class="stat-card">
            <div class="stat-info"><h3>Assigned</h3><span class="stat-number">${assigned}</span></div>
            <div class="stat-icon" style="background:linear-gradient(135deg,#f59e0b,#d97706)"><i class="fas fa-user-check"></i></div>
        </div>
        <div class="stat-card">
            <div class="stat-info"><h3>Employees</h3><span class="stat-number">${empCount}</span></div>
            <div class="stat-icon" style="background:linear-gradient(135deg,#8b5cf6,#7c3aed)"><i class="fas fa-users"></i></div>
        </div>
    `;

    // Show alert banner if there are active alerts
    const alerts = buildAlerts();
    if (alerts.length > 0) {
        const existing = document.getElementById('alertBanner');
        if (!existing) {
            const banner = document.createElement('div');
            banner.id = 'alertBanner';
            banner.style.cssText = `
                background:#fef3c7;border-left:4px solid #f59e0b;
                border-radius:8px;padding:12px 20px;margin-bottom:20px;
                display:flex;align-items:center;gap:10px;font-size:14px;color:#92400e;
            `;
            banner.innerHTML = `
                <i class="fas fa-exclamation-triangle"></i>
                <span>You have <strong>${alerts.length}</strong> alert(s) requiring attention.</span>
                <button onclick="showNotifications()" style="margin-left:auto;background:#f59e0b;color:white;border:none;padding:6px 14px;border-radius:6px;cursor:pointer;font-size:13px;">View All</button>
            `;
            statsContainer.parentNode.insertBefore(banner, statsContainer);
        }
    }
}

function initializeCharts() {
    // Category doughnut
    const categoryCtx = document.getElementById('categoryChart')?.getContext('2d');
    if (categoryCtx) {
        const cats = {};
        items.forEach(i => { cats[i.category] = (cats[i.category] || 0) + 1; });
        new Chart(categoryCtx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(cats).map(capitalize),
                datasets: [{ data: Object.values(cats),
                    backgroundColor: ['#2563eb','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899'] }]
            },
            options: { responsive: true, maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } } }
        });
    }

    // Status bar chart
    const statusCtx = document.getElementById('statusChart')?.getContext('2d');
    if (statusCtx) {
        new Chart(statusCtx, {
            type: 'bar',
            data: {
                labels: ['Available','Assigned','Maintenance','Retired'],
                datasets: [{
                    label: 'Items',
                    data: [
                        items.filter(i => i.status === 'available').length,
                        items.filter(i => i.status === 'assigned').length,
                        items.filter(i => i.status === 'maintenance').length,
                        items.filter(i => i.status === 'retired').length,
                    ],
                    backgroundColor: ['#10b981','#f59e0b','#ef4444','#6b7280']
                }]
            },
            options: { responsive: true, maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
        });
    }
}

function loadRecentActivity() {
    const list = document.getElementById('activityList');
    if (!list) return;

    // Build activity from real assignments + static history
    const activities = [];

    assignments.forEach(a => {
        activities.push({ type: 'assign', icon: 'fa-user-check',
            text: `${a.itemName} assigned to ${a.employeeName}`,
            time: a.assignedDate });
    });

    // Static fallback examples
    if (activities.length === 0) {
        activities.push(
            { type: 'add',   icon: 'fa-plus',       text: 'New laptop added: Dell Latitude 5420',    time: '5 minutes ago' },
            { type: 'assign',icon: 'fa-user-check',  text: 'Laptop assigned to Sarah Johnson',         time: '15 minutes ago' },
            { type: 'edit',  icon: 'fa-edit',        text: 'Updated warranty info for Server-001',     time: '1 hour ago' },
            { type: 'maintenance', icon: 'fa-tools', text: 'Printer scheduled for maintenance',        time: '2 hours ago' }
        );
    }

    list.innerHTML = activities.slice(0, 8).map(a => `
        <div class="activity-item">
            <div class="activity-icon ${a.type}"><i class="fas ${a.icon}"></i></div>
            <div class="activity-details">
                <p class="activity-text">${a.text}</p>
                <span class="activity-time">${a.time}</span>
            </div>
        </div>
    `).join('');
}

// ── Inventory ─────────────────────────────────────────────────
async function loadInventoryData(render = true) {
    items = [
        { id:'1', assetTag:'ABC-LT-001', category:'laptop',    brand:'Dell',   model:'Latitude 5420',   serialNumber:'SN123456789', status:'available',    assignedTo:null, purchaseCost:1200, purchaseDate:'2022-03-01', warrantyExpiry:'2025-03-01', location:'Office A', specifications:'i7, 16GB, 512GB SSD' },
        { id:'2', assetTag:'ABC-LT-002', category:'laptop',    brand:'HP',     model:'EliteBook 840',   serialNumber:'SN987654321', status:'assigned',     assignedTo:'Sarah Johnson', purchaseCost:1100, purchaseDate:'2021-06-15', warrantyExpiry:'2024-06-15', location:'Marketing Dept', specifications:'i5, 8GB, 256GB SSD' },
        { id:'3', assetTag:'ABC-DT-001', category:'desktop',   brand:'Dell',   model:'OptiPlex 7080',   serialNumber:'SN456789123', status:'available',    assignedTo:null, purchaseCost:900,  purchaseDate:'2023-01-10', warrantyExpiry:'2026-01-10', location:'IT Room', specifications:'i7, 32GB, 1TB HDD' },
        { id:'4', assetTag:'ABC-SRV-001',category:'server',    brand:'Dell',   model:'PowerEdge R740',  serialNumber:'SN789123456', status:'maintenance',  assignedTo:null, purchaseCost:5000, purchaseDate:'2020-11-01', warrantyExpiry:'2023-11-01', location:'Server Room', specifications:'Xeon, 64GB, 4TB RAID' },
        { id:'5', assetTag:'ABC-PRN-001',category:'printer',   brand:'HP',     model:'LaserJet Pro',    serialNumber:'SN321654987', status:'assigned',     assignedTo:'Marketing Dept', purchaseCost:400, purchaseDate:'2022-08-20', warrantyExpiry:'2024-08-20', location:'Marketing', specifications:'Laser, Mono, Duplex' },
        { id:'6', assetTag:'ABC-LT-003', category:'laptop',    brand:'Lenovo', model:'ThinkPad X1',     serialNumber:'SN112233445', status:'available',    assignedTo:null, purchaseCost:1350, purchaseDate:'2023-05-01', warrantyExpiry:'2026-05-01', location:'Office B', specifications:'i7, 16GB, 512GB SSD' },
        { id:'7', assetTag:'ABC-NET-001',category:'network',   brand:'Cisco',  model:'Catalyst 2960',   serialNumber:'SN998877665', status:'available',    assignedTo:null, purchaseCost:2000, purchaseDate:'2021-09-15', warrantyExpiry:'2024-09-15', location:'Server Room', specifications:'48-port, PoE' },
        { id:'8', assetTag:'ABC-DT-002', category:'desktop',   brand:'HP',     model:'EliteDesk 800',   serialNumber:'SN554433221', status:'retired',      assignedTo:null, purchaseCost:750,  purchaseDate:'2018-01-01', warrantyExpiry:'2021-01-01', location:'Storage', specifications:'i5, 8GB, 256GB SSD' },
    ];

    if (render) {
        updateInventoryTable();
        updateInventorySummary();
        updateNotificationBadge();
        showLowStockWarnings();
    }
}

/** Shows inline low-stock alert inside inventory page */
function showLowStockWarnings() {
    const alerts = buildAlerts().filter(a => a.message.includes('Low stock'));
    if (alerts.length === 0) return;

    const container = document.querySelector('.content-area');
    if (!container || document.getElementById('lowStockBanner')) return;

    const banner = document.createElement('div');
    banner.id = 'lowStockBanner';
    banner.style.cssText = `background:#fef3c7;border-left:4px solid #f59e0b;border-radius:8px;padding:12px 20px;margin-bottom:20px;font-size:14px;color:#92400e;`;
    banner.innerHTML = `<i class="fas fa-exclamation-triangle" style="margin-right:8px;"></i>
        <strong>Low Stock Alerts:</strong> ${alerts.map(a => a.message.replace('⚠️ ', '')).join(' &nbsp;|&nbsp; ')}`;
    container.prepend(banner);
}

function updateInventoryTable() {
    const tableBody = document.getElementById('inventoryTableBody');
    if (!tableBody) return;

    let filtered = [...items];

    if (filters.category && filters.category !== 'all')
        filtered = filtered.filter(i => i.category === filters.category);
    if (filters.status)
        filtered = filtered.filter(i => i.status === filters.status);
    if (filters.warranty) {
        const today = new Date();
        filtered = filtered.filter(i => {
            if (!i.warrantyExpiry) return filters.warranty === 'expired';
            const exp   = new Date(i.warrantyExpiry);
            const days  = Math.ceil((exp - today) / 86400000);
            if (filters.warranty === 'active')    return days > 30;
            if (filters.warranty === 'expiring')  return days >= 0 && days <= 30;
            if (filters.warranty === 'expired')   return days < 0;
            return true;
        });
    }
    if (filters.search) {
        const s = filters.search;
        filtered = filtered.filter(i =>
            i.assetTag.toLowerCase().includes(s) ||
            i.model.toLowerCase().includes(s) ||
            i.serialNumber.toLowerCase().includes(s) ||
            (i.brand || '').toLowerCase().includes(s)
        );
    }

    const start = (currentPage - 1) * itemsPerPage;
    const paged = filtered.slice(start, start + itemsPerPage);

    if (paged.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="7" class="no-data"><i class="fas fa-box-open"></i><p>No inventory items found</p></td></tr>`;
    } else {
        tableBody.innerHTML = paged.map(item => {
            const warrantyStatus = getWarrantyStatus(item.warrantyExpiry);
            return `
            <tr>
                <td><strong>${item.assetTag}</strong></td>
                <td>${capitalize(item.category)}</td>
                <td>${item.brand} ${item.model}</td>
                <td>${item.serialNumber}</td>
                <td><span class="status-badge status-${item.status}">${capitalize(item.status)}</span></td>
                <td>${item.assignedTo || '<span style="color:#9ca3af">—</span>'}</td>
                <td>
                    <div class="action-btns">
                        <button class="action-btn view-btn"   onclick="viewItem('${item.id}')"   title="View"><i class="fas fa-eye"></i></button>
                        <button class="action-btn edit-btn"   onclick="editItem('${item.id}')"   title="Edit"><i class="fas fa-edit"></i></button>
                        <button class="action-btn delete-btn" onclick="deleteItem('${item.id}')" title="Delete"><i class="fas fa-trash"></i></button>
                        ${item.status === 'available' ? `<button class="action-btn assign-btn" onclick="assignItem('${item.id}')" title="Assign"><i class="fas fa-user-plus"></i></button>` : ''}
                    </div>
                </td>
            </tr>`;
        }).join('');
    }

    updatePagination(filtered.length, 'pagination');
}

function getWarrantyStatus(expiryDate) {
    if (!expiryDate) return 'unknown';
    const days = Math.ceil((new Date(expiryDate) - new Date()) / 86400000);
    if (days < 0)   return 'expired';
    if (days <= 30) return 'expiring';
    return 'active';
}

function updateInventorySummary() {
    const safeSet = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    safeSet('totalItems',       items.length);
    safeSet('availableItems',   items.filter(i => i.status === 'available').length);
    safeSet('assignedItems',    items.filter(i => i.status === 'assigned').length);
    safeSet('maintenanceItems', items.filter(i => i.status === 'maintenance').length);
}

function updatePagination(total, paginationId = 'pagination') {
    const pagination = document.getElementById(paginationId);
    if (!pagination) return;

    const totalPages = Math.ceil(total / itemsPerPage);
    if (totalPages <= 1) { pagination.innerHTML = ''; return; }

    let html = `<button class="page-btn" onclick="changePage(${currentPage-1},'${paginationId}')" ${currentPage===1?'disabled':''}><i class="fas fa-chevron-left"></i></button>`;

    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage-2 && i <= currentPage+2))
            html += `<button class="page-btn ${i===currentPage?'active':''}" onclick="changePage(${i},'${paginationId}')">${i}</button>`;
        else if (i === currentPage-3 || i === currentPage+3)
            html += `<span class="page-dots">…</span>`;
    }

    html += `<button class="page-btn" onclick="changePage(${currentPage+1},'${paginationId}')" ${currentPage===totalPages?'disabled':''}><i class="fas fa-chevron-right"></i></button>`;
    pagination.innerHTML = html;
}

function changePage(page, paginationId = 'pagination') {
    currentPage = page;
    updateInventoryTable();
}

function filterByCategory(category) {
    filters.category = category;
    currentPage = 1;
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active',
            btn.textContent.toLowerCase() === category ||
            (category === 'all' && btn.textContent === 'All'));
    });
    updateInventoryTable();
}

// ── Inventory CRUD ────────────────────────────────────────────
function showAddItemModal() {
    document.getElementById('modalTitle').textContent = 'Add New Item';
    document.getElementById('itemForm').reset();
    currentItemId = null;
    showModal('itemModal');
}

function editItem(id) {
    const item = items.find(i => i.id === id);
    if (!item) return;

    document.getElementById('modalTitle').textContent = 'Edit Item';
    const fields = ['assetTag','category','brand','model','serialNumber',
                    'specifications','purchaseDate','warrantyExpiry','purchaseCost','status','location','notes'];
    fields.forEach(f => {
        const el = document.getElementById(f);
        if (el) el.value = item[f] || '';
    });
    currentItemId = id;
    showModal('itemModal');
}

function deleteItem(id) {
    currentItemId = id;
    showModal('deleteModal');
}

function confirmDelete() {
    items = items.filter(i => i.id !== currentItemId);
    updateInventoryTable();
    updateInventorySummary();
    closeModal('deleteModal');
    showToast('Item deleted successfully', 'success');
    updateNotificationBadge();
}

function saveItem() {
    const form = document.getElementById('itemForm');
    if (!form.checkValidity()) { form.reportValidity(); return; }

    const data = {
        assetTag:       document.getElementById('assetTag').value.trim(),
        category:       document.getElementById('category').value,
        brand:          document.getElementById('brand').value.trim(),
        model:          document.getElementById('model').value.trim(),
        serialNumber:   document.getElementById('serialNumber').value.trim(),
        specifications: document.getElementById('specifications').value.trim(),
        purchaseDate:   document.getElementById('purchaseDate').value,
        warrantyExpiry: document.getElementById('warrantyExpiry').value,
        purchaseCost:   parseFloat(document.getElementById('purchaseCost').value) || 0,
        status:         document.getElementById('status').value,
        location:       document.getElementById('location').value.trim(),
        notes:          document.getElementById('notes').value.trim(),
    };

    if (currentItemId) {
        const idx = items.findIndex(i => i.id === currentItemId);
        if (idx !== -1) items[idx] = { ...items[idx], ...data };
        showToast('Item updated successfully', 'success');
    } else {
        items.push({ id: Date.now().toString(), assignedTo: null, ...data });
        showToast('Item added successfully', 'success');
    }

    updateInventoryTable();
    updateInventorySummary();
    closeModal('itemModal');
    updateNotificationBadge();
}

/** View Item — proper modal instead of alert() */
function viewItem(id) {
    const item = items.find(i => i.id === id);
    if (!item) return;

    // Re-use or create a view modal
    let modal = document.getElementById('viewItemModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'viewItemModal';
        modal.className = 'modal';
        document.body.appendChild(modal);
    }

    const warrantyBadge = () => {
        const days = item.warrantyExpiry
            ? Math.ceil((new Date(item.warrantyExpiry) - new Date()) / 86400000) : null;
        if (days === null) return '<span style="color:#9ca3af">N/A</span>';
        if (days < 0)   return `<span style="color:#ef4444;font-weight:600">Expired ${Math.abs(days)}d ago</span>`;
        if (days <= 30) return `<span style="color:#f59e0b;font-weight:600">Expiring in ${days}d</span>`;
        return `<span style="color:#10b981;font-weight:600">Active (${days}d left)</span>`;
    };

    modal.innerHTML = `
        <div class="modal-content" style="max-width:560px">
            <div class="modal-header">
                <h2>Asset Details — ${item.assetTag}</h2>
                <button class="close-modal" onclick="closeModal('viewItemModal')">&times;</button>
            </div>
            <div class="modal-body">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:14px;">
                    ${[
                        ['Asset Tag',    item.assetTag],
                        ['Category',     capitalize(item.category)],
                        ['Brand',        item.brand || '—'],
                        ['Model',        item.model],
                        ['Serial No.',   item.serialNumber],
                        ['Status',       `<span class="status-badge status-${item.status}">${capitalize(item.status)}</span>`],
                        ['Assigned To',  item.assignedTo || '—'],
                        ['Location',     item.location || '—'],
                        ['Purchase Date',item.purchaseDate || '—'],
                        ['Purchase Cost',item.purchaseCost ? `$${Number(item.purchaseCost).toLocaleString()}` : '—'],
                        ['Warranty',     warrantyBadge()],
                        ['Specs',        item.specifications || '—'],
                    ].map(([l,v]) => `
                        <div style="background:#f9fafb;border-radius:8px;padding:10px;">
                            <div style="color:#6b7280;font-size:12px;margin-bottom:4px;">${l}</div>
                            <div style="font-weight:500;">${v}</div>
                        </div>
                    `).join('')}
                </div>
                ${item.notes ? `<div style="margin-top:14px;padding:12px;background:#f3f4f6;border-radius:8px;font-size:14px;"><strong>Notes:</strong> ${item.notes}</div>` : ''}
            </div>
            <div class="modal-footer">
                <button class="cancel-btn" onclick="closeModal('viewItemModal')">Close</button>
                <button class="save-btn" onclick="closeModal('viewItemModal');editItem('${item.id}')">Edit Item</button>
            </div>
        </div>`;

    showModal('viewItemModal');
}

function assignItem(id) {
    window.location.href = `assignments.html?item=${id}`;
}

// ── Inventory Filters ─────────────────────────────────────────
function showFilterModal()  { showModal('filterModal'); }

function applyFilters() {
    filters.category  = document.getElementById('filterCategory').value;
    filters.status    = document.getElementById('filterStatus').value;
    filters.warranty  = document.getElementById('filterWarranty').value;
    currentPage = 1;
    closeModal('filterModal');
    updateInventoryTable();
}

function clearFilters() {
    ['filterCategory','filterStatus','filterDateFrom','filterDateTo','filterWarranty']
        .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    filters = { category:'', status:'', search:'' };
    currentPage = 1;
    updateInventoryTable();
}

function exportInventory() {
    const csv = convertToCSV(items.map(item => ({
        'Asset Tag': item.assetTag, 'Category': item.category, 'Brand': item.brand,
        'Model': item.model, 'Serial Number': item.serialNumber,
        'Status': item.status, 'Assigned To': item.assignedTo || '',
        'Purchase Cost': item.purchaseCost || '', 'Location': item.location || ''
    })));
    downloadFile('inventory_export.csv', csv);
    showToast('Inventory exported successfully', 'success');
}

// ── Search Handlers ───────────────────────────────────────────
function handleGlobalSearch(e) {
    const term = e.target.value.trim().toLowerCase();
    if (!term) return;
    // Redirect to relevant page with search pre-filled
    const path = window.location.pathname;
    if (path.includes('inventory')) {
        filters.search = term; currentPage = 1; updateInventoryTable();
    } else if (path.includes('employees')) {
        employeeFilters.search = term; updateEmployeesTable();
    }
}

function handleInventorySearch(e) {
    filters.search = e.target.value.trim().toLowerCase();
    currentPage = 1;
    updateInventoryTable();
}

function handleEmployeeSearch(e) {
    employeeFilters.search = e.target.value.trim().toLowerCase();
    updateEmployeesTable();
}

function handleAssignmentSearch(e) {
    assignmentFilters.search = e.target.value.trim().toLowerCase();
    updateAssignmentsTable();
}

function handleMaintenanceSearch(e) {
    const term = e.target.value.trim().toLowerCase();
    document.querySelectorAll('#maintenanceTableBody tr').forEach(row => {
        row.style.display = row.textContent.toLowerCase().includes(term) ? '' : 'none';
    });
}

// ── Employees ─────────────────────────────────────────────────
async function loadEmployeesData(render = true) {
    employees = [
        { id:'1', employeeCode:'EMP001', firstName:'John',    lastName:'Smith',   department:'IT',        designation:'System Administrator', email:'john.smith@abctech.com',    phone:'+254700000001', status:'active',   type:'full-time', joinDate:'2022-01-15' },
        { id:'2', employeeCode:'EMP002', firstName:'Sarah',   lastName:'Johnson', department:'Marketing', designation:'Marketing Manager',     email:'sarah.johnson@abctech.com', phone:'+254700000002', status:'active',   type:'full-time', joinDate:'2021-06-01' },
        { id:'3', employeeCode:'EMP003', firstName:'Michael', lastName:'Brown',   department:'Finance',   designation:'Accountant',            email:'michael.brown@abctech.com', phone:'+254700000003', status:'inactive', type:'contract',  joinDate:'2020-09-10' },
        { id:'4', employeeCode:'EMP004', firstName:'Grace',   lastName:'Odhiambo',department:'IT',        designation:'Network Engineer',       email:'grace.o@abctech.com',       phone:'+254700000004', status:'active',   type:'full-time', joinDate:'2023-03-01' },
        { id:'5', employeeCode:'EMP005', firstName:'Peter',   lastName:'Kamau',   department:'HR',        designation:'HR Manager',             email:'peter.k@abctech.com',       phone:'+254700000005', status:'on-leave', type:'full-time', joinDate:'2019-07-15' },
    ];

    if (render) {
        updateEmployeeSummary();
        updateEmployeesTable();
    }
}

function updateEmployeeSummary() {
    const safeSet = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const withAssets = employees.filter(emp =>
        assignments.some(a => a.employeeId === emp.id && a.status === 'active')
    ).length;

    safeSet('totalEmployees',       employees.length);
    safeSet('activeEmployees',      employees.filter(e => e.status === 'active').length);
    safeSet('inactiveEmployees',    employees.filter(e => e.status === 'inactive').length);
    safeSet('employeesWithAssets',  withAssets);
}

function updateEmployeesTable() {
    const tableBody = document.getElementById('employeesTableBody');
    if (!tableBody) return;

    let filtered = [...employees];

    if (employeeFilters.department)
        filtered = filtered.filter(e => e.department === employeeFilters.department);
    if (employeeFilters.status)
        filtered = filtered.filter(e => e.status === employeeFilters.status);
    if (employeeFilters.type)
        filtered = filtered.filter(e => e.type === employeeFilters.type);
    if (employeeFilters.search) {
        const s = employeeFilters.search;
        filtered = filtered.filter(e =>
            `${e.firstName} ${e.lastName}`.toLowerCase().includes(s) ||
            e.employeeCode.toLowerCase().includes(s) ||
            e.email.toLowerCase().includes(s) ||
            e.department.toLowerCase().includes(s)
        );
    }
    if (employeeFilters.hasAssets === 'with-assets')
        filtered = filtered.filter(e => assignments.some(a => a.employeeId === e.id && a.status === 'active'));
    if (employeeFilters.hasAssets === 'without-assets')
        filtered = filtered.filter(e => !assignments.some(a => a.employeeId === e.id && a.status === 'active'));

    if (filtered.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="9" class="no-data"><i class="fas fa-users"></i><p>No employees found</p></td></tr>`;
        return;
    }

    tableBody.innerHTML = filtered.map(emp => {
        const assetCount = assignments.filter(a => a.employeeId === emp.id && a.status === 'active').length;
        return `
        <tr>
            <td><strong>${emp.employeeCode}</strong></td>
            <td>${emp.firstName} ${emp.lastName}</td>
            <td>${emp.department}</td>
            <td>${emp.designation}</td>
            <td>${emp.email}</td>
            <td>${emp.phone}</td>
            <td><span class="status-badge status-${emp.status}">${capitalize(emp.status)}</span></td>
            <td><span class="status-badge ${assetCount>0?'status-assigned':'status-available'}">${assetCount} asset${assetCount!==1?'s':''}</span></td>
            <td>
                <div class="action-btns">
                    <button class="action-btn view-btn"   onclick="viewEmployee('${emp.id}')"   title="View"><i class="fas fa-eye"></i></button>
                    <button class="action-btn edit-btn"   onclick="editEmployee('${emp.id}')"   title="Edit"><i class="fas fa-edit"></i></button>
                    <button class="action-btn delete-btn" onclick="deleteEmployee('${emp.id}')" title="Delete"><i class="fas fa-trash"></i></button>
                </div>
            </td>
        </tr>`;
    }).join('');
}

function filterByDepartment(dept) {
    employeeFilters.department = dept === 'all' ? '' : dept;
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active',
            btn.textContent === dept || (dept === 'all' && btn.textContent === 'All'));
    });
    updateEmployeesTable();
}

function showAddEmployeeModal() {
    document.getElementById('employeeModalTitle').textContent = 'Add New Employee';
    document.getElementById('employeeForm').reset();
    currentEmployeeId = null;
    showModal('employeeModal');
}

function editEmployee(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;

    document.getElementById('employeeModalTitle').textContent = 'Edit Employee';
    const map = {
        empCode: 'employeeCode', empStatus: 'status', firstName: 'firstName',
        lastName: 'lastName', department: 'department', designation: 'designation',
        empEmail: 'email', empPhone: 'phone', joinDate: 'joinDate', employeeType: 'type'
    };
    for (const [elId, key] of Object.entries(map)) {
        const el = document.getElementById(elId);
        if (el) el.value = emp[key] || '';
    }
    currentEmployeeId = id;
    showModal('employeeModal');
}

function viewEmployee(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;

    // Populate view modal
    const safeSet = (elId, val) => { const el = document.getElementById(elId); if (el) el.textContent = val; };
    safeSet('viewEmployeeName',        `${emp.firstName} ${emp.lastName}`);
    safeSet('viewEmployeeCode',        emp.employeeCode);
    safeSet('viewEmployeeDept',        emp.department);
    safeSet('viewEmployeeDesignation', emp.designation);
    safeSet('viewEmployeeEmail',       emp.email);
    safeSet('viewEmployeePhone',       emp.phone);
    safeSet('viewEmployeeJoinDate',    emp.joinDate || '—');
    safeSet('viewEmployeeType',        capitalize(emp.type || ''));

    const statusEl = document.getElementById('viewEmployeeStatus');
    if (statusEl) {
        statusEl.textContent = capitalize(emp.status);
        statusEl.className   = `status-badge status-${emp.status}`;
    }

    // Assigned assets
    const empAssets = document.getElementById('employeeAssetsList');
    if (empAssets) {
        const assigned = assignments.filter(a => a.employeeId === id && a.status === 'active');
        empAssets.innerHTML = assigned.length
            ? assigned.map(a => `<tr>
                <td>${a.itemName}</td><td>${a.assignedDate}</td>
                <td><span class="status-badge status-assigned">Active</span></td></tr>`).join('')
            : `<tr><td colspan="5" class="no-data" style="padding:20px;">No assets currently assigned</td></tr>`;
    }

    currentEmployeeId = id;
    showModal('viewEmployeeModal');
}

function editEmployeeFromView() {
    closeModal('viewEmployeeModal');
    editEmployee(currentEmployeeId);
}

function saveEmployee() {
    const form = document.getElementById('employeeForm');
    if (!form.checkValidity()) { form.reportValidity(); return; }

    const data = {
        employeeCode: document.getElementById('empCode').value.trim(),
        status:       document.getElementById('empStatus').value,
        firstName:    document.getElementById('firstName').value.trim(),
        lastName:     document.getElementById('lastName').value.trim(),
        department:   document.getElementById('department').value,
        designation:  document.getElementById('designation').value.trim(),
        email:        document.getElementById('empEmail').value.trim(),
        phone:        document.getElementById('empPhone').value.trim(),
        joinDate:     document.getElementById('joinDate').value,
        type:         document.getElementById('employeeType').value,
        address:      document.getElementById('empAddress')?.value.trim() || '',
        notes:        document.getElementById('empNotes')?.value.trim() || '',
    };

    if (currentEmployeeId) {
        const idx = employees.findIndex(e => e.id === currentEmployeeId);
        if (idx !== -1) employees[idx] = { ...employees[idx], ...data };
        showToast('Employee updated successfully', 'success');
    } else {
        employees.push({ id: Date.now().toString(), ...data });
        showToast('Employee added successfully', 'success');
    }

    updateEmployeeSummary();
    updateEmployeesTable();
    closeModal('employeeModal');
}

function deleteEmployee(id) {
    currentEmployeeId = id;
    const count = assignments.filter(a => a.employeeId === id && a.status === 'active').length;
    const el    = document.getElementById('employeeAssetCount');
    if (el) el.textContent = count;
    showModal('deleteEmployeeModal');
}

function confirmDeleteEmployee() {
    employees = employees.filter(e => e.id !== currentEmployeeId);
    updateEmployeeSummary();
    updateEmployeesTable();
    closeModal('deleteEmployeeModal');
    showToast('Employee deleted successfully', 'success');
}

function showEmployeeFilterModal() { showModal('employeeFilterModal'); }

function applyEmployeeFilters() {
    employeeFilters.department = document.getElementById('filterEmpDepartment').value;
    employeeFilters.status     = document.getElementById('filterEmpStatus').value;
    employeeFilters.type       = document.getElementById('filterEmpType').value;
    employeeFilters.hasAssets  = document.getElementById('filterAssetAssignment').value;
    closeModal('employeeFilterModal');
    updateEmployeesTable();
}

function clearEmployeeFilters() {
    ['filterEmpDepartment','filterEmpStatus','filterEmpType','filterAssetAssignment']
        .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    employeeFilters = {};
    updateEmployeesTable();
}

function exportEmployees() {
    const csv = convertToCSV(employees.map(e => ({
        'Code': e.employeeCode, 'First Name': e.firstName, 'Last Name': e.lastName,
        'Department': e.department, 'Designation': e.designation,
        'Email': e.email, 'Phone': e.phone, 'Status': e.status,
        'Type': e.type, 'Join Date': e.joinDate || ''
    })));
    downloadFile('employees_export.csv', csv);
    showToast('Employees exported successfully', 'success');
}

// ── Assignments ───────────────────────────────────────────────
async function loadAssignmentsData(render = true) {
    assignments = [
        { id:'ASN001', itemId:'2', itemName:'HP EliteBook 840 (ABC-LT-002)', employeeId:'2', employeeName:'Sarah Johnson', department:'Marketing', assignedDate:'2024-01-15', expectedReturn:'2024-12-31', status:'active', condition:'good' },
        { id:'ASN002', itemId:'5', itemName:'HP LaserJet Pro (ABC-PRN-001)', employeeId:'2', employeeName:'Sarah Johnson', department:'Marketing', assignedDate:'2024-02-01', expectedReturn:'2024-07-01', status:'active', condition:'excellent' },
    ];

    if (render) {
        populateAssignmentDropdowns();
        updateAssignmentStats();
        updateAssignmentsTable();
    }
}

function populateAssignmentDropdowns() {
    const availableItems = items.filter(i => i.status === 'available');
    const selectors = ['assetSelect','quickAssetSelect','maintenanceAsset','requestAsset'];

    selectors.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const defaultOpt = el.options[0]?.text || 'Choose asset…';
        el.innerHTML = `<option value="">${defaultOpt}</option>` +
            availableItems.map(i => `<option value="${i.id}">${i.assetTag} — ${i.brand} ${i.model}</option>`).join('');
    });

    ['employeeSelect','quickEmployeeSelect'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = `<option value="">Choose employee…</option>` +
            employees.filter(e => e.status === 'active').map(e =>
                `<option value="${e.id}">${e.employeeCode} — ${e.firstName} ${e.lastName} (${e.department})</option>`
            ).join('');
    });

    // Default today's date for assignment
    const today = new Date().toISOString().split('T')[0];
    const dateEl = document.getElementById('assignmentDate');
    if (dateEl) dateEl.value = today;
}

function updateAssignmentStats() {
    const safeSet = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    const today   = new Date();

    const overdue = assignments.filter(a => {
        if (!a.expectedReturn || a.status !== 'active') return false;
        return new Date(a.expectedReturn) < today;
    }).length;

    const pending = assignments.filter(a => {
        if (!a.expectedReturn || a.status !== 'active') return false;
        const days = Math.ceil((new Date(a.expectedReturn) - today) / 86400000);
        return days >= 0 && days <= 7;
    }).length;

    safeSet('totalAssignments',  assignments.length);
    safeSet('activeAssignments', assignments.filter(a => a.status === 'active').length);
    safeSet('pendingReturns',    pending);
    safeSet('overdueAssignments',overdue);
}

function updateAssignmentsTable() {
    const tableBody = document.getElementById('assignmentsTableBody');
    if (!tableBody) return;

    let filtered = [...assignments];

    if (assignmentFilters.status)
        filtered = filtered.filter(a => a.status === assignmentFilters.status);
    if (assignmentFilters.department)
        filtered = filtered.filter(a => a.department === assignmentFilters.department);
    if (assignmentFilters.search) {
        const s = assignmentFilters.search;
        filtered = filtered.filter(a =>
            a.itemName.toLowerCase().includes(s) ||
            a.employeeName.toLowerCase().includes(s) ||
            a.id.toLowerCase().includes(s)
        );
    }

    const today = new Date();

    if (filtered.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="8" class="no-data"><i class="fas fa-exchange-alt"></i><p>No assignments found</p></td></tr>`;
        return;
    }

    tableBody.innerHTML = filtered.map(a => {
        const isOverdue = a.expectedReturn && a.status === 'active' && new Date(a.expectedReturn) < today;
        const displayStatus = isOverdue ? 'overdue' : a.status;
        return `
        <tr ${isOverdue ? 'style="background:#fff5f5"' : ''}>
            <td><strong>${a.id}</strong></td>
            <td>${a.itemName}</td>
            <td>${a.employeeName}</td>
            <td>${a.department}</td>
            <td>${a.assignedDate}</td>
            <td>${a.expectedReturn || '—'}</td>
            <td><span class="status-badge status-${displayStatus}">${capitalize(displayStatus)}</span></td>
            <td>
                <div class="action-btns">
                    ${a.status === 'active' ? `
                        <button class="action-btn view-btn"   onclick="returnAsset('${a.id}')"   title="Return"><i class="fas fa-undo"></i></button>
                        <button class="action-btn edit-btn"   onclick="extendAssignment('${a.id}')" title="Extend"><i class="fas fa-calendar-plus"></i></button>
                    ` : ''}
                    <button class="action-btn delete-btn" onclick="deleteAssignment('${a.id}')" title="Delete"><i class="fas fa-trash"></i></button>
                </div>
            </td>
        </tr>`;
    }).join('');
}

function showNewAssignmentModal() {
    document.getElementById('assignmentForm')?.reset();
    populateAssignmentDropdowns();
    showModal('assignmentModal');
}

function createAssignment() {
    const assetId    = document.getElementById('assetSelect').value;
    const empId      = document.getElementById('employeeSelect').value;
    const date       = document.getElementById('assignmentDate').value;
    const returnDate = document.getElementById('expectedReturnDate').value;
    const notes      = document.getElementById('assignmentNotes')?.value || '';

    if (!assetId || !empId || !date) {
        showToast('Please select asset, employee and date', 'warning');
        return;
    }

    const asset = items.find(i => i.id === assetId);
    const emp   = employees.find(e => e.id === empId);

    if (!asset || !emp) { showToast('Invalid selection', 'error'); return; }

    // Update item status
    asset.status     = 'assigned';
    asset.assignedTo = `${emp.firstName} ${emp.lastName}`;

    const newAssignment = {
        id:             `ASN${Date.now()}`,
        itemId:         assetId,
        itemName:       `${asset.brand} ${asset.model} (${asset.assetTag})`,
        employeeId:     empId,
        employeeName:   `${emp.firstName} ${emp.lastName}`,
        department:     emp.department,
        assignedDate:   date,
        expectedReturn: returnDate || null,
        status:         'active',
        notes,
    };

    assignments.push(newAssignment);
    updateAssignmentsTable();
    updateAssignmentStats();
    updateInventoryTable();
    closeModal('assignmentModal');
    showToast(`${asset.assetTag} assigned to ${emp.firstName} ${emp.lastName}`, 'success');
    updateNotificationBadge();
}

function returnAsset(assignmentId) {
    currentAssignmentId = assignmentId;
    const today = new Date().toISOString().split('T')[0];
    const el    = document.getElementById('returnDate');
    if (el) el.value = today;
    showModal('returnModal');
}

function processReturn() {
    const returnDate = document.getElementById('returnDate').value;
    if (!returnDate) { showToast('Please enter a return date', 'warning'); return; }

    const assignment = assignments.find(a => a.id === currentAssignmentId);
    if (!assignment) return;

    assignment.status     = 'returned';
    assignment.returnDate = returnDate;

    // Free up the item
    const item = items.find(i => i.id === assignment.itemId);
    if (item) { item.status = 'available'; item.assignedTo = null; }

    updateAssignmentsTable();
    updateAssignmentStats();
    updateInventoryTable();
    closeModal('returnModal');
    showToast('Asset returned successfully', 'success');
    updateNotificationBadge();
}

function extendAssignment(assignmentId) {
    currentAssignmentId = assignmentId;
    const a = assignments.find(x => x.id === assignmentId);
    if (!a) return;

    const curEl = document.getElementById('currentReturnDate');
    if (curEl) curEl.value = a.expectedReturn || 'Not set';
    showModal('extendModal');
}

function processExtendAssignment() {
    const newDate = document.getElementById('newReturnDate').value;
    if (!newDate) { showToast('Please enter a new return date', 'warning'); return; }

    const a = assignments.find(x => x.id === currentAssignmentId);
    if (a) a.expectedReturn = newDate;

    updateAssignmentsTable();
    updateAssignmentStats();
    closeModal('extendModal');
    showToast('Assignment extended successfully', 'success');
}

function deleteAssignment(id) {
    const a = assignments.find(x => x.id === id);
    if (a && a.status === 'active') {
        const item = items.find(i => i.id === a.itemId);
        if (item) { item.status = 'available'; item.assignedTo = null; }
    }
    assignments = assignments.filter(x => x.id !== id);
    updateAssignmentsTable();
    updateAssignmentStats();
    updateInventoryTable();
    showToast('Assignment removed', 'success');
}

function showAssignmentTab(tab) {
    assignmentFilters.status = tab === 'all' ? '' : tab;
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.textContent.toLowerCase().includes(tab) ||
            (tab === 'all' && btn.textContent === 'All Assignments'));
    });
    updateAssignmentsTable();
}

function showAssignmentFilterModal() { showModal('assignmentFilterModal'); }

function applyAssignmentFilters() {
    assignmentFilters.status     = document.getElementById('filterAssignmentStatus').value;
    assignmentFilters.department = document.getElementById('filterAssignmentDept').value;
    closeModal('assignmentFilterModal');
    updateAssignmentsTable();
}

function clearAssignmentFilters() {
    ['filterAssignmentStatus','filterAssignmentDept']
        .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    assignmentFilters = {};
    updateAssignmentsTable();
}

function exportAssignments() {
    const csv = convertToCSV(assignments.map(a => ({
        'ID': a.id, 'Asset': a.itemName, 'Employee': a.employeeName,
        'Department': a.department, 'Assigned Date': a.assignedDate,
        'Expected Return': a.expectedReturn || '', 'Status': a.status
    })));
    downloadFile('assignments_export.csv', csv);
    showToast('Assignments exported successfully', 'success');
}

// Quick assignment form on assignments page
document.getElementById('quickAssignmentForm')?.addEventListener('submit', function (e) {
    e.preventDefault();
    const assetId    = document.getElementById('quickAssetSelect').value;
    const empId      = document.getElementById('quickEmployeeSelect').value;
    const returnDate = document.getElementById('quickReturnDate').value;

    if (!assetId || !empId) { showToast('Please select asset and employee', 'warning'); return; }

    const asset = items.find(i => i.id === assetId);
    const emp   = employees.find(e => e.id === empId);
    if (!asset || !emp) return;

    asset.status     = 'assigned';
    asset.assignedTo = `${emp.firstName} ${emp.lastName}`;

    assignments.push({
        id:             `ASN${Date.now()}`,
        itemId:         assetId,
        itemName:       `${asset.brand} ${asset.model} (${asset.assetTag})`,
        employeeId:     empId,
        employeeName:   `${emp.firstName} ${emp.lastName}`,
        department:     emp.department,
        assignedDate:   new Date().toISOString().split('T')[0],
        expectedReturn: returnDate || null,
        status:         'active',
    });

    updateAssignmentsTable();
    updateAssignmentStats();
    this.reset();
    populateAssignmentDropdowns();
    showToast(`${asset.assetTag} quickly assigned to ${emp.firstName}!`, 'success');
    updateNotificationBadge();
});

// ── Maintenance ───────────────────────────────────────────────
function loadMaintenanceData() {
    const records = [
        { id:'MNT001', asset:'ABC-SRV-001 (Dell PowerEdge R740)', type:'corrective',  scheduledDate:'2024-11-01', completionDate:null,         status:'in-progress', priority:'high',   vendor:'Tech Solutions Inc.', cost:500  },
        { id:'MNT002', asset:'ABC-LT-002 (HP EliteBook 840)',     type:'preventive',  scheduledDate:'2024-12-15', completionDate:null,         status:'scheduled',   priority:'medium', vendor:'Internal Team',       cost:0    },
        { id:'MNT003', asset:'ABC-PRN-001 (HP LaserJet Pro)',     type:'calibration', scheduledDate:'2024-10-01', completionDate:'2024-10-03', status:'completed',   priority:'low',    vendor:'IT Care Services',    cost:150  },
    ];

    const safeSet = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    safeSet('scheduledMaintenance',  records.filter(r => r.status === 'scheduled').length);
    safeSet('inProgressMaintenance', records.filter(r => r.status === 'in-progress').length);
    safeSet('completedMaintenance',  records.filter(r => r.status === 'completed').length);
    safeSet('overdueMaintenance',    records.filter(r => {
        if (r.status === 'completed') return false;
        return r.scheduledDate && new Date(r.scheduledDate) < new Date();
    }).length);

    const tableBody = document.getElementById('maintenanceTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = records.map(r => `
        <tr>
            <td><strong>${r.id}</strong></td>
            <td>${r.asset}</td>
            <td>${capitalize(r.type)}</td>
            <td>${r.scheduledDate}</td>
            <td>${r.completionDate || '—'}</td>
            <td><span class="status-badge status-${r.status === 'in-progress' ? 'maintenance' : r.status}">${capitalize(r.status.replace('-', ' '))}</span></td>
            <td><span style="padding:3px 8px;border-radius:12px;font-size:12px;font-weight:600;background:${r.priority==='critical'?'#fee2e2':r.priority==='high'?'#fed7aa':r.priority==='medium'?'#fef3c7':'#d1fae5'};color:${r.priority==='critical'?'#991b1b':r.priority==='high'?'#92400e':r.priority==='medium'?'#78350f':'#065f46'}">${capitalize(r.priority)}</span></td>
            <td>${r.vendor}</td>
            <td>${r.cost ? '$'+r.cost : '—'}</td>
            <td>
                <div class="action-btns">
                    ${r.status !== 'completed' ? `<button class="action-btn view-btn" onclick="completeMaintenanceRecord('${r.id}')" title="Mark Complete"><i class="fas fa-check"></i></button>` : ''}
                    <button class="action-btn delete-btn" title="Delete"><i class="fas fa-trash"></i></button>
                </div>
            </td>
        </tr>
    `).join('');

    // Populate asset dropdown in modals
    ['maintenanceAsset','requestAsset'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = `<option value="">Choose asset…</option>` +
            items.map(i => `<option value="${i.id}">${i.assetTag} — ${i.brand} ${i.model}</option>`).join('');
    });
}

function showMaintenanceTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.textContent.toLowerCase().includes(tab) || (tab === 'scheduled' && btn.textContent === 'Scheduled'));
    });
    loadMaintenanceData(); // re-filter in real implementation
}

function completeMaintenanceRecord(id) {
    const el = document.getElementById('completeMaintenanceId');
    if (el) el.value = id;
    const today = new Date().toISOString().split('T')[0];
    const dateEl = document.getElementById('completionDate');
    if (dateEl) dateEl.value = today;
    showModal('completeMaintenanceModal');
}

function completeMaintenance() {
    closeModal('completeMaintenanceModal');
    showToast('Maintenance marked as completed', 'success');
    loadMaintenanceData();
}

function scheduleMaintenance() {
    const asset = document.getElementById('maintenanceAsset').value;
    const type  = document.getElementById('maintenanceType').value;
    const date  = document.getElementById('scheduledDate').value;
    const desc  = document.getElementById('maintenanceDescription').value;

    if (!asset || !type || !date || !desc) {
        showToast('Please fill all required fields', 'warning'); return;
    }
    closeModal('scheduleMaintenanceModal');
    showToast('Maintenance scheduled successfully', 'success');
    loadMaintenanceData();
}

function submitMaintenanceRequest() {
    const requestedBy = document.getElementById('requestedBy').value;
    const asset       = document.getElementById('requestAsset').value;
    const issue       = document.getElementById('issueDescription').value;

    if (!requestedBy || !asset || !issue) {
        showToast('Please fill all required fields', 'warning'); return;
    }
    closeModal('maintenanceRequestModal');
    showToast('Maintenance request submitted!', 'success');
}

function showScheduleMaintenanceModal() { showModal('scheduleMaintenanceModal'); }
function showMaintenanceRequestModal()  { showModal('maintenanceRequestModal'); }
function showVendorModal()              { showModal('vendorModal'); }

function applyMaintenanceFilters() {
    closeModal('maintenanceFilterModal');
    loadMaintenanceData();
    showToast('Filters applied', 'info');
}
function clearMaintenanceFilters() {
    ['filterMaintenanceStatus','filterMaintenanceType','filterMaintenancePriority',
     'filterMaintenanceVendor','filterMaintenanceFrom','filterMaintenanceTo']
        .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
}
function showMaintenanceFilterModal() { showModal('maintenanceFilterModal'); }
function exportMaintenance() { showToast('Maintenance records exported', 'success'); }
function showMaintenanceReport()     { window.location.href = 'reports.html'; }

// ── Reports ───────────────────────────────────────────────────
function loadReportsData() {
    updateReportStats();
    initializeReportCharts();
}

function updateReportStats() {
    const total    = items.reduce((s, i) => s + (i.purchaseCost || 0), 0);
    const maintain = 12500; // would come from maintenance records in real app
    const utilized = items.length ? Math.round((items.filter(i => i.status === 'assigned').length / items.length) * 100) : 0;

    const safeSet = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    safeSet('totalAssetValue',  `$${total.toLocaleString()}`);
    safeSet('maintenanceCost',  `$${maintain.toLocaleString()}`);
    safeSet('assetUtilization', `${utilized}%`);
}

function showReportTab(tab) {
    document.querySelectorAll('.report-tab').forEach(el => el.classList.remove('active'));
    document.getElementById(`${tab}Tab`)?.classList.add('active');
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.textContent.toLowerCase() === tab);
    });
}

function initializeReportCharts() {
    const cats = {};
    items.forEach(i => { cats[i.category] = (cats[i.category] || 0) + 1; });

    const makeChart = (id, type, labels, data, colors) => {
        const ctx = document.getElementById(id)?.getContext('2d');
        if (!ctx) return;
        new Chart(ctx, {
            type,
            data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 1 }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
    };

    const palette = ['#2563eb','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899','#14b8a6'];

    makeChart('inventoryCategoryChart', 'doughnut', Object.keys(cats).map(capitalize), Object.values(cats), palette);
    makeChart('assetStatusChart', 'bar',
        ['Available','Assigned','Maintenance','Retired'],
        [items.filter(i=>i.status==='available').length, items.filter(i=>i.status==='assigned').length,
         items.filter(i=>i.status==='maintenance').length, items.filter(i=>i.status==='retired').length],
        ['#10b981','#f59e0b','#ef4444','#6b7280']
    );
}

function generateInventoryReport()  { showToast('Generating inventory report…', 'info'); }
function generateAssignmentReport() { showToast('Generating assignment report…', 'info'); }
function generateMaintenanceReport(){ showToast('Generating maintenance report…', 'info'); }
function generateCustomReport()     { showModal('customReportModal'); }
function exportAllReports()         { showToast('All reports exported', 'success'); }
function showDateRangeModal()       {
    const el = document.getElementById('dateRangeSelector');
    if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
}
function hideDateRange()  { document.getElementById('dateRangeSelector').style.display = 'none'; }
function applyDateRange() { showToast('Date range applied', 'success'); hideDateRange(); }
function loadAuditTrail() { showToast('Audit trail loaded', 'info'); }

// ── Utility ───────────────────────────────────────────────────
function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function debounce(fn, ms) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
}

function convertToCSV(data) {
    if (!data.length) return '';
    const headers = Object.keys(data[0]);
    const rows    = data.map(row => headers.map(h => JSON.stringify(row[h] ?? '')).join(','));
    return [headers.join(','), ...rows].join('\n');
}

function downloadFile(filename, content, mime = 'text/csv') {
    const blob = new Blob([content], { type: mime });
    const url  = URL.createObjectURL(blob);
    const a    = Object.assign(document.createElement('a'), { href: url, download: filename });
    a.click();
    URL.revokeObjectURL(url);
}

// ── Global Exports ────────────────────────────────────────────
Object.assign(window, {
    // Auth / UI
    toggleSidebar, toggleTheme, togglePassword, logout,
    showModal, closeModal, showNotifications,

    // Inventory
    showAddItemModal, editItem, deleteItem, confirmDelete, saveItem,
    viewItem, assignItem, filterByCategory,
    showFilterModal, applyFilters, clearFilters, exportInventory,
    changePage,

    // Employees
    showAddEmployeeModal, editEmployee, viewEmployee, editEmployeeFromView,
    saveEmployee, deleteEmployee, confirmDeleteEmployee,
    filterByDepartment,
    showEmployeeFilterModal, applyEmployeeFilters, clearEmployeeFilters,
    exportEmployees,

    // Assignments
    showNewAssignmentModal, createAssignment,
    returnAsset, processReturn,
    extendAssignment, processExtendAssignment,
    deleteAssignment, showAssignmentTab,
    showAssignmentFilterModal, applyAssignmentFilters, clearAssignmentFilters,
    exportAssignments,

    // Maintenance
    showScheduleMaintenanceModal, showMaintenanceRequestModal, showVendorModal,
    scheduleMaintenance, submitMaintenanceRequest,
    completeMaintenanceRecord, completeMaintenance,
    showMaintenanceTab,
    showMaintenanceFilterModal, applyMaintenanceFilters, clearMaintenanceFilters,
    exportMaintenance, showMaintenanceReport,

    // Reports
    showReportTab, generateInventoryReport, generateAssignmentReport,
    generateMaintenanceReport, generateCustomReport,
    exportAllReports, showDateRangeModal, hideDateRange, applyDateRange, loadAuditTrail,
});
