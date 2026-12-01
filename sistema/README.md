# Sistema de Gerenciamento para Clínica Veterinária (VetCare)

Sistema web completo (Full Stack) desenvolvido para o gerenciamento de **usuários**, **tutores**, **pets** e **agendamentos veterinários**, utilizando **Supabase (PostgreSQL)** via `@supabase/supabase-js` (`SUPABASE_URL` + `SUPABASE_KEY`), autenticação segura, criptografia de CPF e conformidade com a LGPD.

---

## Tecnologias Utilizadas

- **Frontend:** HTML5, CSS3 e JavaScript (interface responsiva para desktop, tablet e celular)
- **Backend:** Node.js + Express
- **Banco de Dados:** Supabase (PostgreSQL) via `@supabase/supabase-js`
- **Autenticação:** JWT armazenado em cookie `HttpOnly` com lista de revogação no logout
- **Criptografia:** `bcrypt` (hash de senhas) e AES-256-GCM (criptografia de CPF)
- **Segurança:** `helmet`, validação no frontend e backend, consultas via SDK parametrizado

---

## Como Configurar e Executar com Supabase

### 1. Pré-requisitos
- Node.js 18+ (testado com v22.16.0)
- Conta e projeto no [Supabase](https://supabase.com)

### 2. Criar as Tabelas e Dados Iniciais no Supabase (`saep_db.sql`)
1. Acesse o painel do seu projeto no Supabase.
2. No menu lateral, clique em **SQL Editor** → **New query**.
3. Copie todo o conteúdo do arquivo `saep_db.sql` (ou `sistema/database/saep_db.sql`), cole no editor e clique em **Run**.
4. Isso criará as tabelas `usuarios`, `tutores`, `pets` e `agendamentos`, configurará chaves primárias, estrangeiras, restrições de integridade e inserirá os registros iniciais de exemplo.

### 3. Configurar `SUPABASE_URL` e `SUPABASE_KEY` no `.env`
O arquivo `sistema/backend/.env` utiliza as variáveis:
```env
SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_KEY=sua_chave_supabase
```
> **Observação de segurança:** Em ambiente de produção, recomenda-se utilizar a chave secreta do servidor (`secret` / `service_role`) no `.env` com RLS habilitado no Supabase.

### 4. Instalar Dependências e Iniciar o Servidor
```powershell
cd sistema/backend
npm install
npm start
```
Acesse no navegador: **http://localhost:3000** (página inicial / Portal do Tutor) ou **http://localhost:3000/login.html** (área administrativa da clínica).

---

## Credenciais Iniciais de Demonstração (Área Administrativa — `/login.html`)

| Nome (Usuário) | E-mail | Senha |
|---|---|---|
| `Administrador VetCare` | `admin@vetcare.com.br` | `VetAdmin@2026` |
| `Dra. Camila Ferreira` | `dra.camila@vetcare.com.br` | `VetCamila@2026` |
| `Carlos Eduardo Lima` | `carlos@vetcare.com.br` | `VetCarlos@2026` |

> É possível fazer login informando o **e-mail** ou o **nome do usuário**.

---

## Testes Automatizados

Após executar `saep_db.sql` no Supabase SQL Editor, execute:

```powershell
cd sistema/backend
npm test
```

A suíte `tests/mandatory.test.js` valida todos os 15 fluxos obrigatórios de autenticação, tutores, pets, agendamentos e persistência no Supabase.
