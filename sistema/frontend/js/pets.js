document.addEventListener('DOMContentLoaded', async () => {
  const usuario = await initProtectedLayout({
    activePage: 'pets',
    pageTitle: 'Gerenciamento de Pets',
    pageSubtitle: 'Cadastro e edição de animais vinculados aos seus tutores'
  });
  if (!usuario) return;

  const tableBody = document.getElementById('petsTableBody');
  const countBadge = document.getElementById('petsCountBadge');
  const searchForm = document.getElementById('petSearchForm');
  const searchInput = document.getElementById('petSearchInput');
  const clearSearchBtn = document.getElementById('btnClearPetSearch');

  const modalBackdrop = document.getElementById('petModalBackdrop');
  const modalTitle = document.getElementById('petModalTitle');
  const petForm = document.getElementById('petForm');
  const formError = document.getElementById('petFormError');
  const petIdInput = document.getElementById('petId');
  const petTutorIdInput = document.getElementById('petTutorId');
  const tutorSearchInput = document.getElementById('petTutorSearchInput');
  const searchTutorBtn = document.getElementById('btnSearchTutorForPet');
  const tutorResultsEl = document.getElementById('petTutorResults');
  const selectedTutorBanner = document.getElementById('selectedTutorBanner');

  const nomeInput = document.getElementById('petNome');
  const especieInput = document.getElementById('petEspecie');
  const racaInput = document.getElementById('petRaca');
  const sexoInput = document.getElementById('petSexo');
  const idadeInput = document.getElementById('petIdade');
  const nascimentoInput = document.getElementById('petNascimento');
  const pesoInput = document.getElementById('petPeso');
  const saveBtn = document.getElementById('savePetBtn');

  let currentPets = [];

  function showFormError(msg) {
    formError.textContent = msg;
    formError.classList.add('show');
  }

  function clearFormError() {
    formError.textContent = '';
    formError.classList.remove('show');
  }

  function setSelectedTutor(tutor) {
    if (!tutor) {
      petTutorIdInput.value = '';
      selectedTutorBanner.style.display = 'none';
      selectedTutorBanner.innerHTML = '';
      return;
    }
    petTutorIdInput.value = tutor.id;
    selectedTutorBanner.style.display = 'flex';
    selectedTutorBanner.innerHTML = `
      <div>
        <strong>Tutor selecionado:</strong> ${escapeHtml(tutor.nome)} (${escapeHtml(tutor.telefone || '')})
      </div>
      <button type="button" class="btn btn-secondary btn-sm" id="clearSelectedTutorBtn">Trocar</button>
    `;
    document.getElementById('clearSelectedTutorBtn').addEventListener('click', () => {
      setSelectedTutor(null);
      tutorSearchInput.focus();
    });
  }

  async function searchTutorsForPet(term = '') {
    tutorResultsEl.innerHTML = '<span class="field-hint">Pesquisando tutores...</span>';
    try {
      const query = term ? `?busca=${encodeURIComponent(term)}` : '';
      const data = await apiRequest(`/api/tutores${query}`);
      const tutores = data.tutores || [];

      if (!tutores.length) {
        tutorResultsEl.innerHTML = '<span class="field-hint">Nenhum tutor encontrado com o termo informado.</span>';
        return;
      }

      tutorResultsEl.innerHTML = tutores
        .map((t) => `
          <div class="tutor-result-item">
            <div>
              <strong>${escapeHtml(t.nome)}</strong>
              <span>${escapeHtml(t.telefone)} • ${escapeHtml(t.email)}</span>
            </div>
            <button type="button" class="btn btn-primary btn-sm select-tutor-btn" data-tutor='${escapeHtml(JSON.stringify({ id: t.id, nome: t.nome, telefone: t.telefone }))}'>
              Selecionar
            </button>
          </div>
        `)
        .join('');
    } catch (err) {
      tutorResultsEl.innerHTML = `<span class="field-hint" style="color:var(--vet-danger);">${escapeHtml(err.message)}</span>`;
    }
  }

  tutorResultsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.select-tutor-btn');
    if (!btn) return;
    const tutor = JSON.parse(btn.dataset.tutor);
    setSelectedTutor(tutor);
    clearFormError();
  });

  searchTutorBtn.addEventListener('click', () => {
    searchTutorsForPet(tutorSearchInput.value.trim());
  });

  tutorSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      searchTutorsForPet(tutorSearchInput.value.trim());
    }
  });

  nascimentoInput.addEventListener('change', () => {
    if (!nascimentoInput.value) return;
    const birth = new Date(`${nascimentoInput.value}T00:00:00`);
    const now = new Date();
    if (Number.isNaN(birth.getTime()) || birth > now) return;

    let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
    if (now.getDate() < birth.getDate()) months -= 1;
    if (months < 1) {
      idadeInput.value = 'Menos de 1 mês';
    } else if (months < 12) {
      idadeInput.value = `${months} ${months === 1 ? 'mês' : 'meses'}`;
    } else {
      const years = Math.floor(months / 12);
      const remMonths = months % 12;
      idadeInput.value = remMonths
        ? `${years} ${years === 1 ? 'ano' : 'anos'} e ${remMonths} ${remMonths === 1 ? 'mês' : 'meses'}`
        : `${years} ${years === 1 ? 'ano' : 'anos'}`;
    }
  });

  async function loadPets(busca = '') {
    try {
      const query = busca ? `?busca=${encodeURIComponent(busca)}` : '';
      const data = await apiRequest(`/api/pets${query}`);
      currentPets = data.pets || [];
      countBadge.textContent = `${currentPets.length} registro(s)`;

      if (!currentPets.length) {
        tableBody.innerHTML = '<tr><td colspan="8" class="empty-state">Nenhum pet encontrado.</td></tr>';
        return;
      }

      tableBody.innerHTML = currentPets
        .map((p) => `
          <tr>
            <td>#${p.id}</td>
            <td><strong>${escapeHtml(p.nome)}</strong></td>
            <td><span class="badge badge-blue">${escapeHtml(p.especie)}</span> ${escapeHtml(p.raca)}</td>
            <td>${escapeHtml(p.idade)}</td>
            <td>${escapeHtml(p.sexo)}</td>
            <td>${Number(p.peso).toFixed(2)} kg</td>
            <td>
              <strong>${escapeHtml(p.tutor_nome)}</strong><br/>
              <span style="font-size:0.8rem; color:var(--vet-text-muted);">${escapeHtml(p.tutor_telefone)}</span>
            </td>
            <td>
              <div class="actions-cell">
                <button type="button" class="btn btn-info btn-sm" data-action="edit" data-id="${p.id}">Editar</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-action="delete" data-id="${p.id}">Excluir</button>
              </div>
            </td>
          </tr>
        `)
        .join('');
    } catch (err) {
      showToast(err.message || 'Erro ao carregar pets.', 'error');
    }
  }

  function openCreateModal() {
    clearFormError();
    petForm.reset();
    petIdInput.value = '';
    setSelectedTutor(null);
    tutorSearchInput.value = '';
    modalTitle.textContent = 'Cadastrar Novo Pet';
    saveBtn.textContent = 'Cadastrar Pet';
    modalBackdrop.classList.add('open');
    searchTutorsForPet('');
  }

  function openEditModal(pet) {
    clearFormError();
    petForm.reset();
    petIdInput.value = pet.id;
    nomeInput.value = pet.nome;
    especieInput.value = pet.especie;
    racaInput.value = pet.raca;
    sexoInput.value = pet.sexo;
    idadeInput.value = pet.idade;
    pesoInput.value = pet.peso;
    setSelectedTutor({
      id: pet.tutor_id,
      nome: pet.tutor_nome,
      telefone: pet.tutor_telefone
    });
    modalTitle.textContent = `Editar Pet #${pet.id}`;
    saveBtn.textContent = 'Salvar Alterações';
    modalBackdrop.classList.add('open');
    searchTutorsForPet('');
  }

  function closeModal() {
    modalBackdrop.classList.remove('open');
  }

  document.getElementById('btnNewPet').addEventListener('click', openCreateModal);
  document.getElementById('closePetModal').addEventListener('click', closeModal);
  document.getElementById('cancelPetModal').addEventListener('click', closeModal);

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadPets(searchInput.value.trim());
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    loadPets('');
  });

  tableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const pet = currentPets.find((item) => item.id === id);
    if (!pet) return;

    if (btn.dataset.action === 'edit') {
      openEditModal(pet);
      return;
    }

    if (btn.dataset.action === 'delete') {
      const confirmed = await confirmAction({
        title: 'Excluir Pet',
        message: `Deseja realmente excluir o pet "${pet.nome}"?`,
        confirmText: 'Excluir',
        danger: true
      });
      if (!confirmed) return;

      try {
        const res = await apiRequest(`/api/pets/${id}`, { method: 'DELETE' });
        showToast(res.mensagem);
        loadPets(searchInput.value.trim());
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  petForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormError();

    const tutorId = Number(petTutorIdInput.value);
    const nome = nomeInput.value.trim();
    const especie = especieInput.value.trim();
    const raca = racaInput.value.trim();
    const sexo = sexoInput.value;
    const idade = idadeInput.value.trim();
    const peso = Number(pesoInput.value);

    if (!tutorId) {
      showFormError('É obrigatório pesquisar e selecionar um tutor responsável antes de cadastrar o pet.');
      return;
    }
    if (!nome || nome.length < 2) {
      showFormError('Informe o nome do animal.');
      return;
    }
    if (!especie || !raca || !sexo || !idade) {
      showFormError('Preencha todos os campos obrigatórios do pet.');
      return;
    }
    if (!Number.isFinite(peso) || peso <= 0) {
      showFormError('Informe um peso válido maior que zero.');
      return;
    }

    const isEditing = Boolean(petIdInput.value);
    if (isEditing) {
      const confirmed = await confirmAction({
        title: 'Confirmar Edição',
        message: `Deseja salvar as alterações do pet "${nome}"?`,
        confirmText: 'Salvar'
      });
      if (!confirmed) return;
    }

    saveBtn.disabled = true;
    const payload = { tutor_id: tutorId, nome, especie, raca, sexo, idade, peso };

    try {
      if (isEditing) {
        const res = await apiRequest(`/api/pets/${petIdInput.value}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast(res.mensagem);
      } else {
        const res = await apiRequest('/api/pets', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast(res.mensagem);
      }
      closeModal();
      loadPets(searchInput.value.trim());
    } catch (err) {
      showFormError(err.message);
    } finally {
      saveBtn.disabled = false;
    }
  });

  loadPets();
});
