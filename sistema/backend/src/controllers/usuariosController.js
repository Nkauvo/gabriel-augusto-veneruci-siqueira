const bcrypt = require('bcryptjs');
const supabase = require('../config/db');
const { isValidEmail, sanitizeText } = require('../utils/validators');

const BCRYPT_ROUNDS = 10;

async function list(req, res, next) {
  try {
    const busca = sanitizeText(req.query.busca).toLowerCase();
    const [{ data, error }, { data: tutoresData, error: tutErr }] = await Promise.all([
      supabase
        .from('usuarios')
        .select('id, nome, email, data_criacao')
        .order('id', { ascending: true }),
      supabase.from('tutores').select('email')
    ]);

    if (error) return next(error);
    if (tutErr) return next(tutErr);

    const tutorEmails = new Set(
      (tutoresData || []).map((t) => String(t.email || '').toLowerCase())
    );

    let usuarios = (data || []).filter(
      (u) => !tutorEmails.has(String(u.email || '').toLowerCase())
    );
    if (busca) {
      usuarios = usuarios.filter(
        (u) =>
          String(u.nome || '').toLowerCase().includes(busca) ||
          String(u.email || '').toLowerCase().includes(busca)
      );
    }

    return res.json({ usuarios });
  } catch (err) {
    return next(err);
  }
}

async function create(req, res, next) {
  try {
    const nome = sanitizeText(req.body.nome);
    const email = sanitizeText(req.body.email).toLowerCase();
    const senha = String(req.body.senha ?? '');

    if (!nome || nome.length < 3) {
      return res.status(400).json({ erro: 'Informe o nome completo do usuário (mínimo 3 caracteres).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    }
    if (senha.length < 6) {
      return res.status(400).json({ erro: 'A senha deve possuir no mínimo 6 caracteres.' });
    }

    const { data: allUsers, error: checkErr } = await supabase
      .from('usuarios')
      .select('id, email');
    if (checkErr) return next(checkErr);

    if ((allUsers || []).some((u) => String(u.email || '').toLowerCase() === email)) {
      return res.status(409).json({ erro: 'Já existe um usuário cadastrado com este e-mail.' });
    }

    const senhaHash = await bcrypt.hash(senha, BCRYPT_ROUNDS);
    const { data: created, error: insertErr } = await supabase
      .from('usuarios')
      .insert({ nome, email, senha: senhaHash })
      .select('id, nome, email, data_criacao')
      .single();

    if (insertErr) return next(insertErr);

    return res.status(201).json({
      mensagem: 'Usuário cadastrado com sucesso.',
      usuario: created
    });
  } catch (err) {
    return next(err);
  }
}

async function update(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de usuário inválido.' });
    }

    const nome = sanitizeText(req.body.nome);
    const email = sanitizeText(req.body.email).toLowerCase();
    const senha = req.body.senha !== undefined ? String(req.body.senha) : '';

    if (!nome || nome.length < 3) {
      return res.status(400).json({ erro: 'Informe o nome completo do usuário (mínimo 3 caracteres).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    }
    if (senha && senha.length < 6) {
      return res.status(400).json({ erro: 'A nova senha deve possuir no mínimo 6 caracteres.' });
    }

    const { data: allUsers, error: fetchErr } = await supabase
      .from('usuarios')
      .select('id, email');
    if (fetchErr) return next(fetchErr);

    if (!(allUsers || []).some((u) => u.id === id)) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    if ((allUsers || []).some((u) => u.id !== id && String(u.email || '').toLowerCase() === email)) {
      return res.status(409).json({ erro: 'Este e-mail já está em uso por outro usuário.' });
    }

    const updates = { nome, email };
    if (senha) {
      updates.senha = await bcrypt.hash(senha, BCRYPT_ROUNDS);
    }

    const { data: updated, error: updateErr } = await supabase
      .from('usuarios')
      .update(updates)
      .eq('id', id)
      .select('id, nome, email, data_criacao')
      .single();

    if (updateErr) return next(updateErr);

    return res.json({
      mensagem: 'Usuário atualizado com sucesso.',
      usuario: updated
    });
  } catch (err) {
    return next(err);
  }
}

async function remove(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ erro: 'ID de usuário inválido.' });
    }

    if (req.user && req.user.id === id) {
      return res.status(400).json({ erro: 'Não é possível excluir o próprio usuário conectado.' });
    }

    const [{ data: allUsers, error: countErr }, { data: tutoresData, error: tutErr }] = await Promise.all([
      supabase.from('usuarios').select('id, email'),
      supabase.from('tutores').select('email')
    ]);
    if (countErr) return next(countErr);
    if (tutErr) return next(tutErr);

    const tutorEmails = new Set(
      (tutoresData || []).map((t) => String(t.email || '').toLowerCase())
    );
    const staffUsers = (allUsers || []).filter(
      (u) => !tutorEmails.has(String(u.email || '').toLowerCase())
    );

    if (staffUsers.length <= 1) {
      return res.status(400).json({ erro: 'O sistema deve manter pelo menos um usuário ativo.' });
    }

    const { data: deleted, error: deleteErr } = await supabase
      .from('usuarios')
      .delete()
      .eq('id', id)
      .select('id');

    if (deleteErr) return next(deleteErr);
    if (!deleted || !deleted.length) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    return res.json({ mensagem: 'Usuário removido com sucesso.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  create,
  update,
  remove
};
