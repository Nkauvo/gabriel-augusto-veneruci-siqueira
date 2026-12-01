const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const supabase = require('../config/db');
const config = require('../config/env');
const { sanitizeText } = require('../utils/validators');
const { revokeToken } = require('../middlewares/authMiddleware');

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    maxAge: 8 * 60 * 60 * 1000,
    path: '/'
  };
}

async function login(req, res, next) {
  try {
    const identificador = sanitizeText(req.body.identificador || req.body.email || req.body.usuario);
    const senha = String(req.body.senha ?? '');

    if (!identificador || !senha) {
      return res.status(400).json({
        erro: 'Informe o usuário ou e-mail e a senha para entrar.'
      });
    }

    const { data: usuarios, error } = await supabase
      .from('usuarios')
      .select('id, nome, email, senha');

    if (error) {
      return next(error);
    }

    const alvo = identificador.toLowerCase();
    const usuario =
      (usuarios || []).find((u) => String(u.email || '').toLowerCase() === alvo) ||
      (usuarios || []).find((u) => String(u.nome || '').toLowerCase() === alvo);

    if (!usuario) {
      return res.status(401).json({
        erro: 'Usuário, e-mail ou senha inválidos.'
      });
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha);
    if (!senhaValida) {
      return res.status(401).json({
        erro: 'Usuário, e-mail ou senha inválidos.'
      });
    }

    const { data: tutores, error: tutErr } = await supabase
      .from('tutores')
      .select('id, email');
    if (tutErr) {
      return next(tutErr);
    }

    const userEmailLower = String(usuario.email || '').toLowerCase();
    const isTutorAccount = (tutores || []).some(
      (t) => String(t.email || '').toLowerCase() === userEmailLower
    );
    if (isTutorAccount) {
      return res.status(403).json({
        erro: 'Esta conta pertence a um tutor. Acesse pelo Portal do Tutor na página inicial.'
      });
    }

    const jti = crypto.randomUUID();
    const token = jwt.sign(
      {
        sub: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        role: 'admin',
        jti
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    res.cookie('vetcare_token', token, getCookieOptions());

    return res.json({
      mensagem: 'Login realizado com sucesso.',
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email
      }
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res) {
  if (req.tokenPayload && req.tokenPayload.jti) {
    revokeToken(req.tokenPayload.jti, req.tokenPayload.exp);
  }
  res.clearCookie('vetcare_token', { path: '/' });
  return res.json({ mensagem: 'Sessão encerrada com sucesso.' });
}

async function me(req, res) {
  return res.json({ usuario: req.user });
}

module.exports = {
  login,
  logout,
  me
};
