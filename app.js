// Avvio, viste, barra in alto, ricerca.
const VISTE = {
  albero: ['Albero', '<path d="M3 14a7 7 0 0 1 14 0zM6.5 14a3.5 3.5 0 0 1 7 0M10 7v3.5"/>'],
  navigabile: ['Albero navigabile', '<path d="M7.500 3h5v4h-5zM3 13h5v4H3zM12 13h5v4h-5zM10 7v3M5.500 13v-3h9v3"/>'],
  documenti: ['Documenti', '<path d="M5 3h7l3 3v11H5zM8 9h4M8 12h4"/>'],
  cronologia: ['Cronologia', '<path d="M5 3v14M5 6h10M5 10h7M5 14h10"/>'],
  luoghi: ['Luoghi', '<path d="M10 17s5-4.6 5-8.5a5 5 0 0 0-10 0C5 12.4 10 17 10 17z"/><circle cx="10" cy="8.5" r="1.7"/>'],
  racconto: ['Racconto', '<path d="M10 5.500C8 4 5.5 4 3 4.500v11c2.5-.5 5-.5 7 1 2-1.5 4.5-1.5 7-1v-11c-2.5-.5-5-.5-7 1zv11"/>']};
let vista = '', scarica = null, puoScaricare = !globalThis.claude;
const pronte = {};

function barra() {
  const g = (k, opts) => `<div class="pill group" role="group">${opts.map(([v, t]) => `<button data-set="${k}:${v}" aria-pressed="${stato[k] === v}">${t}</button>`).join('')}</div>`;
  const ric = '<button class="pill" data-ricerca>Stato della ricerca</button>';
  $('#tl').innerHTML = {
    albero: () => `<label class="pill">Generazioni<select id="gens">${[3, 4, 5, 6, 7, 8].map(n => `<option ${n === albero.gens ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="pill"><input id="lead" type="checkbox" ${albero.piste ? 'checked' : ''}>Piste</label>${ric}`,
    navigabile: () => `<button class="pill" data-centra="1">Riparti da te</button><label class="pill"><input id="lead" type="checkbox" ${albero.piste ? 'checked' : ''}>Piste</label><div class="pill group" role="group" aria-label="Apri o chiudi i rami"><button data-rami="antenati">Tutti gli antenati</button><button data-rami="tutto">Tutta la famiglia</button></div>`,
    famiglia: () => '<button class="pill" data-ventaglio>← Torna al ventaglio</button>',
    documenti: () => g('doc', [['galleria', 'Galleria'], ['indice', 'Indice']]),
    cronologia: () => g('crono', [['storie', 'Storie'], ['tutti', 'Tutti gli eventi']]),
    luoghi: () => `<div class="pill group" role="group" aria-label="Inquadra"><button data-inq="italia">Italia</button><button data-inq="mondo">Tutti i luoghi</button></div><div class="pill yf"><input id="yda" type="range" min="${mappa.limiti()[0]}" max="${mappa.limiti()[1]}" value="${mappa.da}" aria-label="Dall’anno"><output id="yo">${mappa.da}–${mappa.a}</output><input id="ya" type="range" min="${mappa.limiti()[0]}" max="${mappa.limiti()[1]}" value="${mappa.a}" aria-label="All’anno"></div>`,
    racconto: () => puoScaricare ? '<button class="pill" id="dl">Scarica</button>' : ''}[vista]();
  let k = $('.key'); k?.remove(); $('.credit')?.remove();
  if (vista === 'albero') $('#v-albero').insertAdjacentHTML('beforeend', `<div class="key">${[[4, 'Rabuzzi'], [5, 'Sandri'], [6, 'Griffini'], [7, 'Pizzocaro']].map(([b, n]) => `<span class="b${b}"><i></i>${n}</span>`).join('')}<span><i class="k1"></i>Da trovare</span><span><i class="k2"></i>Pista</span></div>`);
  if (vista === 'luoghi') $('#v-luoghi').insertAdjacentHTML('beforeend', '<p class="credit">I numeri contano gli eventi. Posizioni approssimate al centro abitato. Base: Natural Earth.</p>');
}
function vai() {
  const [h, id] = location.hash.slice(1).split('/'), v = h === 'famiglia' && P.has(id) ? h : VISTE[h] ? h : 'albero';
  if (v === vista && (v !== 'famiglia' || id === inFamiglia)) return;
  vista = v; panel.hidden = true;
  for (const k of [...Object.keys(VISTE), 'famiglia']) $('#v-' + k).hidden = k !== v;
  $('#nav').innerHTML = Object.entries(VISTE).map(([k, [t, i]]) => `<button data-go="${k}" ${k === (v === 'famiglia' ? 'albero' : v) ? 'aria-current="page"' : ''} aria-label="${t}"><svg class="ic" viewBox="0 0 20 20">${i}</svg><span>${t}</span></button>`).join('');
  $('#zoom').hidden = !['albero', 'navigabile', 'luoghi'].includes(v);
  if (v === 'famiglia') disegnaFamiglia(id);
  else if (!pronte[v]) { pronte[v] = 1; ({albero: avviaAlbero, navigabile: avviaNav, documenti: disegnaDocumenti, cronologia: disegnaCronologia, luoghi: () => { avviaMappa(); inquadraItalia(0); }, racconto: disegnaRacconto})[v](); }
  barra(); scrollTo(0, 0);
  const c = v === 'famiglia' && $('.centro').getBoundingClientRect();
  if (c && c.bottom > innerHeight - 90) scrollTo(0, c.top + c.height / 2 - innerHeight / 2);
}
const naviga = v => { if (location.hash !== '#' + v) location.hash = v; vai(); };

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  const chiudiDialoghi = () => { viewer.open && viewer.close(); $('#search').open && $('#search').close(); };
  if (d.go) naviga(d.go);
  if (d.p) { chiudiDialoghi(); schedaPersona(d.p); }
  if (d.fam) { chiudiDialoghi(); naviga('famiglia/' + d.fam); $('.centro .dark').focus({preventScroll: true}); }
  if (d.vuota) schedaVuota(+d.vuota);
  if (d.a) { $('#search').open && $('#search').close(); apriAtto(d.a); }
  if (d.l) { chiudiDialoghi(); naviga('luoghi'); inquadra([d.l], 700); schedaLuogo([d.l]); }
  if (d.nav) { chiudiDialoghi(); naviga('navigabile'); schedaPersona(d.nav); mostraNelNav(d.nav); }
  if (d.centra) { if (!panel.hidden && d.centra === '1') chiudi(); riparti(d.centra); }
  if (d.rami) { d.rami === 'tutto' ? apriTutto() : apriAntenati(nav.radice, 99); disegnaNav(nav.radice); adattaNav(600); }
  if ('mini' in d) { nav.mini = !nav.mini; disegnaMini(); }
  if (d.inq) d.inq === 'italia' ? inquadraItalia(700) : inquadraTutto(700);
  if (d.tree) { naviga('albero'); schedaPersona(d.tree); mostraNelAlbero(+d.tree); }
  if ('ventaglio' in d) naviga('albero');
  if ('close' in d) chiudi();
  if ('ricerca' in d) schedaRicerca();
  if (d.set) { const [k, v] = d.set.split(':'); stato[k] = v; k === 'doc' ? disegnaDocumenti() : disegnaCronologia(); barra(); scrollTo(0, 0); }
  if (d.z) { const z = {albero, navigabile: nav, luoghi: mappa}[vista].pz; d.z === 'fit' ? ({albero: adattaAlbero, navigabile: adattaNav, luoghi: inquadraTutto})[vista](500) : z.zoom(d.z === 'in' ? 1.6 : .625); }
  if (b.id === 'dl') scaricaRacconto(b);
  if (b.id === 'fs') { try { const r = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); r?.catch(() => {}); } catch {} }
  if (b.id === 'open-search') cerca();
});
document.addEventListener('change', e => {
  if (e.target.id === 'gens') { albero.gens = +e.target.value; disegnaAlbero(); adattaAlbero(600); }
  if (e.target.id === 'lead') { albero.piste = e.target.checked; albero.pz && disegnaAlbero(); nav.pz && disegnaNav(nav.radice); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'yda' || e.target.id === 'ya') {
    const a = +$('#yda').value, b = +$('#ya').value; mappa.da = Math.min(a, b); mappa.a = Math.max(a, b);
    $('#yo').textContent = `${mappa.da}–${mappa.a}`; segna();
  }
});

// Ricerca
const piatto = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function cerca() { $('#search').showModal(); $('#q').select(); risultati(); }
function risultati() {
  const w = piatto($('#q').value).split(/\s+/).filter(Boolean), ok = (...t) => { const s = piatto(t.join(' ')); return w.every(x => s.includes(x)); };
  const pp = D.persone.filter(p => ok(p.nome, p.nascita, p.morte)).slice(0, w.length ? 12 : 6), aa = w.length ? inLettore().filter(a => ok(a.titolo, a.data, a.segnatura, a.trascrizione, dataIt(a.data))).slice(0, 8) : [], ll = w.length ? D.luoghi.filter(l => ok(l.nome, l.zona)).slice(0, 5) : [];
  $('#hits').innerHTML = (pp.length ? '<h3>Persone</h3>' + pp.map(p => rigaPersona(p)).join('') : '') + (ll.length ? '<h3>Luoghi</h3>' + ll.map(l => `<button class="row" data-l="${esc(l.id)}"><span><b>${esc(l.nome)}</b><small>${esc(l.zona)}</small></span></button>`).join('') : '') +
    (aa.length ? '<h3>Documenti</h3>' + aa.map(a => `<button class="row" data-a="${esc(a.id)}">${a.img.length ? `<img src="img/${mini(a)}" alt="">` : ''}<span><b>${esc(a.titolo)}</b><small>${esc(dataIt(a.data))}</small></span></button>`).join('') : '') || '<h3>Nessun risultato</h3>';
}
$('#q').addEventListener('input', risultati);
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#hits button')?.click(); } if (e.key === 'ArrowDown') { e.preventDefault(); $('#hits button')?.focus(); } });
$('#hits').addEventListener('keydown', e => { const d = {ArrowDown: 1, ArrowUp: -1}[e.key]; if (!d) return; e.preventDefault(); const b = [...$('#hits').querySelectorAll('button')]; (b[b.indexOf(document.activeElement) + d] || $('#q')).focus(); });
$('#search').addEventListener('click', e => { if (e.target.id === 'search') e.target.close(); });
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && D.persone) { e.preventDefault(); cerca(); } if (e.key === 'Escape' && !viewer.open && !$('#search').open && !panel.hidden) chiudi(); });
addEventListener('hashchange', vai);
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (vista === 'albero') adattaAlbero(0); if (vista === 'luoghi') segna(); if (vista === 'navigabile') riquadro(); }, 150); });

loadData().then(() => { $('#load').remove(); vai(); }).catch(() => $('#load').textContent = 'Non riesco a leggere i dati. Se apri i file dal computer, avvia un piccolo server come spiegato nel LEGGIMI.');
globalThis.claude?.use?.('downloads').then(d => { if (d) { scarica = d; puoScaricare = true; if (vista === 'racconto') barra(); } }).catch(() => {});
