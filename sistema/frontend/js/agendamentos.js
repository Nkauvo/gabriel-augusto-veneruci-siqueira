document.addEventListener('DOMContentLoaded', async () => {
  const usuario = await initProtectedLayout({
    activePage: 'agendamentos',
    pageTitle: 'Gerenciamento de Agendamentos',
    pageSubtitle: 'Agenda veterinária ordenada por proximidade com dados completos de tutores e pets'
  });
  if (!usuario) return;

  const tableBody = document.getElementById('agendamentosTableBody');
  const countBadge = document.getElementById('agCountBadge');
  const searchForm = document.getElementById('agSearchForm');
  const searchInput = document.getElementById('agSearchInput');
  const clearSearchBtn = document.getElementById('btnClearAgSearch');

  // Modal Novo Agendamento
  const agModalBackdrop = document.getElementById('agModalBackdrop');
  const agForm = document.getElementById('agForm');
  const agFormError = document.getElementById('agFormError');
  const agTutorIdInput = document.getElementById('agTutorId');
  const agTutorSearchInput = document.getElementById('agTutorSearchInput');
  const btnSearchTutorForAg = document.getElementById('btnSearchTutorForAg');
  const agTutorResults = document.getElementById('agTutorResults');
  const agSelectedTutorBanner = document.getElementById('agSelectedTutorBanner');
  const agPetSelect = document.getElementById('agPetSelect');
  const agPetHint = document.getElementById('agPetHint');
  const agDataInput = document.getElementById('agData');
  const agHorarioInput = document.getElementById('agHorario');
  const agTipoInput = document.getElementById('agTipo');
  const agObservacoesInput = document.getElementById('agObservacoes');
  const saveAgBtn = document.getElementById('saveAgBtn');

  // Modal Reagendar Data
  const rescheduleBackdrop = document.getElementById('rescheduleBackdrop');
  const rescheduleForm = document.getElementById('rescheduleForm');
  const rescheduleError = document.getElementById('rescheduleError');
  const rescheduleIdInput = document.getElementById('rescheduleId');
  const rescheduleSummary = document.getElementById('rescheduleSummary');
  const rescheduleNewDateInput = document.getElementById('rescheduleNewDate');
  const saveRescheduleBtn = document.getElementById('saveRescheduleBtn');

  // Modal Detalhes
  const detailsBackdrop = document.getElementById('detailsBackdrop');
  const detailsModalBody = document.getElementById('detailsModalBody');

  let currentAgendamentos = [];

  function showAgError(msg) {
    agFormError.textContent = msg;
    agFormError.classList.add('show');
  }

  function clearAgError() {
    agFormError.textContent = '';
    agFormError.classList.remove('show');
  }

  async function loadPetsForTutor(tutorId) {
    agPetSelect.innerHTML = '<option value="">Carregando pets...</option>';
    agPetSelect.disabled = true;

    try {
      const data = await apiRequest(`/api/pets?tutor_id=${encodeURIComponent(tutorId)}`);
      const pets = data.pets || [];

      if (!pets.length) {
        agPetSelect.innerHTML = '<option value="">Este tutor não possui pets cadastrados</option>';
        agPetHint.innerHTML = 'Nenhum pet vinculado a este tutor. <a href="/pets.html" style="color:var(--vet-primary); text-decoration:underline;">Cadastrar pet primeiro</a>.';
        return;
      }

      agPetSelect.disabled = false;
      agPetHint.textContent = 'Selecione o pet pertencente ao tutor escolhido.';
      agPetSelect.innerHTML = '<option value="">Selecione o pet...</option>' + pets
        .map((p) => `<option value="${p.id}">${escapeHtml(p.nome)} (${escapeHtml(p.especie)} - ${escapeHtml(p.raca)}, ${escapeHtml(p.idade)}, ${Number(p.peso).toFixed(2)} kg)</option>`)
        .join('');
    } catch (err) {
      agPetSelect.innerHTML = '<option value="">Erro ao carregar pets</option>';
      showAgError(err.message);
    }
  }

  function setSelectedTutor(tutor) {
    if (!tutor) {
      agTutorIdInput.value = '';
      agSelectedTutorBanner.style.display = 'none';
      agSelectedTutorBanner.innerHTML = '';
      agPetSelect.disabled = true;
      agPetSelect.innerHTML = '<option value="">Selecione primeiro um tutor...</option>';
      return;
    }

    agTutorIdInput.value = tutor.id;
    agSelectedTutorBanner.style.display = 'flex';
    agSelectedTutorBanner.innerHTML = `
      <div>
        <strong>Tutor selecionado:</strong> ${escapeHtml(tutor.nome)} • ${escapeHtml(tutor.telefone)}
      </div>
      <button type="button" class="btn btn-secondary btn-sm" id="clearAgTutorBtn">Trocar</button>
    `;
    document.getElementById('clearAgTutorBtn').addEventListener('click', () => {
      setSelectedTutor(null);
      agTutorSearchInput.focus();
    });

    loadPetsForTutor(tutor.id);
  }

  async function searchTutorsForAg(term = '') {
    agTutorResults.innerHTML = '<span class="field-hint">Pesquisando tutores...</span>';
    try {
      const query = term ? `?busca=${encodeURIComponent(term)}` : '';
      const data = await apiRequest(`/api/tutores${query}`);
      const tutores = data.tutores || [];

      if (!tutores.length) {
        agTutorResults.innerHTML = '<span class="field-hint">Nenhum tutor encontrado.</span>';
        return;
      }

      agTutorResults.innerHTML = tutores
        .map((t) => `
          <div class="tutor-result-item">
            <div>
              <strong>${escapeHtml(t.nome)}</strong>
              <span>${escapeHtml(t.telefone)} • ${escapeHtml(t.email)}</span>
            </div>
            <button type="button" class="btn btn-primary btn-sm select-ag-tutor-btn" data-tutor='${escapeHtml(JSON.stringify({ id: t.id, nome: t.nome, telefone: t.telefone }))}'>
              Selecionar
            </button>
          </div>
        `)
        .join('');
    } catch (err) {
      agTutorResults.innerHTML = `<span class="field-hint" style="color:var(--vet-danger);">${escapeHtml(err.message)}</span>`;
    }
  }

  agTutorResults.addEventListener('click', (e) => {
    const btn = e.target.closest('.select-ag-tutor-btn');
    if (!btn) return;
    const tutor = JSON.parse(btn.dataset.tutor);
    setSelectedTutor(tutor);
    clearAgError();
  });

  btnSearchTutorForAg.addEventListener('click', () => {
    searchTutorsForAg(agTutorSearchInput.value.trim());
  });

  agTutorSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      searchTutorsForAg(agTutorSearchInput.value.trim());
    }
  });

  async function loadAgendamentos(busca = '') {
    try {
      const query = busca ? `?busca=${encodeURIComponent(busca)}` : '';
      const data = await apiRequest(`/api/agendamentos${query}`);
      currentAgendamentos = data.agendamentos || [];
      countBadge.textContent = `${currentAgendamentos.length} agendamento(s)`;

      if (!currentAgendamentos.length) {
        tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">Nenhum agendamento encontrado.</td></tr>';
        return;
      }

      tableBody.innerHTML = currentAgendamentos
        .map((ag) => `
          <tr>
            <td>
              <strong>${formatDateBR(ag.data_agendamento)}</strong><br/>
              <span class="badge badge-gray">${escapeHtml(ag.horario)}</span>
            </td>
            <td>
              <span class="badge badge-teal">${escapeHtml(ag.tipo_atendimento)}</span>
            </td>
            <td>
              <strong>${escapeHtml(ag.pet.nome)}</strong> (${escapeHtml(ag.pet.especie)})<br/>
              <span style="font-size:0.82rem; color:var(--vet-text-muted);">
                ${escapeHtml(ag.pet.raca)} • ${escapeHtml(ag.pet.idade)} • ${escapeHtml(ag.pet.sexo)} • ${Number(ag.pet.peso).toFixed(2)} kg
              </span>
            </td>
            <td>
              <strong>${escapeHtml(ag.tutor.nome)}</strong><br/>
              <span style="font-size:0.82rem; color:var(--vet-text-muted);">
                CPF: ${escapeHtml(ag.tutor.cpf_mascarado)} • ${escapeHtml(ag.tutor.telefone)}<br/>
                ${escapeHtml(ag.tutor.email)}
              </span>
            </td>
            <td style="max-width: 220px; font-size:0.88rem; color:var(--vet-text-muted);">
              ${escapeHtml(ag.observacoes || 'Sem observações')}
            </td>
            <td>
              <div class="actions-cell">
                <button type="button" class="btn btn-secondary btn-sm" data-action="details" data-id="${ag.id}">Detalhes</button>
                <button type="button" class="btn btn-warning btn-sm" data-action="reschedule" data-id="${ag.id}">Atualizar Data</button>
                <button type="button" class="btn btn-danger-outline btn-sm" data-action="delete" data-id="${ag.id}">Excluir</button>
              </div>
            </td>
          </tr>
        `)
        .join('');
    } catch (err) {
      showToast(err.message || 'Erro ao carregar agendamentos.', 'error');
    }
  }

  function openNewAgModal() {
    clearAgError();
    agForm.reset();
    setSelectedTutor(null);
    agTutorSearchInput.value = '';
    agModalBackdrop.classList.add('open');
    searchTutorsForAg('');
  }

  function closeNewAgModal() {
    agModalBackdrop.classList.remove('open');
  }

  function openRescheduleModal(ag) {
    rescheduleError.textContent = '';
    rescheduleError.classList.remove('show');
    rescheduleIdInput.value = ag.id;
    rescheduleNewDateInput.value = ag.data_agendamento;
    rescheduleSummary.innerHTML = `
      <h4>Dados Preservados do Agendamento #${ag.id}</h4>
      <div class="detail-grid">
        <div class="detail-item"><strong>Tutor</strong>${escapeHtml(ag.tutor.nome)}</div>
        <div class="detail-item"><strong>Pet</strong>${escapeHtml(ag.pet.nome)} (${escapeHtml(ag.pet.especie)})</div>
        <div class="detail-item"><strong>Data Atual</strong>${formatDateBR(ag.data_agendamento)}</div>
        <div class="detail-item"><strong>Horário</strong>${escapeHtml(ag.horario)}</div>
        <div class="detail-item"><strong>Atendimento</strong>${escapeHtml(ag.tipo_atendimento)}</div>
        <div class="detail-item"><strong>Observações</strong>${escapeHtml(ag.observacoes || 'Nenhuma')}</div>
      </div>
    `;
    rescheduleBackdrop.classList.add('open');
  }

  function closeRescheduleModal() {
    rescheduleBackdrop.classList.remove('open');
  }

  function openDetailsModal(ag) {
    detailsModalBody.innerHTML = `
      <div class="detail-sections">
        <div class="detail-box">
          <h4>Informações da Consulta (#${ag.id})</h4>
          <div class="detail-grid">
            <div class="detail-item"><strong>Data</strong>${formatDateBR(ag.data_agendamento)}</div>
            <div class="detail-item"><strong>Horário</strong>${escapeHtml(ag.horario)}</div>
            <div class="detail-item"><strong>Tipo de Atendimento</strong>${escapeHtml(ag.tipo_atendimento)}</div>
            <div class="detail-item"><strong>Observações</strong>${escapeHtml(ag.observacoes || 'Sem observações')}</div>
          </div>
        </div>

        <div class="detail-box">
          <h4>Dados Completos do Tutor</h4>
          <div class="detail-grid">
            <div class="detail-item"><strong>Nome Completo</strong>${escapeHtml(ag.tutor.nome)}</div>
            <div class="detail-item"><strong>CPF (LGPD)</strong>${escapeHtml(ag.tutor.cpf_mascarado)}</div>
            <div class="detail-item"><strong>Telefone</strong>${escapeHtml(ag.tutor.telefone)}</div>
            <div class="detail-item"><strong>E-mail</strong>${escapeHtml(ag.tutor.email)}</div>
            <div class="detail-item" style="grid-column: 1 / -1;"><strong>Endereço</strong>${escapeHtml(ag.tutor.endereco)}</div>
          </div>
        </div>

        <div class="detail-box">
          <h4>Dados Completos do Pet</h4>
          <div class="detail-grid">
            <div class="detail-item"><strong>Nome do Animal</strong>${escapeHtml(ag.pet.nome)}</div>
            <div class="detail-item"><strong>Espécie</strong>${escapeHtml(ag.pet.especie)}</div>
            <div class="detail-item"><strong>Raça</strong>${escapeHtml(ag.pet.raca)}</div>
            <div class="detail-item"><strong>Idade</strong>${escapeHtml(ag.pet.idade)}</div>
            <div class="detail-item"><strong>Sexo</strong>${escapeHtml(ag.pet.sexo)}</div>
            <div class="detail-item"><strong>Peso</strong>${Number(ag.pet.peso).toFixed(2)} kg</div>
          </div>
        </div>
      </div>
    `;
    detailsBackdrop.classList.add('open');
  }

  document.getElementById('btnNewAgendamento').addEventListener('click', openNewAgModal);
  document.getElementById('closeAgModal').addEventListener('click', closeNewAgModal);
  document.getElementById('cancelAgModal').addEventListener('click', closeNewAgModal);

  document.getElementById('closeRescheduleModal').addEventListener('click', closeRescheduleModal);
  document.getElementById('cancelRescheduleModal').addEventListener('click', closeRescheduleModal);

  document.getElementById('closeDetailsModal').addEventListener('click', () => detailsBackdrop.classList.remove('open'));
  document.getElementById('okDetailsModal').addEventListener('click', () => detailsBackdrop.classList.remove('open'));

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadAgendamentos(searchInput.value.trim());
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    loadAgendamentos('');
  });

  tableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const ag = currentAgendamentos.find((item) => item.id === id);
    if (!ag) return;

    if (btn.dataset.action === 'details') {
      openDetailsModal(ag);
      return;
    }

    if (btn.dataset.action === 'reschedule') {
      openRescheduleModal(ag);
      return;
    }

    if (btn.dataset.action === 'delete') {
      const confirmed = await confirmAction({
        title: 'Excluir Agendamento',
        message: `Deseja realmente cancelar e excluir o agendamento de "${ag.pet.nome}" (${formatDateBR(ag.data_agendamento)})?`,
        confirmText: 'Excluir',
        danger: true
      });
      if (!confirmed) return;

      try {
        const res = await apiRequest(`/api/agendamentos/${id}`, { method: 'DELETE' });
        showToast(res.mensagem);
        loadAgendamentos(searchInput.value.trim());
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  agForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAgError();

    const tutorId = Number(agTutorIdInput.value);
    const petId = Number(agPetSelect.value);
    const dataAgendamento = agDataInput.value;
    const horario = agHorarioInput.value;
    const tipoAtendimento = agTipoInput.value;
    const observacoes = agObservacoesInput.value.trim();

    if (!tutorId) {
      showAgError('Selecione um tutor responsável.');
      return;
    }
    if (!petId) {
      showAgError('Selecione um pet pertencente ao tutor.');
      return;
    }
    if (!dataAgendamento || !horario || !tipoAtendimento) {
      showAgError('Preencha data, horário e tipo de atendimento.');
      return;
    }

    saveAgBtn.disabled = true;
    try {
      const res = await apiRequest('/api/agendamentos', {
        method: 'POST',
        body: JSON.stringify({
          tutor_id: tutorId,
          pet_id: petId,
          data_agendamento: dataAgendamento,
          horario,
          tipo_atendimento: tipoAtendimento,
          observacoes
        })
      });
      showToast(res.mensagem);
      closeNewAgModal();
      loadAgendamentos(searchInput.value.trim());
    } catch (err) {
      showAgError(err.message);
    } finally {
      saveAgBtn.disabled = false;
    }
  });

  rescheduleForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    rescheduleError.textContent = '';
    rescheduleError.classList.remove('show');

    const id = rescheduleIdInput.value;
    const novaData = rescheduleNewDateInput.value;

    if (!novaData) {
      rescheduleError.textContent = 'Informe a nova data do agendamento.';
      rescheduleError.classList.add('show');
      return;
    }

    const confirmed = await confirmAction({
      title: 'Confirmar Alteração de Data',
      message: `Atualizar a data deste agendamento para ${formatDateBR(novaData)} mantendo todos os demais dados?`,
      confirmText: 'Atualizar Data'
    });
    if (!confirmed) return;

    saveRescheduleBtn.disabled = true;
    try {
      const res = await apiRequest(`/api/agendamentos/${id}/data`, {
        method: 'PATCH',
        body: JSON.stringify({ data_agendamento: novaData })
      });
      showToast(res.mensagem);
      closeRescheduleModal();
      loadAgendamentos(searchInput.value.trim());
    } catch (err) {
      rescheduleError.textContent = err.message;
      rescheduleError.classList.add('show');
    } finally {
      saveRescheduleBtn.disabled = false;
    }
  });

  loadAgendamentos();
});
