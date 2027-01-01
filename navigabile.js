// Albero navigabile: genitori sopra, figli sotto, fratelli e coniugi di lato. Ogni ramo si apre e si chiude da solo.
const tela = $('#tela');
const CW = 140, CH = 164, GX = 12, GR = 30, GY = 84; // carta, spazio nella coppia, spazio tra gruppi, spazio tra generazioni
const nav = {radice: '1', aperti: new Set(), pz: null, sel: null, ox: 0, oy: 0, els: new Map(), dis: null, mini: innerWidth > 900};

const c1 = p => p && (!p.pista || albero.piste) ? p : null;           // rispetta l'interruttore delle piste
const kSu = id => 'su:' + id;                                         // genitori di id
const kGiu = (p, u) => 'giu:' + [p.id, u.con?.id || u.con || ''].sort().join('|'); // figli di una coppia
const figliDi = u => [...u.figli.filter(c1), ...u.altri];
const unioniDi = p => parenti(p).unioni.filter(u => typeof u.con !== 'object' || !u.con || c1(u.con));
const unioneTra = (a, b) => unioniDi(a).find(u => (u.con || null) === (b || null)) || {con: b || null, nota: '', figli: [], altri: []};
const genitoriNoti = p => genitoriDi(p).map(i => c1(P.get(i)));
const puoSalire = p => p.slot > 0 || genitoriNoti(p).some(Boolean);

// Un blocco è un gruppo di carte e fili con la sagoma riga per riga: {carte, fili, s: Map(riga → [sinistra, destra]), x: centro della persona di riferimento}.
const blocco = (carte = [], x = 0) => ({carte, fili: [], x, s: new Map(carte.map(c => [c.r, [c.x - CW / 2, c.x + CW / 2]]))});
const stendi = (s, r, a, b) => { const v = s.get(r); s.set(r, v ? [Math.min(v[0], a), Math.max(v[1], b)] : [a, b]); };
function sposta(b, dx) {
  b.x += dx; b.carte.forEach(c => c.x += dx); b.s.forEach(v => { v[0] += dx; v[1] += dx; });
  b.fili.forEach(f => { f.da = f.da.map(x => x + dx); f.x += dx; f.a = f.a.map(x => x + dx); });
  return b;
}
function unisci(a, ...altri) {
  for (const b of altri) { a.carte.push(...b.carte); a.fili.push(...b.fili); b.s.forEach((v, r) => stendi(a.s, r, ...v)); }
  return a;
}
// Quanto spostare b verso destra perché stia tutto a destra di a.
const scarto = (a, b, g = GR) => { let d = -Infinity; b.s.forEach((v, r) => { const q = a.s.get(r); if (q) d = Math.max(d, q[1] + g - v[0]); }); return d; };
function affianca(lista) {
  const x = [], b = lista.reduce((a, b) => { if (!a) { x.push(b.x); return b; } const d = scarto(a, b); sposta(b, d === -Infinity ? a.x + CW + GR - b.x : d); x.push(b.x); return unisci(a, b); }, null);
  return {b, x};
}

const cartaDi = (p, r, ramoCtx, extra = {}) => ({p, r, x: 0, b: ramo(p) > 1 ? ramo(p) : ramoCtx, ...extra});
const conRamo = (p, b) => ramo(p) > 1 ? ramo(p) : b;
const cartaCon = (u, r, b, di) => typeof u.con === 'string' ? {nome: u.con, nota: u.nota, r, x: 0, b, id: di.id + '+' + u.con} : cartaDi(u.con, r, b, {nota: u.nota, su: puoSalire(u.con) && !u.con.vivente ? 'altrove' : ''});

// Figli di una coppia, se aperti. fuori = figlio già disegnato altrove.
function gruppoFigli(p, u, r, b) {
  const l = figliDi(u);
  if (!l.length || !nav.aperti.has(kGiu(p, u))) return null;
  return affianca(l.map((f, i) => typeof f === 'string' ? blocco([{nome: f, nota: 'Nome dagli atti', r, x: 0, b, id: `${p.id}>${f}${i}`}]) : scendi(f, r, b)));
}
const filo = (p, u, da, x, r, b, corsia, a = [], n = figliDi(u).length) => ({da, x, r, b, corsia, a, k: kGiu(p, u), n, aperto: nav.aperti.has(kGiu(p, u)), nomi: [p.nome, u.con?.nome || u.con].filter(Boolean).join(' e ')});

// Una persona con i coniugi accanto e i discendenti sotto. verso 0: disposizione libera; −1/1: tutto da un lato, tranne l'unione con "senza" (null: altro genitore ignoto).
function scendi(p, r, b, {verso = 0, senza, su = ''} = {}) {
  b = conRamo(p, b);
  const me = blocco([cartaDi(p, r, b, {su})]), us = unioniDi(p).filter(u => (senza === undefined || (u.con || null) !== senza) && (u.con || figliDi(u).length));
  if (!us.length) return me;
  const passo = CW + GX, posti = verso ? us.map((_, i) => verso * (i + 1) * passo) : us.length === 1 ? [passo] : us.map((_, i) => (i ? i : -1) * passo);
  const gruppi = us.map((u, i) => {
    if (u.con) { const c = cartaCon(u, r, b, p); c.x = posti[i]; me.carte.push(c); stendi(me.s, r, c.x - CW / 2, c.x + CW / 2); }
    const x = !u.con ? 0 : Math.abs(posti[i]) === passo ? posti[i] / 2 : posti[i], g = gruppoFigli(p, u, r - 1, b);
    return {u, g, x, da: u.con ? [0, posti[i]] : [0]};
  }).sort((a, c) => a.x - c.x);
  let prima = null;
  gruppi.forEach((o, i) => {
    const f = filo(p, o.u, o.da, o.x, r, b, i);
    if (o.g) {
      sposta(o.g.b, o.x - (o.g.x[0] + o.g.x.at(-1)) / 2);
      const base = o.g.b.x, d = prima ? Math.max(0, scarto(prima, o.g.b)) : 0; sposta(o.g.b, d);
      const s0 = o.x - (o.g.x[0] + o.g.x.at(-1)) / 2; f.a = o.g.x.map(x => x + s0 + d);
      prima = prima ? unisci(prima, o.g.b) : o.g.b;
    }
    if (f.n || f.da.length > 1) me.fili.push(f);
  });
  return prima ? unisci(me, prima) : me;
}

// Aggiunge sopra a un blocco i genitori di p, con fratelli e antenati aperti. verso: da che parte stanno i fratelli.
function sali(p, r, b, verso, bl) {
  if (!puoSalire(p) || !nav.aperti.has(kSu(p.id))) return bl;
  b = conRamo(p, b);
  const [pa, ma] = genitoriDi(p).length > 1 ? genitoriNoti(p) : [genitoriNoti(p)[0], null];
  const chi = pa || ma, u = chi ? unioneTra(chi, chi === pa ? ma : pa) : null, tutti = u ? figliDi(u) : [], altri = tutti.filter(f => f !== p);
  let xs = [bl.x], kids = bl;
  if (altri.length && nav.aperti.has(kGiu(chi, u))) {
    const fai = (f, i) => typeof f === 'string' ? blocco([{nome: f, nota: 'Nome dagli atti', r, x: 0, b, id: `${chi.id}>${f}${i}`}]) : scendi(f, r, b);
    const i0 = tutti.indexOf(p), sin = verso < 0 ? altri : verso > 0 ? [] : tutti.slice(0, i0), des = verso < 0 ? [] : verso > 0 ? altri : tutti.slice(i0 + 1);
    const t = affianca([...sin.map(fai), bl, ...des.map(fai)]); kids = t.b; xs = t.x;
  }
  const x = (xs[0] + xs.at(-1)) / 2, vuota = (i, s) => blocco([{vuota: 2 * p.slot + i, r: r + 1, x: 0, b, id: 'v' + (2 * p.slot + i)}]);
  const ala = (g, i) => g ? sali(g, r + 1, b, i ? 1 : -1, scendi(g, r + 1, b, {verso: i ? 1 : -1, senza: (i ? pa : ma) || null, su: 'si'})) : p.slot ? vuota(i) : null;
  const A = ala(pa, 0), B = ala(ma, 1), f = coppia(A, B, kids, x);
  const w = chi ? filo(chi, u, f.da, x, r + 1, b, 0, xs, altri.length) : {da: f.da, x, r: r + 1, b, corsia: 0, a: xs, n: 0};
  w.altri = true; kids.fili.push(w);
  kids.x = kids.carte.find(c => c.p === p && c.r === r).x;
  return kids;
}
// Mette i due genitori sopra i figli, abbastanza lontani perché i loro rami non si tocchino.
function coppia(A, B, sotto, x) {
  let s = A && B ? CW + GX : 0;
  if (A && B) { const d = scarto({s: rel(A)}, {s: rel(B)}); s = Math.max(s, d); }
  for (const [q, v] of sotto.s) {
    const a = A && rel(A).get(q), c = B && rel(B).get(q);
    if (a) s = Math.max(s, 2 * (a[1] + GR - (v[0] - x)));
    if (c) s = Math.max(s, 2 * (v[1] - x + GR - c[0]));
  }
  if (A) sposta(A, x - s / 2 - A.x); if (B) sposta(B, x + s / 2 - B.x);
  const da = [A, B].filter(Boolean).map(b => b.x);
  unisci(sotto, ...[A, B].filter(Boolean));
  return {da};
}
const rel = b => new Map([...b.s].map(([r, v]) => [r, [v[0] - b.x, v[1] - b.x]]));

// Se il coniuge della radice ha antenati noti, i due rami salgono insieme.
function componi() {
  const p = P.get(nav.radice), b0 = ramo(p), u = unioniDi(p).find(u => u.con?.id && puoSalire(u.con) && puoSalire(p));
  if (!u) return sali(p, 0, b0, 0, scendi(p, 0, b0, {su: puoSalire(p) ? 'si' : ''}));
  const q = u.con, [l, m] = p.sesso === 'f' ? [q, p] : [p, q], b = Math.max(1, ...u.figli.map(ramo));
  const ala = (z, v) => sali(z, 0, conRamo(z, b0), v, scendi(z, 0, conRamo(z, b0), {verso: v, senza: z === p ? q : p, su: 'si'}));
  const g = gruppoFigli(p, u, -1, b), sotto = g ? g.b : blocco(), x = g ? (g.x[0] + g.x.at(-1)) / 2 : 0, f = coppia(ala(l, -1), ala(m, 1), sotto, x);
  sotto.fili.push(filo(p, u, f.da, x, 0, b, 0, g ? g.x : []));
  return sotto;
}

const Yr = r => -r * (CH + GY);
const FRECCE = {su: '<path d="m5 12 5-5 5 5"/>', giu: '<path d="m5 8 5 5 5-5"/>', via: '<path d="M5 10h10"/>'};
const ico = k => `<svg class="ic" viewBox="0 0 20 20" aria-hidden="true">${FRECCE[k]}</svg>`;
const idCarta = c => c.p ? c.p.id : c.id;
function htmlCarta(c) {
  if (c.vuota) return `<button class="nc vuota" data-vuota="${c.vuota}"><b>${c.vuota % 2 ? 'Madre' : 'Padre'}</b><small>Da trovare</small></button>`;
  if (!c.p) return `<div class="nc nome"><b>${esc(c.nome)}</b><small>${esc(c.nota || 'Nome dagli atti')}</small></div>`;
  const p = c.p, su = c.su, ap = nav.aperti.has(kSu(p.id)), note = c.nota || (!p.vivente && p.grado && p.grado !== 'Provato' ? `legame ${p.grado.toLowerCase()}` : '');
  const t = su === 'altrove' ? `Riparti da ${p.nome} per vederne i genitori` : ap ? `Chiudi i genitori di ${p.nome}` : `Mostra i genitori di ${p.nome}`;
  return `<button class="nc${p.slot ? ' diretto' : ''}${p.pista ? ' pista' : ''}${p.grado === 'Irrisolto' ? ' dubbio' : ''}" data-scheda="${esc(p.id)}" title="${esc(p.nome)}" aria-label="${esc([p.nome, parentela(p), anni(p)].filter(Boolean).join(', '))}"><span class="av">${esc(iniziali(p))}</span><b>${esc(p.nome)}</b>${anni(p) ? `<span class="an">${esc(anni(p))}</span>` : ''}${note ? `<small>${esc(note)}</small>` : ''}</button>
    ${su ? `<button class="nb su${genitoriNoti(p).some(Boolean) ? '' : ' ignoti'}" ${su === 'altrove' ? `data-centra="${esc(p.id)}"` : `data-apri="${esc(kSu(p.id))}" aria-expanded="${ap}"`} data-carta="${esc(p.id)}" aria-label="${esc(t)}" title="${esc(t)}">${ico(ap && su !== 'altrove' ? 'via' : 'su')}</button>` : ''}`;
}
// I fili: una staffa sotto la coppia, una discesa, una barra sopra i figli.
function dFilo(f) {
  const y = Yr(f.r) + CH, largo = Math.max(...f.da) - Math.min(...f.da) > (CW + GX) * 1.5, yb = y + (largo ? 22 : 12) + f.corsia * 5, bus = y + 56 - f.corsia * 5, q = 7;
  let d = '';
  if (f.da.length > 1) { const [a, b] = [Math.min(...f.da), Math.max(...f.da)]; d += `M${a} ${y}V${yb - q}Q${a} ${yb} ${a + q} ${yb}H${b - q}Q${b} ${yb} ${b} ${yb - q}V${y}`; } else d += `M${f.da[0]} ${y}V${yb}H${f.x}`;
  if (f.a.length) {
    d += `M${f.x} ${yb}V${bus}`;
    for (const a of f.a) { const s = Math.sign(a - f.x); d += Math.abs(a - f.x) < q ? `M${f.x} ${bus}H${a}V${y + GY}` : `M${f.x} ${bus}H${a - s * q}Q${a} ${bus} ${a} ${bus + q}V${y + GY}`; }
  }
  return {d, yb};
}
function disegnaNav(ancora) {
  const vecchia = ancora && nav.dis?.carte.find(c => idCarta(c) === ancora);
  const g = componi(), visti = new Map(), nuovi = [];
  if (vecchia) { const c = g.carte.find(c => idCarta(c) === ancora); if (c) { nav.ox = vecchia.X - c.x; nav.oy = vecchia.Y - Yr(c.r); } } else if (!nav.dis) { nav.ox = 0; nav.oy = 0; }
  const restano = new Set();
  for (const c of g.carte) {
    const id = idCarta(c), n = visti.get(id) || 0; visti.set(id, n + 1);
    const k = id + '#' + n; restano.add(k); c.X = c.x + nav.ox; c.Y = Yr(c.r) + nav.oy;
    let e = nav.els.get(k);
    if (!e) { e = document.createElement('div'); nav.els.set(k, e); $('#nt').append(e); nuovi.push(c); if (nav.dis) e.classList.add('entra'); }
    const h = htmlCarta(c); if (e.h !== h) { e.innerHTML = e.h = h; }
    e.className = `np b${c.b}${e.classList.contains('entra') ? ' entra' : ''}`; e.style.transform = `translate(${c.X - CW / 2}px,${c.Y}px)`;
    e.firstElementChild.classList.toggle('scelta', !!c.p && c.p.id === nav.sel);
  }
  for (const [k, e] of nav.els) if (!restano.has(k)) { e.remove(); nav.els.delete(k); }
  let linee = '', bottoni = '';
  for (const f of g.fili) {
    const {d, yb} = dFilo(f); linee += `<path class="b${f.b}" d="${d}"/>`;
    if (!f.n) continue;
    const che = f.altri ? (f.n === 1 ? 'altro figlio' : 'altri figli') : f.n === 1 ? 'figlio' : 'figli', t = `${f.aperto ? 'Nascondi' : 'Mostra'} ${f.n} ${che} di ${f.nomi}`;
    bottoni += `<button class="nb giu" style="transform:translate(calc(${f.x + nav.ox}px - 50%),${yb + nav.oy - 11}px)" data-apri="${esc(f.k)}" data-carta="${esc(f.k.slice(4).split('|').find(i => i && g.carte.some(c => idCarta(c) === i)) || '')}" aria-expanded="${f.aperto}" aria-label="${esc(t)}" title="${esc(t)}">${f.aperto ? '' : (f.altri ? '+' : '') + f.n}${ico(f.aperto ? 'via' : 'giu')}</button>`;
  }
  $('#nl').innerHTML = `<g transform="translate(${nav.ox} ${nav.oy})">${linee}</g>`; $('#nbt').innerHTML = bottoni;
  nav.dis = g; nav.lim = g.carte.reduce((l, c) => [Math.min(l[0], c.X - CW / 2), Math.min(l[1], c.Y - 14), Math.max(l[2], c.X + CW / 2), Math.max(l[3], c.Y + CH + 24)], [Infinity, Infinity, -Infinity, -Infinity]);
  disegnaMini(); return nuovi;
}

// Spazio libero della finestra, tolti comandi e scheda aperta.
function liberoNav() {
  const w = tela.clientWidth, h = tela.clientHeight, s = w <= 640;
  return [s ? 12 : 28, s ? 130 : 84, w - (s ? 12 : 28) - (!panel.hidden && w > 900 ? 456 : 0), h - (s ? (!panel.hidden ? h * .76 : 126) : 84)];
}
function inquadraNav(l, ms, max = 1, min = .06) {
  const [a, b, c, d] = liberoNav(), k = Math.max(min, Math.min(max, (c - a) / (l[2] - l[0]), (d - b) / (l[3] - l[1])));
  nav.pz.go({k, x: (a + c) / 2 - (l[0] + l[2]) / 2 * k, y: (b + d) / 2 - (l[1] + l[3]) / 2 * k}, ms);
}
const adattaNav = ms => inquadraNav(nav.lim, ms, 1, .02);
// Sposta la vista il minimo indispensabile per far vedere le carte appena aperte, senza perdere quella toccata.
function svela(carte, ancora) {
  if (!carte.length) return;
  const t = nav.pz.t, [a, b, c, d] = liberoNav(), l = carte.reduce((l, c) => [Math.min(l[0], c.X - CW / 2), Math.min(l[1], c.Y - 14), Math.max(l[2], c.X + CW / 2), Math.max(l[3], c.Y + CH + 24)], ancora ? [ancora.X - CW / 2, ancora.Y - 14, ancora.X + CW / 2, ancora.Y + CH + 24] : [Infinity, Infinity, -Infinity, -Infinity]);
  const k = Math.max(Math.min(t.k, .45), Math.min(t.k, (c - a) / (l[2] - l[0]), (d - b) / (l[3] - l[1]))), z = ancora ? {x: t.x + ancora.X * (t.k - k), y: t.y + ancora.Y * (t.k - k)} : {x: t.x, y: t.y};
  const asse = (p, i, j, lo, hi, an) => { const x0 = l[i] * k + p, x1 = l[j] * k + p; if (x1 - x0 > hi - lo) { const q = an * k + p; return p + Math.max(lo + 70 * k, Math.min(hi - 70 * k, q)) - q; } return p + (x0 < lo ? lo - x0 : x1 > hi ? hi - x1 : 0); };
  nav.pz.go({k, x: asse(z.x, 0, 2, a, c, ancora?.X ?? l[0]), y: asse(z.y, 1, 3, b, d, ancora?.Y ?? l[1])}, 450);
}
function commuta(k, carta) {
  const apri = !nav.aperti.has(k); apri ? nav.aperti.add(k) : nav.aperti.delete(k);
  const nuovi = disegnaNav(carta), a = nav.dis.carte.find(c => idCarta(c) === carta);
  if (apri) svela(nuovi, a);
  [...tela.querySelectorAll('[data-apri]')].find(b => b.dataset.apri === k)?.focus({preventScroll: true});
}
const apriAntenati = (id, fino, g = 0) => { const p = c1(P.get(id)); if (!p || g >= fino || !genitoriNoti(p).some(Boolean)) return; nav.aperti.add(kSu(id)); genitoriDi(p).forEach(i => apriAntenati(i, fino, g + 1)); };
function apriTutto() {
  apriAntenati(nav.radice, 99);
  for (const p of D.persone) if (c1(p)) for (const u of unioniDi(p)) if (figliDi(u).length) nav.aperti.add(kGiu(p, u));
}
function riparti(id, ms = 600) {
  const era = nav.dis?.carte.some(c => idCarta(c) === id);
  nav.radice = id; nav.aperti.clear(); nav.sel = id === '1' ? null : id;
  apriAntenati(id, innerWidth <= 640 ? 2 : id === '1' ? 3 : 2);
  const p = P.get(id); for (const u of unioniDi(p)) { if (figliDi(u).length) nav.aperti.add(kGiu(p, u)); if (u.con?.id && puoSalire(p)) apriAntenati(u.con.id, 1); }
  disegnaNav(era ? id : null); barra(); inquadraNav(nav.lim, ms, 1, innerWidth <= 640 ? .5 : .3);
}
// Apre la strada fino a una persona partendo da Giacomo; se non c'è, riparte da lei.
function mostraNelNav(id) {
  const p = P.get(id); if (!p) return;
  if (p.pista) albero.piste = true;
  const strada = x => {
    if (!x) return false;
    if (x.slot) { for (let n = x.slot >> 1; n; n >>= 1) nav.aperti.add(kSu(String(n))); return true; }
    const g = genitoriDi(x).map(i => P.get(i)).filter(Boolean), chi = g.find(z => z.slot) || g[0];
    if (!chi) { const c = unioniDi(x).find(u => u.con?.id && (u.con.slot || u.con.genitori?.length)); return !!c && strada(c.con); }
    const u = unioniDi(chi).find(u => u.figli.includes(x)); if (u) nav.aperti.add(kGiu(chi, u));
    return strada(chi);
  };
  const trova = () => nav.dis.carte.find(c => c.p === p);
  nav.sel = id;
  if (nav.radice !== '1') { nav.radice = '1'; nav.aperti.clear(); apriAntenati('1', 2); }
  if (strada(p)) disegnaNav();
  if (!trova()) { riparti(id); return; }
  const c = trova(); barra(); inquadraNav([c.X - 330, c.Y - 200, c.X + 330, c.Y + CH + 200], 700, .95, .5);
}

function disegnaMini() {
  const m = $('#mini'); if (!m) return; m.hidden = !nav.mini; $('#mini-on').hidden = nav.mini;
  if (!nav.mini) return;
  const l = nav.lim, w = 216, h = 128, k = Math.min(w / (l[2] - l[0]), h / (l[3] - l[1]), .12); nav.mk = {k, x: w / 2 - (l[0] + l[2]) / 2 * k, y: h / 2 - (l[1] + l[3]) / 2 * k};
  $('#mini svg').innerHTML = nav.dis.carte.map(c => `<rect class="b${c.b}${c.vuota ? ' v' : ''}" x="${(c.X - CW / 2) * k + nav.mk.x}" y="${c.Y * k + nav.mk.y}" width="${Math.max(1.5, CW * k)}" height="${Math.max(2, CH * k)}" rx="1"/>`).join('') + '<rect id="mq"/>';
  riquadro();
}
function riquadro() {
  const q = $('#mq'), t = nav.pz.t, m = nav.mk; if (!q || !m) return;
  const x0 = Math.max(1, -t.x / t.k * m.k + m.x), y0 = Math.max(1, -t.y / t.k * m.k + m.y), x1 = Math.min(215, (tela.clientWidth - t.x) / t.k * m.k + m.x), y1 = Math.min(127, (tela.clientHeight - t.y) / t.k * m.k + m.y);
  Object.entries({x: x0, y: y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0)}).forEach(([a, v]) => q.setAttribute(a, v));
}
function avviaNav() {
  tela.innerHTML = '<div id="nt"><svg id="nl" aria-hidden="true"></svg><div id="nbt"></div></div>';
  $('#v-navigabile').insertAdjacentHTML('beforeend', `<div id="mini" class="mini"><svg viewBox="0 0 216 128" aria-hidden="true"></svg><button data-mini aria-label="Chiudi la mappa dell’albero">×</button></div><button id="mini-on" class="pill mini-on" data-mini>Mappa dell’albero</button>`);
  const draw = t => { $('#nt').style.transform = `translate(${t.x}px,${t.y}px) scale(${t.k})`; tela.classList.toggle('lontano', t.k < .22); riquadro(); };
  nav.pz = panzoom(tela, draw, () => .02, 2.5);
  tela.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.apri) commuta(d.apri, d.carta);
    if (d.scheda) { nav.sel = d.scheda; segnaNav(); schedaPersona(d.scheda); const c = nav.pz.t.k < .3 && nav.dis.carte.find(c => c.p?.id === d.scheda); if (c) inquadraNav([c.X - 330, c.Y - 200, c.X + 330, c.Y + CH + 200], 700, .95, .5); }
  });
  // Con la tastiera la carta scelta entra sempre nella vista.
  tela.addEventListener('focusin', e => {
    if (!e.target.matches(':focus-visible')) return;
    const r = e.target.getBoundingClientRect(), o = tela.getBoundingClientRect(), [a, b, c, d] = liberoNav(), t = nav.pz.t;
    const dx = r.left - o.left < a ? a - r.left + o.left : r.right - o.left > c ? c - r.right + o.left : 0, dy = r.top - o.top < b ? b - r.top + o.top : r.bottom - o.top > d ? d - r.bottom + o.top : 0;
    if (dx || dy) nav.pz.go({k: t.k, x: t.x + dx, y: t.y + dy}, 250);
  });
  const ms = $('#mini svg'), vai = e => { const r = ms.getBoundingClientRect(), t = nav.pz.t, m = nav.mk, x = ((e.clientX - r.left) - m.x) / m.k, y = ((e.clientY - r.top) - m.y) / m.k; nav.pz.go({k: t.k, x: tela.clientWidth / 2 - x * t.k, y: tela.clientHeight / 2 - y * t.k}, e.type === 'pointerdown' ? 250 : 0); };
  ms.addEventListener('pointerdown', e => { ms.setPointerCapture(e.pointerId); vai(e); }); ms.addEventListener('pointermove', e => { if (ms.hasPointerCapture(e.pointerId)) vai(e); });
  riparti('1', 0);
}
function segnaNav() { tela.querySelectorAll('.nc').forEach(e => e.classList.toggle('scelta', !!nav.sel && e.dataset.scheda === nav.sel)); }
