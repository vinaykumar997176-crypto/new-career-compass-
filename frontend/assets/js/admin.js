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
    const loginError = document.getElementById('login-error');
    const loginSubmitBtn = document.getElementById('login-submit-btn');

    // Dashboard controls & stats
    const statTotal = document.getElementById('stat-total');
    const statPending = document.getElementById('stat-pending');
    const statContacted = document.getElementById('stat-contacted');
    const statEnrolled = document.getElementById('stat-enrolled');
    const searchInput = document.getElementById('search-input');
    const statusFilter = document.getElementById('status-filter');
    const refreshBtn = document.getElementById('refresh-btn');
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

    function updateStats(stats = {}) {
        statTotal.textContent = String(stats.total ?? 0);
        statPending.textContent = String(stats.pending ?? 0);
        statContacted.textContent = String(stats.contacted ?? 0);
        statEnrolled.textContent = String(stats.enrolled ?? 0);
    }

    function renderEnquiries(items) {
        tbody.innerHTML = '';
        exportCsvBtn.disabled = items.length === 0;

        if (items.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 6;
            td.className = 'px-6 py-12 text-center text-slate-500';
            td.textContent = 'No enquiries match your current filter.';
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
            const nameDiv = document.createElement('div');
            nameDiv.className = 'font-semibold text-navy-900';
            nameDiv.textContent = item.fullName;
            const emailDiv = document.createElement('div');
            emailDiv.className = 'text-xs text-slate-600';
            emailDiv.textContent = item.email;
            const phoneDiv = document.createElement('div');
            phoneDiv.className = 'text-xs text-slate-600';
            phoneDiv.textContent = item.phone;
            applicantTd.append(nameDiv, emailDiv, phoneDiv);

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
            select.className = `px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-navy-800 ${STATUS_BADGE[item.status] || STATUS_BADGE.pending}`;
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

        const query = params.toString() ? `?${params.toString()}` : '';
        const data = await apiFetch(`/api/enquiries${query}`);
        currentEnquiries = data.enquiries || [];
        updateStats(data.stats);
        renderEnquiries(currentEnquiries);
    }

    async function openDetailModal(id) {
        try {
            const data = await apiFetch(`/api/enquiries/${encodeURIComponent(id)}`);
            const item = data.enquiry;
            activeDetailId = item._id;

            document.getElementById('detail-ref').textContent = item.referenceId || '';
            document.getElementById('detail-name').textContent = item.fullName || '';
            document.getElementById('detail-email').textContent = item.email || '';
            document.getElementById('detail-phone').textContent = item.phone || '';
            document.getElementById('detail-stage').textContent = STAGE_LABELS[item.currentStage] || item.currentStage;
            document.getElementById('detail-intent').textContent = INTENT_LABELS[item.enquiryType] || item.enquiryType;
            document.getElementById('detail-date').textContent = item.submittedAt ? new Date(item.submittedAt).toLocaleString() : '-';
            document.getElementById('detail-goals').textContent = item.goals || 'No additional notes provided.';
            detailStatusSelect.value = item.status || 'pending';
            detailAdminNotes.value = item.adminNotes || '';

            detailModal.classList.remove('hidden');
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
    }

    function closeDeleteModal() {
        deleteModal.classList.add('hidden');
        pendingDeleteId = null;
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
        loginSubmitBtn.disabled = true;
        loginSubmitBtn.textContent = 'Signing in...';

        try {
            const data = await apiFetch('/api/auth/login', {
                method: 'POST',
                body: JSON.stringify({
                    email: loginEmail.value.trim(),
                    password: loginPassword.value
                })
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

    // CSV Export
    const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    exportCsvBtn.addEventListener('click', () => {
        if (currentEnquiries.length === 0) return;
        const header = ['Ref ID', 'Full Name', 'Email', 'Phone', 'Stage', 'Intent', 'Status', 'Goals', 'Admin Notes', 'Submitted At'];
        const rows = currentEnquiries.map((e) =>
            [e.referenceId, e.fullName, e.email, e.phone, e.currentStage, e.enquiryType, e.status, e.goals, e.adminNotes, e.submittedAt]
                .map(csvCell)
                .join(',')
        );
        const blob = new Blob([[header.map(csvCell).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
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
        try {
            const me = await apiFetch('/api/auth/me');
            showDashboardView(me.admin);
            await loadEnquiries();
        } catch {
            setToken('');
            showLoginView();
        }
    })();
});
