// TP 1 · pas à pas : tout le code du notebook commenté ligne par ligne (y compris les fonctions fournies),
// les vraies sorties, des illustrations tirées d'exécutions réelles, et une fiche « boîte à outils » (pandas, numpy, PyTorch).
// Chargé après tp1.js : ajoute la notion tp1-outils en tête du TP et insère des blocs dans les fiches existantes.
// Données : dataset_forecasting_elect_demands.csv et modèles entraînés par le corrigé (9 décembre 2026, CPU, graine 42).
(function () {
  const C = COURSE, CH = C.chapter('tp1');
  if (!CH) return;
  const R = String.raw, dl = C.dl, axes = C.u.axes, walk = C.u.walk, fns = C.u.fns;
  const SRC = 'TP1, boîte à outils', RUN = 'TP1, exécution réelle du corrigé', NB = 'TP1, notebook (code fourni)';

  // ----- dessin (mêmes classes .schema que tp1.js)
  const fig = (vb, body, cap) => `<figure class="schema"><svg viewBox="${vb}" style="min-width:${Math.round(vb.split(' ')[2] * 1.05)}px" role="img" aria-label="${cap ? cap.replace(/<[^>]+>/g, '').replace(/"/g, '') : 'schéma'}">${body}</svg>${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
  const arrowDef = id => `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>`;
  const T = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
  const box = (x, y, w, h, cls = 'bx', r = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`;
  const arr = (x1, y1, x2, y2, id) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ln" marker-end="url(#${id})"/>`;
  const nf = x => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const COL = { reel: 'currentColor', naif: '#9a9a9a', mlp: '#d7301f', rnn: '#8b5cf6', lstm: '#2b6cb0', gru: '#16a34a', train: '#d97706', val: '#2b6cb0' };
  // Plusieurs courbes sur les mêmes axes, avec légende en haut
  function multi(series, { w = 470, h = 250, ymin, ymax, yticks = [], xlab = [], xname = '', cap = '', yfmt = nf }) {
    const L = 54, Rm = 10, Tm = 34, B = 36, iw = w - L - Rm, ih = h - Tm - B, n = Math.max(...series.map(s => s.ys.length));
    const X = i => L + i * iw / (n - 1), Y = v => Tm + ih - (Math.min(Math.max(v, ymin), ymax) - ymin) / (ymax - ymin) * ih;
    const grid = yticks.map(v => `<line x1="${L}" y1="${Y(v).toFixed(1)}" x2="${w - Rm}" y2="${Y(v).toFixed(1)}" class="grid"/>${T(L - 6, (Y(v) + 4).toFixed(1), yfmt(v), 's mut', 'end')}`).join('');
    const xl = xlab.map(([i, s]) => T(X(i).toFixed(1), h - B + 15, s, 's mut')).join('');
    const lines = series.map(s => `<path d="${s.ys.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${s.c}" stroke-width="${s.wd || 1.8}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round"/>${s.dots ? s.ys.map((v, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="2.8" fill="${s.c}"/>`).join('') : ''}`).join('');
    let lx = L; const leg = series.map(s => { const x0 = lx; lx += 30 + s.name.length * 6.3; return `<line x1="${x0}" y1="12" x2="${x0 + 20}" y2="12" stroke="${s.c}" stroke-width="${s.wd || 1.8}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>${T(x0 + 24, 16, s.name, 's', 'start')}`; }).join('');
    return fig(`0 0 ${w} ${h}`, `${leg}${grid}<line x1="${L}" y1="${Tm + ih}" x2="${w - Rm}" y2="${Tm + ih}" class="ln"/>${xl}${lines}${T(L + iw / 2, h - 4, xname, 's mut')}`, cap);
  }

  // ----- données réelles
  const WEEK_LOAD = [24384,23196,21928,21737,21686,21246,20982,22172,23921,25540,26491,27101,28014,28446,27849,27489,27177,27202,27341,27715,28507,29532,27972,28510,26511,25284,24567,24195,24508,26021,27728,30107,32562,34183,35300,36298,36910,36379,35647,35406,35290,34716,33988,33333,33511,32877,30571,28574,27033,25781,24945,24504,24080,24346,24778,25539,27761,29739,30841,31730,32629,32459,31945,31432,31215,30878,30583,30935,32496,30537,28758,23231,22068,21299,21059,21011,21574,24148,27938,29584,30357,30855,31290,31716,31802,31056,30630,30565,30735,30468,30773,33081,32369,29065,26628,24377,23074,22262,21942,21900,22474,24660,28064,29810,30724,31098,31244,31466,31280,30323,29690,29542,29898,31985,32828,32775,31589,28832,26265,27560,25536,24031,23342,22898,22876,23465,24921,26560,29066,30938,31192,30874,30930,30147,29119,28339,28751,30977,31397,31615,31497,29952,27742,26257,24111,22677,21866,21562,21570,22028,22129,23100,25249,26806,27229,27012,27030,26841,25746,25198,24823,25390,28439,31354,31713,30660,28143,25521];
  const WEEK_MA = [28269,28263,28214,28162,28095,27949,27700,27403,27125,26878,26652,26436,26257,26142,26041,25927,25802,25695,25609,25550,25507,25531,25572,25672,25761,25848,25958,26060,26178,26377,26658,26989,27349,27709,28076,28459,28830,29160,29485,29815,30153,30466,30743,30977,31186,31325,31433,31436,31458,31479,31494,31507,31489,31420,31297,31106,30906,30721,30535,30345,30167,30003,29849,29683,29514,29354,29212,29112,29070,28972,28897,28674,28467,28280,28118,27973,27868,27860,27992,28160,28269,28315,28334,28333,28299,28240,28186,28149,28129,28112,28120,28210,28204,28143,28054,28102,28144,28184,28221,28258,28295,28317,28322,28331,28347,28357,28355,28344,28323,28292,28253,28210,28176,28239,28324,28312,28279,28269,28254,28387,28489,28563,28622,28663,28680,28630,28499,28364,28295,28288,28286,28261,28246,28239,28215,28165,28117,28075,28016,27968,27964,28010,28072,28018,27958,27902,27840,27785,27730,27670,27554,27410,27251,27079,26914,26753,26590,26452,26312,26181,26017,25784,25661,25650,25659,25689,25706,25675];
  const UDAY = { t: [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26], load: [30038, 30857, 30600, 29738, 28913, 28377, 28294, 28400, 28480, 29212, 29863, 30869] };
  const P = {
    reel: [24492,26279,26364,24661,22920,21709,20976,20697,20718,21249,23507,26378,29054,30488,31270,31666,32177,31995,30838,30124,29811,29722,29422,29383,29839,30476,29171,26665,25024,23745,22880,22507,22469,22878,24558,27099,29744,31100,31761,32124,32505,32266,31282,30571,30269,30095,29699,29577,29961,30553,29231,26789,25127,23679,22801,22468,22381,22766,24427,26965,29502,30613,31303,31695,32085,32074,31123,30479,30172,30016,29452,29225,29538,30094,29021,26514,24869,23408,22482,22156,22046,22483,24109,26444,28972,30297,30584,31042,31723,31635,30846,30357,30127,29885,29379,29145,29324,29902,29073,26796,25567,23700,22281,21391,21047,20991,21178,21855,22469,24253,26528,27602,27678,27281,26784,25351,24822,25178,27240,28394],
    naif: [23555,24492,26279,26364,24661,22920,21709,20976,20697,20718,21249,23507,26378,29054,30488,31270,31666,32177,31995,30838,30124,29811,29722,29422,29383,29839,30476,29171,26665,25024,23745,22880,22507,22469,22878,24558,27099,29744,31100,31761,32124,32505,32266,31282,30571,30269,30095,29699,29577,29961,30553,29231,26789,25127,23679,22801,22468,22381,22766,24427,26965,29502,30613,31303,31695,32085,32074,31123,30479,30172,30016,29452,29225,29538,30094,29021,26514,24869,23408,22482,22156,22046,22483,24109,26444,28972,30297,30584,31042,31723,31635,30846,30357,30127,29885,29379,29145,29324,29902,29073,26796,25567,23700,22281,21391,21047,20991,21178,21855,22469,24253,26528,27602,27678,27281,26784,25351,24822,25178,27240],
    mlp: [23743,24076,23973,23605,23073,22906,22902,22902,22902,22911,22979,23810,25697,27509,28359,29287,29248,29344,29042,28545,27846,27479,27232,27523,27774,27872,26949,25500,24150,23272,22996,22937,22924,22959,23253,24143,25352,26604,27615,28548,29366,29400,29211,28516,28122,28077,28316,28441,28210,28278,27395,25983,24298,23473,23006,22924,22955,23051,23415,24448,26101,27602,28719,29200,29511,29409,28911,28284,27951,27599,27651,27763,27835,27825,26952,25681,23950,23057,22926,22902,22902,22927,23169,24047,25624,27368,28065,28756,28985,28968,28931,27836,27561,27311,27391,27824,28037,27899,26671,25044,24016,23266,23002,22922,22902,22924,23134,23818,24633,25064,25796,26396,27072,26873,26383,25977,25100,24556,24563,24945],
    rnn: [29555,29686,29531,29345,29275,29364,29173,28880,28737,28874,29007,29037,29001,29085,29171,29084,29051,29129,29204,29333,29174,29157,29195,29118,29074,29236,29480,29354,29022,29060,28994,28809,28862,28877,28878,28868,28956,29163,29253,29286,29251,29706,29563,29429,29617,29450,29549,29572,29372,29337,29219,29080,29029,29007,29017,28838,28840,28959,28940,28843,28841,28955,29105,29033,29098,29203,29576,29435,29590,29829,29837,29693,29414,29480,29506,29292,29107,29270,29153,28984,28819,28909,28950,28934,28897,28951,29050,29004,29032,29011,29266,29495,29507,29494,29670,29527,29381,29554,29614,29516,29207,29053,29001,28896,28830,28873,28880,28807,28911,29060,29079,29024,28977,29147,29191,29377,29649,29732,29470,29426],
    lstm: [24542,25587,26921,25625,23500,21621,20478,20253,20518,21831,23061,26276,29154,30254,30455,30916,31212,31706,31455,29981,29587,29928,30157,29830,29712,29804,30436,27721,24978,23686,22836,22644,23014,23795,24298,27204,29336,31233,31518,31981,31988,32217,31602,30442,30210,30254,30369,30062,29891,30256,30367,27918,25354,23903,22800,22589,22740,22976,24201,26903,29334,30900,31070,31432,31511,31767,31471,30141,30231,30223,30273,29907,29726,29624,30150,28158,24928,23607,22193,21805,22235,22551,23961,26151,28785,30751,31007,30743,31063,31604,30969,30062,30225,30064,30220,29660,29587,29537,29793,27902,25223,24040,22546,21489,21271,21427,22239,22284,23262,23556,25858,28104,28223,27631,26719,26267,24960,25083,26292,29010],
    gru: [24434,26416,25624,24887,23534,21747,20517,19899,20364,21795,22507,26691,28987,30433,30852,31425,31925,32237,31110,29976,29773,29810,30117,29580,30208,30307,29378,26957,25185,23804,22679,22341,22314,22751,24738,27102,29283,31164,31599,31792,32327,32233,30974,30276,29965,30112,29924,29576,30130,30206,29096,26932,25164,23862,22583,22246,22206,22615,24645,26857,28837,30899,30780,31169,31710,31721,30947,30161,29972,29934,29676,29028,29901,29923,28582,26727,25002,23537,22348,21809,21761,22315,24170,26277,28568,30511,30804,30641,31037,31707,30520,29893,29888,29980,29387,28895,30021,30072,28312,26944,25264,24195,22717,21547,20844,20768,21611,21678,22350,23811,25736,27358,27472,27508,26664,25431,23903,24040,25475,28605],
  };
  const MAE120 = { naif: 920, mlp: 1786, rnn: 3080, lstm: 406, gru: 291 };
  const CURVES = { mlp: { train: [0.04689, 0.01373, 0.01105, 0.01113, 0.01681], val: [0.02556, 0.03635, 0.01681, 0.02271, 0.03911] }, rnn: { train: [0.0628, 0.04526, 0.84675], val: [0.04216, 0.0427, 0.03963] }, lstm: { train: [0.00731, 0.00282, 0.00255], val: [0.00309, 0.00152, 0.00121] }, best: { train: [0.01215, 0.00439, 0.003, 0.00218, 0.0019, 0.00177, 0.00173, 0.00164, 0.00158, 0.00158, 0.00147, 0.00143, 0.00144, 0.00139, 0.00137], val: [0.00255, 0.00123, 0.00133, 0.0011, 0.00109, 0.0013, 0.00125, 0.0009, 0.00112, 0.00102, 0.00088, 0.0008, 0.00085, 0.001, 0.00066] } };
  const WIN50 = [29171, 26665, 25024, 23745, 22880, 22507, 22469, 22878, 24558, 27099, 29744, 31100, 31761, 32124, 32505, 32266, 31282, 30571, 30269, 30095, 29699, 29577, 29961, 30553];
  const R2B = [0.978, 0.985, 0.973, 0.895, 0.966, 0.975, 0.904, 0.951];
  const days120 = [[0, 'dim 18 h'], [6, 'lun'], [30, 'mar'], [54, 'mer'], [78, 'jeu'], [102, 'ven']];
  const predFig = (keys, cap) => multi(keys.map(k => ({ name: { reel: 'réel', naif: 'naïf (t − 1)', mlp: 'MLP', rnn: 'RNN', lstm: 'LSTM', gru: 'GRU optimisé' }[k], ys: P[k], c: COL[k], wd: k === 'reel' ? 2.6 : 1.6, dash: k === 'naif' ? '4 3' : '' })), { ymin: 19000, ymax: 34000, yticks: [20000, 25000, 30000], xlab: days120, xname: 'heures du test (à partir du dimanche 27 mai 2018, 18 h UTC)', cap });
  const fmtL = v => String(v).replace('.', ',');

  // ----- insertion dans une fiche : avant le bloc « Pièges » (ou avant/après une ancre)
  const before = (sec, anchor, html) => { const s = C.sections[sec], k = s.fiche.indexOf(anchor); if (k < 0) throw new Error(`tp1-pas : ancre introuvable dans ${sec} : ${anchor}`); s.fiche = s.fiche.slice(0, k) + html + s.fiche.slice(k); };
  const TRAPS = '<div class="traps">';
  const pasHead = t => `<h4>${t}</h4>`;

  // =====================================================================
  // NOUVELLE NOTION : la boîte à outils
  // =====================================================================
  const figDf = fig('0 0 470 230', arrowDef('adf') + (() => {
    const cols = ['total load actual', 'temp_Madrid', 'hour'], rows = [['2016-03-07 08:00', '23 921', '9,8', '8'], ['2016-03-07 09:00', '25 540', '11,3', '9'], ['2016-03-07 10:00', '26 491', '12,9', '10']];
    let s = box(20, 40, 130, 26, 'b3', 4) + T(85, 57, 'time (index)', 's b');
    cols.forEach((c, j) => { s += box(150 + j * 100, 40, 100, 26, 'b1', 4) + T(200 + j * 100, 57, c, 's b'); });
    rows.forEach((r, i) => { s += box(20, 66 + i * 26, 130, 26, 'bx', 0) + T(85, 83 + i * 26, r[0], 's'); r.slice(1).forEach((v, j) => { s += box(150 + j * 100, 66 + i * 26, 100, 26, j === 0 && i === 1 ? 'b2' : 'bx', 0) + T(200 + j * 100, 83 + i * 26, v, 's'); }); });
    s += T(200, 28, 'colonnes : dataset.columns', 's t1') + arr(85, 170, 85, 148, 'adf') + T(85, 186, 'l’index : dataset.index', 's mut');
    s += arr(300, 170, 225, 120, 'adf') + T(330, 186, 'une case : dataset.loc[date, colonne]', 's mut') + T(235, 214, '.values : les nombres seuls (tableau numpy)', 's mut');
    return s;
  })(), 'Un DataFrame pandas : un index (ici les dates), des colonnes nommées, des valeurs. Données réelles du lundi 7 mars 2016.');

  const figCube = fig('0 0 470 250', (() => {
    let s = '';
    for (let k = 4; k >= 0; k--) { const o = k * 14; s += `<rect x="${60 + o}" y="${40 - o}" width="190" height="150" rx="4" class="${k ? 'bx' : 'b1'}" opacity="${k ? 0.75 : 1}"/>`; }
    s += `<rect x="60" y="${40 + 150 - 7}" width="190" height="7" class="f2"/><rect x="${60 + 190 - 8}" y="40" width="8" height="150" class="f3" opacity=".9"/>`;
    s += T(155, 120, 'X[0] : une fenêtre', 's b') + T(155, 136, '24 heures × 57 variables', 's');
    s += T(155, 210, 'axe 1 : 24 pas de temps (lignes)', 's mut') + T(155, 226, 'axe 2 : 57 variables (colonnes)', 's mut') + T(190, 14, 'axe 0 : N = 24 520 fenêtres', 's mut');
    s += T(275, 110, 'X[0, -1] (en bas, orange) :', 's', 'start') + T(275, 126, 'la dernière heure de la fenêtre,', 's', 'start') + T(275, 142, 'ses 57 valeurs', 's', 'start');
    s += T(275, 64, 'X[0, :, 56] (à droite) :', 's', 'start') + T(275, 80, 'la charge sur les 24 heures', 's', 'start');
    s += T(275, 176, 'X[:, -1, 56] : la charge de la', 's', 'start') + T(275, 192, 'dernière heure de CHAQUE fenêtre', 's', 'start') + T(275, 208, '→ forme (24 520,)', 's t2', 'start');
    return s;
  })(), 'X_train est un cube numpy de forme (24 520, 24, 57). Chaque indice choisit une tranche ; « : » garde tout l’axe, -1 prend le dernier élément.');

  const figOps = fig('0 0 470 220', arrowDef('aops') + [
    ['(32, 24, 57)', 'x.permute(0, 2, 1)', '(32, 57, 24)', 'échange les axes 1 et 2 (Conv1d)'],
    ['(32, 1)', 'y.squeeze()', '(32,)', 'retire les axes de taille 1'],
    ['(1, 32, 256)', 'h_n.squeeze(0)', '(32, 256)', 'retire seulement l’axe 0'],
    ['(32, 24, 57)', 'nn.Flatten()', '(32, 1368)', 'aplatit tout sauf le lot'],
    ['(32, 24, 256)', 'out[:, -1]', '(32, 256)', 'garde le dernier pas de temps'],
  ].map(([a, op, b, e], k) => { const y = 10 + k * 42; return `${box(6, y, 104, 26, 'b1', 5)}${T(58, y + 17, a, 's b')}${arr(114, y + 13, 150, y + 13, 'aops')}${T(232, y + 12, op, 's b')}${T(232, y + 26, e, 's mut')}${arr(312, y + 13, 346, y + 13, 'aops')}${box(350, y, 112, 26, 'b2', 5)}${T(406, y + 17, b, 's b')}`; }).join(''),
    'Les cinq opérations de forme du TP. Une erreur de forme est la première cause de plantage : écris la forme en commentaire après chaque ligne.');

  const figModule = fig('0 0 470 200', arrowDef('amod') + `${box(10, 10, 220, 180, 'bx', 10)}${T(120, 30, 'class MonModele(nn.Module)', 's b')}
${box(24, 44, 192, 58, 'b1', 6)}${T(120, 62, '__init__ : on DÉCLARE les couches', 's b')}${T(120, 78, 'self.fc1 = nn.Linear(…)', 's')}${T(120, 93, '(elles contiennent les poids)', 's mut')}
${box(24, 116, 192, 58, 'b2', 6)}${T(120, 134, 'forward(x) : on les ENCHAÎNE', 's b')}${T(120, 150, 'x = self.fc1(x) ; return x', 's')}${T(120, 165, '(le chemin des données)', 's mut')}
${arr(232, 145, 268, 145, 'amod')}${box(270, 120, 190, 50, 'b3', 6)}${T(365, 140, 'model(x) appelle forward(x)', 's b')}${T(365, 156, 'ne jamais appeler forward à la main', 's mut')}
${arr(232, 72, 268, 72, 'amod')}${box(270, 46, 190, 50, 'b3', 6)}${T(365, 66, 'model.parameters()', 's b')}${T(365, 82, 'tous les poids → l’optimiseur', 's mut')}`,
    'Anatomie d’un nn.Module : tous les modèles du TP (MLP, CNN, RNN, LSTM, GRU) suivent ce plan.');

  C.sections['tp1-outils'] = {
    id: 'tp1-outils', ch: 'tp1', title: 'Boîte à outils : pandas, numpy et PyTorch pour lire le code du TP', slides: 'prérequis · tout le notebook',
    summary: 'Les gestes qui reviennent dans toutes les cellules : un DataFrame (index, colonnes, .loc, .iloc, .values, .dt, f-strings), un tableau numpy à 3 axes (N, 24, 57) et ses tranches, les tenseurs PyTorch et leurs changements de forme (permute, squeeze, flatten), et l’anatomie d’un nn.Module (__init__ déclare, forward enchaîne).',
    fiche: R`
${dl.why(R`<p>Le notebook mélange quatre outils : <b>pandas</b> (le tableau de données), <b>numpy</b> (les calculs sur tableaux), <b>scikit-learn</b> (la normalisation, les métriques) et <b>PyTorch</b> (les réseaux). Si un geste de base t’échappe, chaque cellule devient opaque. Cette fiche explique ces gestes une fois pour toutes, avec de vraies sorties du TP, pour que tu lises le reste ligne par ligne sans aide.</p>`)}
<h4>1. pandas : le DataFrame</h4>
${figDf}
${walk({ id: 'tp1-pandas', title: 'Les gestes pandas du TP', steps: [
  ['Lire un CSV et regarder', R`import pandas as pd                     # convention : pd
dataset = pd.read_csv("dataset_forecasting_elect_demands.csv")
print(dataset.shape)                    # (lignes, colonnes)
dataset.head()                          # les 5 premières lignes`, R`<code>read_csv</code> lit le fichier texte et devine le type de chaque colonne (nombres → float64 ; dates → texte, type « object »). <code>shape</code> est un attribut (pas de parenthèses), <code>head()</code> une méthode.`, R`(35064, 50)`],
  ['Une colonne, plusieurs colonnes', R`charge = dataset['total load actual']               # UNE colonne : une Series
deux = dataset[['total load actual', 'hour']]        # une LISTE de colonnes : un DataFrame
dataset['hour'] = dataset['time'].dt.hour            # créer une colonne = lui affecter des valeurs`, R`Simple crochet + un nom → une <b>Series</b> (une colonne avec son index). Double crochet → une liste de noms → un <b>DataFrame</b>. Affecter à un nom qui n’existe pas crée la colonne ; à un nom existant, la remplace (c’est ce que fait la conversion en °C).`],
  ['Boucle et f-string', R`cities = ['Barcelona', 'Bilbao', 'Madrid', 'Seville', 'Valencia']
for city in cities:
    print(f"temp_{city}")         # f"…{variable}…" insère la valeur dans le texte`, R`Le <code>f</code> devant les guillemets fait remplacer <code>{city}</code> par la valeur de <code>city</code> : la boucle fabrique les noms de colonnes <code>temp_Barcelona</code>, <code>temp_Bilbao</code>… et traite les 5 villes avec une seule ligne de code.`, R`temp_Barcelona
temp_Bilbao
temp_Madrid
temp_Seville
temp_Valencia`],
  ['Choisir des lignes : .loc (par étiquette) et .iloc (par position)', R`dataset = dataset.set_index("time")
dataset.loc['2016-03-07 08:00':'2016-03-07 10:00', ['total load actual', 'hour']]
train = dataset.iloc[:28051]          # les 28 051 premières lignes`, R`<code>.loc[lignes, colonnes]</code> utilise les <b>étiquettes</b> : avec un index de dates, on découpe par date (les deux bornes sont incluses). <code>.iloc</code> utilise les <b>positions</b> 0, 1, 2… (borne de fin exclue, comme en Python). La partie 4 découpe avec <code>iloc</code>, la partie 3 trace avec <code>loc</code>.`, R`                           total load actual  hour
time
2016-03-07 08:00:00+00:00            23921.0     8
2016-03-07 09:00:00+00:00            25540.0     9
2016-03-07 10:00:00+00:00            26491.0    10`],
  ['Passer à numpy', R`X = dataset[dataset.columns.drop('total load actual')].values
y = dataset['total load actual'].values
print(type(X).__name__, X.shape, X.dtype)
print(y.shape, '->', y.reshape(-1, 1).shape)`, R`<code>columns.drop(nom)</code> = la liste des colonnes sans la cible ; <code>.values</code> jette l’index et les noms et rend un <b>tableau numpy</b> (ce que veulent scikit-learn et PyTorch). <code>reshape(-1, 1)</code> transforme un vecteur en une colonne : « -1 » veut dire « calcule toi-même cette taille ».`, R`ndarray (35064, 56) float64
(35064,) -> (35064, 1)`],
] })}
<h4>2. numpy : les tableaux à plusieurs axes</h4>
${figCube}
${walk({ id: 'tp1-numpy', title: 'Indexer un tableau à 3 axes', steps: [
  ['Un petit cube pour comprendre', R`import numpy as np
a = np.arange(24).reshape(2, 3, 4)    # 2 « fenêtres » de 3 « heures » × 4 « variables »
print('a.shape =', a.shape)
print('a[:, -1] =', a[:, -1].tolist())        # dernière heure de chaque fenêtre
print('a[:, -1, 3] =', a[:, -1, 3].tolist())  # dernière heure, variable 3`, R`Un indice par axe, séparés par des virgules. <code>:</code> garde tout l’axe, <code>-1</code> prend le dernier élément, un nombre choisit une position. Chaque indice « nombre » fait disparaître un axe : <code>a[:, -1]</code> passe de (2, 3, 4) à (2, 4). C’est exactement <code>x[:, -1]</code> du LSTM et <code>dataset_norm[:, -1]</code> de la partie 5.`, R`a.shape = (2, 3, 4)
a[:, -1] = [[8, 9, 10, 11], [20, 21, 22, 23]]
a[:, -1, 3] = [11, 23]`],
  ['Coller des colonnes', R`dataset_norm = np.concatenate((X_norm, y_norm), axis=1)   # (35064, 56) + (35064, 1) -> (35064, 57)`, R`<code>axis=1</code> colle côte à côte (on ajoute des colonnes) ; <code>axis=0</code> empilerait les lignes. Les tailles des autres axes doivent être égales (35 064 lignes des deux côtés) : c’est pour ça que <code>y</code> a été mis en (35064, 1).`],
  ['Prendre plusieurs lignes d’un coup', R`indices = range(i - 24, i)          # 24 positions : i-24, …, i-1
fenetre = dataset_norm[indices]     # forme (24, 57)`, R`On peut indexer un tableau numpy avec une liste (ou un <code>range</code>) de positions : on récupère ces lignes, dans cet ordre. C’est le cœur de <code>multivariate_data</code>. <code>range(a, b)</code> s’arrête <b>avant</b> b.`],
] })}
<h4>3. PyTorch : tenseurs, formes et modules</h4>
${figOps}
${walk({ id: 'tp1-torch', title: 'Les gestes PyTorch du TP', steps: [
  ['Tenseurs et formes', R`import torch
x = torch.zeros(32, 24, 57)              # un lot : 32 fenêtres de 24 h × 57 variables
print(x.shape)
print(x.permute(0, 2, 1).shape)          # Conv1d veut (lot, canaux, temps)
print(torch.zeros(32, 1).squeeze().shape)
print(torch.zeros(1, 32, 256).squeeze(0).shape)
print(x.flatten(1).shape)                # ce que fait nn.Flatten()`, R`Un tenseur est un tableau numpy qui sait aller sur GPU et calculer ses gradients. Par convention, l’axe 0 est toujours le <b>lot</b> (batch). <code>permute</code> réordonne les axes sans changer les nombres ; <code>squeeze</code> retire les axes de taille 1.`, R`torch.Size([32, 24, 57])
torch.Size([32, 57, 24])
torch.Size([32])
torch.Size([32, 256])
torch.Size([32, 1368])`],
  ['Le piège de la diffusion (broadcasting)', R`y_pred = torch.zeros(32, 1)     # sortie du réseau
y_vrai = torch.zeros(32)        # cible du DataLoader
print((y_pred - y_vrai).shape)`, R`Quand deux formes diffèrent, PyTorch « étire » les axes de taille 1 : (32, 1) − (32,) donne une matrice (32, 32) où chaque prédiction est comparée aux 32 cibles. La MSE calculée est fausse, sans erreur. D’où le <code>.squeeze()</code> de <code>training_step</code>.`, R`torch.Size([32, 32])`],
  ['Un module : des couches qui portent des poids', R`import torch.nn as nn
lin = nn.Linear(4, 2)                                  # 4 entrées -> 2 sorties
print(lin)
print([tuple(p.shape) for p in lin.parameters()])      # poids (2, 4) et biais (2,)
print(sum(p.numel() for p in lin.parameters()), 'paramètres')`, R`<code>nn.Linear(n_in, n_out)</code> calcule $y=Wx+b$ avec $W$ de forme (n_out, n_in) : $4\times2+2=10$ paramètres. <code>parameters()</code> liste tous les poids d’un module, et ceux de ses sous-modules : c’est ce qu’on donne à l’optimiseur (<code>Adam(self.parameters())</code>).`, R`Linear(in_features=4, out_features=2, bias=True)
[(2, 4), (2,)]
10 paramètres`],
  ['Écrire son propre modèle', R`class MonModele(nn.Module):
    def __init__(self):
        super().__init__()                 # OBLIGATOIRE : initialise la mécanique de nn.Module
        self.fc1 = nn.Linear(57, 16)       # déclarer = créer les couches (et leurs poids)
        self.relu = nn.ReLU()
        self.fc2 = nn.Linear(16, 1)
    def forward(self, x):                  # le chemin des données
        x = self.fc1(x)
        x = self.relu(x)
        return self.fc2(x)

model = MonModele()
sortie = model(torch.zeros(8, 57))         # appelle forward : forme (8, 1)`, R`Toujours deux méthodes : <code>__init__</code> crée les couches (les attributs <code>self.…</code> sont enregistrés comme sous-modules, leurs poids deviennent des paramètres) ; <code>forward</code> dit dans quel ordre les appliquer. <code>super().__init__()</code> en premier, sinon PyTorch refuse d’enregistrer les couches. On appelle <code>model(x)</code>, jamais <code>model.forward(x)</code> (l’appel déclenche aussi des mécanismes internes).`],
  ['Entraînement, évaluation, sortie du graphe', R`model.train()            # mode entraînement : dropout actif
model.eval()             # mode évaluation : dropout coupé
with torch.no_grad():    # pas de calcul de gradient (plus rapide, moins de mémoire)
    p = model(x)
p.detach().cpu().numpy() # tenseur -> numpy (hors graphe, sur le CPU)`, R`Lightning bascule tout seul entre <code>train()</code> et <code>eval()</code>. Pour passer un tenseur à numpy ou scikit-learn, il faut le <b>détacher</b> du graphe de calcul (<code>detach</code>), le ramener du GPU (<code>cpu</code>), puis le convertir (<code>numpy</code>) : c’est la première ligne de chaque <code>custom_…</code> métrique.`, R`tensor([1.0000, 0.5000], grad_fn=<MulBackward0>)
[1.  0.5]`],
] })}
${figModule}
${dl.table(['Bibliothèque', 'Dans le TP', 'Rôle'], [
  ['pandas (pd)', 'read_csv, to_datetime, .dt, set_index, describe, rolling, corr', 'le tableau de données'],
  ['numpy (np)', 'reshape, concatenate, array, indexation', 'les calculs sur tableaux'],
  ['scikit-learn', 'MinMaxScaler, mean_absolute_error, r2_score', 'normalisation et métriques'],
  ['seaborn (sns), matplotlib (plt), plotly (px)', 'displot, heatmap, plot, line', 'les graphiques (plotly : interactifs)'],
  ['PyTorch (torch, nn)', 'tensor, Dataset, DataLoader, Linear, Conv1d, RNN, LSTM, GRU', 'les réseaux'],
  ['PyTorch Lightning', 'LightningModule, Trainer, CSVLogger, ModelCheckpoint', 'la boucle d’entraînement'],
  ['torchinfo', 'summary', 'le tableau des couches et des paramètres'],
  ['PyCaret, tsCaptum', 'setup, compare_models ; Feature_Ablation', 'ML automatisé ; explicabilité'],
])}
${dl.traps([R`<code>dataset['a', 'b']</code> au lieu de <code>dataset[['a', 'b']]</code> : KeyError (pandas cherche une colonne nommée par le couple).`, R`Oublier <code>super().__init__()</code> dans un nn.Module : « cannot assign module before Module.__init__() call ».`, R`Comparer des formes (32, 1) et (32,) : diffusion silencieuse en (32, 32).`, R`<code>.numpy()</code> sur un tenseur qui demande un gradient ou qui est sur GPU : erreur ; faire <code>.detach().cpu().numpy()</code>.`, R`<code>.loc</code> inclut la borne de fin, <code>.iloc</code> et <code>range</code> l’excluent.`])}
${dl.recap([R`DataFrame : index + colonnes ; <code>df['c']</code> Series, <code>df[['a','b']]</code> DataFrame ; <code>.loc</code> étiquettes, <code>.iloc</code> positions ; <code>.values</code> → numpy.`, R`numpy : un indice par axe ; <code>:</code> tout, <code>-1</code> le dernier ; un nombre retire l’axe.`, R`PyTorch : axe 0 = lot ; permute, squeeze, flatten ; nn.Module = __init__ (déclarer) + forward (enchaîner) ; detach().cpu().numpy().`])}`,
  };
  CH.sections.unshift('tp1-outils');
  C.order.splice(C.order.indexOf('tp1-donnees'), 0, 'tp1-outils');
  CH.sections.forEach((id, k) => { C.sections[id].num = k + 1; });
  // Étiquettes courtes pour la barre de navigation des fiches
  Object.entries({ 'tp1-outils': 'Boîte à outils', 'tp1-donnees': 'Données · parties 1-2', 'tp1-explo': 'Visualiser · 3', 'tp1-ml': 'PyCaret · 4', 'tp1-fenetres': 'Fenêtres · 5', 'tp1-lightning': 'Lightning · 5', 'tp1-mlpcnn': 'MLP et CNN · 6-7', 'tp1-rnn': 'RNN, LSTM, GRU · 8-9', 'tp1-eval': 'Comparer · 10, 12', 'tp1-xai': 'Interpréter · 11' })
    .forEach(([id, t]) => { if (C.sections[id]) C.sections[id].nav = t; });
  CH.lab.checklist.unshift({ id: 'tp1-o0', group: 'Avant la séance', title: 'Lire la boîte à outils : pandas, numpy, PyTorch', hint: 'Index et colonnes, tranches X[:, -1], permute / squeeze, nn.Module (__init__ + forward).', sec: 'tp1-outils' });

  // =====================================================================
  // PARTIES 1-2 : chargement
  // =====================================================================
  before('tp1-donnees', '<h4>Partie 2 : prétraiter</h4>', `${pasHead('Partie 1, cellule par cellule')}
${walk({ id: 'tp1-partie1', title: 'Installer, importer, charger, inspecter (1.1 à 1.5)', steps: [
  ['Installer (cellule 0)', R`%pip install "pycaret-core==3.5.0"
%pip install "tsCaptum" "numba==0.63.*" "numpy==2.3.*"`, R`<code>%pip</code> installe dans l’environnement du notebook (Colab n’a ni PyCaret ni tsCaptum). Les versions sont <b>figées</b> (<code>==3.5.0</code>, <code>.*</code> = n’importe quel correctif) pour que tout le monde ait le même code. Changer numpy pendant que Python tourne peut casser les imports : si une erreur numpy apparaît, <b>Exécution › Redémarrer la session</b>, puis relancer à partir des imports.`],
  ['Importer (1.1)', R`import pandas as pd
import pycaret
import numpy as np
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics import mean_absolute_error, r2_score, mean_absolute_percentage_error
import plotly.express as px
import seaborn as sns
import matplotlib.pyplot as plt
LOG_DIR = "logs/"`, R`${fns([['import pandas as pd', 'tableaux de données (DataFrame), dates, statistiques'], ['import numpy as np', 'tableaux de nombres et calculs vectorisés'], ['MinMaxScaler', 'met chaque variable entre 0 et 1 (partie 3 pour tracer, partie 5 pour les réseaux)'], ['mean_absolute_error, r2_score, …', 'les métriques, calculées sur des tableaux numpy'], ['plotly.express as px', 'graphiques interactifs (zoom, survol) : courbes de la partie 3'], ['seaborn as sns', 'graphiques statistiques : densité (displot), carte de chaleur (heatmap)'], ['matplotlib.pyplot as plt', 'la base des graphiques (utilisée par seaborn et par les fonctions fournies)'], ['LOG_DIR = "logs/"', 'dossier où CSVLogger écrira les métriques ; lu par plot_metrics']])}<p>Les imports <code>LabelEncoder</code>, <code>Pipeline</code>, <code>plot_acf</code>, <code>adfuller</code>… de la cellule d’origine ne servent pas dans le TP : ils sont là « au cas où ».</p>`],
  ['Télécharger et charger (1.2)', R`!wget -q -O dataset_forecasting_elect_demands.csv "https://nextcloud.ig.umons.ac.be/s/xLL9pLgyeCyTrYn/download/dataset_forecasting_elect_demands.csv"
dataset = pd.read_csv("dataset_forecasting_elect_demands.csv")
dataset.iloc[:3, :4]`, R`<code>!</code> lance une commande du système (Linux sur Colab) : <code>wget</code> télécharge, <code>-q</code> sans bavardage, <code>-O nom</code> enregistre sous ce nom. Ensuite le fichier est lu. Les températures sont en kelvins (281,6 K ≈ 8,5 °C).`, R`                        time  total load actual  \
0  2014-12-31 23:00:00+00:00            25385.0
1  2015-01-01 00:00:00+00:00            24382.0
2  2015-01-01 01:00:00+00:00            22734.0

   temp_Barcelona  temp_min_Barcelona
0         281.625             281.625
1         281.625             281.625
2         281.286             281.286`],
  ['Convertir le temps, chercher les trous (1.3)', R`print(dataset["time"].dtype)                 # avant : du texte
dataset["time"] = pd.to_datetime(dataset["time"])
print(dataset["time"].dtype)                 # après : une vraie date (UTC)
dataset.isna().sum()                         # nombre de valeurs manquantes par colonne`, R`<code>to_datetime</code> lit le texte <code>'2014-12-31 23:00:00+00:00'</code> et le comprend comme une date avec fuseau (+00:00 = UTC). <code>isna()</code> rend un tableau de vrai/faux (vrai = case vide) ; <code>.sum()</code> compte les vrais de chaque colonne : partout 0.`, R`object
datetime64[ns, UTC]
time                  0
total load actual     0
temp_Barcelona        0
temp_min_Barcelona    0
...                        (0 pour les 50 colonnes)`],
  ['Forme et premières lignes (1.4-1.5)', R`print(dataset.shape)
dataset.head()`, R`35 064 lignes = 35 064 heures, 50 colonnes. <code>head()</code> sert à vérifier d’un coup d’œil que la lecture s’est bien passée (noms de colonnes, ordres de grandeur, unités).`, R`(35064, 50)`],
] })}`);
  before('tp1-donnees', '<h4>Question 1 : que remarques-tu sur la forme ?</h4>', `${walk({ id: 'tp1-verif2', title: 'Vérifier le prétraitement (bonne habitude)', steps: [
  ['Les nouvelles colonnes de temps', R`dataset[['time', 'hour', 'weekday', 'month']].head(3)`, R`Première ligne : 23 h UTC le mercredi 31 décembre (weekday 2 = mercredi), puis 0 h le jeudi 1er janvier. Toujours vérifier une transformation sur quelques lignes.`, R`                       time  hour  weekday  month
0 2014-12-31 23:00:00+00:00    23        2     12
1 2015-01-01 00:00:00+00:00     0        3      1
2 2015-01-01 01:00:00+00:00     1        3      1`],
  ['La conversion en °C', R`print(dataset["temp_Madrid"].iloc[0])     # après la cellule 2.2`, R`Madrid, la nuit du réveillon 2014 : 267,32 K, soit −5,82 °C. Une valeur plausible confirme que la soustraction a été faite <b>une seule</b> fois.`, R`temp_Madrid, 1re heure : 267.32 K  ->  -5.82 °C`],
] })}`);

  // =====================================================================
  // PARTIE 3 : visualisation
  // =====================================================================
  before('tp1-explo', '<h4>Instructions 3.2 à 3.4 et question 3', multi([{ name: 'charge horaire', ys: WEEK_LOAD, c: COL.lstm, wd: 1.4 }, { name: 'MA24 (moyenne des 24 dernières heures)', ys: WEEK_MA, c: COL.mlp, wd: 2.4 }], { ymin: 20000, ymax: 37500, yticks: [20000, 25000, 30000, 35000], xlab: [[12, 'lun 7'], [36, 'mar'], [60, 'mer'], [84, 'jeu'], [108, 'ven'], [132, 'sam'], [156, 'dim 13']], xname: 'heures UTC, semaine du 7 au 13 mars 2016', cap: 'Exécution réelle : une semaine de charge. Chaque jour, un creux la nuit et deux bosses (midi, soir) ; le week-end plus bas. La MA24 efface le cycle du jour et ne garde que la tendance.' }));
  before('tp1-explo', '<h4>Instructions 3.5 à 3.7 et question 4', `${multi([{ name: 'charge moyenne d’un jour de semaine (MW)', ys: UDAY.load, c: COL.mlp, wd: 2.4, dots: true }], { ymin: 28000, ymax: 31200, yticks: [28000, 29000, 30000, 31000], xlab: UDAY.t.map((t, i) => [i, `${t} °C`]).filter((_, i) => i % 2 === 0), xname: 'température moyenne du jour (5 villes), par classes de 2 °C', cap: 'Exécution réelle (moyennes journalières, lundi-vendredi, 2015-2018) : un U net. Minimum vers 16 °C (28 294 MW) ; +1 700 MW à 4-6 °C, +2 600 MW à 26 °C. Pourtant la corrélation de Pearson entre ces deux grandeurs vaut −0,035.' })}
<p><b>Pourquoi des moyennes par jour ?</b> Avec les valeurs horaires, les heures les plus froides sont surtout des heures de <b>nuit</b>, où l’on consomme peu de toute façon : l’effet « nuit » masque l’effet « froid ». En faisant la moyenne de chaque jour (et en retirant les week-ends), on compare des journées entre elles et le U apparaît. C’est un exemple de <b>variable de confusion</b> (l’heure agit à la fois sur la température et sur la charge).</p>`);
  before('tp1-explo', TRAPS, `${pasHead('Partie 3, cellule par cellule')}
${walk({ id: 'tp1-partie3', title: 'Visualiser, lisser, mettre à l’échelle, corréler (3.1 à 3.7)', steps: [
  ['Distribution de la cible (3.1)', R`sns.displot(dataset["total load actual"], kind="kde")
plt.title("Distribution de la consommation horaire (MW)")
plt.show()
print(dataset["total load actual"].describe())`, R`${fns([['sns.displot(série, kind="kde")', 'trace une <b>densité</b> lissée (kernel density estimate) : un histogramme « adouci ». kind="hist" donnerait les barres.'], ['plt.title / plt.show()', 'titre puis affichage de la figure'], ['describe()', 'nombre, moyenne, écart-type, minimum, quartiles (25 %, 50 % = médiane, 75 %), maximum']])}`, R`count    35064.0
mean     28698.3
std       4575.8
min      18041.0
25%      24807.0
50%      28902.0
75%      32194.2
max      41015.0`],
  ['Les températures (3.2)', R`dataset[[f"temp_{city}" for city in ['Barcelona', 'Bilbao', 'Madrid', 'Seville', 'Valencia']]].describe()`, R`La liste entre crochets est une <b>compréhension de liste</b> : elle fabrique les 5 noms <code>temp_…</code> ; les doubles crochets sélectionnent ces 5 colonnes ; <code>describe()</code> les résume. Extrait :`, R`       temp_Madrid  temp_Seville
mean         15.13         20.02
std           9.33          8.08
min          -9.02         -2.10
max          40.18         42.45`],
  ['Courbes interactives (3.3)', R`fig = px.line(dataset, x=dataset.index,
              y=[f"temp_{city}" for city in ['Barcelona', 'Bilbao', 'Madrid', 'Seville', 'Valencia']],
              template='plotly_dark')
fig.show()`, R`${fns([['px.line(df, x=…, y=[…])', 'une courbe par colonne de la liste y, en fonction de x (ici l’index : le temps)'], ['template="plotly_dark"', 'fond sombre (simple choix de style)'], ['fig.show()', 'affiche un graphique interactif : zoom à la souris, double-clic pour revenir, survol pour lire les valeurs']])}<p>35 064 points × 5 courbes : c’est lourd. Pour y voir quelque chose, zoome sur quelques semaines.</p>`],
  ['Moyenne glissante (3.4)', R`df_viz = dataset.copy()                     # une copie : on ne touche pas à dataset
df_viz["MA24"] = df_viz["total load actual"].rolling(24).mean()
df_viz[["total load actual", "MA24"]].iloc[21:26]`, R`<code>rolling(24)</code> fait glisser une fenêtre de 24 valeurs ; <code>.mean()</code> en fait la moyenne à chaque position. La valeur à 22 h le 1er janvier est la moyenne des heures 23 h (veille) à 22 h. <code>copy()</code> évite que MA24 s’ajoute à <code>dataset</code> et finisse dans les modèles (ce serait une fuite).`, R`                           total load actual     MA24
2015-01-01 20:00:00+00:00            29571.0      NaN
2015-01-01 21:00:00+00:00            29031.0      NaN
2015-01-01 22:00:00+00:00            26798.0  23896.8
2015-01-01 23:00:00+00:00            27070.0  23967.0
2015-01-02 00:00:00+00:00            24935.0  23990.0`],
  ['Tracer une période (3.4)', R`periode = df_viz.loc['2016-01-01 00:00:00':'2019-01-01 23:59:59']
fig = px.line(periode, x=periode.index, y=["total load actual", "MA24"], template='plotly_dark')
fig.show()`, R`<code>.loc</code> avec deux dates découpe par période (index de dates). La charge brute oscille trop pour qu’on voie les saisons ; la MA24 les montre.`],
  ['Mettre à l’échelle pour comparer (3.5)', R`scaler = MinMaxScaler()
columns = [f"temp_{city}" for city in ['Barcelona', 'Bilbao', 'Madrid', 'Seville', 'Valencia']] + ["MA24", "total load actual"]
scaled_features = df_viz[columns].copy()
scaled_features[columns] = scaler.fit_transform(df_viz[columns])`, R`${fns([['MinMaxScaler()', 'crée l’objet (rien n’est encore calculé)'], ['fit_transform(tableau)', 'fit : apprend le min et le max de chaque colonne ; transform : applique (x − min) / (max − min). Les deux d’un coup.'], ['liste + liste', 'concatène les listes : 5 températures + MA24 + la charge = 7 colonnes']])}<p>Ici le scaler est ajusté sur tout le fichier : c’est sans conséquence, on ne fait que <b>dessiner</b>. Pour les modèles (partie 5), il le sera sur le train seulement.</p>`],
  ['Corrélations et carte de chaleur (3.6)', R`corr = df_viz.corr(method="pearson")      # matrice 58 × 58
plt.figure(figsize=(20, 16))
sns.heatmap(corr, cmap="coolwarm", center=0)
plt.show()`, R`${fns([['df.corr(method="pearson")', 'la corrélation de chaque colonne avec chaque autre : une matrice carrée symétrique, 1 sur la diagonale'], ['plt.figure(figsize=(20, 16))', 'une grande figure (en pouces) : sinon 58 noms de colonnes sont illisibles'], ['sns.heatmap(…, cmap="coolwarm", center=0)', 'une case colorée par valeur : rouge positif, bleu négatif, blanc = 0 grâce à center=0']])}<p>Les blocs rouges le long de la diagonale : les variables d’une même famille (temp, temp_min, temp_max des villes) sont très corrélées entre elles.</p>`],
  ['Classer par corrélation avec la cible (3.7)', R`df_viz.corr()['total load actual'].sort_values(ascending=False)`, R`On garde une seule colonne de la matrice (la corrélation de chaque variable avec la charge), puis on trie du plus positif au plus négatif. La première ligne vaut toujours 1 (la cible avec elle-même).`, R`total load actual    1.000
MA24                 0.479
hour                 0.396
temp_min_Valencia    0.235
temp_Valencia        0.221
...
humidity_Bilbao     -0.268
humidity_Seville    -0.283
humidity_Barcelona  -0.301
humidity_Valencia   -0.315`],
] })}`);

  // =====================================================================
  // PARTIE 4 : PyCaret et retards
  // =====================================================================
  const figCv = fig('0 0 440 170', `${[0, 1, 2, 3, 4].map(f => `${[0, 1, 2, 3, 4].map(k => box(70 + k * 60, 10 + f * 26, 58, 20, k === f ? 'b2' : 'b1', 3)).join('')}${T(62, 25 + f * 26, `modèle ${f + 1}`, 's', 'end')}`).join('')}${box(372, 10, 60, 124, 'b3', 3)}${T(402, 70, 'test', 's b')}${T(402, 86, '20 %', 's')}${T(205, 158, 'train (80 %) découpé en 5 plis : orange = validation du pli, bleu = entraînement', 's mut')}`, 'fold=5 : chaque modèle candidat est entraîné 5 fois ; le score affiché par compare_models est la moyenne des 5 validations. Le test n’est utilisé qu’à la fin.');
  before('tp1-ml', '<h4>Question 5 : y a-t-il un jeu de validation ?</h4>', figCv);
  before('tp1-ml', TRAPS, `${pasHead('Pour aller plus loin : donner l’historique à un modèle tabulaire')}
${walk({ id: 'tp1-retards', title: 'Créer des colonnes de retard avec shift', steps: [
  ['L’idée', R`charge = dataset['total load actual']
retards = pd.DataFrame({
    'load_t-1':   charge.shift(1),     # la valeur de l'heure précédente, sur la même ligne
    'load_t-24':  charge.shift(24),    # la même heure la veille
    'load_t-168': charge.shift(168),   # la même heure la semaine précédente
})`, R`<code>shift(k)</code> décale une colonne de k lignes vers le bas : sur la ligne de l’heure $t$, on lit la valeur de l’heure $t-k$. Les k premières lignes deviennent NaN (pas de passé) : on les retire avec <code>dropna()</code> ou <code>iloc[168:]</code>.`],
  ['Entraîner et comparer', R`from sklearn.ensemble import HistGradientBoostingRegressor
X_lag = dataset.drop(columns='total load actual').join(retards).iloc[168:]
y_lag = dataset['total load actual'].iloc[168:]
n = int(len(dataset) * 0.8) - 168
modele = HistGradientBoostingRegressor(random_state=0).fit(X_lag.iloc[:n], y_lag.iloc[:n])
pred = modele.predict(X_lag.iloc[n:])
print(mean_absolute_error(y_lag.iloc[n:], pred))`, R`Même découpe chronologique 80 / 20 que la partie 4. Avec 5 retards (t−1, t−2, t−3, t−24, t−168), l’erreur tombe de 1 907 à <b>366 MW</b> : la fenêtre glissante des réseaux fait automatiquement ce travail de « feature engineering ».`, R`366.…   (exécution du corrigé)`],
] })}`);

  // =====================================================================
  // PARTIE 5 : fenêtres et normalisation
  // =====================================================================
  const figMinMax = fig('0 0 460 120', arrowDef('amm') + `<line x1="30" y1="40" x2="430" y2="40" class="ln"/>${[[30, '18 041 MW', '0'], [230, '29 528 MW', '0,5'], [430, '41 015 MW', '1']].map(([x, a, b]) => `<line x1="${x}" y1="34" x2="${x}" y2="46" class="ln"/>${T(x, 26, a, 's')}${T(x, 64, b, 's b t1')}`).join('')}
<circle cx="${30 + (28698 - 18041) / 22974 * 400}" cy="40" r="5" class="dot"/>${T(30 + (28698 - 18041) / 22974 * 400, 84, 'moyenne 28 698 → 0,464', 's t2')}${T(230, 108, 'x′ = (x − 18 041) / 22 974   ·   inverse : x = 18 041 + 22 974 × x′', 's mut')}`, 'Le MinMaxScaler de la cible (scaler_y), ajusté sur le train : une simple règle graduée. inverse_transform fait le chemin retour.');
  before('tp1-fenetres', TRAPS, `${figMinMax}
${pasHead('Comprendre multivariate_data sur un exemple minuscule')}
${walk({ id: 'tp1-jouet', title: 'La même fonction sur 8 heures et 2 colonnes', steps: [
  ['Un jeu jouet', R`jouet = np.array([[10 * i, i] for i in range(8)])   # 8 « heures », 2 colonnes ; la dernière = la « cible »
print(jouet.tolist())`, R`Colonne 0 : une variable (0, 10, 20…) ; colonne 1 : la cible (0, 1, 2…), en dernière position comme dans <code>dataset_norm</code>.`, R`[[0, 0], [10, 1], [20, 2], [30, 3], [40, 4], [50, 5], [60, 6], [70, 7]]`],
  ['Fenêtres de 3 heures', R`X, Y = multivariate_data(jouet, jouet[:, -1], 0, 8, 3)
print(X.shape)
print(X[0].tolist(), '->', Y[0])
print(X[1].tolist(), '->', Y[1])
print(Y.tolist())`, R`<code>start_index</code> devient 0 + 3 = 3 : la première cible est l’heure 3, prédite à partir des heures 0, 1, 2. La boucle s’arrête avant <code>end_index</code> = 8 : 8 − 3 = <b>5</b> fenêtres, de forme (3, 2). Dans le TP : 24 520 fenêtres de forme (24, 57).`, R`(5, 3, 2)
[[0, 0], [10, 1], [20, 2]] -> 3
[[10, 1], [20, 2], [30, 3]] -> 4
[3, 4, 5, 6, 7]`],
  ['La cible passée est dans l’entrée', R`# X[1] contient la cible des heures 1, 2, 3 (colonne 1)  ->  il doit prédire 4`, R`Le réseau voit les valeurs passées de la cible : c’est ce qui rend le LSTM si bon (et ce qui manque aux modèles de la partie 4).`],
] })}`);

  // =====================================================================
  // PARTIE 5 : Lightning et fonctions fournies
  // =====================================================================
  const figLoop = fig('0 0 470 330', arrowDef('aloop') + `${box(10, 8, 450, 314, 'bx', 12)}${T(235, 28, 'trainer.fit(model, train_loader, val_loader)', 's b')}
${box(28, 42, 414, 160, 'b1', 10)}${T(235, 60, 'pour chaque époque (max_epochs fois)', 's b')}
${box(46, 70, 378, 64, 'bx', 8)}${T(235, 87, 'pour chaque lot (x, y) du train_loader : 767 fois', 's b')}${T(235, 104, 'model.train() · loss = training_step(lot) · loss.backward()', 's')}${T(235, 120, 'optimizer.step() · optimizer.zero_grad()', 's')}
${box(46, 140, 378, 52, 'bx', 8)}${T(235, 158, 'validation : model.eval(), torch.no_grad()', 's b')}${T(235, 175, 'validation_step sur les 164 lots du val_loader', 's')}
${box(28, 210, 200, 54, 'b3', 8)}${T(128, 230, 'CSVLogger', 's b')}${T(128, 247, 'moyennes d’époque → metrics.csv', 's mut')}
${box(242, 210, 200, 54, 'b2', 8)}${T(342, 230, 'ModelCheckpoint', 's b')}${T(342, 247, 'val_loss record ? → mlp.ckpt', 's mut')}
${T(235, 290, 'Toi, tu écris seulement : training_step, validation_step,', 's t2')}${T(235, 306, 'test_step, predict_step, configure_optimizers', 's t2')}`, 'Ce que trainer.fit fait à ta place. Les cases colorées sont des callbacks et loggers branchés sur la boucle.');
  const figR2b = (() => { const w = 460, h = 190, L = 40, bw = 34; let s = ''; R2B.forEach((v, i) => { const y = 150 - (v - 0.85) / 0.15 * 120; s += `<rect x="${L + i * (bw + 8)}" y="${y.toFixed(1)}" width="${bw}" height="${(150 - y).toFixed(1)}" rx="3" class="f1" opacity=".85"/>${T(L + i * (bw + 8) + bw / 2, y - 4, fmtL(v), 's')}${T(L + i * (bw + 8) + bw / 2, 166, `lot ${i + 1}`, 's mut')}`; });
    const yg = 150 - (0.976 - 0.85) / 0.15 * 120, ym = 150 - (0.965 - 0.85) / 0.15 * 120;
    s += `<line x1="${L}" y1="${yg}" x2="${L + 8 * (bw + 8)}" y2="${yg}" stroke="${COL.gru}" stroke-width="2"/><line x1="${L}" y1="${ym}" x2="${L + 8 * (bw + 8)}" y2="${ym}" stroke="${COL.mlp}" stroke-width="2" stroke-dasharray="5 3"/>${T(L + 8 * (bw + 8) + 6, yg + 4, 'global 0,976', 's', 'start')}${T(L + 8 * (bw + 8) + 6, ym + 12, 'moyenne des 164 lots 0,965', 's', 'start')}${T(L, 184, 'axe y de 0,85 à 1', 's mut', 'start')}`;
    return fig(`0 0 ${w} ${h + 6}`, s, 'Exécution réelle, LSTM : R² de chacun des 8 premiers lots du test. Sur 32 heures consécutives, les valeurs varient peu : le moindre écart fait chuter le R² du lot (0,895 au lot 4).'); })();
  before('tp1-lightning', TRAPS, `${figLoop}
${pasHead('Ce que Lightning cache : la même boucle en PyTorch pur')}
${walk({ id: 'tp1-boucle', title: 'Équivalent « à la main » de trainer.fit', steps: [
  ['La boucle complète', R`optimizer = torch.optim.Adam(reseau.parameters(), lr=6e-3)
loss_fn = nn.MSELoss()
for epoch in range(5):
    reseau.train()                            # dropout actif
    for x, y in train_loader:                 # 767 lots de (32, 24, 57) et (32,)
        y_pred = reseau(x).squeeze()          # (32,)
        loss = loss_fn(y_pred, y)             # un nombre
        optimizer.zero_grad()                 # efface les gradients du lot précédent
        loss.backward()                       # calcule dL/dw pour chaque poids
        optimizer.step()                      # w <- w - lr * (gradient corrigé par Adam)
    reseau.eval()                             # dropout coupé
    with torch.no_grad():
        val = sum(loss_fn(reseau(x).squeeze(), y).item() for x, y in val_loader) / len(val_loader)
    print(epoch, val)`, R`C’est exactement la descente de gradient par mini-lots du chapitre 1 : une mise à jour des poids par lot, 767 par époque. <code>zero_grad</code> est indispensable : PyTorch <b>additionne</b> les gradients à chaque <code>backward</code>. Dans <code>BaseModel</code>, tu n’écris que les 3 lignes du milieu (<code>training_step</code>) ; Lightning fait le reste, plus les journaux, les checkpoints et le passage sur GPU.`],
] })}
${pasHead('Les fonctions fournies par le notebook, ligne par ligne')}
${walk({ id: 'tp1-fournies', title: 'evaluate_model_with_predict, create_animated_plot, plot_metrics, métriques', steps: [
  ['evaluate_model_with_predict : prédire et remettre en MW', R`def evaluate_model_with_predict(trainer, model, dataloader, scaler_y):
    predictions = trainer.predict(model, dataloader)     # liste : un tenseur (32,) par lot
    pred_list, true_list = [], []
    for (features, labels), pred_batch in zip(dataloader, predictions):
        pred_list.append(pred_batch.cpu().numpy())       # prédictions du lot
        true_list.append(labels.cpu().numpy())           # vraies valeurs du même lot
    preds = np.concatenate(pred_list, axis=0)            # (5236,)
    ground_truth = np.concatenate(true_list, axis=0)     # (5236,)
    preds_inv = scaler_y.inverse_transform(preds.reshape(-1, 1)).squeeze()          # en MW
    ground_truth_inv = scaler_y.inverse_transform(ground_truth.reshape(-1, 1)).squeeze()
    prediction_df = pd.DataFrame({"pred": preds_inv, "y_true": ground_truth_inv})
    plt.plot(prediction_df.index, prediction_df['y_true'], label='Ground Truth', color="blue")
    plt.plot(prediction_df.index, prediction_df['pred'], label='Predictions', linestyle='--', color="red")
    plt.legend(); plt.show()
    return prediction_df`, R`${fns([['trainer.predict(model, loader)', 'appelle predict_step sur chaque lot (en mode évaluation, sans gradient) et renvoie la liste des sorties'], ['zip(dataloader, predictions)', 'parcourt les lots et les prédictions <b>en parallèle</b> : marche parce que test_loader n’est pas mélangé (même ordre à chaque passage)'], ['np.concatenate(liste, axis=0)', 'met bout à bout les 164 morceaux en un seul vecteur'], ['scaler_y.inverse_transform', 'revient en MW (attend du 2D, d’où reshape puis squeeze)'], ['pd.DataFrame({...})', 'un tableau à 2 colonnes, pred et y_true, renvoyé pour les métriques et l’animation']])}`],
  ['create_animated_plot : l’animation', R`def create_animated_plot(prediction_df, max_elements=100):
    prediction_df = prediction_df.iloc[:max_elements]            # les 100 premières heures
    fig, ax = plt.subplots()
    real_line, = ax.plot([], [], lw=2, label="Real Data", color="blue")
    predicted_line, = ax.plot([], [], lw=2, linestyle="--", label="Predicted Data", color="red")
    def update(frame):                                           # image numéro frame
        real_line.set_data(prediction_df.index[:frame], prediction_df['y_true'][:frame])
        predicted_line.set_data(prediction_df.index[:frame], prediction_df['pred'][:frame])
        return real_line, predicted_line
    animation = FuncAnimation(fig, update, frames=len(prediction_df), init_func=init, blit=True)
    return HTML(animation.to_jshtml())`, R`Une animation = une suite d’images. <code>FuncAnimation</code> appelle <code>update(0)</code>, <code>update(1)</code>… : à l’image k, on dessine les k premiers points. La virgule de <code>real_line, = …</code> déballe la liste d’une seule courbe que renvoie <code>ax.plot</code>. <code>to_jshtml</code> fabrique un petit lecteur (lecture, pause) dans le notebook. Rien n’est calculé ici : c’est de la présentation.`],
  ['plot_metrics : les courbes d’apprentissage', R`def plot_metrics(log_folder):
    df = pd.read_csv(os.path.join(LOG_DIR, log_folder, "metrics.csv"))
    metrics = {"Loss": ("train_loss_epoch", "val_loss_epoch", "Loss"), "MAE": ("train_mae_epoch", "val_mae_epoch", "MAE"), ...}
    for metric_title, (train_col, val_col, y_label) in metrics.items():
        train_df = df[df[train_col].notna()]       # lignes où cette métrique est remplie
        val_df = df[df[val_col].notna()]
        plt.plot(train_df["epoch"], train_df[train_col], label=f"Train {metric_title}")
        plt.plot(val_df["epoch"], val_df[val_col], label=f"Val {metric_title}")
        plt.legend(); plt.show()`, R`Le CSV de Lightning a une ligne par événement (pas d’entraînement, fin d’époque d’entraînement, fin de validation…) : chaque ligne ne remplit que certaines colonnes, les autres sont vides. <code>df[df[col].notna()]</code> garde les lignes où la colonne est remplie : une valeur par époque. <code>os.path.join</code> fabrique le chemin <code>logs/mlp/metrics.csv</code>.`],
  ['Les métriques custom : MAPE et R²', R`def custom_MAPE(y_true, y_pred, scaler, epsilon=1e-7):
    y_true = scaler.inverse_transform(y_true.detach().cpu().numpy().reshape(-1, 1))
    y_pred = scaler.inverse_transform(y_pred.detach().cpu().numpy().reshape(-1, 1))
    diff = np.abs(y_true - y_pred)
    denom = np.maximum(np.abs(y_true), epsilon)       # jamais de division par 0
    return np.mean(diff / denom)                      # une fraction : 0,019 = 1,9 %

def custom_r2_score(y_true, y_pred, scaler):
    ...                                               # même conversion en MW
    return r2_score(y_true_unscaled, y_pred_unscaled)`, R`Les trois métriques suivent le même schéma : tenseurs → numpy → MW → formule. <code>epsilon</code> protège d’une division par zéro (impossible ici : la charge ne descend jamais sous 18 041 MW). Elles sont appelées <b>à chaque lot</b> dans training_step, validation_step et test_step : d’où le R² moyen par lot.`],
] })}
${figR2b}`);

  // =====================================================================
  // PARTIES 6-7 : MLP et CNN
  // =====================================================================
  const figConv = fig('0 0 470 250', arrowDef('aconv') + (() => {
    let s = ''; const x0 = 60, cw = 15, rows = 6;
    for (let r = 0; r < rows; r++) for (let t = 0; t < 24; t++) s += `<rect x="${x0 + t * cw}" y="${30 + r * 16}" width="${cw - 2}" height="14" rx="2" class="${t >= 8 && t < 14 ? 'b2' : 'bx'}"/>`;
    s += T(x0 - 6, 41, 'var 0', 's mut', 'end') + T(x0 - 6, 57, 'var 1', 's mut', 'end') + T(x0 - 6, 89, '…', 's mut', 'end') + T(x0 - 6, 121, 'var 56', 's mut', 'end');
    s += T(x0 + 12 * cw, 20, 'entrée (57 canaux × 24 heures) ; le filtre couvre 6 heures × 57 canaux', 's mut');
    s += arr(x0 + 11 * cw, 128, x0 + 11 * cw - 4, 176, 'aconv');
    for (let t = 0; t < 19; t++) s += `<rect x="${x0 + t * cw + 37}" y="180" width="${cw - 2}" height="14" rx="2" class="${t === 8 ? 'b2' : 'b1'}"/>`;
    s += T(x0 + 37 - 6, 191, 'filtre 1', 's mut', 'end') + T(x0 + 37 + 9.5 * cw, 214, 'une sortie par position : 24 − 6 + 1 = 19 valeurs', 's') + T(x0 + 37 + 9.5 * cw, 232, '× 64 filtres → (64, 19) ; chaque filtre : 57 × 6 poids + 1 biais', 's mut');
    return s;
  })(), 'Partie 7 : une convolution 1D. Le même filtre glisse le long du temps ; à chaque position, il fait la somme pondérée de 6 heures × 57 variables.');
  before('tp1-mlpcnn', '<h4>Le CNN 1D (instruction 7.1)</h4>', `${walk({ id: 'tp1-mlp', title: 'La classe MLPModel du notebook, ligne par ligne', steps: [
  ['__init__ : déclarer les couches', R`class MLPModel(nn.Module):
    def __init__(self):
        super(MLPModel, self).__init__()
        self.flatten = nn.Flatten()          # (lot, 24, 57) -> (lot, 1368)
        self.fc1 = nn.LazyLinear(128)        # 1368 -> 128 (taille d'entrée devinée au 1er passage)
        self.relu1 = nn.ReLU()
        self.dropout1 = nn.Dropout(0.3)      # éteint 30 % des neurones à l'entraînement
        self.fc2 = nn.Linear(128, 128)
        self.relu2 = nn.ReLU()
        self.dropout2 = nn.Dropout(0.3)
        self.fc3 = nn.Linear(128, 1)         # une seule sortie : la charge (normalisée)`, R`<code>super(MLPModel, self).__init__()</code> est l’ancienne écriture de <code>super().__init__()</code>. Deux couches cachées de 128, ReLU (pas de vanishing gradient), dropout contre l’overfitting, une sortie <b>sans activation</b> : c’est une régression (n’importe quelle valeur), pas une classification (pas de softmax).`],
  ['forward : enchaîner', R`    def forward(self, x):
        x = self.flatten(x)      # (32, 1368)
        x = self.fc1(x)          # (32, 128)
        x = self.relu1(x)
        x = self.dropout1(x)
        x = self.fc2(x)          # (32, 128)
        x = self.relu2(x)
        x = self.dropout2(x)
        x = self.fc3(x)          # (32, 1)
        return x`, R`Écrire la forme après chaque ligne est la meilleure façon de comprendre (et de déboguer) un modèle.`],
  ['summary : vérifier avant d’entraîner', R`mlp_model = MLPModel()
summary(mlp_model.cuda(), (1, 24, 57))`, R`<code>torchinfo.summary</code> fait passer un faux lot de forme (1, 24, 57) et affiche chaque couche : <b>Output Shape</b> (la forme après la couche), <b>Param #</b> (ses paramètres), puis le total. Ce passage initialise aussi la LazyLinear. <code>.cuda()</code> met le modèle sur GPU : sans GPU, enlève-le.`, R`MLPModel                                 [1, 1]                    --
├─Flatten: 1-1                           [1, 1368]                 --
├─Linear: 1-2                            [1, 128]                  175,232
├─ReLU: 1-3                              [1, 128]                  --
├─Dropout: 1-4                           [1, 128]                  --
├─Linear: 1-5                            [1, 128]                  16,512
├─ReLU: 1-6                              [1, 128]                  --
├─Dropout: 1-7                           [1, 128]                  --
├─Linear: 1-8                            [1, 1]                    129
Total params: 191,873`],
] })}
${multi([{ name: 'train', ys: CURVES.mlp.train, c: COL.train, wd: 2.2, dots: true }, { name: 'validation', ys: CURVES.mlp.val, c: COL.val, wd: 2.2, dots: true }], { w: 420, h: 210, ymin: 0, ymax: 0.05, yticks: [0, 0.02, 0.04], yfmt: fmtL, xlab: [[0, '1'], [1, '2'], [2, '3'], [3, '4'], [4, '5']], xname: 'époque', cap: 'Exécution réelle, MLP : perte MSE par époque. La validation fait des montagnes russes (0,026 → 0,036 → 0,017 → 0,023 → 0,039) : taux d’apprentissage trop grand pour ce modèle. ModelCheckpoint garde l’époque 3.' })}
${predFig(['reel', 'mlp'], `Exécution réelle : 120 premières heures du test. Le MLP (MAE sur ces heures : ${nf(MAE120.mlp)} MW) suit la forme générale mais écrase les pics et plafonne la nuit vers 22 900 MW.`)}`);
  before('tp1-mlpcnn', TRAPS, `${figConv}
${walk({ id: 'tp1-cnn-init', title: 'Le __init__ du CNNModel', steps: [
  ['Déclarer', R`class CNNModel(nn.Module):
    def __init__(self, input_shape):
        super(CNNModel, self).__init__()
        time_steps, features = input_shape      # (24, 57) : on « déballe » le couple
        self.conv1 = nn.Conv1d(in_channels=features, out_channels=64, kernel_size=6)
        self.relu1 = nn.ReLU()
        self.pool1 = nn.MaxPool1d(kernel_size=2)
        self.conv2 = nn.Conv1d(in_channels=64, out_channels=64, kernel_size=3)
        self.relu2 = nn.ReLU()
        self.pool2 = nn.MaxPool1d(kernel_size=2)
        self.flatten = nn.Flatten()
        self.dropout1 = nn.Dropout(0.3)
        self.fc1 = nn.LazyLinear(128)             # 192 -> 128, déduit au 1er passage
        self.dropout2 = nn.Dropout(0.3)
        self.fc2 = nn.Linear(128, 1)`, R`<code>input_shape = X_train.shape[-2:]</code> vaut (24, 57) : les deux derniers axes. <code>in_channels=features</code> : 57 canaux d’entrée. <code>out_channels=64</code> : 64 filtres, donc 64 canaux en sortie. <code>kernel_size=6</code> : chaque filtre regarde 6 heures. <code>MaxPool1d(2)</code> garde le maximum de chaque paire de positions (longueur divisée par 2, arrondie vers le bas). La 2e convolution reçoit les 64 canaux de la 1re.`],
] })}`);

  // =====================================================================
  // PARTIES 8-9-12 : RNN, LSTM, GRU
  // =====================================================================
  const figGru = fig('0 0 470 220', arrowDef('agru') + `${box(10, 92, 90, 40, 'bx', 8)}${T(55, 110, 'h(t−1), x(t)', 's b')}${T(55, 125, '256 + 57', 's mut')}
${arr(102, 104, 140, 50, 'agru')}${arr(102, 112, 140, 112, 'agru')}${arr(102, 122, 140, 172, 'agru')}
${box(142, 30, 120, 40, 'b1', 8)}${T(202, 48, 'r = σ(…)', 's b')}${T(202, 63, 'reset : quoi relire de h', 's mut')}
${box(142, 92, 120, 40, 'b1', 8)}${T(202, 110, 'z = σ(…)', 's b')}${T(202, 125, 'update : garder ou remplacer', 's mut')}
${box(142, 152, 120, 40, 'b2', 8)}${T(202, 170, 'n = tanh(Wx + r ⊙ Uh)', 's b')}${T(202, 185, 'candidat', 's mut')}
${arr(202, 72, 202, 150, 'agru')}${arr(264, 112, 300, 112, 'agru')}${arr(264, 172, 300, 124, 'agru')}
${box(302, 86, 160, 52, 'b3', 8)}${T(382, 106, 'h(t) = (1 − z) ⊙ n + z ⊙ h(t−1)', 's b')}${T(382, 124, 'mélange ancien / nouveau', 's mut')}`, 'Partie 12 : la cellule GRU. Deux portes (r, z) et un candidat n : trois blocs de poids, d’où 3 × 80 640 paramètres. Pas de mémoire c séparée.');
  const figStack = fig('0 0 470 220', arrowDef('ast') + [0, 1, 2, 3].map(k => { const x = 30 + k * 100, lab = ['x₁', 'x₂', '…', 'x₂₄'][k];
    return `${box(x, 130, 70, 32, 'b1')}${T(x + 35, 150, 'LSTM 256', 's b')}${box(x, 62, 70, 32, 'b2')}${T(x + 35, 82, 'LSTM 128', 's b')}${arr(x + 35, 196, x + 35, 164, 'ast')}${T(x + 35, 212, lab, 's')}${arr(x + 35, 128, x + 35, 96, 'ast')}${k < 3 ? arr(x + 72, 146, x + 98, 146, 'ast') + arr(x + 72, 78, x + 98, 78, 'ast') : ''}`; }).join('')
    + `${arr(365, 60, 365, 34, 'ast')}${T(365, 26, 'x[:, -1] → Linear 128 → 64 → 1', 's b t2')}${T(130, 112, '(lot, 24, 256) : toute la séquence monte', 's mut')}`,
    'Question 14 : le LSTM empilé. La 1re couche transmet ses 24 sorties à la 2e ; on ne garde le dernier pas qu’après la dernière couche.');
  before('tp1-rnn', '<h4>Le LSTM : une mémoire et trois portes</h4>', `${walk({ id: 'tp1-rnn-full', title: 'La classe RNNModel du notebook, et ce que fait nn.RNN « à la main »', steps: [
  ['La classe complète', R`class RNNModel(nn.Module):
    def __init__(self, input_shape):
        super(RNNModel, self).__init__()
        time_steps, features = input_shape                 # (24, 57)
        self.rnn = nn.RNN(input_size=features, hidden_size=256,
                          batch_first=True, nonlinearity='tanh')
        self.fc1 = nn.Linear(256, 64)
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.3)
        self.fc2 = nn.Linear(64, 1)
    def forward(self, x):                   # x : (32, 24, 57)
        _, h_n = self.rnn(x)                # _ = output (32, 24, 256), ignoré ; h_n : (1, 32, 256)
        h_n = h_n.squeeze(0)                # (32, 256) : l'état après la 24e heure
        x = self.fc1(h_n)                   # (32, 64)
        x = self.relu(x)
        x = self.dropout(x)
        return self.fc2(x)                  # (32, 1)`, R`Le RNN « lit » la fenêtre heure par heure et résume tout dans un vecteur de 256 nombres ; deux couches Linear transforment ce résumé en une prédiction. Le <code>_</code> est une convention Python : « je reçois cette valeur mais je ne m’en sers pas ».`],
  ['Ce que nn.RNN calcule, en 4 lignes', R`h = torch.zeros(lot, 256)                      # état initial : des zéros
for t in range(24):                            # une heure après l'autre
    h = torch.tanh(x[:, t] @ W_ih.T + b_ih + h @ W_hh.T + b_hh)
# h est maintenant égal à h_n.squeeze(0)`, R`<code>x[:, t]</code> : les 57 variables de l’heure t pour tout le lot. <code>@</code> : produit matriciel. Les <b>mêmes</b> W_ih, W_hh, b à chaque heure : c’est le partage des poids dans le temps. Vérifié sur un petit RNN : la boucle et <code>nn.RNN</code> donnent le même résultat à $6\times10^{-8}$ près (arrondis). Le gradient doit remonter ces 24 multiplications par W_hh : d’où son instabilité.`, R`écart maximal boucle / nn.RNN : 5.96e-08
forme de output : [2, 5, 4] ; forme de h_n : [1, 2, 4] ; output[:, -1] == h_n[0] : True`],
] })}
${multi([{ name: 'train', ys: CURVES.rnn.train, c: COL.train, wd: 2.2, dots: true }, { name: 'validation', ys: CURVES.rnn.val, c: COL.val, wd: 2.2, dots: true }], { w: 420, h: 200, ymin: 0, ymax: 0.9, yticks: [0, 0.3, 0.6, 0.9], yfmt: fmtL, xlab: [[0, '1'], [1, '2'], [2, '3']], xname: 'époque', cap: 'Exécution réelle, RNN : la perte d’entraînement passe de 0,045 à 0,85 à la 3e époque. Le gradient a explosé : un pas de mise à jour énorme a « cassé » les poids.' })}
${predFig(['reel', 'rnn', 'lstm'], `Exécution réelle, 120 premières heures du test. Le RNN (MAE ${nf(MAE120.rnn)} MW) prédit presque une constante vers 29 000 MW ; le LSTM (MAE ${MAE120.lstm} MW) colle à la réalité.`)}`);
  before('tp1-rnn', TRAPS, `${figGru}
${walk({ id: 'tp1-gru', title: 'La classe GRUModel (question 17)', steps: [
  ['Même plan que le LSTM', R`class GRUModel(nn.Module):
    def __init__(self, input_shape):
        super(GRUModel, self).__init__()
        time_steps, features = input_shape
        self.gru = nn.GRU(input_size=features, hidden_size=256, batch_first=True)
        self.fc1 = nn.Linear(256, 64)
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.3)
        self.fc2 = nn.Linear(64, 1)
    def forward(self, x):
        x, _ = self.gru(x)       # (lot, 24, 256) ; _ = h_n (pas de c_n pour un GRU)
        x = x[:, -1]             # (lot, 256)
        x = self.fc1(x)
        x = self.relu(x)
        x = self.dropout(x)
        return self.fc2(x)`, R`Seule la couche récurrente change. <code>nn.GRU</code> renvoie <code>(output, h_n)</code> comme le RNN : pas de tuple <code>(h_n, c_n)</code>. Avec <code>x, _ = …</code>, le même forward marche pour les trois.`],
] })}
${figStack}`);

  // =====================================================================
  // PARTIE 10 : comparaison
  // =====================================================================
  before('tp1-eval', '<h4>Lire les courbes d’apprentissage (plot_metrics)</h4>', `${predFig(['reel', 'naif', 'lstm', 'gru'], `Exécution réelle, 120 premières heures du test (dimanche soir → vendredi). MAE sur ces heures : naïf ${nf(MAE120.naif)} MW, LSTM ${MAE120.lstm} MW, GRU optimisé ${MAE120.gru} MW. Le naïf est la courbe réelle décalée d’une heure : toujours « en retard » aux montées et descentes.`)}
${walk({ id: 'tp1-compare', title: 'Construire le tableau de la question 13', steps: [
  ['Récupérer les résultats de trainer.test', R`res_mlp = trainer.test(model, dataloaders=test_loader, ckpt_path="best")
print(res_mlp)     # une liste avec un dictionnaire par DataLoader`, R`<code>trainer.test</code> renvoie <code>[{'test_loss_epoch': …, 'test_mae_epoch': …, …}]</code> : les moyennes par lot. On garde <code>res_mlp[0]</code>.`],
  ['Un tableau à partir de dictionnaires', R`resultats = pd.DataFrame({"MLP": res_mlp[0], "CNN": res_cnn[0],
                          "RNN": res_rnn[0], "LSTM": res_lstm[0]}).T`, R`Chaque dictionnaire devient une colonne ; <code>.T</code> (transposée) met un modèle par ligne. Pratique, mais le R² y est une moyenne par lot.`],
  ['Les métriques justes, sur tout le test', R`def scores(df):                         # df = sortie de evaluate_model_with_predict
    return {"MAE (MW)": mean_absolute_error(df.y_true, df.pred),
            "MAPE (%)": 100 * mean_absolute_percentage_error(df.y_true, df.pred),
            "R2": r2_score(df.y_true, df.pred)}
comparaison = pd.DataFrame({"MLP": scores(mlp_preds), "LSTM": scores(lstm_preds)}).T
comparaison.loc["Naïf"] = scores(pd.DataFrame({"y_true": mlp_preds.y_true[1:].values,
                                                "pred": mlp_preds.y_true[:-1].values}))`, R`On calcule une fois sur les 5 236 prédictions en MW. La dernière ligne ajoute le modèle naïf : la prédiction de l’heure t est la vraie valeur de l’heure t−1 (on décale la colonne d’un cran). <code>df.loc["nom"] = …</code> ajoute une ligne.`],
] })}
${multi([{ name: 'train', ys: CURVES.best.train, c: COL.train, wd: 2.2, dots: true }, { name: 'validation', ys: CURVES.best.val, c: COL.val, wd: 2.2, dots: true }], { w: 460, h: 210, ymin: 0, ymax: 0.006, yticks: [0, 0.002, 0.004, 0.006], yfmt: v => fmtL(v), xlab: [[0, '1'], [4, '5'], [9, '10'], [14, '15']], xname: 'époque', cap: 'Exécution réelle, GRU optimisé (lr 1e-3, question 19) : la validation oscille mais baisse jusqu’à la 15e époque (0,00066). Elle reste sous le train parce que le dropout n’agit qu’à l’entraînement.' })}`);

  // =====================================================================
  // PARTIE 11 : interprétation
  // =====================================================================
  const figAbl = (() => {
    const mn = 18041, base = 18041, w = 470, h = 230, L = 54, iw = 390, ih = 140, Tm = 30, X = i => L + i * iw / 23, Y = v => Tm + ih - (v - 17000) / (34000 - 17000) * ih;
    let s = `<rect x="${X(21.5)}" y="${Tm}" width="${X(23) - X(21.5) + 8}" height="${ih}" class="b2" opacity=".35"/>`;
    s += [20000, 25000, 30000].map(v => `<line x1="${L}" y1="${Y(v)}" x2="${L + iw}" y2="${Y(v)}" class="grid"/>${T(L - 6, Y(v) + 4, nf(v), 's mut', 'end')}`).join('');
    s += `<path d="${WIN50.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.2"/>`;
    s += `<path d="M${X(21).toFixed(1)} ${Y(WIN50[21]).toFixed(1)} L${X(22).toFixed(1)} ${Y(base).toFixed(1)} L${X(23).toFixed(1)} ${Y(base).toFixed(1)}" fill="none" stroke="${COL.mlp}" stroke-width="2.2" stroke-dasharray="5 3"/>`;
    s += `<circle cx="${L + iw + 18}" cy="${Y(29741)}" r="5" fill="${COL.lstm}"/><circle cx="${L + iw + 18}" cy="${Y(19288)}" r="5" fill="${COL.mlp}"/><circle cx="${L + iw + 18}" cy="${Y(29231)}" r="3" fill="currentColor"/>`;
    s += T(L + iw / 2, 14, 'charge réelle de la fenêtre (20 h la veille → 19 h UTC) ; en orange : les heures 22-23 « effacées »', 's mut') + T(L + iw - 4, Y(29741) - 8, 'prédiction 29 741 MW', 's', 'end') + T(L + iw - 4, Y(19288) - 6, 'après ablation 19 288 MW', 's', 'end') + T(L + iw / 2, h - 20, 'heures de la fenêtre : 0 (gauche) → 23 (droite)', 's mut') + T(L + iw / 2, h - 4, 'vraie valeur à 20 h : 29 231 MW (petit point)', 's mut');
    return fig(`0 0 ${w} ${h}`, s, 'Exécution réelle, exemple idx = 50 : remplacer les 2 dernières heures de la charge par 0 (= 18 041 MW, le minimum du train) fait chuter la prédiction de 10 450 MW. Attribution de ce segment : 0,455 en valeur normalisée.');
  })();
  before('tp1-xai', '<h4>Ce que donne l’ablation', `${walk({ id: 'tp1-explain', title: 'La fonction explain_model, ligne par ligne', steps: [
  ['Préparer l’exemple', R`def explain_model(wrapped_model, idx=50):
    seed_everything(42, workers=True)                       # reproductible
    X_test_np = (X_test if isinstance(X_test, np.ndarray) else X_test.numpy()).astype(np.float32)
    X_test_reg = X_test_np[idx:idx + 1]                     # (1, 24, 57) : garde l'axe du lot
    X_test_reg_ts = np.transpose(X_test_reg, (0, 2, 1))     # (1, 57, 24) : convention tsCaptum`, R`<code>[idx:idx + 1]</code> plutôt que <code>[idx]</code> : une tranche garde l’axe 0 (un lot d’un seul exemple), alors qu’un indice le supprimerait. <code>np.transpose(…, (0, 2, 1))</code> est le <code>permute</code> de numpy : tsCaptum veut (exemples, canaux, temps).`],
  ['Expliquer', R`    myFA = Feature_Ablation(wrapped_model)
    exp = myFA.explain(samples=X_test_reg_ts, n_segments=10, normalise=False)   # (1, 57, 24)`, R`Pour chaque canal et chacun des 10 segments de temps, tsCaptum remplace les valeurs par 0, appelle <code>wrapped_model.predict</code> et note la différence de prédiction. <code>exp</code> a la même forme que l’entrée : une attribution par case (les cases d’un même segment partagent la valeur). <code>normalise=False</code> : attributions brutes, comparables entre canaux.`],
  ['Tracer 7 canaux', R`    idx_to_column = {0: 'temp_Barcelona', 5: 'wind_speed_Barcelona', 38: 'temp_Valencia',
                     43: 'wind_speed_Valencia', 48: 'hour', 49: 'weekday', 56: 'total load actual'}
    for ch in range(X_test_reg_ts.shape[1]):       # les 57 canaux
        if ch not in idx_to_column.keys():
            continue                                # on n'affiche que les 7 du dictionnaire
        plot_saliency_map_uni(X_test_reg_ts[0, ch, :], exp[0, ch, :], title=f'Column : {idx_to_column[ch]}')`, R`Un dictionnaire associe la position d’une colonne à son nom (positions dans <code>dataset_norm</code> : la cible est la 56e). <code>continue</code> passe directement au canal suivant. <code>plot_saliency_map_uni(série, attributions)</code> trace la série de 24 valeurs colorée par l’attribution.`],
] })}
${walk({ id: 'tp1-ablation-main', title: 'La même ablation, écrite à la main (pour comprendre ce que fait tsCaptum)', steps: [
  ['Le principe en 10 lignes', R`net = model.model.cpu().eval()                       # le LSTM empilé, sans Lightning
x0 = torch.tensor(X_test[50:51], dtype=torch.float32)   # (1, 24, 57)
with torch.no_grad():
    f0 = net(x0).item()                              # prédiction de référence (normalisée)
segments = np.array_split(np.arange(24), 10)          # [0,1,2], [3,4,5], …, [22,23]
attribution = np.zeros((57, 10))
for c in range(57):                                   # chaque variable
    for s, heures in enumerate(segments):             # chaque segment de temps
        x = x0.clone()
        x[0, heures, c] = 0.0                         # on « efface » ce morceau
        with torch.no_grad():
            attribution[c, s] = f0 - net(x).item()    # de combien la prédiction baisse`, R`570 prédictions (57 × 10) : c’est tout. <code>clone()</code> copie le tenseur pour ne pas abîmer l’original. <code>array_split</code> coupe 24 heures en 10 morceaux presque égaux (4 de 3 heures, 6 de 2). Une attribution positive = effacer ce morceau fait <b>baisser</b> la prédiction : le morceau la « tirait vers le haut ».`, R`prédiction normalisée 0.5093
total load actual : [-0.0017 0.0014 0.0006 -0.0225 -0.0038 0.0133 0.0086 0.0122 0.1166 0.455 ]
hour              : [ 0.0007 0.0001 -0.0005 0.0015 0.0042 0.0026 -0.0083 -0.019 -0.0283 -0.0561]
temp_Valencia     : [ 0.     -0.0001 -0.     0.0004 -0.    -0.001  -0.0012 -0.0005 0.0001 0.0052]`],
] })}
${figAbl}`);

  // =====================================================================
  // Cartes et QCM de la nouvelle notion (et quelques ajouts)
  // =====================================================================
  const TAGS = { def: 'Définition', why: 'Pourquoi', decide: 'Que décider', read: 'Lire', trap: 'Piège', link: 'Relier', num: 'Chiffre' };
  const addCards = (sec, list) => { const n = {}; list.forEach(([type, q, a]) => { n[type] = (n[type] || 0) + 1; C.cards.push({ id: `${sec}:o${type}${n[type]}`, sec, q: `<span class="tag ${type}">${TAGS[type]}</span>${q}`, a }); }); };
  let qn = 0;
  const addQuiz = (sec, list, src) => list.forEach(([lvl, q, opts, expl, s]) => { qn++; C.quiz.push({ id: `tp1:x${qn}`, sec, q, opts, a: 0, expl, lvl, src: s || src }); });
  addCards('tp1-outils', [
    ['def', 'Différence entre dataset["a"] et dataset[["a", "b"]] ?', R`Un nom entre crochets → une <b>Series</b> (une colonne) ; une liste de noms → un <b>DataFrame</b> (plusieurs colonnes).`],
    ['why', 'Pourquoi passer de pandas à numpy (.values) avant les réseaux ?', R`scikit-learn et PyTorch travaillent sur des tableaux de nombres : <code>.values</code> retire l’index et les noms de colonnes.`],
    ['trap', '.loc et .iloc : quelle borne de fin est incluse ?', R`<code>.loc</code> (étiquettes, dates) inclut la fin ; <code>.iloc</code> (positions) et <code>range</code> l’excluent.`],
    ['read', 'Que donne X[:, -1, 56] si X a la forme (24 520, 24, 57) ?', R`La charge (colonne 56) de la dernière heure de chaque fenêtre : un vecteur (24 520,).`],
    ['def', 'Rôle de __init__ et de forward dans un nn.Module ?', R`<code>__init__</code> déclare les couches (et donc les poids) ; <code>forward</code> les enchaîne. On appelle <code>model(x)</code>, qui exécute forward.`],
    ['trap', 'Pourquoi .detach().cpu().numpy() et pas .numpy() ?', R`Un tenseur qui porte un gradient ou qui est sur GPU ne se convertit pas directement : on le détache du graphe, on le ramène sur le CPU, puis on convertit.`],
    ['link', 'Que fait permute(0, 2, 1) sur un lot (32, 24, 57) ?', R`Il échange les axes 1 et 2 : (32, 57, 24), la forme (lot, canaux, temps) que veut Conv1d. Les nombres ne changent pas, seul l’ordre des axes change.`],
  ]);
  addQuiz('tp1-outils', [
    [1, 'Que renvoie dataset["hour"] ?', ['Une Series (une colonne avec son index)', 'Un DataFrame d’une colonne', 'Un tableau numpy', 'Une liste Python'], R`Simple crochet + un nom : une Series. <code>dataset[["hour"]]</code> donnerait un DataFrame d’une colonne.`],
    [2, 'Que fait f"temp_{city}" quand city vaut "Madrid" ?', ['Produit le texte temp_Madrid', 'Produit le texte temp_{city}', 'Cherche une variable temp_Madrid', 'Une erreur de syntaxe'], R`Une f-string remplace chaque <code>{expression}</code> par sa valeur.`],
    [2, 'dataset.iloc[:28051] contient combien de lignes ?', ['28 051 (positions 0 à 28 050)', '28 052', '28 050', 'Toutes sauf 28 051'], R`Avec les positions, la borne de fin est exclue, comme <code>range(28051)</code>.`],
    [2, 'Forme de y.reshape(-1, 1) si y a la forme (35064,) ?', ['(35064, 1)', '(1, 35064)', '(35064,)', '(-1, 1)'], R`« -1 » = calcule cette taille toi-même : 35 064 lignes, 1 colonne.`],
    [2, 'Avec a de forme (2, 3, 4), quelle est la forme de a[:, -1] ?', ['(2, 4)', '(2, 3)', '(3, 4)', '(2, 1, 4)'], R`L’indice -1 sur l’axe 1 supprime cet axe ; les axes 0 et 2 restent.`],
    [2, 'np.concatenate((A, B), axis=1) avec A (35064, 56) et B (35064, 1) donne :', ['(35064, 57)', '(70128, 56)', '(35064, 56, 1)', 'Une erreur'], R`axis=1 colle les colonnes côte à côte ; les lignes doivent être en même nombre.`],
    [2, 'Forme de torch.zeros(32, 24, 57).permute(0, 2, 1) ?', ['(32, 57, 24)', '(57, 24, 32)', '(32, 24, 57)', '(24, 57, 32)'], R`On lit les nouveaux axes dans l’ordre donné : ancien 0, ancien 2, ancien 1.`],
    [3, 'Forme de torch.zeros(32, 1) - torch.zeros(32) ?', ['(32, 32)', '(32, 1)', '(32,)', 'Une erreur'], R`Diffusion : l’axe de taille 1 est étiré. C’est le piège qu’évite <code>squeeze()</code> dans training_step.`],
    [2, 'Combien de paramètres pour nn.Linear(4, 2) ?', ['10', '8', '6', '12'], R`Poids (2, 4) = 8 et biais (2,) = 2.`],
    [2, 'Dans un nn.Module, que doit contenir __init__ en premier ?', ['super().__init__()', 'self.forward()', 'return self', 'torch.no_grad()'], R`Sans lui, PyTorch ne peut pas enregistrer les couches déclarées ensuite.`],
    [2, 'Que fait model.eval() ?', ['Passe en mode évaluation : dropout (et batch norm) en mode inférence', 'Calcule les métriques', 'Coupe le calcul des gradients', 'Évalue le modèle sur le test'], R`Couper les gradients, c’est <code>torch.no_grad()</code> ; les deux vont souvent ensemble.`],
    [3, 'Pourquoi zip(dataloader, predictions) est-il correct dans evaluate_model_with_predict ?', ['Le test_loader n’est pas mélangé : les lots reviennent dans le même ordre', 'zip trie les lots', 'predictions contient aussi les cibles', 'Ce n’est pas correct'], R`Avec <code>shuffle=True</code>, le second passage sur le DataLoader donnerait un autre ordre que celui des prédictions.`, NB],
  ], SRC);
  addQuiz('tp1-lightning', [
    [2, 'Pourquoi appelle-t-on optimizer.zero_grad() à chaque lot dans une boucle PyTorch ?', ['Parce que backward() additionne les gradients aux précédents', 'Pour remettre les poids à zéro', 'Pour réinitialiser le taux d’apprentissage', 'Pour vider le DataLoader'], R`Lightning le fait pour toi ; dans une boucle écrite à la main, l’oublier accumule les gradients de tous les lots.`, 'TP1, partie 5'],
    [2, 'Dans plot_metrics, pourquoi filtre-t-on df[df[col].notna()] ?', ['Chaque ligne du CSV de Lightning ne remplit que certaines colonnes', 'Pour retirer les mauvaises époques', 'Pour enlever les valeurs aberrantes', 'Pour trier par époque'], R`Une ligne par événement (pas, fin d’époque, validation) : on garde celles où la métrique voulue existe.`, NB],
    [3, 'R² des 8 premiers lots du test (LSTM) : 0,978 ; 0,985 ; 0,973 ; 0,895… Pourquoi un lot tombe-t-il à 0,895 ?', ['Sur 32 heures, la variance réelle est petite : une erreur modeste pèse lourd dans le R² du lot', 'Le modèle a planté sur ce lot', 'Ce lot contient des valeurs manquantes', 'Le dropout était actif'], R`Le R² global (0,976) se calcule sur toute la variance du test ; la moyenne des R² par lot vaut 0,965.`, RUN],
  ]);
  addQuiz('tp1-rnn', [
    [3, 'Une boucle h = tanh(x[:, t] @ W_ih.T + b_ih + h @ W_hh.T + b_hh) sur t = 0…23 donne :', ['Le même résultat que nn.RNN (h_n)', 'La sortie d’un LSTM', 'Le gradient du RNN', 'Un résultat différent : nn.RNN utilise ReLU'], R`Vérifié : écart de $6\times10^{-8}$ (arrondis). Mêmes poids à chaque heure.`, RUN],
    [2, 'Sur les 120 premières heures du test, à quoi ressemble la prédiction du RNN du corrigé ?', ['Presque une constante vers 29 000 MW', 'Une copie parfaite de la réalité', 'Une courbe décalée d’une heure', 'Des valeurs négatives'], R`Après l’explosion du gradient, il prédit à peu près la moyenne : MAE 3 080 MW sur ces heures.`, RUN],
  ]);
  addQuiz('tp1-eval', [
    [2, 'Pourquoi le modèle naïf est-il « en retard » aux montées et descentes ?', ['Il recopie la valeur de l’heure précédente', 'Il prédit la moyenne', 'Il est entraîné sur le passé lointain', 'Il ignore l’heure de la journée seulement'], R`Sa courbe est la courbe réelle décalée d’une heure : parfait sur les plateaux, en retard dès que la charge change vite.`, RUN],
  ]);
  addQuiz('tp1-xai', [
    [3, 'Dans l’ablation à la main, que vaut attribution[c, s] ?', ['f(x) − f(x avec le segment s de la variable c mis à 0)', 'f(x) avec seulement le segment s', 'Le gradient de f par rapport à x', 'La valeur de la variable c'], R`Positive : effacer ce morceau fait baisser la prédiction.`, RUN],
    [2, 'Combien de prédictions faut-il pour l’ablation d’un exemple (57 variables, 10 segments) ?', ['570 (+ 1 de référence)', '57', '10', '24'], R`Une par couple (variable, segment), plus la prédiction de référence.`, RUN],
    [2, 'Pourquoi X_test_np[idx:idx + 1] plutôt que X_test_np[idx] ?', ['La tranche garde l’axe du lot : (1, 24, 57)', 'Pour prendre deux exemples', 'Pour copier le tableau', 'Aucune différence'], R`<code>X[idx]</code> donnerait (24, 57) ; les modèles attendent un lot.`, NB],
  ]);
})();
