document.addEventListener('DOMContentLoaded', () => {
    const apiBase = window.CCA_CONFIG?.API_BASE_URL || '';
    const TOKEN_KEY = 'cca_admin_token';

    const loginView = document.getElementById('login-view');
    const dashboardView = document.getElementById('dashboard-view');
    const logoutBtn = document.getElementById('logout-btn');
    const adminUserLabel = document.getElementById('admin-user-label');
    const toastBanner = document.getElementById('toast-banner');

    // Login elements
    const loginForm = document.getElementById('login-form');
    const loginEmail = document.getElementById('login-email');
    const loginPassword = document.getElementById('login-password');
    const togglePasswordBtn = document.getElementById('toggle-password-btn');
    const loginError = document.getElementById('login-error');
    const loginSubmitBtn = document.getElementById('login-submit-btn');

    // Dashboard controls & stats
    const statTotal = document.getElementById('stat-total');
    const statPending = document.getElementById('stat-pending');
    const statContacted = document.getElementById('stat-contacted');
    const statEnrolled = document.getElementById('stat-enrolled');
    const kpiCards = document.querySelectorAll('.kpi-card');
    const searchInput = document.getElementById('search-input');
    const statusFilter = document.getElementById('status-filter');
    const resultsCount = document.getElementById('results-count');
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = document.getElementById('refresh-icon');
    const exportCsvBtn = document.getElementById('export-csv-btn');
    const tbody = document.getElementById('enquiries-tbody');

    // Detail modal
    const detailModal = document.getElementById('detail-modal');
    const closeDetailModalBtn = document.getElementById('close-detail-modal');
    const cancelDetailBtn = document.getElementById('cancel-detail-btn');
    const detailUpdateForm = document.getElementById('detail-update-form');
    const saveDetailBtn = document.getElementById('save-detail-btn');
    const detailStatusSelect = document.getElementById('detail-status-select');
    const detailAdminNotes = document.getElementById('detail-admin-notes');
    const detailNotesCount = document.getElementById('detail-notes-count');

    // Delete modal
    const deleteModal = document.getElementById('delete-modal');
    const deleteModalDesc = document.getElementById('delete-modal-desc');
    const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
    const confirmDeleteBtn = document.getElementById('confirm-delete-btn');

    let currentEnquiries = [];
    let activeDetailId = null;
    let pendingDeleteId = null;
    let searchDebounceTimer = null;
    let toastTimer = null;

    const STAGE_LABELS = {
        'final-year': 'Final-Year Student',
        'fresh-grad': 'Fresh Graduate',
        'early-career': 'Early Career (0–2 yrs)',
        'career-switch': 'Career Transition'
    };

    const INTENT_LABELS = {
        guidance: 'Free Guidance Call',
        apply: 'Cohort Application',
        brochure: 'Brochure Request'
    };

    const STATUS_BADGE = {
        pending: 'bg-amber-100 text-amber-800 border-amber-200',
        contacted: 'bg-blue-100 text-blue-800 border-blue-200',
        enrolled: 'bg-emerald-100 text-emerald-800 border-emerald-200'
    };

    const KPI_RING_CLASS = {
        all: 'ring-navy-900',
        pending: 'ring-amber-500',
        contacted: 'ring-blue-500',
        enrolled: 'ring-emerald-500'
    };

    function getToken() {
        return localStorage.getItem(TOKEN_KEY) || '';
    }

    function setToken(token) {
        if (token) {
            localStorage.setItem(TOKEN_KEY, token);
        } else {
            localStorage.removeItem(TOKEN_KEY);
        }
    }

    function showToast(message, type = 'success') {
        clearTimeout(toastTimer);
        toastBanner.textContent = message;
        toastBanner.className =
            type === 'error'
                ? 'fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-medium shadow-xl border bg-rose-50 text-rose-800 border-rose-200'
                : 'fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-medium shadow-xl border bg-emerald-50 text-emerald-800 border-emerald-200';
        toastBanner.classList.remove('hidden');
        toastTimer = setTimeout(() => toastBanner.classList.add('hidden'), 3500);
    }

    async function apiFetch(path, options = {}) {
        const headers = { ...(options.headers || {}) };
        const token = getToken();
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
        if (options.body && !headers['Content-Type']) {
            headers['Content-Type'] = 'application/json';
        }

        const res = await fetch(`${apiBase}${path}`, { ...options, headers });
        const data = await res.json().catch(() => ({}));

        if (res.status === 401 && path !== '/api/auth/login') {
            setToken('');
            showLoginView();
            throw new Error(data.error || 'Session expired. Please sign in again.');
        }

        if (!res.ok || !data.ok) {
            throw new Error(data.error || 'Request failed.');
        }

        return data;
    }

    function showLoginView() {
        closeDetailModal();
        closeDeleteModal();
        dashboardView.classList.add('hidden');
        logoutBtn.classList.add('hidden');
        adminUserLabel.classList.add('hidden');
        loginView.classList.remove('hidden');
    }

    function showDashboardView(admin) {
        loginView.classList.add('hidden');
        dashboardView.classList.remove('hidden');
        logoutBtn.classList.remove('hidden');
        if (admin?.email) {
            adminUserLabel.textContent = `${admin.name || 'Admin'} (${admin.email})`;
            adminUserLabel.classList.remove('hidden');
        }
    }

    function syncActiveKpiCard(status) {
        kpiCards.forEach((card) => {
            const cardStatus = card.getAttribute('data-kpi-filter');
            const ringClass = KPI_RING_CLASS[cardStatus] || 'ring-navy-900';
            const active = cardStatus === status;
            card.classList.toggle('ring-2', active);
            card.classList.toggle(ringClass, active);
        });
    }

    function updateStats(stats = {}) {
        statTotal.textContent = String(stats.total ?? 0);
        statPending.textContent = String(stats.pending ?? 0);
        statContacted.textContent = String(stats.contacted ?? 0);
        statEnrolled.textContent = String(stats.enrolled ?? 0);
    }

    function renderLoadingRow() {
        tbody.innerHTML = '';
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 6;
        td.className = 'px-6 py-12 text-center text-slate-500';
        td.textContent = 'Loading enquiries...';
        tr.appendChild(td);
        tbody.appendChild(tr);
    }

    function selectBadgeClass(status) {
        return `px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-navy-800 ${STATUS_BADGE[status] || STATUS_BADGE.pending}`;
    }

    function renderEnquiries(items) {
        tbody.innerHTML = '';
        exportCsvBtn.disabled = items.length === 0;
        if (resultsCount) {
            resultsCount.textContent = `Showing ${items.length} ${items.length === 1 ? 'enquiry' : 'enquiries'}`;
        }

        if (items.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 6;
            td.className = 'px-6 py-12 text-center text-slate-500';

            const message = document.createElement('p');
            message.textContent = 'No enquiries match your current filter.';
            td.appendChild(message);

            if (searchInput.value.trim() || statusFilter.value !== 'all') {
                const clearBtn = document.createElement('button');
                clearBtn.type = 'button';
                clearBtn.className = 'mt-3 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-navy-900 hover:bg-slate-200 transition-colors';
                clearBtn.textContent = 'Clear filters';
                clearBtn.addEventListener('click', () => {
                    searchInput.value = '';
                    statusFilter.value = 'all';
                    syncActiveKpiCard('all');
                    loadEnquiries().catch((err) => showToast(err.message, 'error'));
                });
                td.appendChild(clearBtn);
            }

            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        items.forEach((item) => {
            const tr = document.createElement('tr');
            tr.className = 'hover:bg-slate-50/80 transition-colors';

            // Ref ID
            const refTd = document.createElement('td');
            refTd.className = 'px-4 py-3.5 font-mono text-xs font-bold text-navy-900 whitespace-nowrap align-top';
            refTd.textContent = item.referenceId || '-';

            // Applicant contact
            const applicantTd = document.createElement('td');
            applicantTd.className = 'px-4 py-3.5 align-top';
            const nameRow = document.createElement('div');
            nameRow.className = 'flex items-center gap-2 flex-wrap';
            const nameSpan = document.createElement('span');
            nameSpan.className = 'font-semibold text-navy-900';
            nameSpan.textContent = item.fullName;
            nameRow.appendChild(nameSpan);

            if (item.adminNotes && item.adminNotes.trim()) {
                const notesBadge = document.createElement('span');
                notesBadge.className = 'px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200';
                notesBadge.textContent = 'Notes';
                nameRow.appendChild(notesBadge);
            }

            const emailDiv = document.createElement('div');
            emailDiv.className = 'text-xs text-slate-600 break-all';
            emailDiv.textContent = item.email;
            const phoneDiv = document.createElement('div');
            phoneDiv.className = 'text-xs text-slate-600';
            phoneDiv.textContent = item.phone;
            applicantTd.append(nameRow, emailDiv, phoneDiv);

            // Stage & Intent
            const metaTd = document.createElement('td');
            metaTd.className = 'px-4 py-3.5 align-top whitespace-nowrap';
            const intentDiv = document.createElement('div');
            intentDiv.className = 'font-medium text-navy-900';
            intentDiv.textContent = INTENT_LABELS[item.enquiryType] || item.enquiryType;
            const stageDiv = document.createElement('div');
            stageDiv.className = 'text-xs text-slate-500';
            stageDiv.textContent = STAGE_LABELS[item.currentStage] || item.currentStage;
            metaTd.append(intentDiv, stageDiv);

            // Inline status selector + badge
            const statusTd = document.createElement('td');
            statusTd.className = 'px-4 py-3.5 align-top whitespace-nowrap';
            const select = document.createElement('select');
            select.setAttribute('aria-label', `Status for ${item.fullName}`);
            select.className = selectBadgeClass(item.status);
            ['pending', 'contacted', 'enrolled'].forEach((s) => {
                const opt = document.createElement('option');
                opt.value = s;
                opt.textContent = s.charAt(0).toUpperCase() + s.slice(1);
                opt.selected = item.status === s;
                select.appendChild(opt);
            });
            select.addEventListener('change', async () => {
                const previousStatus = item.status;
                const nextStatus = select.value;
                select.disabled = true;
                select.className = selectBadgeClass(nextStatus);
                let updated = false;
                try {
                    await apiFetch(`/api/enquiries/${encodeURIComponent(item._id)}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: nextStatus })
                    });
                    updated = true;
                    item.status = nextStatus;
                    showToast(`Updated ${item.referenceId} to ${nextStatus}.`);
                    await loadEnquiries();
                } catch (err) {
                    if (!updated) {
                        select.value = previousStatus;
                        select.className = selectBadgeClass(previousStatus);
                    }
                    showToast(err.message, 'error');
                } finally {
                    select.disabled = false;
                }
            });
            statusTd.appendChild(select);

            // Submitted date
            const dateTd = document.createElement('td');
            dateTd.className = 'px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap align-top';
            dateTd.textContent = item.submittedAt ? new Date(item.submittedAt).toLocaleString() : '-';

            // Actions
            const actionsTd = document.createElement('td');
            actionsTd.className = 'px-4 py-3.5 text-right whitespace-nowrap align-top space-x-2';

            const viewBtn = document.createElement('button');
            viewBtn.type = 'button';
            viewBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-navy-900 hover:bg-slate-200 transition-colors';
            viewBtn.textContent = 'View';
            viewBtn.addEventListener('click', () => openDetailModal(item._id));

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors';
            delBtn.textContent = 'Delete';
            delBtn.addEventListener('click', () => openDeleteModal(item));

            actionsTd.append(viewBtn, delBtn);
            tr.append(refTd, applicantTd, metaTd, statusTd, dateTd, actionsTd);
            tbody.appendChild(tr);
        });
    }

    async function loadEnquiries() {
        const params = new URLSearchParams();
        const search = searchInput.value.trim();
        const status = statusFilter.value;
        if (search) params.set('search', search);
        if (status && status !== 'all') params.set('status', status);

        syncActiveKpiCard(status || 'all');
        refreshBtn.disabled = true;
        if (refreshIcon) refreshIcon.classList.add('animate-spin');
        if (currentEnquiries.length === 0) {
            renderLoadingRow();
        }

        try {
            const query = params.toString() ? `?${params.toString()}` : '';
            const data = await apiFetch(`/api/enquiries${query}`);
            currentEnquiries = data.enquiries || [];
            updateStats(data.stats);
            renderEnquiries(currentEnquiries);
        } finally {
            refreshBtn.disabled = false;
            if (refreshIcon) refreshIcon.classList.remove('animate-spin');
        }
    }

    function updateNotesCount() {
        if (!detailNotesCount) return;
        detailNotesCount.textContent = `${detailAdminNotes.value.length} / 1000`;
    }

    async function openDetailModal(id) {
        try {
            const data = await apiFetch(`/api/enquiries/${encodeURIComponent(id)}`);
            const item = data.enquiry;
            activeDetailId = item._id;

            document.getElementById('detail-ref').textContent = item.referenceId || '';
            document.getElementById('detail-name').textContent = item.fullName || '';

            const emailLink = document.getElementById('detail-email');
            emailLink.textContent = item.email || '';
            emailLink.href = item.email ? `mailto:${item.email}` : '#';

            const phoneLink = document.getElementById('detail-phone');
            phoneLink.textContent = item.phone || '';
            phoneLink.href = item.phone ? `tel:${item.phone.replace(/\s+/g, '')}` : '#';

            document.getElementById('detail-stage').textContent = STAGE_LABELS[item.currentStage] || item.currentStage;
            document.getElementById('detail-intent').textContent = INTENT_LABELS[item.enquiryType] || item.enquiryType;
            document.getElementById('detail-date').textContent = item.submittedAt ? new Date(item.submittedAt).toLocaleString() : '-';
            document.getElementById('detail-goals').textContent = item.goals || 'No additional notes provided.';
            detailStatusSelect.value = item.status || 'pending';
            detailAdminNotes.value = item.adminNotes || '';
            updateNotesCount();

            detailModal.classList.remove('hidden');
            detailStatusSelect.focus();
        } catch (err) {
            showToast(err.message, 'error');
        }
    }

    function closeDetailModal() {
        detailModal.classList.add('hidden');
        activeDetailId = null;
    }

    function openDeleteModal(item) {
        pendingDeleteId = item._id;
        deleteModalDesc.textContent = `Are you sure you want to permanently remove enquiry ${item.referenceId} from ${item.fullName} (${item.email})?`;
        deleteModal.classList.remove('hidden');
        cancelDeleteBtn.focus();
    }

    function closeDeleteModal() {
        deleteModal.classList.add('hidden');
        pendingDeleteId = null;
    }

    if (togglePasswordBtn && loginPassword) {
        togglePasswordBtn.addEventListener('click', () => {
            const isHidden = loginPassword.type === 'password';
            loginPassword.type = isHidden ? 'text' : 'password';
            togglePasswordBtn.textContent = isHidden ? 'Hide' : 'Show';
            togglePasswordBtn.setAttribute('aria-pressed', String(isHidden));
            togglePasswordBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
        });
    }

    [loginEmail, loginPassword].forEach((input) => {
        input.addEventListener('input', () => {
            loginError.classList.add('hidden');
        });
    });

    // Login handler
    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        loginError.classList.add('hidden');

        const email = loginEmail.value.trim();
        const password = loginPassword.value;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
            loginError.textContent = 'Please enter a valid admin email and password.';
            loginError.classList.remove('hidden');
            return;
        }

        loginSubmitBtn.disabled = true;
        loginSubmitBtn.textContent = 'Signing in...';

        try {
            const data = await apiFetch('/api/auth/login', {
                method: 'POST',
                body: JSON.stringify({ email, password })
            });

            setToken(data.token);
            loginPassword.value = '';
            showDashboardView(data.admin);
            await loadEnquiries();
            showToast('Welcome back!');
        } catch (err) {
            loginError.textContent = err.message || 'Sign in failed.';
            loginError.classList.remove('hidden');
        } finally {
            loginSubmitBtn.disabled = false;
            loginSubmitBtn.textContent = 'Sign In to Dashboard';
        }
    });

    // Logout handler
    logoutBtn.addEventListener('click', async () => {
        try {
            await apiFetch('/api/auth/logout', { method: 'POST' });
        } catch {
            // Clear local session regardless
        }
        setToken('');
        currentEnquiries = [];
        showLoginView();
        showToast('Signed out.');
    });

    // Clickable KPI stat filters
    kpiCards.forEach((card) => {
        card.addEventListener('click', () => {
            const targetStatus = card.getAttribute('data-kpi-filter') || 'all';
            statusFilter.value = targetStatus;
            loadEnquiries().catch((err) => showToast(err.message, 'error'));
        });
    });

    // Search & filter listeners
    searchInput.addEventListener('input', () => {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
            loadEnquiries().catch((err) => showToast(err.message, 'error'));
        }, 250);
    });

    statusFilter.addEventListener('change', () => {
        loadEnquiries().catch((err) => showToast(err.message, 'error'));
    });

    refreshBtn.addEventListener('click', () => {
        loadEnquiries()
            .then(() => showToast('Enquiries refreshed.'))
            .catch((err) => showToast(err.message, 'error'));
    });

    detailAdminNotes.addEventListener('input', updateNotesCount);

    // Detail update form
    detailUpdateForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!activeDetailId) return;

        saveDetailBtn.disabled = true;
        saveDetailBtn.textContent = 'Saving...';

        try {
            await apiFetch(`/api/enquiries/${encodeURIComponent(activeDetailId)}`, {
                method: 'PATCH',
                body: JSON.stringify({
                    status: detailStatusSelect.value,
                    adminNotes: detailAdminNotes.value.trim()
                })
            });
            closeDetailModal();
            await loadEnquiries();
            showToast('Enquiry details updated.');
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            saveDetailBtn.disabled = false;
            saveDetailBtn.textContent = 'Save Changes';
        }
    });

    closeDetailModalBtn.addEventListener('click', closeDetailModal);
    cancelDetailBtn.addEventListener('click', closeDetailModal);
    detailModal.addEventListener('click', (event) => {
        if (event.target === detailModal) closeDetailModal();
    });

    // Delete modal handlers
    cancelDeleteBtn.addEventListener('click', closeDeleteModal);
    deleteModal.addEventListener('click', (event) => {
        if (event.target === deleteModal) closeDeleteModal();
    });
    confirmDeleteBtn.addEventListener('click', async () => {
        if (!pendingDeleteId) return;
        confirmDeleteBtn.disabled = true;
        confirmDeleteBtn.textContent = 'Deleting...';

        try {
            await apiFetch(`/api/enquiries/${encodeURIComponent(pendingDeleteId)}`, {
                method: 'DELETE'
            });
            closeDeleteModal();
            await loadEnquiries();
            showToast('Enquiry deleted.');
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            confirmDeleteBtn.disabled = false;
            confirmDeleteBtn.textContent = 'Delete Permanently';
        }
    });

    // Escape closes modals
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            if (!detailModal.classList.contains('hidden')) closeDetailModal();
            if (!deleteModal.classList.contains('hidden')) closeDeleteModal();
        }
    });

    // CSV Export with UTF-8 BOM and formula-injection guard on free-text cells
    const csvCell = (val, sanitizeFormula = false) => {
        let str = String(val ?? '');
        if (sanitizeFormula && /^[=@\t\r]/.test(str)) {
            str = `'${str}`;
        }
        return `"${str.replace(/"/g, '""')}"`;
    };

    exportCsvBtn.addEventListener('click', () => {
        if (currentEnquiries.length === 0) return;
        const header = ['Ref ID', 'Full Name', 'Email', 'Phone', 'Stage', 'Intent', 'Status', 'Goals', 'Admin Notes', 'Submitted At'];
        const rows = currentEnquiries.map((e) =>
            [
                csvCell(e.referenceId),
                csvCell(e.fullName, true),
                csvCell(e.email, true),
                csvCell(e.phone),
                csvCell(e.currentStage),
                csvCell(e.enquiryType),
                csvCell(e.status),
                csvCell(e.goals, true),
                csvCell(e.adminNotes, true),
                csvCell(e.submittedAt)
            ].join(',')
        );
        const csvContent = `\uFEFF${[header.map((h) => csvCell(h)).join(','), ...rows].join('\n')}`;
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `career-compass-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    });

    // Bootstrap session check
    (async function init() {
        const token = getToken();
        if (!token) {
            showLoginView();
            return;
        }
        let me;
        try {
            me = await apiFetch('/api/auth/me');
        } catch {
            setToken('');
            showLoginView();
            return;
        }

        showDashboardView(me.admin);
        try {
            await loadEnquiries();
        } catch (err) {
            showToast(err.message || 'Unable to load enquiries.', 'error');
        }
    })();
});
