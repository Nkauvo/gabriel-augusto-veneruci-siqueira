const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const supabase = require('../config/db');
const config = require('../config/env');
const { encryptCPF, decryptCPF, decryptAndMaskCPF } = require('../utils/crypto');
const {
  onlyDigits,
  isValidCPF,
  isValidEmail,
  isValidPhone,
  isValidDateString,
  isValidTimeString,
  sanitizeText
} = require('../utils/validators');
const { revokeToken } = require('../middlewares/authMiddleware');

const BCRYPT_ROUNDS = 10;

const FULL_APPOINTMENT_SELECT = `
  id, tutor_id, pet_id, data_agendamento, horario, tipo_atendimento, observacoes,
  tutores!fk_agendamentos_tutor (id, nome, cpf, telefone, email, endereco),
  pets!fk_agendamentos_pet (id, nome, especie, raca, idade, sexo, peso)
`;

function getTutorCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    maxAge: 8 * 60 * 60 * 1000,
    path: '/'
  };
}

function issueTutorToken(res, tutor, usuarioId) {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    {
      sub: tutor.id,
      usuario_id: usuarioId,
      nome: tutor.nome,
      email: tutor.email,
      role: 'tutor',
      jti
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
  res.cookie('vetcare_tutor_token', token, getTutorCookieOptions());
}

function formatTutorPublic(row) {
  return {
    id: row.id,
    nome: row.nome,
    cpf_mascarado: decryptAndMaskCPF(row.cpf),
    telefone: row.telefone,
    email: row.email,
    endereco: row.endereco
  };
}

function formatPetRow(row) {
  return {
    id: row.id,
    nome: row.nome,
    especie: row.especie,
    raca: row.raca,
    idade: row.idade,
    sexo: row.sexo,
    peso: Number(row.peso),
    tutor_id: row.tutor_id
  };
}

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

function validatePetFields(body) {
  const nome = sanitizeText(body.nome);
  const especie = sanitizeText(body.especie);
  const raca = sanitizeText(body.raca);
  const idade = sanitizeText(body.idade);
  const sexo = sanitizeText(body.sexo);
  const peso = Number(String(body.peso ?? '').replace(',', '.'));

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
    data: { nome, especie, raca, idade, sexo, peso: Number(peso.toFixed(2)) }
  };
}

async function register(req, res, next) {
  try {
    const nome = sanitizeText(req.body.nome);
    const cpfDigits = onlyDigits(req.body.cpf);
    const telefone = sanitizeText(req.body.telefone);
    const email = sanitizeText(req.body.email).toLowerCase();
    const endereco = sanitizeText(req.body.endereco);
    const senha = String(req.body.senha ?? '');

    if (!nome || nome.length < 3) {
      return res.status(400).json({ erro: 'Informe seu nome completo (mínimo 3 caracteres).' });
    }
    if (!isValidCPF(cpfDigits)) {
      return res.status(400).json({ erro: 'CPF inválido. Verifique os dígitos informados.' });
    }
    if (!isValidPhone(telefone)) {
      return res.status(400).json({ erro: 'Telefone inválido. Informe DDD e número (10 ou 11 dígitos).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    }
    if (!endereco || endereco.length < 5) {
      return res.status(400).json({ erro: 'Informe seu endereço completo.' });
    }
    if (senha.length < 6) {
      return res.status(400).json({ erro: 'A senha deve possuir no mínimo 6 caracteres.' });
    }

    const [{ data: existingUsers, error: usrErr }, { data: existingTutores, error: tutErr }] =
      await Promise.all([
        supabase.from('usuarios').select('id, email'),
        supabase.from('tutores').select('id, nome, cpf, telefone, email, endereco')
      ]);

    if (usrErr) return next(usrErr);
    if (tutErr) return next(tutErr);

    if ((existingUsers || []).some((u) => String(u.email || '').toLowerCase() === email)) {
      return res.status(409).json({
        erro: 'Já existe uma conta cadastrada com este e-mail. Faça login para acessar.'
      });
    }

    const tutorByEmail = (existingTutores || []).find(
      (t) => String(t.email || '').toLowerCase() === email
    );

    const senhaHash = await bcrypt.hash(senha, BCRYPT_ROUNDS);
    let tutorRecord;

    if (tutorByEmail) {
      // Tutor já pré-cadastrado pela clínica: valida CPF antes de ativar o acesso ao portal
      let storedCpf = '';
      try {
        storedCpf = decryptCPF(tutorByEmail.cpf);
      } catch {
        storedCpf = '';
      }

      if (storedCpf !== cpfDigits) {
        return res.status(409).json({
          erro: 'Este e-mail já está vinculado a outro CPF cadastrado na clínica.'
        });
      }

      const { data: updatedTutor, error: updErr } = await supabase
        .from('tutores')
        .update({ nome, telefone, endereco })
        .eq('id', tutorByEmail.id)
        .select('id, nome, cpf, telefone, email, endereco')
        .single();

      if (updErr) return next(updErr);
      tutorRecord = updatedTutor;

      const { data: createdUser, error: insUsrErr } = await supabase
        .from('usuarios')
        .insert({ nome, email, senha: senhaHash })
        .select('id, nome, email')
        .single();

      if (insUsrErr) return next(insUsrErr);

      issueTutorToken(res, tutorRecord, createdUser.id);
      return res.status(201).json({
        mensagem: 'Conta ativada com sucesso! Bem-vindo(a) ao Portal do Tutor.',
        tutor: formatTutorPublic(tutorRecord)
      });
    }

    for (const row of existingTutores || []) {
      try {
        if (decryptCPF(row.cpf) === cpfDigits) {
          return res.status(409).json({
            erro: 'Já existe um tutor cadastrado com este CPF.'
          });
        }
      } catch {
        // Ignora formatos incompatíveis
      }
    }

    const cpfCriptografado = encryptCPF(cpfDigits);
    const { data: createdTutor, error: insTutErr } = await supabase
      .from('tutores')
      .insert({ nome, cpf: cpfCriptografado, telefone, email, endereco })
      .select('id, nome, cpf, telefone, email, endereco')
      .single();

    if (insTutErr) return next(insTutErr);

    const { data: createdUser, error: insUsrErr } = await supabase
      .from('usuarios')
      .insert({ nome, email, senha: senhaHash })
      .select('id, nome, email')
      .single();

    if (insUsrErr) {
      await supabase.from('tutores').delete().eq('id', createdTutor.id);
      return next(insUsrErr);
    }

    issueTutorToken(res, createdTutor, createdUser.id);
    return res.status(201).json({
      mensagem: 'Conta criada com sucesso! Bem-vindo(a) ao Portal do Tutor.',
      tutor: formatTutorPublic(createdTutor)
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const email = sanitizeText(req.body.email || req.body.identificador).toLowerCase();
    const senha = String(req.body.senha ?? '');

    if (!email || !senha) {
      return res.status(400).json({ erro: 'Informe seu e-mail e sua senha para entrar.' });
    }

    const [{ data: tutores, error: tutErr }, { data: usuarios, error: usrErr }] =
      await Promise.all([
        supabase.from('tutores').select('id, nome, cpf, telefone, email, endereco'),
        supabase.from('usuarios').select('id, nome, email, senha')
      ]);

    if (tutErr) return next(tutErr);
    if (usrErr) return next(usrErr);

    const tutor = (tutores || []).find((t) => String(t.email || '').toLowerCase() === email);
    const usuario = (usuarios || []).find((u) => String(u.email || '').toLowerCase() === email);

    if (!tutor || !usuario) {
      return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha);
    if (!senhaValida) {
      return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
    }

    issueTutorToken(res, tutor, usuario.id);
    return res.json({
      mensagem: 'Login realizado com sucesso.',
      tutor: formatTutorPublic(tutor)
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res) {
  if (req.tutorTokenPayload && req.tutorTokenPayload.jti) {
    revokeToken(req.tutorTokenPayload.jti, req.tutorTokenPayload.exp);
  }
  res.clearCookie('vetcare_tutor_token', { path: '/' });
  return res.json({ mensagem: 'Sessão encerrada com sucesso.' });
}

async function me(req, res) {
  return res.json({ tutor: req.tutor });
}

async function updateProfile(req, res, next) {
  try {
    const tutorId = req.tutor.id;
    const usuarioId = req.tutor.usuario_id;

    if (req.body.cpf !== undefined && sanitizeText(req.body.cpf) !== '') {
      const { data: currentTutor } = await supabase
        .from('tutores')
        .select('cpf')
        .eq('id', tutorId)
        .single();

      let currentPlain = '';
      try {
        currentPlain = currentTutor ? decryptCPF(currentTutor.cpf) : '';
      } catch {
        currentPlain = '';
      }
      if (onlyDigits(req.body.cpf) !== currentPlain) {
        return res.status(400).json({
          erro: 'Não é permitido alterar o CPF após o cadastro.'
        });
      }
    }

    const nome = sanitizeText(req.body.nome);
    const telefone = sanitizeText(req.body.telefone);
    const endereco = sanitizeText(req.body.endereco);
    const novaSenha = req.body.senha !== undefined ? String(req.body.senha) : '';

    if (!nome || nome.length < 3) {
      return res.status(400).json({ erro: 'Informe seu nome completo (mínimo 3 caracteres).' });
    }
    if (!isValidPhone(telefone)) {
      return res.status(400).json({ erro: 'Telefone inválido. Informe DDD e número (10 ou 11 dígitos).' });
    }
    if (!endereco || endereco.length < 5) {
      return res.status(400).json({ erro: 'Informe seu endereço completo.' });
    }
    if (novaSenha && novaSenha.length < 6) {
      return res.status(400).json({ erro: 'A nova senha deve possuir no mínimo 6 caracteres.' });
    }

    const { data: updatedTutor, error: updTutErr } = await supabase
      .from('tutores')
      .update({ nome, telefone, endereco })
      .eq('id', tutorId)
      .select('id, nome, cpf, telefone, email, endereco')
      .single();

    if (updTutErr) return next(updTutErr);

    const userUpdates = { nome };
    if (novaSenha) {
      userUpdates.senha = await bcrypt.hash(novaSenha, BCRYPT_ROUNDS);
    }

    const { error: updUsrErr } = await supabase
      .from('usuarios')
      .update(userUpdates)
      .eq('id', usuarioId);

    if (updUsrErr) return next(updUsrErr);

    return res.json({
      mensagem: 'Seus dados foram atualizados com sucesso.',
      tutor: formatTutorPublic(updatedTutor)
    });
  } catch (err) {
    return next(err);
  }
}

async function listPets(req, res, next) {
  try {
    const busca = sanitizeText(req.query.busca).toLowerCase();
    const { data, error } = await supabase
      .from('pets')
      .select('id, nome, especie, raca, idade, sexo, peso, tutor_id')
      .eq('tutor_id', req.tutor.id)
      .order('nome', { ascending: true })
      .order('id', { ascending: true });

    if (error) return next(error);

    let pets = (data || []).map(formatPetRow);
    if (busca) {
      pets = pets.filter(
        (p) =>
          p.nome.toLowerCase().includes(busca) ||
          p.especie.toLowerCase().includes(busca) ||
          p.raca.toLowerCase().includes(busca)
      );
    }

    return res.json({ pets });
  } catch (err) {
    return next(err);
  }
}

async function createPet(req, res, next) {
  try {
    const validation = validatePetFields(req.body);
    if (validation.erro) {
      return res.status(400).json({ erro: validation.erro });
    }

    const { nome, especie, raca, idade, sexo, peso } = validation.data;
    const { data: created, error } = await supabase
      .from('pets')
      .insert({ nome, especie, raca, idade, sexo, peso, tutor_id: req.tutor.id })
      .select('id, nome, especie, raca, idade, sexo, peso, tutor_id')
      .single();

    if (error) return next(error);

    return res.status(201).json({
      mensagem: 'Pet cadastrado com sucesso.',
      pet: formatPetRow(created)
    });
  } catch (err) {
    return next(err);
  }
}

async function updatePet(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de pet inválido.' });
    }

    const { data: existing, error: findErr } = await supabase
      .from('pets')
      .select('id, tutor_id')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return next(findErr);
    if (!existing || Number(existing.tutor_id) !== req.tutor.id) {
      return res.status(404).json({ erro: 'Pet não encontrado na sua conta.' });
    }

    const validation = validatePetFields(req.body);
    if (validation.erro) {
      return res.status(400).json({ erro: validation.erro });
    }

    const { nome, especie, raca, idade, sexo, peso } = validation.data;
    const { data: updated, error: updErr } = await supabase
      .from('pets')
      .update({ nome, especie, raca, idade, sexo, peso })
      .eq('id', id)
      .eq('tutor_id', req.tutor.id)
      .select('id, nome, especie, raca, idade, sexo, peso, tutor_id')
      .single();

    if (updErr) return next(updErr);

    return res.json({
      mensagem: 'Dados do pet atualizados com sucesso.',
      pet: formatPetRow(updated)
    });
  } catch (err) {
    return next(err);
  }
}

async function deletePet(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de pet inválido.' });
    }

    const { data: existing, error: findErr } = await supabase
      .from('pets')
      .select('id, tutor_id')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return next(findErr);
    if (!existing || Number(existing.tutor_id) !== req.tutor.id) {
      return res.status(404).json({ erro: 'Pet não encontrado na sua conta.' });
    }

    const { count: agCount, error: countErr } = await supabase
      .from('agendamentos')
      .select('id', { count: 'exact', head: true })
      .eq('pet_id', id);

    if (countErr) return next(countErr);
    if ((agCount ?? 0) > 0) {
      return res.status(409).json({
        erro: 'Não é possível excluir este pet pois há agendamentos vinculados a ele.'
      });
    }

    const { error: delErr } = await supabase
      .from('pets')
      .delete()
      .eq('id', id)
      .eq('tutor_id', req.tutor.id);

    if (delErr) return next(delErr);

    return res.json({ mensagem: 'Pet removido com sucesso.' });
  } catch (err) {
    return next(err);
  }
}

async function listAgendamentos(req, res, next) {
  try {
    const busca = sanitizeText(req.query.busca).toLowerCase();
    const { data, error } = await supabase
      .from('agendamentos')
      .select(FULL_APPOINTMENT_SELECT)
      .eq('tutor_id', req.tutor.id)
      .order('data_agendamento', { ascending: true })
      .order('horario', { ascending: true })
      .order('id', { ascending: true });

    if (error) return next(error);

    let formatted = (data || []).map(formatAppointmentRow);
    if (busca) {
      formatted = formatted.filter(
        (ag) =>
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

async function createAgendamento(req, res, next) {
  try {
    const petId = Number(req.body.pet_id);
    const dataAgendamento = sanitizeText(req.body.data_agendamento);
    const horario = sanitizeText(req.body.horario);
    const tipoAtendimento = sanitizeText(req.body.tipo_atendimento);
    const observacoes = sanitizeText(req.body.observacoes);

    if (!Number.isInteger(petId) || petId <= 0) {
      return res.status(400).json({ erro: 'Selecione um dos seus pets para o agendamento.' });
    }

    const { data: pet, error: petErr } = await supabase
      .from('pets')
      .select('id, tutor_id')
      .eq('id', petId)
      .maybeSingle();

    if (petErr) return next(petErr);
    if (!pet || Number(pet.tutor_id) !== req.tutor.id) {
      return res.status(400).json({
        erro: 'O pet selecionado não pertence à sua conta.'
      });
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
        tutor_id: req.tutor.id,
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
      mensagem: 'Agendamento confirmado com sucesso!',
      agendamento: formatAppointmentRow(created)
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAgendamentoDate(req, res, next) {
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
      .select('id, tutor_id')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return next(findErr);
    if (!existing || Number(existing.tutor_id) !== req.tutor.id) {
      return res.status(404).json({ erro: 'Agendamento não encontrado na sua conta.' });
    }

    const { data: updated, error: updErr } = await supabase
      .from('agendamentos')
      .update({ data_agendamento: dataAgendamento })
      .eq('id', id)
      .eq('tutor_id', req.tutor.id)
      .select(FULL_APPOINTMENT_SELECT)
      .single();

    if (updErr) return next(updErr);

    return res.json({
      mensagem: 'Data do agendamento atualizada com sucesso.',
      agendamento: formatAppointmentRow(updated)
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteAgendamento(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de agendamento inválido.' });
    }

    const { data: deleted, error: delErr } = await supabase
      .from('agendamentos')
      .delete()
      .eq('id', id)
      .eq('tutor_id', req.tutor.id)
      .select('id');

    if (delErr) return next(delErr);
    if (!deleted || !deleted.length) {
      return res.status(404).json({ erro: 'Agendamento não encontrado na sua conta.' });
    }

    return res.json({ mensagem: 'Agendamento cancelado com sucesso.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  updateProfile,
  listPets,
  createPet,
  updatePet,
  deletePet,
  listAgendamentos,
  createAgendamento,
  updateAgendamentoDate,
  deleteAgendamento
};
