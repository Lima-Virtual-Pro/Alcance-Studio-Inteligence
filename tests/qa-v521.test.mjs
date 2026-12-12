import { readFileSync } from 'node:fs';
import { Script, runInNewContext } from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const librarySource = readFileSync(new URL('../alcance-editorial-library.js', import.meta.url), 'utf8');
const librarySandbox = { window: {} };
runInNewContext(librarySource, librarySandbox);
const editorial = librarySandbox.window.AlcanceEditorialLibrary;

test('todos os scripts inline têm sintaxe JavaScript válida', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const inline = scripts.filter(([, attrs, body]) => !/\bsrc\s*=/.test(attrs) && !/application\/(ld\+json|json)/i.test(attrs) && body.trim());
  assert.ok(inline.length > 0, 'nenhum script inline foi encontrado');
  for (const [, , body] of inline) new Script(body);
});

test('marca e versão 5.2.2 estão identificadas', () => {
  assert.match(html, /5\.2\.2/);
  assert.match(html, /Plataforma unificada de marketing/);
});

test('geração apresenta três abordagens editoriais distintas e classificação local', () => {
  assert.match(librarySource, /INFORMAÇÃO/);
  assert.match(librarySource, /ENTENDA O TEMA/);
  assert.match(librarySource, /VAMOS CONVERSAR/);
  assert.match(librarySource, /Público:/);
  assert.match(librarySource, /Informações fornecidas no briefing/);
  assert.match(html, /AlcanceEditorialLibrary\.create/);
  assert.match(html, /alcance-editorial-library\.js/);
});

test('o formulário mantém somente o assunto como entrada obrigatória e oculta detalhes avançados', () => {
  assert.match(html, /Personalizar conteúdo \(opcional\)/);
  assert.match(html, /post-topic" required/);
});

test('QA editorial cobre oito verificações e informa pendências', () => {
  assert.match(html, /0\/8/);
  assert.match(html, /Possível promessa ou alegação absoluta sem suporte/);
  assert.match(html, /Coerência mínima com o assunto/);
  assert.match(html, /Texto alternativo preenchido/);
  assert.match(html, /quality-summary/);
  assert.match(html, /ponto\(s\) precisam de revisão/);
});

test('a descrição alternativa não presume conteúdo visual inexistente', () => {
  assert.match(librarySource, /descreva somente o que estiver visível na imagem final/);
  assert.match(librarySource, /Pendente: descreva somente o que estiver visível/);
});

test('biblioteca editorial identifica os seis segmentos prioritários', () => {
  assert.equal(editorial.classify('Vitrine e lançamento de produto').segment, 'comercio');
  assert.equal(editorial.classify('Consultoria e atendimento profissional').segment, 'servicos');
  assert.equal(editorial.classify('Curso de aprendizagem e formação').segment, 'educacao');
  assert.equal(editorial.classify('Automação e software com inteligência artificial').segment, 'tecnologia');
  assert.equal(editorial.classify('Campanha institucional de prevenção em saúde').segment, 'saude_institucional');
  assert.equal(editorial.classify('Estratégia de negócios para empresa').segment, 'negocios');
});

test('biblioteca gera três abordagens e preserva limites factuais', () => {
  const result = editorial.create({topic:'Lançamento de produto',goal:'divulgar'});
  assert.ok(result.informativa.length > 80);
  assert.ok(result.educativa.length > 80);
  assert.ok(result.convite.length > 80);
  assert.equal(result.segment, 'Comércio');
  assert.match(result.informativa, /não foram fornecidos dados específicos/i);
  assert.match(result.informativa, /nenhum deles será presumido/i);
  assert.match(result.alt, /^Pendente:/);
});

test('biblioteca utiliza fatos fornecidos sem fabricar condições comerciais', () => {
  const result = editorial.create({topic:'Novo serviço de consultoria',facts:'Atendimento remoto\nPrazo informado: 3 dias'});
  assert.match(result.informativa, /Atendimento remoto/);
  assert.match(result.informativa, /Prazo informado: 3 dias/);
  assert.equal(result.segment, 'Serviços');
});
