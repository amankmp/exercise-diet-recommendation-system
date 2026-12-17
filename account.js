(() => {
  const authPanel = document.querySelector('#auth-panel');
  if (!authPanel) return;
  const registerForm = document.querySelector('#register-form');
  const loginForm = document.querySelector('#login-form');
  const profileForm = document.querySelector('#profile-form');
  const profilePanel = document.querySelector('#profile-panel');
  const tabRegister = document.querySelector('#tab-register');
  const tabLogin = document.querySelector('#tab-login');
  const authTitle = document.querySelector('#auth-title');

  function message(id, text = '', kind = '') {
    const el = document.getElementById(id);
    el.textContent = text;
    el.dataset.kind = kind;
  }
  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: 'same-origin', ...options });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Request failed. Please try again.');
    return data;
  }
  function formData(form, includePassword = false) {
    const data = new FormData(form);
    const payload = {};
    for (const key of ['fullName','phone','age','heightCm','weightKg','goal','activityLevel','experience','trainingDays','trainingLocation','equipment','diet','injuries','allergies']) {
      if (data.has(key)) payload[key] = data.get(key);
    }
    if (includePassword) {
      payload.email = data.get('email');
      payload.password = data.get('password');
    }
    return payload;
  }
  function showLogin() {
    registerForm.hidden = true;
    loginForm.hidden = false;
    tabRegister.setAttribute('aria-selected', 'false');
    tabLogin.setAttribute('aria-selected', 'true');
    authTitle.textContent = 'Welcome back';
  }
  function showRegister() {
    loginForm.hidden = true;
    registerForm.hidden = false;
    tabLogin.setAttribute('aria-selected', 'false');
    tabRegister.setAttribute('aria-selected', 'true');
    authTitle.textContent = 'Create your account';
  }
  function fillProfile(user) {
    for (const [key, value] of Object.entries(user)) {
      const input = profileForm.elements.namedItem(key);
      if (input && value !== null && value !== undefined) input.value = value;
    }
    profileForm.elements.email.value = user.email;
  }
  function showProfile(user) {
    authPanel.hidden = true;
    profilePanel.hidden = false;
    fillProfile(user);
    document.querySelector('#profile-title').textContent = `${user.fullName}'s fitness profile`;
  }

  tabLogin.addEventListener('click', showLogin);
  tabRegister.addEventListener('click', showRegister);

  registerForm.addEventListener('submit', async event => {
    event.preventDefault();
    message('register-message');
    const form = new FormData(registerForm);
    if (form.get('password') !== form.get('confirmPassword')) return message('register-message', 'The passwords do not match.', 'error');
    const payload = formData(registerForm, true);
    payload.healthDataConsent = form.get('healthConsent') === 'on';
    try {
      const result = await request('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      showProfile(result.user);
    } catch (error) { message('register-message', error.message, 'error'); }
  });

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    message('login-message');
    const form = new FormData(loginForm);
    try {
      const result = await request('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) });
      showProfile(result.user);
    } catch (error) { message('login-message', error.message, 'error'); }
  });

  profileForm.addEventListener('submit', async event => {
    event.preventDefault();
    message('profile-message');
    try {
      const result = await request('/api/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(formData(profileForm)) });
      fillProfile(result.user);
      message('profile-message', 'Your profile has been saved.', 'success');
    } catch (error) { message('profile-message', error.message, 'error'); }
  });

  document.querySelector('#logout-button').addEventListener('click', async () => {
    try {
      await request('/api/auth/logout', { method: 'POST' });
      profilePanel.hidden = true;
      authPanel.hidden = false;
      loginForm.reset();
      showLogin();
    } catch (error) { message('profile-message', error.message, 'error'); }
  });

  document.querySelector('#delete-button').addEventListener('click', async () => {
    if (!window.confirm('Permanently delete your account and fitness profile?')) return;
    try {
      await request('/api/profile', { method: 'DELETE' });
      profilePanel.hidden = true;
      authPanel.hidden = false;
      registerForm.reset();
      showRegister();
      message('register-message', 'Your account has been deleted.', 'success');
    } catch (error) { message('profile-message', error.message, 'error'); }
  });

  request('/api/health').then(() => request('/api/auth/me').then(({ user }) => { if (user) showProfile(user); }))
    .catch(() => { document.querySelector('#backend-notice').hidden = false; });
})();
