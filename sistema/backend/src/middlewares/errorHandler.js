function errorHandler(err, req, res, _next) {
  console.error('[ERRO]', err);

  // Código 23505 no PostgreSQL: violação de chave única (UNIQUE)
  if (err && err.code === '23505') {
    return res.status(409).json({
      erro: 'Já existe um registro cadastrado com os dados únicos informados.'
    });
  }

  // Código 23503 no PostgreSQL: violação de chave estrangeira (FOREIGN KEY)
  if (err && err.code === '23503') {
    return res.status(409).json({
      erro: 'Este registro possui vínculos ativos no sistema e não pode ser removido.'
    });
  }

  const status = err.status || 500;
  const message = status >= 500
    ? 'Erro interno no servidor. Tente novamente.'
    : err.message;

  return res.status(status).json({ erro: message });
}

module.exports = errorHandler;
