document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = await initProtectedLayout({
    activePage: 'usuarios',
    pageTitle: 'Gerenciamento de Usuários',
    pageSubtitle: 'Contas autorizadas para acesso administrativo ao sistema'
  });
  if (!currentUser) return;

  const tableBody = document.getElementById('usersTableBody');
  const countBadge = document.getElementById('usersCountBadge');
  const searchForm = document.getElementById('userSearchForm');
  const searchInput = document.getElementById('userSearchInput');
  const clearSearchBtn = document.getElementById('btnClearUserSearch');

  const modalBackdrop = document.getElementById('userModalBackdrop');
  const modalTitle = document.getElementById('userModalTitle');
  const userForm = document.getElementById('userForm');
  const formError = document.getElementById('userFormError');
  const userIdInput = document.getElementById('userId');
  const nomeInput = document.getElementById('userNome');
  const emailInput = document.getElementById('userEmail');
  const senhaInput = document.getElementById('userSenha');
  const senhaLabel = document.getElementById('userSenhaLabel');
  const senhaHint = document.getElementById('userSenhaHint');
  const saveBtn = document.getElementById('saveUserBtn');

  let currentUsers = [];

  function showFormError(msg) {
    formError.textContent = msg;
    formError.classList.add('show');
  }

  function clearFormError() {
    formError.textContent = '';
    formError.classList.remove('show');
  }

  async function loadUsers(busca = '') {
    try {
      const query = busca ? `?busca=${encodeURIComponent(busca)}` : '';
      const data = await apiRequest(`/api/usuarios${query}`);
      currentUsers = data.usuarios || [];
      countBadge.textContent = `${currentUsers.length} usuário(s)`;

      if (!currentUsers.length) {
        tableBody.innerHTML = '<tr><td colspan="5" class="empty-state">Nenhum usuário encontrado.</td></tr>';
        return;
      }

      tableBody.innerHTML = currentUsers
        .map((u) => {
          const isSelf = u.id === currentUser.id;
          return `
            <tr>
              <td>#${u.id}</td>
              <td>
                <strong>${escapeHtml(u.nome)}</strong>
                ${isSelf ? '<span class="badge badge-teal" style="margin-left:6px;">Você</span>' : ''}
              </td>
              <td>${escapeHtml(u.email)}</td>
              <td>${formatDateBR(u.data_criacao)}</td>
              <td>
                <div class="actions-cell">
                  <button type="button" class="btn btn-info btn-sm" data-action="edit" data-id="${u.id}">Editar</button>
                  ${!isSelf ? `<button type="button" class="btn btn-danger-outline btn-sm" data-action="delete" data-id="${u.id}">Excluir</button>` : ''}
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      showToast(err.message || 'Erro ao carregar usuários.', 'error');
    }
  }

  function openCreateModal() {
    clearFormError();
    userForm.reset();
    userIdInput.value = '';
    modalTitle.textContent = 'Cadastrar Novo Usuário';
    senhaLabel.innerHTML = 'Senha <span class="required-mark">*</span>';
    senhaHint.textContent = 'Mínimo 6 caracteres. Armazenada com hash bcrypt.';
    saveBtn.textContent = 'Cadastrar Usuário';
    modalBackdrop.classList.add('open');
  }

  function openEditModal(u) {
    clearFormError();
    userForm.reset();
    userIdInput.value = u.id;
    nomeInput.value = u.nome;
    emailInput.value = u.email;
    modalTitle.textContent = `Editar Usuário #${u.id}`;
    senhaLabel.textContent = 'Nova Senha (opcional)';
    senhaHint.textContent = 'Deixe em branco para manter a senha atual.';
    saveBtn.textContent = 'Salvar Alterações';
    modalBackdrop.classList.add('open');
  }

  function closeModal() {
    modalBackdrop.classList.remove('open');
  }

  document.getElementById('btnNewUser').addEventListener('click', openCreateModal);
  document.getElementById('closeUserModal').addEventListener('click', closeModal);
  document.getElementById('cancelUserModal').addEventListener('click', closeModal);

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadUsers(searchInput.value.trim());
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    loadUsers('');
  });

  tableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const u = currentUsers.find((item) => item.id === id);
    if (!u) return;

    if (btn.dataset.action === 'edit') {
      openEditModal(u);
      return;
    }

    if (btn.dataset.action === 'delete') {
      const confirmed = await confirmAction({
        title: 'Excluir Usuário',
        message: `Deseja realmente excluir o usuário "${u.nome}"?`,
        confirmText: 'Excluir',
        danger: true
      });
      if (!confirmed) return;

      try {
        const res = await apiRequest(`/api/usuarios/${id}`, { method: 'DELETE' });
        showToast(res.mensagem);
        loadUsers(searchInput.value.trim());
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  userForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormError();

    const isEditing = Boolean(userIdInput.value);
    const nome = nomeInput.value.trim();
    const email = emailInput.value.trim();
    const senha = senhaInput.value;

    if (nome.length < 3) {
      showFormError('Informe o nome completo (mínimo 3 caracteres).');
      return;
    }
    if (!email.includes('@')) {
      showFormError('Informe um e-mail válido.');
      return;
    }
    if (!isEditing && senha.length < 6) {
      showFormError('A senha deve possuir no mínimo 6 caracteres.');
      return;
    }
    if (isEditing && senha && senha.length < 6) {
      showFormError('A nova senha deve possuir no mínimo 6 caracteres.');
      return;
    }

    saveBtn.disabled = true;
    try {
      if (isEditing) {
        const payload = { nome, email };
        if (senha) payload.senha = senha;
        const res = await apiRequest(`/api/usuarios/${userIdInput.value}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast(res.mensagem);
      } else {
        const res = await apiRequest('/api/usuarios', {
          method: 'POST',
          body: JSON.stringify({ nome, email, senha })
        });
        showToast(res.mensagem);
      }
      closeModal();
      loadUsers(searchInput.value.trim());
    } catch (err) {
      showFormError(err.message);
    } finally {
      saveBtn.disabled = false;
    }
  });

  loadUsers();
});
