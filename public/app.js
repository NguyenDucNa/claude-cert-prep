(() => {
  'use strict';

  const L4 = ['A', 'B', 'C', 'D'];
  const CERTS = [
    {
      id: 'ccarp',
      code: 'CCAR-P · Bộ 1',
      name: 'Claude Certified Architect – Professional (Bộ gốc)',
      dir: 'ccarp/',
      color: '#974324',
      n: 60,
      mins: 120,
      totalQ: 196,
      totalTasks: 39,
    },
    {
      id: 'ccarp2',
      code: 'CCAR-P · Bộ 2',
      name: 'Claude Certified Architect – Professional (CloudExam)',
      dir: 'ccarp2/',
      color: '#B45309',
      n: 60,
      mins: 120,
      totalQ: 196,
      totalTasks: 39,
      hasLectures: true,
    },
    {
      id: 'ccaof',
      code: 'CCAO-F',
      name: 'Claude Certified AI Operations – Foundations (CloudExam)',
      dir: 'ccaof/',
      color: '#7C3AED',
      n: 60,
      mins: 120,
      totalQ: 196,
      totalTasks: 21,
      hasLectures: true,
    },
    {
      id: 'ccdvp',
      code: 'CCDV-P',
      name: 'Claude Certified Developer – Professional',
      dir: 'ccdvp/',
      color: '#2F6BD0',
      n: 60,
      mins: 120,
      totalQ: 454,
      totalTasks: 25,
    },
    {
      id: 'ccarf',
      code: 'CCAR-F',
      name: 'Claude Certified Architect – Foundations',
      dir: '',
      color: '#1F7A4D',
      n: 60,
      mins: 135,
      totalQ: 173,
      totalTasks: 30,
    },
  ];
  const CERT_MAP = Object.fromEntries(CERTS.map((c) => [c.id, c]));

  const LS = {
    get(k, fallback) {
      try {
        const v = localStorage.getItem(k);
        return v == null ? fallback : JSON.parse(v);
      } catch {
        return fallback;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch {}
    },
  };

  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function findBalancedJson(str, fromIdx) {
    const start = str.indexOf('{', fromIdx);
    if (start === -1) return null;
    let depth = 0;
    let inStr = false;
    let escaped = false;
    for (let i = start; i < str.length; i++) {
      const ch = str[i];
      if (inStr) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          const raw = str.slice(start, i + 1);
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              return { start, end: i + 1, raw, parsed };
            }
          } catch {}
          return findBalancedJson(str, start + 1);
        }
      }
    }
    return null;
  }

  function highlightPlainSegment(text) {
    return esc(text).replace(/\b([a-z][a-z0-9]*(?:_[a-z0-9]+)+)\b/g, '<code class="icode">$1</code>');
  }

  function formatInline(raw) {
    const str = String(raw == null ? '' : raw);
    if (!str) return '';
    // Split on backtick spans first so code inside `...` is preserved verbatim
    const chunks = str.split(/(`[^`]+`)/g);
    return chunks
      .map((chunk) => {
        if (chunk.length >= 2 && chunk.startsWith('`') && chunk.endsWith('`')) {
          return `<code class="icode">${esc(chunk.slice(1, -1))}</code>`;
        }
        // Highlight inline JSON objects inside non-backtick text
        let out = '';
        let pos = 0;
        while (pos < chunk.length) {
          const hit = findBalancedJson(chunk, pos);
          if (!hit) {
            out += highlightPlainSegment(chunk.slice(pos));
            break;
          }
          out += highlightPlainSegment(chunk.slice(pos, hit.start));
          out += `<code class="icode">${esc(hit.raw)}</code>`;
          pos = hit.end;
        }
        return out;
      })
      .join('');
  }

  function renderHtmlTable(headers, rows) {
    const isMetric = (v) => /^\s*[<>~±$€]?\d[\d.,]*(\s*(%|ms|s|m|h|KB|MB|GB|TB|tokens?|req\/s))?\s*$/i.test(v);
    const colIsNum = headers.map((_, ci) => rows.length > 0 && rows.every((r) => isMetric(r[ci] || '')));
    const thead = `<thead><tr>${headers
      .map((h, ci) => `<th${colIsNum[ci] ? ' class="num"' : ''}>${formatInline(h)}</th>`)
      .join('')}</tr></thead>`;
    const tbody = `<tbody>${rows
      .map(
        (r) =>
          `<tr>${r
            .map((cell, ci) => `<td${colIsNum[ci] ? ' class="num"' : ''}>${formatInline(cell)}</td>`)
            .join('')}</tr>`
      )
      .join('')}</tbody>`;
    return `<div class="qtable-wrap"><table class="qtable">${thead}${tbody}</table></div>`;
  }

  function extractPipeTable(str) {
    if ((str.match(/\|/g) || []).length < 4) return null;
    // 1. Multi-line Markdown pipe table
    if (str.includes('\n')) {
      const lines = str.split('\n');
      const start = lines.findIndex((l) => l.includes('|'));
      if (start !== -1) {
        let end = start;
        while (end < lines.length && lines[end].includes('|')) end++;
        const tblLines = lines
          .slice(start, end)
          .map((l) => l.trim().replace(/^\||\|$/g, ''))
          .filter((l) => !/^[-:\s|]+$/.test(l));
        if (tblLines.length >= 2) {
          const parsed = tblLines.map((l) => l.split('|').map((c) => c.trim()));
          const cols = parsed[0].length;
          if (cols >= 2 && parsed.every((r) => r.length === cols)) {
            return {
              before: lines.slice(0, start).join('\n').trim(),
              headers: parsed[0],
              rows: parsed.slice(1),
              after: lines.slice(end).join('\n').trim(),
            };
          }
        }
      }
    }
    // 2. Flattened single-line pipe table (e.g. "Effort | Accuracy | p99 time low | 95.8% | 2.4 s medium | ...")
    const firstPipe = str.indexOf('|');
    const prefix = str.slice(0, firstPipe);
    const lastBreak = Math.max(prefix.lastIndexOf('. '), prefix.lastIndexOf(': '));
    const before = lastBreak !== -1 ? str.slice(0, lastBreak + 1).trim() : '';
    const rest = (lastBreak !== -1 ? str.slice(lastBreak + 2) : str).trim();
    const parts = rest.split('|').map((p) => p.trim());
    if (parts.length < 5) return null;

    let after = '';
    const lastPart = parts[parts.length - 1];
    const tailMatch = lastPart.match(/^(.+?\d+(?:\.\d+)?(?:\s*(?:%|ms|s|MB|GB|KB))?)\s+([A-ZÀ-Ỹ].*[?.!])$/);
    if (tailMatch) {
      parts[parts.length - 1] = tailMatch[1].trim();
      after = tailMatch[2].trim();
    }

    const boundaryRe = /^(.+?\d+(?:\.\d+)?(?:\s*(?:%|ms|s|MB|GB|KB)))\s+([A-Za-zÀ-ỹ0-9_-]+)$/;
    const splitIdxs = [];
    for (let i = 1; i < parts.length - 1; i++) {
      if (boundaryRe.test(parts[i])) splitIdxs.push(i);
    }
    if (!splitIdxs.length) return null;

    const step = splitIdxs.length >= 2 ? splitIdxs[1] - splitIdxs[0] : parts.length - 1 - splitIdxs[0];
    const cols = step + 1;
    if (cols < 2 || cols > 8 || (parts.length - 1) % step !== 0) return null;

    const flatCells = [];
    for (let i = 0; i < parts.length; i++) {
      if (i > 0 && i < parts.length - 1 && i % step === 0) {
        const m = parts[i].match(boundaryRe);
        if (m) {
          flatCells.push(m[1].trim(), m[2].trim());
        } else {
          // Header-to-row-1 boundary: split off the last token as row 1's first column
          const hm = parts[i].match(/^(.+?)\s+([A-Za-zÀ-ỹ0-9_-]+)$/);
          if (!hm) return null;
          flatCells.push(hm[1].trim(), hm[2].trim());
        }
      } else {
        flatCells.push(parts[i]);
      }
    }
    if (flatCells.length < cols * 2 || flatCells.length % cols !== 0) return null;
    const headers = flatCells.slice(0, cols);
    const rows = [];
    for (let i = cols; i < flatCells.length; i += cols) {
      rows.push(flatCells.slice(i, i + cols));
    }
    return { before, headers, rows, after };
  }

  function formatRichText(raw, opts = {}) {
    const str = String(raw == null ? '' : raw);
    if (!str) return '';
    if (!opts.block) return formatInline(str);

    const tbl = extractPipeTable(str);
    if (tbl) {
      return `${tbl.before ? `<span>${formatInline(tbl.before)}</span>` : ''}${renderHtmlTable(tbl.headers, tbl.rows)}${tbl.after ? `<span class="qtail">${formatInline(tbl.after)}</span>` : ''}`;
    }

    const jHit = findBalancedJson(str, 0);
    if (jHit && jHit.raw.length >= 80) {
      const before = str.slice(0, jHit.start).trim();
      const after = str.slice(jHit.end).trim();
      const pretty = JSON.stringify(jHit.parsed, null, 2);
      return `${before ? `<span>${formatInline(before)}</span>` : ''}<pre class="code-blk"><code>${esc(pretty)}</code></pre>${after ? `<span class="qtail">${formatInline(after)}</span>` : ''}`;
    }

    return formatInline(str);
  }

  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const fmtTime = (sec) => {
    const s = Math.max(0, sec | 0);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (x) => String(x).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  };

  /* ── Persistent state ── */
  const state = Object.assign(
    {
      view: 'home', // 'home' | 'lessons' | 'practice' | 'cards' | 'review'
      cert: 'ccarp',
      lang: 'vi', // 'vi' (song ngữ) | 'en' (chỉ tiếng Anh)
      tasks: {}, // { [certId]: taskId }
      openDoms: {}, // { [certId + ':' + domN]: true }
    },
    LS.get('ccp-state-v2', {})
  );

  // Answers per cert: { [qNum]: { pick: 'A'|'B'|'C'|'D', ok: boolean, at: number } }
  const answersCache = {};
  function getAnswers(certId) {
    if (!answersCache[certId]) {
      answersCache[certId] = LS.get(`ccp-ans-${certId}`, {}) || {};
    }
    return answersCache[certId];
  }
  function saveAnswers(certId) {
    LS.set(`ccp-ans-${certId}`, getAnswers(certId));
  }

  // Flashcards progress per cert: { [termLower]: 'known' | 'learning' }
  const cardsCache = {};
  function getCardProg(certId) {
    if (!cardsCache[certId]) {
      cardsCache[certId] = LS.get(`ccp-cards-${certId}`, {}) || {};
    }
    return cardsCache[certId];
  }
  function saveCardProg(certId) {
    LS.set(`ccp-cards-${certId}`, getCardProg(certId));
  }

  function saveState() {
    LS.set('ccp-state-v2', {
      view: state.view,
      cert: state.cert,
      lang: state.lang,
      tasks: state.tasks,
      openDoms: state.openDoms,
    });
  }

  /* ── Runtime cache & ephemeral state ── */
  const DB = {}; // { [certId]: { data, byN, vi, study, link, tasksList, byTask, taskToDom, gloss } }
  let railMobileOpen = false;
  let revealAllInTask = false;
  let practiceMode = 'quick'; // 'quick' | 'exam' | 'exam-done'
  let practiceFilter = { doms: [], tasks: [], set: 'all', shuf: false };
  let taskDropOpen = false;
  let lessonSplitMode = 'split'; // 'split' | 'read' | 'prac'
  let lessonMobTab = 'lec'; // 'lec' | 'q'
  let lessonPickerOpen = false;
  let practiceLecOpen = false;
  let examSession = null; // { certId, qs, picks, i, dom, left, done, timer }
  let quickSession = null; // { certId, qs, i, revealed: {} }
  const optOrder = {}; // { [certId + ':' + qn]: [origIdx0, origIdx1, origIdx2, origIdx3] }
  function shuffleOptOrder(certId, qn, len = 4) {
    const key = `${certId}:${qn}`;
    const base = Array.from({ length: len }, (_, i) => i);
    const prev = (optOrder[key] || base).join(',');
    let next = shuffle(base);
    if (len > 1 && next.join(',') === prev) next = shuffle(base);
    optOrder[key] = next;
  }
  let cardDeck = { sig: '', queue: [], idx: 0, flip: false, filter: 'due' };
  let reviewFilter = { q: '', dom: '', st: 'all', openN: null };

  /* ── Data loading ── */
  async function loadCert(certId) {
    if (DB[certId]) return DB[certId];
    const meta = CERT_MAP[certId];
    if (!meta) throw new Error('Unknown cert: ' + certId);
    const reqFiles = ['data.json', 'vi.json', 'study.json', 'link.json'];
    if (meta.hasLectures) reqFiles.push('lectures.json');
    const fetched = await Promise.all(
      reqFiles.map((f) =>
        fetch(meta.dir + f).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status} for ${meta.dir + f}`);
          return r.json();
        })
      )
    );
    const [data, vi, study, link, lectures] = fetched;
    const byN = {};
    data.forEach((q) => {
      byN[q.n] = q;
    });
    const tasksList = [];
    const byTask = {};
    const taskToDom = {};
    (study.domains || []).forEach((dom) => {
      (dom.tasks || []).forEach((t) => {
        tasksList.push(t);
        byTask[t.id] = [];
        taskToDom[t.id] = dom;
      });
    });
    const qLinks = (link && link.q) || {};
    data.forEach((q) => {
      const info = qLinks[String(q.n)];
      const tid = info && info.t;
      if (tid && byTask[tid]) {
        byTask[tid].push(q);
      } else if (tasksList.length) {
        byTask[tasksList[0].id].push(q);
      }
    });
    DB[certId] = {
      meta,
      data,
      byN,
      vi: vi || {},
      study,
      link: qLinks,
      lectures: lectures || null,
      gloss: (link && link.g) || [],
      tasksList,
      byTask,
      taskToDom,
    };
    return DB[certId];
  }

  /* ── Stats helpers ── */
  function taskStat(db, taskId) {
    const qs = db.byTask[taskId] || [];
    const ans = getAnswers(db.meta.id);
    let answered = 0;
    let correct = 0;
    qs.forEach((q) => {
      const a = ans[q.n];
      if (a) {
        answered++;
        if (a.ok) correct++;
      }
    });
    const total = qs.length;
    const done = total > 0 && answered === total && correct === total;
    return { total, answered, correct, done, partial: answered > 0 && !done };
  }

  function certSummary(certId) {
    const meta = CERT_MAP[certId];
    const ans = getAnswers(certId);
    const entries = Object.values(ans);
    const answered = entries.length;
    const correct = entries.filter((x) => x.ok).length;
    const wrong = entries.filter((x) => !x.ok).length;
    let doneTasks = 0;
    if (DB[certId]) {
      DB[certId].tasksList.forEach((t) => {
        if (taskStat(DB[certId], t.id).done) doneTasks++;
      });
    }
    return {
      totalQ: DB[certId] ? DB[certId].data.length : meta.totalQ,
      totalTasks: DB[certId] ? DB[certId].tasksList.length : meta.totalTasks,
      doneTasks,
      answered,
      correct,
      wrong,
    };
  }

  function currentTaskId(db) {
    const saved = state.tasks[db.meta.id];
    if (saved && db.byTask[saved]) return saved;
    return db.tasksList[0] ? db.tasksList[0].id : null;
  }

  /* ── Theme & Language & Chrome ── */
  function initTheme() {
    const root = document.documentElement;
    const btn = document.getElementById('theme');
    const getCur = () => {
      const t = root.getAttribute('data-theme');
      if (t) return t;
      return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    };
    try {
      const saved = localStorage.getItem('cert-theme');
      if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);
    } catch {}
    if (btn) {
      btn.addEventListener('click', () => {
        const next = getCur() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try {
          localStorage.setItem('cert-theme', next);
        } catch {}
      });
    }
  }

  function syncUrl() {
    try {
      const u = new URL(location.href);
      if (state.view === 'home') {
        u.search = '';
      } else {
        u.searchParams.set('exam', state.cert);
        u.searchParams.set('view', state.view);
        if (state.view === 'lessons' && state.tasks[state.cert]) {
          u.searchParams.set('task', state.tasks[state.cert]);
        } else {
          u.searchParams.delete('task');
        }
      }
      history.replaceState(null, '', u.pathname + u.search);
    } catch {}
  }

  function applyChrome() {
    const isHome = state.view === 'home';
    document.body.classList.toggle('at-list', isHome);
    const crumb = document.getElementById('crumb');
    crumb.classList.toggle('in', !isHome);
    const meta = CERT_MAP[state.cert] || CERTS[0];
    document.getElementById('crumb-here').innerHTML = `<span class="dot" style="--c:${meta.color}"></span>${esc(meta.code)}`;
    document.title = isHome ? 'Chứng chỉ Claude — Học theo bài & Luyện đề' : `${meta.code} · Chứng chỉ Claude`;
    document.querySelectorAll('#tabs button').forEach((b) => {
      const active = b.dataset.view === state.view;
      b.classList.toggle('on', active);
      b.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('#langsw button').forEach((b) => {
      b.classList.toggle('on', b.dataset.l === state.lang);
    });
    syncUrl();
  }

  function stopExamTimer() {
    if (examSession && examSession.timer) {
      clearInterval(examSession.timer);
      examSession.timer = null;
    }
  }

  /* ── Shared Question Card HTML ── */
  function renderQuestionCard(db, q, idx, opts = {}) {
    const ansMap = getAnswers(db.meta.id);
    const saved = opts.customPick !== undefined ? opts.customPick : ansMap[q.n];
    const showResult = Boolean(opts.forceReveal || (saved && !opts.examMode));
    const userPick = saved ? (typeof saved === 'string' ? saved : saved.pick) : null;
    const isBi = state.lang === 'vi';
    const vq = db.vi[String(q.n)] || {};
    const linkInfo = db.link[String(q.n)];

    let scnHtml = '';
    if (q.s) {
      scnHtml = `<div class="qscn"><b>Tình huống</b><div>${formatRichText(q.s, { block: true })}</div>${isBi && vq.s ? `<span class="vi">${formatRichText(vq.s, { block: true })}</span>` : ''}</div>`;
    }

    const rawOpts = q.o || [];
    const customOrder = optOrder[`${db.meta.id}:${q.n}`];
    const order =
      customOrder && customOrder.length === rawOpts.length
        ? customOrder
        : rawOpts.map((_, i) => i);
    const origToDisp = {};
    order.forEach((origIdx, dispIdx) => {
      const entry = rawOpts[origIdx];
      const origLetter = Array.isArray(entry) ? entry[0] : L4[origIdx];
      origToDisp[origLetter] = L4[dispIdx];
    });
    const dispOf = (origL) => origToDisp[origL] || origL;

    const optsHtml = order
      .map((origIdx, dispIdx) => {
        const entry = rawOpts[origIdx];
        const origLetter = Array.isArray(entry) ? entry[0] : L4[origIdx];
        const dispLetter = L4[dispIdx];
        const text = Array.isArray(entry) ? entry[1] : entry;
        const isCorrect = origLetter === q.a;
        const isUser = userPick === origLetter;
        let cls = 'opt';
        let mark = '';
        if (opts.examMode && !opts.forceReveal) {
          if (isUser) cls += ' sel';
        } else if (showResult) {
          cls += ' done';
          if (isCorrect) {
            cls += ' correct';
            mark = '✓';
          } else if (isUser && !isCorrect) {
            cls += ' wrong';
            mark = '✕';
          }
        }
        const viOptRaw = isBi && vq.o && vq.o[origIdx];
        const viOptText = Array.isArray(viOptRaw) ? viOptRaw[1] : viOptRaw;
        const viOpt = viOptText ? `<span class="ovi">${formatRichText(viOptText)}</span>` : '';
        const whyOpt =
          showResult && !isCorrect && q.x && q.x[origLetter]
            ? `<span class="owhy"><b>Vì sao sai:</b> ${formatRichText(q.x[origLetter])}</span>`
            : '';
        return `<li><button type="button" class="${cls}" data-pick="${q.n}" data-l="${origLetter}" ${showResult && !opts.examMode ? 'disabled' : ''}>
          <span class="k">${dispLetter}</span>
          <span class="otxt">${formatRichText(text)}${viOpt}${whyOpt}</span>
          <span class="mark">${mark}</span>
        </button></li>`;
      })
      .join('');

    let feedbackHtml = '';
    if (showResult) {
      const dispAns = dispOf(q.a);
      const dispPick = userPick ? dispOf(userPick) : null;
      const verdictHtml = userPick
        ? userPick === q.a
          ? `<div class="verdict ok">✓ Chính xác — Đáp án ${dispAns}</div>`
          : `<div class="verdict bad">✕ Bạn chọn ${dispPick} — Đáp án đúng là ${dispAns}</div>`
        : `<div class="verdict ok">Đáp án đúng: ${dispAns}</div>`;
      feedbackHtml = `${verdictHtml}
        <div class="reveal">
          ${linkInfo && linkInfo.d ? `<div class="sig"><b>Dấu hiệu nhận biết:</b> ${formatRichText(linkInfo.d)}</div>` : ''}
          ${q.w ? `<div><span class="lbl">Vì sao ${dispAns} đúng</span><p>${formatRichText(q.w)}</p></div>` : ''}
          ${q.k ? `<div class="memo"><b>Ghi nhớ:</b> ${formatRichText(q.k)}</div>` : ''}
        </div>`;
    }

    const taskTag =
      opts.showTaskLink && linkInfo && linkInfo.t
        ? `<button type="button" class="btn sm link" data-goto-task="${esc(linkInfo.t)}">📘 Bài ${esc(linkInfo.t)} ›</button>`
        : '';

    const resetQBtn =
      saved && !opts.examMode
        ? `<button type="button" class="btn sm" style="margin-left:auto" data-reset-q="${q.n}" title="Xóa đáp án và đảo thứ tự A/B/C/D để làm lại">↺ Làm lại</button>`
        : '';

    return `<article class="qcard" id="q-${q.n}" data-q="${q.n}">
      <div class="qhead">
        <span>Câu ${idx + 1}</span>
        <span class="qbadge">#${q.n}</span>
        ${opts.showDom ? `<span>${esc(q.dom)}</span>` : ''}
        ${taskTag}
        ${resetQBtn}
      </div>
      ${scnHtml}
      <div class="qstem">${formatRichText(q.q, { block: true })}${isBi && vq.q ? `<span class="vi">${formatRichText(vq.q, { block: true })}</span>` : ''}</div>
      <ul class="opts">${optsHtml}</ul>
      ${feedbackHtml}
    </article>`;
  }

  /* ── 1. VIEW: LANDING PAGE (HOME) ── */
  function renderHome() {
    const totalQ = CERTS.reduce((acc, c) => acc + c.totalQ, 0);
    const totalTasks = CERTS.reduce((acc, c) => acc + c.totalTasks, 0);

    // Resume card
    const curCert = CERT_MAP[state.cert] || CERTS[0];
    const curSum = certSummary(curCert.id);
    const lastTask = state.tasks[curCert.id];
    const hasStarted = curSum.answered > 0 || Boolean(lastTask);
    const resumeHtml = hasStarted
      ? `<section class="resume">
          <div class="rs-txt">
            <span class="rs-k">Học tiếp chỗ đang dở</span>
            <h2>${esc(curCert.code)} — ${esc(curCert.name)}</h2>
            <span class="rs-m"><span class="dot" style="--c:${curCert.color}"></span>${lastTask ? `Bài ${esc(lastTask)} · ` : ''}Đã làm ${curSum.answered}/${curSum.totalQ} câu · Đúng ${curSum.correct}${curSum.wrong ? ` · ${curSum.wrong} câu đang sai` : ''}</span>
          </div>
          <button type="button" class="btn primary" data-open-cert="${curCert.id}" data-open-view="lessons">Học tiếp →</button>
        </section>`
      : `<section class="resume">
          <div class="rs-txt">
            <span class="rs-k">Mới bắt đầu?</span>
            <h2>Bắt đầu với CCAR-P — Architect Professional</h2>
            <span class="rs-m"><span class="dot" style="--c:${CERTS[0].color}"></span>${CERTS[0].totalTasks} bài học có trọng số domain · ${CERTS[0].totalQ} câu hỏi kèm giải thích tiếng Việt</span>
          </div>
          <button type="button" class="btn primary" data-open-cert="ccarp" data-open-view="lessons">Bắt đầu học →</button>
        </section>`;

    const rowsHtml = CERTS.map((c) => {
      const s = certSummary(c.id);
      const pct = s.totalQ ? Math.round((s.correct / s.totalQ) * 100) : 0;
      const weakBtn = s.wrong
        ? `<button type="button" class="pr-line weak" data-open-wrong="${c.id}">⚠ ${s.wrong} câu đang sai — ôn ngay →</button>`
        : `<span class="pr-line">Chưa có câu sai nào</span>`;
      return `<div class="exam-row" style="--c:${c.color}">
        <div class="ex-name">
          <div class="ex-code"><span class="dot"></span>${esc(c.code)} <span>· ${c.totalTasks} bài · ${c.totalQ} câu</span></div>
          <h3>${esc(c.name)}</h3>
          <span class="ex-next">Đề thi thật: ${c.n} câu · ${c.mins} phút · Giải thích song ngữ Anh – Việt</span>
        </div>
        <div class="prog">
          <span class="bar"><i style="width:${pct}%"></i></span>
          <span class="pr-line">Đúng <b>${s.correct}/${s.totalQ}</b> câu (${pct}%) · Đã làm ${s.answered}</span>
          ${weakBtn}
        </div>
        <div class="ex-acts">
          <button type="button" class="btn primary sm" data-open-cert="${c.id}" data-open-view="lessons">Học theo bài</button>
          <button type="button" class="btn sm" data-open-cert="${c.id}" data-open-view="practice">Thi thử</button>
        </div>
      </div>`;
    }).join('');

    return `<div class="home">
      <section class="hero">
        <h1>Chứng chỉ Claude</h1>
        <p>Hệ thống ôn thi theo từng bài học và đề thi thử mô phỏng cho 4 chứng chỉ (5 bộ đề) Anthropic Claude (${totalQ} câu hỏi có giải thích chi tiết từng phương án).</p>
        <ol class="how">
          <li><span class="n">1</span>Học kiến thức &amp; bẫy theo từng bài</li>
          <li><span class="n">2</span>Làm ngay câu hỏi thật gắn với bài đó</li>
          <li><span class="n">3</span>Ôn thẻ từ 3D &amp; thi thử theo trọng số</li>
        </ol>
      </section>
      ${resumeHtml}
      <section>
        <div class="list-h">
          <h2>Danh sách chứng chỉ</h2>
          <span>${CERTS.length} bộ đề · dữ liệu đầy đủ 100%</span>
        </div>
        <div class="panel">${rowsHtml}</div>
      </section>
      <div class="home-foot">Tiến độ học và thẻ từ được lưu trực tiếp trên trình duyệt này (localStorage), không cần đăng nhập.</div>
    </div>`;
  }

  /* ── 2. VIEW: LESSONS (2-COLUMN RAIL + GUIDE + QUESTIONS) ── */
  function renderRail(db, activeTaskId) {
    const meta = db.meta;
    const totalTasks = db.tasksList.length;
    let doneTasks = 0;
    db.tasksList.forEach((t) => {
      if (taskStat(db, t.id).done) doneTasks++;
    });
    const pct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
    const activeDom = db.taskToDom[activeTaskId];
    const activeTask = db.tasksList.find((t) => t.id === activeTaskId);
    const wMax = Math.max(...db.study.domains.map((d) => Number(d.w) || 0), 1);

    const groupsHtml = db.study.domains
      .map((dom) => {
        const key = `${meta.id}:${dom.n}`;
        const isOpen = (activeDom && activeDom.n === dom.n) || Boolean(state.openDoms[key]);
        let domDone = 0;
        dom.tasks.forEach((t) => {
          if (taskStat(db, t.id).done) domDone++;
        });
        const weightBar = dom.w
          ? `<span class="dw"><span class="dwt"><i style="width:${Math.round((dom.w / wMax) * 100)}%;background:${meta.color}"></i></span><b>${dom.w}% đề thi</b></span>`
          : '';
        if (!isOpen) {
          return `<div class="rgroup">
            <button type="button" class="rdom" data-toggle-dom="${dom.n}">
              <span class="dname">D${dom.n} · ${esc(dom.name)}${weightBar}</span>
              <span class="dn">${domDone}/${dom.tasks.length}</span>
              <span class="chev" aria-hidden="true">›</span>
            </button>
          </div>`;
        }
        const itemsHtml = dom.tasks
          .map((t) => {
            const st = taskStat(db, t.id);
            const cls = st.done ? 'done' : st.partial ? 'part' : '';
            const check = st.done ? '✓' : '';
            return `<button type="button" class="rlab ${t.id === activeTaskId ? 'on' : ''}" data-select-task="${esc(t.id)}">
              <span class="st ${cls}">${check}</span>
              <span><b>${esc(t.id)}</b> ${esc(t.t)}</span>
            </button>`;
          })
          .join('');
        return `<div class="rgroup open">
          <div class="dlabel">
            <span>D${dom.n} · ${esc(dom.name)}${weightBar}</span>
            <span class="dn">${domDone}/${dom.tasks.length}</span>
          </div>
          ${itemsHtml}
        </div>`;
      })
      .join('');

    const qs = db.byTask[activeTaskId] || [];
    return `<aside class="rail" id="rail" style="--c:${meta.color}">
      <div class="rcert">
        <div class="rname">${esc(meta.name)}</div>
        <div class="rprog">
          <span class="bar"><i style="width:${pct}%"></i></span>
          <span>Hoàn thành ${doneTasks}/${totalTasks} bài (${pct}%)</span>
        </div>
      </div>
      <button type="button" class="rail-toggle" id="rail-toggle">
        <span>${activeTask ? `Bài ${esc(activeTask.id)} · ${esc(activeTask.t)}` : 'Danh sách bài học'}</span>
        <span>${railMobileOpen ? 'Đóng ▴' : 'Danh sách ▾'}</span>
      </button>
      <div class="rail-list ${railMobileOpen ? '' : 'collapsed'}">${groupsHtml}</div>
      <div class="secnav">
        <div class="h">Trong bài này</div>
        <a class="snl" href="#sec-guide"><span class="n">1</span>Tài liệu &amp; Bẫy cần nhớ</a>
        <a class="snl" href="#sec-ques"><span class="n">2</span>Câu hỏi thực hành (${qs.length})</a>
      </div>
    </aside>`;
  }

  function renderLectureContent(db, taskId, opts = {}) {
    const lec = db.lectures && db.lectures[taskId];
    const task = db.tasksList.find((t) => t.id === taskId);
    const dom = db.taskToDom[taskId];
    if (!lec) return '<p class="sub">Chưa có bài giảng cho mục này.</p>';

    const tocHtml =
      !opts.compact && lec.toc && lec.toc.length > 1
        ? `<nav class="lec-toc" aria-label="Mục lục bài giảng">${lec.toc
            .map((h) => `<a href="#${esc(h.id)}" data-lec-jump="${esc(h.id)}">${esc(h.text)}</a>`)
            .join('')}</nav>`
        : '';

    const trapsHtml =
      task && task.trap && task.trap.length
        ? `<div class="traps"><h3>⚠ Bẫy thường gặp trong đề</h3><ul>${task.trap.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`
        : '';

    const termsHtml =
      task && task.kw && task.kw.length
        ? `<div class="sec-h"><h2>Từ khóa cần nhớ</h2></div>
           <div class="terms">${task.kw.map((k) => `<span class="term"><b>${esc(k[0])}</b> ${esc(k[1])}</span>`).join('')}</div>`
        : '';

    return `<div class="lec-hd">
        <div class="crumbs">
          <span class="ccode"><span class="dot" style="--c:${db.meta.color}"></span>Bài ${esc(taskId)}</span>
          ${dom ? `<span>·</span><span>Domain ${dom.n}: ${esc(dom.name)}</span>` : ''}
          ${lec.readTime ? `<span class="w">${esc(lec.readTime)}</span>` : ''}
        </div>
        <h1>${esc(lec.title || (task ? task.t : taskId))}</h1>
        ${lec.lede ? `<p class="lec-lede">${esc(lec.lede)}</p>` : ''}
        ${tocHtml}
      </div>
      <div class="lec-body">${lec.html}</div>
      ${trapsHtml || termsHtml ? `<div class="lec-summary-tail">${trapsHtml}${termsHtml}</div>` : ''}`;
  }

  function renderLessons(db) {
    const taskId = currentTaskId(db);
    state.tasks[db.meta.id] = taskId;
    saveState();

    const taskIdx = db.tasksList.findIndex((t) => t.id === taskId);
    const task = db.tasksList[taskIdx];
    const dom = db.taskToDom[taskId];
    const qs = db.byTask[taskId] || [];
    const st = taskStat(db, taskId);
    const ans = getAnswers(db.meta.id);

    const pointsHtml = (task.p || [])
      .map((p, i) => `<div class="step"><span class="num">${i + 1}</span><p>${esc(p)}</p></div>`)
      .join('');

    const trapsHtml =
      task.trap && task.trap.length
        ? `<div class="traps"><h3>⚠ Bẫy thường gặp trong đề</h3><ul>${task.trap.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`
        : '';

    const termsHtml =
      task.kw && task.kw.length
        ? `<div class="sec-h"><h2>Từ khóa cần nhớ</h2></div>
           <div class="terms">${task.kw.map((k) => `<span class="term"><b>${esc(k[0])}</b> ${esc(k[1])}</span>`).join('')}</div>`
        : '';

    const dotsHtml = qs
      .map((q, i) => {
        const a = ans[q.n];
        const cls = a ? (a.ok ? 'ok' : 'bad') : '';
        return `<a class="qdot ${cls}" href="#q-${q.n}" data-q-anchor="q-${q.n}" title="Câu #${q.n} (${i + 1}/${qs.length})">${q.n}</a>`;
      })
      .join('');

    const prevTask = taskIdx > 0 ? db.tasksList[taskIdx - 1] : null;
    const nextTask = taskIdx < db.tasksList.length - 1 ? db.tasksList[taskIdx + 1] : null;

    const pagerHtml = `<div class="pager">
      ${prevTask ? `<button type="button" class="pgbtn" data-select-task="${esc(prevTask.id)}"><span class="pgk">← Bài trước</span><span class="pgt">${esc(prevTask.id)} · ${esc(prevTask.t)}</span></button>` : '<div></div>'}
      <span class="pgpos">${taskIdx + 1} / ${db.tasksList.length}</span>
      ${nextTask ? `<button type="button" class="pgbtn next" data-select-task="${esc(nextTask.id)}"><span class="pgk">Bài tiếp →</span><span class="pgt">${esc(nextTask.id)} · ${esc(nextTask.t)}</span></button>` : '<div></div>'}
    </div>`;

    /* ── Parallel Split-View (Original Left Sidebar + Theory & Questions side-by-side) for CCAR-P Set 2 ── */
    if (db.meta.hasLectures && db.lectures && db.lectures[taskId]) {
      const lec = db.lectures[taskId];
      return `<div class="lab split-lab">
        ${renderRail(db, taskId)}
        <div class="split-wrap">
          <div class="split-bar">
            <div class="split-bar-l">
              <div class="split-cur">
                <span class="sp-id">${esc(task.id)}</span>
                <span class="sp-title">${esc(task.t)}</span>
              </div>
              ${lec.readTime ? `<span class="split-meta">${esc(lec.readTime)} · ${qs.length} câu</span>` : ''}
            </div>
            <div class="split-bar-r">
              <div class="split-modes" role="group" aria-label="Bố cục học bài">
                <button type="button" data-split-mode="split" class="${lessonSplitMode === 'split' ? 'on' : ''}">50/50</button>
                <button type="button" data-split-mode="read" class="${lessonSplitMode === 'read' ? 'on' : ''}">Đọc</button>
                <button type="button" data-split-mode="prac" class="${lessonSplitMode === 'prac' ? 'on' : ''}">Đề</button>
              </div>
              <div class="split-nav">
                <button type="button" class="btn sm" ${prevTask ? `data-select-task="${esc(prevTask.id)}"` : 'disabled'} title="Bài trước">←</button>
                <span class="pgpos">${taskIdx + 1}/${db.tasksList.length}</span>
                <button type="button" class="btn sm" ${nextTask ? `data-select-task="${esc(nextTask.id)}"` : 'disabled'} title="Bài tiếp">→</button>
              </div>
            </div>
          </div>

          <div class="split-panes mode-${lessonSplitMode}">
            <section class="pane pane-lec" id="sec-guide" aria-label="Bài giảng lý thuyết">
              <div class="lec-inner">
                ${renderLectureContent(db, taskId)}
              </div>
            </section>

            <section class="pane pane-q" id="sec-ques" aria-label="Câu hỏi thực hành theo bài">
              <div class="sec-h" style="margin-top:0"><h2>Câu hỏi bài ${esc(task.id)}</h2></div>
              <p class="sub">Các câu hỏi thật từ ngân hàng ${esc(db.meta.code)} kiểm tra đúng mục <b>${esc(task.id)}</b>. Cuộn độc lập với bài giảng bên trái.</p>
              <div class="scorebar ${st.done ? 'done' : ''}">
                <span class="sc">Đúng <b>${st.correct}/${st.total}</b> câu · Đã làm ${st.answered}/${st.total}</span>
                <div class="qdots">${dotsHtml}</div>
                <div class="acts">
                  <button type="button" class="btn sm" id="btn-reveal-all">${revealAllInTask ? 'Ẩn đáp án chưa làm' : 'Hiện tất cả đáp án'}</button>
                  ${st.answered > 0 ? `<button type="button" class="btn sm" id="btn-reset-task">Làm lại bài này</button>` : ''}
                </div>
              </div>
              <div class="qlist">
                ${qs.length ? qs.map((q, i) => renderQuestionCard(db, q, i, { forceReveal: revealAllInTask })).join('') : '<p class="sub">Chưa có câu hỏi gắn với mục này.</p>'}
              </div>
              ${pagerHtml}
            </section>
          </div>
        </div>
      </div>`;
    }

    return `<div class="lab">
      ${renderRail(db, taskId)}
      <div class="lab-main">
        <section class="sec guide" id="sec-guide">
          <div class="crumbs">
            <span class="ccode"><span class="dot" style="--c:${db.meta.color}"></span>${esc(db.meta.code)}</span>
            <span>·</span>
            <span>Domain ${dom.n}: ${esc(dom.name)}</span>
            ${dom.w ? `<span class="w">${dom.w}% đề thi</span>` : ''}
          </div>
          <h1>${esc(task.id)} · ${esc(task.t)}</h1>
          <div class="sec-h"><h2>Kiến thức cốt lõi</h2></div>
          <div class="mech">${pointsHtml}</div>
          ${trapsHtml}
          ${termsHtml}
        </section>

        <section class="sec ques" id="sec-ques">
          <div class="sec-h"><h2>Giờ đến đề thi</h2></div>
          <p class="sub">Các câu hỏi thật từ ngân hàng ${esc(db.meta.code)} kiểm tra đúng mục <b>${esc(task.id)}</b>. Bấm chọn đáp án để chấm điểm và xem giải thích ngay.</p>
          <div class="scorebar ${st.done ? 'done' : ''}">
            <span class="sc">Đúng <b>${st.correct}/${st.total}</b> câu · Đã làm ${st.answered}/${st.total}</span>
            <div class="qdots">${dotsHtml}</div>
            <div class="acts">
              <button type="button" class="btn sm" id="btn-reveal-all">${revealAllInTask ? 'Ẩn đáp án chưa làm' : 'Hiện tất cả đáp án'}</button>
              ${st.answered > 0 ? `<button type="button" class="btn sm" id="btn-reset-task">Làm lại bài này</button>` : ''}
            </div>
          </div>
          <div class="qlist">
            ${qs.length ? qs.map((q, i) => renderQuestionCard(db, q, i, { forceReveal: revealAllInTask })).join('') : '<p class="sub">Chưa có câu hỏi gắn với mục này.</p>'}
          </div>
          ${pagerHtml}
        </section>
      </div>
    </div>`;
  }

  /* ── 3. VIEW: PRACTICE & MOCK EXAM ── */
  function startMockExam(db) {
    stopExamTimer();
    const n = Math.min(db.meta.n, db.data.length);
    const doms = db.study.domains || [];
    const byDom = {};
    db.data.forEach((q) => {
      const m = q.dom.match(/Lĩnh vực (\d+)/);
      const dn = m ? Number(m[1]) : 1;
      (byDom[dn] = byDom[dn] || []).push(q);
    });
    const chosen = [];
    const used = new Set();
    const totalW = doms.reduce((s, d) => s + (Number(d.w) || 0), 0) || 100;
    doms.forEach((d) => {
      const quota = Math.round(((Number(d.w) || 0) / totalW) * n);
      const pool = shuffle(byDom[d.n] || []);
      pool.slice(0, quota).forEach((q) => {
        if (chosen.length < n && !used.has(q.n)) {
          chosen.push(q);
          used.add(q.n);
        }
      });
    });
    if (chosen.length < n) {
      shuffle(db.data).forEach((q) => {
        if (chosen.length < n && !used.has(q.n)) {
          chosen.push(q);
          used.add(q.n);
        }
      });
    }
    examSession = {
      certId: db.meta.id,
      qs: shuffle(chosen),
      picks: {},
      i: 0,
      dom: '',
      left: db.meta.mins * 60,
      done: false,
      timer: null,
    };
    practiceMode = 'exam';
    examSession.timer = setInterval(() => {
      if (!examSession || examSession.done || state.view !== 'practice') return;
      examSession.left = Math.max(0, examSession.left - 1);
      const el = document.getElementById('exam-timer');
      if (el) {
        el.textContent = fmtTime(examSession.left);
        el.classList.toggle('low', examSession.left < 300);
      }
      const elMob = document.getElementById('exam-timer-mob');
      if (elMob) {
        elMob.textContent = fmtTime(examSession.left);
        elMob.classList.toggle('low', examSession.left < 300);
      }
      if (examSession.left <= 0) submitMockExam(db);
    }, 1000);
    render();
  }

  function submitMockExam(db) {
    if (!examSession || examSession.done) return;
    stopExamTimer();
    examSession.done = true;
    const ans = getAnswers(db.meta.id);
    examSession.qs.forEach((q) => {
      const p = examSession.picks[q.n];
      if (p) ans[q.n] = { pick: p, ok: p === q.a, at: Date.now() };
    });
    saveAnswers(db.meta.id);
    practiceMode = 'exam-done';
    render();
    window.scrollTo(0, 0);
  }

  function matchesPracticeScope(db, q) {
    if (practiceFilter.doms.length) {
      const m = q.dom && q.dom.match(/^Lĩnh vực (\d+) /);
      const dn = m ? Number(m[1]) : 0;
      if (!practiceFilter.doms.includes(dn)) return false;
    }
    if (practiceFilter.tasks.length) {
      const tid = db.link[String(q.n)] && db.link[String(q.n)].t;
      if (!tid || !practiceFilter.tasks.includes(tid)) return false;
    }
    return true;
  }

  function buildQuickList(db) {
    const ans = getAnswers(db.meta.id);
    let list = db.data.filter((q) => {
      if (!matchesPracticeScope(db, q)) return false;
      const a = ans[q.n];
      if (practiceFilter.set === 'wrong') return Boolean(a && !a.ok);
      if (practiceFilter.set === 'unseen') return !a;
      return true;
    });
    if (practiceFilter.shuf) list = shuffle(list);
    return list;
  }

  function startQuickPractice(db, overrides) {
    if (overrides) Object.assign(practiceFilter, overrides);
    const list = buildQuickList(db);
    quickSession = { certId: db.meta.id, qs: list, i: 0, revealed: {} };
    practiceMode = 'quick';
    render();
    window.scrollTo(0, 0);
  }

  function renderPractice(db) {
    // 1. Mock Exam mode (2-column: left timer + Domain filter + 60-cell picker, right focused question)
    if (practiceMode === 'exam' && examSession && examSession.certId === db.meta.id) {
      const answeredCount = Object.keys(examSession.picks).length;
      const pct = examSession.qs.length ? Math.round((answeredCount / examSession.qs.length) * 100) : 0;
      const curQ = examSession.qs[examSession.i] || examSession.qs[0];
      const domOpts = (db.study.domains || [])
        .map((d) => {
          const cnt = examSession.qs.filter((q) => q.dom.startsWith(`Lĩnh vực ${d.n} `)).length;
          return `<option value="${d.n}" ${String(examSession.dom) === String(d.n) ? 'selected' : ''}>D${d.n} · ${esc(d.name)} (${cnt})</option>`;
        })
        .join('');
      const gridHtml = examSession.qs
        .map((q, i) => {
          if (examSession.dom && !q.dom.startsWith(`Lĩnh vực ${examSession.dom} `)) return '';
          const cls = `qcell${examSession.picks[q.n] ? ' picked' : ''}${i === examSession.i ? ' cur' : ''}`;
          return `<button type="button" class="${cls}" data-exam-jump="${i}" title="Câu #${q.n} (${i + 1}/${examSession.qs.length})">${q.n}</button>`;
        })
        .join('');

      return `<div class="lab">
        <aside class="rail" id="rail" style="--c:${db.meta.color}">
          <div class="rcert">
            <div class="prail-lbl">Thi thử mô phỏng · ${esc(db.meta.code)}</div>
            <div class="timer ${examSession.left < 300 ? 'low' : ''}" id="exam-timer">${fmtTime(examSession.left)}</div>
            <div class="rprog">
              <span class="bar"><i style="width:${pct}%"></i></span>
              <span>Đã chọn <b>${answeredCount}/${examSession.qs.length}</b> câu</span>
            </div>
          </div>
          <button type="button" class="rail-toggle" id="rail-toggle">
            <span>Câu #${curQ.n} (${examSession.i + 1}/${examSession.qs.length}) · Chọn câu</span>
            <span>${railMobileOpen ? 'Đóng ▴' : 'Danh sách ▾'}</span>
          </button>
          <div class="rail-list ${railMobileOpen ? '' : 'collapsed'}">
            <div class="prail-blk">
              <span class="prail-lbl">Lọc theo Domain</span>
              <select id="exam-dom">
                <option value="">Tất cả Domain (${examSession.qs.length})</option>
                ${domOpts}
              </select>
            </div>
            <div class="prail-blk">
              <span class="prail-lbl">Chọn nhanh câu hỏi</span>
              <div class="qgrid">${gridHtml}</div>
            </div>
            <div class="prail-acts">
              <button type="button" class="btn primary sm" id="btn-exam-submit">Nộp bài &amp; Chấm điểm</button>
              <button type="button" class="btn sm" id="btn-exam-cancel">Thoát về luyện câu</button>
            </div>
          </div>
        </aside>
        <div class="lab-main">
          <div class="exam-bar">
            <span class="sc">Câu <b>#${curQ.n}</b> · (${examSession.i + 1}/${examSession.qs.length})</span>
            <div style="margin-left:auto;display:flex;gap:8px">
              <button type="button" class="btn sm" id="btn-exam-prev" title="Câu trước (←)" ${examSession.i === 0 ? 'disabled' : ''}>← Câu trước</button>
              <button type="button" class="btn sm primary" id="btn-exam-next" title="Câu tiếp (→)" ${examSession.i >= examSession.qs.length - 1 ? 'disabled' : ''}>Câu tiếp →</button>
            </div>
          </div>
          <section class="sec">
            ${renderQuestionCard(db, curQ, examSession.i, { examMode: true, customPick: examSession.picks[curQ.n] || null, showDom: true })}
          </section>
        </div>
        <div class="mob-bar" aria-label="Điều hướng thi thử">
          <button type="button" class="btn mob-nav" data-exam-prev ${examSession.i === 0 ? 'disabled' : ''} aria-label="Câu trước">←</button>
          <span class="mob-tm ${examSession.left < 300 ? 'low' : ''}" id="exam-timer-mob">${fmtTime(examSession.left)}</span>
          <button type="button" class="btn mob-mid" id="btn-mob-rail">☰ ${examSession.i + 1}/${examSession.qs.length}</button>
          <button type="button" class="btn primary mob-next" data-exam-next ${examSession.i >= examSession.qs.length - 1 ? 'disabled' : ''}>Tiếp →</button>
        </div>
      </div>`;
    }

    // 2. Mock Exam results
    if (practiceMode === 'exam-done' && examSession && examSession.certId === db.meta.id) {
      let ok = 0;
      let bad = 0;
      let skip = 0;
      examSession.qs.forEach((q) => {
        const p = examSession.picks[q.n];
        if (!p) skip++;
        else if (p === q.a) ok++;
        else bad++;
      });
      const pct = Math.round((ok / examSession.qs.length) * 100);
      return `<div class="prac-wrap">
        <section class="sec">
          <div class="sec-h">
            <h2>Kết quả thi thử ${esc(db.meta.code)}</h2>
            <button type="button" class="btn primary sm" id="btn-practice-back">← Quay lại luyện đề</button>
          </div>
          <div class="stats4">
            <div><b>${pct}%</b><span>Tỷ lệ đúng</span></div>
            <div><b style="color:var(--ok)">${ok}</b><span>Đúng</span></div>
            <div><b style="color:var(--bad)">${bad}</b><span>Sai</span></div>
            <div><b>${skip}</b><span>Bỏ trống</span></div>
          </div>
          <div class="qlist">
            ${examSession.qs
              .map((q, i) =>
                renderQuestionCard(db, q, i, {
                  forceReveal: true,
                  customPick: examSession.picks[q.n] || null,
                  showDom: true,
                  showTaskLink: true,
                })
              )
              .join('')}
          </div>
        </section>
      </div>`;
    }

    // 3. Default: 2-column Interactive Practice (multi-select Domain chips + cascading Task checklist + #n grid)
    if (!quickSession || quickSession.certId !== db.meta.id) {
      practiceFilter.doms = [];
      practiceFilter.tasks = [];
      taskDropOpen = false;
      quickSession = { certId: db.meta.id, qs: buildQuickList(db), i: 0, revealed: {} };
    }
    if (quickSession.i >= quickSession.qs.length) quickSession.i = Math.max(0, quickSession.qs.length - 1);

    const ans = getAnswers(db.meta.id);
    const scopePool = db.data.filter((q) => matchesPracticeScope(db, q));
    let scopeOk = 0;
    let scopeWrong = 0;
    scopePool.forEach((q) => {
      const a = ans[q.n];
      if (a) a.ok ? scopeOk++ : scopeWrong++;
    });
    const scopeUnseen = scopePool.length - scopeOk - scopeWrong;
    const scopePct = scopePool.length ? Math.round((scopeOk / scopePool.length) * 100) : 0;

    // Domain multi-select chips
    const domains = db.study.domains || [];
    const domChipsHtml =
      `<button type="button" class="dchip all ${practiceFilter.doms.length === 0 ? 'on' : ''}" data-pf-dom="all">Tất cả</button>` +
      domains
        .map((d) => {
          const cnt = db.data.filter((q) => q.dom.startsWith(`Lĩnh vực ${d.n} `)).length;
          const on = practiceFilter.doms.includes(d.n);
          return `<button type="button" class="dchip ${on ? 'on' : ''}" data-pf-dom="${d.n}" title="D${d.n} · ${esc(d.name)} (${cnt} câu)">D${d.n}</button>`;
        })
        .join('');

    const selDomObjs = domains.filter((d) => practiceFilter.doms.includes(d.n));
    const domNoteHtml =
      selDomObjs.length > 0 && selDomObjs.length <= 2
        ? `<div class="dom-note">${selDomObjs.map((d) => `D${d.n} · ${esc(d.name)}`).join(' · ')}</div>`
        : selDomObjs.length > 2
          ? `<div class="dom-note">Đang chọn ${selDomObjs.length} Domain (${selDomObjs.map((d) => 'D' + d.n).join(', ')})</div>`
          : '';

    // Cascading Task multi-select (only shown when >= 1 Domain selected)
    let taskBlockHtml = '';
    if (selDomObjs.length > 0) {
      const availTasks = [];
      selDomObjs.forEach((d) => (d.tasks || []).forEach((tk) => availTasks.push({ dom: d, task: tk })));
      const selCount = practiceFilter.tasks.length;
      const taskLabel =
        selCount === 0
          ? `Tất cả bài (${availTasks.length} bài)`
          : selCount <= 3
            ? `${selCount}/${availTasks.length} bài (${practiceFilter.tasks.join(', ')})`
            : `Đã chọn ${selCount}/${availTasks.length} bài`;

      let dropHtml = '';
      if (taskDropOpen) {
        const listHtml = selDomObjs
          .map((d) => {
            const grpHdr = selDomObjs.length > 1 ? `<div class="task-grp">D${d.n} · ${esc(d.name)}</div>` : '';
            const rows = (d.tasks || [])
              .map((tk) => {
                const cnt = (db.byTask[tk.id] || []).length;
                const checked = practiceFilter.tasks.includes(tk.id) ? 'checked' : '';
                return `<label class="task-opt ${cnt === 0 ? 'zero' : ''}">
                  <input type="checkbox" data-pf-task="${esc(tk.id)}" ${checked}>
                  <span><b>${esc(tk.id)}</b>${esc(tk.t)}</span>
                  <span class="tcnt">${cnt}</span>
                </label>`;
              })
              .join('');
            return grpHdr + rows;
          })
          .join('');
        dropHtml = `<div class="task-drop">
          <div class="task-drop-hd">
            <button type="button" id="btn-pf-task-all">Chọn hết</button>
            <button type="button" id="btn-pf-task-none">Bỏ chọn</button>
            <button type="button" class="tdone" id="btn-pf-task-close">Xong ▴</button>
          </div>
          <div class="task-drop-list">${listHtml}</div>
        </div>`;
      }

      taskBlockHtml = `<div class="prail-blk">
        <div class="prail-row">
          <span class="prail-lbl">Lọc theo bài</span>
          ${selCount > 0 ? `<button type="button" class="prail-clr" id="btn-pf-task-clear">Bỏ lọc</button>` : ''}
        </div>
        <button type="button" class="task-drop-btn ${selCount > 0 ? 'active' : ''}" id="btn-pf-task-drop" aria-expanded="${taskDropOpen}">
          <span class="tlabel">${esc(taskLabel)}</span>
          <span>${taskDropOpen ? '▴' : '▾'}</span>
        </button>
        ${dropHtml}
      </div>`;
    }

    const gridHtml = quickSession.qs
      .map((q, i) => {
        const a = ans[q.n];
        const stCls = a ? (a.ok ? ' ok' : ' bad') : '';
        const curCls = i === quickSession.i ? ' cur' : '';
        return `<button type="button" class="qcell${stCls}${curCls}" data-q-jump="${i}" title="Câu #${q.n} (${i + 1}/${quickSession.qs.length})">${q.n}</button>`;
      })
      .join('');

    const curQ = quickSession.qs[quickSession.i];
    const curTaskId = curQ && db.link[String(curQ.n)] && db.link[String(curQ.n)].t;
    const hasLec = Boolean(db.meta.hasLectures && db.lectures && curTaskId && db.lectures[curTaskId]);
    const showLecSide = hasLec && practiceLecOpen;

    const rightHtml = curQ
      ? `<div class="exam-bar">
          <span class="sc">Câu <b>#${curQ.n}</b> · (${quickSession.i + 1}/${quickSession.qs.length})</span>
          <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
            ${hasLec ? `<button type="button" class="btn sm ${showLecSide ? 'lec-on' : ''}" id="btn-p-lec" aria-expanded="${showLecSide}" title="Mở/đóng bài giảng lý thuyết (phím L)">📘 Bài giảng ${esc(curTaskId)}</button>` : ''}
            <button type="button" class="btn sm" id="btn-q-reveal">${quickSession.revealed[curQ.n] ? 'Ẩn đáp án' : 'Xem đáp án'}</button>
            <button type="button" class="btn sm" id="btn-q-prev" title="Câu trước (←)" ${quickSession.i === 0 ? 'disabled' : ''}>← Trước</button>
            <button type="button" class="btn sm primary" id="btn-q-next" title="Câu tiếp (→)" ${quickSession.i >= quickSession.qs.length - 1 ? 'disabled' : ''}>Tiếp →</button>
          </div>
        </div>
        <section class="sec">
          ${renderQuestionCard(db, curQ, quickSession.i, {
            showDom: true,
            showTaskLink: true,
            forceReveal: Boolean(quickSession.revealed[curQ.n]),
          })}
        </section>`
      : `<section class="sec" style="text-align:center;padding:48px 24px">
          <h2>Không có câu nào khớp bộ lọc</h2>
          <p class="sub" style="margin:10px auto 0">Hãy đổi bộ lọc Domain, Bài học hoặc trạng thái ở cột bên trái để tiếp tục luyện tập.</p>
        </section>`;

    const lecSideHtml = showLecSide
      ? `<div class="lec-backdrop" id="lec-backdrop"></div>
         <aside class="lec-side" id="lec-side" aria-label="Bài giảng lý thuyết">
           <div class="lec-side-hd">
             <div class="lsh-t">
               <span class="lsh-id">Bài ${esc(curTaskId)}</span>
               <span style="font-size:12.5px;color:var(--ink-3);white-space:nowrap">${esc((db.lectures[curTaskId] && db.lectures[curTaskId].readTime) || 'Lý thuyết')}</span>
             </div>
             <div class="lsh-acts">
               <button type="button" class="btn sm" data-goto-task="${esc(curTaskId)}" title="Mở sang tab Học theo bài">Mở toàn trang ↗</button>
               <button type="button" class="btn sm" id="btn-p-lec-close" aria-label="Đóng bài giảng" title="Đóng (Esc)">✕</button>
             </div>
           </div>
           ${renderLectureContent(db, curTaskId, { compact: true })}
         </aside>`
      : '';

    return `<div class="lab ${showLecSide ? 'with-lec' : ''}">
      <aside class="rail" id="rail" style="--c:${db.meta.color}">
        <div class="rcert">
          <div class="rname">Luyện đề · ${esc(db.meta.code)}</div>
          <div class="rprog">
            <span class="bar"><i style="width:${scopePct}%"></i></span>
            <span>Đúng ${scopeOk}/${scopePool.length} · Sai ${scopeWrong} · Chưa ${scopeUnseen}</span>
          </div>
        </div>
        <button type="button" class="rail-toggle" id="rail-toggle">
          <span>${curQ ? `Câu #${curQ.n} (${quickSession.i + 1}/${quickSession.qs.length}) · Lọc & chọn câu` : 'Bộ lọc & danh sách câu'}</span>
          <span>${railMobileOpen ? 'Đóng ▴' : 'Mở ▾'}</span>
        </button>
        <div class="rail-list ${railMobileOpen ? '' : 'collapsed'}">
          <div class="prail-blk">
            <div class="prail-row">
              <span class="prail-lbl">Domain (chọn nhiều)</span>
              ${practiceFilter.doms.length > 0 ? `<button type="button" class="prail-clr" data-pf-dom="all">Tất cả</button>` : ''}
            </div>
            <div class="dom-chips" id="pf-doms">${domChipsHtml}</div>
            ${domNoteHtml}
            <div class="pstat-pills" id="pf-set">
              <button type="button" data-set="all" class="${practiceFilter.set === 'all' ? 'on' : ''}">Tất cả (${scopePool.length})</button>
              <button type="button" data-set="wrong" class="${practiceFilter.set === 'wrong' ? 'on' : ''}">Sai (${scopeWrong})</button>
              <button type="button" data-set="unseen" class="${practiceFilter.set === 'unseen' ? 'on' : ''}">Chưa (${scopeUnseen})</button>
            </div>
          </div>
          ${taskBlockHtml}
          <div class="prail-blk">
            <span class="prail-lbl">Chọn câu (${quickSession.qs.length})</span>
            <div class="qgrid">${gridHtml || '<span style="grid-column:1/-1;font-size:12.5px;color:var(--ink-3)">Trống</span>'}</div>
            <div class="prail-leg">
              <span><i style="background:var(--ok)"></i>Đúng</span>
              <span><i style="background:var(--bad)"></i>Sai</span>
              <span><i style="border:1.5px solid var(--acc)"></i>Đang xem</span>
            </div>
          </div>
          <div class="prail-acts">
            <button type="button" class="btn sm" id="btn-q-shuf">${practiceFilter.shuf ? '🔀 Đang đảo thứ tự' : '⇅ Đảo thứ tự câu'}</button>
            ${scopeOk + scopeWrong > 0 ? `<button type="button" class="btn sm" id="btn-p-reset-scope">↺ Làm lại nhóm này (${scopeOk + scopeWrong})</button>` : ''}
            <button type="button" class="btn primary sm" id="btn-start-exam">⏱ Thi thử ${db.meta.n} câu (${db.meta.mins}p)</button>
          </div>
        </div>
      </aside>
      <div class="lab-main">${rightHtml}</div>
      ${lecSideHtml}
      ${
        curQ
          ? `<div class="mob-bar" aria-label="Điều hướng luyện đề">
              <button type="button" class="btn mob-nav" data-q-prev ${quickSession.i === 0 ? 'disabled' : ''} aria-label="Câu trước">←</button>
              <button type="button" class="btn mob-mid" id="btn-mob-rail" aria-label="Mở bộ lọc và chọn câu">☰ ${quickSession.i + 1}/${quickSession.qs.length}</button>
              ${hasLec ? `<button type="button" class="btn ${showLecSide ? 'lec-on' : ''}" data-p-lec aria-label="Bài giảng">📘</button>` : ''}
              ${ans[curQ.n] ? `<button type="button" class="btn" data-reset-q="${curQ.n}" aria-label="Làm lại câu này">↺</button>` : `<button type="button" class="btn" data-q-reveal>${quickSession.revealed[curQ.n] ? 'Ẩn' : 'Xem'}</button>`}
              <button type="button" class="btn primary mob-next" data-q-next ${quickSession.i >= quickSession.qs.length - 1 ? 'disabled' : ''}>Tiếp →</button>
            </div>`
          : ''
      }
    </div>`;
  }

  /* ── 4. VIEW: FLASHCARDS 3D ── */
  function buildCardQueue(db) {
    const prog = getCardProg(db.meta.id);
    const items = db.gloss.map((g) => ({
      key: g[0].toLowerCase(),
      term: g[0],
      def: g[1],
      taskId: g[2] || '',
      st: prog[g[0].toLowerCase()] || 'new',
    }));
    const sig = `${db.meta.id}|${cardDeck.filter}`;
    if (cardDeck.sig !== sig) {
      const filtered = cardDeck.filter === 'due' ? items.filter((x) => x.st !== 'known') : items;
      cardDeck = { sig, queue: shuffle(filtered), idx: 0, flip: false, filter: cardDeck.filter };
    }
    const mastered = items.filter((x) => x.st === 'known').length;
    const learning = items.filter((x) => x.st === 'learning').length;
    const fresh = items.length - mastered - learning;
    return { total: items.length, mastered, learning, fresh };
  }

  function renderCards(db) {
    const st = buildCardQueue(db);
    const mPct = st.total ? Math.round((st.mastered / st.total) * 100) : 0;
    const lPct = st.total ? Math.round((st.learning / st.total) * 100) : 0;
    const cur = cardDeck.queue[cardDeck.idx];

    const cardArea = cur
      ? `<div class="flash">
          <div class="card3d ${cardDeck.flip ? 'flip' : ''}" id="fc-card" role="button" tabindex="0" aria-label="Bấm để lật thẻ">
            <div class="face">
              <span class="fchip">${cardDeck.idx + 1} / ${cardDeck.queue.length}</span>
              <div class="fin">
                <span class="klabel">Thuật ngữ · ${esc(db.meta.code)}</span>
                <div class="word">${esc(cur.term)}</div>
                <span class="hint">Bấm vào thẻ (hoặc phím Space) để xem giải nghĩa</span>
              </div>
            </div>
            <div class="face fback">
              <span class="fchip">${cur.taskId ? `Bài ${esc(cur.taskId)}` : esc(db.meta.code)}</span>
              <div class="fin">
                <span class="klabel">Giải nghĩa</span>
                <div class="def">${esc(cur.def)}</div>
                ${cur.taskId ? `<button type="button" class="btn sm link" style="margin-top:14px" data-goto-task="${esc(cur.taskId)}">📘 Mở bài ${esc(cur.taskId)} →</button>` : ''}
              </div>
            </div>
          </div>
        </div>
        <div class="fc-actions">
          <button type="button" class="again" id="fc-again">Chưa thuộc (ôn lại)</button>
          <button type="button" class="known" id="fc-known">✓ Đã thuộc</button>
        </div>`
      : `<section class="sec" style="text-align:center;padding:48px 24px">
          <h2>🎉 Bạn đã thuộc hết thẻ từ trong bộ này!</h2>
          <p class="sub" style="margin:10px auto 18px">Chuyển sang "Tất cả" để ôn lại hoặc đặt lại tiến độ thẻ.</p>
          <button type="button" class="btn primary" id="fc-all-btn">Xem tất cả ${st.total} thẻ</button>
        </section>`;

    return `<div class="cards-wrap">
      <div class="cards-intro">
        <h1>Thẻ từ · ${esc(db.meta.code)}</h1>
        <p>Tổng hợp ${st.total} thuật ngữ cốt lõi từ ngân hàng câu hỏi và tài liệu ${esc(db.meta.code)}. Lật thẻ để ôn nhanh và nhảy thẳng tới bài học tương ứng.</p>
      </div>
      <div class="fc-tools">
        <div class="seg" id="fc-filter">
          <button type="button" data-f="due" class="${cardDeck.filter === 'due' ? 'on' : ''}">Cần ôn (${st.total - st.mastered})</button>
          <button type="button" data-f="all" class="${cardDeck.filter === 'all' ? 'on' : ''}">Tất cả (${st.total})</button>
        </div>
        <div class="fc-count">
          <span>Đã thuộc <b>${st.mastered}/${st.total}</b></span>
          ${st.mastered > 0 || st.learning > 0 ? `<button type="button" class="btn sm link" id="fc-reset">Đặt lại thẻ</button>` : ''}
        </div>
      </div>
      <div class="fc-body">
        <div class="flash-col">${cardArea}</div>
        <div class="fc-stats">
          <div class="vbar" aria-hidden="true">
            <div class="seg-m" style="height:${mPct}%"></div>
            <div class="seg-l" style="bottom:${mPct}%;height:${lPct}%"></div>
          </div>
          <div class="fc-legend">
            <div class="lg"><span class="d" style="background:var(--ok)"></span>Đã thuộc<b>${st.mastered}</b></div>
            <div class="lg"><span class="d" style="background:var(--acc)"></span>Đang học<b>${st.learning}</b></div>
            <div class="lg"><span class="d" style="background:var(--line-2)"></span>Chưa xem<b>${st.fresh}</b></div>
            <div class="lg lg-div">Tổng cộng<b>${st.total}</b></div>
          </div>
        </div>
      </div>
    </div>`;
  }

  /* ── 5. VIEW: REVIEW & LOOKUP ── */
  function renderReview(db) {
    const sum = certSummary(db.meta.id);
    const ans = getAnswers(db.meta.id);
    const accPct = sum.answered ? Math.round((sum.correct / sum.answered) * 100) : 0;

    const domBars = (db.study.domains || [])
      .map((d) => {
        const qs = db.data.filter((q) => q.dom.startsWith(`Lĩnh vực ${d.n} `));
        let ok = 0;
        let bad = 0;
        qs.forEach((q) => {
          const a = ans[q.n];
          if (a) a.ok ? ok++ : bad++;
        });
        const t = qs.length || 1;
        return `<div class="dbar">
          <div class="dlb"><span>D${d.n} · ${esc(d.name)} (${d.w}%)</span><b>${ok}✓ / ${bad}✕ / ${qs.length}</b></div>
          <div class="tr"><i class="g" style="width:${(ok / t) * 100}%"></i><i class="p" style="width:${(bad / t) * 100}%"></i></div>
        </div>`;
      })
      .join('');

    const qStr = reviewFilter.q.trim().toLowerCase();
    const filtered = db.data.filter((q) => {
      if (reviewFilter.dom && !q.dom.startsWith(`Lĩnh vực ${reviewFilter.dom} `)) return false;
      const a = ans[q.n];
      if (reviewFilter.st === 'wrong' && !(a && !a.ok)) return false;
      if (reviewFilter.st === 'ok' && !(a && a.ok)) return false;
      if (reviewFilter.st === 'unseen' && a) return false;
      if (qStr) {
        const vq = db.vi[String(q.n)] || {};
        const hay = `${q.n} ${q.q} ${q.s || ''} ${q.w || ''} ${vq.q || ''}`.toLowerCase();
        if (!hay.includes(qStr)) return false;
      }
      return true;
    });

    const detailQ = reviewFilter.openN ? db.byN[reviewFilter.openN] : null;
    const domOpts = (db.study.domains || [])
      .map((d) => `<option value="${d.n}" ${String(reviewFilter.dom) === String(d.n) ? 'selected' : ''}>Domain ${d.n} — ${esc(d.name)}</option>`)
      .join('');

    return `<div class="rev-wrap">
      <section class="sec">
        <div class="sec-h">
          <h2>Tổng quan tiến độ · ${esc(db.meta.code)}</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${sum.wrong > 0 ? `<button type="button" class="btn primary sm" id="rev-fix-wrong">Ôn ${sum.wrong} câu đang sai →</button>` : ''}
            ${sum.answered > 0 ? `<button type="button" class="btn sm" id="rev-reset-all">Xóa tiến độ đề này</button>` : ''}
          </div>
        </div>
        <div class="stats4">
          <div><b>${sum.totalQ}</b><span>Tổng số câu</span></div>
          <div><b>${sum.answered}</b><span>Đã làm</span></div>
          <div><b style="color:var(--ok)">${sum.correct}</b><span>Đúng (${accPct}%)</span></div>
          <div><b style="color:var(--bad)">${sum.wrong}</b><span>Đang sai</span></div>
        </div>
        <div class="dom-bars">${domBars}</div>
      </section>

      <section class="sec">
        <div class="sec-h" style="margin-bottom:12px">
          <h2>Tra cứu câu hỏi (${filtered.length}/${db.data.length})</h2>
        </div>
        <div class="lookup-bar">
          <input type="search" id="lk-q" placeholder="Tìm theo từ khóa, số câu #..." value="${esc(reviewFilter.q)}">
          <select id="lk-dom"><option value="">Tất cả Domain</option>${domOpts}</select>
          <select id="lk-st">
            <option value="all" ${reviewFilter.st === 'all' ? 'selected' : ''}>Tất cả trạng thái</option>
            <option value="wrong" ${reviewFilter.st === 'wrong' ? 'selected' : ''}>Đang sai (${sum.wrong})</option>
            <option value="ok" ${reviewFilter.st === 'ok' ? 'selected' : ''}>Đã đúng (${sum.correct})</option>
            <option value="unseen" ${reviewFilter.st === 'unseen' ? 'selected' : ''}>Chưa làm (${sum.totalQ - sum.answered})</option>
          </select>
        </div>
        ${
          detailQ
            ? `<div style="margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid var(--line)">
                <button type="button" class="btn sm" id="lk-close" style="margin-bottom:10px">← Quay lại danh sách</button>
                ${renderQuestionCard(db, detailQ, 0, { forceReveal: true, showDom: true, showTaskLink: true })}
              </div>`
            : `<div class="lk-list">
                ${filtered
                  .slice(0, 60)
                  .map((q) => {
                    const a = ans[q.n];
                    const vq = db.vi[String(q.n)] || {};
                    const stTag = a ? (a.ok ? '✓ Đúng' : '✕ Sai') : 'Chưa làm';
                    const stColor = a ? (a.ok ? 'var(--ok)' : 'var(--bad)') : 'var(--ink-3)';
                    return `<button type="button" class="lk-item" data-lk-open="${q.n}">
                      <div class="qhead"><span class="qbadge">#${q.n}</span><span style="color:${stColor}">${stTag}</span></div>
                      <span class="lt">${esc(q.q)}</span>
                      ${vq.q ? `<span class="lvi">${esc(vq.q)}</span>` : ''}
                    </button>`;
                  })
                  .join('')}
              </div>
              ${filtered.length > 60 ? `<p class="sub" style="margin-top:12px">Đang hiện 60/${filtered.length} kết quả đầu — nhập thêm từ khóa để thu hẹp.</p>` : ''}`
        }
      </section>
    </div>`;
  }

  /* ── Main render & event delegation ── */
  const SCROLL_SELECTORS = ['#sec-guide', '#sec-ques', '#rail', '#lec-side', '.task-drop-list'];

  function captureScrollState(container) {
    const snap = { winY: window.scrollY, panes: {}, qAnchor: null };
    if (!container) return snap;
    for (const sel of SCROLL_SELECTORS) {
      const el = container.querySelector(sel);
      if (el) snap.panes[sel] = el.scrollTop;
    }
    const qPane = container.querySelector('#sec-ques');
    if (qPane && qPane.scrollTop > 0) {
      const cards = qPane.querySelectorAll('.qcard[data-q]');
      const paneRect = qPane.getBoundingClientRect();
      for (const card of cards) {
        const rect = card.getBoundingClientRect();
        if (rect.bottom > paneRect.top + 8) {
          snap.qAnchor = { q: card.dataset.q, delta: rect.top - paneRect.top };
          break;
        }
      }
    }
    return snap;
  }

  function restoreScrollState(container, snap, opts = {}) {
    if (!container || !snap) return;
    for (const sel of SCROLL_SELECTORS) {
      if (opts.resetContent && (sel === '#sec-guide' || sel === '#sec-ques')) continue;
      if (snap.panes[sel] === undefined) continue;
      const el = container.querySelector(sel);
      if (!el) continue;
      const prevBehavior = el.style.scrollBehavior;
      el.style.scrollBehavior = 'auto';
      el.scrollTop = snap.panes[sel];
      el.style.scrollBehavior = prevBehavior;
    }
    if (snap.qAnchor && !opts.resetContent) {
      const qPane = container.querySelector('#sec-ques');
      const card = qPane && qPane.querySelector(`.qcard[data-q="${snap.qAnchor.q}"]`);
      if (qPane && card) {
        const prevBehavior = qPane.style.scrollBehavior;
        qPane.style.scrollBehavior = 'auto';
        const paneRect = qPane.getBoundingClientRect();
        const cardRect = card.getBoundingClientRect();
        qPane.scrollTop += cardRect.top - paneRect.top - snap.qAnchor.delta;
        qPane.style.scrollBehavior = prevBehavior;
      }
    }
  }

  async function render(opts = {}) {
    applyChrome();
    const container = document.getElementById('view');
    const shell = container ? container.closest('.shell') : null;
    const isLecCert = Boolean(CERT_MAP[state.cert] && CERT_MAP[state.cert].hasLectures);
    if (shell) {
      shell.classList.toggle('wide-split', state.view === 'lessons' && isLecCert);
      shell.classList.toggle('wide-prac', state.view === 'practice' && practiceMode === 'quick' && practiceLecOpen && isLecCert);
    }
    if (state.view === 'home') {
      container.innerHTML = renderHome();
      return;
    }
    const scrollSnap = opts.resetScroll ? null : captureScrollState(container);
    if (!DB[state.cert]) {
      container.innerHTML = '<div class="loading">Đang tải bộ đề…</div>';
    }
    try {
      const db = await loadCert(state.cert);
      if (state.view === 'lessons') container.innerHTML = renderLessons(db);
      else if (state.view === 'practice') container.innerHTML = renderPractice(db);
      else if (state.view === 'cards') container.innerHTML = renderCards(db);
      else container.innerHTML = renderReview(db);
      if (scrollSnap) restoreScrollState(container, scrollSnap, opts);
    } catch (err) {
      container.innerHTML = `<section class="sec" style="max-width:600px;margin:0 auto"><h2>Không tải được dữ liệu</h2><p class="sub">${esc(err.message)}</p><button type="button" class="btn primary" id="btn-retry-home">Về trang chủ</button></section>`;
    }
  }

  function navigate(view, certId, taskId) {
    if (view !== 'practice') stopExamTimer();
    if (certId && CERT_MAP[certId]) state.cert = certId;
    if (taskId) state.tasks[state.cert] = taskId;
    state.view = view;
    revealAllInTask = false;
    railMobileOpen = false;
    lessonPickerOpen = false;
    if (view !== 'practice') practiceLecOpen = false;
    saveState();
    render({ resetScroll: true });
    window.scrollTo(0, 0);
  }

  /* ── Global event wiring ── */
  function wireEvents() {
    document.getElementById('brand').addEventListener('click', () => navigate('home'));

    document.getElementById('tabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-view]');
      if (!b) return;
      if (b.dataset.view === 'practice' && practiceMode !== 'exam') practiceMode = 'quick';
      navigate(b.dataset.view);
    });

    document.getElementById('langsw').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-l]');
      if (!b || b.dataset.l === state.lang) return;
      state.lang = b.dataset.l;
      saveState();
      render();
    });

    const viewEl = document.getElementById('view');

    viewEl.addEventListener('click', async (e) => {
      // Split-view & Theory Side Panel controls (CCAR-P Set 2)
      const splitPick = e.target.closest('#btn-split-pick');
      if (splitPick) {
        lessonPickerOpen = !lessonPickerOpen;
        render();
        return;
      }
      if (lessonPickerOpen && !e.target.closest('#task-pop') && !e.target.closest('#btn-split-pick')) {
        lessonPickerOpen = false;
        render();
      }
      const splitModeBtn = e.target.closest('button[data-split-mode]');
      if (splitModeBtn) {
        lessonSplitMode = splitModeBtn.dataset.splitMode;
        render();
        return;
      }
      const mobTabBtn = e.target.closest('button[data-mob-tab]');
      if (mobTabBtn) {
        lessonMobTab = mobTabBtn.dataset.mobTab;
        render();
        return;
      }
      if (e.target.closest('#btn-p-lec, [data-p-lec]')) {
        practiceLecOpen = !practiceLecOpen;
        render();
        return;
      }
      if (e.target.closest('#btn-mob-rail')) {
        railMobileOpen = !railMobileOpen;
        render().then(() => {
          if (railMobileOpen) {
            const rail = document.getElementById('rail');
            if (rail) rail.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
        return;
      }
      if (e.target.closest('#btn-p-lec-close') || e.target.closest('#lec-backdrop')) {
        practiceLecOpen = false;
        render();
        return;
      }
      const lecJump = e.target.closest('a[data-lec-jump]');
      if (lecJump) {
        e.preventDefault();
        const target = document.getElementById(lecJump.dataset.lecJump);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const qAnchor = e.target.closest('a[data-q-anchor]');
      if (qAnchor) {
        const target = document.getElementById(qAnchor.dataset.qAnchor);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
      const lecTaskLink = e.target.closest('a[data-select-task]');
      if (lecTaskLink) {
        e.preventDefault();
        lessonPickerOpen = false;
        navigate('lessons', state.cert, lecTaskLink.dataset.selectTask);
        return;
      }
      const t = e.target;

      // Home: open cert
      const openBtn = t.closest('[data-open-cert]');
      if (openBtn) {
        if (openBtn.dataset.openCert !== state.cert) {
          practiceFilter.doms = [];
          practiceFilter.tasks = [];
          taskDropOpen = false;
        }
        if (openBtn.dataset.openView === 'practice') practiceMode = 'quick';
        navigate(openBtn.dataset.openView || 'lessons', openBtn.dataset.openCert);
        return;
      }

      // Home: open wrong questions directly
      const wrongBtn = t.closest('[data-open-wrong]');
      if (wrongBtn) {
        const cid = wrongBtn.dataset.openWrong;
        state.cert = cid;
        state.view = 'practice';
        taskDropOpen = false;
        saveState();
        const db = await loadCert(cid);
        startQuickPractice(db, { doms: [], tasks: [], set: 'wrong', shuf: false });
        return;
      }

      // Lessons: mobile rail toggle
      if (t.closest('#rail-toggle')) {
        railMobileOpen = !railMobileOpen;
        render();
        return;
      }

      // Lessons: expand domain in rail
      const domBtn = t.closest('[data-toggle-dom]');
      if (domBtn) {
        const key = `${state.cert}:${domBtn.dataset.toggleDom}`;
        state.openDoms[key] = !state.openDoms[key];
        saveState();
        render();
        return;
      }

      // Lessons: select task
      const taskBtn = t.closest('[data-select-task]');
      if (taskBtn) {
        state.tasks[state.cert] = taskBtn.dataset.selectTask;
        revealAllInTask = false;
        railMobileOpen = false;
        lessonPickerOpen = false;
        saveState();
        render({ resetContent: true });
        window.scrollTo(0, 0);
        return;
      }

      // Jump to task from flashcards / review / practice
      const gotoTask = t.closest('[data-goto-task]');
      if (gotoTask) {
        e.stopPropagation();
        navigate('lessons', state.cert, gotoTask.dataset.gotoTask);
        return;
      }

      // Lessons: reveal all / reset task
      if (t.closest('#btn-reveal-all')) {
        revealAllInTask = !revealAllInTask;
        render();
        return;
      }
      if (t.closest('#btn-reset-task')) {
        const db = DB[state.cert];
        if (!db) return;
        const tid = currentTaskId(db);
        const ans = getAnswers(db.meta.id);
        (db.byTask[tid] || []).forEach((q) => {
          delete ans[q.n];
          shuffleOptOrder(db.meta.id, q.n, (q.o || []).length);
        });
        saveAnswers(db.meta.id);
        revealAllInTask = false;
        render();
        return;
      }

      // Pick an answer option
      const optBtn = t.closest('button[data-pick]');
      if (optBtn) {
        const db = DB[state.cert];
        if (!db) return;
        const qNum = Number(optBtn.dataset.pick);
        const letter = optBtn.dataset.l;
        const q = db.byN[qNum];
        if (!q) return;

        if (state.view === 'practice' && practiceMode === 'exam' && examSession) {
          examSession.picks[qNum] = letter;
          render();
          return;
        }
        const ans = getAnswers(db.meta.id);
        ans[qNum] = { pick: letter, ok: letter === q.a, at: Date.now() };
        saveAnswers(db.meta.id);
        if (state.view === 'practice' && practiceMode === 'quick' && quickSession) {
          quickSession.revealed[qNum] = true;
        }
        const y = window.scrollY;
        render();
        window.scrollTo(0, y);
        return;
      }

      // Practice controls
      if (t.closest('#btn-start-exam')) {
        const db = await loadCert(state.cert);
        startMockExam(db);
        return;
      }
      if (t.closest('#btn-exam-submit')) {
        submitMockExam(DB[state.cert]);
        return;
      }
      if (t.closest('#btn-exam-cancel') || t.closest('#btn-practice-back')) {
        stopExamTimer();
        practiceMode = 'quick';
        const db = await loadCert(state.cert);
        startQuickPractice(db);
        return;
      }
      const pfDomBtn = t.closest('button[data-pf-dom]');
      if (pfDomBtn) {
        const db = await loadCert(state.cert);
        const val = pfDomBtn.dataset.pfDom;
        if (val === 'all') {
          practiceFilter.doms = [];
          practiceFilter.tasks = [];
          taskDropOpen = false;
        } else {
          const dn = Number(val);
          const idx = practiceFilter.doms.indexOf(dn);
          if (idx >= 0) practiceFilter.doms.splice(idx, 1);
          else practiceFilter.doms.push(dn);
          practiceFilter.doms.sort((a, b) => a - b);
          if (!practiceFilter.doms.length) {
            practiceFilter.tasks = [];
            taskDropOpen = false;
          } else {
            const validTids = new Set();
            (db.study.domains || []).forEach((d) => {
              if (practiceFilter.doms.includes(d.n)) (d.tasks || []).forEach((tk) => validTids.add(tk.id));
            });
            practiceFilter.tasks = practiceFilter.tasks.filter((tid) => validTids.has(tid));
          }
        }
        startQuickPractice(db);
        return;
      }
      if (t.closest('#btn-pf-task-drop')) {
        taskDropOpen = !taskDropOpen;
        render();
        return;
      }
      if (t.closest('#btn-pf-task-close')) {
        taskDropOpen = false;
        render();
        return;
      }
      if (t.closest('#btn-pf-task-clear') || t.closest('#btn-pf-task-none')) {
        const db = await loadCert(state.cert);
        practiceFilter.tasks = [];
        startQuickPractice(db);
        return;
      }
      if (t.closest('#btn-pf-task-all')) {
        const db = await loadCert(state.cert);
        const tids = [];
        (db.study.domains || []).forEach((d) => {
          if (practiceFilter.doms.includes(d.n)) {
            (d.tasks || []).forEach((tk) => {
              if ((db.byTask[tk.id] || []).length > 0) tids.push(tk.id);
            });
          }
        });
        practiceFilter.tasks = tids;
        startQuickPractice(db);
        return;
      }
      const pfSetBtn = t.closest('#pf-set button[data-set]');
      if (pfSetBtn) {
        const db = await loadCert(state.cert);
        startQuickPractice(db, { set: pfSetBtn.dataset.set });
        return;
      }
      if (t.closest('#btn-q-shuf')) {
        const db = await loadCert(state.cert);
        startQuickPractice(db, { shuf: !practiceFilter.shuf });
        return;
      }
      const resetQBtn = t.closest('button[data-reset-q]');
      if (resetQBtn) {
        const qn = Number(resetQBtn.dataset.resetQ);
        const ans = getAnswers(state.cert);
        delete ans[qn];
        saveAnswers(state.cert);
        if (quickSession && quickSession.revealed) delete quickSession.revealed[qn];
        const db = DB[state.cert];
        const qObj = db && db.byN[qn];
        shuffleOptOrder(state.cert, qn, qObj && qObj.o ? qObj.o.length : 4);
        render();
        return;
      }
      if (t.closest('#btn-p-reset-scope')) {
        const db = await loadCert(state.cert);
        const ans = getAnswers(state.cert);
        const scopeQs = db.data.filter((q) => matchesPracticeScope(db, q) && ans[q.n]);
        if (scopeQs.length && confirm(`Xóa kết quả đã làm của ${scopeQs.length} câu trong nhóm đang lọc và đảo thứ tự A/B/C/D để làm lại?`)) {
          scopeQs.forEach((q) => {
            delete ans[q.n];
            if (quickSession && quickSession.revealed) delete quickSession.revealed[q.n];
            shuffleOptOrder(state.cert, q.n, (q.o || []).length);
          });
          saveAnswers(state.cert);
          startQuickPractice(db);
        }
        return;
      }
      if (t.closest('#btn-q-reveal, [data-q-reveal]') && quickSession && quickSession.qs[quickSession.i]) {
        const qn = quickSession.qs[quickSession.i].n;
        quickSession.revealed[qn] = !quickSession.revealed[qn];
        render();
        return;
      }
      const qJump = t.closest('button[data-q-jump]');
      if (qJump && quickSession) {
        quickSession.i = Number(qJump.dataset.qJump);
        railMobileOpen = false;
        render();
        window.scrollTo(0, 0);
        return;
      }
      const examJump = t.closest('button[data-exam-jump]');
      if (examJump && examSession) {
        examSession.i = Number(examJump.dataset.examJump);
        railMobileOpen = false;
        render();
        window.scrollTo(0, 0);
        return;
      }
      if (t.closest('#btn-exam-prev, [data-exam-prev]') && examSession && examSession.i > 0) {
        examSession.i--;
        render();
        window.scrollTo(0, 0);
        return;
      }
      if (t.closest('#btn-exam-next, [data-exam-next]') && examSession && examSession.i < examSession.qs.length - 1) {
        examSession.i++;
        render();
        window.scrollTo(0, 0);
        return;
      }
      if (t.closest('#btn-q-prev, [data-q-prev]') && quickSession && quickSession.i > 0) {
        quickSession.i--;
        render();
        window.scrollTo(0, 0);
        return;
      }
      if (t.closest('#btn-q-next, [data-q-next]') && quickSession && quickSession.i < quickSession.qs.length - 1) {
        quickSession.i++;
        render();
        window.scrollTo(0, 0);
        return;
      }

      // Flashcards controls
      if (t.closest('#fc-card')) {
        cardDeck.flip = !cardDeck.flip;
        const el = document.getElementById('fc-card');
        if (el) el.classList.toggle('flip', cardDeck.flip);
        return;
      }
      if (t.closest('#fc-again') || t.closest('#fc-known')) {
        const cur = cardDeck.queue[cardDeck.idx];
        if (!cur) return;
        const prog = getCardProg(state.cert);
        const known = Boolean(t.closest('#fc-known'));
        prog[cur.key] = known ? 'known' : 'learning';
        saveCardProg(state.cert);
        cardDeck.flip = false;
        if (known && cardDeck.filter === 'due') {
          cardDeck.queue.splice(cardDeck.idx, 1);
          if (cardDeck.idx >= cardDeck.queue.length) cardDeck.idx = 0;
        } else {
          cardDeck.idx = (cardDeck.idx + 1) % Math.max(1, cardDeck.queue.length);
        }
        render();
        return;
      }
      const fcFilterBtn = t.closest('#fc-filter button[data-f]');
      if (fcFilterBtn) {
        cardDeck.filter = fcFilterBtn.dataset.f;
        cardDeck.sig = '';
        render();
        return;
      }
      if (t.closest('#fc-all-btn')) {
        cardDeck.filter = 'all';
        cardDeck.sig = '';
        render();
        return;
      }
      if (t.closest('#fc-reset')) {
        cardsCache[state.cert] = {};
        saveCardProg(state.cert);
        cardDeck.sig = '';
        render();
        return;
      }

      // Review & Lookup controls
      if (t.closest('#rev-fix-wrong')) {
        const db = await loadCert(state.cert);
        state.view = 'practice';
        saveState();
        startQuickPractice(db, { doms: [], tasks: [], set: 'wrong', shuf: false });
        return;
      }
      if (t.closest('#rev-reset-all')) {
        if (confirm(`Xóa toàn bộ tiến độ làm câu hỏi của ${CERT_MAP[state.cert].code}?`)) {
          answersCache[state.cert] = {};
          saveAnswers(state.cert);
          render();
        }
        return;
      }
      const lkOpen = t.closest('[data-lk-open]');
      if (lkOpen) {
        reviewFilter.openN = Number(lkOpen.dataset.lkOpen);
        render();
        return;
      }
      if (t.closest('#lk-close')) {
        reviewFilter.openN = null;
        render();
        return;
      }
      if (t.closest('#btn-retry-home')) {
        navigate('home');
      }
    });

    viewEl.addEventListener('change', async (e) => {
      if (e.target.dataset && e.target.dataset.pfTask) {
        const db = await loadCert(state.cert);
        const tid = e.target.dataset.pfTask;
        const idx = practiceFilter.tasks.indexOf(tid);
        if (e.target.checked && idx < 0) practiceFilter.tasks.push(tid);
        else if (!e.target.checked && idx >= 0) practiceFilter.tasks.splice(idx, 1);
        startQuickPractice(db);
      } else if (e.target.id === 'exam-dom' && examSession) {
        examSession.dom = e.target.value;
        if (examSession.dom) {
          const curQ = examSession.qs[examSession.i];
          if (!curQ || !curQ.dom.startsWith(`Lĩnh vực ${examSession.dom} `)) {
            const firstIdx = examSession.qs.findIndex((q) => q.dom.startsWith(`Lĩnh vực ${examSession.dom} `));
            if (firstIdx >= 0) examSession.i = firstIdx;
          }
        }
        render();
      } else if (e.target.id === 'lk-dom') {
        reviewFilter.dom = e.target.value;
        reviewFilter.openN = null;
        render();
      } else if (e.target.id === 'lk-st') {
        reviewFilter.st = e.target.value;
        reviewFilter.openN = null;
        render();
      }
    });

    viewEl.addEventListener('input', (e) => {
      if (e.target.id === 'lk-q') {
        reviewFilter.q = e.target.value;
        reviewFilter.openN = null;
        const pos = e.target.selectionStart;
        render().then(() => {
          const inp = document.getElementById('lk-q');
          if (inp) {
            inp.focus();
            try {
              inp.setSelectionRange(pos, pos);
            } catch {}
          }
        });
      }
    });

    document.addEventListener('keydown', (e) => {
      const activeTag = (document.activeElement && document.activeElement.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(activeTag) || (document.activeElement && document.activeElement.isContentEditable)) return;
      if (e.key === 'Escape') {
        if (lessonPickerOpen) {
          lessonPickerOpen = false;
          render();
          return;
        }
        if (practiceLecOpen) {
          practiceLecOpen = false;
          render();
          return;
        }
      } else if (
        (e.key === 'l' || e.key === 'L') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        state.view === 'practice' &&
        practiceMode === 'quick' &&
        CERT_MAP[state.cert] &&
        CERT_MAP[state.cert].hasLectures
      ) {
        practiceLecOpen = !practiceLecOpen;
        render();
        return;
      }
      if (state.view === 'cards' && e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const card = document.getElementById('fc-card');
        if (card) {
          e.preventDefault();
          cardDeck.flip = !cardDeck.flip;
          card.classList.toggle('flip', cardDeck.flip);
        }
        return;
      }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        if (state.view === 'practice') {
          if (practiceMode === 'quick' && quickSession && quickSession.qs.length) {
            e.preventDefault();
            const next = quickSession.i + dir;
            if (next >= 0 && next < quickSession.qs.length) {
              quickSession.i = next;
              render();
              window.scrollTo(0, 0);
            }
          } else if (practiceMode === 'exam' && examSession && examSession.qs.length) {
            e.preventDefault();
            const next = examSession.i + dir;
            if (next >= 0 && next < examSession.qs.length) {
              examSession.i = next;
              render();
              window.scrollTo(0, 0);
            }
          }
        } else if (state.view === 'lessons') {
          const cards = Array.from(document.querySelectorAll('#sec-ques .qcard'));
          if (cards.length) {
            e.preventDefault();
            const pane = document.querySelector('.pane-ques');
            const isPaneScroll = pane && pane.scrollHeight > pane.clientHeight + 4;
            const refTop = isPaneScroll ? pane.getBoundingClientRect().top + 24 : 96;
            let cur = 0;
            for (let i = 0; i < cards.length; i++) {
              if (cards[i].getBoundingClientRect().top <= refTop + 12) cur = i;
              else break;
            }
            const targetIdx = Math.max(0, Math.min(cards.length - 1, cur + dir));
            const target = cards[targetIdx];
            if (isPaneScroll) {
              const delta = target.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12;
              pane.scrollTo({ top: Math.max(0, pane.scrollTop + delta), behavior: 'smooth' });
            } else {
              target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }
        } else if (state.view === 'cards' && cardDeck.queue.length > 1) {
          e.preventDefault();
          cardDeck.idx = (cardDeck.idx + dir + cardDeck.queue.length) % cardDeck.queue.length;
          cardDeck.flip = false;
          render();
        }
      }
    });

    // Safe horizontal swipe navigation on mobile in Practice & Mock Exam
    let swipeStart = null;
    viewEl.addEventListener(
      'touchstart',
      (e) => {
        if (state.view !== 'practice' || e.touches.length !== 1 || practiceLecOpen) {
          swipeStart = null;
          return;
        }
        const target = e.target;
        if (target && target.closest && target.closest('.qtable-wrap, .ltable, pre, .code-blk, .lec-side, .task-drop, input, select')) {
          swipeStart = null;
          return;
        }
        const pt = e.touches[0];
        swipeStart = { x: pt.clientX, y: pt.clientY, t: Date.now() };
      },
      { passive: true }
    );
    viewEl.addEventListener(
      'touchend',
      (e) => {
        if (!swipeStart || state.view !== 'practice' || !e.changedTouches.length) return;
        const pt = e.changedTouches[0];
        const dx = pt.clientX - swipeStart.x;
        const dy = pt.clientY - swipeStart.y;
        const dt = Date.now() - swipeStart.t;
        swipeStart = null;
        if (dt > 700 || Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
        const dir = dx < 0 ? 1 : -1;
        if (practiceMode === 'quick' && quickSession && quickSession.qs.length) {
          const next = quickSession.i + dir;
          if (next >= 0 && next < quickSession.qs.length) {
            quickSession.i = next;
            render();
            window.scrollTo(0, 0);
          }
        } else if (practiceMode === 'exam' && examSession && examSession.qs.length) {
          const next = examSession.i + dir;
          if (next >= 0 && next < examSession.qs.length) {
            examSession.i = next;
            render();
            window.scrollTo(0, 0);
          }
        }
      },
      { passive: true }
    );
  }

  /* ── Boot ── */
  function boot() {
    initTheme();
    wireEvents();
    const params = new URLSearchParams(location.search);
    const examParam = params.get('exam');
    const viewParam = params.get('view');
    const taskParam = params.get('task');

    if (examParam && CERT_MAP[examParam]) {
      state.cert = examParam;
      state.view = ['lessons', 'practice', 'cards', 'review'].includes(viewParam) ? viewParam : 'lessons';
      if (taskParam) state.tasks[examParam] = taskParam;
    } else if (!location.search) {
      // Landing page by default when opening root URL /
      state.view = 'home';
    }
    saveState();
    render();
  }

  boot();
})();
