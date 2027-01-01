// Viste da leggere: documenti, cronologia, racconto.
const stato = {doc: 'galleria', crono: 'storie'};
const conImg = () => D.atti.filter(a => a.img.length);

function disegnaDocumenti() {
  const im = conImg(), tot = im.reduce((s, a) => s + a.img.length, 0), tutti = inLettore();
  $('#v-documenti').innerHTML = `<div class="head"><div><h2>Documenti</h2><p>${im.length} atti letti sull’originale, con ${tot} ritagli. L’indice comprende anche gli atti già citati nel tuo albero e non ancora riletti. In alcuni ritagli si vede la freccia del mouse: è rimasta nella cattura dello schermo, non è sull’atto.</p></div></div>` +
    (stato.doc === 'galleria' ? `<div class="gal">${im.map(a => `<button data-a="${esc(a.id)}"><img loading="lazy" src="img/${mini(a)}" width="${a.img[0][1]}" height="${a.img[0][2]}" alt=""><b>${esc(a.titolo)}</b><small class="b${ramoAtto(a)}"><span class="dot"></span>${esc(dataIt(a.data))}, ${esc(L.get(a.luogo)?.nome)}</small></button>`).join('')}</div>`
      : `<div class="idx">${[...tutti].sort((a, b) => a.data < b.data ? -1 : 1).map(a => `<button data-a="${esc(a.id)}"><i>${esc(dataIt(a.data))}</i><span><b>${esc(a.titolo)}</b><small class="b${ramoAtto(a)}"><span class="dot"></span>${esc(a.segnatura)}</small></span><i>${esc(LETTO[a.letto])}</i></button>`).join('')}</div>`);
}
function disegnaCronologia() {
  const ev = D.eventi.filter(e => stato.crono === 'tutti' || e.storia), anniEv = [...new Set(ev.map(e => e.data.slice(0, 4)))];
  const card = e => { const f = e.fonti.map(i => A.get(i)).find(a => a.img.length), when = `<time>${esc([e.circa || e.data.length > 4 ? dataEv(e) : '', L.get(e.luogo)?.nome].filter(Boolean).join(', '))}</time>`;
    return e.storia ? `<article class="st"><div>${when}<h4>${esc(e.titolo)}</h4><p>${esc(e.testo)}</p><div class="chips">${e.persone.map(chip).join('')}</div></div>${f ? `<button class="im" data-a="${esc(f.id)}" aria-label="${esc('Apri: ' + f.titolo)}"><img loading="lazy" src="img/${mini(f)}" alt=""></button>` : ''}</article>`
      : `<article class="min">${when}<h4>${esc(e.titolo)}</h4><p>${esc(e.testo)}</p><div class="chips">${e.chi.map(chip).join('')}</div></article>`; };
  $('#v-cronologia').innerHTML = `<div class="head"><div><h2>Cronologia</h2><p>${stato.crono === 'tutti' ? `Tutti i ${ev.length} eventi noti, dal ${anniEv[0]} al ${anniEv.at(-1)}.` : 'La storia della famiglia in ordine di tempo, dal battesimo del 1784 ai due fratelli del 1920.'}</p></div></div>` +
    anniEv.map(y => `<div class="yr"><h3>${esc(y)}</h3><div>${ev.filter(e => e.data.startsWith(y)).map(card).join('')}</div></div>`).join('');
}

function componiRacconto() {
  const note = [], nota = id => { let i = note.indexOf(id); if (i < 0) i = note.push(id) - 1; return i + 1; };
  const par = t => {
    const f = t.match(/^\{i:([^|]+)\|([^|]+)\|([^}]+)\}$/);
    if (f) return {fig: f[1], cap: f[2], a: f[3]};
    return {h: esc(t).replace(/\{p:([^|}]+)\|([^}]+)\}/g, (_, i, n) => `<button class="n b${ramo(P.get(i))}" data-p="${i}">${n}</button>`).replace(/\{n:([^}]+)\}/g, (_, i) => `<sup><button data-a="${i}" aria-label="Nota ${nota(i)}">${nota(i)}</button></sup>`)};
  };
  return {sez: D.racconto.map(s => ({...s, p: s.par.map(par)})), note};
}
const citazione = a => `${a.titolo}${a.data ? ', ' + dataIt(a.data) : ''}. ${a.archivio}, ${a.segnatura}.`;
function disegnaRacconto() {
  const {sez, note} = componiRacconto();
  $('#v-racconto').innerHTML = `<div class="book"><nav class="rail" aria-label="Capitoli">${[...sez, {id: 'note', titolo: 'Note'}].map(s => `<a href="#racconto" data-cap="${esc(s.id)}">${esc(s.titolo)}</a>`).join('')}</nav>
    <article><h2>Una famiglia in quattro strade</h2><p class="why">Stesura del trentaquattresimo giro di ricerca, dicembre 2026</p>
    ${sez.map(s => `<section data-sez="${esc(s.id)}"><h3>${esc(s.titolo)}</h3>${s.p.map(x => x.fig ? `<figure><button data-a="${esc(x.a)}" aria-label="Apri il documento"><img loading="lazy" src="img/${esc(x.fig)}.jpg" alt=""></button><figcaption>${esc(x.cap)}</figcaption></figure>` : `<p>${x.h}</p>`).join('')}</section>`).join('')}
    <section data-sez="note"><h3>Note</h3><ol class="notes">${note.map(i => `<li><button data-a="${esc(i)}">${esc(citazione(A.get(i)))}</button></li>`).join('')}</ol></section></article></div>`;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) document.querySelectorAll('.rail a').forEach(a => a.classList.toggle('on', a.dataset.cap === e.target.dataset.sez)); }), {rootMargin: '-20% 0px -70% 0px'});
  document.querySelectorAll('[data-sez]').forEach(s => io.observe(s));
}
document.addEventListener('click', e => { const a = e.target.closest('[data-cap]'); if (a) { e.preventDefault(); $(`[data-sez="${a.dataset.cap}"]`).scrollIntoView({behavior: calm ? 'auto' : 'smooth'}); } });

// Scarica: un solo file HTML con testo, immagini e note, leggibile senza rete.
async function scaricaRacconto(btn) {
  const testo = btn.textContent; btn.textContent = 'Preparo il file…';
  try {
    const {sez, note} = componiRacconto();
    const b64 = async f => { const b = await (await fetch(`img/${f}.jpg`)).blob(); return new Promise(r => { const k = new FileReader(); k.onload = () => r(k.result); k.readAsDataURL(b); }); };
    let h = '';
    for (const s of sez) { h += `<h2>${esc(s.titolo)}</h2>`; for (const x of s.p) h += x.fig ? `<figure><img src="${await b64(x.fig)}" alt=""><figcaption>${esc(x.cap)}</figcaption></figure>` : `<p>${x.h.replace(/<\/?button[^>]*>/g, '')}</p>`; }
    const doc = `<!DOCTYPE html><html lang="it"><meta charset="utf-8"><title>Una famiglia in quattro strade</title><style>body{max-width:38em;margin:3em auto;padding:0 1em;font:18px/1.6 Georgia,serif;color:#2c2721;background:#fffdf8}h1,h2{font-weight:500;line-height:1.2}img{width:100%}figure{margin:2em 0}figcaption,li{font-size:.85em}</style><h1>Una famiglia in quattro strade</h1>${h}<h2>Note</h2><ol>${note.map(i => `<li>${esc(citazione(A.get(i)))}</li>`).join('')}</ol></html>`;
    const filename = 'racconto-di-famiglia.html';
    if (scarica) await scarica.save({filename, data: doc});
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([doc], {type: 'text/html'})); a.download = filename; a.click(); }
    btn.textContent = 'Fatto';
  } catch { btn.textContent = 'Non riuscito'; }
  setTimeout(() => btn.textContent = testo, 2500);
}
