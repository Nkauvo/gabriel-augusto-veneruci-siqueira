const supabase = require('../config/db');
const { decryptAndMaskCPF } = require('../utils/crypto');
const { sanitizeText } = require('../utils/validators');

const PET_WITH_TUTOR_SELECT = `
  id, nome, especie, raca, idade, sexo, peso, tutor_id,
  tutores (id, nome, telefone, email, cpf)
`;

function formatPetRow(row) {
  const tutor = Array.isArray(row.tutores) ? row.tutores[0] : row.tutores;
  return {
    id: row.id,
    nome: row.nome,
    especie: row.especie,
    raca: row.raca,
    idade: row.idade,
    sexo: row.sexo,
    peso: Number(row.peso),
    tutor_id: row.tutor_id,
    tutor_nome: tutor ? tutor.nome : '',
    tutor_telefone: tutor ? tutor.telefone : '',
    tutor_email: tutor ? tutor.email : '',
    tutor_cpf_mascarado: tutor && tutor.cpf ? decryptAndMaskCPF(tutor.cpf) : undefined
  };
}

function validatePetPayload(body) {
  const nome = sanitizeText(body.nome);
  const especie = sanitizeText(body.especie);
  const raca = sanitizeText(body.raca);
  const idade = sanitizeText(body.idade);
  const sexo = sanitizeText(body.sexo);
  const peso = Number(String(body.peso ?? '').replace(',', '.'));
  const tutorId = Number(body.tutor_id);

  if (!tutorId || !Number.isInteger(tutorId) || tutorId <= 0) {
    return { erro: 'É obrigatório selecionar um tutor cadastrado para associar ao pet.' };
  }
  if (!nome || nome.length < 2) {
    return { erro: 'Informe o nome do animal (mínimo 2 caracteres).' };
  }
  if (!especie) {
    return { erro: 'Informe a espécie do animal.' };
  }
  if (!raca) {
    return { erro: 'Informe a raça do animal.' };
  }
  if (!idade) {
    return { erro: 'Informe a idade do animal.' };
  }
  if (sexo !== 'Macho' && sexo !== 'Fêmea') {
    return { erro: 'Selecione o sexo do animal (Macho ou Fêmea).' };
  }
  if (!Number.isFinite(peso) || peso <= 0 || peso > 500) {
    return { erro: 'Informe um peso válido maior que zero (em kg).' };
  }

  return {
    data: { nome, especie, raca, idade, sexo, peso: Number(peso.toFixed(2)), tutorId }
  };
}

async function list(req, res, next) {
  try {
    const busca = sanitizeText(req.query.busca).toLowerCase();
    const tutorId = req.query.tutor_id ? Number(req.query.tutor_id) : null;

    let query = supabase
      .from('pets')
      .select(PET_WITH_TUTOR_SELECT)
      .order('nome', { ascending: true })
      .order('id', { ascending: true });

    if (tutorId && Number.isInteger(tutorId) && tutorId > 0) {
      query = query.eq('tutor_id', tutorId);
    }

    const { data, error } = await query;
    if (error) return next(error);

    let formatted = (data || []).map(formatPetRow);
    if (busca) {
      formatted = formatted.filter(
        (p) =>
          p.nome.toLowerCase().includes(busca) ||
          p.especie.toLowerCase().includes(busca) ||
          p.raca.toLowerCase().includes(busca) ||
          p.tutor_nome.toLowerCase().includes(busca)
      );
    }

    return res.json({ pets: formatted });
  } catch (err) {
    return next(err);
  }
}

async function getById(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de pet inválido.' });
    }

    const { data, error } = await supabase
      .from('pets')
      .select(PET_WITH_TUTOR_SELECT)
      .eq('id', id)
      .maybeSingle();

    if (error) return next(error);
    if (!data) {
      return res.status(404).json({ erro: 'Pet não encontrado.' });
    }

    return res.json({ pet: formatPetRow(data) });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const validation = validatePetPayload(req.body);
    if (validation.erro) {
      return res.status(400).json({ erro: validation.erro });
    }

    const { nome, especie, raca, idade, sexo, peso, tutorId } = validation.data;

    const { data: tutor, error: tutErr } = await supabase
      .from('tutores')
      .select('id')
      .eq('id', tutorId)
      .maybeSingle();

    if (tutErr) return next(tutErr);
    if (!tutor) {
      return res.status(404).json({ erro: 'Tutor responsável não encontrado no sistema.' });
    }

    const { data: created, error: insertErr } = await supabase
      .from('pets')
      .insert({ nome, especie, raca, idade, sexo, peso, tutor_id: tutorId })
      .select(PET_WITH_TUTOR_SELECT)
      .single();

    if (insertErr) return next(insertErr);

    return res.status(201).json({
      mensagem: 'Pet cadastrado com sucesso.',
      pet: formatPetRow(created)
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de pet inválido.' });
    }

    const { data: existingPet, error: findErr } = await supabase
      .from('pets')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return next(findErr);
    if (!existingPet) {
      return res.status(404).json({ erro: 'Pet não encontrado.' });
    }

    const validation = validatePetPayload(req.body);
    if (validation.erro) {
      return res.status(400).json({ erro: validation.erro });
    }

    const { nome, especie, raca, idade, sexo, peso, tutorId } = validation.data;

    const { data: tutor, error: tutErr } = await supabase
      .from('tutores')
      .select('id')
      .eq('id', tutorId)
      .maybeSingle();

    if (tutErr) return next(tutErr);
    if (!tutor) {
      return res.status(404).json({ erro: 'Tutor responsável não encontrado no sistema.' });
    }

    const { data: updated, error: updateErr } = await supabase
      .from('pets')
      .update({ nome, especie, raca, idade, sexo, peso, tutor_id: tutorId })
      .eq('id', id)
      .select(PET_WITH_TUTOR_SELECT)
      .single();

    if (updateErr) return next(updateErr);

    return res.json({
      mensagem: 'Dados do pet atualizados com sucesso.',
      pet: formatPetRow(updated)
    });
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de pet inválido.' });
    }

    const { count: agCount, error: countErr } = await supabase
      .from('agendamentos')
      .select('id', { count: 'exact', head: true })
      .eq('pet_id', id);

    if (countErr) return next(countErr);
    if ((agCount ?? 0) > 0) {
      return res.status(409).json({
        erro: 'Não é possível excluir este pet pois existem agendamentos vinculados a ele.'
      });
    }

    const { data: deleted, error: delErr } = await supabase
      .from('pets')
      .delete()
      .eq('id', id)
      .select('id');

    if (delErr) return next(delErr);
    if (!deleted || !deleted.length) {
      return res.status(404).json({ erro: 'Pet não encontrado.' });
    }

    return res.json({ mensagem: 'Pet removido com sucesso.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove
};
