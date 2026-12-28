# Claude Cert Prep (CCAR-P & CCDV-P) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clone the CCAR-P and CCDV-P exam datasets and static UI from `https://cert-claude-ano.vercel.app/`, strip out CCAR-F and backend auth/sync/visit APIs, push to a new GitHub repo `NguyenDucNa/claude-cert-prep`, and deploy to Cloudflare Workers Static Assets at `https://cert.telestore.online/`.

**Architecture:** Pure static web app served from `public/` (`public/index.html`, `public/ccarp/*.json`, `public/ccdvp/*.json`) via Cloudflare Workers Static Assets configured in `wrangler.jsonc`. All user study progress persists in browser `localStorage` with zero `/api/*` requests.

**Tech Stack:** Static HTML/CSS/JS, JSON datasets, Node.js (`node --test`) for automated verification, GitHub (`create_github_repository` + `git`), Cloudflare Workers Static Assets (`cloudflare` MCP API + `wrangler.jsonc`).

**Spec:** `docs/superpowers/specs/2026-12-28-claude-cert-prep-design.md`

## Global Constraints

- Only two exams exist in `EXAMS`: `ccarp` (default) and `ccdvp`; `ccarf` is removed.
- Zero runtime `fetch()` calls to `/api/auth`, `/api/progress`, or `/api/visit`.
- Login UI (`#acct`) and visit counter (`#visits`) are removed/hidden; `#savest` displays static local-storage status.
- All 10 JSON files (`data.json`, `vi.json`, `kw.json`, `study.json`, `link.json` for both `ccarp/` and `ccdvp/`) are valid JSON and non-empty.
- `wrangler.jsonc` sets `"name": "claude-cert-prep"`, `"compatibility_date": "2026-12-28"`, `"assets": { "directory": "./public" }`, `"observability": { "enabled": true, "traces": { "enabled": true } }`, and `"routes": [{ "pattern": "cert.telestore.online", "custom_domain": true }]`.
- Existing DNS records on `telestore.online` (`home`, `ielts`, `monitor`, `vault`, `bot`, `wish`) must remain untouched.

## Review Focus

- Navigating to `/` with a stale `localStorage.getItem('cert-exam') === 'ccarf'` or `?exam=ccarf` falls back cleanly to `ccarp` without errors.
- Navigating to `/?exam=ccdvp` loads CCDV-P cleanly and switches back to `/?exam=ccarp` cleanly.
- Opening the page produces zero `/api/*` network calls and zero uncaught JS exceptions when answering questions, toggling EN/VI, or switching tabs (`Học nhanh`, `Thi thử`, `Tra cứu`, `Tài liệu`).
- `favicon.ico` or missing icons do not break rendering; optional `favicon.svg` / inline SVG icon prevents 404 console noise.
- Custom domain `https://cert.telestore.online/` serves HTTP 200 with valid TLS, renders CCAR-P (196 questions) and CCDV-P, and does not affect any other subdomain on `telestore.online`.

---

### Task 1: Initialize Repository & Download CCAR-P / CCDV-P Assets

**Files:**
- Create: `public/index.html` (raw clone from upstream, to be cleaned in Task 2)
- Create: `public/ccarp/data.json`, `public/ccarp/vi.json`, `public/ccarp/kw.json`, `public/ccarp/study.json`, `public/ccarp/link.json`
- Create: `public/ccdvp/data.json`, `public/ccdvp/vi.json`, `public/ccdvp/kw.json`, `public/ccdvp/study.json`, `public/ccdvp/link.json`
- Create: `.gitignore`
- Test: `tests/assets.test.mjs`

**Interfaces:**
- Consumes: `https://cert-claude-ano.vercel.app/` (upstream static files)
- Produces: `public/index.html`, `public/ccarp/*.json`, `public/ccdvp/*.json`, initialized git repo with remote `NguyenDucNa/claude-cert-prep`

- [ ] **Step 1: Create GitHub repository `NguyenDucNa/claude-cert-prep` and initialize local git repo**

Use `create_github_repository` with `name: "claude-cert-prep"`, `description: "Anthropic Claude Certified Architect & Developer (CCAR-P / CCDV-P) static study app"`, `private: false`.
Initialize git in `/home/antigravity/NguyenDucNa/claude-cert-prep` on branch `main`, add `origin`, and create `.gitignore` ignoring `node_modules/`, `.wrangler/`, `.DS_Store`.

- [ ] **Step 2: Write the failing asset integrity test in `tests/assets.test.mjs`**

```js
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `node --test tests/assets.test.mjs`
Expected: FAIL with missing `public/ccarp/data.json`.

- [ ] **Step 4: Download `index.html` and all 10 JSON files into `public/`**

Download from `https://cert-claude-ano.vercel.app/` into `public/index.html` and `public/{ccarp,ccdvp}/{data,vi,kw,study,link}.json` using `curl -fsSL`.

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test tests/assets.test.mjs`
Expected: PASS (1/1 passing).

- [ ] **Step 6: Commit**

```bash
git add .gitignore docs/ public/ tests/assets.test.mjs
git commit -m "chore: import CCAR-P and CCDV-P datasets and upstream index.html"
```

---

### Task 2: Strip CCAR-F and Backend Auth/Sync/Visit Calls from `public/index.html`

**Files:**
- Modify: `public/index.html`
- Test: `tests/static-app.test.mjs`

**Interfaces:**
- Consumes: `public/index.html` from Task 1
- Produces: Static-only `public/index.html` supporting `ccarp` (default) and `ccdvp` with zero `/api/*` references, inline SVG favicon, and `localStorage`-only persistence

- [ ] **Step 1: Write the failing static-app tests in `tests/static-app.test.mjs`**

Assert against `public/index.html`:
1. Contains `ccarp:` and `ccdvp:` in `EXAMS`, does NOT contain `ccarf:` in `EXAMS`.
2. Default fallback exam id is `'ccarp'` (so stale `localStorage` `'ccarf'` or `?exam=ccarf` falls back to `'ccarp'`).
3. Header default markup shows `CCAR-P` (not `CCAR-F`).
4. Contains zero occurrences of `/api/auth`, `/api/progress`, or `/api/visit`.
5. Does not render login button text (`Đăng nhập`) or call `acctUI()`.
6. Includes an inline `<link rel="icon" href="data:image/svg+xml,...">` to avoid `/favicon.ico` 404s.
7. Inline `<script>` block parses cleanly as valid JavaScript (checked via `new Function(scriptBody)`).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/static-app.test.mjs`
Expected: FAIL on `ccarf` presence and `/api/*` references.

- [ ] **Step 3: Edit `public/index.html` to make it 100% static for CCAR-P & CCDV-P**

1. Add inline SVG `<link rel="icon" ...>` in `<head>`.
2. Update header initial HTML (`#ecode`, `#ename`, `#sub`) to `CCAR-P` defaults; remove `<div class="acct hidden" id="acct"></div>` and `<p class="visits hidden" id="visits"></p>`.
3. Update `EXAMS` to contain only `ccarp` (first) and `ccdvp`, change fallback `if(!ok(id))id='ccarp';`, and remove the obsolete `ccaf-*` migration line.
4. Simplify sync block: keep `stat(t,c)` and no-op `queue()`/`flushAll()` stubs (so all existing `saveHist()`/`saveSess()`/`savePrefs()` calls continue saving to `localStorage` unchanged), remove `webAdapter`, `acctUI`, `acctOpen`, `authSubmit`, `signedOut`, `logout`, `connectWeb`, `connectClaude`, and set initial `#savest` to `'Lưu tiến độ trên trình duyệt này'` (`class="loc"`).
5. Remove the `/api/visit` counter IIFE at the bottom of the script.

- [ ] **Step 4: Run all tests to verify they pass**

Run: `node --test tests/*.test.mjs`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add public/index.html tests/static-app.test.mjs
git commit -m "feat: strip CCAR-F and backend APIs for static local-storage mode"
```

---

### Task 3: Add Wrangler Configuration, README, and Push to GitHub

**Files:**
- Create: `wrangler.jsonc`
- Create: `README.md`
- Test: `tests/config.test.mjs`

**Interfaces:**
- Consumes: `public/` directory from Task 2
- Produces: Valid `wrangler.jsonc`, `README.md`, and pushed `main` branch on `https://github.com/NguyenDucNa/claude-cert-prep`

- [ ] **Step 1: Write the failing config test in `tests/config.test.mjs`**

Assert `wrangler.jsonc` (parsed after stripping comments) has:
- `name === 'claude-cert-prep'`
- `compatibility_date === '2026-12-28'`
- `assets.directory === './public'`
- `observability.enabled === true` and `observability.traces.enabled === true`
- `routes` contains `{ pattern: 'cert.telestore.online', custom_domain: true }`

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/config.test.mjs`
Expected: FAIL with `wrangler.jsonc` missing.

- [ ] **Step 3: Create `wrangler.jsonc` and `README.md`**

Write `wrangler.jsonc` matching the exact schema above, and a concise `README.md` documenting local preview (`npx serve public` / `npx wrangler dev`), test command (`node --test`), and deployment (`npx wrangler deploy`).

- [ ] **Step 4: Run all tests to verify they pass**

Run: `node --test tests/*.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit and push to GitHub**

```bash
git add wrangler.jsonc README.md tests/config.test.mjs
git commit -m "chore: add Cloudflare Workers config and README"
git push -u origin main
```

---

### Task 4: Deploy to Cloudflare Workers Static Assets & Bind `cert.telestore.online`

**Files:**
- None modified (deployment + live verification)

**Interfaces:**
- Consumes: `public/` files and `wrangler.jsonc` settings from Tasks 1–3, Cloudflare MCP `execute` and `dns_records` tools
- Produces: Live Worker `claude-cert-prep` serving `public/` assets on `https://cert.telestore.online/`

- [ ] **Step 1: Upload static assets and deploy Worker `claude-cert-prep` via Cloudflare API**

Use Cloudflare MCP `execute` (Workers Assets Upload Session API: `POST /accounts/{account_id}/workers/scripts/claude-cert-prep/assets-upload-session`, upload missing asset hashes with the upload JWT, then `PUT /accounts/{account_id}/workers/scripts/claude-cert-prep` with `assets: { jwt }`, `compatibility_date: "2026-12-28"`, `observability: { enabled: true, traces: { enabled: true } }`).

- [ ] **Step 2: Attach custom domain `cert.telestore.online` to `claude-cert-prep`**

Use Cloudflare MCP `execute` (`PUT /accounts/{account_id}/workers/domains` with `hostname: "cert.telestore.online"`, `service: "claude-cert-prep"`, `environment: "production"`, `zone_id: "2c66b5ca5b91585ad257ccbd8178e8a4"`).

- [ ] **Step 3: Verify DNS integrity on `telestore.online`**

Call Cloudflare MCP `dns_records` on `telestore.online` and confirm `cert.telestore.online` exists (`AAAA 100::`, proxied) and all 6 existing records (`home`, `ielts`, `monitor`, `vault`, `bot`, `wish`) are untouched.

- [ ] **Step 4: End-to-end live verification in browser**

Use the `browser` subagent to visit:
1. `https://cert.telestore.online/` — verify HTTP 200, defaults to **CCAR-P** (196 câu), no login button, no visit counter, zero `/api/*` or JS console errors, switching EN/VI and answering a question works and persists in `localStorage`.
2. `https://cert.telestore.online/?exam=ccdvp` — verify **CCDV-P** loads cleanly with all tabs (`Học nhanh`, `Thi thử`, `Tra cứu`, `Tài liệu`).
3. `https://cert.telestore.online/?exam=ccarf` — verify graceful fallback to **CCAR-P** with zero errors.
