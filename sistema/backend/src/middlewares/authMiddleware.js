const jwt = require('jsonwebtoken');
const config = require('../config/env');
const supabase = require('../config/db');
const { decryptAndMaskCPF } = require('../utils/crypto');

// Armazena JTIs revogados após logout até a expiração natural do token
const revokedTokens = new Map();

function pruneRevokedTokens() {
  const nowSec = Math.floor(Date.now() / 1000);
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp && exp < nowSec) {
      revokedTokens.delete(jti);
    }
  }
}

function revokeToken(jti, exp) {
  if (!jti) return;
  pruneRevokedTokens();
  revokedTokens.set(jti, exp || Math.floor(Date.now() / 1000) + 86400);
}

function extractToken(req, cookieName = 'vetcare_token') {
  if (req.cookies && req.cookies[cookieName]) {
    return req.cookies[cookieName];
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function authenticateRequest(req) {
  const token = extractToken(req, 'vetcare_token');
  if (!token) {
    return null;
  }

  try {
    const payload = jwt.verify(token, config.jwt.secret);
    if (payload.role === 'tutor') {
      return null;
    }
    if (payload.jti && revokedTokens.has(payload.jti)) {
      return null;
    }

    const { data: user, error } = await supabase
      .from('usuarios')
      .select('id, nome, email')
      .eq('id', payload.sub)
      .maybeSingle();

    if (error || !user) {
      return null;
    }

    req.user = user;
    req.tokenPayload = payload;
    return user;
  } catch {
    return null;
  }
}

async function authenticateTutorRequest(req) {
  const token = extractToken(req, 'vetcare_tutor_token');
  if (!token) {
    return null;
  }

  try {
    const payload = jwt.verify(token, config.jwt.secret);
    if (payload.role !== 'tutor') {
      return null;
    }
    if (payload.jti && revokedTokens.has(payload.jti)) {
      return null;
    }

    const [{ data: tutor, error: tutErr }, { data: usuario, error: usrErr }] = await Promise.all([
      supabase
        .from('tutores')
        .select('id, nome, cpf, telefone, email, endereco')
        .eq('id', payload.sub)
        .maybeSingle(),
      supabase
        .from('usuarios')
        .select('id, nome, email')
        .eq('id', payload.usuario_id)
        .maybeSingle()
    ]);

    if (tutErr || usrErr || !tutor || !usuario) {
      return null;
    }

    const formattedTutor = {
      id: tutor.id,
      usuario_id: usuario.id,
      nome: tutor.nome,
      cpf_mascarado: decryptAndMaskCPF(tutor.cpf),
      telefone: tutor.telefone,
      email: tutor.email,
      endereco: tutor.endereco
    };

    req.tutor = formattedTutor;
    req.tutorTokenPayload = payload;
    return formattedTutor;
  } catch {
    return null;
  }
}

async function requireApiAuth(req, res, next) {
  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({
      erro: 'Acesso não autorizado. Faça login para continuar.'
    });
  }
  return next();
}

async function requirePageAuth(req, res, next) {
  const user = await authenticateRequest(req);
  if (!user) {
    return res.redirect('/login.html');
  }
  return next();
}

async function requireTutorApiAuth(req, res, next) {
  const tutor = await authenticateTutorRequest(req);
  if (!tutor) {
    return res.status(401).json({
      erro: 'Acesso não autorizado. Entre na sua conta de tutor para continuar.'
    });
  }
  return next();
}

async function requireTutorPageAuth(req, res, next) {
  const tutor = await authenticateTutorRequest(req);
  if (!tutor) {
    return res.redirect('/');
  }
  return next();
}

module.exports = {
  revokeToken,
  authenticateRequest,
  authenticateTutorRequest,
  requireApiAuth,
  requirePageAuth,
  requireTutorApiAuth,
  requireTutorPageAuth
};
