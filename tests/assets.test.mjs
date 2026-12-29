import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const EXAMS = [
  { name: 'ccarf', dir: 'public', minCount: 173 },
  { name: 'ccarp', dir: 'public/ccarp', minCount: 196 },
  { name: 'ccarp2', dir: 'public/ccarp2', minCount: 196 },
  { name: 'ccdvp', dir: 'public/ccdvp', minCount: 454 },
];
const FILES = ['data.json', 'vi.json', 'kw.json', 'study.json', 'link.json'];

test('all CCAR-F, CCAR-P (Set 1 & 2), and CCDV-P JSON datasets exist and parse cleanly', () => {
  for (const exam of EXAMS) {
    for (const file of FILES) {
      const p = path.join(exam.dir, file);
      assert.ok(fs.existsSync(p), `missing ${p}`);
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      assert.ok(parsed && typeof parsed === 'object', `invalid JSON object in ${p}`);
    }
    const data = JSON.parse(fs.readFileSync(path.join(exam.dir, 'data.json'), 'utf8'));
    assert.ok(Array.isArray(data) && data.length === exam.minCount, `${exam.name}/data.json expected ${exam.minCount} items, got ${data.length}`);
  }
  const lectures = JSON.parse(fs.readFileSync('public/ccarp2/lectures.json', 'utf8'));
  assert.equal(Object.keys(lectures).length, 39, 'expected 39 lectures in public/ccarp2/lectures.json');
  assert.ok(lectures['3.1'] && lectures['3.1'].html.length > 1000, 'lecture 3.1 should have full HTML');
  assert.ok(fs.existsSync('public/lectures.css'), 'missing public/lectures.css');
  for (const [id, v] of Object.entries(lectures)) {
    assert.ok(!v.html.includes('data-state="loading"'), `lecture ${id} still has unrendered Mermaid placeholder`);
  }
});
