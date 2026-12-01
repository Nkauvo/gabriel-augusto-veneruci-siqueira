const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const supabase = require('../src/config/db');
const { decryptCPF } = require('../src/utils/crypto');

function request(serverPort, method, path, { body, cookie } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const headers = {};
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    if (cookie) {
      headers.Cookie = cookie;
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: serverPort,
        path,
        method,
        headers
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch {
            json = null;
          }
          resolve({
            status: res.statusCode,
            headers: res.headers,
            text: raw,
            json
          });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function extractCookie(setCookieHeader, name) {
  if (!setCookieHeader || !setCookieHeader.length) return '';
  const match = setCookieHeader.find((c) => c.startsWith(`${name}=`));
  return match ? match.split(';')[0] : '';
}

function generateValidCPF() {
  const base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 9));
  if (base.every((d) => d === base[0])) base[8] = (base[0] + 1) % 10;
  let sum = base.reduce((acc, d, i) => acc + d * (10 - i), 0);
  let d1 = (sum * 10) % 11;
  if (d1 >= 10) d1 = 0;
  sum = [...base, d1].reduce((acc, d, i) => acc + d * (11 - i), 0);
  let d2 = (sum * 10) % 11;
  if (d2 >= 10) d2 = 0;
  return [...base, d1, d2].join('');
}

async function runPortalTests() {
  const server = app.listen(0);
  const { port } = server.address();

  let createdTutorId = null;
  let createdEmail = null;
  let createdPetId = null;
  let createdAgId = null;

  try {
    console.log('1. Testando página inicial pública e bloqueio da área do tutor sem login...');
    const homeRes = await request(port, 'GET', '/');
    assert.equal(homeRes.status, 200);
    assert.ok(homeRes.text.includes('Criar Conta e Acessar'));

    const unauthTutorPage = await request(port, 'GET', '/tutor.html');
    assert.equal(unauthTutorPage.status, 302);
    assert.equal(unauthTutorPage.headers.location, '/');

    const unauthPortalApi = await request(port, 'GET', '/api/portal/me');
    assert.equal(unauthPortalApi.status, 401);
    console.log('   OK');

    console.log('2. Testando criação de conta de tutor...');
    const suffix = Date.now();
    const testCpf = generateValidCPF();
    createdEmail = `portaltutor.${suffix}@email.com`;
    const regRes = await request(port, 'POST', '/api/portal/register', {
      body: {
        nome: `Tutor Portal ${suffix}`,
        cpf: testCpf,
        telefone: '(11) 98888-7777',
        email: createdEmail,
        endereco: 'Rua dos Pinheiros, 321 - São Paulo - SP',
        senha: 'TutorSenha@2026'
      }
    });
    assert.equal(regRes.status, 201, `Esperado 201, recebido ${regRes.status}: ${regRes.text}`);
    createdTutorId = regRes.json.tutor.id;
    const expectedMasked = `***.${testCpf.slice(3, 6)}.${testCpf.slice(6, 9)}-**`;
    assert.equal(regRes.json.tutor.cpf_mascarado, expectedMasked);

    let tutorCookie = extractCookie(regRes.headers['set-cookie'], 'vetcare_tutor_token');
    assert.ok(tutorCookie.startsWith('vetcare_tutor_token='));

    const { data: rawTutor } = await supabase
      .from('tutores')
      .select('cpf')
      .eq('id', createdTutorId)
      .single();
    assert.equal(decryptCPF(rawTutor.cpf), testCpf);
    console.log('   OK');

    console.log('3. Testando isolamento entre Portal do Tutor e Painel Administrativo...');
    const adminPageWithTutor = await request(port, 'GET', '/dashboard.html', { cookie: tutorCookie });
    assert.equal(adminPageWithTutor.status, 302);
    assert.equal(adminPageWithTutor.headers.location, '/login.html');

    const adminApiWithTutor = await request(port, 'GET', '/api/usuarios', { cookie: tutorCookie });
    assert.equal(adminApiWithTutor.status, 401);

    const tutorOnAdminLogin = await request(port, 'POST', '/api/auth/login', {
      body: { identificador: createdEmail, senha: 'TutorSenha@2026' }
    });
    assert.equal(tutorOnAdminLogin.status, 403);

    const adminLogin = await request(port, 'POST', '/api/auth/login', {
      body: { identificador: 'admin@vetcare.com.br', senha: 'VetAdmin@2026' }
    });
    const adminCookie = extractCookie(adminLogin.headers['set-cookie'], 'vetcare_token');
    const adminUsersList = await request(port, 'GET', '/api/usuarios', { cookie: adminCookie });
    assert.equal(adminUsersList.status, 200);
    assert.ok(
      !adminUsersList.json.usuarios.some((u) => u.email === createdEmail),
      'Conta de tutor não deve aparecer na listagem de usuários administrativos'
    );
    console.log('   OK');

    console.log('4. Testando cadastro, edição de pet e agendamento pelo tutor...');
    const tutorPage = await request(port, 'GET', '/tutor.html', { cookie: tutorCookie });
    assert.equal(tutorPage.status, 200);

    const petRes = await request(port, 'POST', '/api/portal/pets', {
      cookie: tutorCookie,
      body: {
        nome: 'Bolinha',
        especie: 'Cão',
        raca: 'Lhasa Apso',
        idade: '2 anos',
        sexo: 'Macho',
        peso: 6.8
      }
    });
    assert.equal(petRes.status, 201);
    createdPetId = petRes.json.pet.id;
    assert.equal(petRes.json.pet.tutor_id, createdTutorId);

    const foreignAg = await request(port, 'POST', '/api/portal/agendamentos', {
      cookie: tutorCookie,
      body: {
        pet_id: 1,
        data_agendamento: '2026-12-20',
        horario: '10:00',
        tipo_atendimento: 'Consulta de Rotina'
      }
    });
    assert.equal(foreignAg.status, 400, 'Tutor não pode agendar para pet de outro tutor');

    const agRes = await request(port, 'POST', '/api/portal/agendamentos', {
      cookie: tutorCookie,
      body: {
        pet_id: createdPetId,
        data_agendamento: '2026-12-22',
        horario: '11:30',
        tipo_atendimento: 'Vacinação',
        observacoes: 'Levar carteirinha'
      }
    });
    assert.equal(agRes.status, 201);
    createdAgId = agRes.json.agendamento.id;

    const reschedRes = await request(port, 'PATCH', `/api/portal/agendamentos/${createdAgId}/data`, {
      cookie: tutorCookie,
      body: { data_agendamento: '2026-12-23' }
    });
    assert.equal(reschedRes.status, 200);
    assert.equal(reschedRes.json.agendamento.data_agendamento, '2026-12-23');
    assert.equal(reschedRes.json.agendamento.observacoes, 'Levar carteirinha');

    const delAgRes = await request(port, 'DELETE', `/api/portal/agendamentos/${createdAgId}`, {
      cookie: tutorCookie
    });
    assert.equal(delAgRes.status, 200);
    createdAgId = null;
    console.log('   OK');

    console.log('5. Testando logout e novo login do tutor...');
    const logoutRes = await request(port, 'POST', '/api/portal/logout', { cookie: tutorCookie });
    assert.equal(logoutRes.status, 200);
    const afterLogout = await request(port, 'GET', '/api/portal/me', { cookie: tutorCookie });
    assert.equal(afterLogout.status, 401);

    const loginRes = await request(port, 'POST', '/api/portal/login', {
      body: { email: createdEmail, senha: 'TutorSenha@2026' }
    });
    assert.equal(loginRes.status, 200);
    tutorCookie = extractCookie(loginRes.headers['set-cookie'], 'vetcare_tutor_token');
    assert.ok(tutorCookie.startsWith('vetcare_tutor_token='));
    console.log('   OK');

    console.log('\nTODOS OS TESTES DO PORTAL DO TUTOR PASSARAM COM SUCESSO!');
  } finally {
    if (createdAgId) {
      await supabase.from('agendamentos').delete().eq('id', createdAgId);
    }
    if (createdPetId) {
      await supabase.from('pets').delete().eq('id', createdPetId);
    }
    if (createdTutorId) {
      await supabase.from('tutores').delete().eq('id', createdTutorId);
    }
    if (createdEmail) {
      await supabase.from('usuarios').delete().eq('email', createdEmail);
    }
    await new Promise((resolve) => server.close(resolve));
  }
}

runPortalTests().catch((err) => {
  console.error('\nFALHA NOS TESTES DO PORTAL:', err);
  process.exit(1);
});
