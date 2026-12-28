# Claude Cert Prep (CCAR-P & CCDV-P) — Short Design

**Date:** 2026-12-28
**Status:** Approved

## Intent & Why
A colleague built an Anthropic Claude certification study app hosted on `https://cert-claude-ano.vercel.app/`, but the Vercel domain has accessibility issues. The goal is to clone the UI and full question/study datasets for **CCAR-P** and **CCDV-P**, store them in a dedicated GitHub repository (`NguyenDucNa/claude-cert-prep`), and redeploy as a 100% static site on Cloudflare Workers Static Assets under `cert.telestore.online`.

## Goals & Non-Goals
- **Goals:**
  - Preserve full dataset fidelity for `ccarp/` (196 questions) and `ccdvp/` (`data.json`, `vi.json`, `kw.json`, `study.json`, `link.json` for each).
  - Preserve all study features: **Học nhanh**, **Thi thử**, **Tra cứu**, **Tài liệu**, **EN / VI** language toggle, domain/progress filters, keyboard shortcuts, and `localStorage` persistence.
  - Default exam set is **CCAR-P** (`?exam=ccarp`), with switcher between **CCAR-P** and **CCDV-P**.
  - Host on Cloudflare Workers Static Assets (`claude-cert-prep`) bound to custom domain `cert.telestore.online`.
  - Push source + data + Wrangler config to new GitHub repo `NguyenDucNa/claude-cert-prep`.
- **Non-Goals:**
  - No `CCAR-F` exam data or switcher entry.
  - No backend APIs (`/api/auth`, `/api/progress`, `/api/visit`), no login UI, no cross-device sync, no visit counter.
  - No hosting on `homesv1` or Cloudflare Tunnel changes.

## Constraints
- Static assets only (`public/index.html`, `public/ccarp/*.json`, `public/ccdvp/*.json`).
- Zero network calls to `/api/*` (no 404/console errors from removed endpoints).
- `wrangler.jsonc` uses current compatibility date (`2026-12-28`) and enables `observability.enabled` + `observability.traces.enabled`.
- Custom domain `cert.telestore.online` must not collide with existing DNS records on `telestore.online` (`home`, `ielts`, `monitor`, `vault`, `bot`, `wish`).

## Approaches Considered
1. **Approach A (Selected): Cloudflare Workers Static Assets + Custom Domain (`cert.telestore.online`)**
   - Matches existing `bot.telestore.online` and `wish.telestore.online` setup on the same zone.
   - Global CDN, automatic HTTPS, zero server maintenance, independent of `homesv1` uptime.
2. **Approach B (Rejected): Self-host Docker Nginx on `homesv1` + Cloudflare Tunnel**
   - Depends on home server and home internet uptime.

## Decisions Made
- Repository: `NguyenDucNa/claude-cert-prep`
- Cloudflare Worker name: `claude-cert-prep`
- Custom domain: `cert.telestore.online`
- Default exam: `ccarp` (`CCAR-P`)
- Progress storage: browser `localStorage` only
