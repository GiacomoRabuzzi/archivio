// Pannello laterale: persone, luoghi, caselle vuote e stato della ricerca. Lettore dei documenti.
const panel = $('#panel');
let backTo = null;
function apri(html, wide) {
  if (panel.hidden) backTo = document.activeElement;
  panel.className = 'panel' + (wide ? ' wide' : '');
  panel.innerHTML = `<button class="x" data-close aria-label="Chiudi">×</button>${html}`;
  panel.hidden = false; panel.scrollTop = 0; $('.x', panel).focus({preventScroll: true});
}
function chiudi() { panel.hidden = true; if ($('#sel')) segnaScelto(null); nav.sel = null; segnaNav(); backTo?.focus?.({preventScroll: true}); }

function schede(nomi, corpi, sel = 0) {
  return `<div class="tabs" role="tablist">${nomi.map((n, i) => `<button role="tab" aria-selected="${i === sel}" data-tab="${i}">${esc(n)}</button>`).join('')}</div>${corpi.map((c, i) => `<div data-pane ${i === sel ? '' : 'hidden'}>${c}</div>`).join('')}`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  const box = b.closest('aside,.vside');
  box.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b));
  box.querySelectorAll('[data-pane]').forEach((x, i) => x.hidden = i !== +b.dataset.tab);
});

const attiDi = p => D.atti.filter(a => a.persone.includes(p.id));
const eventiDi = p => D.eventi.filter(e => e.persone.includes(p.id));
function famiglia(p) {
  const f = parenti(p), figli = f.unioni.flatMap(u => u.figli), altri = f.unioni.flatMap(u => u.altri);
  const soloNome = (n, nota) => `<div class="row"><span><b>${esc(n)}</b><small>${esc(nota || 'Nome dagli atti')}</small></span></div>`;
  const con = f.unioni.filter(u => u.con).map(u => typeof u.con === 'string' ? soloNome(u.con, u.nota) : rigaPersona(u.con));
  const uso = {'Genitori': f.genitori.map(x => rigaPersona(x)), [con.length > 1 ? 'Coniugi' : 'Coniuge']: con, 'Figli': [...figli.map(x => rigaPersona(x)), ...altri.map(n => soloNome(n))], 'Fratelli e sorelle': f.fratelli.map(x => rigaPersona(x.p))};
  return Object.entries(uso).filter(x => x[1].length).map(([t, a]) => `<h3>${t}</h3>${a.join('')}`).join('') || '<p class="why">Nessun parente ancora collegato.</p>';
}
function schedaPersona(id) {
  const p = P.get(id); if (!p) return;
  const at = attiDi(p), im = at.filter(a => a.img.length), ev = eventiDi(p), pi = D.piste.filter(x => x.persone.includes(id));
  const st = p.stessa && P.get(p.stessa);
  const storia = `<p class="read">${esc(p.storia || (p.vivente ? 'Di chi è in vita l’archivio conserva solo il nome.' : 'Di questa persona non c’è ancora un racconto.'))}</p>
    ${im.length ? `<div class="th">${im.map(a => `<button data-a="${esc(a.id)}" aria-label="${esc(a.titolo)}"><img src="img/${mini(a)}" alt=""></button>`).join('')}</div>` : ''}
    ${ev.length ? `<h3>Eventi</h3>${ev.map(e => `<div class="ev"><b>${esc(e.data.slice(0, 4))}</b><div><h4>${esc(e.titolo)}</h4><p>${esc([e.data.length > 4 ? dataIt(e.data) : e.circa ? 'data approssimata' : '', L.get(e.luogo)?.nome].filter(Boolean).join(', '))}</p>${e.fonti.map(fonte).join('')}</div></div>`).join('')}` : ''}`;
  const fonti = `${p.fonti.map(f => A.get(f)).map(a => `<button class="row" data-a="${esc(a.id)}">${a.img.length ? `<img src="img/${mini(a)}" alt="">` : ''}<span><b>${esc(a.titolo)}</b><small>${esc([a.data && dataIt(a.data), LETTO[a.letto]].filter(Boolean).join(', '))}</small></span></button>`).join('') || '<p class="why">Nessuna fonte collegata.</p>'}`;
  const note = `<p>${esc(p.note || 'Nessuna nota.')}</p>${st ? `<h3>Forse la stessa persona</h3>${rigaPersona(st)}` : ''}${pi.length ? `<h3>Piste aperte</h3>${pi.map(schedaPista).join('')}` : ''}`;
  apri(`<div class="who b${ramo(p)}"><span class="av">${esc(iniziali(p))}</span><div><h2>${esc(p.nome)}</h2><p class="rel">${esc(parentela(p))}</p></div></div>
    ${p.nascita || p.morte ? `<div class="dates">${p.nascita ? `<span>Nascita: ${esc(p.nascita)}</span>` : ''}${p.morte ? `<span>Morte: ${esc(p.morte)}</span>` : ''}</div>` : ''}
    <div class="az">${haFamiglia(p) && !(vista === 'famiglia' && inFamiglia === p.id) ? `<button class="dark" data-fam="${esc(p.id)}">Vedi la famiglia</button>` : ''}${p.slot && p.slot < 512 ? `<button class="${haFamiglia(p) ? 'lite' : 'dark'}" data-tree="${p.slot}">${vista === 'navigabile' ? 'Mostra nel ventaglio' : 'Mostra nell’albero'}</button>` : ''}${vista === 'navigabile' ? (nav.radice !== p.id ? `<button class="lite" data-centra="${esc(p.id)}">Riparti da qui</button>` : '') : `<button class="lite" data-nav="${esc(p.id)}">Albero navigabile</button>`}</div>
    ${p.grado ? `<div class="box">${grado(p.grado)}<p class="why">${esc(p.perche)}</p></div>` : ''}
    ${schede(['Storia', 'Famiglia', 'Fonti', 'Note'], [storia, famiglia(p), fonti, note])}`);
}
function schedaVuota(n) {
  const f = P.get(String(n >> 1)), a = D['caselle-aperte'].find(x => x.genitori_di.includes(n >> 1)), c = P.get(String(n));
  apri(`<h2>${n % 2 ? 'Madre' : 'Padre'} di ${esc(f.nome)}</h2><p class="rel">Casella ancora vuota</p>
    ${a ? `<div class="box"><b>Prossimo atto da cercare</b><p class="why">${esc(a.cerca)}</p></div>` : '<p class="why">Nessuna ricerca avviata per questa casella.</p>'}
    ${c ? `<h3>C’è un candidato</h3>${rigaPersona(c)}` : ''}<h3>Figlio o figlia</h3>${rigaPersona(f)}`);
}
function schedaPista(x) {
  return `<div class="item"><h3>${esc(x.titolo)}</h3>${grado(x.grado)}<dl><div><dt>L’ipotesi</dt><dd>${esc(x.claim)}</dd></div><div><dt>La cautela</dt><dd>${esc(x.cautela)}</dd></div><div><dt>Che cosa la risolve</dt><dd>${esc(x.risolve)}</dd></div></dl>${x.fonti.map(fonte).join('')}</div>`;
}
function schedaRicerca() {
  const cnt = {}; D.persone.filter(p => p.slot > 1).forEach(p => cnt[p.grado] = (cnt[p.grado] || 0) + 1);
  apri(`<h2>Stato della ricerca</h2><p class="rel">Dopo il sessantacinquesimo giro, gennaio 2027</p>
    <div class="nums">${['Provato', 'Probabile', 'Possibile', 'Irrisolto'].map(g => `<div><b>${cnt[g] || 0}</b><span>${{Provato: 'provati', Probabile: 'probabili', Possibile: 'possibili', Irrisolto: 'irrisolti'}[g]}</span></div>`).join('')}</div>
    <p class="why">Ogni grado riguarda il legame con la generazione successiva, non la somma di tutta la linea.</p>
    ${schede(['Piste', 'Caselle aperte', 'Prove', 'Controlli'], [
      D.piste.map(schedaPista).join(''),
      D['caselle-aperte'].map(x => `<div class="item"><h3>${esc(x.chi)}</h3><p>${esc(x.cerca)}</p></div>`).join(''),
      D.prove.map(x => `<div class="item"><h3>${esc(x.titolo)}</h3>${grado(x.grado)}<p style="margin-top:10px">${esc(x.conclusione)}</p><ul>${x.ragioni.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p class="why">Manca ancora: ${esc(x.manca)}</p>${x.fonti.map(fonte).join('')}</div>`).join(''),
      '<p class="why">Che cosa è stato guardato senza trovare quello che serviva, per non rifarlo.</p>' + D.controlli.map(x => `<div class="item"><h3>${esc(x.dove)}</h3><p>${esc(x.cosa)}</p><p class="why">${esc(x.esito)}</p></div>`).join('')])}`, true);
}
function schedaLuogo(ids) {
  const id = ids[0], l = L.get(id), ev = D.eventi.filter(e => e.luogo === id), pp = new Set(ev.flatMap(e => e.persone)), im = D.atti.filter(a => a.luogo === id), n = im.reduce((s, a) => s + a.img.length, 0), y = ev.map(e => +e.data.slice(0, 4));
  apri(`<h2>${esc(l.nome)}</h2><p class="rel">${esc(l.zona)}${y.length ? `, ${Math.min(...y)}–${Math.max(...y)}` : ''}</p>${l.nota ? `<p class="why">${esc(l.nota)}</p>` : ''}
    <div class="nums"><div><b>${pp.size}</b><span>persone</span></div><div><b>${ev.length}</b><span>eventi</span></div><div><b>${n}</b><span>immagini</span></div></div>
    <input class="field" id="pf" type="search" placeholder="Cerca qui" aria-label="Cerca in questo luogo">
    <div id="pl"></div>${im.length ? `<h3>Documenti</h3>${im.map(a => fonte(a.id)).join('')}` : ''}`);
  const list = () => {
    const q = $('#pf').value.toLowerCase();
    $('#pl').innerHTML = [['nascita', 'Nati'], ['matrimonio', 'Sposati'], ['morte', 'Morti']].map(([t, h]) => {
      const r = ev.filter(e => e.tipo === t).flatMap(e => e.chi.map(i => [P.get(i), e])).filter(([p]) => p.nome.toLowerCase().includes(q));
      return r.length ? `<h3>${h}</h3>${r.map(([p, e]) => rigaPersona(p, dataEv(e))).join('')}` : '';
    }).join('') || '<p class="why">Nessuno con questo nome.</p>';
  };
  $('#pf').oninput = list; list();
}

// Lettore dei documenti
const LETTO = {immagine: 'letto sull’immagine originale', trascrizione: 'solo trascrizione automatica', albero: 'dal tuo albero, non riletto', indice: 'solo indice', ricordo: 'ricordo di famiglia, non un documento'};
const viewer = $('#viewer'); let vi = 0, vw = 1;
const inLettore = () => D.atti.filter(a => a.data && a.tipo !== 'albero');
function apriAtto(id) {
  const a = A.get(id);
  if (!inLettore().includes(a)) { apri(`<h2>${esc(a.titolo)}</h2><p class="rel">${esc(a.archivio)}</p><p class="read" style="margin:14px 0">${esc(a.sintesi)}</p>${a.url ? `<a class="dark" href="${esc(a.url)}">Apri la fonte</a>` : ''}`); return; }
  vi = inLettore().indexOf(a); vw = 1; mostraAtto(); if (!viewer.open) viewer.showModal();
}
function mostraAtto() {
  const all = inLettore(), a = all[vi], pad = n => String(n).padStart(2, '0');
  const sint = `<p class="read">${esc(a.sintesi)}</p>${a.fatti.length ? `<dl>${a.fatti.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
    <h3>Persone</h3>${a.persone.map(i => rigaPersona(P.get(i))).join('')}${a.collegati.length ? `<h3>Documenti collegati</h3>${a.collegati.map(fonte).join('')}` : ''}
    <p style="margin-top:22px"><a class="dark" href="${esc(a.url)}">Vedi l’originale nell’archivio</a></p>`;
  const tr = a.trascrizione ? `<h3>Trascrizione</h3><p class="read">${incerto(a.trascrizione)}</p><p class="why">Le parole evidenziate sono di lettura incerta. I puntini segnano parti omesse o fuori dal ritaglio.</p><h3>In parole di oggi</h3><p class="read">${esc(a.oggi)}</p>` : '<p class="why">Trascrizione non ancora fatta: serve rileggere l’immagine originale.</p>';
  viewer.innerHTML = `<div class="stage">${a.img.length ? `<div class="im">${a.img.map(([f, w, h]) => `<img src="img/${esc(f)}.jpg" width="${w}" height="${h}" alt="Ritaglio dell’atto: ${esc(a.titolo)}">`).join('')}</div>` : `<p class="none">${a.letto === 'ricordo' ? 'È un ricordo raccontato in famiglia: non c’è un’immagine da mostrare.' : 'Di questo atto non è ancora stato salvato il ritaglio. Il collegamento porta all’originale.'}</p>`}</div>
    <div class="vtop"><span class="vb"><button data-v="-1" aria-label="Documento precedente">‹</button>${pad(vi + 1)} / ${all.length}<button data-v="1" aria-label="Documento successivo">›</button></span><span class="vb">${a.img.length ? '<button data-vz=".7" aria-label="Riduci">−</button><button data-vz="1.4" aria-label="Ingrandisci">+</button>' : ''}<button data-vx aria-label="Chiudi il documento">×</button></span></div>
    <div class="cap"><b>${esc(a.titolo)}</b><small>${esc(dataIt(a.data))}. ${esc(a.archivio)}. ${esc(a.segnatura)}. ${esc(LETTO[a.letto][0].toUpperCase() + LETTO[a.letto].slice(1))}.</small></div>
    <div class="vside">${schede(['Sintesi', 'Trascrizione'], [sint, tr])}</div>`;
}
viewer.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v) { const n = inLettore().length; vi = (vi + +b.dataset.v + n) % n; vw = 1; mostraAtto(); $(`[data-v="${b.dataset.v}"]`, viewer).focus(); }
  if (b.dataset.vz) { vw = Math.max(.5, Math.min(5, vw * b.dataset.vz)); $('.im', viewer).style.setProperty('--w', vw * 100 + '%'); }
  if ('vx' in b.dataset) viewer.close();
});
viewer.addEventListener('keydown', e => { const d = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (d) $(`[data-v="${d}"]`, viewer).click(); });
