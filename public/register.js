(() => {
  const form = document.getElementById('interest-form');
  const success = document.getElementById('interest-success');
  const card = document.getElementById('interest-form-card');
  const landing = document.getElementById('interest-landing');
  const formError = document.getElementById('form-error');
  const retryBtn = document.getElementById('turnstile-retry');
  const submitBtn = document.getElementById('submit-interest');
  const whatsappBtn = document.getElementById('whatsapp-btn');

  let config = {};
  let turnstileToken = '';
  let turnstileWidget = null;
  let turnstileLoadAttempt = 0;
  let leadId = null;

  function setError(field, message) {
    const target = document.querySelector(`[data-error-for="${field}"]`);
    if (target) target.textContent = message || '';
  }
  function clearErrors() {
    document.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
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
  function emailOk(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
  function radioValue(name) { return form.querySelector(`input[name="${name}"]:checked`)?.value || ''; }

  function validate() {
    clearErrors();
    let ok = true;
    const fail = (field, message, el) => { ok = false; setError(field, message); if (el) el.classList.add('invalid'); };
    const val = name => (form.elements[name]?.value || '').trim();

    if (val('full_name').length < 2) fail('full_name', 'Enter the student’s full name.', form.elements.full_name);
    if (!emailOk(val('email'))) fail('email', 'Enter a valid email address.', form.elements.email);
    if (!normalisePhone(val('phone'))) fail('phone', 'Enter a valid Nigerian WhatsApp number, e.g. 0803 123 4567.', form.elements.phone);
    if (val('location').length < 2) fail('location', 'Enter your state and city.', form.elements.location);
    if (val('last_school').length < 2) fail('last_school', 'Enter the name of your last school attended.', form.elements.last_school);
    if (!radioValue('payment_option')) fail('payment_option', 'Choose a payment option.');
    if (!radioValue('ready_january')) fail('ready_january', 'Choose whether you are ready to begin in January 2027.');
    if (!radioValue('completed_by')) fail('completed_by', 'Choose who is completing this form.');
    if (!form.elements.consent_updates.checked) fail('consent_updates', 'Please confirm your information and consent to receive updates.');
    return ok;
  }

  function turnstileError(message, code) {
    turnstileToken = '';
    const suffix = code ? ` (Error code: ${String(code)})` : '';
    setError('turnstile', `${message}${suffix}`);
    if (retryBtn) retryBtn.hidden = false;
  }

  function loadTurnstile(siteKey) {
    if (!siteKey) { turnstileError('Robot check is not configured. Please contact the programme team.'); return; }
    const script = document.createElement('script');
    const attempt = ++turnstileLoadAttempt;
    script.src = `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&attempt=${attempt}`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (!window.turnstile) { turnstileError('Robot check could not start. Please tap Retry.'); return; }
      turnstileWidget = window.turnstile.render('#turnstile-widget', {
        sitekey: siteKey,
        callback: token => { turnstileToken = token; setError('turnstile', ''); if (retryBtn) retryBtn.hidden = true; },
        'expired-callback': () => { turnstileToken = ''; },
        'error-callback': code => turnstileError('Robot check could not load. Please tap Retry.', code)
      });
    };
    script.onerror = () => turnstileError('Robot check could not load. Check your internet connection, then tap Retry.');
    document.head.appendChild(script);
  }

  if (retryBtn) {
    retryBtn.addEventListener('click', () => {
      retryBtn.hidden = true;
      setError('turnstile', '');
      turnstileToken = '';
      if (turnstileWidget !== null && window.turnstile) {
        try { window.turnstile.remove(turnstileWidget); } catch {}
        turnstileWidget = null;
      }
      const widget = document.getElementById('turnstile-widget');
      if (widget) widget.textContent = '';
      loadTurnstile(config.turnstileSiteKey);
    });
  }

  function collect() {
    const params = new URLSearchParams(location.search);
    return {
      full_name: form.elements.full_name.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      location: form.elements.location.value.trim(),
      last_school: form.elements.last_school.value.trim(),
      payment_option: radioValue('payment_option'),
      ready_january: radioValue('ready_january'),
      completed_by: radioValue('completed_by'),
      consent_updates: form.elements.consent_updates.checked,
      utm_source: params.get('utm_source') || '',
      utm_campaign: params.get('utm_campaign') || '',
      turnstileToken
    };
  }

  function showSuccess() {
    if (landing) landing.hidden = true;
    card.hidden = true;
    success.hidden = false;
    if (config.whatsappLink) whatsappBtn.href = config.whatsappLink;
    whatsappBtn.addEventListener('click', () => {
      if (!leadId) return;
      fetch(`/api/interests/${leadId}/whatsapp-click`, { method: 'POST', keepalive: true }).catch(() => {});
    }, { once: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!validate()) return;
    if (!turnstileToken) { setError('turnstile', 'Please complete the robot check.'); return; }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';
    formError.hidden = true;
    try {
      const response = await fetch('/api/interests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(collect())
      });
      const result = await response.json();
      if (response.ok && result.ok) {
        leadId = result.leadId;
        if (window.fbq) window.fbq('track', 'Lead');
        showSuccess();
        return;
      }
      if (result.errors) {
        for (const [field, message] of Object.entries(result.errors)) setError(field, message);
      }
      formError.textContent = result.error || 'Something went wrong. Please try again.';
      formError.hidden = false;
    } catch {
      formError.textContent = 'Network error. Please try again.';
      formError.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit interest registration';
      if (turnstileWidget !== null && window.turnstile) {
        turnstileToken = '';
        window.turnstile.reset(turnstileWidget);
      }
    }
  });

  fetch('/api/config').then(r => r.json()).then(cfg => {
    config = cfg;
    loadTurnstile(cfg.turnstileSiteKey);
  }).catch(() => setError('turnstile', 'Could not load page settings. Please refresh.'));
})();
