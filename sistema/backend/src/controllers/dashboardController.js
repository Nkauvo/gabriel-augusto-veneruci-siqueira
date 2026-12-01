const supabase = require('../config/db');

async function summary(req, res, next) {
  try {
    const todayIso = new Date().toISOString().slice(0, 10);

    const [
      tutoresRes,
      petsCount,
      agendamentosCount,
      usuariosRes,
      futurosCount,
      proximosRes
    ] = await Promise.all([
      supabase.from('tutores').select('id, email'),
      supabase.from('pets').select('id', { count: 'exact', head: true }),
      supabase.from('agendamentos').select('id', { count: 'exact', head: true }),
      supabase.from('usuarios').select('id, email'),
      supabase
        .from('agendamentos')
        .select('id', { count: 'exact', head: true })
        .gte('data_agendamento', todayIso),
      supabase
        .from('agendamentos')
        .select(`
          id, data_agendamento, horario, tipo_atendimento,
          tutores!fk_agendamentos_tutor (nome, telefone),
          pets!fk_agendamentos_pet (nome, especie, raca)
        `)
        .order('data_agendamento', { ascending: true })
        .order('horario', { ascending: true })
        .order('id', { ascending: true })
        .limit(5)
    ]);

    for (const result of [
      tutoresRes,
      petsCount,
      agendamentosCount,
      usuariosRes,
      futurosCount,
      proximosRes
    ]) {
      if (result.error) return next(result.error);
    }

    const tutorEmails = new Set(
      (tutoresRes.data || []).map((t) => String(t.email || '').toLowerCase())
    );
    const staffCount = (usuariosRes.data || []).filter(
      (u) => !tutorEmails.has(String(u.email || '').toLowerCase())
    ).length;

    const proximos = (proximosRes.data || []).map((row) => {
      const tutor = Array.isArray(row.tutores) ? row.tutores[0] : row.tutores;
      const pet = Array.isArray(row.pets) ? row.pets[0] : row.pets;
      return {
        id: row.id,
        data_agendamento: String(row.data_agendamento).slice(0, 10),
        horario: String(row.horario).slice(0, 5),
        tipo_atendimento: row.tipo_atendimento,
        tutor_nome: tutor ? tutor.nome : '',
        tutor_telefone: tutor ? tutor.telefone : '',
        pet_nome: pet ? pet.nome : '',
        pet_especie: pet ? pet.especie : '',
        pet_raca: pet ? pet.raca : ''
      };
    });

    return res.json({
      resumo: {
        total_tutores: (tutoresRes.data || []).length,
        total_pets: petsCount.count ?? 0,
        total_agendamentos: agendamentosCount.count ?? 0,
        total_usuarios: staffCount,
        agendamentos_futuros: futurosCount.count ?? 0
      },
      proximos_agendamentos: proximos
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { summary };
