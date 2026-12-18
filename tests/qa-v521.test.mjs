import { readFileSync } from 'node:fs';
import { Script, runInNewContext } from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const librarySource = readFileSync(new URL('../alcance-editorial-library.js', import.meta.url), 'utf8');
const commercialSource = readFileSync(new URL('../alcance-commercial-workspace.js', import.meta.url), 'utf8');
const sandbox = { window: {} };
runInNewContext(librarySource, sandbox);
const editorial = sandbox.window.AlcanceEditorialLibrary;

test('scripts inline mantêm sintaxe JavaScript válida', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const inline = scripts.filter(([, attrs, body]) => !/\bsrc\s*=/.test(attrs) && !/application\/(ld\+json|json)/i.test(attrs) && body.trim());
  assert.ok(inline.length > 0);
  for (const [, , body] of inline) new Script(body);
  new Script(librarySource);
  new Script(commercialSource);
});

test('versão 5.4.3 e módulo comercial estão identificados', () => {
  assert.match(html, /5\.4\.3/);
  assert.match(html, /alcance-commercial-workspace\.js/);
  assert.match(html, /Workspace comercial/);
  assert.match(html, /id="main-account-entry"/);
  assert.match(html, /\.\/config\.js\?v=5\.4\.3/);
  assert.match(html, /window\.APP_CONFIG\?\.SUPABASE_URL/);
  assert.match(html, /id="auth-google"/);
});

test('navegação comercial é adicionada e as views existentes permanecem', () => {
  assert.match(html, /data-view="commercial"/);
  assert.match(html, /commercial:'Workspace comercial'/);
  for (const view of ['dashboard','creator','positive','calendar','strategy','studio5','results','accounts','settings']) {
    assert.ok(html.includes('data-view="'+view+'"'), 'view existente ausente: '+view);
  }
});

test('workspace inclui clientes, campanhas, aprovações, métricas e exportação', () => {
  for (const marker of ['cw-client-form','cw-campaign-form','cw-metric-form','Em aprovação','Aprovada','Concluída','cw-export']) {
    assert.ok(commercialSource.includes(marker), 'recurso ausente: '+marker);
  }
});

test('workspace informa armazenamento local e origem manual das métricas', () => {
  assert.match(commercialSource, /localmente neste navegador/);
  assert.match(commercialSource, /métricas informadas/);
  assert.match(commercialSource, /não publica automaticamente/);
});

test('biblioteca editorial preserva os seis segmentos', () => {
  assert.equal(editorial.classify('Vitrine e lançamento de produto').segment, 'comercio');
  assert.equal(editorial.classify('Consultoria e atendimento profissional').segment, 'servicos');
  assert.equal(editorial.classify('Curso de aprendizagem e formação').segment, 'educacao');
  assert.equal(editorial.classify('Automação e software com inteligência artificial').segment, 'tecnologia');
  assert.equal(editorial.classify('Campanha institucional de prevenção em saúde').segment, 'saude_institucional');
  assert.equal(editorial.classify('Estratégia de negócios para empresa').segment, 'negocios');
});

test('biblioteca gera três variantes e preserva salvaguardas factuais', () => {
  const result = editorial.create({topic:'Lançamento de produto'});
  assert.ok(result.informativa.length > 80);
  assert.ok(result.educativa.length > 80);
  assert.ok(result.convite.length > 80);
  assert.match(result.informativa, /não foram fornecidos dados específicos/i);
});

test('configuração Supabase fica recolhida e a conta usa configuração pública automática', () => {
  assert.match(html, /<details id="cloud-admin-config">/);
  assert.match(html, /type="password"[^>]*id="cloud-key"|id="cloud-key"[^>]*type="password"/);
  assert.match(html, /publishedConfig&&configOk\(publishedConfig\)/);
  assert.match(html, /id="cloud-login-form"/);
});

test('sessão do Supabase é compartilhada entre Inteligência e conta principal', () => {
  assert.match(html, /sb-xacuawtdrdqjoyxmkykg-auth-token/);
  assert.match(html, /function importSharedSupabaseSession\(\)/);
  assert.match(html, /importSharedSupabaseSession\(\)/);
  assert.match(html, /addEventListener\('storage'/);
  assert.match(html, /localStorage\.removeItem\('sb-xacuawtdrdqjoyxmkykg-auth-token'\)/);
});

test('falha de workspace ou integrações não transforma usuário autenticado em visitante', () => {
  assert.match(html, /Conta autenticada; espaço de trabalho indisponível/);
  assert.match(html, /Fila não carregada; sessão mantida/);
  assert.match(html, /Contas sociais não carregadas; sessão mantida/);
  assert.match(html, /Sessão não validada:/);
});

test('OAuth Google usa PKCE com Web Crypto e troca do authorization code', () => {
  assert.match(html, /window\.crypto\.getRandomValues/);
  assert.match(html, /window\.crypto\.subtle\.digest/);
  assert.match(html, /grant_type=pkce/);
  assert.match(html, /code_verifier/);
  assert.match(html, /code_challenge_method/);
});
