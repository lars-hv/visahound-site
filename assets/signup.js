const SIGNUP_URL = 'https://mcp.visahound.dev/signup';

export function bindSignup(page, send = fetch) {
  const get = id => page.getElementById(id);
  const form = get('signup-form');
  const email = get('email');
  const consent = get('consent');
  const button = get('get-link');
  const status = get('signup-status');
  const link = get('personal-link');
  const setup = get('setup');
  const copy = get('copy');

  function reset() {
    status.textContent = '';
    email.removeAttribute('aria-invalid');
    consent.removeAttribute('aria-invalid');
    get('signup-hint').hidden = false;
    button.textContent = 'Get my link';
  }

  form.addEventListener('input', reset);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled || form.hidden) return;
    reset();
    get('signup-hint').hidden = true;
    if (!email.validity.valid || !consent.checked) {
      const invalid = email.validity.valid ? consent : email;
      status.textContent = invalid === email ? 'Enter an address like you@company.com.' : 'Tick the box to get your link.';
      invalid.setAttribute('aria-invalid', 'true');
      invalid.focus();
      return;
    }

    button.disabled = true;
    consent.disabled = true;
    email.readOnly = true;
    button.textContent = 'Getting your link…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await send(SIGNUP_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.value.trim(), consent: true, source: 'visahound.dev' }),
        signal: controller.signal,
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) throw new Error('Signup failed');
      const result = await response.json();
      if (typeof result.link !== 'string' || new URL(result.link).protocol !== 'https:' ||
          typeof result.returning !== 'boolean') throw new Error('Invalid connector response');

      const clients = ['claude', 'chatgpt', 'claudeCode', 'codex'];
      if (!clients.every(client => typeof result.setup?.[client] === 'string' && result.setup[client].trim())) {
        throw new Error('Incomplete setup instructions');
      }
      link.value = result.link;
      for (const client of clients) get('setup-' + client).textContent = result.setup[client];
      status.textContent = result.returning ? 'Welcome back. Here is a new link. Old links still work.' : '';
      form.hidden = true;
      setup.hidden = false;
      link.focus();
    } catch {
      status.textContent = "That didn't go through. Your email is still here.";
      button.textContent = 'Try again';
    } finally {
      clearTimeout(timer);
      email.readOnly = false;
      consent.disabled = false;
      button.disabled = false;
    }
  });

  copy.addEventListener('click', async () => {
    try {
      await page.defaultView.navigator.clipboard.writeText(link.value);
      copy.textContent = 'Copied';
      get('copy-status').textContent = '';
    } catch {
      link.focus();
      link.select();
      get('copy-status').textContent = 'Select and copy the link.';
    }
  });

  for (const action of page.querySelectorAll('a[href="#signup"]')) {
    action.addEventListener('click', event => {
      event.preventDefault();
      get('signup').scrollIntoView({ block: 'center' });
      (setup.hidden ? email : link).focus({ preventScroll: true });
    });
  }
}

if (typeof document !== 'undefined') bindSignup(document);
