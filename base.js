// Dati, funzioni comuni e parentele.
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const D = {};          // tutti gli archivi JSON, per nome
const P = new Map();   // persone per id
const A = new Map();   // atti per id
const L = new Map();   // luoghi per id
const FILES = ['persone', 'atti', 'luoghi', 'eventi', 'piste', 'caselle-aperte', 'controlli', 'prove', 'racconto', 'nozze'];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

// Miniatura di un atto; le immagini piccole (quarto valore a 1) non ne hanno una a parte.
const mini = a => esc(a.img[0][0]) + (a.img[0][3] ? '' : '-p') + '.jpg';

async function loadData() {
  const all = await Promise.all(FILES.map(f => fetch(`dati/${f}.json`).then(r => { if (!r.ok) throw Error(f); return r.json(); })));
  FILES.forEach((f, i) => D[f] = all[i]);
  D.persone.forEach(p => P.set(p.id, p));
  D.atti.forEach(a => A.set(a.id, a));
  D.luoghi.forEach(l => L.set(l.id, l));
}

function dataIt(d) {
  if (!d) return 'Senza data';
  const [y, m, g] = d.split('-');
  return g ? `${+g === 1 ? '1°' : +g} ${MESI[m - 1]} ${y}` : y;
}
const dataEv = e => (e.circa ? 'Verso il ' : '') + dataIt(e.data);
const gen = n => Math.floor(Math.log2(n));

// Ramo = uno dei quattro nonni (4 Rabuzzi, 5 Sandri, 6 Griffini, 7 Pizzocaro).
function ramoSlot(n) { const g = gen(n); return g === 0 ? 1 : g === 1 ? (n === 2 ? 4 : 6) : n >> (g - 2); }
function ramo(p) {
  if (p.slot) return ramoSlot(p.slot);
  const q = (p.genitori || []).map(i => P.get(i)).find(x => x?.slot);
  return q ? ramoSlot(q.slot) : p.id === 'r-dami' ? 4 : 1;
}
const ramoAtto = a => { const q = a.persone.map(i => P.get(i)).find(x => x && ramo(x) > 1); return q ? ramo(q) : 1; };

function parentela(p) {
  if (!p.slot) return p.rel;
  const n = p.slot, g = gen(n), f = p.sesso === 'f', lato = n >> (g - 1) === 2;
  if (g === 0) return 'Tu';
  if (g === 1) return f ? 'Tua madre' : 'Tuo padre';
  const nome = ['', '', f ? 'nonna' : 'nonno', 'bisnonn', 'trisnonn', 'quadrisnonn', 'quinquisnonn'][g];
  const t = !nome ? `${f ? 'Antenata' : 'Antenato'} di ${g}ª generazione` : g === 2 ? nome[0].toUpperCase() + nome.slice(1) : nome[0].toUpperCase() + nome.slice(1) + (f ? 'a' : 'o');
  return `${p.pista ? 'Candidat' + (f ? 'a' : 'o') + ': ' + t.toLowerCase() : t} da parte di ${lato ? 'padre' : 'madre'}`;
}
const iniziali = p => { const w = p.nome.replace(/[()?]/g, '').split(' '); return w[0][0] + (w.at(-1)[0] || ''); };
const anno = s => (s || '').match(/\d{4}/)?.[0] || '';
function anni(p) {
  if (p.vivente) return '';
  const n = anno(p.nascita), m = anno(p.morte), c = /verso/.test(p.nascita || '') ? 'c. ' : '', prima = /prima/.test(p.morte || '') ? 'prima del ' : /dopo|tra/.test(p.morte || '') ? 'dopo il ' : '';
  if (n && m) return prima ? `n. ${c}${n}` : `${c}${n}–${m}`;
  return n ? `n. ${c}${n}` : m ? `m. ${prima}${m}` : '';
}
const incerto = t => esc(t).replace(/\[\[(.+?)\]\]/g, '<mark title="Lettura incerta">$1</mark>').replace(/\n/g, '<br>');

const rigaPersona = (p, sub) => `<button class="row b${ramo(p)}" data-p="${esc(p.id)}"><span class="av">${esc(iniziali(p))}</span><span><b>${esc(p.nome)}</b><small>${esc(sub ?? [parentela(p), anni(p)].filter(Boolean).join(', '))}</small></span></button>`;
const chip = id => { const p = P.get(id); return `<button class="chip b${ramo(p)}" data-p="${esc(id)}">${esc(p.nome)}</button>`; };
const fonte = id => { const a = A.get(id); return `<button class="src" data-a="${esc(id)}">${esc(a.titolo)}${a.segnatura && a.data ? ', ' + esc(dataIt(a.data)) : ''}</button>`; };
const grado = g => g ? `<span class="grade g-${esc(g)}">${esc(g)}</span>` : '';

// Trascinamento, rotella e pizzico su un gruppo SVG. get/set su {x,y,k}.
function panzoom(svg, draw, min, max) {
  const t = {x: 0, y: 0, k: 1}, pts = new Map(); let raf = 0, moved = 0, last;
  const clampK = k => Math.max(min(), Math.min(max, k));
  const zoomAt = (cx, cy, f) => { const k = clampK(t.k * f); t.x = cx - (cx - t.x) * k / t.k; t.y = cy - (cy - t.y) * k / t.k; t.k = k; draw(t); };
  const go = (to, ms = 600) => {
    cancelAnimationFrame(raf);
    if (!ms || calm || document.hidden) { Object.assign(t, to); draw(t); return; }
    const a = {...t}, t0 = performance.now();
    const step = now => { const u = Math.min(1, (now - t0) / ms), e = 1 - (1 - u) ** 3; for (const i of ['x', 'y', 'k']) t[i] = a[i] + (to[i] - a[i]) * e; draw(t); if (u < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  const pos = e => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  svg.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(raf); zoomAt(...pos(e), Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018))); }, {passive: false});
  svg.addEventListener('pointerdown', e => { cancelAnimationFrame(raf); pts.set(e.pointerId, pos(e)); if (pts.size === 1) moved = 0; last = null; });
  addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const o = pts.get(e.pointerId), n = pos(e); pts.set(e.pointerId, n);
    if (pts.size === 1) { moved += Math.hypot(n[0] - o[0], n[1] - o[1]); t.x += n[0] - o[0]; t.y += n[1] - o[1]; draw(t); }
    else { moved = 99; const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (last) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / last); last = d; }
  });
  for (const x of ['pointerup', 'pointercancel']) addEventListener(x, e => { pts.delete(e.pointerId); last = null; });
  svg.addEventListener('click', e => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); } }, true);
  return {t, go, zoom: f => { const w = svg.clientWidth / 2, h = svg.clientHeight / 2, k = clampK(t.k * f); go({k, x: w - (w - t.x) * k / t.k, y: h - (h - t.y) * k / t.k}, 260); }};
}
