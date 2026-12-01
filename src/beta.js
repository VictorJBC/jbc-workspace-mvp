import { supabase } from './supabaseClient.js';
import './beta.css';
const root = document.getElementById('app');
const CODES = ['No status', 'COVERED?', 'DISPATCHED?', 'ETA?', 'ARRIVED@PU?', 'LOCATION?', 'ARRIVED@DEL?', 'DELIVERED', 'LOADED?', 'COMPLETE', 'ACCOUNTING', 'On Hold', 'DELIVERED - POD PENDING', 'ACCOUNTING - DONE', 'DEL?', 'Not tracking', 'DELAYED', 'POD PENDING', 'DOCUMENTS REVIEW'];
const ACCOUNTING_TASKS = ["Missing Lumper receipt", "Missing POD", "Exception Flagged – Review Before Release", "Released.", "Review and Release", "Carrier Invoice Missing – 48-Hour Hold in Effect", "Load on Hold - Pending Resolution", "Create Customer Invoice", "Customer Rate Confirmation Needed", "Customer Rate Mismatch  - Review Required", "POD Incomplete or Illegible – Please Resubmit", "Rate Mismatch - Review Required", "Incorrect POD Load # – Please Resubmit", "Rate Reduction Required – Approval Needed", "Revised Rate Confirmation Required – Please Resend", "Accessorial Requested – Detention – SCE to Confirm", "Accessorial Requested - Late Fee – Review Required", "Accessorial Requested  – Layover – SCE to Confirm", "Accessorial Requested -  Lumper Fee – Approval Required", "Accessorial Requested – TONU – SCE Approval Needed", "Do Not Release Note Detected – Please Review Issue", "Note Detected – Will there be a reduction?", "Incorrect status - Review and Change"];
const OWNERS = ["Reade", "CK", "Alfredo", "Sweetz", "Kevin Mamian", "Rafael Gomez", "Zeus Arambula", "David Yanez", "Daniela Arcila", "Estebana", "Apolonio", "Paola", "Jorge Escobar", "Mariana Fregozo", "Valeria", "Edgar", "Itzel", "Camilo", "Arturo", "Cody", "Michael Eaton", "Chad Ananthasane", "Antoine Thompson", "Daniel Valbuena", "Daniela Gomez (Support)", "Rafael Gutierrez", "Raul Tibaduiza", "Eduardo Gomez", "Ronald Tibaduiza"];
const COLUMN_DEFAULTS = [40, 155, 280, 240, 115, 145, 135, 65];
const COLUMN_MIN = [38, 105, 140, 120, 85, 115, 100, 55];
function getColumnWidths() { try {
    const a = JSON.parse(localStorage.getItem("jbc-task-column-widths"));
    return Array.isArray(a) && a.length === 8 ? a.map((v, i) => Math.max(COLUMN_MIN[i], Number(v) || COLUMN_DEFAULTS[i])) : COLUMN_DEFAULTS.slice();
}
catch {
    return COLUMN_DEFAULTS.slice();
} }
let columnWidths = getColumnWidths();
function applyColumnWidths() { document.querySelectorAll(".task-columns,.taskrow").forEach(el => el.style.gridTemplateColumns = columnWidths.map(x => x + "px").join(" ")); }
function bindColumnResizers() { document.querySelectorAll(".task-columns .col-resize").forEach(handle => { handle.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); const i = Number(handle.dataset.col), startX = e.clientX, startWidth = columnWidths[i]; handle.setPointerCapture(e.pointerId); const move = ev => { columnWidths[i] = Math.max(COLUMN_MIN[i], startWidth + ev.clientX - startX); applyColumnWidths(); }; const end = () => { localStorage.setItem("jbc-task-column-widths", JSON.stringify(columnWidths)); handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", end); handle.removeEventListener("pointercancel", end); }; handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", end); handle.addEventListener("pointercancel", end); }; }); }
const POD_CODES = ['POD PENDING', 'DELIVERED - POD PENDING'];
const queueForCode = code => {
    if (code === 'DOCUMENTS REVIEW') return 'Documents Review';
    if (POD_CODES.includes(code)) return 'Support POD Pending';
    return 'Active Tasks';
};
const STATUSES = ['Open', 'In Progress', 'Blocked', 'Completed'];
const COLORS = { 'No status': '#ffffff', 'COVERED?': '#dff5e8', 'DISPATCHED?': '#e1ebff', 'ETA?': '#fff0d5', 'ARRIVED@PU?': '#d9f4f5', 'LOCATION?': '#e2f4fc', 'ARRIVED@DEL?': '#e9e4ff', 'DELIVERED': '#d9f3d7', 'LOADED?': '#e6efff', 'COMPLETE': '#d1f0de', 'ACCOUNTING': '#f1e6fa', 'On Hold': '#ffe9c7', 'DELIVERED - POD PENDING': '#eedafa', 'ACCOUNTING - DONE': '#d7eae5', 'DEL?': '#ffe6d8', 'Not tracking': '#fff7d9', 'DELAYED': '#ffe1de', 'POD PENDING': '#f2e4ff', 'DOCUMENTS REVIEW': '#cddff5' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = s => s ? new Date(s).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : 'No due date';
const isOverdue = t => t.status !== 'Completed' && !!t.due_at && new Date(t.due_at).getTime() <= Date.now();
function refreshDueHighlights() { document.querySelectorAll('[data-due]').forEach(el => { const t = state.tasks.find(x => x.id === el.dataset.due); if (!t)
    return; el.classList.toggle('overdue', isOverdue(t)); }); }
setInterval(refreshDueHighlights, 15000);
const localDate = s => { if (!s)
    return ''; const d = new Date(s); const pad = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const displayTeam = t => t?.department === 'operations' ? `Elite Ops ${t.team_number}` : t?.name || 'Unassigned';
// Read-only labels must not depend on the user's editable-group dropdown.
const KNOWN_GROUP_NAMES = {
    '4f9a6121-eab4-471c-b6b1-49df62759d0f': 'Elite Operations 1',
    '7f2e005d-d531-4b63-ad01-24bdfb2e3c24': 'Elite Operations 2',
    '0f23088e-7f6c-4b49-8319-5cdb2a7718d7': 'Elite Operations 3',
    '7edae5e9-842f-4f39-b060-e6f63c367a81': 'Elite Operations 4',
    '3a15cdb1-ae76-4f90-bf50-4789bb5913e9': 'Elite Support 1',
    '4571e33f-083e-4333-b64f-991f66e3ce42': 'Elite Support 2',
    '71a24028-eb79-4068-b93d-ea37515783fd': 'Elite Support 3',
    '083ccfd6-71ed-4d14-b3d3-ca8ed0ca2f5c': 'Elite Support 4'
};
function visibilityGroupLabel(id) {
    if (!id)
        return 'Unassigned';
    const group = state.groupNames[String(id).toLowerCase()] || state.teams.find(g => String(g.id).toLowerCase() === String(id).toLowerCase());
    return group ? displayTeam(group) : KNOWN_GROUP_NAMES[String(id).toLowerCase()] || `Group ${id}`;
}
const safeTracking = v => { try {
    const u = new URL(v);
    return ['https:', 'http:'].includes(u.protocol);
}
catch {
    return false;
} };
const option = (value, label, chosen) => `<option value="${esc(value)}" ${String(value) === String(chosen) ? 'selected' : ''}>${esc(label)}</option>`;
const get = async (query) => { const { data, error } = await query; if (error)
    throw error; return data; };
const state = { sidebarCollapsed: localStorage.getItem('jbc-sidebar-collapsed') === 'true', user: null, role: null, teams: [], groupNames: {}, tasks: [], view: 'workbench', filter: 'all', group: 'all', search: '', liveQueueSearch: '', owner: 'all', panel: null, dirty: false, loading: false, error: '', unread: {}, chatChannel: null, chatPoll: null };
function allowedGroup(t) { return state.role === 'admin' || state.teams.some(g => String(g.id).toLowerCase() === String(t).toLowerCase()); }
function canEditTask(t) { if (!t)
    return false; if (state.role === 'admin')
    return true; if (t.archived_at)
    return false; return t.task_elite_id ? allowedGroup(t.task_elite_id) : ['operations', 'accounting'].includes(state.role); }
function availableGroups() { return state.teams; }
function viewFromHash() { const p = location.hash.slice(1); return ['dashboard', 'workbench', 'live-queue', 'completed', 'users', 'archived'].includes(p) ? p : 'workbench'; }
function showError(e) { state.error = e?.message || String(e); const node = document.getElementById('globalError'); if (node)
    node.textContent = state.error;
else
    alert(state.error); }
async function bootstrap() { root.innerHTML = '<div class="login">Loading session…</div>'; try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
        state.user = null;
        login();
        return;
    }
    if (session.user.app_metadata?.must_change_password === true) {
        passwordScreen(true);
        return;
    }
    await loadIdentity(session.user);
    state.view = viewFromHash();
    await loadTasks();
    shell();
    startChatNotifications();
}
catch (e) {
    root.innerHTML = `<div class="login"><h2>Unable to load Workbench</h2><p class="error">${esc(e.message)}</p><button class="btn" id="retry">Retry</button><button class="btn" id="logout">Log out</button></div>`;
    document.getElementById('retry').onclick = bootstrap;
    document.getElementById('logout').onclick = async () => { await supabase.auth.signOut(); login(); };
} }
function login() { root.innerHTML = '<form class="login" id="login"><h2>JBC Workbench Beta</h2><p class="muted">Sign in with your assigned account.</p><label class="formlabel">Email</label><input type="email" name="email" required autocomplete="username"><label class="formlabel">Password</label><input type="password" name="password" required autocomplete="current-password"><button class="btn primary">Sign in</button><p class="error" id="loginError"></p></form>'; document.getElementById('login').onsubmit = async (e) => { e.preventDefault(); const f = e.currentTarget; f.querySelector('button').disabled = true; try {
    const d = Object.fromEntries(new FormData(f));
    await get(supabase.auth.signInWithPassword({ email: d.email, password: d.password }));
    await bootstrap();
}
catch (ex) {
    document.getElementById('loginError').textContent = ex.message;
    f.querySelector('button').disabled = false;
} }; }
async function loadIdentity(user) {
    const roles = await get(supabase.from('user_roles').select('role').eq('user_id', user.id));
    const role = roles?.[0]?.role;
    if (!role)
        throw Error('Your account has no assigned role.');
    const teams = await get(supabase.rpc('my_visibility_groups'));
    state.user = user;
    state.role = role;
    state.teams = teams || [];
    state.groupNames = {};
    // Fetch the catalog when permitted; existing RLS may restrict it to assigned groups.
    const { data: groupCatalog } = await supabase.from('elite_teams').select('id,name,department,team_number');
    for (const group of groupCatalog || [])
        state.groupNames[String(group.id).toLowerCase()] = group;
    if ((role === 'support' && state.view === 'live-queue') || (role !== 'admin' && state.view === 'users' || state.view === 'archived'))
        state.view = 'workbench';
}
async function loadTasks() { state.tasks = await get(supabase.from('tasks').select('id,title,description,shipment_number,status,task_code,task_queue,task_elite_id,tracking_url,owner,due_at,completed_at,created_at,archived_at').order('due_at', { ascending: true, nullsFirst: false }).limit(1000)) || []; void refreshUnreadCounts(); }
function shell() { root.innerHTML = `<div class="layout ${state.sidebarCollapsed ? 'sidebar-collapsed' : ''}"><aside class="side"><div class="brand"><img class="brand-logo" src="/assets/jbc-sidebar-logo.png" alt="Elite and JBC Logistics Inc logos"><div class="brand-caption"><span>SUPPORT<br>CONTROL</span><span>Quality<br>Delivered</span></div></div><nav><button class="nav" data-view="dashboard">⌂ &nbsp;Dashboard</button><button class="nav" data-view="workbench">▤ &nbsp;Workbench</button>${state.role !== 'support' ? '<button class="nav" data-view="live-queue">☷ &nbsp;Live Queue</button>' : ''}<button class="nav" data-view="completed">✓ &nbsp;Completed Tasks</button>${state.role === 'admin' ? '<button class="nav" data-view="archived">▣ &nbsp;Archived</button><button class="nav" data-view="users">♙ &nbsp;User Management</button>' : ''}</nav></aside><main class="main"><header class="top"><div class="toolbar"><button class="btn sidebar-toggle" id="toggleSidebar" title="Show or hide sidebar" aria-label="Toggle sidebar" aria-expanded="${!state.sidebarCollapsed}">☰</button><b>JBC Workbench Beta</b></div><div class="toolbar"><span class="muted">${esc(state.user.email)} · ${esc(state.role.toUpperCase())}</span><button class="btn" id="changePassword">Change password</button><button class="btn" id="logout">Log out</button></div></header><div class="content" id="content"></div></main></div><div id="panelHost"></div>`; document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => navigate(b.dataset.view)); document.getElementById('toggleSidebar').onclick = () => { state.sidebarCollapsed = !state.sidebarCollapsed; localStorage.setItem('jbc-sidebar-collapsed', String(state.sidebarCollapsed)); document.querySelector('.layout').classList.toggle('sidebar-collapsed', state.sidebarCollapsed); document.getElementById('toggleSidebar').setAttribute('aria-expanded', String(!state.sidebarCollapsed)); }; document.getElementById('logout').onclick = async () => { await supabase.auth.signOut(); state.panel = null; state.user = null; stopChatNotifications(); login(); }; document.getElementById('changePassword').onclick = () => passwordScreen(false); draw(); restorePanel(); }
function navigate(view) { if ((view === 'live-queue' && state.role === 'support') || (['users', 'archived'].includes(view) && state.role !== 'admin'))
    return; state.view = view; if (view === 'archived') {
    state.filter = 'all';
    state.group = 'all';
    state.search = '';
} history.pushState(null, '', '#' + view); draw(); /* Panel and unsaved form remain mounted. */ }
window.addEventListener('popstate', () => { if (!state.user)
    return; state.view = viewFromHash(); if ((state.role === 'support' && state.view === 'live-queue') || (state.role !== 'admin' && ['users', 'archived'].includes(state.view)))
    state.view = 'workbench'; draw(); });
function ownerCandidates() { let tasks = state.tasks.filter(t => !t.archived_at && t.status !== 'Completed'); if (state.group !== 'all')
    tasks = tasks.filter(t => state.group === 'unassigned' ? !t.task_elite_id : t.task_elite_id === state.group); return [...new Set(tasks.map(t => t.owner).filter(Boolean))].sort((a, b) => a.localeCompare(b)); }
function filtered() { let tasks = state.tasks.filter(t => state.view === 'archived' ? !!t.archived_at : !t.archived_at && (state.view === 'completed' ? t.status === 'Completed' : t.status !== 'Completed')); if (state.view !== 'live-queue' && state.group !== 'all')
    tasks = tasks.filter(t => state.group === 'unassigned' ? !t.task_elite_id : t.task_elite_id === state.group); if (state.view === 'workbench' && state.owner !== 'all')
    tasks = tasks.filter(t => t.owner === state.owner); const q = (state.view === 'live-queue' ? state.liveQueueSearch : state.search).trim().toLowerCase(); if (q)
    tasks = tasks.filter(t => [t.title, t.description, t.shipment_number, t.owner].some(x => String(x || '').toLowerCase().includes(q))); if (state.view !== 'live-queue') {
    if (state.filter === 'overdue')
        tasks = tasks.filter(isOverdue);
    if (state.filter === 'not-tracking')
        tasks = tasks.filter(t => String(t.task_code || '').toLowerCase() === 'not tracking');
    if (state.filter === 'delayed')
        tasks = tasks.filter(t => t.task_code === 'DELAYED');
    if (state.filter === 'unassigned')
        tasks = tasks.filter(t => !t.task_elite_id);
} return tasks.sort((a, b) => (a.due_at ? new Date(a.due_at).getTime() : Infinity) - (b.due_at ? new Date(b.due_at).getTime() : Infinity)); }
function draw() { const node = document.getElementById('content'); if (!node)
    return; document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === state.view)); if (state.view === 'dashboard') {
    drawDashboard(node);
    return;
} if (state.view === 'users') {
    drawUsers(node);
    return;
} const readOnly = state.view === 'live-queue' || state.view === 'archived'; if (state.view === 'workbench' && state.owner !== 'all' && !ownerCandidates().includes(state.owner))
    state.owner = 'all'; const list = filtered(); const counts = [['all', 'All tasks'], ['overdue', 'Overdue'], ['not-tracking', 'Not Tracking'], ['delayed', 'Delayed'], ['unassigned', 'Unassigned']]; node.innerHTML = `<h1>${readOnly ? 'Live Queue' : state.view === 'archived' ? 'Archived Tasks' : state.view === 'completed' ? 'Completed Tasks' : 'Workbench'}</h1><p class="muted">${readOnly ? 'Read-only · All visibility groups · earliest due first' : state.view === 'archived' ? 'Admin only · Restore archived tasks' : state.view === 'completed' ? 'Completed tasks' : 'Tasks · Supabase · shared across sessions'}</p>${readOnly ? '' : `<div class="chips">${counts.map(([key, label]) => `<button class="chip ${state.filter === key ? 'active' : ''}" data-chip="${key}">${label}</button>`).join('')}</div>`}<div class="card"><div class="cardhead"><b>${readOnly ? 'Live Queue' : state.view === 'archived' ? 'Archived Tasks' : state.view === 'completed' ? 'Completed Tasks' : 'Tasks'} (${list.length})</b><div class="toolbar"><input class="field" id="search" placeholder="Search task or shipment" value="${esc(state.view === 'live-queue' ? state.liveQueueSearch : state.search)}">${!readOnly ? `<select id="group">${option('all', 'All permitted groups', state.group)}${availableGroups().map(t => option(t.id, displayTeam(t), state.group)).join('')}${state.role !== 'support' ? option('unassigned', 'Unassigned', state.group) : ''}</select>` : ''}${!readOnly && state.view === 'workbench' ? `<select id="ownerFilter" aria-label="Filter by owner">${option('all', 'All owners', state.owner)}${ownerCandidates().map(v => option(v, v, state.owner)).join('')}</select><button class="btn primary" id="add">＋ Add task</button>` : ''}<button class="btn" id="refresh">↻ Refresh</button></div></div><div id="globalError" class="error">${esc(state.error)}</div><div id="rows">${rows(list, readOnly)}</div></div>`; refreshDueHighlights(); document.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { state.filter = b.dataset.chip; draw(); }); document.getElementById('search').oninput = e => { if (state.view === 'live-queue')
    state.liveQueueSearch = e.target.value;
else
    state.search = e.target.value; const start = e.target.selectionStart; draw(); const input = document.getElementById('search'); input.focus(); input.setSelectionRange(start, start); }; const group = document.getElementById('group'); if (group)
    group.onchange = e => { state.group = e.target.value; state.owner = 'all'; state.filter = 'all'; draw(); }; const ownerFilter = document.getElementById('ownerFilter'); if (ownerFilter)
    ownerFilter.onchange = e => { state.owner = e.target.value; draw(); }; const add = document.getElementById('add'); if (add)
    add.onclick = () => openTask(null); document.getElementById('refresh').onclick = async () => { try {
    await loadTasks();
    draw();
}
catch (e) {
    showError(e);
} }; applyColumnWidths(); bindColumnResizers(); document.querySelectorAll('[data-task]').forEach(row => row.onclick = e => { if (e.target.closest('button,select'))
    return; openTask(state.tasks.find(t => t.id === row.dataset.task), readOnly || !canEditTask(state.tasks.find(t => t.id === row.dataset.task))); }); document.querySelectorAll('.taskrow .inline-edit').forEach(el => { if (readOnly || !canEditTask(state.tasks.find(t => t.id === el.closest('[data-task]')?.dataset.task)))
    return; el.onclick = e => { e.stopPropagation(); startInlineEdit(el); }; }); document.querySelectorAll('[data-code]').forEach(sel => sel.onchange = async (e) => { const t = state.tasks.find(t => t.id === sel.dataset.code); if (!canEditTask(t)) {
    showError(Error('This task belongs to a different Visibility Group and is read-only.'));
    draw();
    return;
} const prev = t.task_code; t.task_code = sel.value; const row = sel.closest('.taskrow'); row.style.background = COLORS[sel.value]; sel.style.background = COLORS[sel.value]; sel.disabled = true; try {
    await get(supabase.from('tasks').update({ task_code: sel.value, task_queue: queueForCode(sel.value) }).eq('id', t.id).select('id').single());
}
catch (ex) {
    t.task_code = prev;
    sel.value = prev;
    row.style.background = COLORS[prev];
    sel.style.background = COLORS[prev];
    showError(ex);
}
finally {
    sel.disabled = false;
} }); document.querySelectorAll('[data-owner]').forEach(sel => sel.onchange = async (e) => { e.stopPropagation(); const t = state.tasks.find(t => t.id === sel.dataset.owner); if (!canEditTask(t)) {
    showError(Error('This task belongs to a different Visibility Group and is read-only.'));
    draw();
    return;
} const old = t.owner; t.owner = sel.value || null; sel.disabled = true; try {
    await get(supabase.from('tasks').update({ owner: t.owner }).eq('id', t.id).select('id').single());
    draw();
}
catch (ex) {
    t.owner = old;
    showError(ex);
    draw();
} }); document.querySelectorAll('[data-complete]').forEach(b => b.onclick = async (e) => { e.stopPropagation(); const t = state.tasks.find(t => t.id === b.dataset.complete); if (!canEditTask(t)) {
    showError(Error('This task belongs to a different Visibility Group and is read-only.'));
    return;
} try {
    await get(supabase.from('tasks').update({ status: t.status === 'Completed' ? 'Open' : 'Completed' }).eq('id', t.id).select('id').single());
    await loadTasks();
    draw();
}
catch (ex) {
    showError(ex);
} }); }
function drawDashboard(node) {
    const all = state.tasks.filter(t => !t.archived_at), active = all.filter(t => t.status !== 'Completed'), completed = all.filter(t => t.status === 'Completed'), overdue = active.filter(t => t.due_at && new Date(t.due_at) < new Date()), blocked = active.filter(t => t.status === 'Blocked'), unassigned = active.filter(t => !t.task_elite_id);
    const stat = (label, count, view, filter) => `<button class="dash-stat" data-dash-view="${view}" data-dash-filter="${filter}"><span>${esc(label)}</span><strong>${count}</strong><small>View tasks →</small></button>`;
    node.innerHTML = `<h1>Dashboard</h1><p class="muted">Support Control · Workbench overview</p><div class="dash-grid">${stat('Active Tasks', active.length, 'workbench', 'all')}${stat('Overdue', overdue.length, 'workbench', 'overdue')}${stat('Blocked', blocked.length, 'workbench', 'blocked')}${stat('Unassigned', unassigned.length, 'workbench', 'unassigned')}${stat('Completed Tasks', completed.length, 'completed', 'all')}</div><div class="card"><div class="cardhead"><b>Upcoming tasks</b><button class="btn" id="dashWorkbench">Open Workbench</button></div><div id="rows">${rows([...active].sort((a, b) => (a.due_at ? new Date(a.due_at).getTime() : Infinity) - (b.due_at ? new Date(b.due_at).getTime() : Infinity)).slice(0, 8), true)}</div></div>`;
    node.querySelectorAll('[data-dash-view]').forEach(b => b.onclick = () => { state.filter = b.dataset.dashFilter; navigate(b.dataset.dashView); });
    applyColumnWidths();
    bindColumnResizers();
    document.getElementById('dashWorkbench').onclick = () => { state.filter = 'all'; navigate('workbench'); };
    node.querySelectorAll('[data-task]').forEach(row => row.onclick = () => openTask(state.tasks.find(t => t.id === row.dataset.task), true));
}
function rows(list, readOnly) {
    let header = `<div class="task-columns"><span>${readOnly ? '' : 'Done'}</span><span>Status</span><span>Task</span><span>Note</span><span>Shipment ID</span><span>Due Date / Time</span><span>Owner</span><span>Tracking</span></div>`;
    header = header.replace(/<span>(.*?)<\/span>/g, (whole, label, offset) => { const i = ['Done', 'Status', 'Task', 'Note', 'Shipment ID', 'Due Date / Time', 'Owner', 'Tracking'].indexOf(label); return `<span class="column-heading">${label}<i class="col-resize" data-col="${i >= 0 ? i : 0}" title="Drag to resize column"></i></span>`; });
    if (!list.length)
        return header + '<div class="empty">No tasks found.</div>';
    const renderRow = t => { const unread = state.unread[t.id] || 0; const locked = readOnly || !canEditTask(t); return `<div class="taskrow" style="background:${COLORS[t.task_code] || '#fff'}" data-task="${esc(t.id)}">${locked ? '<span class="task-check-placeholder"></span>' : `<button class="btn" data-complete="${esc(t.id)}">${t.status === 'Completed' ? '✓' : '○'}</button>`}${locked ? `<b class="code readonly-code" style="background:${COLORS[t.task_code] || '#fff'}">${esc((t.task_code || 'No status').toUpperCase())}</b>` : `<select class="code" style="background:${COLORS[t.task_code] || '#fff'}" data-code="${esc(t.id)}">${CODES.map(c => option(c, c.toUpperCase(), t.task_code)).join('')}</select>`}<span class="tasktitle inline-edit" data-edit="title" title="${esc(t.title)}">${esc(t.title)}${unread ? `<span class="chat-row-badge" data-unread-task="${esc(t.id)}" title="${unread} unread chat messages">💬 <b>${unread > 99 ? '99+' : unread}</b></span>` : '<span class="chat-row-badge" data-unread-task="' + esc(t.id) + '" hidden></span>'}</span><span class="tasknote inline-edit" data-edit="description" title="${esc(t.description || '')}">${esc(t.description || '—')}</span><span class="taskmeta"><span class="shipment-pill" title="${esc(t.shipment_number || '')}">${esc(t.shipment_number ? '#' + t.shipment_number : '—')}</span></span><span class="taskmeta due-date inline-edit ${isOverdue(t) ? 'overdue' : ''}" data-edit="due_at" data-due="${esc(t.id)}">${esc(fmtDate(t.due_at))}</span><span class="owner-cell">${locked ? `<span title="${esc(t.owner || '')}">${esc(t.owner || '—')}</span>` : `<select class="owner-select" data-owner="${esc(t.id)}" title="${esc(t.owner || 'Unassigned')}" aria-label="Owner">${option('', 'Unassigned', t.owner || '')}${OWNERS.map(o => option(o, o, t.owner)).join('')}${t.owner && !OWNERS.includes(t.owner) ? option(t.owner, t.owner, t.owner) : ''}</select>`}</span><span class="tracking-cell">${safeTracking(t.tracking_url) ? `<a class="tracking-link" href="${esc(t.tracking_url)}" target="_blank" rel="noopener noreferrer" title="Open tracking link" aria-label="Open tracking link">🗺️</a>` : '—'}</span></div>`; };
    const sections = ['Active Tasks', 'Support POD Pending', 'Documents Review'];
    return header + sections.map(section => {
        const group = list.filter(task => queueForCode(task.task_code) === section);
        if (!group.length) return '';
        return `<div class="grouphead">${section} (${group.length})</div>`
            + group.map(renderRow).join('');
    }).join('');
}
function startInlineEdit(el) {
    const row = el.closest('[data-task]'), t = state.tasks.find(x => x.id === row?.dataset.task), field = el.dataset.edit;
    if (!t || t.archived_at || !canEditTask(t) || !['title', 'description', 'due_at'].includes(field) || el.querySelector('input,textarea,select'))
        return;
    const original = field === 'due_at' ? localDate(t.due_at) : (t[field] || '');
    // Notes are edited as a single-line input, just like task titles.
    const accountingTitle = field === 'title' && t.task_code === 'ACCOUNTING';
    const input = document.createElement(accountingTitle ? 'select' : 'input');
    if (accountingTitle) {
        input.innerHTML = accountingTitleOptions(original);
    }
    if (!accountingTitle) {
        if (field === 'due_at') {
            input.type = 'datetime-local';
            input.step = '300';
        }
        else {
            input.type = 'text';
            input.placeholder = field === 'description' ? 'Add a note...' : '';
        }
    }
    input.className = 'inline-input';
    input.value = original;
    el.textContent = '';
    el.append(input);
    input.focus();
    if (input.select && field !== 'due_at')
        input.select();
    let settled = false;
    const restore = () => { if (settled)
        return; settled = true; draw(); };
    const save = async () => {
        if (settled)
            return;
        settled = true;
        const raw = input.value.trim();
        if (field === 'title' && !raw) {
            showError(Error('Task title is required'));
            draw();
            return;
        }
        const value = field === 'due_at' ? (raw ? new Date(raw).toISOString() : null) : raw;
        if (value === (t[field] || null)) {
            draw();
            return;
        }
        input.disabled = true;
        try {
            await get(supabase.from('tasks').update({ [field]: value }).eq('id', t.id).select('id').single());
            t[field] = value;
            draw();
        }
        catch (e) {
            showError(e);
            draw();
        }
    };
    input.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape')
        restore();
    else if (e.key === 'Enter' && !(input.tagName === 'TEXTAREA' && e.shiftKey)) {
        e.preventDefault();
        save();
    } };
    if (accountingTitle) {
        input.onchange = save;
        input.onblur = restore;
    }
    else
        input.onblur = save;
    input.onclick = e => e.stopPropagation();
}
function accountingTitleOptions(current) { return (current && !ACCOUNTING_TASKS.includes(current) ? option(current, current, current) : option('', 'Select an accounting task...', current)) + ACCOUNTING_TASKS.map(t => option(t, t, current)).join(''); }
function taskTitleControl(v, readOnly) { return v.task_code === 'ACCOUNTING' ? `<select name="title" required ${readOnly ? 'disabled' : ''}>${accountingTitleOptions(v.title)}</select>` : `<textarea name="title" required ${readOnly ? 'disabled' : ''}>${esc(v.title)}</textarea>`; }
function syncAccountingTitle(form) { const code = form.elements.task_code.value; const title = form.elements.title; if ((code === 'ACCOUNTING') === (title.tagName === 'SELECT'))
    return; const replacement = document.createElement(code === 'ACCOUNTING' ? 'select' : 'textarea'); replacement.name = 'title'; replacement.required = true; replacement.disabled = title.disabled; if (code === 'ACCOUNTING')
    replacement.innerHTML = accountingTitleOptions(title.value);
else
    replacement.value = title.value; title.replaceWith(replacement); }
function restorePanel() { if (state.panel)
    renderPanel(); }
function openTask(task, readOnly = false) { if (state.panel?.dirty && !confirm('Discard unsaved changes in the current task?'))
    return; state.panel = { id: task?.id || null, readOnly, dirty: false, values: { title: task?.title || '', description: task?.description || '', shipment_number: task?.shipment_number || '', tracking_url: task?.tracking_url || '', owner: task?.owner || '', due_at: localDate(task?.due_at), task_code: task?.task_code || 'No status', task_queue: queueForCode(task?.task_code), task_elite_id: task?.task_elite_id || '', status: task?.status || 'Open' } }; renderPanel(); }
function renderPanel() {
    const p = state.panel;
    if (!p)
        return;
    const v = p.values;
    const host = document.getElementById('panelHost');
    host.innerHTML = `<aside class="panel"><div class="panelhead"><b>${p.readOnly ? 'Task Details (read only)' : p.id ? 'Edit Task' : 'Create Task'}</b><button class="btn" id="closePanel">✕</button></div><div class="panelbody"><form id="taskForm"><label class="formlabel">SHIPMENT NUMBER (OPTIONAL)</label><input name="shipment_number" value="${esc(v.shipment_number)}" placeholder="e.g. 40563" ${p.readOnly || p.id ? 'disabled readonly' : ''}><label class="formlabel">TRACKING LINK (OPTIONAL)</label><input name="tracking_url" type="url" placeholder="https://..." value="${esc(v.tracking_url)}" ${p.readOnly ? 'disabled' : ''}><label class="formlabel">OWNER</label><select name="owner" ${p.readOnly ? 'disabled' : ''}>${option('', 'Unassigned', v.owner)}${OWNERS.map(o => option(o, o, v.owner)).join('')}${v.owner && !OWNERS.includes(v.owner) ? option(v.owner, v.owner, v.owner) : ''}</select><label class="formlabel">TASK TEXT *</label>${taskTitleControl(v, p.readOnly)}<label class="formlabel">DESCRIPTION / COMMENTS</label><textarea name="description" ${p.readOnly ? 'disabled' : ''}>${esc(v.description)}</textarea><label class="formlabel">DUE DATE AND TIME</label><input name="due_at" type="datetime-local" value="${esc(v.due_at)}" step="300" ${p.readOnly ? 'disabled' : ''}><label class="formlabel">STATUS (ROW COLOR)</label><select name="task_code" ${p.readOnly ? 'disabled' : ''}>${CODES.map(c => option(c, c.toUpperCase(), v.task_code)).join('')}</select><label class="formlabel">VISIBILITY GROUP</label>${p.readOnly ? `<input type="text" value="${esc(visibilityGroupLabel(v.task_elite_id))}" disabled readonly aria-label="Visibility Group">` : `<select name="task_elite_id">${state.role !== 'support' ? option('', 'Unassigned', v.task_elite_id) : ''}${availableGroups().map(g => option(g.id, displayTeam(g), v.task_elite_id)).join('')}</select>`}<label class="formlabel">TASK EXECUTION STATUS</label><select name="status" ${p.readOnly ? 'disabled' : ''}>${STATUSES.map(s => option(s, s, v.status)).join('')}</select>${p.readOnly ? '<p class="readonly">Read-only task details.</p>' : '<div class="formactions"><button class="btn primary" type="submit">Save task</button></div>'}${p.id ? `<div class="task-extra-actions"><button type="button" class="btn" id="editHistory">Edit history</button><button type="button" class="btn chat-button" id="openChat">Chat <span class="chat-unread" id="chatUnread" hidden></span></button>${p.readOnly && state.view === 'archived' ? '<button type="button" class="btn" id="restoreTask">Restore task</button>' : !p.readOnly ? '<button type="button" class="btn" id="archiveTask">Archive task</button>' : ''}</div><div id="historyHost"></div><div id="chatHost"></div>` : ''}<p id="formError" class="error"></p></form></div></aside>`;
    document.getElementById('closePanel').onclick = () => { state.panel = null; host.innerHTML = ''; };
    const historyButton = document.getElementById('editHistory');
    if (historyButton) {
        historyButton.onclick = () => {
            const historyHost = document.getElementById('historyHost');
            if (!historyHost)
                return;
            if (historyHost.dataset.open === 'true') {
                historyHost.dataset.open = 'false';
                historyHost.innerHTML = '';
            }
            else {
                historyHost.dataset.open = 'true';
                showTaskHistory(p.id);
            }
        };
    }
    const chatButton = document.getElementById('openChat');
    if (chatButton) {
        chatButton.onclick = () => toggleTaskChat(p.id);
        updateUnreadBadges();
    }
    const archiveButton = document.getElementById('archiveTask');
    if (archiveButton)
        archiveButton.onclick = async () => { if (p.dirty && !confirm('Unsaved changes will be discarded. Continue?'))
            return; if (!confirm('Archive this task? It will disappear from all regular views.'))
            return; archiveButton.disabled = true; try {
            await get(supabase.from('tasks').update({ archived_at: new Date().toISOString() }).eq('id', p.id));
            state.panel = null;
            host.innerHTML = '';
            await loadTasks();
            draw();
        }
        catch (ex) {
            document.getElementById('formError').textContent = ex.message;
            archiveButton.disabled = false;
        } };
    const restoreButton = document.getElementById('restoreTask');
    if (restoreButton)
        restoreButton.onclick = async () => { if (!confirm('Restore this archived task?'))
            return; restoreButton.disabled = true; try {
            await get(supabase.from('tasks').update({ archived_at: null }).eq('id', p.id).select('id').single());
            state.panel = null;
            host.innerHTML = '';
            await loadTasks();
            draw();
        }
        catch (ex) {
            document.getElementById('formError').textContent = ex.message;
            restoreButton.disabled = false;
        } };
    const form = document.getElementById('taskForm');
    form.elements.task_code.addEventListener('change', () => syncAccountingTitle(form));
    form.oninput = () => { p.values = Object.fromEntries(new FormData(form)); p.dirty = true; };
    form.onchange = form.oninput;
    form.onsubmit = async (e) => { e.preventDefault(); if (p.readOnly)
        return; const values = Object.fromEntries(new FormData(form)); values.task_queue = queueForCode(values.task_code); values.title = values.title.trim(); if (!values.title) {
        document.getElementById('formError').textContent = 'Task title is required';
        return;
    } if (p.id)
        delete values.shipment_number;
    else
        values.shipment_number = values.shipment_number.trim() || null; values.owner = values.owner || null; values.tracking_url = values.tracking_url.trim() || null; if (values.tracking_url && !safeTracking(values.tracking_url)) {
        document.getElementById('formError').textContent = 'Tracking link must start with https:// or http://';
        return;
    } values.task_elite_id = values.task_elite_id || null; values.due_at = values.due_at ? new Date(values.due_at).toISOString() : null; const submit = form.querySelector('[type=submit]'); submit.disabled = true; try {
        if (p.id)
            await get(supabase.from('tasks').update(values).eq('id', p.id).select('id').single());
        else
            await get(supabase.from('tasks').insert(values).select('id').single());
        state.panel = null;
        host.innerHTML = '';
        await loadTasks();
        draw();
    }
    catch (ex) {
        document.getElementById('formError').textContent = ex.message;
        submit.disabled = false;
    } };
}
// Task chat: read receipts are per-user, not shared between colleagues.
async function refreshUnreadCounts() {
    if (!state.user)
        return;
    try {
        const rows = await get(supabase.rpc('task_chat_unread_counts'));
        state.unread = Object.fromEntries((rows || []).map(x => [x.task_id, Number(x.unread_count)]));
        updateUnreadBadges();
    }
    catch (e) {
        console.warn('Task chat notifications unavailable (apply migration 008):', e.message);
    }
}
function updateUnreadBadges() {
    document.querySelectorAll('[data-unread-task]').forEach(el => { const count = state.unread[el.dataset.unreadTask] || 0; el.hidden = !count; el.innerHTML = count ? `💬 <b>${count > 99 ? '99+' : count}</b>` : ''; el.title = `${count} unread chat messages`; });
    const b = document.getElementById('chatUnread');
    if (b && state.panel?.id) {
        const n = state.unread[state.panel.id] || 0;
        b.hidden = !n;
        b.textContent = n > 99 ? '99+' : String(n);
    }
}
function stopChatNotifications() { if (state.chatChannel) {
    supabase.removeChannel(state.chatChannel);
    state.chatChannel = null;
} if (state.chatPoll) {
    clearInterval(state.chatPoll);
    state.chatPoll = null;
} }
function startChatNotifications() {
    stopChatNotifications();
    state.chatChannel = supabase.channel('jbc-task-chat-notifications').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'task_messages' }, payload => {
        void refreshUnreadCounts();
        if (state.panel?.id === payload.new?.task_id && document.getElementById('chatHost')?.dataset.open === 'true')
            void showTaskChat(state.panel.id);
    }).subscribe();
    state.chatPoll = setInterval(() => { if (state.user)
        void refreshUnreadCounts(); }, 20000);
}
async function markTaskChatRead(taskId, lastId) {
    if (!lastId || !state.user)
        return;
    await get(supabase.rpc('mark_task_chat_read', { p_task_id: taskId, p_last_message_id: lastId }));
    await refreshUnreadCounts();
}
async function toggleTaskChat(taskId) {
    const host = document.getElementById('chatHost');
    if (!host)
        return;
    if (host.dataset.open === 'true') {
        host.dataset.open = 'false';
        host.innerHTML = '';
        return;
    }
    host.dataset.open = 'true';
    await showTaskChat(taskId);
}
async function showTaskChat(taskId) {
    const host = document.getElementById('chatHost');
    if (!host || host.dataset.open !== 'true' || state.panel?.id !== taskId)
        return;
    const previousDraft = host.querySelector('#chatDraft')?.value || '';
    host.innerHTML = '<div class="chat-box">Loading messages…</div>';
    try {
        const messages = await get(supabase.from('task_messages').select('id,body,sender_id,sender_email,created_at').eq('task_id', taskId).order('id', { ascending: false }).limit(200));
        if (!document.getElementById('chatHost') || state.panel?.id !== taskId || host.dataset.open !== 'true')
            return;
        messages.reverse();
        host.innerHTML = `<section class="chat-box"><div class="chat-heading"><b>Task Chat</b><button type="button" class="btn" id="closeChat">Close</button></div><div class="chat-messages" id="chatMessages">${messages.length ? messages.map(m => `<div class="chat-message ${m.sender_id === state.user.id ? 'mine' : ''}"><div class="chat-message-meta"><b>${esc(m.sender_email || 'Unknown user')}</b><time>${esc(new Date(m.created_at).toLocaleString())}</time></div><div class="chat-message-body">${esc(m.body)}</div></div>`).join('') : '<p class="muted">No messages yet. Start the conversation.</p>'}</div><div id="chatForm"><textarea id="chatDraft" maxlength="4000" rows="3" placeholder="Write a message…" required>${esc(previousDraft)}</textarea><button class="btn primary" type="button" id="sendChat">Send</button><p class="error" id="chatError"></p></div></section>`;
        host.querySelector('#closeChat').onclick = () => { host.dataset.open = 'false'; host.innerHTML = ''; };
        const scroll = host.querySelector('#chatMessages');
        scroll.scrollTop = scroll.scrollHeight;
        const last = messages.at(-1);
        if (last)
            void markTaskChatRead(taskId, last.id).catch(e => { const el = document.getElementById('chatError'); if (el)
                el.textContent = e.message; });
        // The task editor already owns a form: do not nest another form inside it.
        // Prevent chat input events from marking the task editor as dirty.
        const chatControls = host.querySelector('#chatForm');
        for (const eventName of ['input', 'change'])
            chatControls.addEventListener(eventName, e => e.stopPropagation());
        host.querySelector('#sendChat').onclick = async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const field = host.querySelector('#chatDraft');
            const body = field.value.trim();
            if (!body)
                return;
            const button = host.querySelector('#sendChat');
            button.disabled = true;
            try {
                await get(supabase.from('task_messages').insert({ task_id: taskId, body }).select('id').single());
                field.value = '';
                await showTaskChat(taskId);
            }
            catch (ex) {
                host.querySelector('#chatError').textContent = ex.message;
                button.disabled = false;
            }
        };
    }
    catch (e) {
        host.innerHTML = `<div class="chat-box"><p class="error">${esc(e.message)}</p><button type="button" class="btn" id="retryChat">Retry</button></div>`;
        host.querySelector('#retryChat').onclick = () => showTaskChat(taskId);
    }
}
const HISTORY_FIELDS = { title: 'Task text', description: 'Description / Comments', shipment_number: 'Shipment ID', status: 'Execution status', task_code: 'Status (row color)', task_queue: 'Task queue', task_elite_id: 'Visibility group', tracking_url: 'Tracking link', owner: 'Owner', due_at: 'Due date', archived_at: 'Archive status' };
function historyValue(field, value) { if (value == null || value === '')
    return 'Empty'; if (field === 'task_elite_id')
    return displayTeam(state.teams.find(t => t.id === value)) === 'Unassigned' ? (value === 'null' ? 'Unassigned' : String(value)) : displayTeam(state.teams.find(t => t.id === value)); if (field === 'due_at')
    return new Date(value).toLocaleString(); if (field === 'archived_at')
    return value ? 'Archived' : 'Active'; return String(value); }
function historyAction(h) { if (h.event_type === 'created')
    return 'Created task'; if (h.field_name === 'archived_at')
    return h.new_value ? 'Archived task' : 'Restored task'; return `Changed ${HISTORY_FIELDS[h.field_name] || h.field_name}: ${historyValue(h.field_name, h.old_value)} → ${historyValue(h.field_name, h.new_value)}`; }
async function showTaskHistory(taskId) { const host = document.getElementById('historyHost'); if (!host)
    return; host.innerHTML = '<div class="history-box">Loading edit history…</div>'; try {
    const logs = await get(supabase.from('task_audit_log').select('event_type,field_name,old_value,new_value,actor_email,created_at').eq('task_id', taskId).order('created_at', { ascending: false }).limit(300));
    if (!host.isConnected || host.dataset.open !== 'true')
        return;
    host.innerHTML = `<div class="history-box"><b>Edit history</b><div class="history-scroll"><table class="history-table"><thead><tr><th>Action</th><th>User</th><th>Time</th></tr></thead><tbody>${logs.length ? logs.map(h => `<tr><td>${esc(historyAction(h))}</td><td>${esc(h.actor_email || 'System / unknown')}</td><td>${esc(new Date(h.created_at).toLocaleString())}</td></tr>`).join('') : '<tr><td colspan="3">No events recorded yet.</td></tr>'}</tbody></table></div><small>Events recorded after this patch was installed. Up to 300 most recent changes.</small></div>`;
}
catch (ex) {
    if (host.isConnected && host.dataset.open === 'true')
        host.innerHTML = `<p class="error">${esc(ex.message)}</p>`;
} }
// User Management: privileged operations are handled by a server-side Edge Function.
const USER_FN = 'manage-users';
let userDirectory = [];
async function manageUsers(action, payload = {}) {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session)
        throw Error('Session expired. Please sign in again.');
    const { data, error } = await supabase.functions.invoke(USER_FN, { body: { action, ...payload } });
    if (error) {
        let detail = error.message || 'User management request failed';
        try {
            const body = await error.context?.json();
            detail = body?.error || detail;
        }
        catch { }
        throw Error(detail);
    }
    if (data?.error)
        throw Error(data.error);
    return data;
}
async function drawUsers(node) {
    if (state.role !== 'admin') {
        navigate('workbench');
        return;
    }
    node.innerHTML = '<h1>User Management</h1><p class="muted">Manage accounts, roles and visibility groups</p><div class="card"><div class="cardhead"><b>Loading accounts…</b></div></div>';
    try {
        const result = await manageUsers('list');
        if (state.view !== 'users')
            return;
        userDirectory = result.users || [];
        renderUsers(node);
    }
    catch (e) {
        node.innerHTML = `<h1>User Management</h1><div class="notice">${esc(e.message)}</div><button class="btn" id="retryUsers">Retry</button>`;
        node.querySelector('#retryUsers').onclick = () => drawUsers(node);
    }
}
function renderUsers(node) {
    const active = userDirectory.filter(u => !u.disabled).length;
    const assigned = userDirectory.filter(u => u.groups?.length).length;
    node.innerHTML = `<h1>User Management</h1><p class="muted">Admin only · Supabase Authentication</p><div class="user-stats"><div class="card user-stat"><b>${userDirectory.length}</b><span>Total accounts</span></div><div class="card user-stat"><b>${active}</b><span>Active</span></div><div class="card user-stat"><b>${assigned}</b><span>With visibility groups</span></div></div><div class="card"><div class="cardhead"><b>Accounts</b><div class="toolbar"><input id="userSearch" placeholder="Search email or role"><button class="btn primary" id="inviteUser">＋ Create user</button><button class="btn" id="reloadUsers">↻ Refresh</button></div></div><div class="user-table-wrap"><table class="user-table"><thead><tr><th>Email</th><th>Role</th><th>Visibility Groups</th><th>Account</th><th></th></tr></thead><tbody id="userRows"></tbody></table></div></div>`;
    const drawRows = () => { const q = node.querySelector('#userSearch').value.toLowerCase().trim(); node.querySelector('#userRows').innerHTML = userDirectory.filter(u => [u.email, u.role, ...(u.group_names || [])].join(' ').toLowerCase().includes(q)).map(u => `<tr><td>${esc(u.email)}</td><td>${esc(u.role || 'No role')}</td><td>${esc((u.group_names || []).map(n => n.replace('Elite Operations', 'Elite Ops')).join(', ') || '—')}</td><td>${u.disabled ? 'Disabled' : 'Active'}</td><td><button class="btn" data-edit-user="${esc(u.id)}">Edit</button></td></tr>`).join('') || '<tr><td colspan="5">No accounts found</td></tr>'; node.querySelectorAll('[data-edit-user]').forEach(b => b.onclick = () => userEditor(userDirectory.find(u => u.id === b.dataset.editUser))); };
    node.querySelector('#userSearch').oninput = drawRows;
    node.querySelector('#inviteUser').onclick = () => userEditor(null);
    node.querySelector('#reloadUsers').onclick = () => drawUsers(node);
    drawRows();
}
function userEditor(user) {
    const editing = !!user;
    const groupIds = new Set(user?.groups || []);
    const host = document.getElementById('panelHost');
    host.innerHTML = `<aside class="panel"><div class="panelhead"><b>${editing ? 'Edit account' : 'Create account'}</b><button class="btn" id="closeUserPanel">✕</button></div><div class="panelbody"><form id="userForm"><label class="formlabel">EMAIL</label><input name="email" type="email" required ${editing ? 'readonly' : ''} value="${esc(user?.email || '')}" placeholder="person@jbclogisticsinc.com"><label class="formlabel">ROLE</label><select name="role">${['support', 'operations', 'accounting', 'admin'].map(r => option(r, r.toUpperCase(), user?.role || 'support')).join('')}</select><label class="formlabel">VISIBILITY GROUPS</label><div class="user-groups">${[...state.teams].sort((a, b) => a.department.localeCompare(b.department) || a.team_number - b.team_number).map(g => `<label><input type="checkbox" name="group" value="${esc(g.id)}" ${groupIds.has(g.id) ? 'checked' : ''}> ${esc(displayTeam(g))}</label>`).join('')}</div>${editing ? `<label class="user-disable"><input type="checkbox" name="disabled" ${user.disabled ? 'checked' : ''}> Disable login</label>` : '<label class="formlabel">ACCOUNT CREATION METHOD</label><select name="method"><option value="invite">Send email invitation</option><option value="create">Create with temporary password</option></select><div id="temporaryFields" hidden><label class="formlabel">TEMPORARY PASSWORD</label><input name="temporaryPassword" type="password" minlength="12" autocomplete="new-password" disabled><label><input name="mustChange" type="checkbox" checked> Require password change on first login</label></div><p class="notice" id="creationNotice">An invitation email will be sent.</p>'}<div class="formactions"><button type="submit" class="btn primary">${editing ? 'Save changes' : 'Send invitation'}</button></div>${editing ? `<div class="user-recovery"><b>Account access</b><p class="muted">Send a new invitation or a password reset email.</p><button type="button" class="btn" data-user-action="resend-invite">Resend access link</button> <button type="button" class="btn" data-user-action="reset-password">Reset password</button></div>` : ''}<p id="userError" class="error"></p></form></div></aside>`;
    const userForm = host.querySelector('#userForm');
    if (!editing) {
        userForm.elements.method.onchange = () => {
            const manual = userForm.elements.method.value === 'create';
            host.querySelector('#temporaryFields').hidden = !manual;
            userForm.elements.temporaryPassword.disabled = !manual;
            userForm.elements.temporaryPassword.required = manual;
            host.querySelector('#creationNotice').textContent = manual ? 'No email will be sent.' : 'An invitation email will be sent.';
            userForm.querySelector('[type=submit]').textContent = manual ? 'Create user' : 'Send invitation';
        };
    }
    userForm.elements.role.addEventListener('change', () => { if (userForm.elements.role.value === 'accounting') {
        userForm.querySelectorAll('[name=group]').forEach(c => { const team = state.teams.find(g => g.id === c.value); if (team?.department === 'accounting' && [1, 3].includes(Number(team.team_number)))
            c.checked = true; });
    } });
    host.querySelector('#closeUserPanel').onclick = () => { host.innerHTML = ''; };
    if (editing)
        host.querySelectorAll('[data-user-action]').forEach(b => b.onclick = async () => { const action = b.dataset.userAction; if (!confirm(action === 'resend-invite' ? `Send a new account-access link to ${user.email}?` : `Send a password reset email to ${user.email}?`))
            return; b.disabled = true; const errorNode = host.querySelector('#userError'); errorNode.textContent = ''; try {
            await manageUsers(action, { id: user.id });
            errorNode.style.color = '#176c49';
            errorNode.textContent = 'Email request accepted by Supabase. Check inbox and spam.';
        }
        catch (ex) {
            errorNode.style.color = '';
            errorNode.textContent = ex.message;
        }
        finally {
            b.disabled = false;
        } });
    host.querySelector('#userForm').onsubmit = async (e) => { e.preventDefault(); const form = e.currentTarget; const submit = form.querySelector('[type=submit]'); const values = { email: form.elements.email.value.trim().toLowerCase(), role: form.elements.role.value, groups: [...form.querySelectorAll('[name=group]:checked')].map(x => x.value) }; if (editing) {
        values.id = user.id;
        values.disabled = form.elements.disabled.checked;
    } submit.disabled = true; try {
        const action = editing ? 'update' : form.elements.method.value;
        if (action === 'create') {
            values.password = form.elements.temporaryPassword.value;
            values.mustChange = form.elements.mustChange.checked;
        }
        await manageUsers(action, values);
        host.innerHTML = '';
        await drawUsers(document.getElementById('content'));
    }
    catch (ex) {
        form.querySelector('#userError').textContent = ex.message;
        submit.disabled = false;
    } };
}
function passwordScreen(required) {
    stopChatNotifications();
    state.panel = null;
    root.innerHTML = `<form class="login" id="passwordForm">
        <h2>${required ? 'Set your new password' : 'Change password'}</h2>
        <p class="muted">Use at least 12 characters.</p>
        <label class="formlabel">Current password</label>
        <input name="current" type="password" autocomplete="current-password" required>
        <label class="formlabel">New password</label>
        <input name="next" type="password" autocomplete="new-password" minlength="12" required>
        <label class="formlabel">Confirm new password</label>
        <input name="confirm" type="password" autocomplete="new-password" minlength="12" required>
        <button class="btn primary" type="submit">Change password</button>
        <button class="btn" type="button" id="passwordBack">${required ? 'Log out' : 'Cancel'}</button>
        <p class="error" id="passwordError"></p>
    </form>`;
    document.getElementById('passwordBack').onclick = async () => {
        if (required) { await supabase.auth.signOut(); login(); }
        else await bootstrap();
    };
    document.getElementById('passwordForm').onsubmit = async e => {
        e.preventDefault();
        const form = e.currentTarget;
        const values = Object.fromEntries(new FormData(form));
        const button = form.querySelector('[type=submit]');
        button.disabled = true;
        try {
            if (values.next !== values.confirm) throw Error('Passwords do not match.');
            if (values.current === values.next) throw Error('Choose a different password.');
            await manageUsers('change-own-password', { currentPassword: values.current, password: values.next });
            await supabase.auth.signOut();
            login();
            alert('Password changed. Sign in with your new password.');
        } catch (error) {
            form.querySelector('#passwordError').textContent = error.message;
            button.disabled = false;
        }
    };
}
bootstrap();

