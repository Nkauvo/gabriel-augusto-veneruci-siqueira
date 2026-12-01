const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const supabase = require('./config/db');
const {
  requirePageAuth,
  requireTutorPageAuth
} = require('./middlewares/authMiddleware');
const errorHandler = require('./middlewares/errorHandler');

const authRoutes = require('./routes/authRoutes');
const portalRoutes = require('./routes/portalRoutes');
const usuariosRoutes = require('./routes/usuariosRoutes');
const tutoresRoutes = require('./routes/tutoresRoutes');
const petsRoutes = require('./routes/petsRoutes');
const agendamentosRoutes = require('./routes/agendamentosRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const app = express();
app.set('trust proxy', 1);
const frontendDir = path.resolve(__dirname, '../../frontend');

app.use(
  helmet({
    contentSecurityPolicy: false
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Healthcheck via Supabase
app.get('/api/health', async (_req, res) => {
  try {
    const { error } = await supabase.from('usuarios').select('id', { head: true, count: 'exact' });
    if (error) {
      return res.status(503).json({ status: 'error', database: error.message });
    }
    return res.json({ status: 'ok', database: 'supabase_connected' });
  } catch (err) {
    return res.status(503).json({ status: 'error', database: err.message });
  }
});

// Rotas da API
app.use('/api/auth', authRoutes);
app.use('/api/portal', portalRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/tutores', tutoresRoutes);
app.use('/api/pets', petsRoutes);
app.use('/api/agendamentos', agendamentosRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Página inicial pública (Portal e cadastro do tutor)
app.get(['/', '/index.html'], (_req, res) => {
  return res.sendFile(path.join(frontendDir, 'index.html'));
});

// Área autenticada exclusiva do Tutor
for (const tutorRoute of ['/tutor', '/tutor.html']) {
  app.get(tutorRoute, requireTutorPageAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    return res.sendFile(path.join(frontendDir, 'tutor.html'));
  });
}

// Proteção explícita das páginas internas antes do static
const protectedPages = [
  { route: '/dashboard', file: 'dashboard.html' },
  { route: '/dashboard.html', file: 'dashboard.html' },
  { route: '/tutores', file: 'tutores.html' },
  { route: '/tutores.html', file: 'tutores.html' },
  { route: '/pets', file: 'pets.html' },
  { route: '/pets.html', file: 'pets.html' },
  { route: '/agendamentos', file: 'agendamentos.html' },
  { route: '/agendamentos.html', file: 'agendamentos.html' },
  { route: '/usuarios', file: 'usuarios.html' },
  { route: '/usuarios.html', file: 'usuarios.html' }
];

for (const page of protectedPages) {
  app.get(page.route, requirePageAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    return res.sendFile(path.join(frontendDir, page.file));
  });
}

// Arquivos públicos (login.html, css, js)
app.use(express.static(frontendDir, { index: false }));

app.use('/api/*', (_req, res) => {
  return res.status(404).json({ erro: 'Endpoint da API não encontrado.' });
});

app.use((_req, res) => {
  return res.redirect('/');
});

app.use(errorHandler);

module.exports = app;
