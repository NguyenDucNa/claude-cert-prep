import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('public/index.html', 'utf8');

test('EXAMS contains ccarf, ccarp, and ccdvp and defaults to ccarp', () => {
  assert.match(html, /const EXAMS=\{[\s\S]*?ccarf:\{[\s\S]*?ccarp:\{[\s\S]*?ccdvp:\{/);
  assert.match(html, /if\(!ok\(id\)\)id='ccarp';/);
  assert.match(html, /<span id="ecode">CCAR-P<\/span>/);
});

test('contains zero backend API calls, login UI, visit counter, or dangling queue()', () => {
  assert.doesNotMatch(html, /\/api\/auth/);
  assert.doesNotMatch(html, /\/api\/progress/);
  assert.doesNotMatch(html, /\/api\/visit/);
  assert.doesNotMatch(html, /id="acct"/);
  assert.doesNotMatch(html, /id="visits"/);
  assert.doesNotMatch(html, /acctUI\(/);
  assert.doesNotMatch(html, /\bqueue\(/);
});

test('includes inline SVG favicon, editorial UI tokens, theme toggle, and valid script', () => {
  assert.match(html, /<link rel="icon" href="data:image\/svg\+xml,/);
  assert.match(html, /--page:#EAE6E1/);
  assert.match(html, /--acc:#974324/);
  assert.match(html, /Newsreader/);
  assert.match(html, /Be Vietnam Pro/);
  assert.match(html, /id="theme"/);
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(m, 'script block not found');
  assert.doesNotThrow(() => new Function(m[1]));
});
