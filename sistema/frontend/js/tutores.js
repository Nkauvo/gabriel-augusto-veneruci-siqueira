document.addEventListener('DOMContentLoaded', async () => {
  const usuario = await initProtectedLayout({
    activePage: 'tutores',
    pageTitle: 'Gerenciamento de Tutores',
    pageSubtitle: 'Cadastro, pesquisa e edição de tutores com proteção de CPF'
  });
  if (!usuario) return;

  const tableBody = document.getElementById('tutoresTableBody');
  const countBadge = document.getElementById('tutoresCountBadge');
  const searchForm = document.getElementById('tutorSearchForm');
  const searchInput = document.getElementById('tutorSearchInput');
  const clearSearchBtn = document.getElementById('btnClearSearchTutores');

  const modalBackdrop = document.getElementById('tutorModalBackdrop');
  const modalTitle = document.getElementById('tutorModalTitle');
  const tutorForm = document.getElementById('tutorForm');
  const formError = document.getElementById('tutorFormError');
  const tutorIdInput = document.getElementById('tutorId');
  const nomeInput = document.getElementById('tutorNome');
  const cpfInput = document.getElementById('tutorCpf');
  const cpfHint = document.getElementById('tutorCpfHint');
  const telefoneInput = document.getElementById('tutorTelefone');
  const emailInput = document.getElementById('tutorEmail');
  const enderecoInput = document.getElementById('tutorEndereco');
  const saveBtn = document.getElementById('saveTutorBtn');

  let currentTutores = [];

  function showFormError(msg) {
    formError.textContent = msg;
    formError.classList.add('show');
  }

  function clearFormError() {
    formError.textContent = '';
    formError.classList.remove('show');
  }

  cpfInput.addEventListener('input', () => {
    if (!cpfInput.disabled) {
      cpfInput.value = formatCPFInput(cpfInput.value);
    }
  });

  telefoneInput.addEventListener('input', () => {
    telefoneInput.value = formatPhoneInput(telefoneInput.value);
  });

  async function loadTutores(busca = '') {
    try {
      const query = busca ? `?busca=${encodeURIComponent(busca)}` : '';
      const data = await apiRequest(`/api/tutores${query}`);
      currentTutores = data.tutores || [];
      countBadge.textContent = `${currentTutores.length} registro(s)`;

      if (!currentTutores.length) {
        tableBody.innerHTML = '<tr><td colspan="8" class="empty-state">Nenhum tutor encontrado para os critérios informados.</td></tr>';
        return;
      }

      tableBody.innerHTML = currentTutores
        .map((t) => `
          <tr>
            <td>#${t.id}</td>
            <td><strong>${escapeHtml(t.nome)}</strong></td>
            <td><span class="badge badge-gray">${escapeHtml(t.cpf_mascarado)}</span></td>
            <td>${escapeHtml(t.telefone)}</td>
            <td>${escapeHtml(t.email)}</td>
            <td>${escapeHtml(t.endereco)}</td>
            <td><span class="badge badge-teal">${t.total_pets ?? 0}</span></td>
            <td>
              <div class="actions-cell">
                <button type="button" class="btn btn-info btn-sm" data-action="edit" data-id="${t.id}">Editar</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-action="delete" data-id="${t.id}">Excluir</button>
              </div>
            </td>
          </tr>
        `)
        .join('');
    } catch (err) {
      showToast(err.message || 'Erro ao carregar tutores.', 'error');
    }
  }

  function openCreateModal() {
    clearFormError();
    tutorForm.reset();
    tutorIdInput.value = '';
    modalTitle.textContent = 'Cadastrar Novo Tutor';
    saveBtn.textContent = 'Cadastrar Tutor';
    cpfInput.disabled = false;
    cpfInput.readOnly = false;
    cpfInput.value = '';
    cpfHint.textContent = 'Informe os 11 dígitos. O CPF será criptografado no banco (LGPD).';
    modalBackdrop.classList.add('open');
    nomeInput.focus();
  }

  function openEditModal(tutor) {
    clearFormError();
    tutorIdInput.value = tutor.id;
    nomeInput.value = tutor.nome;
    cpfInput.value = tutor.cpf_mascarado;
    cpfInput.disabled = true;
    cpfInput.readOnly = true;
    cpfHint.textContent = 'Regra de segurança: o CPF não pode ser alterado após o cadastro.';
    telefoneInput.value = tutor.telefone;
    emailInput.value = tutor.email;
    enderecoInput.value = tutor.endereco;

    modalTitle.textContent = `Editar Tutor #${tutor.id}`;
    saveBtn.textContent = 'Salvar Alterações';
    modalBackdrop.classList.add('open');
    nomeInput.focus();
  }

  function closeModal() {
    modalBackdrop.classList.remove('open');
  }

  document.getElementById('btnNewTutor').addEventListener('click', openCreateModal);
  document.getElementById('closeTutorModal').addEventListener('click', closeModal);
  document.getElementById('cancelTutorModal').addEventListener('click', closeModal);

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadTutores(searchInput.value.trim());
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    loadTutores('');
  });

  tableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const tutor = currentTutores.find((item) => item.id === id);
    if (!tutor) return;

    if (btn.dataset.action === 'edit') {
      openEditModal(tutor);
      return;
    }

    if (btn.dataset.action === 'delete') {
      const confirmed = await confirmAction({
        title: 'Excluir Tutor',
        message: `Deseja realmente excluir o tutor "${tutor.nome}"?`,
        confirmText: 'Excluir',
        danger: true
      });
      if (!confirmed) return;

      try {
        const res = await apiRequest(`/api/tutores/${id}`, { method: 'DELETE' });
        showToast(res.mensagem);
        loadTutores(searchInput.value.trim());
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  tutorForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormError();

    const isEditing = Boolean(tutorIdInput.value);
    const nome = nomeInput.value.trim();
    const cpf = cpfInput.value.trim();
    const telefone = telefoneInput.value.trim();
    const email = emailInput.value.trim();
    const endereco = enderecoInput.value.trim();

    if (nome.length < 3) {
      showFormError('Informe o nome completo do tutor (mínimo 3 caracteres).');
      return;
    }
    if (!isEditing && !isValidCPFClient(cpf)) {
      showFormError('CPF inválido. Verifique os dígitos informados.');
      return;
    }
    if (telefone.replace(/\D/g, '').length < 10) {
      showFormError('Informe um telefone válido com DDD.');
      return;
    }
    if (!email.includes('@')) {
      showFormError('Informe um e-mail válido.');
      return;
    }
    if (endereco.length < 5) {
      showFormError('Informe o endereço completo do tutor.');
      return;
    }

    if (isEditing) {
      const confirmed = await confirmAction({
        title: 'Confirmar Edição',
        message: `Salvar as alterações no cadastro do tutor "${nome}" (preservando o CPF)?`,
        confirmText: 'Salvar'
      });
      if (!confirmed) return;
    }

    saveBtn.disabled = true;
    try {
      if (isEditing) {
        const res = await apiRequest(`/api/tutores/${tutorIdInput.value}`, {
          method: 'PUT',
          body: JSON.stringify({ nome, telefone, email, endereco })
        });
        showToast(res.mensagem);
      } else {
        const res = await apiRequest('/api/tutores', {
          method: 'POST',
          body: JSON.stringify({ nome, cpf, telefone, email, endereco })
        });
        showToast(res.mensagem);
      }
      closeModal();
      loadTutores(searchInput.value.trim());
    } catch (err) {
      showFormError(err.message);
    } finally {
      saveBtn.disabled = false;
    }
  });

  loadTutores();
});
