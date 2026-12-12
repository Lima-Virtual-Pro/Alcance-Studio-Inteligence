import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('todos os scripts inline têm sintaxe JavaScript válida', () => {
  const scripts = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)];
  const inline = scripts.filter(([, attrs, body]) => !/\\bsrc\\s*=/.test(attrs) && !/application\\/(ld\\+json|json)/i.test(attrs) && body.trim());
  assert.ok(inline.length > 0, 'nenhum script inline foi encontrado');
  for (const [, , body] of inline) new Script(body);
});

test('marca e versão 5.2.1 estão identificadas', () => {
  assert.match(html, /Alcance Studio Inteligence 5\\.2\\.1/);
  assert.match(html, /Plataforma unificada de marketing/);
});

test('geração apresenta três abordagens editoriais distintas', () => {
  assert.match(html, /INFORMAÇÃO/);
  assert.match(html, /ENTENDA O TEMA/);
  assert.match(html, /CONVERSA ABERTA/);
  assert.match(html, /Público pretendido/);
  assert.match(html, /Informações fornecidas no briefing/);
});

test('QA editorial cobre oito verificações e informa pendências', () => {
  assert.match(html, /0\\/8/);
  assert.match(html, /Possível promessa ou alegação absoluta sem suporte/);
  assert.match(html, /Coerência mínima com o assunto/);
  assert.match(html, /Texto alternativo preenchido/);
  assert.match(html, /quality-summary/);
  assert.match(html, /remaining\+' ponto\\(s\\) precisam de revisão/);
});

test('a descrição alternativa não presume conteúdo visual inexistente', () => {
  assert.match(html, /descreva somente o que estiver visível na imagem final/);
  assert.match(html, /Descrição da imagem real/);
});
