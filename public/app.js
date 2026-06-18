const form = document.getElementById('audit-form');
const input = document.getElementById('url-input');
const btn = document.getElementById('run-btn');
const results = document.getElementById('results');
const errorBox = document.getElementById('error');
const badge = document.getElementById('mode-badge');
const examplesBox = document.getElementById('examples');

const CAT_LABELS = { seo: 'SEO', a11y: 'Accessibilité', security: 'Sécurité', perf: 'Performance' };

// ── Init : statut + boutons d'exemple ─────────────────────
(async () => {
  try {
    const s = await fetch('/api/status').then((r) => r.json());
    badge.textContent = s.demoMode
      ? '● Mode démo — exemples pré-calculés'
      : `● Synthèse IA active (${s.model})`;
    examplesBox.innerHTML =
      '<span style="color:var(--muted);font-size:12px;align-self:center">Essayer :</span>';
    for (const ex of s.examples) {
      const b = document.createElement('button');
      b.className = 'ex-btn';
      b.textContent = ex;
      b.onclick = () => { input.value = ex; form.requestSubmit(); };
      examplesBox.appendChild(b);
    }
  } catch {
    badge.textContent = '● prêt';
  }
})();

// ── Lancement d'un audit ──────────────────────────────────
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = input.value.trim();
  if (!url) return;

  errorBox.hidden = true;
  btn.disabled = true;
  btn.textContent = 'Analyse…';
  results.hidden = false;
  results.innerHTML = '<div class="loader">Audit en cours <span class="dot">●</span><span class="dot">●</span><span class="dot">●</span></div>';

  try {
    const data = await fetch('/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    }).then(async (r) => {
      if (!r.ok) throw new Error((await r.json()).error || 'Erreur');
      return r.json();
    });
    render(data);
  } catch (err) {
    results.hidden = true;
    errorBox.hidden = false;
    errorBox.textContent = '⚠ ' + err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Auditer →';
  }
});

// ── Rendu ─────────────────────────────────────────────────
function gauge(score) {
  const r = 52, c = 2 * Math.PI * r;
  const off = c * (1 - score / 100);
  const col = score >= 80 ? 'var(--accent)' : score >= 50 ? 'var(--amber)' : 'var(--red)';
  return `<div class="gauge">
    <svg width="120" height="120" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--bg3)" stroke-width="10"/>
      <circle cx="60" cy="60" r="${r}" fill="none" stroke="${col}" stroke-width="10"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/>
    </svg>
    <div class="num" style="color:${col};margin-top:-78px">${score}</div>
    <div class="lbl" style="margin-top:42px">score global</div>
  </div>`;
}

function render({ audit, ai }) {
  const a = audit;
  const catChips = ['seo', 'a11y', 'security', 'perf']
    .map((c) => `<span class="cat-chip">${CAT_LABELS[c]} <b style="color:${a.scores[c] >= 80 ? 'var(--accent)' : a.scores[c] >= 50 ? 'var(--amber)' : 'var(--red)'}">${a.scores[c]}</b></span>`)
    .join('');

  const aiTag = ai.source === 'ai'
    ? `<span class="ai-tag">✦ SYNTHÈSE IA · ${ai.model}</span>`
    : ai.source === 'example'
    ? `<span class="ai-tag">✦ EXEMPLE PRÉ-CALCULÉ</span>`
    : `<span class="ai-tag locked">IA EN LOCAL</span>`;

  const priorities = (ai.priorities || [])
    .map((p) => `<li class="priority">
      <span class="impact ${p.impact}">${p.impact}</span>
      <span class="ptxt"><b>${esc(p.titre)}</b><span>${esc(p.action)}</span></span>
    </li>`)
    .join('');

  const checksByCat = ['seo', 'a11y', 'security', 'perf'].map((cat) => {
    const items = a.checks.filter((x) => x.cat === cat);
    const rows = items.map((x) => `<li class="check-row ${x.ok ? 'ok' : 'ko'}">
      <span class="ico">${x.ok ? '✓' : '✕'}</span>
      <span>${esc(x.label)}${x.detail ? ` <span class="detail">— ${esc(x.detail)}</span>` : ''}</span>
    </li>`).join('');
    return `<div class="check-cat">
      <h3>${CAT_LABELS[cat]} <span style="color:var(--muted)">${a.scores[cat]}/100</span></h3>
      <ul>${rows}</ul></div>`;
  }).join('');

  results.innerHTML = `
    <div class="summary-card">
      ${gauge(a.scores.global)}
      <div class="summary-text">
        <div class="url">${esc(a.url)}</div>
        <div class="meta">HTTP ${a.status} · ${a.elapsedMs} ms · ${a.sizeKb} Ko</div>
        <div class="cat-scores">${catChips}</div>
      </div>
    </div>
    <div class="ai-card">
      <div class="ai-head">${aiTag}</div>
      <div class="ai-summary">${esc(ai.summary)}</div>
      ${priorities ? `<ul class="priorities">${priorities}</ul>` : ''}
    </div>
    <div class="checks-grid">${checksByCat}</div>`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
