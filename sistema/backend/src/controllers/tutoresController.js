const supabase = require('../config/db');
const { encryptCPF, decryptCPF, decryptAndMaskCPF } = require('../utils/crypto');
const {
  onlyDigits,
  isValidCPF,
  isValidEmail,
  isValidPhone,
  sanitizeText
} = require('../utils/validators');

function formatTutorResponse(row, totalPets) {
  return {
    id: row.id,
    nome: row.nome,
    cpf_mascarado: decryptAndMaskCPF(row.cpf),
    telefone: row.telefone,
    email: row.email,
    endereco: row.endereco,
    total_pets: totalPets !== undefined ? Number(totalPets) : undefined
  };
}

async function list(req, res, next) {
  try {
    const busca = sanitizeText(req.query.busca).toLowerCase();

    const [{ data: tutoresData, error: tutErr }, { data: petsData, error: petsErr }] =
      await Promise.all([
        supabase
          .from('tutores')
          .select('id, nome, cpf, telefone, email, endereco')
          .order('nome', { ascending: true }),
        supabase.from('pets').select('tutor_id')
      ]);

    if (tutErr) return next(tutErr);
    if (petsErr) return next(petsErr);

    const petCounts = new Map();
    for (const p of petsData || []) {
      petCounts.set(p.tutor_id, (petCounts.get(p.tutor_id) || 0) + 1);
    }

    let rows = tutoresData || [];
    if (busca) {
      rows = rows.filter(
        (t) =>
          String(t.nome || '').toLowerCase().includes(busca) ||
          String(t.email || '').toLowerCase().includes(busca) ||
          String(t.telefone || '').toLowerCase().includes(busca)
      );
    }

    return res.json({
      tutores: rows.map((row) => formatTutorResponse(row, petCounts.get(row.id) || 0))
    });
  } catch (err) {
    return next(err);
  }
}

async function getById(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de tutor inválido.' });
    }

    const [{ data: tutor, error: tutErr }, { count: petsCount, error: petsErr }] =
      await Promise.all([
        supabase
          .from('tutores')
          .select('id, nome, cpf, telefone, email, endereco')
          .eq('id', id)
          .maybeSingle(),
        supabase.from('pets').select('id', { count: 'exact', head: true }).eq('tutor_id', id)
      ]);

    if (tutErr) return next(tutErr);
    if (petsErr) return next(petsErr);

    if (!tutor) {
      return res.status(404).json({ erro: 'Tutor não encontrado.' });
    }

    return res.json({ tutor: formatTutorResponse(tutor, petsCount || 0) });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const nome = sanitizeText(req.body.nome);
    const cpfDigits = onlyDigits(req.body.cpf);
    const telefone = sanitizeText(req.body.telefone);
    const email = sanitizeText(req.body.email).toLowerCase();
    const endereco = sanitizeText(req.body.endereco);

    if (!nome || nome.length < 3) {
      return res.status(400).json({ erro: 'Informe o nome completo do tutor (mínimo 3 caracteres).' });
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
      return res.status(400).json({ erro: 'Informe o endereço completo do tutor.' });
    }

    const { data: existingTutores, error: fetchErr } = await supabase
      .from('tutores')
      .select('id, email, cpf');
    if (fetchErr) return next(fetchErr);

    if ((existingTutores || []).some((t) => String(t.email || '').toLowerCase() === email)) {
      return res.status(409).json({ erro: 'Já existe um tutor cadastrado com este e-mail.' });
    }

    // Verifica duplicidade de CPF descriptografando os registros armazenados
    for (const row of existingTutores || []) {
      try {
        if (decryptCPF(row.cpf) === cpfDigits) {
          return res.status(409).json({ erro: 'Já existe um tutor cadastrado com este CPF.' });
        }
      } catch {
        // Ignora registros com formato incompatível
      }
    }

    const cpfCriptografado = encryptCPF(cpfDigits);
    const { data: created, error: insertErr } = await supabase
      .from('tutores')
      .insert({ nome, cpf: cpfCriptografado, telefone, email, endereco })
      .select('id, nome, cpf, telefone, email, endereco')
      .single();

    if (insertErr) return next(insertErr);

    return res.status(201).json({
      mensagem: 'Tutor cadastrado com sucesso.',
      tutor: formatTutorResponse(created, 0)
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de tutor inválido.' });
    }

    const { data: existing, error: findErr } = await supabase
      .from('tutores')
      .select('id, nome, cpf, telefone, email, endereco')
      .eq('id', id)
      .maybeSingle();

    if (findErr) return next(findErr);
    if (!existing) {
      return res.status(404).json({ erro: 'Tutor não encontrado.' });
    }

    // Regra obrigatória: não permitir alteração do CPF de um tutor já cadastrado
    if (req.body.cpf !== undefined && sanitizeText(req.body.cpf) !== '') {
      const requestedCpfDigits = onlyDigits(req.body.cpf);
      let existingPlainCpf = '';
      try {
        existingPlainCpf = decryptCPF(existing.cpf);
      } catch {
        existingPlainCpf = '';
      }

      if (requestedCpfDigits && requestedCpfDigits !== existingPlainCpf) {
        return res.status(400).json({
          erro: 'Não é permitido alterar o CPF de um tutor já cadastrado.'
        });
      }
    }

    const nome = sanitizeText(req.body.nome);
    const telefone = sanitizeText(req.body.telefone);
    const email = sanitizeText(req.body.email).toLowerCase();
    const endereco = sanitizeText(req.body.endereco);

    if (!nome || nome.length < 3) {
      return res.status(400).json({ erro: 'Informe o nome completo do tutor (mínimo 3 caracteres).' });
    }
    if (!isValidPhone(telefone)) {
      return res.status(400).json({ erro: 'Telefone inválido. Informe DDD e número (10 ou 11 dígitos).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    }
    if (!endereco || endereco.length < 5) {
      return res.status(400).json({ erro: 'Informe o endereço completo do tutor.' });
    }

    const { data: allTutores, error: emailErr } = await supabase
      .from('tutores')
      .select('id, email');
    if (emailErr) return next(emailErr);

    if ((allTutores || []).some((t) => t.id !== id && String(t.email || '').toLowerCase() === email)) {
      return res.status(409).json({ erro: 'Este e-mail já está em uso por outro tutor.' });
    }

    // O campo cpf nunca é alterado no UPDATE
    const { data: updated, error: updateErr } = await supabase
      .from('tutores')
      .update({ nome, telefone, email, endereco })
      .eq('id', id)
      .select('id, nome, cpf, telefone, email, endereco')
      .single();

    if (updateErr) return next(updateErr);

    // Se o tutor possuir conta no portal, mantém nome e e-mail sincronizados
    const oldEmail = String(existing.email || '').toLowerCase();
    if (oldEmail) {
      await supabase
        .from('usuarios')
        .update({ nome, email })
        .eq('email', oldEmail);
    }

    const { count: petsCount } = await supabase
      .from('pets')
      .select('id', { count: 'exact', head: true })
      .eq('tutor_id', id);

    return res.json({
      mensagem: 'Dados do tutor atualizados com sucesso.',
      tutor: formatTutorResponse(updated, petsCount || 0)
    });
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de tutor inválido.' });
    }

    const { count: petsCount, error: countErr } = await supabase
      .from('pets')
      .select('id', { count: 'exact', head: true })
      .eq('tutor_id', id);

    if (countErr) return next(countErr);
    if ((petsCount ?? 0) > 0) {
      return res.status(409).json({
        erro: 'Não é possível excluir este tutor pois existem pets vinculados ao seu cadastro.'
      });
    }

    const { data: deleted, error: delErr } = await supabase
      .from('tutores')
      .delete()
      .eq('id', id)
      .select('id, email');

    if (delErr) return next(delErr);
    if (!deleted || !deleted.length) {
      return res.status(404).json({ erro: 'Tutor não encontrado.' });
    }

    const deletedEmail = String(deleted[0].email || '').toLowerCase();
    if (deletedEmail) {
      await supabase.from('usuarios').delete().eq('email', deletedEmail);
    }

    return res.json({ mensagem: 'Tutor removido com sucesso.' });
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
