import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function stripJsoncComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
}

test('wrangler.jsonc configures static assets, observability, and custom domain', () => {
  assert.ok(fs.existsSync('wrangler.jsonc'), 'missing wrangler.jsonc');
  const cfg = JSON.parse(stripJsoncComments(fs.readFileSync('wrangler.jsonc', 'utf8')));
  assert.equal(cfg.name, 'claude-cert-prep');
  assert.equal(cfg.compatibility_date, '2026-12-28');
  assert.equal(cfg.assets?.directory, './public');
  assert.equal(cfg.observability?.enabled, true);
  assert.equal(cfg.observability?.traces?.enabled, true);
  assert.ok(
    Array.isArray(cfg.routes) &&
      cfg.routes.some((r) => r.pattern === 'cert.telestore.online' && r.custom_domain === true),
    'missing custom_domain route for cert.telestore.online'
  );
});
