import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('public/index.html', 'utf8');
const css = fs.readFileSync('public/styles.css', 'utf8');
const js = fs.readFileSync('public/app.js', 'utf8');

test('index.html shell includes breadcrumb, 4 tabs, lang/theme toggles, and links assets', () => {
  assert.match(html, /<link rel="stylesheet" href="styles\.css">/);
  assert.match(html, /<script src="app\.js" defer><\/script>/);
  assert.match(html, /<link rel="icon" href="data:image\/svg\+xml,/);
  assert.match(html, /id="crumb"/);
  assert.match(html, /data-view="lessons"/);
  assert.match(html, /data-view="practice"/);
  assert.match(html, /data-view="cards"/);
  assert.match(html, /data-view="review"/);
  assert.match(html, /id="langsw"/);
  assert.match(html, /id="theme"/);
});

test('styles.css implements warm editorial Phiếu thi design system and multi-view layouts', () => {
  assert.match(css, /--page:#EAE6E1/);
  assert.match(css, /--acc:#974324/);
  assert.match(css, /Newsreader/);
  assert.match(css, /Be Vietnam Pro/);
  assert.match(css, /\.exam-row\{/);
  assert.match(css, /\.lab\{/);
  assert.match(css, /\.rail\{/);
  assert.match(css, /\.scorebar\{/);
  assert.match(css, /\.card3d\{/);
  assert.match(css, /\.qgrid\{/);
  assert.match(css, /\.qcell\{/);
  assert.match(css, /\.dom-chips\{/);
  assert.match(css, /\.task-drop\{/);
  assert.match(css, /\.qtable\{/);
  assert.match(css, /\.code-blk\{/);
  assert.match(css, /\.icode\{/);
  assert.match(css, /\.split-panes\{/);
  assert.match(css, /\.lec-side\{/);
  assert.match(css, /\.mob-bar\{/);
});

test('app.js supports all 5 exam sets, parallel lectures, side panel, Practice sidebar picker, rich formatting, zero APIs, and valid JS', () => {
  assert.match(js, /id:\s*'ccarp'/);
  assert.match(js, /id:\s*'ccarp2'/);
  assert.match(js, /id:\s*'ccaof'/);
  assert.match(js, /hasLectures:\s*true/);
  assert.match(js, /id:\s*'ccdvp'/);
  assert.match(js, /id:\s*'ccarf'/);
  assert.match(js, /data-q-jump=/);
  assert.match(js, /data-exam-jump=/);
  assert.match(js, /id="pf-doms"/);
  assert.match(js, /data-pf-dom=/);
  assert.match(js, /id="btn-pf-task-drop"/);
  assert.match(js, /data-pf-task=/);
  assert.match(js, /id="btn-p-lec"/);
  assert.match(js, /id="exam-dom"/);
  assert.match(js, /function formatRichText\(/);
  assert.match(js, /function extractPipeTable\(/);
  assert.match(js, /function renderLectureContent\(/);
  for (const fn of ['renderHome', 'renderLessons', 'renderPractice', 'renderCards', 'renderReview']) {
    assert.match(js, new RegExp(`function ${fn}\\(`), `missing ${fn}`);
  }
  for (const src of [html, css, js]) {
    assert.doesNotMatch(src, /\/api\/auth/);
    assert.doesNotMatch(src, /\/api\/progress/);
    assert.doesNotMatch(src, /\/api\/visit/);
  }
  assert.doesNotThrow(() => new Function(js));
});
