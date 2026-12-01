const NAV_ITEMS = [
  {
    key: 'dashboard',
    label: 'Painel Principal',
    href: '/dashboard.html',
    icon: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>`
  },
  {
    key: 'tutores',
    label: 'Tutores',
    href: '/tutores.html',
    icon: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`
  },
  {
    key: 'pets',
    label: 'Pets',
    href: '/pets.html',
    icon: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="4" cy="8" r="2"/><circle cx="7" cy="14" r="2"/><path d="M9 17c0-2 1.5-4 4-4s4 2 4 4c0 1.8-1.5 3-4 3s-4-1.2-4-3z"/></svg>`
  },
  {
    key: 'agendamentos',
    label: 'Agendamentos',
    href: '/agendamentos.html',
    icon: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
  },
  {
    key: 'usuarios',
    label: 'Usuários',
    href: '/usuarios.html',
    icon: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`
  }
];

async function initProtectedLayout({ activePage, pageTitle, pageSubtitle }) {
  let usuario;
  try {
    const data = await apiRequest('/api/auth/me');
    usuario = data.usuario;
  } catch {
    window.location.href = '/login.html';
    return null;
  }

  const sidebarEl = document.getElementById('appSidebar');
  const topbarEl = document.getElementById('appTopbar');
  const overlayEl = document.getElementById('sidebarOverlay');

  const iniciais = usuario.nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  sidebarEl.innerHTML = `
    <div class="sidebar-header">
      <a href="/dashboard.html" class="brand-logo">
        <span class="brand-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 21s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 5.65-7 10-7 10z"/>
          </svg>
        </span>
        <div>
          <h1 style="font-size:1.1rem;">VetCare</h1>
          <span>Clínica Veterinária</span>
        </div>
      </a>
    </div>
    <nav class="sidebar-nav" aria-label="Menu principal">
      ${NAV_ITEMS.map((item) => `
        <a href="${item.href}" class="nav-link ${item.key === activePage ? 'active' : ''}">
          ${item.icon}
          <span>${item.label}</span>
        </a>
      `).join('')}
    </nav>
    <div class="sidebar-footer">
      <div class="user-card">
        <div class="user-avatar">${escapeHtml(iniciais || 'U')}</div>
        <div class="user-meta">
          <strong id="sidebarUserName">${escapeHtml(usuario.nome)}</strong>
          <span>${escapeHtml(usuario.email)}</span>
        </div>
      </div>
      <button type="button" class="btn btn-danger-outline btn-block" id="btnLogout">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
          <polyline points="16 17 21 12 16 7"/>
          <line x1="21" y1="12" x2="9" y2="12"/>
        </svg>
        Sair do Sistema
      </button>
    </div>
  `;

  topbarEl.innerHTML = `
    <div class="topbar-left">
      <button type="button" class="mobile-menu-btn" id="btnMobileMenu" aria-label="Abrir menu">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="3" y1="6" x2="21" y2="6"/>
          <line x1="3" y1="12" x2="21" y2="12"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
      </button>
      <div class="topbar-title">
        <h1>${escapeHtml(pageTitle)}</h1>
        <p>${escapeHtml(pageSubtitle || '')}</p>
      </div>
    </div>
    <div class="topbar-user">
      <span>Usuário conectado: <strong id="topbarUserName">${escapeHtml(usuario.nome)}</strong></span>
    </div>
  `;

  function closeSidebar() {
    sidebarEl.classList.remove('open');
    overlayEl.classList.remove('open');
  }

  document.getElementById('btnMobileMenu').addEventListener('click', () => {
    sidebarEl.classList.toggle('open');
    overlayEl.classList.toggle('open');
  });

  overlayEl.addEventListener('click', closeSidebar);

  document.getElementById('btnLogout').addEventListener('click', async () => {
    const confirmed = await confirmAction({
      title: 'Encerrar sessão',
      message: 'Deseja realmente sair do sistema VetCare?',
      confirmText: 'Sair',
      danger: true
    });
    if (!confirmed) return;

    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // prossegue para login mesmo se houver falha de rede
    }
    window.location.href = '/login.html';
  });

  return usuario;
}
