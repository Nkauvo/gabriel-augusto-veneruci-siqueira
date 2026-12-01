const supabase = require('../config/db');
const { decryptAndMaskCPF } = require('../utils/crypto');
const { isValidDateString, isValidTimeString, sanitizeText } = require('../utils/validators');

const FULL_APPOINTMENT_SELECT = `
  id, tutor_id, pet_id, data_agendamento, horario, tipo_atendimento, observacoes,
  tutores!fk_agendamentos_tutor (id, nome, cpf, telefone, email, endereco),
  pets!fk_agendamentos_pet (id, nome, especie, raca, idade, sexo, peso)
`;

function formatAppointmentRow(row) {
  const tutor = Array.isArray(row.tutores) ? row.tutores[0] : row.tutores;
  const pet = Array.isArray(row.pets) ? row.pets[0] : row.pets;

  return {
    id: row.id,
    tutor_id: row.tutor_id,
    pet_id: row.pet_id,
    data_agendamento: String(row.data_agendamento).slice(0, 10),
    horario: String(row.horario).slice(0, 5),
    tipo_atendimento: row.tipo_atendimento,
    observacoes: row.observacoes || '',
    tutor: {
      id: tutor ? tutor.id : row.tutor_id,
      nome: tutor ? tutor.nome : '',
      cpf_mascarado: tutor && tutor.cpf ? decryptAndMaskCPF(tutor.cpf) : '***.***.***-**',
      telefone: tutor ? tutor.telefone : '',
      email: tutor ? tutor.email : '',
      endereco: tutor ? tutor.endereco : ''
    },
    pet: {
      id: pet ? pet.id : row.pet_id,
      nome: pet ? pet.nome : '',
      especie: pet ? pet.especie : '',
      raca: pet ? pet.raca : '',
      idade: pet ? pet.idade : '',
      sexo: pet ? pet.sexo : '',
      peso: pet ? Number(pet.peso) : 0
    }
  };
}

async function list(req, res, next) {
  try {
    const busca = sanitizeText(req.query.busca).toLowerCase();

    // Regra obrigatória: ordenar os agendamentos por data, do mais próximo para o mais distante
    const { data, error } = await supabase
      .from('agendamentos')
      .select(FULL_APPOINTMENT_SELECT)
      .order('data_agendamento', { ascending: true })
      .order('horario', { ascending: true })
      .order('id', { ascending: true });

    if (error) return next(error);

    let formatted = (data || []).map(formatAppointmentRow);
    if (busca) {
      formatted = formatted.filter(
        (ag) =>
          ag.tutor.nome.toLowerCase().includes(busca) ||
          ag.pet.nome.toLowerCase().includes(busca) ||
          ag.tipo_atendimento.toLowerCase().includes(busca) ||
          ag.observacoes.toLowerCase().includes(busca)
      );
    }

    return res.json({ agendamentos: formatted });
  } catch (err) {
    return next(err);
  }
}

async function getById(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de agendamento inválido.' });
    }

    const { data, error } = await supabase
      .from('agendamentos')
      .select(FULL_APPOINTMENT_SELECT)
      .eq('id', id)
      .maybeSingle();

    if (error) return next(error);
    if (!data) {
      return res.status(404).json({ erro: 'Agendamento não encontrado.' });
    }

    return res.json({ agendamento: formatAppointmentRow(data) });
  } catch (err) {
    return next(err);
  }
}

async function validateTutorAndPet(tutorId, petId) {
  if (!Number.isInteger(tutorId) || tutorId <= 0) {
    return { erro: 'É obrigatório selecionar um tutor responsável.' };
  }
  if (!Number.isInteger(petId) || petId <= 0) {
    return { erro: 'É obrigatório selecionar um pet para o agendamento.' };
  }

  const [{ data: tutor, error: tutErr }, { data: pet, error: petErr }] = await Promise.all([
    supabase.from('tutores').select('id').eq('id', tutorId).maybeSingle(),
    supabase.from('pets').select('id, tutor_id').eq('id', petId).maybeSingle()
  ]);

  if (tutErr) throw tutErr;
  if (petErr) throw petErr;

  if (!tutor) {
    return { erro: 'Tutor informado não foi encontrado.', status: 404 };
  }
  if (!pet) {
    return { erro: 'Pet informado não foi encontrado.', status: 404 };
  }

  // Regra obrigatória: impedir inconsistências entre tutor e pet associados
  if (Number(pet.tutor_id) !== tutorId) {
    return {
      erro: 'Inconsistência detectada: o pet selecionado não pertence ao tutor informado.',
      status: 400
    };
  }

  return { ok: true };
}

async function create(req, res, next) {
  try {
    const tutorId = Number(req.body.tutor_id);
    const petId = Number(req.body.pet_id);
    const dataAgendamento = sanitizeText(req.body.data_agendamento);
    const horario = sanitizeText(req.body.horario);
    const tipoAtendimento = sanitizeText(req.body.tipo_atendimento);
    const observacoes = sanitizeText(req.body.observacoes);

    const check = await validateTutorAndPet(tutorId, petId);
    if (check.erro) {
      return res.status(check.status || 400).json({ erro: check.erro });
    }

    if (!isValidDateString(dataAgendamento)) {
      return res.status(400).json({ erro: 'Informe uma data válida no formato AAAA-MM-DD.' });
    }
    if (!isValidTimeString(horario)) {
      return res.status(400).json({ erro: 'Informe um horário válido (HH:MM).' });
    }
    if (!tipoAtendimento) {
      return res.status(400).json({ erro: 'Informe o tipo de atendimento.' });
    }

    const normalizedTime = horario.length === 5 ? `${horario}:00` : horario;

    const { data: created, error: insertErr } = await supabase
      .from('agendamentos')
      .insert({
        tutor_id: tutorId,
        pet_id: petId,
        data_agendamento: dataAgendamento,
        horario: normalizedTime,
        tipo_atendimento: tipoAtendimento,
        observacoes: observacoes || null
      })
      .select(FULL_APPOINTMENT_SELECT)
      .single();

    if (insertErr) return next(insertErr);

    return res.status(201).json({
      mensagem: 'Agendamento cadastrado com sucesso.',
      agendamento: formatAppointmentRow(created)
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Atualiza exclusivamente a data do agendamento, preservando todos os demais dados.
 */
async function updateDate(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de agendamento inválido.' });
    }

    const dataAgendamento = sanitizeText(req.body.data_agendamento);
    if (!isValidDateString(dataAgendamento)) {
      return res.status(400).json({ erro: 'Informe uma data válida no formato AAAA-MM-DD.' });
    }

    const { data: existing, error: findErr } = await supabase
      .from('agendamentos')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return next(findErr);
    if (!existing) {
      return res.status(404).json({ erro: 'Agendamento não encontrado.' });
    }

    const { data: updated, error: updateErr } = await supabase
      .from('agendamentos')
      .update({ data_agendamento: dataAgendamento })
      .eq('id', id)
      .select(FULL_APPOINTMENT_SELECT)
      .single();

    if (updateErr) return next(updateErr);

    return res.json({
      mensagem: 'Data do agendamento atualizada com sucesso, preservando os demais dados.',
      agendamento: formatAppointmentRow(updated)
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de agendamento inválido.' });
    }

    const { data: existing, error: findErr } = await supabase
      .from('agendamentos')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return next(findErr);
    if (!existing) {
      return res.status(404).json({ erro: 'Agendamento não encontrado.' });
    }

    const tutorId = Number(req.body.tutor_id);
    const petId = Number(req.body.pet_id);
    const dataAgendamento = sanitizeText(req.body.data_agendamento);
    const horario = sanitizeText(req.body.horario);
    const tipoAtendimento = sanitizeText(req.body.tipo_atendimento);
    const observacoes = sanitizeText(req.body.observacoes);

    const check = await validateTutorAndPet(tutorId, petId);
    if (check.erro) {
      return res.status(check.status || 400).json({ erro: check.erro });
    }

    if (!isValidDateString(dataAgendamento)) {
      return res.status(400).json({ erro: 'Informe uma data válida no formato AAAA-MM-DD.' });
    }
    if (!isValidTimeString(horario)) {
      return res.status(400).json({ erro: 'Informe um horário válido (HH:MM).' });
    }
    if (!tipoAtendimento) {
      return res.status(400).json({ erro: 'Informe o tipo de atendimento.' });
    }

    const normalizedTime = horario.length === 5 ? `${horario}:00` : horario;

    const { data: updated, error: updateErr } = await supabase
      .from('agendamentos')
      .update({
        tutor_id: tutorId,
        pet_id: petId,
        data_agendamento: dataAgendamento,
        horario: normalizedTime,
        tipo_atendimento: tipoAtendimento,
        observacoes: observacoes || null
      })
      .eq('id', id)
      .select(FULL_APPOINTMENT_SELECT)
      .single();

    if (updateErr) return next(updateErr);

    return res.json({
      mensagem: 'Agendamento atualizado com sucesso.',
      agendamento: formatAppointmentRow(updated)
    });
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de agendamento inválido.' });
    }

    const { data: deleted, error: delErr } = await supabase
      .from('agendamentos')
      .delete()
      .eq('id', id)
      .select('id');

    if (delErr) return next(delErr);
    if (!deleted || !deleted.length) {
      return res.status(404).json({ erro: 'Agendamento não encontrado.' });
    }

    return res.json({ mensagem: 'Agendamento cancelado e removido com sucesso.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  getById,
  create,
  updateDate,
  update,
  remove
};
