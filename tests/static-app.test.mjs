import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('public/index.html', 'utf8');

test('EXAMS contains only ccarp and ccdvp and defaults to ccarp', () => {
  assert.match(html, /const EXAMS=\{[\s\S]*?ccarp:\{[\s\S]*?ccdvp:\{/);
  assert.doesNotMatch(html, /ccarf:\{/);
  assert.match(html, /if\(!ok\(id\)\)id='ccarp';/);
  assert.match(html, /<span id="ecode">CCAR-P<\/span>/);
  assert.doesNotMatch(html, /<span id="ecode">CCAR-F<\/span>/);
});

test('contains zero backend API calls, login UI, or visit counter', () => {
  assert.doesNotMatch(html, /\/api\/auth/);
  assert.doesNotMatch(html, /\/api\/progress/);
  assert.doesNotMatch(html, /\/api\/visit/);
  assert.doesNotMatch(html, /id="acct"/);
  assert.doesNotMatch(html, /id="visits"/);
  assert.doesNotMatch(html, /acctUI\(/);
  assert.doesNotMatch(html, /\bqueue\(/);
});

test('includes inline SVG favicon and syntactically valid script block', () => {
  assert.match(html, /<link rel="icon" href="data:image\/svg\+xml,/);
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(m, 'script block not found');
  assert.doesNotThrow(() => new Function(m[1]));
});
