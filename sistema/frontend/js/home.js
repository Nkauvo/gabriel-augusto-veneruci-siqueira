document.addEventListener('DOMContentLoaded', async () => {
  const tabRegister = document.getElementById('tabRegister');
  const tabLogin = document.getElementById('tabLogin');
  const registerForm = document.getElementById('tutorRegisterForm');
  const loginForm = document.getElementById('tutorLoginForm');
  const registerError = document.getElementById('registerError');
  const loginError = document.getElementById('tutorLoginError');

  const regNome = document.getElementById('regNome');
  const regCpf = document.getElementById('regCpf');
  const regTelefone = document.getElementById('regTelefone');
  const regEmail = document.getElementById('regEmail');
  const regEndereco = document.getElementById('regEndereco');
  const regSenha = document.getElementById('regSenha');
  const regSenhaConfirm = document.getElementById('regSenhaConfirm');
  const btnTutorRegister = document.getElementById('btnTutorRegister');

  const tutorLoginEmail = document.getElementById('tutorLoginEmail');
  const tutorLoginSenha = document.getElementById('tutorLoginSenha');
  const btnTutorLogin = document.getElementById('btnTutorLogin');

  const loggedInBox = document.getElementById('loggedInTutorBox');
  const tutorAuthBox = document.getElementById('tutorAuthBox');
  const loggedTutorGreeting = document.getElementById('loggedTutorGreeting');
  const homeNavActions = document.getElementById('homeNavActions');

  function showBoxError(el, msg) {
    el.textContent = msg;
    el.classList.add('show');
  }

  function clearBoxError(el) {
    el.textContent = '';
    el.classList.remove('show');
  }

  function switchTab(mode) {
    clearBoxError(registerError);
    clearBoxError(loginError);
    if (mode === 'login') {
      tabLogin.classList.add('active');
      tabLogin.setAttribute('aria-selected', 'true');
      tabRegister.classList.remove('active');
      tabRegister.setAttribute('aria-selected', 'false');
      registerForm.style.display = 'none';
      loginForm.style.display = 'block';
    } else {
      tabRegister.classList.add('active');
      tabRegister.setAttribute('aria-selected', 'true');
      tabLogin.classList.remove('active');
      tabLogin.setAttribute('aria-selected', 'false');
      loginForm.style.display = 'none';
      registerForm.style.display = 'block';
    }
  }

  function focusAuth(mode) {
    switchTab(mode);
    const target = document.getElementById('acesso-tutor');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setTimeout(() => {
      if (mode === 'login') {
        tutorLoginEmail.focus();
      } else {
        regNome.focus();
      }
    }, 250);
  }

  // Verifica se já existe sessão ativa de tutor
  try {
    const res = await fetch('/api/portal/me', { credentials: 'same-origin' });
    if (res.ok) {
      const data = await res.json();
      if (data && data.tutor) {
        tutorAuthBox.style.display = 'none';
        loggedInBox.style.display = 'block';
        loggedTutorGreeting.textContent = `Olá, ${data.tutor.nome}!`;
        homeNavActions.innerHTML = `
          <a href="/tutor.html" class="btn btn-primary btn-sm">Minha Área do Tutor</a>
          <a href="/login.html" class="home-staff-link">Área da Clínica</a>
        `;
      }
    }
  } catch {
    // permanece no modo visitante
  }

  const logoutBtn = document.getElementById('homeTutorLogoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try {
        await apiRequest('/api/portal/logout', { method: 'POST' });
      } catch {
        // segue resetando interface
      }
      window.location.reload();
    });
  }

  tabRegister.addEventListener('click', () => switchTab('register'));
  tabLogin.addEventListener('click', () => switchTab('login'));

  const navLoginBtn = document.getElementById('navLoginBtn');
  const navRegisterBtn = document.getElementById('navRegisterBtn');
  if (navLoginBtn) navLoginBtn.addEventListener('click', () => focusAuth('login'));
  if (navRegisterBtn) navRegisterBtn.addEventListener('click', () => focusAuth('register'));

  document.getElementById('heroRegisterBtn').addEventListener('click', () => {
    if (loggedInBox.style.display !== 'none') {
      window.location.href = '/tutor.html';
      return;
    }
    focusAuth('register');
  });

  document.getElementById('heroLoginBtn').addEventListener('click', () => {
    if (loggedInBox.style.display !== 'none') {
      window.location.href = '/tutor.html';
      return;
    }
    focusAuth('login');
  });

  // Alternar visualização de senha
  document.querySelectorAll('[data-toggle-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.toggleTarget);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  });

  // Máscaras automáticas de CPF e telefone
  regCpf.addEventListener('input', (e) => {
    e.target.value = formatCPFInput(e.target.value);
  });

  regTelefone.addEventListener('input', (e) => {
    e.target.value = formatPhoneInput(e.target.value);
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearBoxError(registerError);

    const nome = regNome.value.trim();
    const cpf = regCpf.value.trim();
    const telefone = regTelefone.value.trim();
    const email = regEmail.value.trim();
    const endereco = regEndereco.value.trim();
    const senha = regSenha.value;
    const senhaConfirm = regSenhaConfirm.value;

    if (!nome || nome.length < 3) {
      showBoxError(registerError, 'Informe seu nome completo (mínimo 3 caracteres).');
      regNome.focus();
      return;
    }
    if (!isValidCPFClient(cpf)) {
      showBoxError(registerError, 'CPF inválido. Verifique os 11 dígitos informados.');
      regCpf.focus();
      return;
    }
    const phoneDigits = telefone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      showBoxError(registerError, 'Telefone inválido. Informe DDD e número.');
      regTelefone.focus();
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showBoxError(registerError, 'Informe um e-mail válido.');
      regEmail.focus();
      return;
    }
    if (!endereco || endereco.length < 5) {
      showBoxError(registerError, 'Informe seu endereço completo.');
      regEndereco.focus();
      return;
    }
    if (senha.length < 6) {
      showBoxError(registerError, 'A senha deve possuir no mínimo 6 caracteres.');
      regSenha.focus();
      return;
    }
    if (senha !== senhaConfirm) {
      showBoxError(registerError, 'As senhas informadas não coincidem.');
      regSenhaConfirm.focus();
      return;
    }

    btnTutorRegister.disabled = true;
    btnTutorRegister.textContent = 'Criando conta...';

    try {
      await apiRequest('/api/portal/register', {
        method: 'POST',
        body: JSON.stringify({ nome, cpf, telefone, email, endereco, senha })
      });
      window.location.href = '/tutor.html';
    } catch (err) {
      showBoxError(registerError, err.message || 'Não foi possível criar sua conta.');
      btnTutorRegister.disabled = false;
      btnTutorRegister.textContent = 'Criar Conta e Acessar';
    }
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearBoxError(loginError);

    const email = tutorLoginEmail.value.trim();
    const senha = tutorLoginSenha.value;

    if (!email) {
      showBoxError(loginError, 'Informe seu e-mail cadastrado.');
      tutorLoginEmail.focus();
      return;
    }
    if (!senha) {
      showBoxError(loginError, 'Informe sua senha.');
      tutorLoginSenha.focus();
      return;
    }

    btnTutorLogin.disabled = true;
    btnTutorLogin.textContent = 'Entrando...';

    try {
      await apiRequest('/api/portal/login', {
        method: 'POST',
        body: JSON.stringify({ email, senha })
      });
      window.location.href = '/tutor.html';
    } catch (err) {
      showBoxError(loginError, err.message || 'E-mail ou senha inválidos.');
      btnTutorLogin.disabled = false;
      btnTutorLogin.textContent = 'Entrar no Portal do Tutor';
    }
  });
});
