// Audit déterministe d'une URL — aucune dépendance, aucun coût.
// Récupère le HTML + les en-têtes et en extrait des constats objectifs,
// regroupés par catégorie avec un score. Le résultat alimente la synthèse IA.

const UA =
  'Mozilla/5.0 (compatible; AuditIA/1.0; +https://github.com/LamaJoker)';

function attr(html, re) {
  const m = html.match(re);
  return m ? m[1].trim() : null;
}

function count(html, re) {
  const m = html.match(re);
  return m ? m.length : 0;
}

export async function auditUrl(rawUrl) {
  // Normalisation + garde-fous
  let url;
  try {
    url = new URL(rawUrl.includes('://') ? rawUrl : `https://${rawUrl}`);
  } catch {
    throw new Error('URL invalide');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Seules les URLs http(s) sont supportées');
  }

  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  let res, html;
  try {
    res = await fetch(url.href, {
      headers: { 'User-Agent': UA, Accept: 'text/html' },
      redirect: 'follow',
      signal: controller.signal,
    });
    html = await res.text();
  } catch (e) {
    clearTimeout(timeout);
    throw new Error(
      e.name === 'AbortError'
        ? 'Le site n\'a pas répondu dans les temps (15s)'
        : `Impossible de joindre le site : ${e.message}`,
    );
  }
  clearTimeout(timeout);

  const elapsed = Date.now() - started;
  const h = res.headers;
  const head = html.slice(0, 200000); // on borne l'analyse

  // ── Extraction ────────────────────────────────────────────
  const title = attr(head, /<title[^>]*>([^<]*)<\/title>/i);
  const metaDesc = attr(
    head,
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i,
  );
  const canonical = /<link[^>]+rel=["']canonical["']/i.test(head);
  const viewport = /<meta[^>]+name=["']viewport["']/i.test(head);
  const lang = attr(head, /<html[^>]+lang=["']([^"']+)["']/i);
  const ogTitle = /property=["']og:title["']/i.test(head);
  const ogImage = /property=["']og:image["']/i.test(head);
  const jsonLd = /application\/ld\+json/i.test(head);
  const favicon = /<link[^>]+rel=["'][^"']*icon[^"']*["']/i.test(head);
  const h1Count = count(head, /<h1[\s>]/gi);
  const imgTotal = count(head, /<img[\s>]/gi);
  const imgNoAlt = count(head, /<img(?![^>]*\balt=)[^>]*>/gi);

  const sizeKb = Math.round(Buffer.byteLength(html, 'utf8') / 1024);

  const sec = {
    csp: !!h.get('content-security-policy'),
    hsts: !!h.get('strict-transport-security'),
    xfo: !!h.get('x-frame-options'),
    xcto: !!h.get('x-content-type-options'),
    referrer: !!h.get('referrer-policy'),
  };
  const isHttps = url.protocol === 'https:';

  // ── Constats ──────────────────────────────────────────────
  const checks = [];
  const add = (cat, ok, label, detail = '') =>
    checks.push({ cat, ok, label, detail });

  // SEO
  add('seo', !!title, 'Balise <title>', title ? `« ${title} »` : 'absente');
  add('seo', !!(title && title.length >= 10 && title.length <= 65), 'Longueur du title', title ? `${title.length} caractères` : '—');
  add('seo', !!metaDesc, 'Meta description', metaDesc ? `${metaDesc.length} caractères` : 'absente');
  add('seo', canonical, 'URL canonique', canonical ? 'présente' : 'absente');
  add('seo', h1Count === 1, 'Titre <h1> unique', `${h1Count} trouvé(s)`);
  add('seo', jsonLd, 'Données structurées (JSON-LD)', jsonLd ? 'présentes' : 'absentes');
  add('seo', ogTitle && ogImage, 'Open Graph (partage social)', ogTitle && ogImage ? 'og:title + og:image' : 'incomplet');

  // Accessibilité
  add('a11y', !!lang, 'Attribut lang sur <html>', lang || 'absent');
  add('a11y', viewport, 'Meta viewport (mobile)', viewport ? 'présente' : 'absente');
  add('a11y', imgNoAlt === 0, 'Attributs alt sur les images', imgTotal ? `${imgTotal - imgNoAlt}/${imgTotal} avec alt` : 'aucune image');

  // Sécurité
  add('security', isHttps, 'HTTPS', isHttps ? 'activé' : 'absent');
  add('security', sec.hsts, 'En-tête HSTS', sec.hsts ? 'présent' : 'absent');
  add('security', sec.csp, 'Content-Security-Policy', sec.csp ? 'présent' : 'absent');
  add('security', sec.xfo, 'X-Frame-Options', sec.xfo ? 'présent' : 'absent');
  add('security', sec.xcto, 'X-Content-Type-Options', sec.xcto ? 'présent' : 'absent');
  add('security', sec.referrer, 'Referrer-Policy', sec.referrer ? 'présent' : 'absent');

  // Performance
  add('perf', elapsed < 1500, 'Temps de réponse', `${elapsed} ms`);
  add('perf', sizeKb < 500, 'Poids du HTML', `${sizeKb} Ko`);
  add('perf', favicon, 'Favicon déclaré', favicon ? 'présent' : 'absent');

  // ── Scores par catégorie ──────────────────────────────────
  const cats = ['seo', 'a11y', 'security', 'perf'];
  const scores = {};
  for (const c of cats) {
    const items = checks.filter((x) => x.cat === c);
    const passed = items.filter((x) => x.ok).length;
    scores[c] = Math.round((passed / items.length) * 100);
  }
  scores.global = Math.round(
    cats.reduce((s, c) => s + scores[c], 0) / cats.length,
  );

  return {
    url: url.href,
    status: res.status,
    fetchedAt: new Date().toISOString(),
    elapsedMs: elapsed,
    sizeKb,
    meta: { title, metaDesc, lang, h1Count, imgTotal, imgNoAlt },
    scores,
    checks,
  };
}
