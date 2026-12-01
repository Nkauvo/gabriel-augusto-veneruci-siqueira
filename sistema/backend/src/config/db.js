const { createClient } = require('@supabase/supabase-js');
const config = require('./env');

if (!config.supabase.url || !config.supabase.key) {
  throw new Error(
    'SUPABASE_URL e SUPABASE_KEY devem estar configurados no arquivo .env ou nas variáveis de ambiente do servidor.'
  );
}

const supabase = createClient(config.supabase.url, config.supabase.key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

module.exports = supabase;
