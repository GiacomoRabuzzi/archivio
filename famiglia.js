// Parentele strette di una persona e vista Famiglia: genitori, fratelli, coniugi, figli.
const anticipo = s => { const [, g, m] = (s || '').match(/(\d+)°? (\S+) \d{4}/) || []; return (+anno(s) || 9999) * 400 + (g ? MESI.indexOf(m) * 31 + +g : 0); };
const perNascita = (a, b) => anticipo(a.nascita) - anticipo(b.nascita);
const genitoriDi = p => p.slot ? [String(2 * p.slot), String(2 * p.slot + 1)] : p.genitori || [];

// {genitori, fratelli: [{p, mezzo}], unioni: [{con, nota, figli, altri}]}. "con" è una persona, un nome senza scheda o null.
const memoria = new Map();
function parenti(p) {
  if (memoria.has(p.id)) return memoria.get(p.id);
  const s = p.slot, miei = genitoriDi(p), unioni = [];
  const figlioDiretto = id => /^\d+$/.test(id) && +id > 1 ? P.get(String(+id >> 1)) : null;
  const unici = a => [...new Set(a.filter(x => x && x !== p))];
  const fratelli = unici([...miei.map(figlioDiretto), ...D.persone.filter(x => !x.slot && miei.length && x.genitori?.some(g => miei.includes(g)))]).sort(perNascita)
    .map(x => ({p: x, mezzo: miei.length > 1 && !miei.every(g => genitoriDi(x).includes(g))}));
  const unione = con => { let u = unioni.find(x => x.con === con); if (!u) unioni.push(u = {con, nota: '', figli: [], altri: []}); return u; };
  if (s > 1 && P.get(String(s ^ 1))) unione(P.get(String(s ^ 1)));
  for (const n of D.nozze) if (n.di === p.id || n.con === p.id) { const c = n.di === p.id ? n.con : n.di, u = unione(P.get(c) || c); u.nota = n.nota; u.altri = n.figli; }
  for (const f of unici([figlioDiretto(p.id), ...D.persone.filter(x => !x.slot && x.genitori?.includes(p.id))]).sort(perNascita)) unione(P.get(genitoriDi(f).find(g => g !== p.id)) || null).figli.push(f);
  unioni.sort((a, b) => !!b.nota.startsWith('prime') - !!a.nota.startsWith('prime'));
  const r = {genitori: miei.map(i => P.get(i)).filter(Boolean), fratelli, unioni};
  memoria.set(p.id, r); return r;
}
const haFamiglia = p => { const f = parenti(p); return f.genitori.length + f.fratelli.length + f.unioni.length > 0; };

const quanti = (n, uno, tanti) => n ? `${n} ${n === 1 ? uno : tanti}` : '';
function carta(x, {nota = '', centro = false} = {}) {
  if (typeof x === 'string') return `<div class="fc nome" data-n><b>${esc(x)}</b><small>${esc(nota || 'Nome dagli atti')}</small></div>`;
  const f = parenti(x), figli = f.unioni.reduce((n, u) => n + u.figli.length + u.altri.length, 0);
  const sotto = x.vivente ? '' : [quanti(f.unioni.filter(u => u.con).length, 'matrimonio', 'matrimoni'), quanti(figli, 'figlio', 'figli')].filter(Boolean).join(', ');
  const cls = `fc b${ramo(x)}${x.slot ? ' diretto' : ''}${x.pista ? ' pista' : ''}${centro ? ' centro' : ''}`;
  const dentro = `<b>${esc(x.nome)}</b>${anni(x) ? `<span>${esc(anni(x))}</span>` : ''}${centro ? `<small>${esc(parentela(x))}</small>` : [nota, sotto].filter(Boolean).map(t => `<small>${esc(t)}</small>`).join('')}${!x.vivente && x.grado && x.grado !== 'Provato' ? `<small class="g">Legame ${esc(x.grado.toLowerCase())}</small>` : ''}`;
  return centro ? `<div class="${cls}" data-n>${dentro}<button class="dark" data-p="${esc(x.id)}">Apri la scheda</button></div>`
    : `<button class="${cls}" data-n data-fam="${esc(x.id)}">${dentro}</button>`;
}
const cartaVuota = n => `<button class="fc vuota" data-n data-vuota="${n}"><b>${n % 2 ? 'Madre' : 'Padre'}</b><small>Da trovare</small></button>`;

let inFamiglia = null;
function disegnaFamiglia(id) {
  const p = P.get(id), f = parenti(p), box = $('#v-famiglia'); inFamiglia = id;
  const gen = p.slot ? [2 * p.slot, 2 * p.slot + 1].map(n => P.get(String(n)) ? carta(P.get(String(n))) : cartaVuota(n)) : f.genitori.map(x => carta(x));
  const cons = f.unioni.map((u, i) => u.con ? `<div data-con="${i}">${carta(u.con, {nota: u.nota})}</div>` : '');
  const prima = cons.filter(Boolean).length > 1 ? cons[0] : '', dopo = (prima ? cons.slice(1) : cons).join('');
  const nomeCon = u => !u.con ? 'Figli' : `Figli con ${typeof u.con === 'string' ? u.con : u.con.nome}`;
  const gruppi = f.unioni.map((u, i) => u.figli.length + u.altri.length ? `<div class="fg" data-u="${i}"><h3>${esc(nomeCon(u))}</h3><div class="fr">${u.figli.map(x => carta(x)).join('')}${u.altri.map(x => carta(x, {nota: 'Nome dagli atti'})).join('')}</div></div>` : '').join('');
  const lato = m => { const c = genitoriDi(m).find(g => genitoriDi(p).includes(g)); return P.get(c)?.sesso === 'f' ? 'Per parte di madre' : 'Per parte di padre'; };
  box.innerHTML = `<div class="fam"><svg class="fili" aria-hidden="true"></svg>
    <h2 class="sr">Famiglia di ${esc(p.nome)}</h2>
    ${gen.length ? `<div class="fr genitori" role="group" aria-label="Genitori">${gen.join('')}</div>` : ''}
    ${f.fratelli.length ? `<div class="fg fratelli"><h3>Fratelli e sorelle</h3><div class="fr">${f.fratelli.map(x => carta(x.p, {nota: x.mezzo ? lato(x.p) : ''})).join('')}</div></div>` : ''}
    <div class="fr coppia">${prima}<div>${carta(p, {centro: true})}</div>${dopo}</div>
    ${gruppi ? `<div class="fr figli">${gruppi}</div>` : ''}</div>`;
  fili();
}

// Le linee si calcolano dalle posizioni reali delle carte, così seguono ogni larghezza.
function fili() {
  const fam = $('#v-famiglia .fam'); if (!fam || !fam.offsetWidth) return;
  const o = fam.getBoundingClientRect(), pos = e => { const r = e.getBoundingClientRect(); return {x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, cx: r.left - o.left + r.width / 2, cy: r.top - o.top + r.height / 2, b: r.bottom - o.top, r: r.right - o.left}; };
  const carte = s => [...fam.querySelectorAll(s)].map(pos);
  let d = '';
  // Un tronco lungo il margine sinistro del gruppo, un ramo per ogni riga, una discesa per ogni carta.
  const appendi = (da, a, margine) => {
    const righe = a.reduce((m, c) => { const r = m.at(-1); r && Math.abs(r[0].y - c.y) < 4 ? r.push(c) : m.push([c]); return m; }, []), primo = righe[0][0].y - 14;
    d += `M${da.x} ${da.y}V${primo}`;
    righe.forEach((r, i) => {
      const y = r[0].y - 14, xs = r.map(c => c.cx);
      if (i) d += `M${margine} ${righe[i - 1][0].y - 14}V${y}`;
      d += `M${Math.min(...xs, i || righe.length > 1 ? margine : da.x, i ? margine : da.x)} ${y}H${Math.max(...xs, i ? margine : da.x)}`;
      r.forEach(c => d += `M${c.cx} ${y}V${c.y}`);
    });
  };
  const gen = carte('.genitori>[data-n]'), fr = carte('.fratelli [data-n]'), centro = pos(fam.querySelector('.centro'));
  let origine = null;
  if (gen.length) {
    const [a, b] = gen; if (b) d += `M${a.r} ${a.cy}H${b.x}`;
    origine = {x: b ? (a.r + b.x) / 2 : a.cx, y: b ? a.cy : a.b};
    const tutti = [...fr, centro], m = Math.min(...tutti.map(c => c.x)) - 12;
    appendi(origine, tutti, Math.max(2, m));
  }
  fam.querySelectorAll('[data-con]').forEach(e => {
    const c = pos(e.firstElementChild), stessa = Math.abs(c.cy - centro.cy) < centro.h / 2;
    d += stessa ? (c.x > centro.x ? `M${centro.r} ${centro.cy}H${c.x}` : `M${c.r} ${centro.cy}H${centro.x}`) : `M${c.cx} ${centro.b}V${c.y}`;
    e.u = stessa ? {x: c.x > centro.x ? (centro.r + c.x) / 2 : (c.r + centro.x) / 2, y: centro.cy} : {x: c.cx, y: c.b};
  });
  const gruppi = [...fam.querySelectorAll('.figli>.fg')], affiancati = new Set(gruppi.map(g => Math.round(pos(g).y))).size === 1;
  gruppi.forEach((g, i) => {
    const u = fam.querySelector(`[data-con="${g.dataset.u}"]`)?.u || {x: centro.cx, y: centro.b}, a = [...g.querySelectorAll('[data-n]')].map(pos), m = Math.max(2, Math.min(...a.map(c => c.x)) - 12);
    if (i && !affiancati) { appendi({x: a[0].cx, y: a[0].y - 14}, a, m); } else appendi(u, a, m);
  });
  const svg = $('.fili', fam); svg.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`); svg.innerHTML = `<path d="${d}"/>`;
}
new ResizeObserver(fili).observe($('#v-famiglia'));
