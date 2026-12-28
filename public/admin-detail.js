(() => {
  const params = new URLSearchParams(location.search);
  const pathId = location.pathname.split('/').filter(Boolean).pop() || '';
  const id = (params.get('id') || pathId).trim();
  const title = document.getElementById('detail-title');
  const subtitle = document.getElementById('detail-subtitle');
  const error = document.getElementById('detail-error');
  const grid = document.getElementById('detail-grid');
  const deleteButton = document.getElementById('delete-registration');

  const fields = [
    ['Student full name', 'student_full_name'], ['Student phone', 'student_phone'],
    ['Student email', 'student_email'], ['Date of birth', 'date_of_birth'],
    ['Gender', 'gender'], ['State of residence', 'state_of_residence'],
    ['Secondary school', 'secondary_school'], ['Educational status', 'educational_status'],
    ['Parent/guardian name', 'guardian_full_name'], ['Parent/guardian phone', 'guardian_phone'],
    ['Parent/guardian email', 'guardian_email'], ['Relationship', 'guardian_relationship'],
    ['First time writing UTME', 'first_time_utme'], ['Intended course', 'intended_course'],
    ['Preferred institution', 'preferred_institution'], ['UTME subjects', 'subjects'],
    ['Challenging subjects', 'challenging_subjects'], ['Target UTME score', 'target_score'],
    ['Biggest challenge', 'biggest_challenge'], ['CBT practice', 'cbt_practice'],
    ['Payment option', 'payment_option'], ['How they heard about us', 'hear_about_us'],
    ['Devices', 'devices'], ['Reliable internet', 'reliable_internet'],
    ['Status', 'status'], ['WhatsApp link', 'whatsapp_joined_at'],
    ['Submitted (UTC)', 'created_at'], ['UTM source', 'utm_source'],
    ['UTM campaign', 'utm_campaign']
  ];

  const paymentLabels = {
    monthly: 'Paid monthly — ₦20,000 per month',
    full: 'Paid once for all 3 months — ₦50,000 total',
    enquiry: 'Further enquiries requested'
  };

  function value(row, key) {
    if (key === 'subjects') return [1, 2, 3, 4].map(n => row[`utme_subject_${n}`]).join(', ');
    if (key === 'first_time_utme') return row[key] === true ? 'Yes' : row[key] === false ? 'No' : '';
    if (key === 'payment_option') return paymentLabels[row[key]] || row[key] || '';
    if (key === 'whatsapp_joined_at') return row[key] ? `Clicked ${String(row[key]).replace('T', ' ').slice(0, 19)} UTC` : 'Not clicked';
    if (key === 'created_at') return row[key] ? `${String(row[key]).replace('T', ' ').slice(0, 19)} UTC` : '';
    const result = row[key];
    return Array.isArray(result) ? result.join('; ') : (result ?? '');
  }

  function render(row) {
    title.textContent = row.student_full_name || 'Registration details';
    subtitle.textContent = `Submitted ${value(row, 'created_at')} · ${row.status || 'new'}`;
    grid.textContent = '';
    for (const [label, key] of fields) {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = label;
      dd.textContent = value(row, key);
      grid.append(dt, dd);
    }
    deleteButton.hidden = false;
  }

  deleteButton.addEventListener('click', async () => {
    const name = title.textContent || 'this registration';
    if (!window.confirm(`Delete ${name}? This permanently removes the registration and cannot be undone.`)) return;
    deleteButton.disabled = true;
    error.hidden = true;
    try {
      const response = await fetch(`/api/admin/registrations/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not delete registration.');
      window.location.href = '/register/admin';
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
      deleteButton.disabled = false;
    }
  });

  if (!id) {
    error.textContent = 'This registration link is invalid.';
    error.hidden = false;
    title.textContent = 'Registration not found';
    return;
  }

  fetch(`/api/admin/registrations/${encodeURIComponent(id)}`)
    .then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load registration.');
      render(result.row);
    })
    .catch(err => {
      error.textContent = err.message;
      error.hidden = false;
      title.textContent = 'Could not load registration';
    });
})();
