document.addEventListener('DOMContentLoaded', async () => {
  const usuario = await initProtectedLayout({
    activePage: 'dashboard',
    pageTitle: 'Painel Administrativo',
    pageSubtitle: 'Visão geral da clínica veterinária VetCare'
  });
  if (!usuario) return;

  try {
    const data = await apiRequest('/api/dashboard/summary');
    const { resumo, proximos_agendamentos: proximos } = data;

    document.getElementById('statTutores').textContent = resumo.total_tutores;
    document.getElementById('statPets').textContent = resumo.total_pets;
    document.getElementById('statAgendamentos').textContent = resumo.total_agendamentos;
    document.getElementById('statUsuarios').textContent = resumo.total_usuarios;

    const tbody = document.getElementById('dashboardAgendamentosBody');
    if (!proximos.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Nenhum agendamento registrado até o momento.</td></tr>';
      return;
    }

    tbody.innerHTML = proximos
      .map((ag) => `
        <tr>
          <td><strong>${formatDateBR(ag.data_agendamento)}</strong></td>
          <td>${escapeHtml(ag.horario)}</td>
          <td><strong>${escapeHtml(ag.pet_nome)}</strong> <span class="badge badge-blue">${escapeHtml(ag.pet_especie)}</span></td>
          <td>${escapeHtml(ag.tutor_nome)}</td>
          <td>${escapeHtml(ag.tutor_telefone)}</td>
          <td><span class="badge badge-teal">${escapeHtml(ag.tipo_atendimento)}</span></td>
        </tr>
      `)
      .join('');
  } catch (err) {
    showToast(err.message || 'Erro ao carregar dados do painel.', 'error');
  }
});
