(() => {
  const STORAGE_KEY = 'gs_reg_stage1_v2';
  const form = document.getElementById('registration-form');
  const landingView = document.getElementById('landing-view');
  const formView = document.getElementById('form-view');
  const startRegistration = document.getElementById('start-registration');
  const backToIntro = document.getElementById('back-to-intro');
  const progressToggle = document.getElementById('progress-toggle');
  const sidebarProgress = document.querySelector('.sidebar-progress');
  const sections = [...document.querySelectorAll('.form-section')];
  const nextBtn = document.getElementById('next-btn');
  const backBtn = document.getElementById('back-btn');
  const submitBtn = document.getElementById('submit-btn');
  const progressFill = document.getElementById('progress-fill');
  const progressSteps = [...document.querySelectorAll('.progress-steps span')];
  const formError = document.getElementById('form-error');
  const resetView = document.getElementById('reset-view');
  const resetForm = document.getElementById('reset-form');
  const resetError = document.getElementById('reset-error');
  const resetSuccess = document.getElementById('reset-success');
  const turnstileRetry = document.getElementById('turnstile-retry');
  const stepHeading = document.getElementById('step-heading');
  const stepDescription = document.getElementById('step-description');
  const mobileProgressFill = document.getElementById('mobile-progress-fill');
  const mobileProgressLabel = document.getElementById('mobile-progress-label');

  const stepContent = {
    1: ['Student information', 'Tell us about the student registering for the programme.'],
    2: ['Parent / guardian details', 'Add the details of a parent or authorised guardian.'],
    3: ['UTME preparation', 'Help us understand the student’s UTME goals and preparation needs.'],
    4: ['Programme and payment', 'Tell us how you plan to participate in the programme.'],
    5: ['Review & submit', 'Confirm your consent, complete the robot check and submit your registration.']
  };

  let step = 1;
  let turnstileToken = '';
  let turnstileWidget = null;
  let config = {};
  let fbqReady = false;
  let registrationId = null;
  let turnstileLoadAttempt = 0;

  function loadState() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || typeof saved !== 'object') return;
      for (const [name, value] of Object.entries(saved.values || {})) {
        const fields = form.elements[name];
        if (!fields) continue;
        if (fields instanceof RadioNodeList || (Array.isArray(fields) && fields.length > 0)) {
          for (const el of fields) {
            if (el.type === 'checkbox') el.checked = Array.isArray(value) && value.includes(el.value);
          }
        } else if (fields instanceof HTMLInputElement && fields.type === 'checkbox') {
          fields.checked = Array.isArray(value) ? value.length > 0 : value === true;
        } else {
          fields.value = value || '';
        }
      }
      if (Number.isInteger(saved.step) && saved.step >= 1 && saved.step <= 5) step = saved.step;
    } catch { /* ignore corrupt saved state */ }
  }

  function saveState() {
    const values = {};
    for (const el of form.elements) {
      if (!el.name || el.disabled) continue;
      if (el.type === 'checkbox') {
        if (!values[el.name]) values[el.name] = [];
        if (el.checked) values[el.name].push(el.value);
      } else {
        values[el.name] = el.value;
      }
    }
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ step, values })); } catch { /* storage unavailable */ }
  }

  function setError(field, message) {
    const target = form.querySelector(`[data-error-for="${field}"]`);
    if (target) target.textContent = message || '';
  }

  function clearErrors() {
    form.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
    form.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
    formError.hidden = true;
    formError.textContent = '';
  }

  function normalisePhone(input) {
    let cleaned = String(input || '').replace(/[\s\-().]/g, '');
    let national = null;
    if (cleaned.startsWith('+234')) national = cleaned.slice(4);
    else if (cleaned.startsWith('234')) national = cleaned.slice(3);
    else if (cleaned.startsWith('0')) national = cleaned.slice(1);
    else if (/^[789]\d{9}$/.test(cleaned)) national = cleaned;
    return national && /^[789]\d{9}$/.test(national) ? '+234' + national : null;
  }

  function validateSection(n) {
    clearErrors();
    let ok = true;
    const fail = (field, message, el) => { ok = false; setError(field, message); if (el) el.classList.add('invalid'); };
    const val = name => (form.elements[name]?.value || '').trim();
    const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

    if (n === 1) {
      if (val('student_full_name').length < 2) fail('student_full_name', 'Enter the student’s full name.', form.elements.student_full_name);
      if (!normalisePhone(val('student_phone'))) fail('student_phone', 'Enter a valid Nigerian phone number, e.g. 0803 123 4567.', form.elements.student_phone);
      if (!emailOk(val('student_email'))) fail('student_email', 'Enter a valid email address.', form.elements.student_email);
      const dob = val('date_of_birth');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number(dob.slice(0, 4)) < 1995 || Number(dob.slice(0, 4)) > 2015) {
        fail('date_of_birth', 'Enter a valid date of birth.', form.elements.date_of_birth);
      }
      if (!val('state_of_residence')) fail('state_of_residence', 'Choose your state of residence.', form.elements.state_of_residence);
      if (val('secondary_school').length < 2) fail('secondary_school', 'Enter your current or most recent secondary school.', form.elements.secondary_school);
      if (!val('educational_status')) fail('educational_status', 'Choose your educational status.', form.elements.educational_status);
    }
    if (n === 2) {
      if (val('guardian_full_name').length < 2) fail('guardian_full_name', 'Enter the parent/guardian’s full name.', form.elements.guardian_full_name);
      if (!normalisePhone(val('guardian_phone'))) fail('guardian_phone', 'Enter a valid Nigerian parent/guardian phone number.', form.elements.guardian_phone);
      if (val('guardian_email') && !emailOk(val('guardian_email'))) fail('guardian_email', 'Enter a valid email address.', form.elements.guardian_email);
      if (!val('guardian_relationship')) fail('guardian_relationship', 'Choose a relationship.', form.elements.guardian_relationship);
    }
    if (n === 3) {
      if (!val('first_time_utme')) fail('first_time_utme', 'Choose Yes or No.', form.elements.first_time_utme);
      if (val('intended_course').length < 2) fail('intended_course', 'Enter your intended course.', form.elements.intended_course);
      if (val('preferred_institution').length < 2) fail('preferred_institution', 'Enter your preferred institution.', form.elements.preferred_institution);
      const subjects = [1, 2, 3, 4].map(i => val(`utme_subject_${i}`));
      if (subjects.some(s => !s) || new Set(subjects).size !== 4) {
        fail('utme_subjects', 'Choose four different UTME subjects.', form.elements.utme_subject_4);
      }
      if (!form.querySelectorAll('input[name="challenging_subjects"]:checked').length) fail('challenging_subjects', 'Choose at least one challenging subject.');
      const score = Number(val('target_score'));
      if (val('target_score') === '' || !Number.isInteger(score) || score < 0 || score > 400) {
        fail('target_score', 'Enter a target score between 0 and 400.', form.elements.target_score);
      }
      if (val('biggest_challenge').length < 5) fail('biggest_challenge', 'Describe your biggest challenge.', form.elements.biggest_challenge);
      if (!val('cbt_practice')) fail('cbt_practice', 'Choose how often you practise CBT.', form.elements.cbt_practice);
    }
    if (n === 4) {
      if (!val('payment_option')) fail('payment_option', 'Choose a payment option.', form.elements.payment_option);
      if (!val('hear_about_us')) fail('hear_about_us', 'Choose how you heard about us.', form.elements.hear_about_us);
      if (!form.querySelectorAll('input[name="devices"]:checked').length) fail('devices', 'Choose at least one device.');
      if (!val('reliable_internet')) fail('reliable_internet', 'Choose your internet reliability.', form.elements.reliable_internet);
    }
    if (n === 5) {
      const consents = ['consent_programme', 'consent_no_auto_enrolment', 'consent_updates', 'consent_minor'];
      if (!consents.every(name => form.elements[name]?.checked)) fail('consent', 'All four consent boxes must be ticked before submitting.');
    }
    return ok;
  }

  function showStep(n) {
    step = n;
    sections.forEach(s => { s.hidden = Number(s.dataset.section) !== n; });
    progressFill.style.width = `${n * 20}%`;
    if (mobileProgressFill) mobileProgressFill.style.width = `${n * 20}%`;
    if (mobileProgressLabel) mobileProgressLabel.textContent = `Step ${n} of 5`;
    progressSteps.forEach(s => s.classList.toggle('active', Number(s.dataset.step) === n));
    if (stepHeading) stepHeading.textContent = stepContent[n][0];
    if (stepDescription) stepDescription.textContent = stepContent[n][1];
    backBtn.hidden = n === 1;
    nextBtn.hidden = n === 5;
    submitBtn.hidden = n !== 5;
    clearErrors();
    saveState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openForm() {
    landingView.hidden = true;
    formView.hidden = false;
    showStep(step);
  }

  function closeForm() {
    formView.hidden = true;
    landingView.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function loadMetaPixel(id) {
    if (!id || fbqReady) return;
    fbqReady = true;
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = true; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', id);
    window.fbq('track', 'PageView');
  }

  function turnstileError(message, code) {
    turnstileToken = '';
    const suffix = code ? ` (Error code: ${String(code)})` : '';
    setError('turnstile', `${message}${suffix}`);
    if (turnstileRetry) turnstileRetry.hidden = false;
  }

  function loadTurnstile(siteKey) {
    if (!siteKey) {
      turnstileError('Robot check is not configured. Please contact the programme team.');
      return;
    }
    const script = document.createElement('script');
    const attempt = ++turnstileLoadAttempt;
    script.src = `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&attempt=${attempt}`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (!window.turnstile) {
        turnstileError('Robot check could not start. Please tap Retry.');
        return;
      }
      turnstileWidget = window.turnstile.render('#turnstile-widget', {
        sitekey: siteKey,
        callback: token => {
          turnstileToken = token;
          setError('turnstile', '');
          if (turnstileRetry) turnstileRetry.hidden = true;
        },
        'expired-callback': () => { turnstileToken = ''; },
        'error-callback': code => turnstileError('Robot check could not load. Please tap Retry.', code)
      });
    };
    script.onerror = () => turnstileError('Robot check could not load. Check your internet connection, then tap Retry.');
    document.head.appendChild(script);
  }

  if (turnstileRetry) {
    turnstileRetry.addEventListener('click', () => {
      turnstileRetry.hidden = true;
      setError('turnstile', '');
      turnstileToken = '';
      if (turnstileWidget !== null && window.turnstile) {
        try { window.turnstile.remove(turnstileWidget); } catch { /* retry with a fresh widget */ }
        turnstileWidget = null;
      }
      const widget = document.getElementById('turnstile-widget');
      if (widget) widget.textContent = '';
      loadTurnstile(config.turnstileSiteKey);
    });
  }

  function collectForm() {
    const data = {};
    for (const el of form.elements) {
      if (!el.name) continue;
      if (el.type === 'checkbox' && el.name.startsWith('consent_')) {
        data[el.name] = el.checked;
      } else if (el.type === 'checkbox') {
        if (!data[el.name]) data[el.name] = [];
        if (el.checked) data[el.name].push(el.value);
      } else {
        data[el.name] = el.value;
      }
    }
    const params = new URLSearchParams(location.search);
    data.utm_source = params.get('utm_source') || '';
    data.utm_campaign = params.get('utm_campaign') || '';
    data.turnstileToken = turnstileToken;
    return data;
  }

  function showSuccess() {
    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    document.getElementById('form-view').hidden = true;
    const success = document.getElementById('success-view');
    success.hidden = false;
    const btn = document.getElementById('whatsapp-btn');
    if (config.whatsappLink) btn.href = config.whatsappLink;
    else btn.hidden = true;
    btn.addEventListener('click', () => {
      if (!registrationId) return;
      fetch(`/api/registrations/${registrationId}/whatsapp-click`, {
        method: 'POST',
        keepalive: true
      }).catch(() => {});
    }, { once: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function recoveryToken() {
    const params = new URLSearchParams(location.hash.replace(/^#/, ''));
    return params.get('type') === 'recovery' ? params.get('access_token') : null;
  }

  function showPasswordReset() {
    landingView.hidden = true;
    formView.hidden = true;
    document.getElementById('success-view').hidden = true;
    resetView.hidden = false;
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (resetForm) {
    resetForm.addEventListener('submit', async event => {
      event.preventDefault();
      resetError.hidden = true;
      resetSuccess.hidden = true;
      const password = document.getElementById('new-password').value;
      const confirmation = document.getElementById('confirm-password').value;
      const token = recoveryToken() || window.__recoveryToken;
      if (!token) {
        resetError.textContent = 'This reset link is invalid or has expired. Request a new one.';
        resetError.hidden = false;
        return;
      }
      if (password.length < 10) {
        resetError.textContent = 'Use a password of at least 10 characters.';
        resetError.hidden = false;
        return;
      }
      if (password !== confirmation) {
        resetError.textContent = 'The passwords do not match.';
        resetError.hidden = false;
        return;
      }
      const button = document.getElementById('reset-submit');
      button.disabled = true;
      try {
        const response = await fetch('/api/admin/password-reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken: token, password })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not update password.');
        resetSuccess.hidden = false;
        resetForm.reset();
        window.__recoveryToken = null;
      } catch (error) {
        resetError.textContent = error.message;
        resetError.hidden = false;
      } finally {
        button.disabled = false;
      }
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (!validateSection(5)) return;
    if (!turnstileToken) {
      setError('turnstile', 'Please complete the robot check.');
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    formError.hidden = true;
    try {
      const response = await fetch('/api/registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(collectForm())
      });
      const result = await response.json();
      if (response.ok && result.ok) {
        registrationId = result.registrationId;
        if (window.fbq) window.fbq('track', 'Lead');
        showSuccess();
        return;
      }
      if (result.errors) {
        for (const [field, message] of Object.entries(result.errors)) setError(field, message);
        const firstField = Object.keys(result.errors)[0];
        const input = form.querySelector(`[name="${firstField}"]`);
        if (input) {
          const sectionEl = input.closest('.form-section');
          if (sectionEl) showStep(Number(sectionEl.dataset.section));
          input.focus();
        }
      }
      formError.textContent = result.error || 'Something went wrong. Your answers are still here — please try again.';
      formError.hidden = false;
    } catch {
      formError.textContent = 'Network error. Your answers are still here — please try again.';
      formError.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit registration';
      if (turnstileWidget !== null && window.turnstile) {
        turnstileToken = '';
        window.turnstile.reset(turnstileWidget);
      }
    }
  }

  nextBtn.addEventListener('click', () => { if (validateSection(step)) showStep(step + 1); });
  backBtn.addEventListener('click', () => showStep(step - 1));
  if (startRegistration) startRegistration.addEventListener('click', openForm);
  if (backToIntro) backToIntro.addEventListener('click', closeForm);
  if (progressToggle) {
    progressToggle.addEventListener('click', () => {
      const expanded = sidebarProgress.classList.toggle('is-open');
      progressToggle.setAttribute('aria-expanded', String(expanded));
      progressToggle.textContent = expanded ? 'Hide registration progress' : 'View registration progress';
    });
  }
  form.addEventListener('submit', submit);
  form.addEventListener('input', saveState);
  form.addEventListener('change', saveState);

  const token = recoveryToken();
  if (token) {
    window.__recoveryToken = token;
    showPasswordReset();
  } else {
    loadState();
    if (sessionStorage.getItem(STORAGE_KEY)) openForm();
    else showStep(step);
  }
  fetch('/api/config').then(r => r.json()).then(cfg => {
    config = cfg;
    loadMetaPixel(cfg.metaPixelId);
    loadTurnstile(cfg.turnstileSiteKey);
  }).catch(() => setError('turnstile', 'Could not load page settings. Please refresh.'));
})();
