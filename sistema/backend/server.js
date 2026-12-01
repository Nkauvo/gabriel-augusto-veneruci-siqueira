const app = require('./src/app');
const config = require('./src/config/env');
const supabase = require('./src/config/db');

async function startServer() {
  try {
    const { error } = await supabase.from('usuarios').select('id', { head: true, count: 'exact' });
    if (error) {
      console.error('[DB] Aviso: falha ao verificar tabelas no Supabase:', error.message);
    } else {
      console.log(`[DB] Conectado ao Supabase (${config.supabase.url})`);
    }
  } catch (err) {
    console.error('[DB] Aviso: falha ao conectar inicialmente ao Supabase:', err.message);
  }

  app.listen(config.port, () => {
    console.log(`[SERVER] VetCare Clínica Veterinária rodando em http://localhost:${config.port}`);
  });
}

startServer();
