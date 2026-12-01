document.addEventListener('DOMContentLoaded', async () => {
  let tutor;
  try {
    const data = await apiRequest('/api/portal/me');
    tutor = data.tutor;
  } catch {
    window.location.href = '/';
    return;
  }

  if (!tutor) {
    window.location.href = '/';
    return;
  }

  const sidebar = document.getElementById('tutorSidebar');
  const overlay = document.getElementById('tutorSidebarOverlay');
  const navButtons = document.querySelectorAll('.tutor-nav-btn');
  const sections = document.querySelectorAll('.tutor-section');

  const statMyPets = document.getElementById('statMyPets');
  const statMyFutureAg = document.getElementById('statMyFutureAg');
  const statMyTotalAg = document.getElementById('statMyTotalAg');

  // Agendamentos
  const agTableBody = document.getElementById('tutorAgTableBody');
  const agCountBadge = document.getElementById('tutorAgCountBadge');
  const agSearchForm = document.getElementById('tutorAgSearchForm');
  const agSearchInput = document.getElementById('tutorAgSearchInput');
  const clearAgSearchBtn = document.getElementById('btnClearTutorAgSearch');

  // Modal Novo Agendamento
  const agModalBackdrop = document.getElementById('tutorAgModalBackdrop');
  const agForm = document.getElementById('tutorAgForm');
  const agFormError = document.getElementById('tutorAgFormError');
  const agPetSelect = document.getElementById('tutorAgPetSelect');
  const agDataInput = document.getElementById('tutorAgData');
  const agHorarioInput = document.getElementById('tutorAgHorario');
  const agTipoInput = document.getElementById('tutorAgTipo');
  const agObsInput = document.getElementById('tutorAgObservacoes');
  const saveAgBtn = document.getElementById('saveTutorAgBtn');

  // Modal Reagendar
  const rescheduleBackdrop = document.getElementById('tutorRescheduleBackdrop');
  const rescheduleForm = document.getElementById('tutorRescheduleForm');
  const rescheduleError = document.getElementById('tutorRescheduleError');
  const rescheduleIdInput = document.getElementById('tutorRescheduleId');
  const rescheduleSummary = document.getElementById('tutorRescheduleSummary');
  const rescheduleDateInput = document.getElementById('tutorRescheduleDate');
  const saveRescheduleBtn = document.getElementById('saveTutorRescheduleBtn');

  // Modal Detalhes
  const detailsBackdrop = document.getElementById('tutorDetailsBackdrop');
  const detailsBody = document.getElementById('tutorDetailsBody');

  // Pets
  const petsTableBody = document.getElementById('tutorPetsTableBody');
  const petsCountBadge = document.getElementById('tutorPetsCountBadge');
  const petSearchForm = document.getElementById('tutorPetSearchForm');
  const petSearchInput = document.getElementById('tutorPetSearchInput');
  const clearPetSearchBtn = document.getElementById('btnClearTutorPetSearch');

  // Modal Pet
  const petModalBackdrop = document.getElementById('tutorPetModalBackdrop');
  const petModalTitle = document.getElementById('tutorPetModalTitle');
  const petForm = document.getElementById('tutorPetForm');
  const petFormError = document.getElementById('tutorPetFormError');
  const petIdInput = document.getElementById('tutorPetId');
  const petNomeInput = document.getElementById('tPetNome');
  const petEspecieInput = document.getElementById('tPetEspecie');
  const petRacaInput = document.getElementById('tPetRaca');
  const petSexoInput = document.getElementById('tPetSexo');
  const petIdadeInput = document.getElementById('tPetIdade');
  const petNascimentoInput = document.getElementById('tPetNascimento');
  const petPesoInput = document.getElementById('tPetPeso');
  const savePetBtn = document.getElementById('saveTutorPetBtn');

  // Perfil
  const profileForm = document.getElementById('tutorProfileForm');
  const profileError = document.getElementById('tutorProfileError');
  const profileSuccess = document.getElementById('tutorProfileSuccess');
  const profNomeInput = document.getElementById('profNome');
  const profCpfInput = document.getElementById('profCpf');
  const profEmailInput = document.getElementById('profEmail');
  const profTelefoneInput = document.getElementById('profTelefone');
  const profSenhaInput = document.getElementById('profSenha');
  const profEnderecoInput = document.getElementById('profEndereco');
  const saveProfileBtn = document.getElementById('saveProfileBtn');

  let myPets = [];
  let myAgendamentos = [];
  let reopenAgModalAfterPet = false;

  function renderTutorIdentity(currentTutor) {
    const initials = String(currentTutor.nome || 'T')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
    document.getElementById('tutorAvatar').textContent = initials || 'T';
    document.getElementById('sidebarTutorName').textContent = currentTutor.nome;
    document.getElementById('sidebarTutorEmail').textContent = currentTutor.email;
    document.getElementById('topbarTutorName').textContent = currentTutor.nome;

    profNomeInput.value = currentTutor.nome || '';
    profCpfInput.value = currentTutor.cpf_mascarado || '';
    profEmailInput.value = currentTutor.email || '';
    profTelefoneInput.value = currentTutor.telefone || '';
    profEnderecoInput.value = currentTutor.endereco || '';
  }

  function showAlert(el, msg) {
    el.textContent = msg;
    el.classList.add('show');
  }

  function clearAlert(el) {
    el.textContent = '';
    el.classList.remove('show');
  }

  function switchSection(sectionKey) {
    navButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.section === sectionKey);
    });
    sections.forEach((sec) => {
      sec.style.display = sec.id === `section-${sectionKey}` ? 'block' : 'none';
    });
    sidebar.classList.remove('open');
    overlay.classList.remove('open');
  }

  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchSection(btn.dataset.section));
  });

  document.getElementById('btnTutorMobileMenu').addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('open');
  });

  overlay.addEventListener('click', () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('open');
  });

  document.getElementById('btnTutorLogout').addEventListener('click', async () => {
    const confirmed = await confirmAction({
      title: 'Sair da Conta',
      message: 'Deseja encerrar sua sessão no Portal do Tutor?',
      confirmText: 'Sair',
      danger: true
    });
    if (!confirmed) return;

    try {
      await apiRequest('/api/portal/logout', { method: 'POST' });
    } catch {
      // prossegue redirecionando
    }
    window.location.href = '/';
  });

  function updateStats() {
    const todayIso = new Date().toISOString().slice(0, 10);
    statMyPets.textContent = myPets.length;
    statMyTotalAg.textContent = myAgendamentos.length;
    statMyFutureAg.textContent = myAgendamentos.filter(
      (ag) => ag.data_agendamento >= todayIso
    ).length;
  }

  function populatePetSelect(preselectedPetId = '') {
    if (!myPets.length) {
      agPetSelect.innerHTML = '<option value="">Você ainda não possui pets cadastrados</option>';
      return;
    }
    agPetSelect.innerHTML =
      '<option value="">Selecione o pet...</option>' +
      myPets
        .map(
          (p) =>
            `<option value="${p.id}">${escapeHtml(p.nome)} (${escapeHtml(p.especie)} - ${escapeHtml(p.raca)})</option>`
        )
        .join('');
    if (preselectedPetId) {
      agPetSelect.value = String(preselectedPetId);
    }
  }

  async function loadPets(busca = '') {
    try {
      const query = busca ? `?busca=${encodeURIComponent(busca)}` : '';
      const data = await apiRequest(`/api/portal/pets${query}`);
      const list = data.pets || [];
      if (!busca) {
        myPets = list;
        updateStats();
        populatePetSelect();
      }
      petsCountBadge.textContent = `${list.length} pet(s)`;

      if (!list.length) {
        petsTableBody.innerHTML =
          '<tr><td colspan="6" class="empty-state">Nenhum pet cadastrado ainda. Clique em "Cadastrar Meu Pet" para adicionar.</td></tr>';
        return;
      }

      petsTableBody.innerHTML = list
        .map(
          (p) => `
            <tr>
              <td><strong>${escapeHtml(p.nome)}</strong></td>
              <td><span class="badge badge-blue">${escapeHtml(p.especie)}</span> ${escapeHtml(p.raca)}</td>
              <td>${escapeHtml(p.idade)}</td>
              <td>${escapeHtml(p.sexo)}</td>
              <td>${Number(p.peso).toFixed(2)} kg</td>
              <td>
                <div class="actions-cell">
                  <button type="button" class="btn btn-primary btn-sm" data-pet-action="schedule" data-id="${p.id}">Agendar</button>
                  <button type="button" class="btn btn-info btn-sm" data-pet-action="edit" data-id="${p.id}">Editar</button>
                  <button type="button" class="btn btn-danger-outline btn-sm" data-pet-action="delete" data-id="${p.id}">Excluir</button>
                </div>
              </td>
            </tr>
          `
        )
        .join('');
    } catch (err) {
      showToast(err.message || 'Erro ao carregar seus pets.', 'error');
    }
  }

  async function loadAgendamentos(busca = '') {
    try {
      const query = busca ? `?busca=${encodeURIComponent(busca)}` : '';
      const data = await apiRequest(`/api/portal/agendamentos${query}`);
      const list = data.agendamentos || [];
      if (!busca) {
        myAgendamentos = list;
        updateStats();
      }
      agCountBadge.textContent = `${list.length} agendamento(s)`;

      if (!list.length) {
        agTableBody.innerHTML =
          '<tr><td colspan="5" class="empty-state">Nenhum agendamento encontrado. Clique em "Novo Agendamento" para marcar uma consulta.</td></tr>';
        return;
      }

      agTableBody.innerHTML = list
        .map(
          (ag) => `
            <tr>
              <td>
                <strong>${formatDateBR(ag.data_agendamento)}</strong><br/>
                <span class="badge badge-gray">${escapeHtml(ag.horario)}</span>
              </td>
              <td><span class="badge badge-teal">${escapeHtml(ag.tipo_atendimento)}</span></td>
              <td>
                <strong>${escapeHtml(ag.pet.nome)}</strong> (${escapeHtml(ag.pet.especie)})<br/>
                <span style="font-size:0.82rem; color:var(--vet-text-muted);">
                  ${escapeHtml(ag.pet.raca)} • ${escapeHtml(ag.pet.idade)} • ${Number(ag.pet.peso).toFixed(2)} kg
                </span>
              </td>
              <td style="max-width: 240px; font-size:0.88rem; color:var(--vet-text-muted);">
                ${escapeHtml(ag.observacoes || 'Sem observações')}
              </td>
              <td>
                <div class="actions-cell">
                  <button type="button" class="btn btn-secondary btn-sm" data-ag-action="details" data-id="${ag.id}">Detalhes</button>
                  <button type="button" class="btn btn-warning btn-sm" data-ag-action="reschedule" data-id="${ag.id}">Reagendar</button>
                  <button type="button" class="btn btn-danger-outline btn-sm" data-ag-action="delete" data-id="${ag.id}">Cancelar</button>
                </div>
              </td>
            </tr>
          `
        )
        .join('');
    } catch (err) {
      showToast(err.message || 'Erro ao carregar seus agendamentos.', 'error');
    }
  }

  function openNewAgModal(preselectedPetId = '') {
    clearAlert(agFormError);
    agForm.reset();
    populatePetSelect(preselectedPetId);
    const todayIso = new Date().toISOString().slice(0, 10);
    agDataInput.min = todayIso;
    agModalBackdrop.classList.add('open');
  }

  function closeNewAgModal() {
    agModalBackdrop.classList.remove('open');
  }

  function openPetModal(pet = null) {
    clearAlert(petFormError);
    petForm.reset();
    if (pet) {
      petIdInput.value = pet.id;
      petNomeInput.value = pet.nome;
      petEspecieInput.value = pet.especie;
      petRacaInput.value = pet.raca;
      petSexoInput.value = pet.sexo;
      petIdadeInput.value = pet.idade;
      petPesoInput.value = pet.peso;
      petModalTitle.textContent = `Editar Pet: ${pet.nome}`;
      savePetBtn.textContent = 'Salvar Alterações';
    } else {
      petIdInput.value = '';
      petModalTitle.textContent = 'Cadastrar Meu Pet';
      savePetBtn.textContent = 'Salvar Pet';
    }
    petModalBackdrop.classList.add('open');
  }

  function closePetModal() {
    petModalBackdrop.classList.remove('open');
    reopenAgModalAfterPet = false;
  }

  // Cálculo automático de idade pela data de nascimento
  petNascimentoInput.addEventListener('change', () => {
    const val = petNascimentoInput.value;
    if (!val) return;
    const birth = new Date(`${val}T00:00:00`);
    const now = new Date();
    if (Number.isNaN(birth.getTime()) || birth > now) return;

    let months =
      (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
    if (now.getDate() < birth.getDate()) months -= 1;
    if (months < 0) months = 0;

    if (months < 12) {
      petIdadeInput.value = `${Math.max(1, months)} ${months === 1 ? 'mês' : 'meses'}`;
    } else {
      const years = Math.floor(months / 12);
      const rem = months % 12;
      petIdadeInput.value =
        rem > 0
          ? `${years} ${years === 1 ? 'ano' : 'anos'} e ${rem} ${rem === 1 ? 'mês' : 'meses'}`
          : `${years} ${years === 1 ? 'ano' : 'anos'}`;
    }
  });

  document.getElementById('btnNewTutorAg').addEventListener('click', () => openNewAgModal());
  document.getElementById('closeTutorAgModal').addEventListener('click', closeNewAgModal);
  document.getElementById('cancelTutorAgModal').addEventListener('click', closeNewAgModal);

  document.getElementById('btnQuickNewPet').addEventListener('click', () => openPetModal());
  document.getElementById('btnNewTutorPet').addEventListener('click', () => openPetModal());
  document.getElementById('closeTutorPetModal').addEventListener('click', closePetModal);
  document.getElementById('cancelTutorPetModal').addEventListener('click', closePetModal);

  document.getElementById('inlineAddPetLink').addEventListener('click', () => {
    closeNewAgModal();
    reopenAgModalAfterPet = true;
    openPetModal();
  });

  document.getElementById('closeTutorRescheduleModal').addEventListener('click', () => {
    rescheduleBackdrop.classList.remove('open');
  });
  document.getElementById('cancelTutorRescheduleModal').addEventListener('click', () => {
    rescheduleBackdrop.classList.remove('open');
  });
  document.getElementById('closeTutorDetailsModal').addEventListener('click', () => {
    detailsBackdrop.classList.remove('open');
  });
  document.getElementById('okTutorDetailsModal').addEventListener('click', () => {
    detailsBackdrop.classList.remove('open');
  });

  // Pesquisas
  agSearchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadAgendamentos(agSearchInput.value.trim());
  });
  clearAgSearchBtn.addEventListener('click', () => {
    agSearchInput.value = '';
    loadAgendamentos('');
  });

  petSearchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadPets(petSearchInput.value.trim());
  });
  clearPetSearchBtn.addEventListener('click', () => {
    petSearchInput.value = '';
    loadPets('');
  });

  // Ações da tabela de agendamentos
  agTableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-ag-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const ag = myAgendamentos.find((item) => item.id === id) ||
      (await apiRequest('/api/portal/agendamentos').then((d) => d.agendamentos.find((i) => i.id === id)));
    if (!ag) return;

    if (btn.dataset.agAction === 'details') {
      detailsBody.innerHTML = `
        <div class="detail-sections">
          <div class="detail-box">
            <h4>Consulta (#${ag.id})</h4>
            <div class="detail-grid">
              <div class="detail-item"><strong>Data</strong>${formatDateBR(ag.data_agendamento)}</div>
              <div class="detail-item"><strong>Horário</strong>${escapeHtml(ag.horario)}</div>
              <div class="detail-item"><strong>Atendimento</strong>${escapeHtml(ag.tipo_atendimento)}</div>
              <div class="detail-item"><strong>Observações</strong>${escapeHtml(ag.observacoes || 'Sem observações')}</div>
            </div>
          </div>
          <div class="detail-box">
            <h4>Dados do Pet</h4>
            <div class="detail-grid">
              <div class="detail-item"><strong>Nome</strong>${escapeHtml(ag.pet.nome)}</div>
              <div class="detail-item"><strong>Espécie / Raça</strong>${escapeHtml(ag.pet.especie)} • ${escapeHtml(ag.pet.raca)}</div>
              <div class="detail-item"><strong>Idade / Sexo</strong>${escapeHtml(ag.pet.idade)} • ${escapeHtml(ag.pet.sexo)}</div>
              <div class="detail-item"><strong>Peso</strong>${Number(ag.pet.peso).toFixed(2)} kg</div>
            </div>
          </div>
        </div>
      `;
      detailsBackdrop.classList.add('open');
      return;
    }

    if (btn.dataset.agAction === 'reschedule') {
      clearAlert(rescheduleError);
      rescheduleIdInput.value = ag.id;
      rescheduleDateInput.value = ag.data_agendamento;
      rescheduleDateInput.min = new Date().toISOString().slice(0, 10);
      rescheduleSummary.innerHTML = `
        <h4>Agendamento #${ag.id}</h4>
        <div class="detail-grid">
          <div class="detail-item"><strong>Pet</strong>${escapeHtml(ag.pet.nome)}</div>
          <div class="detail-item"><strong>Atendimento</strong>${escapeHtml(ag.tipo_atendimento)}</div>
          <div class="detail-item"><strong>Data Atual</strong>${formatDateBR(ag.data_agendamento)}</div>
          <div class="detail-item"><strong>Horário</strong>${escapeHtml(ag.horario)}</div>
        </div>
      `;
      rescheduleBackdrop.classList.add('open');
      return;
    }

    if (btn.dataset.agAction === 'delete') {
      const confirmed = await confirmAction({
        title: 'Cancelar Agendamento',
        message: `Deseja cancelar o agendamento de "${ag.pet.nome}" em ${formatDateBR(ag.data_agendamento)} às ${ag.horario}?`,
        confirmText: 'Cancelar Agendamento',
        danger: true
      });
      if (!confirmed) return;

      try {
        const res = await apiRequest(`/api/portal/agendamentos/${id}`, { method: 'DELETE' });
        showToast(res.mensagem);
        loadAgendamentos(agSearchInput.value.trim());
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  // Ações da tabela de pets
  petsTableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-pet-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const pet = myPets.find((p) => p.id === id);
    if (!pet) return;

    if (btn.dataset.petAction === 'schedule') {
      switchSection('agendamentos');
      openNewAgModal(pet.id);
      return;
    }

    if (btn.dataset.petAction === 'edit') {
      openPetModal(pet);
      return;
    }

    if (btn.dataset.petAction === 'delete') {
      const confirmed = await confirmAction({
        title: 'Excluir Pet',
        message: `Deseja remover "${pet.nome}" da sua conta?`,
        confirmText: 'Excluir',
        danger: true
      });
      if (!confirmed) return;

      try {
        const res = await apiRequest(`/api/portal/pets/${id}`, { method: 'DELETE' });
        showToast(res.mensagem);
        await loadPets(petSearchInput.value.trim());
        if (petSearchInput.value.trim()) await loadPets('');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  // Submit Novo Agendamento
  agForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert(agFormError);

    const petId = Number(agPetSelect.value);
    const dataAgendamento = agDataInput.value;
    const horario = agHorarioInput.value;
    const tipoAtendimento = agTipoInput.value;
    const observacoes = agObsInput.value.trim();

    if (!petId) {
      showAlert(agFormError, 'Selecione um pet da sua conta (ou cadastre um primeiro).');
      return;
    }
    if (!dataAgendamento || !horario || !tipoAtendimento) {
      showAlert(agFormError, 'Preencha data, horário e tipo de atendimento.');
      return;
    }

    saveAgBtn.disabled = true;
    try {
      const res = await apiRequest('/api/portal/agendamentos', {
        method: 'POST',
        body: JSON.stringify({
          pet_id: petId,
          data_agendamento: dataAgendamento,
          horario,
          tipo_atendimento: tipoAtendimento,
          observacoes
        })
      });
      showToast(res.mensagem);
      closeNewAgModal();
      await loadAgendamentos(agSearchInput.value.trim());
      if (agSearchInput.value.trim()) await loadAgendamentos('');
    } catch (err) {
      showAlert(agFormError, err.message);
    } finally {
      saveAgBtn.disabled = false;
    }
  });

  // Submit Reagendamento
  rescheduleForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert(rescheduleError);

    const id = rescheduleIdInput.value;
    const novaData = rescheduleDateInput.value;
    if (!novaData) {
      showAlert(rescheduleError, 'Informe a nova data do agendamento.');
      return;
    }

    saveRescheduleBtn.disabled = true;
    try {
      const res = await apiRequest(`/api/portal/agendamentos/${id}/data`, {
        method: 'PATCH',
        body: JSON.stringify({ data_agendamento: novaData })
      });
      showToast(res.mensagem);
      rescheduleBackdrop.classList.remove('open');
      await loadAgendamentos(agSearchInput.value.trim());
      if (agSearchInput.value.trim()) await loadAgendamentos('');
    } catch (err) {
      showAlert(rescheduleError, err.message);
    } finally {
      saveRescheduleBtn.disabled = false;
    }
  });

  // Submit Cadastro / Edição de Pet
  petForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert(petFormError);

    const nome = petNomeInput.value.trim();
    const especie = petEspecieInput.value.trim();
    const raca = petRacaInput.value.trim();
    const sexo = petSexoInput.value;
    const idade = petIdadeInput.value.trim();
    const peso = Number(petPesoInput.value);

    if (!nome || nome.length < 2) {
      showAlert(petFormError, 'Informe o nome do pet (mínimo 2 caracteres).');
      return;
    }
    if (!especie || !raca || !sexo || !idade) {
      showAlert(petFormError, 'Preencha todos os campos obrigatórios do pet.');
      return;
    }
    if (!Number.isFinite(peso) || peso <= 0) {
      showAlert(petFormError, 'Informe um peso válido maior que zero.');
      return;
    }

    const editingId = petIdInput.value;
    const shouldReopenAg = reopenAgModalAfterPet;
    savePetBtn.disabled = true;

    try {
      const payload = { nome, especie, raca, sexo, idade, peso };
      const res = editingId
        ? await apiRequest(`/api/portal/pets/${editingId}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
          })
        : await apiRequest('/api/portal/pets', {
            method: 'POST',
            body: JSON.stringify(payload)
          });

      showToast(res.mensagem);
      closePetModal();
      await loadPets('');
      await loadAgendamentos(agSearchInput.value.trim());

      if (shouldReopenAg && res.pet && res.pet.id) {
        openNewAgModal(res.pet.id);
      }
    } catch (err) {
      showAlert(petFormError, err.message);
    } finally {
      savePetBtn.disabled = false;
    }
  });

  // Perfil do Tutor
  profTelefoneInput.addEventListener('input', (e) => {
    e.target.value = formatPhoneInput(e.target.value);
  });

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert(profileError);
    clearAlert(profileSuccess);

    const nome = profNomeInput.value.trim();
    const telefone = profTelefoneInput.value.trim();
    const endereco = profEnderecoInput.value.trim();
    const senha = profSenhaInput.value;

    if (!nome || nome.length < 3) {
      showAlert(profileError, 'Informe seu nome completo (mínimo 3 caracteres).');
      return;
    }
    const phoneDigits = telefone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      showAlert(profileError, 'Telefone inválido. Informe DDD e número.');
      return;
    }
    if (!endereco || endereco.length < 5) {
      showAlert(profileError, 'Informe seu endereço completo.');
      return;
    }
    if (senha && senha.length < 6) {
      showAlert(profileError, 'A nova senha deve possuir no mínimo 6 caracteres.');
      return;
    }

    saveProfileBtn.disabled = true;
    try {
      const body = { nome, telefone, endereco };
      if (senha) body.senha = senha;
      const res = await apiRequest('/api/portal/me', {
        method: 'PUT',
        body: JSON.stringify(body)
      });
      tutor = res.tutor;
      renderTutorIdentity(tutor);
      profSenhaInput.value = '';
      showAlert(profileSuccess, res.mensagem);
      showToast(res.mensagem);
    } catch (err) {
      showAlert(profileError, err.message);
    } finally {
      saveProfileBtn.disabled = false;
    }
  });

  renderTutorIdentity(tutor);
  await Promise.all([loadPets(), loadAgendamentos()]);
});
