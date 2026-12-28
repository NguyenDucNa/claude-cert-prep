# Claude Cert Prep (CCAR-P & CCDV-P)

Static web application for practicing Anthropic Claude Professional certification exams (**CCAR-P** and **CCDV-P**) with Vietnamese explanations, study guides, mock exams, and `localStorage`-only progress persistence.

- **Production URL:** https://cert.telestore.online/
- **Exams included:**
  - `CCAR-P` (`?exam=ccarp`, default) — Anthropic Claude Certified Architect – Professional (196 questions)
  - `CCDV-P` (`?exam=ccdvp`) — Anthropic Claude Certified Developer – Professional

## Project Structure

- `public/index.html` — Single-page static UI (no backend APIs, `localStorage` persistence only)
- `public/ccarp/` — CCAR-P datasets (`data.json`, `vi.json`, `kw.json`, `study.json`, `link.json`)
- `public/ccdvp/` — CCDV-P datasets (`data.json`, `vi.json`, `kw.json`, `study.json`, `link.json`)
- `wrangler.jsonc` — Cloudflare Workers Static Assets configuration
- `tests/` — Automated verification tests (`node --test`)

## Commands

```bash
# Run automated tests
node --test tests/*.test.mjs

# Local preview
npx wrangler dev

# Deploy to Cloudflare Workers
npx wrangler deploy
```
