# CCAR-P Set 2 (`ccarp2`) — Parallel Theory Lecture & Side Panel Design

**Date:** 2026-12-29
**Scope:** Exclusive to `CCAR-P · Bộ 2 (CloudExam)` (`id: 'ccarp2'`); other exam sets (`ccarp`, `ccdvp`, `ccarf`) remain untouched.

## Intent & Goals
- Provide full CloudExam theory lectures (all 39 tasks, `1.1`–`7.3`) directly inside `cert.telestore.online` as static assets (`public/ccarp2/lectures.json`, lazy-loaded only when `ccarp2` is opened).
- Serve two distinct study contexts with the same underlying lecture data:
  1. **Lessons tab (`lessons`) — Theory-first parallel split-view:** Full lecture card on the left and task questions card on the right, both scrolling independently (`calc(100vh - ...)`), with a compact top task-selector toolbar (`☰ Bài X.Y ▾`, `50/50 | Đọc | Đề`, `← / →`).
  2. **Practice tab (`practice`) — Exam-first progressive disclosure:** Preserve the multi-select Domain + Task + `#n` sidebar and single-question focus, and add an on-demand `📘 Bài giảng X.Y` button (shortcut `L`) that opens a right-side expandable theory drawer synced to the active question's task (`Esc` / `✕` to close). Automatically hidden in Mock Exam mode.

## Approaches Considered
1. **Top task selector + wide 50/50 parallel split in Lessons, plus expandable right Side Panel in Practice (Selected):** Widens `.shell` to `1560px` in `ccarp2` Lessons so both cards hit optimal `65–75ch` reading width; keeps Practice uncluttered until the user requests theory.
2. **Always-on 3-column layout in Lessons:** Keeps the 39-task rail visible, but squeezes cards to `~520px` on 1440px laptops. Rejected.

## UX & Accessibility Details
- Optimal reading measure (`65–75ch`, `line-height: 1.65`) inside `.lec-body`, full light/dark theme support for tables (`.ltable`), callouts (`.lcallout`), and Good/Bad architecture comparison boxes (`.ldcols`, `.ldtone-bad`, `.ldtone-good`).
- Responsive `< 1024px`: Lessons switches to a compact segmented toggle (`Lý thuyết | Câu hỏi (N)`); Practice side panel opens as a slide-over drawer (`max-width: 92vw`) with backdrop.
- Keyboard: `L` toggles the theory panel in Practice (when not typing in an input or in Mock Exam); `Esc` closes the task picker popover or theory side panel.
