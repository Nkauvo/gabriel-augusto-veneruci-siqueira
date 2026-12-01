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

function extractCookie(setCookieHeader) {
  if (!setCookieHeader || !setCookieHeader.length) return '';
  return setCookieHeader[0].split(';')[0];
}

async function runTests() {
  const server = app.listen(0);
  const { port } = server.address();

  const createdIds = {
    agendamentos: [],
    pets: [],
    tutores: []
  };

  try {
    console.log('1. Testando bloqueio de acesso sem autenticação...');
    for (const protectedPage of [
      '/dashboard.html',
      '/tutores.html',
      '/pets.html',
      '/agendamentos.html',
      '/usuarios.html'
    ]) {
      const pageRes = await request(port, 'GET', protectedPage);
      assert.equal(pageRes.status, 302, `${protectedPage} deve redirecionar sem autenticação`);
      assert.equal(pageRes.headers.location, '/login.html');
    }
    const unauthApi = await request(port, 'GET', '/api/tutores');
    assert.equal(unauthApi.status, 401);
    console.log('   OK');

    console.log('2. Testando login com senha incorreta...');
    const badLogin = await request(port, 'POST', '/api/auth/login', {
      body: { identificador: 'admin@vetcare.com.br', senha: 'SenhaErrada123' }
    });
    assert.equal(badLogin.status, 401);
    assert.ok(!badLogin.headers['set-cookie'], 'Não deve emitir cookie em login inválido');
    console.log('   OK');

    console.log('3. Testando login com usuário e senha corretos...');
    const goodLogin = await request(port, 'POST', '/api/auth/login', {
      body: { identificador: 'admin@vetcare.com.br', senha: 'VetAdmin@2026' }
    });
    assert.equal(goodLogin.status, 200);
    const cookie = extractCookie(goodLogin.headers['set-cookie']);
    assert.ok(cookie.startsWith('vetcare_token='), 'Deve retornar cookie HttpOnly vetcare_token');

    const dashRes = await request(port, 'GET', '/dashboard.html', { cookie });
    assert.equal(dashRes.status, 200);
    const meRes = await request(port, 'GET', '/api/auth/me', { cookie });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json.usuario.email, 'admin@vetcare.com.br');
    console.log('   OK');

    console.log('4. Testando logout e revogação imediata da sessão...');
    const logoutRes = await request(port, 'POST', '/api/auth/logout', { cookie });
    assert.equal(logoutRes.status, 200);
    const replayAfterLogout = await request(port, 'GET', '/api/auth/me', { cookie });
    assert.equal(replayAfterLogout.status, 401, 'Token revogado no logout não pode mais autenticar');
    console.log('   OK');

    const login2 = await request(port, 'POST', '/api/auth/login', {
      body: { identificador: 'Administrador VetCare', senha: 'VetAdmin@2026' }
    });
    assert.equal(login2.status, 200);
    const authCookie = extractCookie(login2.headers['set-cookie']);

    console.log('5. Testando cadastro de tutor com criptografia de CPF...');
    const uniqueSuffix = Date.now();
    const createTutor = await request(port, 'POST', '/api/tutores', {
      cookie: authCookie,
      body: {
        nome: `Tutor Teste ${uniqueSuffix}`,
        cpf: '39053344705',
        telefone: '(11) 97777-8888',
        email: `tutorteste.${uniqueSuffix}@email.com`,
        endereco: 'Rua das Flores, 100 - Centro'
      }
    });
    assert.equal(createTutor.status, 201);
    const tutorId = createTutor.json.tutor.id;
    createdIds.tutores.push(tutorId);
    assert.equal(createTutor.json.tutor.cpf_mascarado, '***.533.447-**');

    const { data: rawTutor, error: rawErr } = await supabase
      .from('tutores')
      .select('cpf')
      .eq('id', tutorId)
      .single();
    assert.ifError(rawErr);
    assert.notEqual(rawTutor.cpf, '39053344705', 'CPF não pode ser salvo em texto plano');
    assert.equal(decryptCPF(rawTutor.cpf), '39053344705', 'CPF criptografado deve ser recuperável');
    console.log('   OK');

    console.log('6. Testando pesquisa de tutor...');
    const searchTutor = await request(
      port,
      'GET',
      `/api/tutores?busca=${encodeURIComponent(`Tutor Teste ${uniqueSuffix}`)}`,
      { cookie: authCookie }
    );
    assert.equal(searchTutor.status, 200);
    assert.equal(searchTutor.json.tutores.length, 1);
    assert.equal(searchTutor.json.tutores[0].id, tutorId);
    console.log('   OK');

    console.log('7. Testando edição de tutor sem alterar o CPF...');
    const attemptChangeCpf = await request(port, 'PUT', `/api/tutores/${tutorId}`, {
      cookie: authCookie,
      body: {
        nome: `Tutor Editado ${uniqueSuffix}`,
        cpf: '52998224725',
        telefone: '(11) 96666-5555',
        email: `tutoreditado.${uniqueSuffix}@email.com`,
        endereco: 'Av. Paulista, 500 - São Paulo'
      }
    });
    assert.equal(attemptChangeCpf.status, 400, 'Alteração de CPF deve ser bloqueada');

    const editTutor = await request(port, 'PUT', `/api/tutores/${tutorId}`, {
      cookie: authCookie,
      body: {
        nome: `Tutor Editado ${uniqueSuffix}`,
        telefone: '(11) 96666-5555',
        email: `tutoreditado.${uniqueSuffix}@email.com`,
        endereco: 'Av. Paulista, 500 - São Paulo'
      }
    });
    assert.equal(editTutor.status, 200);
    assert.equal(editTutor.json.tutor.id, tutorId);
    assert.equal(editTutor.json.tutor.cpf_mascarado, '***.533.447-**');
    console.log('   OK');

    console.log('8. Testando impedimento de cadastro de pet sem tutor...');
    const petWithoutTutor = await request(port, 'POST', '/api/pets', {
      cookie: authCookie,
      body: {
        nome: 'Rex Sem Tutor',
        especie: 'Cão',
        raca: 'SRD',
        idade: '2 anos',
        sexo: 'Macho',
        peso: 10.5
      }
    });
    assert.equal(petWithoutTutor.status, 400);
    console.log('   OK');

    console.log('9 & 10. Testando pesquisa/seleção de tutor e cadastro de pet associado...');
    const searchForPet = await request(
      port,
      'GET',
      `/api/tutores?busca=${encodeURIComponent(`Tutor Editado ${uniqueSuffix}`)}`,
      { cookie: authCookie }
    );
    assert.equal(searchForPet.status, 200);
    const selectedTutorId = searchForPet.json.tutores[0].id;

    const createPet = await request(port, 'POST', '/api/pets', {
      cookie: authCookie,
      body: {
        nome: 'Mel Teste',
        especie: 'Gato',
        raca: 'SRD',
        idade: '1 ano',
        sexo: 'Fêmea',
        peso: 3.4,
        tutor_id: selectedTutorId
      }
    });
    assert.equal(createPet.status, 201);
    const petId = createPet.json.pet.id;
    createdIds.pets.push(petId);
    assert.equal(createPet.json.pet.tutor_id, selectedTutorId);
    console.log('   OK');

    console.log('11. Testando impedimento de inconsistência entre tutor e pet no agendamento...');
    const mismatchAg = await request(port, 'POST', '/api/agendamentos', {
      cookie: authCookie,
      body: {
        tutor_id: 1,
        pet_id: petId,
        data_agendamento: '2026-12-20',
        horario: '10:00',
        tipo_atendimento: 'Consulta de Rotina',
        observacoes: 'Teste inconsistência'
      }
    });
    assert.equal(mismatchAg.status, 400);
    console.log('   OK');

    console.log('12. Testando cadastro de agendamento...');
    const createAgFar = await request(port, 'POST', '/api/agendamentos', {
      cookie: authCookie,
      body: {
        tutor_id: selectedTutorId,
        pet_id: petId,
        data_agendamento: '2026-12-28',
        horario: '15:30',
        tipo_atendimento: 'Vacinação',
        observacoes: 'Observação preservada no teste'
      }
    });
    assert.equal(createAgFar.status, 201);
    const agIdFar = createAgFar.json.agendamento.id;
    createdIds.agendamentos.push(agIdFar);
    assert.equal(createAgFar.json.agendamento.tutor.nome, `Tutor Editado ${uniqueSuffix}`);
    assert.equal(createAgFar.json.agendamento.pet.nome, 'Mel Teste');

    const createAgNear = await request(port, 'POST', '/api/agendamentos', {
      cookie: authCookie,
      body: {
        tutor_id: selectedTutorId,
        pet_id: petId,
        data_agendamento: '2026-12-02',
        horario: '08:00',
        tipo_atendimento: 'Consulta de Rotina',
        observacoes: 'Consulta mais próxima'
      }
    });
    assert.equal(createAgNear.status, 201);
    createdIds.agendamentos.push(createAgNear.json.agendamento.id);
    console.log('   OK');

    console.log('13. Testando listagem de agendamentos ordenados por data (mais próximo -> mais distante)...');
    const listAg = await request(port, 'GET', '/api/agendamentos', { cookie: authCookie });
    assert.equal(listAg.status, 200);
    const items = listAg.json.agendamentos;
    assert.ok(items.length >= 2);
    for (let i = 1; i < items.length; i += 1) {
      const prevKey = `${items[i - 1].data_agendamento} ${items[i - 1].horario}`;
      const currKey = `${items[i].data_agendamento} ${items[i].horario}`;
      assert.ok(prevKey <= currKey, `Ordenação incorreta: ${prevKey} > ${currKey}`);
    }
    console.log('   OK');

    console.log('14. Testando atualização da data de agendamento preservando os demais dados...');
    const patchDate = await request(port, 'PATCH', `/api/agendamentos/${agIdFar}/data`, {
      cookie: authCookie,
      body: { data_agendamento: '2026-12-30' }
    });
    assert.equal(patchDate.status, 200);
    const updatedAg = patchDate.json.agendamento;
    assert.equal(updatedAg.data_agendamento, '2026-12-30');
    assert.equal(updatedAg.horario, '15:30');
    assert.equal(updatedAg.tipo_atendimento, 'Vacinação');
    assert.equal(updatedAg.observacoes, 'Observação preservada no teste');
    assert.equal(updatedAg.tutor_id, selectedTutorId);
    assert.equal(updatedAg.pet_id, petId);
    console.log('   OK');

    console.log('15. Testando persistência real no Supabase...');
    const { data: persistedAg, error: agErr } = await supabase
      .from('agendamentos')
      .select('*')
      .eq('id', agIdFar)
      .single();
    assert.ifError(agErr);
    assert.equal(String(persistedAg.data_agendamento).slice(0, 10), '2026-12-30');
    assert.equal(persistedAg.observacoes, 'Observação preservada no teste');
    console.log('   OK');

    console.log('\nTODOS OS 15 TESTES OBRIGATÓRIOS PASSARAM COM SUCESSO!');
  } finally {
    if (createdIds.agendamentos.length) {
      await supabase.from('agendamentos').delete().in('id', createdIds.agendamentos);
    }
    if (createdIds.pets.length) {
      await supabase.from('pets').delete().in('id', createdIds.pets);
    }
    if (createdIds.tutores.length) {
      await supabase.from('tutores').delete().in('id', createdIds.tutores);
    }
    await new Promise((resolve) => server.close(resolve));
  }
}

runTests().catch((err) => {
  console.error('\nFALHA NOS TESTES:', err);
  process.exit(1);
});
