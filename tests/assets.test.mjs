import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const EXAMS = ['ccarp', 'ccdvp'];
const FILES = ['data.json', 'vi.json', 'kw.json', 'study.json', 'link.json'];

test('all CCAR-P and CCDV-P JSON datasets exist and parse cleanly', () => {
  for (const exam of EXAMS) {
    for (const file of FILES) {
      const p = path.join('public', exam, file);
      assert.ok(fs.existsSync(p), `missing ${p}`);
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
      assert.ok(parsed && typeof parsed === 'object', `invalid JSON object in ${p}`);
    }
    const data = JSON.parse(fs.readFileSync(path.join('public', exam, 'data.json'), 'utf8'));
    assert.ok(Array.isArray(data) && data.length > 0, `${exam}/data.json must be non-empty array`);
  }
  const ccarpData = JSON.parse(fs.readFileSync('public/ccarp/data.json', 'utf8'));
  assert.equal(ccarpData.length, 196);
});
