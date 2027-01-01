// Mappa: proiezione di Mercatore, segnaposto raggruppati per vicinanza sullo schermo.
const map = $('#map');
const mappa = {pz: null, da: 0, a: 0, S: 220, forme: [], scritte: []};
{ const y = () => D.eventi.filter(e => e.luogo).map(e => +e.data.slice(0, 4)); mappa.limiti = () => [Math.floor(Math.min(...y()) / 10) * 10, Math.max(...y())]; }
const ITALIA = [[6.4, 47.2], [18.7, 36.5]]; // angoli dell'inquadratura iniziale: l'Italia intera
const proj = (lon, lat) => [mappa.S * (lon - 9), -mappa.S * (180 / Math.PI) * (Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) - Math.log(Math.tan(Math.PI / 4 + 44.5 * Math.PI / 360)))];
const minZoom = () => Math.min(.03, map.clientWidth / (360 * mappa.S));
function avviaMappa() {
  [mappa.da, mappa.a] = mappa.limiti();
  map.innerHTML = '<g id="mg"></g><g id="ms"></g><g id="mm"></g>';
  mappa.pz = panzoom(map, segna, minZoom, 60);
  map.addEventListener('click', e => { const m = e.target.closest('.mk'); if (m) scegli(m.dataset.ids.split(',')); });
  map.addEventListener('keydown', e => { const m = e.target.closest('.mk'); if (m && e.key === 'Enter') scegli(m.dataset.ids.split(',')); });
  // La base geografica è il file più pesante: si carica solo quando si apre la mappa.
  fetch('dati/mappa.json').then(r => r.json()).then(disegnaBase).catch(() => { const c = $('.credit'); if (c) c.textContent = 'La base della mappa non si è caricata. Ricarica la pagina per riprovare.'; });
}
function disegnaBase(base) {
  const g = new Map(), ordine = ['terra', 'regione', 'lago', 'fiume'];
  for (const o of base) {
    if (o.tipo === 'paese' || o.tipo === 'citta') { mappa.scritte.push({...o, q: proj(...o.p[0])}); continue; }
    const k = o.tipo + '|' + o.nome, q = o.p.map(c => proj(...c)), f = g.get(k) || g.set(k, {tipo: o.tipo, d: '', b: [Infinity, Infinity, -Infinity, -Infinity]}).get(k);
    f.d += 'M' + q.map(c => c.map(v => v.toFixed(1)).join(' ')).join('L') + (o.tipo === 'terra' || o.tipo === 'lago' ? 'Z' : '');
    for (const [x, y] of q) { f.b[0] = Math.min(f.b[0], x); f.b[1] = Math.min(f.b[1], y); f.b[2] = Math.max(f.b[2], x); f.b[3] = Math.max(f.b[3], y); }
  }
  mappa.forme = [...g.values()].sort((a, b) => ordine.indexOf(a.tipo) - ordine.indexOf(b.tipo));
  $('#mg').innerHTML = mappa.forme.map(f => `<path class="${f.tipo}" d="${f.d}"/>`).join('');
  mappa.forme.forEach((f, i) => f.el = $('#mg').children[i]);
  segna();
}
// Nomi di paesi e città, solo dove non coprono un segnaposto.
function scritte(t, occupati) {
  const w = map.clientWidth, h = map.clientHeight, vista = t.k < .13 ? 'paese' : 'citta', soglia = vista === 'paese' ? (t.k < .02 ? 2 : t.k < .05 ? 3 : 5) : t.k < .3 ? 3 : t.k < .6 ? 7 : 10;
  let out = '';
  for (const s of mappa.scritte) {
    if (s.tipo !== vista || s.grado > soglia || (vista === 'citta' && D.luoghi.some(l => l.nome === s.nome && conta(l.id)))) continue;
    const x = t.x + s.q[0] * t.k, y = t.y + s.q[1] * t.k, m = s.nome.length * 3.6 + 4;
    if (x < 0 || y < 0 || x > w || y > h || occupati.some(o => x - m < o[2] && x + m > o[0] && y - 18 < o[3] && y + 8 > o[1])) continue;
    occupati.push([x - m, y - 18, x + m, y + 8]);
    out += `${vista === 'citta' ? `<circle class="punto" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2"/>` : ''}<text class="city" x="${x.toFixed(1)}" y="${(y - (vista === 'citta' ? 6 : 0)).toFixed(1)}">${esc(s.nome)}</text>`;
  }
  $('#ms').innerHTML = out;
}
const conta = id => D.eventi.filter(e => e.luogo === id && +e.data.slice(0, 4) >= mappa.da && +e.data.slice(0, 4) <= mappa.a).length;
function segna(t = mappa.pz.t) {
  $('#mg').setAttribute('transform', `translate(${t.x} ${t.y}) scale(${t.k})`);
  const [vx, vy, vw, vh] = [-t.x / t.k, -t.y / t.k, map.clientWidth / t.k, map.clientHeight / t.k];
  for (const f of mappa.forme) { const via = f.b[0] > vx + vw || f.b[2] < vx || f.b[1] > vy + vh || f.b[3] < vy || (t.k < .13 && f.tipo === 'regione'); if (via !== f.via) f.el.style.display = (f.via = via) ? 'none' : ''; }
  const gr = [];
  D.luoghi.map(l => ({l, n: conta(l.id), p: proj(l.lon, l.lat)})).filter(o => o.n).sort((a, b) => b.n - a.n).forEach(o => {
    const x = t.x + o.p[0] * t.k, y = t.y + o.p[1] * t.k, c = gr.find(c => Math.hypot(c.x - x, c.y - y) < 46);
    c ? (c.ids.push(o.l.id), c.n += o.n) : gr.push({x, y, n: o.n, ids: [o.l.id], nome: o.l.nome});
  });
  const nomi = gr.map(c => ({c, x: c.x + 24, y: c.y, w: (c.nome.length + (c.ids.length > 1 ? 4 : 0)) * 7.6})), messi = [];
  nomi.forEach(o => { o.ok = !messi.some(q => Math.abs(q.y - o.y) < 18 && o.x < q.x + q.w && q.x < o.x + o.w) && !gr.some(c => c !== o.c && Math.abs(c.y - o.y) < 24 && c.x > o.x - 20 && c.x - 18 < o.x + o.w); if (o.ok) messi.push(o); });
  $('#mm').innerHTML = nomi.map(({c, ok}) => { const r = 15 + Math.min(9, Math.sqrt(c.n) * 1.6), pi = c.ids.length > 1;
    return `<g class="mk ${pi ? 'cl' : ''}" data-ids="${esc(c.ids.join(','))}" transform="translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})" tabindex="0" role="button" aria-label="${esc(c.nome)}${pi ? ` e altri ${c.ids.length - 1} luoghi` : ''}, ${c.n} eventi"><circle r="22" style="fill:transparent;stroke:none"/><circle r="${r}"/><text y="5">${c.n}</text>${ok ? `<text class="nm" x="${r + 6}" y="5">${esc(c.nome)}${pi ? ` +${c.ids.length - 1}` : ''}</text>` : ''}</g>`; }).join('');
  scritte(t, [...gr.map(c => [c.x - 26, c.y - 26, c.x + 26, c.y + 26]), ...messi.map(o => [o.x - 2, o.y - 12, o.x + o.w, o.y + 12])]);
}
const conEventi = () => D.luoghi.filter(l => conta(l.id)).map(l => l.id);
const inquadraItalia = ms => inquadraPunti(ITALIA.map(p => proj(...p)), ms, true);
const inquadraTutto = ms => { const v = conEventi(); v.length ? inquadra(v, ms) : inquadraItalia(ms); };
// Fuori dall'Italia la base è meno dettagliata: un luogo isolato resta abbastanza lontano da far capire dov'è.
const inquadra = (ids, ms) => { const l = ids.map(i => L.get(i)), fuori = l.length === 1 && (l[0].lon < 5 || l[0].lon > 19.2 || l[0].lat < 35 || l[0].lat > 48); inquadraPunti(l.map(x => proj(x.lon, x.lat)), ms, false, fuori ? .32 : 60); };
function inquadraPunti(q, ms, pieno, max = 60) {
  const xs = q.map(p => p[0]), ys = q.map(p => p[1]), w = map.clientWidth, h = map.clientHeight, s = w < 640;
  const a = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], k = Math.min(max, (w - (pieno ? 24 : s ? 110 : 260)) / Math.max(1, a[1] - a[0]), (h - (pieno ? (s ? 250 : 40) : s ? 330 : 240)) / Math.max(1, a[3] - a[2]));
  mappa.pz.go({k, x: w / 2 - (a[0] + a[1]) / 2 * k - (s && !pieno ? 20 : 0), y: h / 2 - (a[2] + a[3]) / 2 * k}, ms);
}
function scegli(ids) { ids.length > 1 ? inquadra(ids) : schedaLuogo(ids); }
