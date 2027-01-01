// Ventaglio a semicerchio: tu al centro, ogni generazione un anello.
const fan = $('#fan');
const R = [0, 62, 150, 246, 356, 506, 656, 806, 956, 1080]; // raggio interno dell'anello g = R[g]
const albero = {gens: innerWidth < 640 ? 5 : 7, piste: true, pz: null, sel: null};
const pol = (r, a) => [r * Math.cos(a), -r * Math.sin(a)];
const ang = (g, i) => Math.PI * (1 - i / 2 ** g);
function settore(g, i) {
  const [a, b] = [ang(g, i), ang(g, i + 1)], r = R[g], q = R[g + 1], p = [pol(r, a), pol(q, a), pol(q, b), pol(r, b)].map(x => x.map(v => v.toFixed(2)).join(' '));
  return `M${p[0]}L${p[1]}A${q} ${q} 0 0 1 ${p[2]}L${p[3]}A${r} ${r} 0 0 0 ${p[0]}Z`;
}
function disegnaAlbero() {
  let out = `<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="var(--soft)" stroke-width="1" opacity=".38"/></pattern>`, body = '', vuoti = '';
  for (let g = 1; g <= albero.gens; g++) for (let i = 0; i < 2 ** g; i++) {
    const n = 2 ** g + i, p = P.get(String(n)), d = settore(g, i), vis = p && (!p.pista || albero.piste), f = P.get(String(n >> 1)), fvis = f && (!f.pista || albero.piste);
    if (!vis && !fvis) { vuoti += `<path class="void" d="${d}"/>`; continue; }
    const mid = (ang(g, i) + ang(g, i + 1)) / 2, W = R[g + 1] - R[g];
    let righe;
    if (vis) {
      const w = p.nome.split(' '), cog = w.pop(), y = anni(p);
      righe = g <= 3 ? [w.join(' '), cog, y] : [p.nome, y];
    } else righe = [g > 6 ? '?' : n % 2 ? 'madre?' : 'padre?'];
    let txt = '';
    if (g <= 3) {
      const fs = [0, 17, 17, 16][g], half = Math.PI * (R[g] + W / 2) / 2 ** g * .9, lh = fs * 1.2, n0 = righe.filter(Boolean);
      n0.forEach((t, k) => {
        const s = k === 2 ? 11.5 : Math.min(fs, half / (t.length * .49)), r = R[g] + W / 2 + ((n0.length - 1) / 2 - k) * lh - s * .3, id = `t${n}-${k}`, [x1, y1] = pol(r, ang(g, i)), [x2, y2] = pol(r, ang(g, i + 1));
        out += `<path id="${id}" d="M${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}"/>`;
        txt += `<text ${k === 2 || !vis ? 'class="d"' : ''} font-size="${s.toFixed(1)}"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(t)}</textPath></text>`;
      });
    } else {
      const left = mid > Math.PI / 2, deg = -mid * 180 / Math.PI + (left ? 180 : 0), rr = R[g] + W / 2, [x, y] = pol(rr, mid), solo = g >= 7;
      const fs = Math.min([0, 0, 0, 0, 17, 15, 12.5, 10.5, 8][g], (W - 14) / (righe[0].length * .47));
      txt = `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg.toFixed(2)})" text-anchor="middle"><text ${vis ? '' : 'class="d"'} font-size="${fs.toFixed(1)}" y="${righe[1] && !solo ? -1 : fs * .34}">${esc(righe[0])}</text>${righe[1] && !solo ? `<text class="d" font-size="${(fs * .74).toFixed(1)}" y="${(fs * .92).toFixed(1)}">${esc(righe[1])}</text>` : ''}</g>`;
    }
    const cls = !vis ? 'empty' : p.pista ? 'lead' : p.grado === 'Irrisolto' ? 'dim' : '';
    const mix = vis && !p.pista && p.grado !== 'Irrisolto' ? `style="fill:color-mix(in srgb,var(--c) ${100 - g * 6}%,var(--bg))"` : '';
    body += `<g class="sec b${ramoSlot(n)} ${cls}" data-slot="${n}" tabindex="0" role="button" aria-label="${esc(vis ? `${p.nome}, ${parentela(p)}` : `Casella vuota: ${n % 2 ? 'madre' : 'padre'} di ${f.nome}`)}"><path class="s" ${mix} d="${d}"/>${cls === 'lead' ? `<path class="h" d="${d}"/>` : ''}${txt}</g>`;
  }
  const io = P.get('1'), r = R[1] - 3;
  fan.innerHTML = `${out}</defs><g id="fg">${vuoti}${body}<g class="sec" data-slot="1" tabindex="0" role="button" aria-label="${esc(io.nome)}"><path class="s" style="fill:var(--me)" d="M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z"/><text text-anchor="middle" font-size="16" y="-16" style="fill:var(--bg)">${esc(io.nome.split(' ')[0])}</text></g><path id="sel"/></g>`;
  albero.pz ? albero.pz.draw() : 0;
  segnaScelto(albero.sel);
}
function segnaScelto(n) {
  albero.sel = n; const g = n ? gen(n) : 0;
  $('#sel').setAttribute('d', g && g <= albero.gens ? settore(g, n - 2 ** g) : '');
}
function adattaAlbero(ms) {
  const w = fan.clientWidth, h = fan.clientHeight, r = R[albero.gens + 1], m = w < 640 ? 10 : 40, top = w < 640 ? 170 : 40, bot = w < 640 ? 140 : 84;
  const k = Math.min((w - m * 2) / (2 * r), (h - top - bot) / r), y = w < 640 ? top + (h - top - bot + r * k) / 2 : h - bot;
  albero.pz.go({k, x: w / 2, y}, ms);
}
function mostraNelAlbero(n) {
  const g = gen(n), p = P.get(String(n));
  if (p?.pista) albero.piste = true;
  if (g > albero.gens) albero.gens = Math.min(8, g);
  albero.sel = n; disegnaAlbero(); barra();
  const a = g ? (ang(g, n - 2 ** g) + ang(g, n - 2 ** g + 1)) / 2 : Math.PI / 2, r = g ? (R[g] + R[g + 1]) / 2 : 20, [x, y] = pol(r, a), k = [1.3, 1.2, 1.2, 1.2, 1.3, 1.5, 1.8, 2.2, 2.5][g];
  const pw = !panel.hidden && innerWidth > 900 ? 456 : 0, ph = !panel.hidden && innerWidth <= 640 ? innerHeight * .7 : 0;
  albero.pz.go({k, x: (fan.clientWidth - pw) / 2 - x * k, y: Math.max(120, (fan.clientHeight - ph) / 2) - y * k}, 900);
}
function avviaAlbero() {
  const draw = t => $('#fg').setAttribute('transform', `translate(${t.x} ${t.y}) scale(${t.k})`);
  albero.pz = panzoom(fan, draw, () => .1, 8);
  albero.pz.draw = () => draw(albero.pz.t);
  disegnaAlbero(); adattaAlbero(0);
  const click = e => {
    const s = e.target.closest('.sec'); if (!s) return;
    const n = +s.dataset.slot, p = P.get(String(n));
    p && (!p.pista || albero.piste) ? schedaPersona(String(n)) : schedaVuota(n);
    segnaScelto(n);
  };
  fan.addEventListener('click', click);
  fan.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); click(e); } });
}
