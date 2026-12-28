(() => {
  const allowed = ['/', '/register', '/register/form', '/form', '/portal', '/enrollment'];
  if (!allowed.includes(window.location.pathname)) return;

  const params = new URLSearchParams(window.location.search);
  const payload = {
    path: window.location.pathname,
    referrer: document.referrer || '',
    utm_source: params.get('utm_source') || '',
    utm_campaign: params.get('utm_campaign') || ''
  };

  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/page-view', new Blob([body], { type: 'application/json' }));
    } else {
      fetch('/api/page-view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true
      }).catch(() => {});
    }
  } catch { /* tracking must never break the page */ }
})();
