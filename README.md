# Clínica Veterinária VetCare — Sistema de Gerenciamento (SAEP + Supabase)

Consulte as instruções completas de configuração do **Supabase** (`SUPABASE_URL` + `SUPABASE_KEY`), credenciais e testes em [sistema/README.md](./sistema/README.md) e a documentação técnica em [documentacao.pdf](./documentacao.pdf).

## Entregas Principais
- `sistema/` — Código-fonte completo (Frontend, Backend Node/Express com `@supabase/supabase-js`, Banco e Configurações)
- `saep_db.sql` — Script SQL PostgreSQL/Supabase de criação e população das tabelas
- `der.png` e `der.pdf` — Diagrama Entidade-Relacionamento do banco
- `documentacao.pdf` — Documentação técnica completa do sistema

## Acesso Administrativo (Painel da Clínica)
Para acessar o painel administrativo da clínica, entre pela rota `/login.html` (ou clique em **"Área da Clínica"** na página inicial `/`) e utilize uma das credenciais abaixo:

| Perfil / Nome (Usuário) | E-mail | Senha |
|---|---|---|
| `Administrador VetCare` | `admin@vetcare.com.br` | `VetAdmin@2026` |

> Também é possível entrar informando o **e-mail** ou o **nome do usuário** no campo de login administrativo. Na página inicial (`/`), os tutores podem criar uma conta própria e fazer agendamentos pelo **Portal do Tutor**.

##VERCEL: 
https://gabriel-augusto-veneruci-siqueira.vercel.app/
