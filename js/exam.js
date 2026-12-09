// Mode Examen de Synapse : tout ce qui prépare à l'épreuve (énormément de QCM détaillés et quelques questions ouvertes).
//   Séries QCM : 15 à 100 questions, trois niveaux (Découverte ≤ 25, Solide ≤ 60, Examen ≤ 100 avec au moins 40 % de questions difficiles),
//                filtre par chapitre et par notion, questions jamais vues d'abord, options mélangées, correction détaillée et source.
//   Mort subite (une erreur termine), Contre la montre (20 questions de 15 s), Questions ouvertes (grille de correction), Badges.
// Tout l'état est rangé dans les topics du Store sous des clés 'xm:…' (donc sauvegardé, exporté et synchronisé comme le reste).
// app.js appelle EXAM.render(onglet, argument, ctx) ; ctx apporte les outils de l'interface (échappement, icônes, modale…).
(function () {
  const C = COURSE;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let X; // ctx de l'app, renouvelé à chaque rendu

  // ---------------------------------------------------------------- état persistant
  const J = (k, def) => { const t = X.T('xm:' + k); try { return t && t.note ? JSON.parse(t.note) : def; } catch (e) { return def; } };
  const putJ = (k, v) => X.setT('xm:' + k, { score: 1, note: JSON.stringify(v) });
  const STATS0 = { answered: 0, correct: 0, streak: 0, bestStreak: 0, errors: 0, expertRun: 0, bestExpertRun: 0, sdBest: 0, tmBest: 0, openDone: 0, perfect: 0, quizzes: 0 };
  const stats = () => Object.assign({}, STATS0, J('stats', {}));
  const today = () => Store.today();

  // ---------------------------------------------------------------- sons (Web Audio, aucun fichier)
  let actx = null;
  const muted = () => { try { return localStorage.getItem('synapse-mute') === '1'; } catch (e) { return false; } };
  function tone(seq) {
    if (muted() || !(navigator.userActivation ? navigator.userActivation.hasBeenActive : true)) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      let t = actx.currentTime + 0.02;
      for (const [f, d, type = 'sine', vol = 0.12] of seq) {
        const o = actx.createOscillator(), gn = actx.createGain();
        o.type = type; o.frequency.setValueAtTime(f, t);
        if (Array.isArray(f)) { o.frequency.setValueAtTime(f[0], t); o.frequency.exponentialRampToValueAtTime(f[1], t + d); }
        gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(gn); gn.connect(actx.destination); o.start(t); o.stop(t + d + 0.02); t += d * 0.9;
      }
    } catch (e) { /* son indisponible : on continue sans */ }
  }
  const SND = {
    good: () => tone([[880, 0.09], [1320, 0.13]]),
    bad: () => tone([[[330, 150], 0.32, 'triangle', 0.14]]),
    badge: () => tone([[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.2]]),
    fanfare: () => tone([[523, 0.12, 'square', 0.07], [523, 0.08, 'square', 0.07], [523, 0.08, 'square', 0.07], [698, 0.32, 'square', 0.08], [880, 0.16, 'square', 0.07], [784, 0.12, 'square', 0.07], [1047, 0.45, 'square', 0.08]]),
  };

  // ---------------------------------------------------------------- confettis (version légère si animations réduites)
  function confetti(n = 120, ms = 1600) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.createElement('canvas'); cv.className = 'xm-confetti'; cv.setAttribute('aria-hidden', 'true');
    const W = cv.width = innerWidth, H = cv.height = innerHeight; document.body.appendChild(cv);
    const g = cv.getContext('2d'), cols = ['#2b59c3', '#d9480f', '#f2b705', '#1f9d6a', '#8a5cf6', '#e64980'];
    const ps = Array.from({ length: n }, () => ({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 13 - 4, r: Math.random() * 6 + 3, c: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6 }));
    const t0 = performance.now();
    (function frame(now) {
      const k = (now - t0) / ms; g.clearRect(0, 0, W, H);
      for (const p of ps) { p.x += p.vx; p.y += p.vy; p.vy += 0.42; p.vx *= 0.99; p.a += 0.2; g.save(); g.globalAlpha = Math.max(0, 1 - k); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); g.restore(); }
      if (k < 1) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }

  // ---------------------------------------------------------------- badges : familles en 5 grades
  const GRADES = ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant'];
  const totalMin = () => Object.keys(Store.state.days || {}).reduce((s, d) => s + Store.totalMin(d), 0);
  const readCount = () => Object.keys(C.sections).filter(id => X.isRead(id)).length;
  const FAMILIES = [
    { k: 'temps', name: 'Assiduité', unit: 'min de travail', th: [30, 120, 300, 600, 1200], v: () => Math.floor(totalMin()) },
    { k: 'questions', name: 'Infatigable', unit: 'questions répondues', th: [50, 200, 500, 1000, 2500], v: s => s.answered },
    { k: 'justes', name: 'Précision', unit: 'bonnes réponses', th: [25, 100, 300, 700, 1500], v: s => s.correct },
    { k: 'serie', name: 'En série', unit: 'bonnes réponses d’affilée', th: [5, 10, 20, 35, 50], v: s => s.bestStreak },
    { k: 'relache', name: 'Sans relâche', unit: 'erreurs sans abandonner', th: [10, 50, 150, 300, 600], v: s => s.errors },
    { k: 'expert', name: 'Niveau examen', unit: 'séries Examen réussies d’affilée (≥ 70 %)', th: [1, 2, 3, 5, 8], v: s => s.bestExpertRun },
    { k: 'parfait', name: 'Sans faute', unit: 'séries à 100 % (15 questions ou plus)', th: [1, 2, 4, 7, 10], v: s => s.perfect },
    { k: 'mort', name: 'Mort subite', unit: 'record de bonnes réponses', th: [5, 10, 20, 35, 50], v: s => s.sdBest },
    { k: 'chrono', name: 'Contre la montre', unit: 'record sur 20', th: [10, 13, 16, 18, 20], v: s => s.tmBest },
    { k: 'ouvertes', name: 'Rédaction', unit: 'questions ouvertes travaillées', th: [1, 5, 10, 17, 30], v: s => s.openDone },
    { k: 'fiches', name: 'Lecteur', unit: 'fiches comprises', th: [3, 8, 15, 22, 29], v: () => readCount() },
  ];
  const famGrade = (f, s) => f.th.filter(t => f.v(s) >= t).length; // 0 à 5
  function collection(s) {
    const grades = FAMILIES.map(f => famGrade(f, s)), n = grades.reduce((a, b) => a + b, 0);
    const each = [1, 2, 3, 4, 5].every(gr => grades.some(x => x >= gr));
    return { n, each };
  }
  const COLL = { k: 'collection', name: 'Collectionneur', unit: 'badges obtenus', th: [5, 12, 22, 35, 50] };
  // Vérifie les nouveaux badges ; quiet = pas de confettis (réponse fausse : on ne fête pas sur un échec)
  function checkBadges(quiet) {
    const s = stats(), got = J('badges', {}), fresh = [];
    for (const f of FAMILIES) { const gr = famGrade(f, s); if (gr > (got[f.k] || 0)) { for (let x = (got[f.k] || 0) + 1; x <= gr; x++) fresh.push([f, x]); got[f.k] = gr; } }
    const col = collection(s), cg = COLL.th.filter(t => col.n >= t).length;
    if (cg > (got.collection || 0)) { for (let x = (got.collection || 0) + 1; x <= cg; x++) fresh.push([COLL, x]); got.collection = cg; }
    if (col.each && !got.grand) { got.grand = 1; fresh.push([{ k: 'grand', name: 'Grand collectionneur', unit: 'au moins un badge de chaque grade' }, 5]); }
    if (!fresh.length) return;
    putJ('badges', got);
    fresh.forEach(([f, gr], i) => setTimeout(() => badgeToast(f, gr, quiet), i * 900));
  }
  function badgeToast(f, gr, quiet) {
    const el = document.createElement('div');
    el.className = `xm-badge-toast g${gr}`; el.setAttribute('role', 'status');
    el.innerHTML = `<span class="xm-medal g${gr}">${X.icon('star')}</span><div><span class="eyebrow">Badge débloqué · ${GRADES[gr - 1]}</span><b>${X.esc(f.name)}</b><span class="small muted">${f.th ? `${f.th[gr - 1]} ${X.esc(f.unit)}` : X.esc(f.unit)}</span></div><i class="xm-gauge"></i>`;
    document.body.appendChild(el);
    SND.badge();
    if (!quiet) confetti(40, 900);
    setTimeout(() => el.classList.add('out'), 5000);
    setTimeout(() => el.remove(), 5500);
  }

  // ---------------------------------------------------------------- banque de questions
  const LEVELS = [
    { k: 'decouverte', name: 'Découverte', cap: 25, desc: "Questions accessibles (niveaux 1 et 2)" },
    { k: 'solide', name: 'Solide', cap: 60, desc: "Tous niveaux, surtout intermédiaire" },
    { k: 'examen', name: 'Examen', cap: 100, desc: "Au moins 40 % de questions difficiles, niveau du prof" },
  ];
  const LENGTHS = [15, 25, 40, 60, 85, 100];
  const chOfSec = sec => C.sections[sec].ch;
  // Séries par défaut : les chapitres du cours ; les QCM des TP (espace TP) se cochent à la main
  const COURS = () => C.chapters.filter(c => !c.space).map(c => c.id);
  const hashStr = t => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
  const shuffle = a => X.shuffle(a);
  // Une question de générateur (chiffres neufs) ; comptée « difficile »
  function genItem(sec) {
    const list = C.gens[sec]; if (!list || !list.length) return null;
    const g = list[Math.floor(Math.random() * list.length)]();
    return { ...g, sec, lvl: 3, src: 'Calcul généré (chiffres tirés au hasard) · ' + C.chapter(chOfSec(sec)).short, id: 'gen:' + sec + ':' + hashStr(g.q), gen: true };
  }
  // Tirage d'une série : jamais vues d'abord, puis les moins récemment vues
  function buildSet({ n, level, chs, sec, gens = true, ids = null }) {
    const seen = J('seen', {});
    let pool = C.quiz.filter(q => (ids ? ids.includes(q.id) : (sec ? q.sec === sec : chs.includes(chOfSec(q.sec)))));
    if (level === 'decouverte') pool = pool.filter(q => q.lvl <= 2);
    const order = list => shuffle(list).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0));
    let items;
    if (level === 'examen' && !ids) {
      const hard = order(pool.filter(q => q.lvl === 3)), rest = order(pool.filter(q => q.lvl < 3));
      const nGen = gens ? Math.round(n * 0.15) : 0;
      const needHard = Math.max(0, Math.ceil(n * 0.45) - nGen);
      items = hard.slice(0, needHard);
      items = items.concat(rest.slice(0, n - nGen - items.length));
      if (items.length < n - nGen) items = items.concat(hard.slice(needHard, needHard + n - nGen - items.length));
    } else {
      const nGen = gens && !ids ? Math.round(n * (level === 'decouverte' ? 0.08 : 0.12)) : 0;
      items = order(pool).slice(0, n - nGen);
      if (level === 'solide') items.sort((a, b) => Math.abs(a.lvl - 2) - Math.abs(b.lvl - 2) || 0);
    }
    // compléter par des calculs générés sur les notions du filtre
    const secs = [...new Set((sec ? [sec] : Object.keys(C.sections).filter(s => chs.includes(chOfSec(s)))))].filter(s => C.gens[s]);
    let guard = 0;
    while (items.length < n && secs.length && gens && !ids && guard++ < n * 4) { const it = genItem(secs[Math.floor(Math.random() * secs.length)]); if (it) items.push(it); }
    return shuffle(items).slice(0, n);
  }
  const markSeen = id => { if (String(id).startsWith('gen:')) return; const s = J('seen', {}); s[id] = Date.now(); putJ('seen', s); };
  const pushErr = id => { if (String(id).startsWith('gen:')) return; const e = J('err', []).filter(x => x !== id); e.unshift(id); putJ('err', e.slice(0, 200)); };
  const dropErr = id => { const e = J('err', []); if (e.includes(id)) putJ('err', e.filter(x => x !== id)); };

  // Enregistre une réponse : progression de la notion, statistiques, mémoire des erreurs, badges
  function record(it, ok) {
    Store.recordTopic(it.sec, ok);
    markSeen(it.id);
    ok ? dropErr(it.id) : pushErr(it.id);
    const s = stats();
    s.answered++; if (ok) { s.correct++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); } else { s.errors++; s.streak = 0; }
    putJ('stats', s);
    checkBadges(!ok);
  }

  // ---------------------------------------------------------------- en-tête et onglets
  const TABS = [['', 'Séries QCM'], ['mort', 'Mort subite'], ['chrono', 'Contre la montre'], ['ouvertes', 'Questions ouvertes'], ['badges', 'Badges']];
  function frame(active, lead) {
    const s = stats();
    X.view.innerHTML = X.head('Examen', 'Préparer l’épreuve', lead)
      + `<div class="tabs xm-tabs">${TABS.map(([k, l]) => `<a class="${k === active ? 'active' : ''}" href="#project${k ? '/' + k : ''}">${l}</a>`).join('')}</div>
      <div class="xm-strip"><span><b>${s.answered}</b> réponses</span><span><b>${s.answered ? Math.round(s.correct / s.answered * 100) : 0} %</b> justes</span><span><b>${s.bestStreak}</b> d’affilée (record)</span>
        <button class="btn quiet small" id="xmMute" type="button" aria-pressed="${muted()}">${muted() ? 'Son coupé' : 'Son activé'}</button></div>
      <div id="xm"></div>`;
    $('#xmMute').onclick = e => { try { localStorage.setItem('synapse-mute', muted() ? '0' : '1'); } catch (err) { } e.currentTarget.textContent = muted() ? 'Son coupé' : 'Son activé'; e.currentTarget.setAttribute('aria-pressed', String(muted())); };
    return $('#xm');
  }

  // ---------------------------------------------------------------- accueil : configurer une série
  function home() {
    const box = frame('', 'L’épreuve : énormément de QCM, très détaillés (chiffres, formules, dimensions, ordre des étapes, coquilles des slides), et quelques questions ouvertes. Ici, tu t’entraînes dans ces conditions-là.');
    const cfg = Object.assign({ level: 'solide', n: 25, chs: COURS(), sec: '', gens: true }, J('cfg', {}));
    const seen = J('seen', {}), errs = J('err', []).filter(id => C.quiz.some(q => q.id === id));
    const unseen = C.quiz.filter(q => !seen[q.id]).length;
    const nGenSecs = Object.keys(C.gens).length;
    box.innerHTML = `
      <div class="xm-quick">
        <button class="xm-big" data-quick="blanc"><span class="eyebrow">Simulation</span><b>Examen blanc</b><span class="small muted">60 QCM niveau Examen, les deux chapitres</span></button>
        <button class="xm-big" data-quick="err" ${errs.length ? '' : 'disabled'}><span class="eyebrow">Rattrapage</span><b>Mes erreurs</b><span class="small muted">${errs.length ? `${Math.min(errs.length, 40)} question${errs.length > 1 ? 's' : ''} ratée${errs.length > 1 ? 's' : ''} récemment` : 'Aucune erreur en mémoire'}</span></button>
        <button class="xm-big" data-quick="neuf" ${unseen ? '' : 'disabled'}><span class="eyebrow">Découvrir</span><b>Jamais vues</b><span class="small muted">${unseen} question${unseen > 1 ? 's' : ''} pas encore rencontrée${unseen > 1 ? 's' : ''}</span></button>
      </div>
      <section class="panel xm-cfg">
        <h2>Composer une série</h2>
        <div class="xm-row"><span class="xm-lbl">Niveau</span><div class="chips" id="cLevel">${LEVELS.map(l => `<button class="chip ${cfg.level === l.k ? 'on' : ''}" data-v="${l.k}" title="${X.esc(l.desc)}">${l.name} · ${l.cap} max</button>`).join('')}</div></div>
        <p class="small muted" id="cLevelDesc"></p>
        <div class="xm-row"><span class="xm-lbl">Longueur</span><div class="chips" id="cLen"></div></div>
        <div class="xm-row"><span class="xm-lbl">Chapitres</span><div class="xm-chs">${C.chapters.map(ch => `<label class="check"><input type="checkbox" value="${ch.id}" ${cfg.chs.includes(ch.id) ? 'checked' : ''}> ${X.esc(ch.short)} <span class="muted small">(${C.quiz.filter(q => C.chapter(ch.id).sections.includes(q.sec)).length})</span></label>`).join('')}</div></div>
        <label class="field"><span>Une seule notion (facultatif)</span><select id="cSec"><option value="">Toutes les notions des chapitres cochés</option>${C.chapters.map(ch => `<optgroup label="${X.esc(ch.short)}">${ch.sections.map(id => `<option value="${id}" ${cfg.sec === id ? 'selected' : ''}>${X.esc(C.sections[id].title)} (${C.quiz.filter(q => q.sec === id).length})</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="check"><input type="checkbox" id="cGen" ${cfg.gens ? 'checked' : ''}> Ajouter des calculs générés (chiffres neufs à chaque fois, ${nGenSecs} notions)</label>
        <div class="row"><button class="btn" id="cGo">Commencer la série</button><span class="small muted" id="cInfo"></span></div>
      </section>
      <section class="section"><div class="section-head"><h2>Ta banque</h2><span class="muted small">${C.quiz.length} QCM rédigés à partir des slides + calculs générés</span></div>
        <div class="xm-bank">${C.chapters.map(ch => { const qs = C.quiz.filter(q => C.chapter(ch.id).sections.includes(q.sec)); const v = qs.filter(q => seen[q.id]).length;
          return `<div class="panel"><b>${X.esc(ch.title)}</b><div class="meter"><i style="width:${qs.length ? v / qs.length * 100 : 0}%"></i></div><span class="small muted">${v} / ${qs.length} questions déjà vues</span></div>`; }).join('')}</div></section>
      ${historyTable()}`;
    const paintLen = () => {
      const cap = LEVELS.find(l => l.k === cfg.level).cap;
      if (cfg.n > cap) cfg.n = cap;
      $('#cLen').innerHTML = LENGTHS.map(n => `<button class="chip ${cfg.n === n ? 'on' : ''}" data-v="${n}" ${n > cap ? 'disabled' : ''}>${n}</button>`).join('');
      $('#cLevelDesc').textContent = LEVELS.find(l => l.k === cfg.level).desc + '.';
    };
    const pool = () => C.quiz.filter(q => cfg.sec ? q.sec === cfg.sec : cfg.chs.includes(chOfSec(q.sec))).filter(q => cfg.level !== 'decouverte' || q.lvl <= 2);
    const info = () => { const p = pool(); $('#cInfo').textContent = `${p.length} QCM disponibles pour ce filtre${p.length < cfg.n && !cfg.gens ? ' : la série sera plus courte' : ''}.`; };
    paintLen(); info();
    $('#cLevel').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; cfg.level = b.dataset.v; $$('#cLevel .chip').forEach(c => c.classList.toggle('on', c === b)); paintLen(); info(); };
    $('#cLen').onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.disabled) return; cfg.n = +b.dataset.v; paintLen(); info(); };
    $$('.xm-chs input').forEach(cb => cb.onchange = () => { cfg.chs = $$('.xm-chs input').filter(x => x.checked).map(x => x.value); if (!cfg.chs.length) { cb.checked = true; cfg.chs = [cb.value]; } info(); });
    $('#cSec').onchange = e => { cfg.sec = e.target.value; info(); };
    $('#cGen').onchange = e => { cfg.gens = e.target.checked; info(); };
    $('#cGo').onclick = () => { putJ('cfg', cfg); run({ mode: 'serie', level: cfg.level, items: buildSet(cfg), label: `Série ${LEVELS.find(l => l.k === cfg.level).name}` }); };
    $$('[data-quick]').forEach(b => b.onclick = () => {
      const q = b.dataset.quick, all = COURS();
      if (q === 'blanc') run({ mode: 'serie', level: 'examen', items: buildSet({ n: 60, level: 'examen', chs: all, gens: true }), label: 'Examen blanc', key: 'blanc' });
      if (q === 'err') run({ mode: 'serie', level: 'solide', items: shuffle(C.quiz.filter(x => errs.slice(0, 40).includes(x.id))), label: 'Mes erreurs', key: 'erreurs' });
      if (q === 'neuf') run({ mode: 'serie', level: 'solide', items: shuffle(C.quiz.filter(x => !seen[x.id])).slice(0, 25), label: 'Jamais vues', key: 'neuves' });
    });
  }
  function historyTable() {
    const h = J('hist', {}), rows = Object.entries(h).filter(([, v]) => v.length).map(([k, v]) => [k, v[0]]).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, 6);
    if (!rows.length) return '';
    return `<section class="section"><div class="section-head"><h2>Dernières séances</h2></div><div class="t-wrap"><table class="left"><tr><th>Type</th><th>Date</th><th>Score</th></tr>${rows.map(([k, r]) => `<tr><td>${X.esc(r.label || k)}</td><td>${X.esc(r.d)}</td><td>${r.s} / ${r.n} (${r.p} %)</td></tr>`).join('')}</table></div></section>`;
  }

  // ---------------------------------------------------------------- le lecteur de questions (séries, mort subite, contre la montre)
  function run(o) {
    const box = $('#xm') || frame('', '');
    let items = o.items.slice(), i = 0, score = 0, answered = false, timer = null;
    const wrong = [];
    const isSD = o.mode === 'mort', isTM = o.mode === 'chrono';
    if (!items.length) { box.innerHTML = '<div class="done-box"><h2>Aucune question pour ce filtre</h2><p class="muted">Élargis les chapitres ou change de niveau.</p></div>'; return; }
    window.scrollTo(0, 0);
    function show() {
      answered = false; clearInterval(timer);
      if (isSD && i >= items.length) { items = items.concat(buildSet({ n: 40, level: 'solide', chs: COURS(), gens: true })); }
      if (i >= items.length) return finish();
      const it = items[i], s = C.sections[it.sec], ch = C.chapter(chOfSec(it.sec));
      const order = it.keepOrder ? it.opts.map((_, k) => k) : shuffle(it.opts.map((_, k) => k));
      const lvlName = ['', 'Accessible', 'Intermédiaire', 'Difficile'][it.lvl || 2];
      box.innerHTML = `<div class="trainer xm-run">
        <div class="meta"><span>${X.esc(o.label)}</span>${isSD ? `<span class="xm-sd">${X.icon('flame')} ${score} d’affilée · record ${stats().sdBest}</span>` : `<div class="meter"><i style="width:${i / items.length * 100}%"></i></div><span>${i + 1} / ${items.length}</span>`}</div>
        ${isTM ? '<div class="xm-timer" aria-hidden="true"><i id="xmT"></i></div><p class="small muted center" id="xmTs">15 s</p>' : ''}
        <span class="eyebrow accent">${X.esc(ch.short)} · ${X.esc(s.title)} · ${lvlName}${it.gen ? ' · calcul' : ''}</span>
        <div class="q-text">${it.q}</div>${X.notationsToggle(it.q + ' ' + it.opts.join(' '), it.sec)}
        <div class="opts-col">${order.map(k => `<button class="opt" data-k="${k}">${it.opts[k]}</button>`).join('')}</div>
        <div id="xmRes" aria-live="polite"></div>
        ${!isSD && !isTM ? `<div class="row xm-stop"><button class="link small" id="xmQuit" type="button">Terminer la série ici</button></div>` : ''}</div>`;
      $$('.opt', box).forEach(b => b.onclick = () => check(+b.dataset.k, b));
      const q = $('#xmQuit'); if (q) q.onclick = () => { items = items.slice(0, i); finish(); };
      if (isTM) {
        const t0 = Date.now(), D = 15000;
        timer = setInterval(() => {
          const left = Math.max(0, D - (Date.now() - t0)), bar = $('#xmT'), lab = $('#xmTs');
          if (!bar) { clearInterval(timer); return; }
          bar.style.width = (left / D * 100) + '%'; lab.textContent = Math.ceil(left / 1000) + ' s';
          if (left <= 0) { clearInterval(timer); check(-1, null); }
        }, 100);
      }
    }
    function check(k, btn) {
      if (answered) return; answered = true; clearInterval(timer);
      const it = items[i], ok = k === it.a;
      if (ok) score++; else wrong.push(it);
      record(it, ok);
      ok ? SND.good() : SND.bad();
      $$('.opt', box).forEach(b => { b.disabled = true; if (+b.dataset.k === it.a) b.classList.add('good'); });
      if (btn && !ok) btn.classList.add('bad');
      const last = isSD ? !ok : i + 1 >= items.length;
      $('#xmRes').innerHTML = `<div class="feedback xm-fb ${ok ? 'ok' : 'ko'}">
        <span class="verdict ${ok ? 'good' : 'bad'}">${X.icon(ok ? 'check' : 'x')} ${ok ? 'Excellent !' : k === -1 ? 'Temps écoulé : correction' : 'Correction'}</span>
        ${ok ? '' : `<p class="xm-right"><b>Bonne réponse :</b> ${it.opts[it.a]}</p>`}
        <div class="expl">${it.expl}</div>
        <p class="small muted xm-src">Source : ${X.esc(it.src || C.chapter(chOfSec(it.sec)).source)}</p>
        <div class="row">${!ok ? `<a class="btn quiet small" href="#course/${it.sec}">Revoir la fiche</a>` : ''}<button class="btn" id="xmNext">${last ? 'Voir le résultat' : 'Suivant'} ${X.icon('arrow')}</button></div></div>`;
      const nx = $('#xmNext'); nx.focus();
      nx.onclick = () => { if (isSD && !ok) return finish(); i++; show(); };
    }
    function finish() {
      clearInterval(timer);
      const p = isSD || !items.length ? 0 : Math.round(score / items.length * 100);
      const s = stats();
      let isRec = false, prevBest = 0;
      if (isSD) { prevBest = s.sdBest; isRec = score > s.sdBest && s.sdBest > 0; s.sdBest = Math.max(s.sdBest, score); }
      else if (isTM) { prevBest = s.tmBest; isRec = score > s.tmBest && s.tmBest > 0; s.tmBest = Math.max(s.tmBest, score); }
      s.quizzes++;
      if (!isSD && !isTM && items.length >= 15 && score === items.length) s.perfect++;
      if (o.level === 'examen' && !isSD && !isTM && items.length >= 15) { if (p >= 70) { s.expertRun++; s.bestExpertRun = Math.max(s.bestExpertRun, s.expertRun); } else s.expertRun = 0; }
      putJ('stats', s);
      // Historique des 3 dernières performances du même type, et record de pourcentage
      const key = o.key || `${o.mode}:${o.level || ''}`, h = J('hist', {}), list = h[key] || [], best = J('best', {});
      if (!isSD && !isTM && items.length) {
        if (items.length >= 15 && best[key] !== undefined && p > best[key]) isRec = true;
        if (items.length >= 15) best[key] = Math.max(best[key] || 0, p);
        putJ('best', best);
      }
      if (items.length || isSD) { list.unshift({ d: new Date().toLocaleDateString('fr-BE'), s: score, n: isSD ? score : items.length, p: isSD ? 100 : p, t: Date.now(), label: o.label }); h[key] = list.slice(0, 10); putJ('hist', h); }
      checkBadges(false);
      if (isRec) { SND.fanfare(); confetti(); }
      const prev = (h[key] || []).slice(0, 3);
      const missedSecs = [...new Set(wrong.map(w => w.sec))];
      const recap = sec => { const f = C.sections[sec].fiche, m = f.match(/<div class="recap">[\s\S]*?<\/ul><\/div>/); return m ? m[0] : ''; };
      const msg = isSD ? (score >= 20 ? 'Impressionnant : tu connais tes slides dans le détail.' : score >= 10 ? 'Belle série. La prochaine fois, relis la correction de la question qui t’a arrêté.' : 'La mort subite est exigeante : chaque détail compte. Relis la fiche de la question ratée.')
        : isTM ? (score >= 16 ? 'Rapide et précis : tu es prêt pour le rythme de l’examen.' : 'Le chrono révèle ce qui n’est pas encore automatique : refais une série sur tes notions faibles.')
        : p >= 85 ? (o.level !== 'examen' ? 'Excellent. Passe au niveau supérieur : c’est là que le prof t’attend.' : 'Niveau examen tenu. Garde le rythme avec un examen blanc par jour.')
        : p >= 70 ? 'Solide. Encore une série pour consolider, puis monte de niveau.'
        : p >= 60 ? 'En bonne voie : relis la correction de tes erreurs, puis rejoue-les.'
        : 'Pas encore : le cours express ci-dessous reprend les notions ratées. Lis-le, puis rejoue tes erreurs.';
      box.innerHTML = `<div class="done-box xm-done">
        <span class="eyebrow">${X.esc(o.label)}${isRec ? ' · <span class="xm-rec">Nouveau record</span>' : ''}</span>
        <div class="score">${score}<span class="muted" style="font-size:1.4rem"> ${isSD ? 'd’affilée' : '/ ' + items.length}</span></div>
        ${isSD ? `<p class="muted">Record : ${Math.max(prevBest, score)}. Trophées : ${[5, 10, 20, 35, 50].map((t, k) => `<span class="xm-trophy ${score >= t || prevBest >= t ? 'on g' + (k + 1) : ''}" title="${t} d’affilée">${GRADES[k]} ${t}</span>`).join(' ')}</p>` : `<p class="muted">${p} % de bonnes réponses${isTM ? ` · record ${Math.max(prevBest, score)} / 20` : ''}</p>`}
        <p style="margin-top:12px">${msg}</p>
        ${prev.length ? `<div class="t-wrap"><table class="left"><tr><th>Tes 3 dernières (${X.esc(o.label)})</th><th>Score</th><th>%</th></tr>${prev.map((r, k) => `<tr${k === 0 ? ' class="now"' : ''}><td>${X.esc(r.d)}${k === 0 ? ' (celle-ci)' : ''}</td><td>${r.s} / ${r.n}</td><td>${isSD ? '' : r.p + ' %'}</td></tr>`).join('')}</table></div>` : ''}
        <div class="row">${wrong.length ? `<button class="btn" id="xmReplay">Rejouer mes erreurs (${wrong.length})</button>` : ''}<button class="btn ${wrong.length ? 'ghost' : ''}" id="xmAgain">Nouvelle série</button><a class="btn quiet" href="#project">Retour à l’examen</a></div>
        ${wrong.length ? `<details class="xm-errs"><summary>Revoir mes ${wrong.length} erreur${wrong.length > 1 ? 's' : ''} avec la correction</summary>${wrong.map(w => `<div class="xm-err"><div class="q-text small">${w.q}</div><p><b>Réponse :</b> ${w.opts[w.a]}</p><div class="expl small">${w.expl}</div></div>`).join('')}</details>` : ''}
      </div>
      ${!isSD && p < 60 && missedSecs.length ? `<section class="section xm-express"><div class="section-head"><h2>Cours express</h2><span class="muted small">les notions ratées, en une fiche courte chacune</span></div>
        ${missedSecs.map(sec => `<div class="panel fiche"><span class="eyebrow">${X.esc(C.chapter(chOfSec(sec)).short)}</span><h3>${X.esc(C.sections[sec].title)}</h3><p><b>L’idée :</b> ${X.esc(C.sections[sec].summary)}</p>${recap(sec)}<a class="link small" href="#course/${sec}">Lire la fiche complète</a></div>`).join('')}</section>` : ''}`;
      const rp = $('#xmReplay'); if (rp) rp.onclick = () => run({ ...o, items: shuffle(wrong.filter(w => !w.gen).concat(wrong.filter(w => w.gen))), label: 'Rejouer mes erreurs', key: 'erreurs' });
      $('#xmAgain').onclick = () => {
        if (isSD) return mort(true);
        if (isTM) return chrono(true);
        const cfg = Object.assign({ level: o.level || 'solide', n: items.length || 25, chs: COURS(), sec: '', gens: true }, J('cfg', {}));
        run({ ...o, items: o.key === 'blanc' ? buildSet({ n: 60, level: 'examen', chs: COURS(), gens: true }) : buildSet(cfg) });
      };
      window.scrollTo(0, 0);
    }
    show();
  }

  // ---------------------------------------------------------------- mort subite et contre la montre
  function mort(go) {
    const box = frame('mort', 'Une erreur et c’est fini. Toutes les questions des deux chapitres, jamais vues d’abord. Trophées à 5, 10, 20, 35 et 50 bonnes réponses d’affilée.');
    if (go) return run({ mode: 'mort', label: 'Mort subite', items: buildSet({ n: 40, level: 'solide', chs: COURS(), gens: true }), key: 'mort' });
    const s = stats();
    box.innerHTML = `<div class="panel xm-intro"><h2>Mort subite</h2><p>Record actuel : <b>${s.sdBest}</b> bonnes réponses d’affilée.</p>
      <p class="xm-trophies">${[5, 10, 20, 35, 50].map((t, k) => `<span class="xm-trophy ${s.sdBest >= t ? 'on g' + (k + 1) : ''}">${GRADES[k]} · ${t}</span>`).join(' ')}</p>
      <button class="btn" id="xmGo">Lancer la mort subite</button></div>`;
    $('#xmGo').onclick = () => run({ mode: 'mort', label: 'Mort subite', items: buildSet({ n: 40, level: 'solide', chs: COURS(), gens: true }), key: 'mort' });
  }
  function chrono(go) {
    const box = frame('chrono', '20 questions, 15 secondes chacune, sans élimination. À l’examen, il faudra enchaîner beaucoup de QCM : entraîne tes réflexes.');
    const start = () => run({ mode: 'chrono', label: 'Contre la montre', items: buildSet({ n: 20, level: 'solide', chs: COURS(), gens: false }), key: 'chrono' });
    if (go) return start();
    const s = stats();
    box.innerHTML = `<div class="panel xm-intro"><h2>Contre la montre</h2><p>Record : <b>${s.tmBest} / 20</b>. Une question sans réponse au bout de 15 s compte comme une erreur, avec sa correction.</p><button class="btn" id="xmGo">Lancer le chrono</button></div>`;
    $('#xmGo').onclick = start;
  }

  // ---------------------------------------------------------------- questions ouvertes
  function ouvertes(arg) {
    const box = frame('ouvertes', 'Quelques questions ouvertes à l’examen : rédige ta réponse comme sur la copie, puis compare-la à la grille (les points que le correcteur attend) et à la réponse modèle.');
    const done = J('open', {}), list = C.open || [];
    const one = list.find(o => o.id === arg);
    if (one) return openOne(box, one, done);
    box.innerHTML = `<div class="xm-open-list">${list.map(o => { const r = done[o.id]; const ch = C.chapter(chOfSec(o.sec));
      return `<a class="panel xm-open" href="#project/ouvertes/${o.id}"><span class="eyebrow">${X.esc(ch.short)} · ${X.esc(C.sections[o.sec].title)}</span><b>${X.esc(o.q)}</b>
        <span class="small ${r !== undefined ? (r >= 0.7 ? 'xm-ok' : 'xm-mid') : 'muted'}">${r !== undefined ? `Meilleure auto-correction : ${Math.round(r * 100)} %` : 'Pas encore travaillée'} · ${o.pts.length} points attendus</span></a>`; }).join('')}</div>`;
  }
  function openOne(box, o, done) {
    const draftKey = 'synapse-draft-' + o.id;
    let draft = ''; try { draft = localStorage.getItem(draftKey) || ''; } catch (e) { }
    box.innerHTML = `<a href="#project/ouvertes" class="link small back">${X.icon('back')} Toutes les questions ouvertes</a>
      <div class="panel xm-openq"><span class="eyebrow">${X.esc(C.chapter(chOfSec(o.sec)).short)} · ${X.esc(C.sections[o.sec].title)}</span><h2>${X.esc(o.q)}</h2>
        <label class="field"><span>Ta réponse (comme sur la copie : définitions, chiffres, formules, exemple)</span><textarea id="oIn" rows="10" placeholder="Rédige ici. Ton brouillon est gardé sur cet appareil.">${X.esc(draft)}</textarea></label>
        <div class="row"><button class="btn" id="oShow">Voir la grille de correction</button>${AI.hasKey() ? `<button class="btn ghost" id="oAI">${X.icon('bulb')} Faire corriger par l’IA</button>` : ''}</div>
        <div id="oAIres"></div><div id="oGrid"></div></div>`;
    const inp = $('#oIn');
    inp.oninput = () => { try { localStorage.setItem(draftKey, inp.value); } catch (e) { } };
    $('#oShow').onclick = () => {
      $('#oGrid').innerHTML = `<div class="xm-grid"><h3>Coche les points présents dans ta réponse</h3>
        ${o.pts.map((p, k) => `<label class="check xm-pt"><input type="checkbox" data-pt="${k}"> ${X.esc(p)}</label>`).join('')}
        <div class="row"><button class="btn" id="oScore">Enregistrer mon auto-correction</button><span id="oPct" class="small muted"></span></div>
        <details class="xm-model" open><summary>Réponse modèle</summary><div class="fiche">${o.model}</div></details></div>`;
      const upd = () => { const n = $$('[data-pt]:checked').length; $('#oPct').textContent = `${n} / ${o.pts.length} points (${Math.round(n / o.pts.length * 100)} %)`; };
      $$('[data-pt]').forEach(c => c.onchange = upd); upd();
      $('#oScore').onclick = () => {
        const r = $$('[data-pt]:checked').length / o.pts.length;
        const first = done[o.id] === undefined;
        done[o.id] = Math.max(done[o.id] || 0, r); putJ('open', done);
        Store.recordTopic(o.sec, r >= 0.7);
        if (first) { const s = stats(); s.openDone++; putJ('stats', s); }
        checkBadges(r < 0.5);
        X.toast(r >= 0.7 ? 'Bien. Les points manquants sont ceux à relire dans la fiche.' : 'Enregistré. Relis la réponse modèle, puis réécris la tienne de mémoire demain.', 4000);
      };
      $('#oGrid').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const ai = $('#oAI');
    if (ai) ai.onclick = () => {
      const typed = inp.value.trim();
      if (typed.length < 30) { X.toast('Rédige d’abord une vraie réponse (quelques phrases).', 3000); return; }
      X.aiInto($('#oAIres'), () => AI.gradeRecall(C.plain(o.sec), o.q, X.plainOf(o.model) + ' Points attendus : ' + o.pts.join(' ; '), typed), X.recallHtml);
    };
  }

  // ---------------------------------------------------------------- collection de badges
  function badges() {
    const box = frame('badges', 'Onze familles de badges en cinq grades (bronze, argent, or, platine, diamant), plus « Collectionneur » et « Grand collectionneur » (au moins un badge de chaque grade).');
    const s = stats(), col = collection(s), got = J('badges', {});
    const card = (f, v) => { const gr = f.th.filter(t => v >= t).length, next = f.th[gr];
      return `<div class="panel xm-fam"><div class="xm-fam-head"><span class="xm-medal g${gr}">${X.icon('star')}</span><div><b>${X.esc(f.name)}</b><span class="small muted">${gr ? GRADES[gr - 1] : 'Pas encore'}</span></div></div>
        <div class="xm-pips">${f.th.map((t, k) => `<span class="xm-pip ${v >= t ? 'on g' + (k + 1) : ''}" title="${GRADES[k]} : ${t} ${X.esc(f.unit)}">${t}</span>`).join('')}</div>
        <p class="small muted">${v} ${X.esc(f.unit)}${next ? ` · prochain grade à ${next}` : ' · grade maximal'}</p></div>`; };
    box.innerHTML = `<p class="muted">${col.n} badge${col.n > 1 ? 's' : ''} obtenu${col.n > 1 ? 's' : ''}${got.grand ? ' · Grand collectionneur' : ''}.</p>
      <div class="xm-fams">${FAMILIES.map(f => card(f, f.v(s))).join('')}${card(COLL, col.n)}
        <div class="panel xm-fam"><div class="xm-fam-head"><span class="xm-medal ${got.grand ? 'g5' : 'g0'}">${X.icon('star')}</span><div><b>Grand collectionneur</b><span class="small muted">${got.grand ? 'Obtenu' : 'Au moins un badge de chaque grade'}</span></div></div></div></div>`;
  }

  // ---------------------------------------------------------------- point d'entrée
  window.EXAM = {
    render(tab, arg, ctx) {
      X = ctx;
      if (tab === 'mort') return mort(false);
      if (tab === 'chrono') return chrono(false);
      if (tab === 'ouvertes') return ouvertes(arg);
      if (tab === 'badges') return badges();
      return home();
    },
    // pour les tests automatiques
    _buildSet: o => buildSet(o),
  };
})();
