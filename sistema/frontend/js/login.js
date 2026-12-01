document.addEventListener('DOMContentLoaded', async () => {
  // Se já estiver autenticado, redireciona direto para o painel
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
    if (res.ok) {
      window.location.href = '/dashboard.html';
      return;
    }
  } catch {
    // continua na tela de login
  }

  const form = document.getElementById('loginForm');
  const identificadorInput = document.getElementById('identificador');
  const senhaInput = document.getElementById('senha');
  const errorBox = document.getElementById('loginError');
  const submitBtn = document.getElementById('btnLogin');
  const toggleBtn = document.getElementById('togglePassword');

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.add('show');
  }

  function clearError() {
    errorBox.textContent = '';
    errorBox.classList.remove('show');
  }

  toggleBtn.addEventListener('click', () => {
    const isPassword = senhaInput.type === 'password';
    senhaInput.type = isPassword ? 'text' : 'password';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();

    const identificador = identificadorInput.value.trim();
    const senha = senhaInput.value;

    if (!identificador) {
      showError('Por favor, informe seu usuário ou e-mail.');
      identificadorInput.focus();
      return;
    }

    if (!senha) {
      showError('Por favor, informe sua senha.');
      senhaInput.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Validando...';

    try {
      await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identificador, senha })
      });
      window.location.href = '/dashboard.html';
    } catch (err) {
      showError(err.message || 'Falha ao autenticar. Verifique suas credenciais.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Entrar no Painel';
    }
  });
});
