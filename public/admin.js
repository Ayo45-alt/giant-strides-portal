(() => {
  const loginView = document.getElementById('login-view');
  const dashboardView = document.getElementById('dashboard-view');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const adminError = document.getElementById('admin-error');
  const rowsEl = document.getElementById('rows');
  const searchEl = document.getElementById('search');
  const statusEl = document.getElementById('status-filter');
  const exportBtn = document.getElementById('export-btn');
  const totalEl = document.getElementById('total-count');
  const emptyNote = document.getElementById('empty-note');
  const interestSearchEl = document.getElementById('interest-search');
  const interestExportBtn = document.getElementById('interest-export-btn');
  const interestTotalEl = document.getElementById('interest-total-count');
  const interestEmptyNote = document.getElementById('interest-empty-note');
  const interestRowsEl = document.getElementById('interest-rows');
  const interestAdminError = document.getElementById('interest-admin-error');
  const registrationsTab = document.getElementById('registrations-tab');
  const interestsTab = document.getElementById('interests-tab');
  const registrationsControls = document.getElementById('registrations-controls');
  const interestsControls = document.getElementById('interests-controls');
  const registrationsTableView = document.getElementById('registrations-table-view');
  const interestsTableView = document.getElementById('interests-table-view');
  const visitsTab = document.getElementById('visits-tab');
  const visitsControls = document.getElementById('visits-controls');
  const visitsTableView = document.getElementById('visits-table-view');
  const visitsAdminError = document.getElementById('visits-admin-error');
  const visitsByPageEl = document.getElementById('visits-by-page');
  const visitsBySourceEl = document.getElementById('visits-by-source');
  const visitsRowsEl = document.getElementById('visits-rows');
  const visitsEmptyNote = document.getElementById('visits-empty-note');

  const STATUS_LABELS = { new: 'new', contacted: 'contacted', paid: 'paid' };
  const PAYMENT_LABELS = {
    monthly: 'Monthly ₦20,000',
    full: 'Full three months ₦50,000',
    enquiry: 'I would like to make further enquiries'
  };
  const INTEREST_PAYMENT_LABELS = {
    monthly_15000: '₦20,000 monthly',
    full_40000: '₦50,000 upfront',
    enquire: 'Further enquiries'
  };
  const READY_LABELS = {
    yes: 'Ready',
    need_information: 'Needs information',
    still_considering: 'Considering'
  };
  const DETAIL_FIELDS = [
    ['Email', 'student_email'], ['Date of birth', 'date_of_birth'], ['Gender', 'gender'],
    ['State of residence', 'state_of_residence'], ['Secondary school', 'secondary_school'],
    ['Educational status', 'educational_status'], ['Parent/guardian name', 'guardian_full_name'],
    ['Parent/guardian phone', 'guardian_phone'], ['Parent/guardian email', 'guardian_email'],
    ['Relationship', 'guardian_relationship'], ['First time UTME', 'first_time_utme'],
    ['Intended course', 'intended_course'], ['Preferred institution', 'preferred_institution'],
    ['UTME subjects', 'utme_subjects'], ['Most challenging subjects', 'challenging_subjects'],
    ['Target score', 'target_score'], ['Biggest challenge', 'biggest_challenge'],
    ['CBT practice', 'cbt_practice'], ['Payment option', 'payment_option'],
    ['How did you hear about us', 'hear_about_us'], ['Devices', 'devices'],
    ['Reliable internet', 'reliable_internet'], ['UTM source', 'utm_source'],
    ['UTM campaign', 'utm_campaign'], ['WhatsApp link', 'whatsapp_joined_at']
  ];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function showError(node, message) {
    node.textContent = message || '';
    node.hidden = !message;
  }

  function queryString() {
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('q', searchEl.value.trim());
    if (statusEl.value) params.set('status', statusEl.value);
    return params.toString();
  }

  function detailValue(row, key) {
    if (key === 'utme_subjects') return [1, 2, 3, 4].map(i => row[`utme_subject_${i}`]).filter(Boolean).join(', ');
    if (key === 'first_time_utme') return row[key] === true ? 'Yes' : row[key] === false ? 'No' : '';
    if (key === 'payment_option') return PAYMENT_LABELS[row[key]] || row[key] || '';
    const value = row[key];
    if (key === 'whatsapp_joined_at') return value ? `Clicked ${String(value).replace('T', ' ').slice(0, 19)} UTC` : 'Not clicked';
    return Array.isArray(value) ? value.join('; ') : (value === null || value === undefined ? '' : String(value));
  }

  function buildDetails(row) {
    const box = el('dl', 'detail');
    for (const [label, key] of DETAIL_FIELDS) {
      box.appendChild(el('dt', '', label));
      box.appendChild(el('dd', '', detailValue(row, key)));
    }
    return box;
  }

  function render(rows) {
    rowsEl.textContent = '';
    totalEl.textContent = `Total: ${rows.length}`;
    emptyNote.hidden = rows.length > 0;

    for (const row of rows) {
      const tr = el('tr');
      tr.appendChild(el('td', '', row.created_at ? row.created_at.replace('T', ' ').slice(0, 19) : ''));
      tr.appendChild(el('td', '', row.student_full_name));
      tr.appendChild(el('td', '', row.student_phone));

      const statusTd = el('td', '', STATUS_LABELS[row.status] || row.status);
      tr.appendChild(statusTd);

      tr.appendChild(el('td', '', row.whatsapp_joined_at ? 'Clicked link' : 'Not clicked'));

      const updateTd = el('td');
      const select = el('select');
      for (const value of ['new', 'contacted', 'paid']) {
        const option = el('option', '', value);
        option.value = value;
        if (value === row.status) option.selected = true;
        select.appendChild(option);
      }
      const save = el('button', 'btn btn-secondary', 'Save');
      save.type = 'button';
      save.style.minHeight = '36px';
      save.style.padding = '6px 10px';
      save.addEventListener('click', async () => {
        save.disabled = true;
        showError(adminError, '');
        try {
          const response = await fetch(`/api/admin/registrations/${encodeURIComponent(row.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: select.value })
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Could not update status.');
          await load();
        } catch (error) {
          showError(adminError, error.message);
          save.disabled = false;
        }
      });
      updateTd.appendChild(select);
      updateTd.appendChild(save);
      tr.appendChild(updateTd);

      const detailsTd = el('td');
      const view = el('a', 'btn btn-secondary', 'View');
      view.href = `/register/admin/registration/${encodeURIComponent(row.id)}`;
      view.style.minHeight = '36px';
      view.style.padding = '6px 10px';
      detailsTd.appendChild(view);
      tr.appendChild(detailsTd);

      rowsEl.appendChild(tr);
    }
  }

  function renderInterestLeads(rows) {
    interestRowsEl.textContent = '';
    interestTotalEl.textContent = `Total: ${rows.length}`;
    interestEmptyNote.hidden = rows.length > 0;
    for (const row of rows) {
      const tr = el('tr');
      tr.appendChild(el('td', '', row.created_at ? row.created_at.replace('T', ' ').slice(0, 19) : ''));
      tr.appendChild(el('td', '', row.full_name));
      tr.appendChild(el('td', '', row.phone));
      tr.appendChild(el('td', '', row.email));
      tr.appendChild(el('td', '', row.location));
      tr.appendChild(el('td', '', INTEREST_PAYMENT_LABELS[row.payment_option] || row.payment_option));
      tr.appendChild(el('td', '', READY_LABELS[row.ready_january] || row.ready_january));
      tr.appendChild(el('td', '', row.completed_by));
      tr.appendChild(el('td', '', row.whatsapp_joined_at ? 'Clicked link' : 'Not clicked'));

      const deleteTd = el('td');
      const deleteBtn = el('button', 'btn btn-danger', 'Delete');
      deleteBtn.type = 'button';
      deleteBtn.addEventListener('click', async () => {
        const name = row.full_name || 'this interest lead';
        if (!window.confirm(`Delete ${name}? This permanently removes the lead and cannot be undone.`)) return;
        deleteBtn.disabled = true;
        showError(interestAdminError, '');
        try {
          const response = await fetch(`/api/admin/interests/${encodeURIComponent(row.id)}`, { method: 'DELETE' });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Could not delete interest lead.');
          await loadInterestLeads();
        } catch (error) {
          showError(interestAdminError, error.message);
          deleteBtn.disabled = false;
        }
      });
      deleteTd.appendChild(deleteBtn);
      tr.appendChild(deleteTd);

      interestRowsEl.appendChild(tr);
    }
  }

  async function load() {
    showError(adminError, '');
    try {
      const response = await fetch(`/api/admin/registrations?${queryString()}`);
      const result = await response.json();
      if (response.status === 401 || response.status === 403) {
        showDashboard(false);
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not load registrations.');
      render(result.rows || []);
    } catch (error) {
      showError(adminError, error.message);
    }
  }

  async function loadInterestLeads() {
    showError(interestAdminError, '');
    try {
      const query = interestSearchEl.value.trim()
        ? `?q=${encodeURIComponent(interestSearchEl.value.trim())}` : '';
      const response = await fetch(`/api/admin/interests${query}`);
      const result = await response.json();
      if (response.status === 401 || response.status === 403) {
        showDashboard(false);
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not load interest leads.');
      renderInterestLeads(result.rows || []);
    } catch (error) {
      showError(interestAdminError, error.message);
    }
  }

  function renderVisitCounts(tbody, items) {
    tbody.textContent = '';
    for (const item of items || []) {
      const tr = el('tr');
      tr.appendChild(el('td', '', item.label));
      tr.appendChild(el('td', '', String(item.count)));
      tbody.appendChild(tr);
    }
  }

  function renderVisits(data) {
    document.getElementById('visits-today').textContent = data.today || 0;
    document.getElementById('visits-7d').textContent = data.last7 || 0;
    document.getElementById('visits-30d').textContent = data.total30 || 0;
    renderVisitCounts(visitsByPageEl, data.byPath);
    renderVisitCounts(visitsBySourceEl, data.bySource);
    visitsRowsEl.textContent = '';
    visitsEmptyNote.hidden = (data.total30 || 0) > 0;
    for (const row of data.recent || []) {
      let source = row.utm_source || '';
      if (!source && row.referrer) {
        try { source = new URL(row.referrer).hostname; } catch { source = ''; }
      }
      const tr = el('tr');
      tr.appendChild(el('td', '', row.created_at ? row.created_at.replace('T', ' ').slice(0, 19) : ''));
      tr.appendChild(el('td', '', row.path || ''));
      tr.appendChild(el('td', '', source || 'Direct / unknown'));
      tr.appendChild(el('td', '', row.utm_campaign || ''));
      tr.appendChild(el('td', '', row.country || ''));
      tr.appendChild(el('td', '', row.device_type || ''));
      visitsRowsEl.appendChild(tr);
    }
  }

  async function loadVisits() {
    showError(visitsAdminError, '');
    try {
      const response = await fetch('/api/admin/page-views');
      const result = await response.json();
      if (response.status === 401 || response.status === 403) {
        showDashboard(false);
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not load website visits.');
      renderVisits(result);
    } catch (error) {
      showError(visitsAdminError, error.message);
    }
  }

  function switchView(view) {
    const registrationsActive = view === 'registrations';
    const interestsActive = view === 'interests';
    const visitsActive = view === 'visits';
    registrationsTab.classList.toggle('is-active', registrationsActive);
    interestsTab.classList.toggle('is-active', interestsActive);
    visitsTab.classList.toggle('is-active', visitsActive);
    registrationsControls.hidden = !registrationsActive;
    registrationsTableView.hidden = !registrationsActive;
    interestsControls.hidden = !interestsActive;
    interestsTableView.hidden = !interestsActive;
    visitsControls.hidden = !visitsActive;
    visitsTableView.hidden = !visitsActive;
    if (interestsActive) loadInterestLeads();
    if (visitsActive) loadVisits();
  }

  function showDashboard(signedIn, email) {
    loginView.hidden = signedIn;
    dashboardView.hidden = !signedIn;
    if (signedIn) {
      document.getElementById('admin-email').textContent = `Signed in as ${email}`;
      load();
    }
  }

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    showError(loginError, '');
    const btn = document.getElementById('login-btn');
    btn.disabled = true;
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: document.getElementById('email').value,
          password: document.getElementById('password').value
        })
      });
      let result = {};
      try { result = await response.json(); } catch { /* Worker/network returned non-JSON */ }
      if (!response.ok) {
        const message = response.status === 401
          ? 'Incorrect email or password.'
          : response.status === 403
            ? 'This email is not on the admin allowlist.'
            : 'We could not sign you in right now. Please try again.';
        throw new Error(result.error || message);
      }
      showDashboard(true, result.email);
    } catch (error) {
      showError(loginError, error.message);
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    showDashboard(false);
    loginForm.reset();
  });

  let debounce;
  searchEl.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(load, 250);
  });
  statusEl.addEventListener('change', load);
  exportBtn.addEventListener('click', () => { exportBtn.href = `/api/admin/registrations.csv?${queryString()}`; });
  registrationsTab.addEventListener('click', () => switchView('registrations'));
  interestsTab.addEventListener('click', () => switchView('interests'));
  visitsTab.addEventListener('click', () => switchView('visits'));
  let interestDebounce;
  interestSearchEl.addEventListener('input', () => {
    clearTimeout(interestDebounce);
    interestDebounce = setTimeout(loadInterestLeads, 250);
  });
  interestExportBtn.addEventListener('click', () => {
    const query = interestSearchEl.value.trim() ? `?q=${encodeURIComponent(interestSearchEl.value.trim())}` : '';
    interestExportBtn.href = `/api/admin/interests.csv${query}`;
  });

  fetch('/api/admin/me').then(async response => {
    if (!response.ok) { showDashboard(false); return; }
    const result = await response.json();
    showDashboard(true, result.email);
  }).catch(() => showDashboard(false));
})();
