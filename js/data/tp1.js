// TP 1 (Lab 01) : réseaux récurrents pour prévoir la demande d'électricité en Espagne (Kaggle, ENTSOE, OpenWeather).
// Sources : Lab1_ADL_Energy_Prediction_2026_2027.pdf (énoncé, 7 pages, A. Cools, O. Amel, M. Robette, Si. Mahmoudi),
// Lab1_ADL_EnergyPrediction_2026_ipynb.ipynb (notebook à compléter) et dataset_forecasting_elect_demands.csv.
// Tous les chiffres « exécution réelle » viennent du corrigé exécuté le 9 décembre 2026 sur le vrai fichier (CPU, graine 42) :
// sur Colab (GPU) les scores des réseaux changent un peu, les formes, tailles et nombres de paramètres sont identiques.
(function () {
  const R = String.raw, dl = COURSE.dl, { pick, rnd } = COURSE.u, axes = COURSE.u.axes, walk = COURSE.u.walk;
  const P = n => `TP1, partie ${n}`, I = n => `TP1, instruction ${n}`, Q = n => `TP1, question ${n}`, NB = 'TP1, notebook', RUN = 'TP1, exécution réelle du corrigé';
  const sol = (h, t = 'Voir la solution') => `<details class="xd sol"><summary>${t}</summary>${h}</details>`;

  // ----- petits outils de dessin (SVG aux couleurs du thème, voir .schema dans adl.css)
  const fig = (vb, body, cap) => `<figure class="schema"><svg viewBox="${vb}" style="min-width:${Math.round(vb.split(' ')[2] * 1.05)}px" role="img" aria-label="${cap ? cap.replace(/<[^>]+>/g, '') : 'schéma'}">${body}</svg>${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
  const arrowDef = id => `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>`;
  const T = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
  const box = (x, y, w, h, cls = 'bx', r = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`;
  const arr = (x1, y1, x2, y2, id) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ln" marker-end="url(#${id})"/>`;
  const nf = x => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');            // texte : 24 520
  const nfm = x => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, '\\,');       // formule : 24\,520

  // Données réelles (calculées sur dataset_forecasting_elect_demands.csv)
  const HOUR = [23952, 23148, 22786, 22850, 23847, 25806, 28004, 29801, 31078, 31806, 32114, 32193, 31760, 30951, 30438, 30246, 30298, 30869, 31690, 32223, 31253, 29164, 27138, 25346];
  const HIST = [63, 436, 1055, 1852, 2810, 2880, 2691, 2426, 2233, 2647, 3004, 3238, 2748, 2250, 1881, 1452, 800, 421, 146, 31];
  const MONTH = [29793, 29511, 28623, 27597, 27663, 28981, 29933, 28577, 28328, 27676, 29119, 28627];
  const CORR = [['MA24', 0.479], ['hour', 0.396], ['temp_min_Valencia', 0.235], ['temp_Valencia', 0.221], ['temp_Madrid', 0.185], ['wind_speed_Bilbao', 0.156], ['pressure_Madrid', 0.007], ['month', -0.041], ['weekday', -0.2], ['humidity_Madrid', -0.202], ['humidity_Barcelona', -0.301], ['humidity_Valencia', -0.315]];

  // Courbe simple : valeurs ys sur une grille, axe y gradué
  function lineChart(id, ys, { w = 460, h = 210, ymin, ymax, yticks = [], xlab = [], xname = '', yname = '', cap = '', color = 'ln2' }) {
    const L = 52, Rm = 12, Tm = 14, B = 40, iw = w - L - Rm, ih = h - Tm - B;
    const X = i => L + i * iw / (ys.length - 1), Y = v => Tm + ih - (v - ymin) / (ymax - ymin) * ih;
    const grid = yticks.map(v => `<line x1="${L}" y1="${Y(v)}" x2="${w - Rm}" y2="${Y(v)}" class="grid"/>${T(L - 6, Y(v) + 4, nf(v), 's mut', 'end')}`).join('');
    const xl = xlab.map(([i, s]) => T(X(i), h - B + 16, s, 's mut')).join('');
    const path = ys.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
    const dots = ys.map((v, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="2.6" class="dot"/>`).join('');
    return fig(`0 0 ${w} ${h}`, `${grid}<line x1="${L}" y1="${Tm + ih}" x2="${w - Rm}" y2="${Tm + ih}" class="ln"/>${xl}<path d="${path}" class="${color}"/>${dots}${T(L + iw / 2, h - 6, xname, 's mut')}${T(12, Tm + ih / 2, yname, 's mut', 'middle').replace('<text', `<text transform="rotate(-90 12 ${Tm + ih / 2})"`)}`, cap);
  }
  // Histogramme / barres verticales
  function bars(vals, { w = 460, h = 200, ymax, labels = [], cap = '', hi = [], yname = '', xname = '', fmt = nf }) {
    const L = 46, Rm = 8, Tm = 12, B = 38, iw = w - L - Rm, ih = h - Tm - B, bw = iw / vals.length;
    const b = vals.map((v, i) => `<rect x="${(L + i * bw + 1).toFixed(1)}" y="${(Tm + ih - v / ymax * ih).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(v / ymax * ih).toFixed(1)}" rx="2" class="${hi.includes(i) ? 'f2' : 'f1'}" opacity=".85"/>`).join('');
    const lb = labels.map(([i, s]) => T(L + (i + 0.5) * bw, h - B + 15, s, 's mut')).join('');
    return fig(`0 0 ${w} ${h}`, `${[0, ymax / 2, ymax].map(v => `<line x1="${L}" y1="${Tm + ih - v / ymax * ih}" x2="${w - Rm}" y2="${Tm + ih - v / ymax * ih}" class="grid"/>${T(L - 5, Tm + ih - v / ymax * ih + 4, fmt(v), 's mut', 'end')}`).join('')}${b}${lb}${T(L + iw / 2, h - 6, xname, 's mut')}${yname ? T(L, Tm - 2, yname, 's mut', 'start') : ''}`, cap);
  }
  // Barres horizontales (corrélations, paramètres, scores)
  function hbars(rows, { w = 460, rowH = 22, lw = 150, vmin = 0, vmax = 1, cap = '', fmt = v => v, signed = false }) {
    const h = rows.length * rowH + 16, iw = w - lw - 70, X = v => lw + (v - vmin) / (vmax - vmin) * iw, x0 = X(Math.max(vmin, 0));
    const body = rows.map(([name, v, cls], k) => { const y = 8 + k * rowH, xa = Math.min(X(v), x0), wb = Math.abs(X(v) - x0);
      return `${T(lw - 8, y + rowH / 2 + 4, name, 's', 'end')}<rect x="${xa.toFixed(1)}" y="${y + 3}" width="${Math.max(wb, 1).toFixed(1)}" height="${rowH - 6}" rx="3" class="${cls || (v < 0 ? 'f2' : 'f1')}" opacity=".85"/>${T((v < 0 ? xa - 4 : xa + wb + 4).toFixed(1), y + rowH / 2 + 4, fmt(v), 's mut', v < 0 ? 'end' : 'start')}`; }).join('');
    return fig(`0 0 ${w} ${h}`, `${signed ? `<line x1="${x0}" y1="4" x2="${x0}" y2="${h - 4}" class="ln"/>` : ''}${body}`, cap);
  }

  // ----- schémas fixes
  const figPipeline = fig('0 0 360 372', arrowDef('apip') + [
    ['CSV brut : 35 064 heures × 50 colonnes', 'parties 1-2', 'bx'],
    ['Prétraitement : °C, heure, jour, mois, écarts : 57 colonnes', 'partie 2', 'bx'],
    ['Découpe chronologique 70 / 15 / 15 + MinMax ajusté sur le train', 'instructions 5.1-5.4', 'b3'],
    ['Fenêtres : 24 heures × 57 variables → consommation de l’heure suivante', 'instructions 5.5-5.6', 'b1'],
    ['Réseau : MLP, CNN 1D, RNN, LSTM, GRU (PyTorch Lightning)', 'parties 6 à 12', 'b2'],
    ['Prédiction remise en MW (scaler_y) : MAE, MAPE, R², courbes', 'parties 5.9, 10, 11', 'bx'],
  ].map(([t, s, c], k) => `${box(10, 6 + k * 62, 340, 44, c)}${T(180, 25 + k * 62, t, 's b')}${T(180, 41 + k * 62, s, 's mut')}${k < 5 ? arr(180, 51 + k * 62, 180, 66 + k * 62, 'apip') : ''}`).join(''),
    'Le TP de bout en bout : des données horaires brutes à la prévision de l’heure suivante.');

  const figWindow = (() => {
    const cw = 13.4, x0 = 14, cells = n => Array.from({ length: n }, (_, i) => i);
    const row = (y, start, lab) => cells(30).map(i => `<rect x="${(x0 + i * cw).toFixed(1)}" y="${y}" width="${(cw - 2).toFixed(1)}" height="20" rx="2" class="${i >= start && i < start + 24 ? 'b1' : i === start + 24 ? 'b2' : 'bx'}"/>`).join('') + T(x0, y - 6, lab, 's', 'start');
    return fig('0 0 430 196', arrowDef('awin') + row(30, 0, 'X[0] : heures 0 à 23 (24 × 57)  →  y[0] = charge à 24 h')
      + row(90, 1, 'X[1] : heures 1 à 24  →  y[1] = heure 25')
      + row(150, 2, 'X[2] : heures 2 à 25  →  y[2] = heure 26 …')
      + `${box(14, 180, 12, 10, 'b1', 2)}${T(30, 189, 'dans la fenêtre (57 variables)', 's', 'start')}${box(250, 180, 12, 10, 'b2', 2)}${T(266, 189, 'cible (charge seule)', 's', 'start')}`,
      'Instruction 5.5 : <code>multivariate_data</code> fait glisser une fenêtre de 24 heures d’une heure à chaque exemple.');
  })();

  const figSplit = fig('0 0 440 150', `${box(10, 20, 294, 34, 'b1', 4)}${box(304, 20, 63, 34, 'b3', 4)}${box(367, 20, 63, 34, 'b2', 4)}
${T(157, 42, 'train 70 % : 24 544 h', 's b')}${T(335, 42, 'val 15 %', 's b')}${T(398, 42, 'test 15 %', 's b')}
${T(157, 14, 'heures 0 → 24 543', 's mut')}${T(335, 14, '5 259 h', 's mut')}${T(398, 14, '5 261 h', 's mut')}
${T(157, 74, '24 520 fenêtres', 's')}${T(335, 74, '5 235', 's')}${T(398, 74, '5 236', 's')}
<path d="M10 90 h294" class="ln3"/>${T(157, 106, 'scaler.fit(…) seulement ici : min et max du train', 's t2')}
${T(220, 132, 'Ordre du temps respecté : on apprend sur le passé, on teste sur le futur (2018).', 's mut')}`,
    'Instruction 5.1 : découpe chronologique, sans mélange. Chaque bloc perd ses 24 premières heures, qui servent seulement d’historique (24 544 − 24 = 24 520).');

  const figTabTemp = fig('0 0 440 200', arrowDef('att') + `${T(110, 16, 'a) tabulaire (partie 4, PyCaret)', 's b')}${T(330, 16, 'b) temporel (parties 5 à 12)', 's b')}
${Array.from({ length: 12 }, (_, i) => box(20 + i * 15, 80, 13, 18, i === 0 ? 'b2' : 'b1', 2)).join('')}${T(110, 74, '1 ligne = 1 heure t (56 variables)', 's mut')}
${arr(110, 104, 110, 136, 'att')}${box(60, 140, 100, 26, 'bx')}${T(110, 157, 'modèle', 's')}${T(110, 186, 'charge à l’heure t', 's')}
${Array.from({ length: 6 }, (_, r) => Array.from({ length: 10 }, (_, i) => `<rect x="${262 + i * 15}" y="${34 + r * 13}" width="13" height="11" rx="2" class="b1" opacity="${0.4 + r * 0.12}"/>`).join('')).join('')}
${T(337, 120, '24 heures passées × 57 variables', 's mut')}${arr(337, 126, 337, 136, 'att')}${box(287, 140, 100, 26, 'bx')}${T(337, 157, 'réseau', 's')}${T(337, 186, 'charge à l’heure t + 1', 's')}`,
    'Figure 2 de l’énoncé : la partie 4 prédit avec les variables du même instant, sans historique ; les réseaux lisent les 24 heures précédentes.');

  const figCnn = (() => {
    const rows = [['entrée x', '(32, 24, 57)', 24, 57], ['permute(0, 2, 1)', '(32, 57, 24)', 24, 57], ['Conv1d 57→64, k = 6', '(32, 64, 19)', 19, 64], ['MaxPool1d(2)', '(32, 64, 9)', 9, 64], ['Conv1d 64→64, k = 3', '(32, 64, 7)', 7, 64], ['MaxPool1d(2)', '(32, 64, 3)', 3, 64], ['Flatten', '(32, 192)', 0, 0], ['LazyLinear → 128', '(32, 128)', 0, 0], ['Linear → 1', '(32, 1)', 0, 0]];
    return fig('0 0 440 300', rows.map(([n, s, L, c], k) => { const y = 8 + k * 32;
      return `${T(150, y + 17, n, 's', 'end')}${L ? box(160, y + 4, L * 9, 18, k === 0 ? 'bx' : 'b1', 3) : box(160, y + 4, k === 6 ? 192 * 0.9 : k === 7 ? 128 * 0.9 : 6, 18, 'b2', 3)}${T(430, y + 17, s, 's mut', 'end')}`; }).join(''),
      'Partie 7 : la longueur temporelle (largeur des barres) fond de 24 à 3 ; les canaux passent de 57 variables à 64 filtres. Batch de 32.');
  })();

  const figRnn = fig('0 0 440 190', arrowDef('arnn') + [0, 1, 2, 3].map(k => { const x = 20 + k * 100, lab = ['x₁', 'x₂', '…', 'x₂₄'][k];
    return `${box(x, 70, 70, 44, 'b1')}${T(x + 35, 97, k === 2 ? '…' : 'cellule', 's b')}${arr(x + 35, 160, x + 35, 117, 'arnn')}${T(x + 35, 176, lab + (k === 2 ? '' : ' (57)'), 's')}${k < 3 ? arr(x + 72, 92, x + 98, 92, 'arnn') + T(x + 85, 84, ['h₁', 'h₂', 'h₂₃'][k], 's t1') : ''}${arr(x + 35, 68, x + 35, 40, 'arnn')}${T(x + 35, 32, k === 3 ? 'h₂₄ = sortie[:, -1]' : 'h' + ['₁', '₂', ''][k], 's ' + (k === 3 ? 'b t2' : 'mut'))}`; }).join('')
    + T(220, 14, 'Les mêmes poids à chaque pas ; on garde h₂₄ (256 valeurs) pour la couche Linear', 's mut'),
    'Partie 8 : le RNN lit les 24 heures dans l’ordre et résume l’historique dans son état caché h (256 valeurs).');

  const figLstm = fig('0 0 440 250', arrowDef('alstm') + `${box(40, 30, 360, 190, 'bx', 14)}
<line x1="10" y1="56" x2="430" y2="56" class="ln2" marker-end="url(#alstm)"/>${T(22, 48, 'c(t−1)', 's t1', 'start')}${T(428, 48, 'c(t)', 's t1', 'end')}
<circle cx="120" cy="56" r="11" class="b3"/>${T(120, 60, '×', 'b')}<circle cx="220" cy="56" r="11" class="b3"/>${T(220, 60, '+', 'b')}
<circle cx="220" cy="100" r="11" class="b3"/>${T(220, 104, '×', 'b')}<circle cx="330" cy="140" r="11" class="b3"/>${T(330, 144, '×', 'b')}
${box(98, 150, 44, 26, 'b1', 6)}${T(120, 167, 'σ  f', 's b')}${box(168, 150, 44, 26, 'b1', 6)}${T(190, 167, 'σ  i', 's b')}${box(228, 150, 52, 26, 'b2', 6)}${T(254, 167, 'tanh g', 's b')}${box(290, 182, 44, 26, 'b1', 6)}${T(312, 199, 'σ  o', 's b')}
<path d="M120 150 V67" class="ln"/><path d="M190 150 V112 H209" class="ln"/><path d="M254 150 V100 H231" class="ln"/><path d="M220 89 V67" class="ln"/>
<path d="M312 182 V140 H319" class="ln"/><path d="M220 56 H360 V100" class="ln"/>${box(340, 100, 40, 20, 'b2', 6)}${T(360, 114, 'tanh', 's')}<path d="M360 120 V140 H341" class="ln"/>
<path d="M10 236 H70 V196 H300" class="ln"/>${T(14, 230, 'h(t−1), x(t)', 's', 'start')}<path d="M330 151 V236 H430" class="ln2" marker-end="url(#alstm)"/>${T(428, 230, 'h(t)', 's t2', 'end')}`,
    'Partie 9 : la cellule LSTM. f oublie une part de la mémoire c, i et g écrivent du neuf, o choisit ce qui sort dans h. Quatre blocs de poids : quatre fois les paramètres du RNN.');

  // ----- générateurs propres au TP
  const fr = (x, d = 3) => COURSE.u.f(x, d);
  const uniq = l => [...new Set(l)];
  function mcq(q, good, lures, expl, d = 3, unit = '') {
    const fmt = v => `$${fr(v, d)}$${unit}`, g = fmt(good);
    let opts = uniq([good, ...lures].filter(Number.isFinite).map(fmt)), k = 1;
    while (opts.length < 4 && k < 40) { opts = uniq([...opts, fmt(good * (1 + (k % 2 ? 1 : -1) * 0.13 * Math.ceil(k / 2)) + (good === 0 ? k * 0.1 : 0))]); k++; }
    return { q, opts: [g, ...opts.filter(o => o !== g)].slice(0, 4), a: 0, expl };
  }
  const G = {
    // Paramètres d'une couche récurrente PyTorch (deux vecteurs de biais par bloc)
    rnnParams: () => {
      const kind = pick(['RNN', 'LSTM', 'GRU']), k = { RNN: 1, LSTM: 4, GRU: 3 }[kind], n = pick([57, 20, 10, 64, 128, 8]), h = pick([256, 128, 64, 32, 50]);
      const one = h * (n + h) + 2 * h;
      return mcq(R`Combien de paramètres compte <code>nn.${kind}(input_size=${n}, hidden_size=${h})</code> en PyTorch (une couche) ?`, k * one, [k * (h * (n + h) + h), one === k * one ? 2 * one : one, k * h * (n + h)],
        R`Un bloc = $W_{ih}$ ($${h}\times${n}$) + $W_{hh}$ ($${h}\times${h}$) + deux biais $b_{ih}$, $b_{hh}$ ($2\times${h}$) : $${h}\times(${n}+${h})+2\times${h}=${one}$. ${kind} a ${k} bloc${k > 1 ? 's' : ''} (${{ RNN: 'un seul', LSTM: 'f, i, g, o', GRU: 'r, z, n' }[kind]}) : $${k}\times${one}=${k * one}$. Le TP : RNN(57, 256) = 80 640, LSTM = 322 560. Keras ne compte qu’un biais par bloc : c’est le leurre $${k * (h * (n + h) + h)}$.`, 0);
    },
    // Paramètres d'une Conv1d
    conv1dParams: () => {
      const cin = pick([57, 64, 32, 10, 8]), cout = pick([64, 32, 16, 128]), k = pick([3, 5, 6, 2]);
      return mcq(R`Combien de paramètres pour <code>nn.Conv1d(in_channels=${cin}, out_channels=${cout}, kernel_size=${k})</code> ?`, cout * cin * k + cout, [cout * k + cout, cin * cout * k, (cin + cout) * k + cout],
        R`Chaque filtre couvre les ${cin} canaux sur ${k} pas de temps ($${cin}\times${k}$ poids) plus un biais, et il y a ${cout} filtres : $${cout}\times(${cin}\times${k})+${cout}=${cout * cin * k + cout}$. Le TP : Conv1d(57→64, k = 6) $=64\times342+64=21\,952$.`, 0);
    },
    // Longueur de sortie Conv1d (sans padding) puis MaxPool1d(2)
    conv1dLen: () => {
      const L = pick([24, 48, 168, 12, 36]), k = pick([3, 5, 6, 7]), m = pick(['conv', 'pool']);
      const lc = L - k + 1, lp = Math.floor(lc / 2);
      return m === 'conv'
        ? mcq(R`Fenêtre de ${L} pas de temps, <code>Conv1d(…, kernel_size=${k})</code> sans padding, stride 1. Quelle longueur en sortie ?`, lc, [L - k, L, Math.floor(L / k)], R`$L_{\text{out}}=L-k+1=${L}-${k}+1=${lc}$ : le filtre de ${k} cases tient en ${lc} positions. Le TP : $24-6+1=19$, puis $9-3+1=7$.`, 0)
        : mcq(R`Fenêtre de ${L} pas, Conv1d (k = ${k}, sans padding) puis <code>MaxPool1d(kernel_size=2)</code>. Quelle longueur après le pooling ?`, lp, [Math.ceil(lc / 2), lc, Math.floor(L / 2)], R`Convolution : $${L}-${k}+1=${lc}$. Pooling de 2 (stride 2 par défaut) : $\lfloor ${lc}/2\rfloor=${lp}$ (la dernière case est perdue si la longueur est impaire). Le TP : $19\to9$, $7\to3$.`, 0);
    },
    // Taille des jeux et nombre de fenêtres
    split: () => {
      const N = pick([35064, 8760, 17520, 10000, 26280]), w = pick([24, 48, 12, 168]), m = pick(['train', 'val']);
      const tr = Math.floor(N * 0.7), va = Math.floor(N * 0.15);
      return m === 'train'
        ? mcq(R`Série de ${nf(N)} heures, 70 % pour l’entraînement (<code>int(len*0.7)</code>), fenêtres de ${w} h. Combien de fenêtres d’entraînement crée <code>multivariate_data(…, 0, train_size, ${w})</code> ?`, tr - w, [tr, tr - w + 1, N - w], R`$\text{train\_size}=\lfloor0{,}7\times${N}\rfloor=${tr}$ ; la boucle va de $i=${w}$ à $${tr}-1$ : $${tr}-${w}=${tr - w}$ fenêtres. Le TP : $24\,544-24=24\,520$, le chiffre de l’énoncé.`, 0)
        : mcq(R`Série de ${nf(N)} heures découpée 70 / 15 / 15 (avec <code>int()</code>), fenêtres de ${w} h. Combien de fenêtres de validation ?`, va - w, [va, tr - w, va - w - 1], R`$\text{valid\_size}=\lfloor0{,}15\times${N}\rfloor=${va}$ ; les ${w} premières heures du bloc ne servent que d’historique : $${va}-${w}=${va - w}$. Le TP : $5\,259-24=5\,235$.`, 0);
    },
    // Mise à l'échelle MinMax et retour en MW
    minmax: () => {
      const lo = pick([18041, 20000, 15000, 18000]), hi = pick([41015, 40000, 38000, 42000]), m = pick(['to', 'back']);
      if (m === 'to') { const x = pick([25000, 28698, 32000, 30000, 22000]); const v = (x - lo) / (hi - lo);
        return mcq(R`MinMaxScaler ajusté sur le train : min $=${nfm(lo)}$ MW, max $=${nfm(hi)}$ MW. Quelle valeur normalisée pour $${nfm(x)}$ MW ?`, v, [x / hi, (x - lo) / hi, (hi - x) / (hi - lo)], R`$x'=\frac{x-\min}{\max-\min}=\frac{${x}-${lo}}{${hi - lo}}=${fr(v)}$. La perte MSE du TP se calcule sur ces valeurs entre 0 et 1 ; les métriques, elles, après retour en MW.`); }
      const p = pick([0.25, 0.5, 0.62, 0.8, 0.41]), v = lo + p * (hi - lo);
      return mcq(R`Le réseau prédit $${fr(p, 2)}$ (normalisé). Le scaler_y a pour min $${nfm(lo)}$ et max $${nfm(hi)}$ MW. Quelle prédiction en MW donne <code>scaler_y.inverse_transform</code> ?`, v, [p * hi, lo + p * hi, p * (hi - lo)], R`$x=\min+x'(\max-\min)=${lo}+${fr(p, 2)}\times${hi - lo}=${fr(v, 0)}$ MW. C’est ce que font <code>evaluate_model_with_predict</code> et les métriques <code>custom_MAE</code>, <code>custom_MAPE</code>, <code>custom_r2_score</code>.`, 0, ' MW');
    },
    // MAE, MAPE et R² sur trois heures
    metric: () => {
      const A = [pick([25000, 28000, 30000]), pick([31000, 32000, 27000]), pick([24000, 26000, 29000])], e = [pick([500, -800, 1000, -300]), pick([-1200, 600, 400, -500]), pick([700, -400, 900, -1000])];
      const F = A.map((a, i) => a + e[i]), m = pick(['mae', 'mape', 'r2']);
      const mae = e.reduce((s, x) => s + Math.abs(x), 0) / 3, mape = A.reduce((s, a, i) => s + Math.abs(e[i]) / a, 0) / 3 * 100;
      const mean = A.reduce((s, a) => s + a, 0) / 3, sse = e.reduce((s, x) => s + x * x, 0), sst = A.reduce((s, a) => s + (a - mean) ** 2, 0), r2 = 1 - sse / sst;
      const head = R`Trois heures : réel $A=(${A.map(nfm).join(';\\ ')})$ MW, prédit $F=(${F.map(nfm).join(';\\ ')})$ MW.`;
      if (m === 'mae') return mcq(head + ' Que vaut la MAE ?', mae, [e.reduce((s, x) => s + x, 0) / 3, Math.sqrt(sse / 3), mae * 3], R`$\text{MAE}=\frac1n\sum|A_t-F_t|=\frac{${e.map(x => Math.abs(x)).join('+')}}{3}=${fr(mae, 1)}$ MW. Sans valeur absolue, les erreurs de signes opposés se compensent (leurre) ; la racine de la moyenne des carrés est la RMSE.`, 1, ' MW');
      if (m === 'mape') return mcq(head + ' Que vaut la MAPE ?', mape, [mape / 100, mae / mean * 100 * 1.1, A.reduce((s, a, i) => s + Math.abs(e[i]) / F[i], 0) / 3 * 100 + 0.05], R`$\text{MAPE}=\frac1n\sum\left|\frac{A_t-F_t}{A_t}\right|=${fr(mape, 2)}\ \%$. On divise par la valeur <b>réelle</b> $A_t$ (pas la prédiction). Attention : <code>custom_MAPE</code> du TP renvoie une fraction ($${fr(mape / 100, 4)}$), pas des pourcents.`, 2, ' %');
      return mcq(head + R` Que vaut le $R^2$ ?`, r2, [1 - Math.sqrt(sse / sst), sse / sst, 1 - sse / 3 / mean], R`$\bar y=${fr(mean, 1)}$ ; $\sum(y_i-\hat y_i)^2=${nfm(sse)}$ ; $\sum(y_i-\bar y)^2=${nfm(Math.round(sst))}$ ; $R^2=1-\frac{${sse}}{${Math.round(sst)}}=${fr(r2)}$. $R^2=1$ : parfait ; $R^2=0$ : pas mieux que prédire la moyenne ; il peut être négatif.`, 3);
    },
    // Kelvin → Celsius et écart de température
    kelvin: () => {
      const k = pick([264.13, 288.15, 300.5, 313.33, 273.15, 295.6]), m = pick(['c', 'range']);
      if (m === 'c') return mcq(R`Une température OpenWeather vaut $${fr(k, 2)}$ K. Que vaut-elle en °C (instruction 2.2) ?`, k - 273.15, [k - 273, k + 273.15, (k - 32) / 1.8], R`$T_{°C}=T_K-273{,}15=${fr(k - 273.15, 2)}$ °C (0 K = −273,15 °C, l’exemple de l’énoncé). La formule en $/1{,}8$ concerne les Fahrenheit.`, 2, ' °C');
      const d = pick([2.5, 4, 0, 6.2, 1.1]);
      return mcq(R`temp_max $=${fr(k + d, 2)}$ K et temp_min $=${fr(k, 2)}$ K. Que vaut temp_range (instruction 2.3), après conversion en °C ?`, d, [d - 273.15, k + d - 273.15, (2 * k + d) / 2 - 273.15], R`Range $=\max-\min$. Un écart est le même en kelvins et en degrés Celsius (on retire 273,15 aux deux) : $${fr(d, 2)}$. C’est pourquoi l’ordre des cellules 2.2 et 2.3 ne change pas le résultat.`, 2, ' °C');
    },
    // Couche dense après Flatten (MLP) ou après le CNN
    flatDense: () => {
      const w = pick([24, 48, 12, 168]), f = pick([57, 10, 20, 30]), o = pick([128, 64, 32]);
      return mcq(R`MLP du TP : <code>Flatten</code> d’une fenêtre de ${w} pas × ${f} variables puis <code>Linear(…, ${o})</code>. Combien de paramètres pour cette couche ?`, w * f * o + o, [w * f * o, (w + f) * o + o, f * o + o],
        R`Flatten met bout à bout $${w}\times${f}=${w * f}$ valeurs ; la couche a $${w * f}\times${o}$ poids et ${o} biais : $${w * f * o + o}$. Le TP : $1\,368\times128+128=175\,232$.`, 0);
    },
  };

  COURSE.add({
    id: 'tp1', kind: 'TP 1', space: 'tp',
    title: 'TP 1 : réseaux récurrents pour prévoir la demande d’électricité',
    short: 'TP 1 · Prévision RNN',
    source: 'Lab1_ADL_Energy_Prediction_2026_2027.pdf + notebook + dataset',
    pitch: 'Prédire la consommation électrique espagnole de l’heure suivante à partir des 24 heures précédentes (charge et météo de 5 villes). On compare des modèles tabulaires (PyCaret), un MLP, un CNN 1D, un RNN, un LSTM et un GRU sous PyTorch Lightning, puis on interprète le meilleur par feature ablation.',
    lab: {
      folder: 'Lab 01 : Recurrent Neural Network for Electricity demand prediction',
      files: ['Lab1_ADL_Energy_Prediction_2026_2027.pdf', 'Lab1_ADL_EnergyPrediction_2026_ipynb.ipynb', 'dataset_forecasting_elect_demands.csv'],
      before: 'Avant la séance : ouvre le notebook dans Google Colab avec un GPU (Exécution > Modifier le type d’exécution > GPU T4), lis les fiches 1 à 5 (données, fenêtres, Lightning), puis les fiches 6 à 9 pour les modèles et l’interprétation. Le corrigé complet (TP1_corrige.ipynb) est dans le dossier TPs\\TP1 sur ton PC.',
      checklist: [
        { id: 'tp1-i1', group: 'Partie 1 : données', title: 'Instructions 1.1 à 1.5 : installer, télécharger, convertir le temps, valeurs manquantes, forme', hint: '35 064 × 50, aucune valeur manquante. Redémarrer la session après le pip de numpy si Colab le demande.', sec: 'tp1-donnees' },
        { id: 'tp1-i2', group: 'Partie 2 : prétraitement', title: 'Instructions 2.1 à 2.5 : heure, jour, mois, °C, écarts, index', hint: '.dt.hour / .dt.weekday / .dt.month ; − 273,15 ; max − min ; set_index("time").', sec: 'tp1-donnees' },
        { id: 'tp1-q1', group: 'Partie 2 : prétraitement', title: 'Question 1 : que remarques-tu sur la forme du dataset ?', hint: '35 064 × 57 : mêmes lignes, 50 − 1 + 3 + 5 colonnes ; 57 = 56 variables + la cible.', sec: 'tp1-donnees' },
        { id: 'tp1-q2', group: 'Partie 3 : visualisation', title: 'Question 2 : à quoi ressemble la distribution de la charge ?', hint: 'Bimodale (nuit vers 24 000 MW, jour vers 31 000 MW), de 18 041 à 41 015 MW.', sec: 'tp1-explo' },
        { id: 'tp1-q3', group: 'Partie 3 : visualisation', title: 'Question 3 : même mise à l’échelle pour les autres villes : que remarques-tu ?', hint: 'Toutes les villes en phase ; MA24 a deux pics par an (hiver, été) : relation en U avec la température.', sec: 'tp1-explo' },
        { id: 'tp1-q4', group: 'Partie 3 : visualisation', title: 'Question 4 : corrélations avec la charge : que remarques-tu ?', hint: 'Faibles (|r| ≤ 0,48) ; heure +0,40 ; humidité −0,3 ; Pearson ne voit que le linéaire.', sec: 'tp1-explo' },
        { id: 'tp1-q5', group: 'Partie 4 : PyCaret', title: 'Question 5 : y a-t-il un jeu de validation dans la partie Machine Learning ?', hint: 'Pas de jeu séparé : validation croisée à 5 plis sur les 80 % ; le test sert de hold-out.', sec: 'tp1-ml' },
        { id: 'tp1-i5', group: 'Partie 5 : préparation', title: 'Instructions 5.1 à 5.10 : découpe, normalisation, fenêtres, DataLoaders, BaseModel', hint: '24 544 / 5 259 / 5 261 h ; 24 520 / 5 235 / 5 236 fenêtres ; shuffle seulement pour le train.', sec: 'tp1-fenetres' },
        { id: 'tp1-i6', group: 'Parties 6-7 : MLP et CNN', title: 'Instructions 6.1 à 6.3 : MLP (5 époques)', hint: '191 873 paramètres ; trainer.fit(model, train_loader, val_loader).', sec: 'tp1-mlpcnn' },
        { id: 'tp1-q6', group: 'Parties 6-7 : MLP et CNN', title: 'Questions 6 et 7 : entraîner (3 époques) et tester le CNN 1D', hint: '59 137 paramètres ; permute pour Conv1d ; 24 → 19 → 9 → 7 → 3.', sec: 'tp1-mlpcnn' },
        { id: 'tp1-q8', group: 'Parties 8-9 : RNN et LSTM', title: 'Questions 8 et 9 : entraîner et tester le RNN', hint: '97 153 paramètres ; on garde h_n.', sec: 'tp1-rnn' },
        { id: 'tp1-q10', group: 'Parties 8-9 : RNN et LSTM', title: 'Questions 10 à 12 : définir, entraîner, tester le LSTM', hint: 'lstm1 = nn.LSTM(57, 256, batch_first=True) ; x[:, -1] ; 339 073 paramètres.', sec: 'tp1-rnn' },
        { id: 'tp1-q13', group: 'Partie 10 : optimiser', title: 'Question 13 : comparer les modèles sur les métriques', hint: 'Tableau MAE / MAPE / R² ; calcul global sur tout le test.', sec: 'tp1-eval' },
        { id: 'tp1-q14', group: 'Partie 10 : optimiser', title: 'Question 14 : ajouter une couche LSTM de 128', hint: 'La 1re couche renvoie toute la séquence ; 528 513 paramètres ; checkpoint lstm2.ckpt.', sec: 'tp1-eval' },
        { id: 'tp1-q15', group: 'Partie 10 : optimiser', title: 'Question 15 : les modèles de ML tiennent-ils compte de l’historique ? Conclusion ?', hint: 'Non : une ligne = un instant. Avec des retards (t−1, t−24…), ils redeviennent compétitifs.', sec: 'tp1-ml' },
        { id: 'tp1-q16', group: 'Partie 11 : interprétation', title: 'Question 16 : interpréter la feature ablation (idx = 50)', hint: 'Les dernières heures de « total load actual » dominent ; l’heure compte ; la météo très peu.', sec: 'tp1-xai' },
        { id: 'tp1-q17', group: 'Partie 12 : facultatif', title: 'Question 17 : modèle GRU', hint: 'nn.GRU(57, 256) : 241 920 paramètres (3 blocs).', sec: 'tp1-rnn' },
        { id: 'tp1-q18', group: 'Partie 12 : facultatif', title: 'Question 18 : CNN + RNN', hint: 'Conv1d (padding 1) → pool → permute → LSTM.', sec: 'tp1-eval' },
        { id: 'tp1-q19', group: 'Partie 12 : facultatif', title: 'Question 19 : ton meilleur modèle', hint: 'Plus d’époques, lr plus bas, EarlyStopping ; justifier par la validation, pas par le test.', sec: 'tp1-eval' },
      ],
    },
    sections: [
      // ------------------------------------------------------------------
      {
        id: 'tp1-donnees', title: 'Le jeu de données et le prétraitement (parties 1-2)', slides: 'énoncé p. 1-2 · notebook 1.1-2.5',
        summary: '4 ans de données horaires pour l’Espagne (35 064 heures, 2015-2018) : la consommation réelle (« total load actual », la cible) et 48 variables météo de 5 villes. Le prétraitement convertit le temps, ajoute heure, jour et mois, passe les températures en °C et crée 5 écarts de température : 35 064 × 57.',
        fiche: R`
${dl.why(R`<p>Le gestionnaire du réseau électrique doit produire à chaque instant ce qui est consommé : une prévision fiable pour l’heure suivante évite de démarrer des centrales pour rien (ou de manquer d’électricité). Le TP part du défi Kaggle <b>« Hourly energy demand generation and weather »</b> : consommation et production publiées par <b>ENTSOE</b>, prix de <b>Red Eléctrica de España</b>, météo achetée à l’<b>Open Weather API</b> pour Barcelone, Bilbao, Madrid, Séville et Valence. On ne garde que la <b>demande</b> et la <b>météo</b> : une série temporelle <b>multivariée</b>.</p>`)}
${figPipeline}
<h4>Partie 1 : charger et inspecter</h4>
${dl.table(['Instruction', 'Ce qu’on fait', 'Résultat sur le vrai fichier'], [
  ['1.1', R`Installer et importer : <code>pycaret-core</code>, <code>tsCaptum</code> (explicabilité, partie 11), pandas, sklearn, seaborn, plotly…`, R`Le pip fige <code>numpy==2.3.*</code> : si Colab affiche une erreur de version de numpy, <b>Exécution > Redémarrer la session</b> puis relancer depuis les imports.`],
  ['1.2', R`<code>!wget</code> du fichier puis <code>dataset = pd.read_csv(…)</code>`, '10,7 Mo, 35 065 lignes avec l’en-tête'],
  ['1.3', R`<code>pd.to_datetime(dataset["time"])</code> ; <code>dataset.isna().sum()</code>`, R`<code>datetime64[ns, UTC]</code> ; <b>0</b> valeur manquante dans les 50 colonnes`],
  ['1.4', R`<code>dataset.shape</code>`, R`<b>(35064, 50)</b> : 35 064 heures = 1 461 jours (2015 à 2018, dont 2016 bissextile)`],
  ['1.5', R`<code>dataset.head()</code>`, R`première heure : <code>2014-12-31 23:00:00+00:00</code>, soit minuit à Madrid`],
])}
<h4>Les 50 colonnes</h4>
${dl.ul([R`<code>time</code> (texte, converti en date) et la cible <b><code>total load actual</code></b> (MW, de 18 041 à 41 015).`, R`Par ville : <code>temp</code>, <code>temp_min</code>, <code>temp_max</code> (en <b>kelvins</b>), <code>pressure</code>, <code>humidity</code>, <code>wind_speed</code>, <code>wind_deg</code>, <code>rain_1h</code>, <code>clouds_all</code>, et <code>snow_3h</code> sauf pour Barcelone et Séville : 9 + 10 + 10 + 9 + 10 = <b>48</b> colonnes météo.`])}
<h4>Partie 2 : prétraiter</h4>
${walk({ id: 'tp1-pretraitement', title: 'Les cellules 2.1 à 2.5 complétées', steps: [
  ['Heure, jour de la semaine, mois (2.1)', `dataset['hour']    = dataset['time'].dt.hour
dataset['weekday'] = dataset['time'].dt.weekday
dataset['month']   = dataset['time'].dt.month`, R`L’accesseur <code>.dt</code> donne accès aux parties d’une colonne de dates. <code>weekday</code> : 0 = lundi, 6 = dimanche. L’heure est en <b>UTC</b> (l’Espagne est en UTC+1 l’hiver, UTC+2 l’été) : le pic de midi apparaît vers 11 h UTC.`],
  ['Kelvins → degrés Celsius (2.2)', `for city in cities:
  dataset[f"temp_max_{city}"] = dataset[f"temp_max_{city}"] - 273.15
  dataset[f"temp_min_{city}"] = dataset[f"temp_min_{city}"] - 273.15
  dataset[f"temp_{city}"]     = dataset[f"temp_{city}"] - 273.15`, R`15 colonnes converties. Exemple : Madrid va de 264,13 K à 313,33 K, soit de −9,0 °C à 40,2 °C.`],
  ['Écart de température par ville (2.3)', `  dataset[f"temp_range_{city}"] = temp_max - temp_min`, R`Un écart est le même en K et en °C : l’ordre 2.2 / 2.3 n’a pas d’importance. Remarque : chez OpenWeather, min et max sont les extrêmes <b>dans la zone de la ville à cet instant</b>, pas sur la journée ; l’écart est donc souvent 0 (médiane 0 à Valence, 1 à Barcelone).`],
  ['Le temps devient l’index (2.4), nouvelle forme (2.5)', `dataset = dataset.set_index("time")
print(dataset.shape)
dataset.head()`, R`L’index temporel permet les sélections par date (<code>df.loc['2016-01-01':'2019-01-01']</code>) et les graphiques en fonction du temps.`, '(35064, 57)'],
] })}
<h4>Question 1 : que remarques-tu sur la forme ?</h4>
${sol(R`<p><b>(35064, 57)</b>. Le nombre de lignes n’a pas changé : on n’a supprimé ni ajouté aucune heure (et il n’y avait aucune valeur manquante à retirer). Le nombre de colonnes passe de 50 à 57 : <code>time</code> est sortie des colonnes pour devenir l’index (−1), on a ajouté <code>hour</code>, <code>weekday</code>, <code>month</code> (+3) et cinq <code>temp_range_…</code> (+5) : $50-1+3+5=57$.</p><p>Ces 57 colonnes sont exactement les 57 variables de chaque pas de temps des réseaux : 56 variables explicatives + la charge elle-même (le <code>summary(model, (1, 24, 57))</code> de la partie 6). La conversion en °C n’ajoute pas de colonne : elle remplace les valeurs.</p>`, 'Voir la réponse')}
${dl.slide(R`<p>L’énoncé dit « predicted based on the <b>50 features</b> at the same moment » (partie 4 et 5). Après la partie 2, le tableau a 56 variables explicatives (57 colonnes moins la cible) ; le 50 correspond aux colonnes brutes du CSV. Et l’instruction 3.3 apparaît deux fois (3.3 puis 3.3), comme 3.5.</p>`)}
${dl.traps([R`Oublier de convertir <code>temp_min</code> et <code>temp_max</code> : seules les 5 colonnes <code>temp_…</code> seraient en °C.`, R`Après <code>set_index("time")</code>, il n’y a plus de colonne <code>time</code> : <code>dataset['time']</code> lève une KeyError (on passerait par <code>dataset.index.hour</code>).`, R`Relancer la cellule 2.2 une deuxième fois retire encore 273,15 : des températures de −250 °C. Toujours repartir de la cellule de chargement.`, R`Les heures sont en UTC : « hour = 11 » est midi ou 13 h en Espagne.`])}
${dl.recap([R`35 064 heures × 50 colonnes, 0 valeur manquante ; après prétraitement 35 064 × 57.`, R`57 = 56 variables explicatives + la cible <code>total load actual</code>.`, R`Ajouts : hour, weekday, month, 5 temp_range ; températures − 273,15.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'tp1-explo', title: 'Visualiser et corréler : ce que disent les données (partie 3)', slides: 'énoncé p. 2 · notebook 3.1-3.7',
        summary: 'La charge a une distribution bimodale (heures de nuit et heures de jour), un cycle quotidien très marqué, un creux le week-end et deux pics par an (chauffage l’hiver, climatisation l’été). Aucune variable météo n’est fortement corrélée linéairement à la charge ; son propre passé, si (autocorrélation 0,95 à une heure).',
        fiche: R`
${dl.why(R`<p>Avant de choisir un modèle, on regarde la cible : sa forme (pour comprendre ce qu’il faut prédire), ses cycles (pour savoir quel historique donner au réseau) et ses liens avec les autres variables (pour savoir lesquelles comptent).</p>`)}
<h4>Instruction 3.1 et question 2 : la distribution de la charge</h4>
${bars(HIST, { ymax: 3500, hi: [5, 11], labels: [[0, '18 041'], [5, '23 784'], [11, '30 677'], [19, '41 015']], xname: 'total load actual (MW), 20 classes', yname: 'nombre d’heures', cap: 'Exécution réelle : histogramme de la charge. Deux bosses (en couleur) : vers 24 000 MW et vers 31 000 MW.' })}
${sol(R`<p>La distribution n’est <b>pas gaussienne</b> : elle est <b>bimodale</b>. Un premier mode vers 24 000 MW correspond aux heures creuses (nuit, week-end), un second vers 31 000 MW aux heures pleines de la journée ; entre les deux, un creux vers 28 000 MW. Elle s’étend de 18 041 à 41 015 MW, moyenne 28 698 MW, médiane 28 902 MW, écart-type 4 576 MW. Ces deux régimes viennent du cycle jour / nuit : l’heure sera une variable importante.</p>`, 'Voir la réponse à la question 2')}
${axes([['Axe x', 'La consommation horaire en MW, découpée en classes (le notebook trace une densité lissée, kde : même forme, sans barres).'], ['Axe y', 'Le nombre d’heures (ou la densité) dans chaque classe.'], ['À voir', 'Deux bosses, pas une cloche. Une prédiction « moyenne » (28 700 MW) serait fausse presque tout le temps.']])}
<h4>Le cycle quotidien (calculé sur tout le fichier)</h4>
${lineChart('h', HOUR, { ymin: 22000, ymax: 33000, yticks: [22000, 26000, 30000], xlab: [[0, '0 h'], [6, '6 h'], [12, '12 h'], [18, '18 h'], [23, '23 h']], xname: 'heure (UTC)', yname: 'charge moyenne (MW)', cap: 'Charge moyenne par heure UTC : creux à 2-3 h (22 786 MW), pics à 11 h (32 193) et 19 h (32 223). Soit 12-13 h et 20-21 h en Espagne.' })}
<p>Par jour de la semaine : du lundi au vendredi entre 29 119 et 29 740 MW, samedi 27 415, dimanche 26 356. Par mois : janvier (29 793) et juillet (29 933) en haut, avril (27 597) et octobre (27 676) en bas.</p>
<h4>Instructions 3.2 à 3.4 et question 3 : température et MA24</h4>
${dl.table(['Ville', 'Moyenne', 'Écart-type', 'Min', 'Max'], [['Barcelona', '16,7 °C', '6,7', '−10,9', '36,0'], ['Bilbao', '13,3 °C', '6,8', '−6,3', '39,3'], ['Madrid', '15,1 °C', '9,3', '−9,0', '40,2'], ['Seville', '20,0 °C', '8,1', '−2,1', '42,5'], ['Valencia', '17,6 °C', '7,2', '−4,3', '38,0']])}
<p><b>MA24</b> = <code>rolling(24).mean()</code> : la moyenne des 24 dernières heures (moyenne mobile ; les 23 premières valeurs sont NaN). Elle efface le cycle jour / nuit et laisse voir les tendances de fond. Pour superposer température et MA24 malgré leurs unités différentes, on les ramène toutes entre 0 et 1 avec un <b>MinMaxScaler</b> (instruction 3.4).</p>
${lineChart('m', MONTH, { ymin: 27000, ymax: 30500, yticks: [27000, 28500, 30000], xlab: [[0, 'jan'], [3, 'avr'], [6, 'juil'], [9, 'oct'], [11, 'déc']], xname: 'mois', yname: 'charge moyenne (MW)', color: 'ln3', cap: 'Charge moyenne par mois : deux pics (hiver et été), deux creux (printemps et automne).' })}
${sol(R`<p>Après mise à l’échelle, les températures des cinq villes suivent <b>le même cycle annuel</b>, en phase (Séville la plus chaude, Bilbao la plus fraîche, Madrid le plus d’amplitude : climat continental). La MA24, elle, a <b>deux pics par an</b> : en hiver (chauffage) et en été (climatisation), avec des creux au printemps et à l’automne. La relation entre température et consommation n’est donc <b>pas linéaire</b> mais <b>en U</b> : on consomme plus quand il fait froid <i>et</i> quand il fait chaud. On voit aussi des dents de scie hebdomadaires (week-ends plus bas) et des creux aux fêtes (Noël, mois d’août).</p>`, 'Voir la réponse à la question 3')}
<h4>Instructions 3.5 à 3.7 et question 4 : la corrélation de Pearson</h4>
${dl.def(R`$r_{XY}=\dfrac{\sum_i (x_i-\bar x)(y_i-\bar y)}{\sqrt{\sum_i (x_i-\bar x)^2}\sqrt{\sum_i (y_i-\bar y)^2}}\in[-1;1]$ mesure une relation <b>linéaire</b>. En pandas : <code>df_viz.corr(method="pearson")</code>, puis <code>['total load actual'].sort_values(ascending=False)</code>.`)}
${hbars(CORR.map(([n, v]) => [n, v]), { vmin: -0.35, vmax: 0.5, signed: true, lw: 140, fmt: v => String(v.toFixed(2)).replace('.', ','), cap: 'Exécution réelle : quelques corrélations avec total load actual (sur 57 + MA24).' })}
${sol(R`<p>Aucune variable n’est <b>fortement</b> corrélée à la charge (toutes $|r|\le0{,}48$). En tête, <b>MA24</b> (0,48), mais elle est calculée à partir de la cible elle-même : ce n’est pas une variable explicative indépendante (et elle n’entre pas dans les modèles). Puis <b>hour</b> (0,40) : la charge suit le cycle jour / nuit. Les <b>températures</b> sont faiblement positives (0,15 à 0,24), l’<b>humidité</b> négative (−0,20 à −0,32 : l’air est plus humide la nuit, quand on consomme moins), <b>weekday</b> négatif (−0,20 : week-end plus bas) ; pression, pluie, neige et nuages sont autour de 0.</p><p>Limite : Pearson ne voit que le <b>linéaire</b>. La relation en U avec la température et le cycle de l’heure (23 h est proche de 0 h) sont sous-estimés. Le meilleur indicateur est le <b>passé de la charge</b> : autocorrélation 0,95 à une heure, 0,70 à 24 heures, 0,66 à une semaine. C’est l’argument pour donner aux réseaux une <b>fenêtre d’historique</b>.</p>`, 'Voir la réponse à la question 4')}
${dl.traps([R`Lire la corrélation 0,48 de MA24 comme « une bonne variable » : c’est la cible lissée, une fuite d’information.`, R`Conclure qu’une corrélation proche de 0 veut dire « aucun lien » : la température a un lien fort mais en U.`, R`La MA24 n’est pas « la moyenne de chaque jour calendaire » : c’est une moyenne <b>glissante</b> sur les 24 dernières heures.`, R`La mise à l’échelle de la partie 3 (sur tout le fichier) sert à <b>visualiser</b> ; celle des modèles (partie 5) s’ajuste sur le train seulement.`])}
${dl.recap([R`Distribution bimodale : nuit vers 24 000 MW, jour vers 31 000 MW.`, R`Cycles : quotidien (pics 11 h et 19 h UTC), hebdomadaire (week-end bas), annuel (deux pics : hiver et été).`, R`Corrélations faibles ; hour +0,40, humidité −0,3 ; Pearson = linéaire seulement ; autocorrélation à 1 h : 0,95.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'tp1-ml', title: 'Les modèles tabulaires de PyCaret et la question de l’historique (parties 4 et 10)', slides: 'énoncé p. 3 · notebook 4.1-4.4',
        summary: 'PyCaret compare en quelques lignes une vingtaine de régresseurs classiques (forêts, boosting, régressions…) par validation croisée à 5 plis sur les 80 % premiers, puis prédit les 20 % restants. Chaque heure y est traitée seule, avec les variables du même instant : le modèle ne voit aucun historique de la charge.',
        fiche: R`
${dl.why(R`<p>Avant de sortir les réseaux de neurones, on se donne un point de comparaison : que font les meilleurs modèles « classiques » de machine learning ? PyCaret (Moez Ali, 2020) est une bibliothèque <i>low-code</i> qui entraîne et classe une vingtaine de modèles en un appel.</p>`)}
${figTabTemp}
${walk({ id: 'tp1-pycaret', title: 'Partie 4 complétée', steps: [
  ['Découpe 80 / 20 dans l’ordre du temps (4.1)', `train_size = int(len(dataset) * 0.8)
train = dataset.iloc[:train_size]
test = dataset.iloc[train_size:]
print("train :", train.shape)
print("test  :", test.shape)`, R`<code>iloc</code> découpe par position, donc <b>chronologiquement</b> : on apprend sur 2015 à fin 2017 et on teste sur 2018. Un <code>train_test_split</code> mélangé ferait tester sur des heures voisines d’heures vues à l’entraînement (score trop optimiste).`, 'train : (28051, 57)\ntest  : (7013, 57)'],
  ['Préparer l’expérience (4.2)', `from pycaret.regression import *
s = setup(data=train, test_data=test, target="total load actual",
          fold=5, transform_target=False, session_id=123, use_gpu=True)`, R`<code>target</code> : la colonne à prédire ; <code>fold=5</code> : validation croisée à 5 plis ; <code>session_id</code> : graine (résultats reproductibles) ; <code>use_gpu=True</code> exige un GPU (sinon mettre False).`],
  ['Comparer, prédire, tracer (4.3-4.4)', `best = compare_models()
predictions = predict_model(best, data=test)
px.line(predictions, x=predictions.index, y=["total load actual", "prediction_label"])`, R`<code>compare_models</code> renvoie le tableau des scores moyens de validation croisée (MAE, MSE, RMSE, R², RMSLE, MAPE), trié par R², et le meilleur modèle. <code>predict_model</code> ajoute la colonne <code>prediction_label</code>.`],
] })}
<h4>Question 5 : y a-t-il un jeu de validation ?</h4>
${sol(R`<p>Pas de jeu de validation <b>séparé</b> : seulement train (80 %) et test (20 %). La validation est faite <b>à l’intérieur</b> du train par <b>validation croisée à 5 plis</b> (<code>fold=5</code>) : le train est coupé en 5 morceaux, chaque modèle est entraîné 5 fois sur 4 morceaux et évalué sur le 5e ; les scores de <code>compare_models</code> sont les moyennes de ces 5 évaluations. Le test (<code>test_data</code>) reste un <b>hold-out</b> pour la prédiction finale.</p><p>Nuance : les plis par défaut de PyCaret sont des <code>KFold</code> classiques ; pour une série temporelle, <code>fold_strategy="timeseries"</code> (validation toujours dans le futur de l’entraînement) serait plus rigoureux. En deep learning (partie 5), on aura un vrai jeu de validation de 15 %.</p>`, 'Voir la réponse')}
<h4>Question 15 : les modèles de ML tiennent-ils compte de l’historique ?</h4>
${sol(R`<p><b>Non.</b> Chaque ligne (une heure) est traitée indépendamment, avec ses 56 variables du même instant (figure 2.b) : mélanger l’ordre des lignes ne changerait rien pour eux. Ils ne voient en particulier <b>jamais la charge des heures précédentes</b>, qui est l’information la plus utile (autocorrélation 0,95 à une heure). Les réseaux des parties 6 à 12 reçoivent, eux, une fenêtre de 24 heures qui contient la charge passée : ils font nettement mieux.</p><p><b>Conclusion</b> : pour une série temporelle, l’historique est décisif ; les modèles séquentiels l’exploitent directement. Mais la comparaison n’est pas une victoire « réseaux contre arbres » : en ajoutant à la main des colonnes de retard (charge à t−1, t−2, t−24, t−168), un gradient boosting redevient très compétitif (voir le tableau). Ce qui compte d’abord, c’est l’information donnée au modèle.</p>`, 'Voir la réponse')}
<h4>Ce que l’historique change pour un modèle tabulaire (expérience complémentaire)</h4>
${dl.table(['Modèle (scikit-learn, découpe 80 / 20 de la partie 4)', 'MAE (MW)', 'MAPE', 'R²'], [
  ['Régression linéaire, variables du même instant', '3 028', '10,56 %', '0,317'],
  ['Extra Trees, même instant', '1 923', '6,65 %', '0,647'],
  ['Gradient boosting, même instant', '1 907', '6,61 %', '0,655'],
  ['Naïf : charge de l’heure précédente', '1 051', '3,72 %', '0,904'],
  ['Régression linéaire + retards (t−1, t−2, t−3, t−24, t−168)', '589', '2,07 %', '0,963'],
  ['<b>Gradient boosting + retards</b>', '<b>366</b>', '1,28 %', '0,984'],
])}
<p>Sans historique, les meilleurs modèles tabulaires (forêts, boosting : ce que <code>compare_models</code> met en tête en général) plafonnent vers 1 900 MW, moins bien que la simple persistance. Avec cinq colonnes de retard, le gradient boosting tombe à 366 MW : autant que le meilleur réseau du TP (372 MW). Le jeu de test n’est pas exactement le même (les 20 % finaux contre les 15 % finaux), mais l’ordre de grandeur est clair : <b>l’information donnée au modèle compte plus que le type de modèle</b>.</p>
${dl.traps([R`Mélanger avant de découper une série temporelle : fuite du futur vers l’entraînement.`, R`Croire qu’il n’y a « aucune validation » en partie 4 : il y en a une, la validation croisée.`, R`<code>use_gpu=True</code> sans GPU : erreur ou modèles qui ignorent le GPU ; passer à False.`, R`Comparer partie 4 et réseaux sans dire que les premiers n’ont pas l’historique : la conclusion porte sur l’information, pas seulement sur le modèle.`])}
${dl.recap([R`80 / 20 chronologique : 28 051 / 7 013 heures.`, R`Validation : croisée à 5 plis dans le train ; test = hold-out.`, R`Tabulaire = une heure à la fois, sans historique ; ajouter des retards change tout.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'tp1-fenetres', title: 'Fenêtres glissantes, découpage 70/15/15 et normalisation (partie 5)', slides: 'énoncé p. 4 · notebook 5.1-5.6',
        summary: 'On découpe dans l’ordre du temps (70 / 15 / 15), on normalise entre 0 et 1 avec un MinMaxScaler ajusté sur le train seulement, puis on fabrique des couples (24 heures × 57 variables → charge de l’heure suivante) : 24 520 fenêtres d’entraînement, 5 235 de validation, 5 236 de test.',
        fiche: R`
${dl.why(R`<p>Un réseau supervisé apprend à partir de couples (entrée, vérité). Une série temporelle n’en a pas : il faut les fabriquer. On découpe l’historique en <b>fenêtres glissantes</b> : les 24 dernières heures (toutes les variables) servent d’entrée, la charge de l’heure suivante de cible. Et pour qu’un écart de 20 000 MW ne domine pas une humidité entre 0 et 100, on met toutes les variables à la même échelle.</p>`)}
${figSplit}
${walk({ id: 'tp1-fenetres', title: 'Instructions 5.1 à 5.6', steps: [
  ['Tailles et fenêtre (5.1)', `train_size = int(len(dataset) * 0.70)
valid_size = int(len(dataset) * 0.15)
test_size  = len(dataset) - train_size - valid_size
window_length = 24
print(train_size, valid_size, test_size)`, R`Des <b>nombres d’heures</b> (des entiers), pas des DataFrames : les fonctions suivantes s’en servent comme indices. 24 h = un cycle quotidien complet dans chaque entrée.`, '24544 5259 5261'],
  ['Normaliser sans tricher (5.3-5.4)', `def normalize_dataset(X, y):
  scaler_X = MinMaxScaler(feature_range=(0, 1))
  scaler_y = MinMaxScaler(feature_range=(0, 1))
  scaler_X.fit(X[:train_size])
  scaler_y.fit(y[:train_size])
  X_norm = scaler_X.transform(X)
  y_norm = scaler_y.transform(y)
  return scaler_y, np.concatenate((X_norm, y_norm), axis=1)

X = dataset[dataset.columns.drop('total load actual')].values   # 56 colonnes
y = dataset['total load actual'].values.reshape(-1, 1)          # sklearn veut du 2D
scaler_y, dataset_norm = normalize_dataset(X, y)                # (35064, 57)`, R`$x'=\frac{x-\min}{\max-\min}$, avec le min et le max <b>du train seulement</b> (<code>fit</code>), appliqués partout (<code>transform</code>). Ajuster sur tout le fichier ferait fuiter les extrêmes de 2018 dans l’entraînement. La cible est remise en <b>dernière colonne</b> (indice 56) et garde son propre <code>scaler_y</code> pour revenir en MW. Des valeurs de validation ou de test peuvent sortir un peu de [0 ; 1] : c’est normal.`],
  ['Fabriquer les fenêtres (5.5-5.6)', `def multivariate_data(dataset, target, start_index, end_index, history_size, step=1):
    data, labels = [], []
    start_index = start_index + history_size
    if end_index is None:
        end_index = len(dataset)
    for i in range(start_index, end_index):
        indices = range(i - history_size, i, step)
        data.append(dataset[indices])     # heures i-24 … i-1, les 57 colonnes
        labels.append(target[i])          # charge à l'heure i
    return np.array(data), np.array(labels)

X_train, y_train = multivariate_data(dataset_norm, dataset_norm[:, -1], 0, train_size, window_length)
X_val, y_val = multivariate_data(dataset_norm, dataset_norm[:, -1], train_size, train_size + valid_size, window_length)
X_test, y_test = multivariate_data(dataset_norm, dataset_norm[:, -1], train_size + valid_size, len(dataset) - 1, window_length)
len(X_train), len(X_val), len(X_test)`, R`Pour la cible de l’heure $i$, l’entrée est faite des heures $i-24$ à $i-1$ : la <b>charge passée</b> est dedans (colonne 56), mais <b>pas</b> la météo de l’heure $i$. Chaque bloc perd ses 24 premières heures (historique seulement), et le test s’arrête à <code>len(dataset) - 1</code> : une heure de moins. Formes : <code>X_train</code> (24 520, 24, 57), <code>y_train</code> (24 520,).`, '(24520, 5235, 5236)'],
] })}
${figWindow}
${dl.table(['Bloc', 'Heures', 'Fenêtres', 'Calcul'], [['train', '24 544', '<b>24 520</b>', '24 544 − 24'], ['validation', '5 259', '<b>5 235</b>', '5 259 − 24'], ['test', '5 261', '<b>5 236</b>', '5 261 − 24 − 1 (fin à len − 1)']])}
${dl.traps([R`<code>fit</code> du scaler sur tout le dataset : fuite d’information (le modèle « connaît » le min et le max du futur).`, R`Croire que la fenêtre contient l’heure à prédire : elle s’arrête à $i-1$.`, R`Oublier <code>reshape(-1, 1)</code> : le MinMaxScaler refuse un vecteur 1D.`, R`Écrire <code>train_size = dataset[:…]</code> : il faut un entier, pas un DataFrame.`, R`Les fenêtres de validation ne débordent pas sur le train : <code>start_index + history_size</code> les fait commencer 24 heures après le début du bloc.`])}
${dl.recap([R`70 / 15 / 15 chronologique : 24 544 / 5 259 / 5 261 heures → 24 520 / 5 235 / 5 236 fenêtres.`, R`MinMax (0, 1) ajusté sur le train ; cible en colonne 56 avec son <code>scaler_y</code>.`, R`Une fenêtre = (24, 57) : heures $i-24$ à $i-1$ → charge à l’heure $i$.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'tp1-lightning', title: 'Dataset, DataLoader et PyTorch Lightning (partie 5)', slides: 'énoncé p. 4 · notebook 5.7-5.10, 6.2',
        summary: 'TimeSeriesDataset transforme les tableaux numpy en tenseurs ; les DataLoaders servent des mini-lots de 32 (mélangés pour le train seulement) ; BaseModel (LightningModule) regroupe l’étape d’entraînement, de validation, de test et de prédiction, la perte MSE, l’optimiseur Adam (lr 6e-3) et la journalisation ; Trainer, CSVLogger et ModelCheckpoint pilotent l’entraînement.',
        fiche: R`
${dl.why(R`<p>En PyTorch « pur », on écrit soi-même la boucle d’entraînement (époques, mini-lots, <code>zero_grad</code>, <code>backward</code>, <code>step</code>, validation, sauvegarde…). <b>PyTorch Lightning</b> range ce code dans une classe et fait tourner la boucle pour nous : on décrit <i>ce qui se passe sur un lot</i>, le <code>Trainer</code> s’occupe du reste (GPU, époques, journaux, checkpoints).</p>`)}
${walk({ id: 'tp1-lightning', title: 'De numpy au Trainer', steps: [
  ['Le Dataset (5.7)', `class TimeSeriesDataset(Dataset):
    def __init__(self, data, labels):
        self.data = data
        self.labels = labels
    def __len__(self):
        return len(self.data)
    def __getitem__(self, idx):
        x = torch.tensor(self.data[idx], dtype=torch.float32)
        y = torch.tensor(self.labels[idx], dtype=torch.float32)
        return x, y`, R`Un <code>Dataset</code> PyTorch doit dire combien il a d’exemples (<code>__len__</code>) et rendre le n-ième (<code>__getitem__</code>) : ici une fenêtre (24, 57) et sa cible, en float32 (le type des poids).`],
  ['Les DataLoaders (5.8, à compléter)', `train_loader = DataLoader(train_dataset, batch_size=32, shuffle=True,  num_workers=0)
val_loader   = DataLoader(val_dataset,   batch_size=32, shuffle=False, num_workers=0)
test_loader  = DataLoader(test_dataset,  batch_size=32, shuffle=False, num_workers=0)
print(len(train_loader), len(val_loader), len(test_loader))`, R`Le DataLoader empile 32 exemples en un lot de forme (32, 24, 57). <b>Train mélangé</b> : chaque fenêtre est autonome (elle porte son historique), et mélanger évite que des lots successifs soient presque identiques. <b>Validation et test dans l’ordre</b> : les courbes réel / prédit et l’animation suivent le temps. $\lceil24\,520/32\rceil=767$ lots par époque.`, '767 164 164'],
  ['Les métriques (5.9)', `def custom_MAE(y_true, y_pred, scaler):
    y_true = scaler.inverse_transform(y_true.detach().cpu().numpy().reshape(-1, 1))
    y_pred = scaler.inverse_transform(y_pred.detach().cpu().numpy().reshape(-1, 1))
    return np.mean(np.abs(y_true - y_pred))`, R`Les métriques se calculent en <b>MW</b>, après <code>inverse_transform</code> ; <code>detach().cpu().numpy()</code> sort le tenseur du graphe de calcul et du GPU. MAPE et R² suivent le même modèle (voir la fiche Métriques).`],
  ['Le LightningModule (5.10)', `class BaseModel(LightningModule):
    def __init__(self, model, loss_fn, scaler_y, lr=6e-3):
        super().__init__()
        self.model, self.loss_fn, self.lr, self.scaler_y = model, loss_fn, lr, scaler_y
    def forward(self, x):
        return self.model(x)
    def training_step(self, batch, batch_idx):
        x, y = batch
        y_pred = self(x).squeeze()          # (32, 1) -> (32,)
        loss = self.loss_fn(y_pred, y)      # MSE sur les valeurs normalisées
        self.log_dict({"train_loss": loss, ...}, on_step=True, on_epoch=True, prog_bar=True)
        return loss                         # Lightning fait backward() et step()
    # validation_step et test_step : idem, avec "val_…" et "test_…"
    def predict_step(self, batch, batch_idx, dataloader_idx=0):
        x, y = batch
        return self(x).squeeze()
    def configure_optimizers(self):
        return torch.optim.Adam(self.parameters(), lr=self.lr)`, R`Un même <code>BaseModel</code> enveloppe tous les réseaux (MLP, CNN, RNN, LSTM, GRU) : seul <code>model</code> change. <code>squeeze()</code> aligne la forme de la prédiction sur celle de la cible (sinon MSELoss diffuse (32, 1) contre (32,) en (32, 32) : faux et silencieux). <code>on_step</code> et <code>on_epoch</code> créent les colonnes <code>train_loss_step</code> et <code>train_loss_epoch</code> du CSV.`],
  ['Entraîner (6.2, à compléter)', `loss_fn = nn.MSELoss()
csv_logger = CSVLogger(LOG_DIR, name="mlp", version='')
model = BaseModel(mlp_model, loss_fn, scaler_y=scaler_y)
checkpoint_callback = ModelCheckpoint(".", filename="mlp", monitor="val_loss", save_top_k=1, mode="min")
trainer = Trainer(max_epochs=5, deterministic=True, logger=csv_logger, callbacks=[checkpoint_callback])
trainer.fit(model, train_dataloaders=train_loader, val_dataloaders=val_loader)`, R`<code>CSVLogger</code> écrit <code>logs/mlp/metrics.csv</code> (lu par <code>plot_metrics("mlp")</code>). <code>ModelCheckpoint</code> garde dans <code>./mlp.ckpt</code> l’époque de plus petite <code>val_loss</code>. <code>fit</code> enchaîne pour chaque époque les 767 lots d’entraînement puis la validation.`],
  ['Tester et prédire (6.3, à compléter)', `plot_metrics("mlp")
res_mlp = trainer.test(model, dataloaders=test_loader, ckpt_path="best")
mlp_preds = evaluate_model_with_predict(trainer, model, test_loader, scaler_y)
create_animated_plot(mlp_preds)`, R`<code>ckpt_path="best"</code> recharge la meilleure époque avant le test. <code>evaluate_model_with_predict</code> appelle <code>trainer.predict</code>, remet tout en MW, trace réel (bleu) contre prédit (rouge pointillé) et renvoie un DataFrame <code>pred</code> / <code>y_true</code> ; <code>create_animated_plot</code> anime les 100 premières heures.`],
] })}
${dl.table(['Objet', 'Rôle', 'Réglage du TP'], [['Dataset', 'rend un exemple (x, y)', 'TimeSeriesDataset, float32'], ['DataLoader', 'fait des lots', '32 ; shuffle train seulement'], ['LightningModule', 'ce qui se passe sur un lot', 'BaseModel, MSELoss, Adam 6e-3'], ['Trainer', 'la boucle', 'max_epochs 5 (MLP) ou 3, deterministic=True'], ['CSVLogger', 'journal des métriques', 'logs/&lt;nom&gt;/metrics.csv'], ['ModelCheckpoint', 'sauve la meilleure époque', 'monitor val_loss, mode min']])}
${dl.traps([R`<code>shuffle=True</code> sur le test : les courbes réel / prédit deviennent du bruit (les métriques, elles, ne changent pas).`, R`Oublier <code>val_dataloaders</code> dans <code>fit</code> : pas de <code>val_loss</code>, et ModelCheckpoint qui la surveille échoue.`, R`Relancer une cellule d’entraînement crée <code>mlp-v1.ckpt</code> : <code>"lstm2.ckpt"</code> de la partie 11 désigne alors l’ancien fichier.`, R`<code>LazyLinear</code> doit voir une entrée avant l’entraînement : c’est le rôle de l’appel à <code>summary(model, (1, 24, 57))</code> juste après la création.`, R`La perte (MSE) est sur les valeurs normalisées ; MAE et MAPE sont en MW : des ordres de grandeur sans rapport.`])}
${dl.recap([R`Dataset (len, getitem) → DataLoader (lots de 32) → LightningModule (steps, optimiseur) → Trainer (fit, test, predict).`, R`Train mélangé, validation et test dans l’ordre ; 767 / 164 / 164 lots.`, R`MSELoss, Adam lr 6e-3, meilleure époque selon val_loss, test avec ckpt_path="best".`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'tp1-mlpcnn', title: 'MLP et CNN 1D : formes et paramètres (parties 6-7)', slides: 'énoncé p. 5 · notebook 6.1, 7.1',
        summary: 'Le MLP aplatit la fenêtre (24 × 57 = 1 368 valeurs) puis passe par deux couches de 128 : 191 873 paramètres, sans notion d’ordre. Le CNN 1D fait glisser des filtres le long du temps (Conv1d k = 6 puis k = 3, max pooling) : 59 137 paramètres, la longueur passe de 24 à 3.',
        fiche: R`
${dl.why(R`<p>Le MLP et le CNN servent de références avant les réseaux récurrents : le MLP voit les 1 368 nombres de la fenêtre comme un sac sans ordre ; le CNN 1D cherche des <b>motifs locaux dans le temps</b> (une montée de quelques heures, un creux), avec les mêmes filtres partout ; le RNN lira la fenêtre dans l’ordre.</p>`)}
<h4>Le MLP (instruction 6.1)</h4>
${dl.table(['Couche', 'Sortie', 'Paramètres', 'Calcul'], [['Flatten', '[1, 1368]', '0', '24 × 57'], ['Linear (LazyLinear)', '[1, 128]', '175 232', '1 368 × 128 + 128'], ['ReLU, Dropout(0,3)', '[1, 128]', '0', ''], ['Linear', '[1, 128]', '16 512', '128 × 128 + 128'], ['ReLU, Dropout(0,3)', '[1, 128]', '0', ''], ['Linear', '[1, 1]', '129', '128 + 1'], ['<b>Total</b>', '', '<b>191 873</b>', '0,19 M mult-adds']])}
<p><code>nn.LazyLinear(128)</code> ne connaît pas encore sa taille d’entrée : elle la déduit au premier passage (1 368), d’où l’appel à <code>summary</code> avant l’entraînement. Le dropout (30 %) éteint au hasard des neurones à l’entraînement (pas au test) contre l’overfitting.</p>
<h4>Le CNN 1D (instruction 7.1)</h4>
${figCnn}
${dl.table(['Couche', 'Sortie', 'Paramètres', 'Calcul'], [['permute(0, 2, 1)', '[1, 57, 24]', '0', 'canaux avant le temps'], ['Conv1d 57→64, k = 6', '[1, 64, 19]', '21 952', '64 × (57 × 6) + 64 ; 24 − 6 + 1 = 19'], ['MaxPool1d(2)', '[1, 64, 9]', '0', '⌊19 / 2⌋'], ['Conv1d 64→64, k = 3', '[1, 64, 7]', '12 352', '64 × (64 × 3) + 64 ; 9 − 3 + 1'], ['MaxPool1d(2)', '[1, 64, 3]', '0', '⌊7 / 2⌋'], ['Flatten', '[1, 192]', '0', '64 × 3'], ['LazyLinear → 128', '[1, 128]', '24 704', '192 × 128 + 128'], ['Linear → 1', '[1, 1]', '129', ''], ['<b>Total</b>', '', '<b>59 137</b>', '0,53 M mult-adds']])}
${walk({ id: 'tp1-cnn', title: 'Le forward du CNN et l’entraînement (questions 6-7)', steps: [
  ['Pourquoi permute', `def forward(self, x):
    x = x.permute(0, 2, 1)       # (batch, 24, 57) -> (batch, 57, 24)
    x = torch.relu(self.conv1(x))
    x = self.pool1(x)
    x = torch.relu(self.conv2(x))
    x = self.pool2(x)
    x = self.flatten(x)
    x = self.dropout1(x)
    x = self.fc1(x)
    x = self.dropout2(x)
    return self.fc2(x)`, R`<code>nn.Conv1d</code> attend <b>(batch, canaux, longueur)</b> : les 57 variables sont les canaux, le temps est la dimension où glisse le filtre. Les données arrivent en (batch, temps, variables) : on échange les axes 1 et 2. Sans <code>permute</code>, la convolution glisserait le long des variables (et <code>in_channels=57</code> ne correspondrait plus : erreur).`],
  ['Entraîner 3 époques et tester', `def entrainer(reseau, nom, epochs=3, lr=6e-3):
    lit = BaseModel(reseau, loss_fn, scaler_y=scaler_y, lr=lr)
    logger = CSVLogger(LOG_DIR, name=nom, version='')
    ckpt = ModelCheckpoint(".", filename=nom, monitor="val_loss", save_top_k=1, mode="min")
    tr = Trainer(max_epochs=epochs, deterministic=True, logger=logger, callbacks=[ckpt])
    tr.fit(lit, train_dataloaders=train_loader, val_dataloaders=val_loader)
    return lit, tr

cnn, trainer_cnn = entrainer(cnn_model, "cnn", epochs=3)
res_cnn = trainer_cnn.test(cnn, dataloaders=test_loader, ckpt_path="best")
plot_metrics("cnn")
cnn_preds = evaluate_model_with_predict(trainer_cnn, cnn, test_loader, scaler_y)
create_animated_plot(cnn_preds)`, R`La fonction <code>entrainer</code> regroupe exactement les lignes de la partie 6 (logger, checkpoint, Trainer, fit) pour ne pas les recopier quatre fois. Le nom sert à la fois au dossier de logs et au fichier <code>.ckpt</code>.`],
] })}
${dl.traps([R`Paramètres d’une Conv1d : $C_{out}\times C_{in}\times k+C_{out}$ ; oublier $C_{in}$ (le filtre couvre <b>toutes</b> les variables) donne 448 au lieu de 21 952.`, R`Sans padding, la longueur perd $k-1$ : $24\to19$, pas $24\to18$.`, R`Le pooling arrondit vers le bas : $19\to9$, $7\to3$.`, R`Les modules <code>self.relu1</code>, <code>self.relu2</code> du CNN sont définis mais le forward utilise <code>torch.relu</code> : c’est pour cela que le summary n’affiche pas de ReLU.`])}
${dl.recap([R`MLP : 1 368 → 128 → 128 → 1, 191 873 paramètres, pas d’ordre.`, R`CNN 1D : permute, Conv k = 6 (21 952), pool, Conv k = 3 (12 352), pool, 192 → 128 → 1 : 59 137.`, R`Longueurs 24 → 19 → 9 → 7 → 3.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'tp1-rnn', title: 'RNN, LSTM et GRU : cellules, formes et paramètres (parties 8, 9 et 12)', slides: 'énoncé p. 5-7 · notebook 8.1, 9.1, 12.1',
        summary: 'Le RNN lit les 24 heures dans l’ordre et garde un état caché de 256 valeurs (80 640 paramètres) ; le LSTM ajoute une mémoire c et trois portes (4 blocs : 322 560) contre la disparition du gradient ; le GRU fusionne les portes en deux (3 blocs : 241 920). On garde la sortie du dernier pas, puis Linear 256 → 64 → 1.',
        fiche: R`
${dl.why(R`<p>La charge d’une heure dépend des précédentes, dans l’ordre. Un réseau récurrent lit la fenêtre heure par heure et met à jour un résumé (l’<b>état caché</b> $h_t$) avec les <b>mêmes poids</b> à chaque pas. Le RNN simple oublie vite (gradient qui disparaît, chapitre 2) ; le LSTM et le GRU ajoutent des <b>portes</b> qui décident quoi garder, d’où leur nom de « gated recurrent ».</p>`)}
${figRnn}
<h4>Le RNN (instruction 8.1)</h4>
${dl.def(R`$h_t=\tanh(W_{ih}x_t+b_{ih}+W_{hh}h_{t-1}+b_{hh})$, avec $x_t\in\mathbb R^{57}$, $h_t\in\mathbb R^{256}$. Paramètres : $W_{ih}$ $256\times57=14\,592$, $W_{hh}$ $256\times256=65\,536$, $b_{ih}$ et $b_{hh}$ $2\times256$ : <b>80 640</b>. Puis Linear 256 → 64 (16 448) et 64 → 1 (65) : total <b>97 153</b>.`)}
${walk({ id: 'tp1-rnn', title: 'Les sorties d’une couche récurrente', steps: [
  ['Le RNN du notebook', `self.rnn = nn.RNN(input_size=features, hidden_size=256, batch_first=True, nonlinearity='tanh')
...
_, h_n = self.rnn(x)      # x : (batch, 24, 57) ; h_n : (1, batch, 256)
h_n = h_n.squeeze(0)      # (batch, 256)`, R`<code>batch_first=True</code> : l’entrée est (batch, temps, variables) comme nos fenêtres (sinon PyTorch attend (temps, batch, variables)). Une couche récurrente renvoie <b>deux</b> choses : <code>output</code> (batch, 24, 256), l’état caché à <b>chaque</b> pas, et <code>h_n</code> (couches, batch, 256), l’état final.`],
  ['Le LSTM à compléter (question 10)', `class LSTMModel(nn.Module):
    def __init__(self, input_shape):
        super().__init__()
        time_steps, features = input_shape
        self.lstm1 = nn.LSTM(input_size=features, hidden_size=256, batch_first=True)
        self.fc1 = nn.Linear(256, 64)
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.3)
        self.fc2 = nn.Linear(64, 1)
    def forward(self, x):
        x, _ = self.lstm1(x)     # (batch, 24, 256) ; _ = (h_n, c_n)
        x = x[:, -1]             # dernier pas : (batch, 256)
        x = self.fc1(x)
        x = self.relu(x)
        x = self.dropout(x)
        return self.fc2(x)`, R`Le forward fourni impose les noms : <code>self.lstm1</code> et <code>x[:, -1]</code>. Le summary attendu (322 560 + 16 448 + 65 = <b>339 073</b>) fixe hidden 256, Linear 64 et la sortie 1. Pour une couche unidirectionnelle, <code>output[:, -1]</code> et <code>h_n[-1]</code> sont le même vecteur. Le LSTM renvoie <code>(output, (h_n, c_n))</code> : un tuple de plus que le RNN.`],
  ['Le GRU (question 17)', `self.gru = nn.GRU(input_size=features, hidden_size=256, batch_first=True)
...
x, _ = self.gru(x)
x = x[:, -1]`, R`Même interface que le RNN (pas de $c$). 3 blocs : $3\times80\,640=241\,920$, total 258 433 avec les deux couches Linear.`],
] })}
<h4>Le LSTM : une mémoire et trois portes</h4>
${figLstm}
${dl.def(R`$f_t=\sigma(W_f[h_{t-1},x_t]+b_f)$ (oubli), $i_t=\sigma(W_i[h_{t-1},x_t]+b_i)$ (entrée), $g_t=\tanh(W_g[h_{t-1},x_t]+b_g)$ (candidat), $o_t=\sigma(W_o[h_{t-1},x_t]+b_o)$ (sortie) ; $c_t=f_t\odot c_{t-1}+i_t\odot g_t$ ; $h_t=o_t\odot\tanh(c_t)$.`)}
<p>La mémoire $c_t$ est mise à jour par une <b>addition</b> (et non une suite de multiplications par des poids) : le gradient peut la traverser sur de longues distances sans s’éteindre. C’est ce qui corrige le <i>vanishing gradient</i> du RNN.</p>
<h4>Le GRU (figure 3 de l’énoncé)</h4>
${dl.def(R`$z_t=\sigma(W_z[h_{t-1},x_t])$ (mise à jour), $r_t=\sigma(W_r[h_{t-1},x_t])$ (réinitialisation), $n_t=\tanh(W_{in}x_t+r_t\odot(W_{hn}h_{t-1}))$, $h_t=(1-z_t)\odot n_t+z_t\odot h_{t-1}$ (convention PyTorch). Pas de mémoire $c$ séparée.`)}
${hbars([['RNN (1 bloc)', 80640], ['GRU (3 blocs)', 241920], ['LSTM (4 blocs)', 322560]], { vmax: 340000, lw: 110, fmt: nf, cap: 'Paramètres de la couche récurrente seule, entrée 57, état 256 : rapport 1 : 3 : 4.' })}
${dl.table(['Modèle', 'Couche récurrente', 'Linear 256→64 + 64→1', 'Total', 'Mult-adds (summary)'], [['RNN', '80 640', '16 513', '<b>97 153</b>', '1,95 M'], ['GRU', '241 920', '16 513', '<b>258 433</b>', ''], ['LSTM', '322 560', '16 513', '<b>339 073</b>', '7,76 M']])}
${dl.traps([R`PyTorch compte <b>deux</b> biais par bloc ($b_{ih}$ et $b_{hh}$) ; Keras un seul : 80 384 au lieu de 80 640 pour le RNN.`, R`<code>h_n</code> a une dimension de couches en tête : (1, batch, 256) ; d’où <code>squeeze(0)</code>.`, R`<code>x, _ = self.lstm1(x)</code> : le <code>_</code> est le tuple <code>(h_n, c_n)</code>, pas un seul tenseur.`, R`Oublier <code>batch_first=True</code> : le réseau lit le batch comme le temps, sans erreur mais avec des résultats absurdes.`])}
${dl.recap([R`Une couche récurrente PyTorch = $k\times[h(n+h)+2h]$ avec $k=1$ (RNN), 3 (GRU), 4 (LSTM) : 80 640 / 241 920 / 322 560.`, R`On garde le dernier pas : <code>x[:, -1]</code> (ou <code>h_n</code>), puis 256 → 64 → 1.`, R`LSTM : portes f, i, o, candidat g, mémoire c additive ; GRU : portes z et r.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'tp1-eval', title: 'Métriques, comparaison des modèles et optimisation (parties 5.9, 10 et 12)', slides: 'énoncé p. 4, 6-7 · notebook 5.9, 10, 12',
        summary: 'On compare les modèles en MW (MAE, MAPE, R²) sur le test. Dans l’exécution du corrigé, les réseaux à portes (LSTM, GRU, CNN + LSTM) dominent nettement (MAE vers 500-600 MW, R² ≈ 0,97), devant le CNN 1D, le MLP et le RNN simple qui diverge. Le LSTM empilé (question 14) et les variantes de la partie 12 se jugent sur la validation.',
        fiche: R`
${dl.why(R`<p>Une seule métrique ne suffit pas : la MAE dit « de combien de MW on se trompe en moyenne », la MAPE « de combien de pourcents », le $R^2$ « quelle part des variations on explique ». Et la courbe réel / prédit montre <i>où</i> le modèle se trompe (pics, creux, week-ends).</p>`)}
<h4>Les trois métriques (instruction 5.9)</h4>
${dl.table(['Métrique', 'Formule', 'Lecture', 'Dans le code'], [
  ['MAPE', R`$\frac1n\sum_t\left|\frac{A_t-F_t}{A_t}\right|$`, 'erreur relative moyenne', R`<code>custom_MAPE</code> : une <b>fraction</b> (0,019 = 1,9 %)`],
  ['MAE', R`$\frac1n\sum_i|y_i-x_i|$`, 'erreur moyenne en MW', R`<code>custom_MAE</code>, après <code>inverse_transform</code>`],
  [R`$R^2$`, R`$1-\frac{\sum(y_i-\hat y_i)^2}{\sum(y_i-\bar y)^2}$`, '1 = parfait ; 0 = pas mieux que la moyenne ; peut être négatif', R`<code>custom_r2_score</code>, <b>par lot</b>`],
])}
${dl.slide(R`<p>L’énoncé écrit la MAE avec $|y_i-x_i|$ ($x_i$ pour la prédiction) puis le $R^2$ avec $\hat y_i$ : deux notations pour la même chose. Et « $\bar y$ = mean value among real predictions » désigne la moyenne des <b>valeurs réelles</b>, pas des prédictions.</p>`)}
<h4>Question 13 : la comparaison (exécution réelle du corrigé)</h4>
${dl.table(['Modèle', 'Paramètres', 'Époques', 'MAE (MW)', 'MAPE', 'R²'], [
  ['Naïf : charge de l’heure précédente', '0', '', '1 047', '3,69 %', '0,909'],
  ['MLP', '191 873', '5', '2 381', '7,77 %', '0,619'],
  ['CNN 1D', '59 137', '3', '1 693', '5,93 %', '0,777'],
  ['RNN', '97 153', '3', '3 813', '13,79 %', '0,058'],
  ['<b>LSTM</b>', '339 073', '3', '<b>539</b>', '1,90 %', '0,976'],
  ['LSTM empilé (Q14)', '528 513', '3', '580', '2,13 %', '0,974'],
  ['GRU (Q17)', '258 433', '3', '568', '2,01 %', '0,974'],
  ['CNN + LSTM (Q18)', '', '3', '509', '1,80 %', '0,978'],
  ['<b>GRU lr 1e-3 + early stopping (Q19)</b>', '258 433', '15 (meilleure : la 15e)', '<b>372</b>', '1,30 %', '0,987'],
])}
<p>Métriques calculées sur les 5 236 fenêtres de test (27 mai au 31 décembre 2018), en MW. La première ligne n’est pas un modèle entraîné : elle prédit simplement la charge de l’heure précédente (« persistance »). C’est le <b>seuil minimal</b> : un modèle qui fait pire n’a rien appris d’utile au-delà de « demain ressemble à aujourd’hui ».</p>
${hbars([['RNN', 3813], ['MLP', 2381], ['CNN 1D', 1693], ['naïf (t − 1)', 1047, 'f3'], ['LSTM empilé', 580], ['GRU', 568], ['LSTM', 539], ['CNN + LSTM', 509], ['GRU optimisé', 372, 'f2']], { vmax: 4000, lw: 110, fmt: v => nf(v) + ' MW', cap: 'Exécution réelle : MAE sur le test (plus court = meilleur). Le MLP, le CNN et le RNN font pire que le naïf.' })}
${dl.table(['', 'MLP', 'CNN', 'RNN', 'LSTM'], [['R² moyen par lot (Lightning)', '0,497', '0,686', '−0,380', '0,965'], ['R² sur tout le test', '0,619', '0,777', '0,058', '0,976']])}
<p>Pourquoi ces deux $R^2$ diffèrent : sur un lot de 32 heures consécutives, les vraies valeurs varient peu, donc le dénominateur $\sum(y_i-\bar y)^2$ est petit et la moindre erreur fait chuter le $R^2$ du lot. La moyenne de ces $R^2$ est donc <b>pessimiste</b>. La MAE, elle, est la même dans les deux calculs (à l’arrondi du dernier lot près) : pour la question 13, on calcule les métriques une fois sur toutes les prédictions (fonction <code>scores</code> du corrigé).</p>
${sol(R`<p>Les modèles récurrents à portes sont nettement les meilleurs : le LSTM se trompe en moyenne de 539 MW (1,9 %, $R^2=0{,}976$), contre 1 693 MW pour le CNN 1D, 2 381 MW pour le MLP et 3 813 MW pour le RNN simple. Le GRU (568 MW) et le CNN + LSTM (509 MW) sont du même niveau que le LSTM. Point essentiel : le <b>modèle naïf</b> (prédire la charge de l’heure précédente) fait 1 047 MW ; le MLP, le CNN et le RNN font <b>pire que lui</b> après 3 à 5 époques, seuls les réseaux à portes le battent nettement (deux fois moins d’erreur).</p><p>Explications : le MLP aplatit la fenêtre et perd l’ordre ; le CNN voit des motifs locaux mais résume mal toute la fenêtre ; le RNN simple est instable (avec lr = 6e-3, sa perte d’entraînement passe de 0,045 à 0,85 à la 3e époque : explosion du gradient), alors que les portes du LSTM et du GRU stabilisent l’apprentissage et retiennent la charge récente. Le MLP aussi oscille fortement d’une époque à l’autre (val_loss 0,026 → 0,036 → 0,017 → 0,023 → 0,039) : le taux d’apprentissage est grand pour lui.</p><p>Prudence : 3 époques et une seule graine, sur processeur ; sur Colab, les chiffres bougent. Le classement LSTM / GRU ≫ CNN > MLP, RNN est, lui, robuste.</p>`, 'Voir la réponse à la question 13')}
<h4>Lire les courbes d’apprentissage (plot_metrics)</h4>
${axes([['Axe x', 'Les époques (0 à 2 pour 3 époques, 0 à 4 pour le MLP).'], ['Axe y', 'La perte MSE (valeurs normalisées) ou une métrique en MW, pour le train et la validation.'], ['Train qui baisse, validation qui remonte', 'Début d’overfitting : c’est pour cela que ModelCheckpoint garde l’époque de meilleure val_loss.'], ['Les deux qui oscillent', 'Taux d’apprentissage trop grand (MLP, RNN du corrigé).'], ['Validation sous le train', 'Normal au début : le dropout est actif à l’entraînement, pas en validation, et la perte d’entraînement est une moyenne sur une époque où le modèle progressait.']])}
<h4>Question 14 : le LSTM empilé</h4>
${walk({ id: 'tp1-lstm2', title: 'Une deuxième couche LSTM de 128 unités', steps: [
  ['Le modèle', `class LSTM2Model(nn.Module):
    def __init__(self, input_shape):
        super().__init__()
        time_steps, features = input_shape
        self.lstm1 = nn.LSTM(input_size=features, hidden_size=256, batch_first=True)  # 322 560
        self.lstm2 = nn.LSTM(input_size=256, hidden_size=128, batch_first=True)       # 197 632
        self.fc1 = nn.Linear(128, 64)                                                 #   8 256
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.3)
        self.fc2 = nn.Linear(64, 1)
    def forward(self, x):
        x, _ = self.lstm1(x)   # (batch, 24, 256) : TOUTE la séquence
        x, _ = self.lstm2(x)   # (batch, 24, 128)
        x = x[:, -1]
        return self.fc2(self.dropout(self.relu(self.fc1(x))))`, R`La première couche doit transmettre <b>toute la séquence</b> (pas <code>x[:, -1]</code>) : la seconde a besoin des 24 pas. Paramètres de la 2e couche : $4\times[128\times(256+128)+2\times128]=197\,632$ ; total <b>528 513</b>. Le nom de checkpoint <code>"lstm2"</code> est celui que la partie 11 recharge.`],
] })}
${sol(R`<p>Dans l’exécution du corrigé, le LSTM empilé ne fait <b>pas mieux</b> que le LSTM simple : 580 MW contre 539 MW sur le test, $R^2$ 0,974 contre 0,976 (meilleure val_loss 0,00119 contre 0,00121 : pratiquement égales). La couche de 128 ajoute 189 440 paramètres ($197\,632-8\,192$ de Linear en moins) sans gain.</p><p>Plus de couches = plus de capacité (528 513 paramètres contre 339 073) mais aussi plus de risque d’overfitting et un entraînement plus long ; avec 3 époques, le gain n’est pas garanti. On le juge sur la <b>validation</b>.</p>`, 'Voir la réponse à la question 14')}
<h4>Partie 12 : GRU, CNN + LSTM, et ton meilleur modèle (questions 17 à 19)</h4>
${walk({ id: 'tp1-cnnlstm', title: 'CNN + LSTM et une proposition de meilleur modèle', steps: [
  ['CNN + LSTM (question 18)', `class CNNLSTMModel(nn.Module):
    def __init__(self, input_shape):
        super().__init__()
        time_steps, features = input_shape
        self.conv = nn.Conv1d(features, 64, kernel_size=3, padding=1)   # 24 -> 24
        self.pool = nn.MaxPool1d(2)                                     # 24 -> 12
        self.lstm = nn.LSTM(64, 128, batch_first=True)
        self.dropout = nn.Dropout(0.3)
        self.fc = nn.Linear(128, 1)
    def forward(self, x):
        x = x.permute(0, 2, 1)                     # (batch, 57, 24) pour Conv1d
        x = self.pool(torch.relu(self.conv(x)))    # (batch, 64, 12)
        x = x.permute(0, 2, 1)                     # (batch, 12, 64) pour le LSTM
        x, _ = self.lstm(x)
        return self.fc(self.dropout(x[:, -1]))`, R`La convolution extrait des motifs de quelques heures, le LSTM lit la suite de ces motifs dans l’ordre. Deux <code>permute</code> : Conv1d veut les canaux en 2e position, le LSTM le temps.`],
  ['Un meilleur modèle (question 19)', `from pytorch_lightning.callbacks import EarlyStopping
lit_best = BaseModel(GRUModel(input_shape), loss_fn, scaler_y=scaler_y, lr=1e-3)
trainer_best = Trainer(max_epochs=15, deterministic=True,
                       logger=CSVLogger(LOG_DIR, name="best", version=''),
                       callbacks=[ModelCheckpoint(".", filename="best", monitor="val_loss", mode="min"),
                                  EarlyStopping(monitor="val_loss", patience=3, mode="min")])
trainer_best.fit(lit_best, train_dataloaders=train_loader, val_dataloaders=val_loader)`, R`Trois leviers : plus d’époques, un taux d’apprentissage plus doux (1e-3), et <b>EarlyStopping</b> qui arrête quand val_loss ne baisse plus pendant 3 époques. Dans le corrigé, la val_loss oscille mais continue de baisser jusqu’à la <b>dernière</b> époque (0,00066 à la 15e) : l’arrêt anticipé ne s’est jamais déclenché (jamais 3 époques de suite sans progrès), et quelques époques de plus aideraient sans doute encore. Test : <b>372 MW</b>, MAPE 1,30 %, $R^2=0{,}987$, le meilleur réseau du TP (−31 % d’erreur par rapport au LSTM de la question 10). Le gain vient surtout de l’entraînement plus long et plus doux, pas d’une architecture plus grosse.`],
] })}
${dl.traps([R`Comparer des modèles sur le $R^2$ moyen par lot de Lightning : il est biaisé vers le bas (−0,38 pour le RNN, contre 0,06 sur tout le test).`, R`Choisir le « meilleur modèle » sur le test puis annoncer son score de test : c’est de la sélection sur le test. Choisir sur la validation.`, R`Dans un LSTM empilé, garder <code>x[:, -1]</code> entre les deux couches : la seconde ne recevrait qu’un pas.`, R`Lire la MAPE de <code>custom_MAPE</code> comme des pourcents : 0,019 veut dire 1,9 %.`, R`Conclure « le RNN est mauvais » : il est surtout instable avec ce taux d’apprentissage ; un lr plus faible ou un écrêtage du gradient l’aiderait.`])}
${dl.recap([R`MAE (MW), MAPE (fraction), $R^2$ ; recalculer sur tout le test.`, R`Corrigé : LSTM 539 MW, CNN 1 693, MLP 2 381, RNN 3 813 (divergence) ; GRU et CNN + LSTM proches du LSTM.`, R`LSTM empilé : séquence complète entre couches, 528 513 paramètres ; EarlyStopping et lr plus doux pour optimiser.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'tp1-xai', title: 'Interpréter le modèle : feature ablation et carte de saillance (partie 11)', slides: 'énoncé p. 6 · notebook 11.1-11.2',
        summary: 'La feature ablation remplace un morceau d’une variable par une valeur de référence (0) et mesure la variation de la prédiction. Sur le LSTM empilé et l’exemple idx = 50, la charge des dernières heures domine nettement ; l’heure et les variables météo pèsent beaucoup moins.',
        fiche: R`
${dl.why(R`<p>Un MAE de 600 MW ne dit pas <i>sur quoi</i> le réseau s’appuie. Si un jour il se trompe, ou si l’on veut lui faire confiance (le défi XAI du chapitre 3), il faut savoir quelles variables et quelles heures de la fenêtre comptent pour sa décision.</p>`)}
${dl.def(R`<b>Feature ablation</b> (Captum) : méthode par <b>perturbation</b>. Pour chaque variable $c$ et chaque segment $s$ de la fenêtre, on remplace les valeurs par une <b>ligne de base</b> (ici 0) et l’attribution vaut $f(x)-f(x_{c,s\leftarrow0})$ : de combien la prédiction baisse (ou monte) quand on « efface » ce morceau.`)}
${walk({ id: 'tp1-xai', title: 'Partie 11', steps: [
  ['L’adaptateur pour tsCaptum', `class TorchRegressorWrapper:
    def predict(self, X):                     # X : (N, canaux, longueur) = (N, 57, 24)
        X_torch = torch.from_numpy(X).float().to(self.device)
        X_torch = X_torch.permute(0, 2, 1)    # -> (N, 24, 57), ce que le réseau attend
        with torch.no_grad():
            preds = self.model(X_torch).cpu().numpy()
        return preds[:, 0] if preds.ndim == 2 else preds`, R`tsCaptum suit la convention des séries temporelles (N, canaux, longueur) et attend un objet avec <code>predict</code> renvoyant du numpy (style scikit-learn). <code>no_grad</code> : pas besoin de gradient pour une méthode par perturbation.`],
  ['Recharger le LSTM empilé', `model = BaseModel.load_from_checkpoint("lstm2.ckpt", loss_fn=loss_fn,
            model=LSTM2Model(input_shape), scaler_y=scaler_y, map_location=torch.device('cuda'))
model.eval()
wrapped_model = TorchRegressorWrapper(model)`, R`Le checkpoint contient les poids du modèle <b>empilé</b> : il faut lui passer une instance de <code>LSTM2Model</code>. La cellule d’origine passe <code>lstm_model</code> (une seule couche) : le chargement échoue (clés <code>lstm2.*</code> inattendues). BaseModel n’a pas de <code>save_hyperparameters</code>, d’où les arguments répétés.`],
  ['Expliquer l’exemple 50 (11.2, à compléter)', `explain_model(wrapped_model, idx=50)`, R`<code>explain_model</code> prend la 50e fenêtre de test, la transpose en (1, 57, 24), appelle <code>Feature_Ablation(...).explain(samples, n_segments=10)</code> puis trace la carte de saillance de 7 variables : temp_Barcelona (0), wind_speed_Barcelona (5), temp_Valencia (38), wind_speed_Valencia (43), hour (48), weekday (49), total load actual (56).`],
] })}
<h4>Ce que donne l’ablation (exécution réelle, calcul refait à la main)</h4>
${(() => {
  const rows = [['total load actual', [-0.0017, 0.0014, 0.0006, -0.0225, -0.0038, 0.0133, 0.0086, 0.0122, 0.1166, 0.455]], ['hour', [0.0007, 0.0001, -0.0005, 0.0015, 0.0042, 0.0026, -0.0083, -0.019, -0.0283, -0.0561]], ['temp_Valencia', [0, -0.0001, 0, 0.0004, 0, -0.001, -0.0012, -0.0005, 0.0001, 0.0052]], ['temp_Barcelona', [0, -0.0001, -0.0002, 0.0007, 0.0004, -0.0006, -0.0019, -0.0019, -0.0026, 0.0011]], ['wind_speed_Barcelona', [0, 0, 0, 0.0001, 0.0001, -0.0004, -0.0008, -0.0005, -0.0001, 0.0021]], ['wind_speed_Valencia', [0, 0, 0, 0.0001, 0, -0.0003, -0.0008, -0.0007, 0.0002, 0.0017]], ['weekday', [0, 0, 0, -0.0004, -0.0003, 0.0002, 0.0008, 0.0004, -0.0007, 0.0003]]];
  const segs = ['0-2', '3-5', '6-8', '9-11', '12-13', '14-15', '16-17', '18-19', '20-21', '22-23'], L = 140, cw = 42, rh = 26;
  const cell = v => { const a = Math.min(1, Math.sqrt(Math.abs(v) / 0.455)); return `fill="${v >= 0 ? '#d7301f' : '#2b6cb0'}" fill-opacity="${(0.06 + 0.94 * a).toFixed(2)}"`; };
  const body = rows.map(([n, vs], r) => T(L - 6, 30 + r * rh + 15, n, 's', 'end') + vs.map((v, k) => `<rect x="${L + k * cw}" y="${30 + r * rh}" width="${cw - 2}" height="${rh - 2}" rx="3" ${cell(v)}/>${Math.abs(v) >= 0.01 ? T(L + k * cw + (cw - 2) / 2, 30 + r * rh + 15, (v > 0 ? '+' : '−') + String(Math.abs(v).toFixed(2)).replace('0.', ',').replace(/^,/, '0,'), 's') : ''}`).join('')).join('');
  const head = segs.map((s, k) => T(L + k * cw + (cw - 2) / 2, 24, s, 's mut')).join('') + T(L + 5 * cw, 10, 'heures de la fenêtre (0 = la plus ancienne, 23 = la plus récente)', 's mut');
  return fig(`0 0 ${L + 10 * cw + 8} ${30 + rows.length * rh + 30}`, head + body + T(L + 5 * cw, 30 + rows.length * rh + 20, 'rouge : effacer fait baisser la prédiction ; bleu : la fait monter', 's mut'), 'Exécution réelle : attribution $f(x)-f(x\')$ du LSTM empilé, exemple idx = 50 (prédiction de 20 h UTC à partir de 20 h la veille → 19 h).');
})()}
${axes([['Axe x (carte de tsCaptum)', 'Les 24 heures de la fenêtre, de la plus ancienne (gauche) à la plus récente (droite).'], ['Axe y', 'La valeur (normalisée) de la variable sur ces 24 heures.'], ['Couleur', 'Rouge : segment très influent sur la prédiction ; bleu : peu influent.'], ['À voir', 'Pour total load actual, la fin de la fenêtre (les dernières heures) est la plus rouge.']])}
${sol(R`<p>Le modèle s’appuie avant tout sur la <b>charge des dernières heures</b> : effacer les heures 22-23 de <code>total load actual</code> (les deux plus récentes) change la prédiction de 0,455 (en valeur normalisée, soit environ 10 000 MW), les heures 20-21 de 0,117 ; le reste de la fenêtre compte peu. Sur les 57 variables, la charge totalise 0,64 d’attribution absolue, <b>l’heure</b> 0,12 (surtout ses derniers segments : elle indique où l’on en est dans le cycle quotidien), et chaque variable météo autour de 0,01 seulement (température, vent : en bleu sur la carte). Le jour de la semaine ne pèse presque rien pour cet exemple.</p><p>C’est cohérent avec l’analyse de la partie 3 : l’autocorrélation à une heure (0,95) fait de la charge récente le meilleur indice, et la météo agit lentement (elle est déjà « contenue » dans la charge des heures précédentes). Limite : c’est l’explication d’<b>un</b> exemple ; pour une conclusion générale, il faudrait répéter sur de nombreux exemples. Et la ligne de base 0 vaut le minimum du train : on mesure l’effet de « mettre la variable au plus bas », pas de la retirer.</p>`, 'Voir la réponse à la question 16')}
${dl.traps([R`La ligne de base 0 n’est pas « absence de donnée » : après MinMax, 0 = le <b>minimum du train</b> (18 041 MW pour la charge, −10,9 °C à Barcelone). Effacer la charge revient à dire « consommation au plus bas ».`, R`L’attribution explique <b>ce modèle</b> sur <b>cet exemple</b> : pas une vérité physique, ni une explication globale (il faudrait moyenner sur beaucoup d’exemples).`, R`Une variable absente des 7 tracées n’est pas forcément inutile : <code>idx_to_column</code> n’en affiche que 7 sur 57.`, R`Charger <code>lstm2.ckpt</code> avec <code>lstm_model</code> (une couche) : erreur de clés.`])}
${dl.recap([R`Feature ablation : effacer (0) un segment d’une variable, mesurer $f(x)-f(x')$ ; 10 segments de 2-3 heures.`, R`Wrapper : (N, 57, 24) → (N, 24, 57) ; checkpoint lstm2.ckpt avec LSTM2Model.`, R`Lecture : la charge récente domine ; heure et météo pèsent peu.`])}`,
      },
    ],
    cards: [
      ...dl.cards('tp1-donnees', [
        ['def', 'Que contient le dataset du TP 1 ?', R`35 064 heures (2015-2018, Espagne) : la consommation réelle <code>total load actual</code> (MW, la cible) et 48 variables météo de 5 villes (Barcelone, Bilbao, Madrid, Séville, Valence) ; 50 colonnes avec <code>time</code>.`],
        ['why', 'Pourquoi convertir la colonne time en datetime ?', R`Pour accéder à <code>.dt.hour</code>, <code>.dt.weekday</code>, <code>.dt.month</code>, faire des sélections par date et l’utiliser comme index temporel. Lu par <code>read_csv</code>, c’est du texte (type object).`],
        ['num', 'Forme avant et après la partie 2 ?', R`(35064, 50) puis (35064, 57) : $50-1$ (time → index) $+3$ (hour, weekday, month) $+5$ (temp_range) $=57$.`],
        ['trap', 'Pourquoi ne faut-il jamais relancer seule la cellule 2.2 ?', R`Elle retire 273,15 à chaque exécution : la deuxième fois, les températures passent vers −250 °C. Repartir de la cellule de chargement.`],
        ['read', 'Que signifie hour = 11 dans ce dataset ?', R`11 h <b>UTC</b>, soit midi (hiver) ou 13 h (été) en Espagne : les dates sont en UTC (<code>+00:00</code>).`],
        ['link', 'Que représentent les 57 colonnes pour les réseaux ?', R`Les 57 variables de chaque pas de temps de la fenêtre (24, 57) : 56 explicatives + la charge passée (colonne 56 après normalisation).`],
      ]),
      ...dl.cards('tp1-explo', [
        ['read', 'À quoi ressemble la distribution de la charge ?', R`Bimodale : un mode vers 24 000 MW (nuit, week-end), un vers 31 000 MW (journée) ; de 18 041 à 41 015 MW, moyenne 28 698.`],
        ['why', 'Pourquoi mettre température et MA24 à l’échelle 0-1 pour les tracer ?', R`Leurs unités et ordres de grandeur diffèrent (°C contre 30 000 MW) : sur le même graphique, la température serait une ligne plate. Le MinMaxScaler les ramène toutes entre 0 et 1.`],
        ['decide', 'La température n’a que 0,2 de corrélation avec la charge : faut-il l’écarter ?', R`Non. Pearson ne mesure que le lien linéaire ; la relation est en U (chauffage l’hiver, climatisation l’été). Un réseau non linéaire peut l’exploiter.`],
        ['trap', 'MA24 est la variable la plus corrélée (0,48) : bonne variable ?', R`Non : c’est la cible lissée sur 24 heures, une fuite d’information. Elle sert à visualiser, pas à prédire.`],
        ['num', 'Autocorrélation de la charge à 1 h, 24 h, 1 semaine ?', R`0,95 ; 0,70 ; 0,66 : le passé de la charge est le meilleur prédicteur, d’où les fenêtres d’historique.`],
        ['read', 'Que montre la MA24 sur une année ?', R`Deux pics (hiver, été), deux creux (printemps, automne), des dents de scie hebdomadaires (week-ends) et des creux aux fêtes.`],
      ]),
      ...dl.cards('tp1-ml', [
        ['def', 'Qu’est-ce que PyCaret ?', R`Une bibliothèque Python <i>low-code</i> (Moez Ali, 2020) : <code>setup</code> prépare l’expérience, <code>compare_models</code> entraîne et classe une vingtaine de modèles, <code>predict_model</code> prédit.`],
        ['why', 'Pourquoi découper avec iloc sans mélanger ?', R`Pour respecter le temps : apprendre sur le passé, tester sur le futur. Mélanger ferait tester sur des heures voisines d’heures vues (score trop optimiste).`],
        ['decide', 'Question 5 : y a-t-il un jeu de validation en partie 4 ?', R`Pas de jeu séparé : la validation se fait par validation croisée à 5 plis dans les 80 % de train ; les 20 % de test servent de hold-out.`],
        ['trap', 'Les modèles de PyCaret « tiennent compte du temps » parce qu’ils ont hour et month ?', R`Non : ils voient l’heure du calendrier, pas l’<b>historique</b> de la charge. Chaque ligne est traitée seule (question 15).`],
        ['link', 'Comment rendre un modèle tabulaire compétitif sur une série temporelle ?', R`Lui donner l’historique en colonnes : charge à t−1, t−2, t−24, t−168 (feature engineering). C’est ce que la fenêtre fait automatiquement pour les réseaux.`],
      ]),
      ...dl.cards('tp1-fenetres', [
        ['def', 'Qu’est-ce qu’une fenêtre glissante ?', R`Un couple (entrée, cible) fabriqué dans la série : les 24 heures $i-24\dots i-1$ (57 variables) en entrée, la charge de l’heure $i$ en cible ; la fenêtre suivante est décalée d’une heure.`],
        ['why', 'Pourquoi ajuster le MinMaxScaler sur le train seulement ?', R`Pour ne pas faire fuiter d’information du futur (min et max de la validation et du test) dans l’entraînement : l’évaluation doit simuler des données jamais vues.`],
        ['num', 'Nombre de fenêtres train / validation / test ?', R`24 520 / 5 235 / 5 236 : 24 544 − 24, 5 259 − 24 et 5 261 − 24 − 1 (le test s’arrête à <code>len(dataset) − 1</code>).`],
        ['trap', 'La fenêtre de la cible i contient-elle la météo de l’heure i ?', R`Non : elle s’arrête à $i-1$. Le modèle prédit uniquement à partir du passé.`],
        ['read', 'Formes de X_train et y_train ?', R`(24 520, 24, 57) et (24 520,) : nombre d’exemples, pas de temps, variables.`],
        ['link', 'Pourquoi garder un scaler_y à part ?', R`Pour remettre les prédictions (entre 0 et 1) en MW avec <code>inverse_transform</code> : métriques et courbes en unités réelles.`],
      ]),
      ...dl.cards('tp1-lightning', [
        ['def', 'Que doit définir un Dataset PyTorch ?', R`<code>__len__</code> (nombre d’exemples) et <code>__getitem__</code> (le n-ième exemple, ici deux tenseurs float32 : fenêtre et cible).`],
        ['why', 'Pourquoi PyTorch Lightning ?', R`Il fait tourner la boucle d’entraînement (époques, lots, backward, step, validation, GPU, journaux, checkpoints) : on écrit seulement ce qui se passe sur un lot.`],
        ['decide', 'shuffle=True ou False pour chaque DataLoader ?', R`True pour le train (lots variés, fenêtres autonomes) ; False pour validation et test (ordre temporel conservé pour les courbes et l’animation).`],
        ['trap', 'Que se passe-t-il si on oublie squeeze() avant la MSE ?', R`(32, 1) contre (32,) se diffuse en (32, 32) : la perte compare chaque prédiction à toutes les cibles, sans erreur, mais l’apprentissage est faux.`],
        ['num', 'Combien de lots par époque d’entraînement ?', R`$\lceil24\,520/32\rceil=767$ (le dernier lot a 8 exemples) ; 164 pour la validation et le test.`],
        ['read', 'Que fait trainer.test(model, …, ckpt_path="best") ?', R`Recharge les poids de l’époque de plus petite val_loss (sauvés par ModelCheckpoint) puis évalue sur le test.`],
      ]),
      ...dl.cards('tp1-mlpcnn', [
        ['num', 'Paramètres du MLP du TP ?', R`$1\,368\times128+128=175\,232$ ; $128\times128+128=16\,512$ ; $129$ : total 191 873.`],
        ['why', 'Pourquoi permuter les axes avant Conv1d ?', R`Conv1d attend (batch, canaux, longueur) : les 57 variables sont les canaux, le filtre glisse le long des 24 heures. Les fenêtres arrivent en (batch, 24, 57).`],
        ['num', 'Longueurs successives dans le CNN 1D ?', R`24 → 19 (k = 6) → 9 (pool) → 7 (k = 3) → 3 (pool) ; Flatten $64\times3=192$.`],
        ['trap', 'Paramètres de Conv1d(57 → 64, k = 6) : 448 ?', R`Non : $64\times(57\times6)+64=21\,952$. Chaque filtre couvre les 57 canaux.`],
        ['def', 'Que fait nn.LazyLinear ?', R`Une couche Linear dont la taille d’entrée est déduite au premier passage ; il faut donc un passage (summary) avant de créer l’optimiseur.`],
        ['link', 'Quelle information le MLP n’exploite-t-il pas ?', R`L’ordre et la proximité temporelle : il aplatit la fenêtre en 1 368 valeurs indépendantes. Le CNN voit des motifs locaux, le RNN lit dans l’ordre.`],
      ]),
      ...dl.cards('tp1-rnn', [
        ['num', 'Paramètres de nn.RNN(57, 256) ?', R`$256\times(57+256)+2\times256=80\,640$ (deux biais en PyTorch). LSTM : ×4 = 322 560 ; GRU : ×3 = 241 920.`],
        ['why', 'Pourquoi un LSTM plutôt qu’un RNN simple ?', R`La mémoire $c_t=f_t\odot c_{t-1}+i_t\odot g_t$ se met à jour par addition : le gradient traverse les 24 pas sans s’éteindre ni exploser ; les portes choisissent quoi garder.`],
        ['read', 'Que renvoie une couche nn.LSTM ?', R`<code>(output, (h_n, c_n))</code> : output (batch, 24, 256) à chaque pas, h_n et c_n (1, batch, 256) au dernier pas.`],
        ['trap', 'output[:, -1] ou h_n : lequel prendre ?', R`Pour une seule couche unidirectionnelle, c’est le même vecteur. Le forward fourni utilise <code>x[:, -1]</code>, le RNN <code>h_n.squeeze(0)</code>.`],
        ['def', 'Rôle des portes du LSTM ?', R`f (oubli) : quelle part de $c_{t-1}$ garder ; i (entrée) et g (candidat) : quoi écrire ; o (sortie) : quelle part de $\tanh(c_t)$ envoyer dans $h_t$.`],
        ['decide', 'batch_first=True : pourquoi ?', R`Nos lots sont (batch, temps, variables). Sans ce réglage, PyTorch attend (temps, batch, variables) et lirait les 32 exemples comme 32 pas de temps.`],
      ]),
      ...dl.cards('tp1-eval', [
        ['def', 'Les trois métriques du TP ?', R`MAE $=\frac1n\sum|A_t-F_t|$ (MW) ; MAPE $=\frac1n\sum|\frac{A_t-F_t}{A_t}|$ (fraction) ; $R^2=1-\frac{\sum(y-\hat y)^2}{\sum(y-\bar y)^2}$.`],
        ['why', 'Pourquoi recalculer le R² sur tout le test au lieu de garder celui de Lightning ?', R`Lightning le calcule par lot de 32 heures consécutives puis fait la moyenne : la variance d’un lot est petite, donc le $R^2$ par lot est pessimiste (−0,38 contre 0,06 pour le RNN ; 0,965 contre 0,976 pour le LSTM).`],
        ['num', 'Classement du corrigé sur le test (MAE) ?', R`LSTM 539 MW (1,9 %, $R^2$ 0,976) ; CNN 1 693 ; MLP 2 381 ; RNN 3 813 (divergence à la 3e époque).`],
        ['trap', 'Peut-on choisir son meilleur modèle d’après le test ?', R`Non : on choisit et règle sur la <b>validation</b> ; le test ne sert qu’au bilan final, sinon son score est optimiste.`],
        ['decide', 'Comment empiler deux couches LSTM ?', R`La première renvoie toute la séquence (batch, 24, 256) à la seconde, <code>nn.LSTM(256, 128)</code> ; on ne prend <code>x[:, -1]</code> qu’après la dernière. 528 513 paramètres.`],
        ['read', 'Les courbes train et validation oscillent fort d’une époque à l’autre : diagnostic ?', R`Taux d’apprentissage trop grand pour ce modèle (MLP et RNN du corrigé avec lr = 6e-3). Baisser lr, ou ajouter EarlyStopping et un écrêtage du gradient.`],
      ]),
      ...dl.cards('tp1-xai', [
        ['def', 'Qu’est-ce que la feature ablation ?', R`Une explication par perturbation : on remplace un morceau de l’entrée par une ligne de base (0) et on mesure la variation de la prédiction, $f(x)-f(x')$.`],
        ['why', 'Pourquoi un wrapper autour du modèle pour tsCaptum ?', R`tsCaptum fournit des tableaux numpy (N, canaux, longueur) et appelle <code>predict</code> ; le wrapper les remet en tenseur (N, 24, 57) et renvoie des prédictions numpy.`],
        ['trap', 'Que vaut la ligne de base 0 pour la charge ?', R`Le minimum du train (18 041 MW), car les données sont normalisées : effacer = remplacer par la plus faible consommation observée.`],
        ['read', 'Comment lire la carte de saillance ?', R`x : les 24 heures (ancienne → récente) ; y : la valeur de la variable ; couleur : rouge = segment influent, bleu = peu influent.`],
        ['num', 'Que signifie n_segments=10 ?', R`Chaque variable de la fenêtre (24 heures) est coupée en 10 segments de 2 ou 3 heures, ablatés un par un : $57\times10=570$ perturbations.`],
      ]),
    ],
    quiz: [
      ...dl.quiz('tp1-donnees', [
        [1, 'Combien d’heures (lignes de données) contient le fichier du TP ?', ['35 064', '35 065', '24 520', '8 760'], R`35 064 heures (35 065 lignes avec l’en-tête) : 1 461 jours de 2015 à 2018, dont 2016 bissextile.`, I('1.4')],
        [1, 'Quelle est la forme de dataset juste après read_csv ?', ['(35064, 50)', '(35064, 57)', '(35065, 50)', '(35064, 49)'], R`50 colonnes : time, total load actual et 48 colonnes météo.`, I('1.4')],
        [2, 'Quelle est la forme après la partie 2 (instruction 2.5) ?', ['(35064, 57)', '(35064, 58)', '(35064, 50)', '(35064, 56)'], R`$50-1+3+5=57$ : time devient l’index, on ajoute hour, weekday, month et 5 temp_range.`, Q(1)],
        [2, 'Que représentent les 57 colonnes après prétraitement ?', ['56 variables explicatives et la cible total load actual', '57 variables météo', '56 variables et l’index time', '50 variables brutes et 7 retards de la charge'], R`57 = 56 explicatives + la cible : exactement la dimension « variables » de l’entrée (1, 24, 57) des réseaux.`, Q(1)],
        [1, 'Combien de valeurs manquantes détecte isna().sum() ?', ['Aucune', '23 (début de MA24)', 'Une par ville', 'Les 24 premières heures'], R`0 dans les 50 colonnes : aucune ligne à supprimer ni à compléter. (Les 23 NaN de MA24 apparaissent plus tard, en partie 3.)`, I('1.3')],
        [1, 'Quelle conversion l’instruction 2.2 demande-t-elle ?', [R`$T_{°C}=T_K-273{,}15$`, R`$T_{°C}=T_K+273{,}15$`, R`$T_{°C}=1{,}8\,T_K+32$`, R`$T_{°C}=T_K-273$`], R`0 K = −273,15 °C, l’exemple de l’énoncé.`, I('2.2')],
        [2, 'Combien de colonnes de température faut-il convertir ?', ['15', '5', '10', '20'], R`temp, temp_min et temp_max pour 5 villes : $3\times5=15$.`, I('2.2')],
        [2, 'Comment définit-on temp_range_<ville> ?', ['temp_max − temp_min', '(temp_max + temp_min) / 2', 'temp − temp_min', 'temp_max / temp_min'], R`« the range = Max − Min » (instruction 2.3).`, I('2.3')],
        [2, 'Pourquoi l’ordre des cellules 2.2 (°C) et 2.3 (écart) ne change-t-il pas temp_range ?', ['Un écart est le même en kelvins et en degrés Celsius', 'Parce que temp_range est calculé en kelvins', 'Parce que pandas reconvertit automatiquement', 'Il change : il faut faire 2.3 avant 2.2'], R`$(a-273{,}15)-(b-273{,}15)=a-b$.`, I('2.3')],
        [2, 'Que vaut dataset["time"].dt.weekday pour un dimanche ?', ['6', '0', '7', '1'], R`pandas numérote de 0 (lundi) à 6 (dimanche).`, I('2.1')],
        [2, 'Dans quel fuseau horaire sont les heures du fichier ?', ['UTC (+00:00) : 11 h correspond à midi ou 13 h en Espagne', 'L’heure locale de Madrid', 'L’heure de chaque ville', 'Aucun : ce sont des indices'], R`Les dates finissent par <code>+00:00</code> : <code>pd.to_datetime</code> donne un <code>datetime64[ns, UTC]</code>. La première heure, 2014-12-31 23:00 UTC, est minuit à Madrid.`, I('1.3')],
        [3, 'Après dataset = dataset.set_index("time"), que fait dataset["time"] ?', ['Lève une KeyError : time est devenue l’index', 'Renvoie la colonne time', 'Renvoie la colonne hour', 'Renvoie une colonne de NaN'], R`La colonne a quitté le tableau pour devenir l’index ; on y accède par <code>dataset.index</code> (ex. <code>dataset.index.hour</code>).`, I('2.4')],
        [2, 'Quelles villes n’ont pas de colonne snow_3h ?', ['Barcelone et Séville', 'Madrid et Valence', 'Bilbao seulement', 'Aucune'], R`9 colonnes météo pour Barcelone et Séville, 10 pour les trois autres : 48 en tout.`, NB],
        [3, 'On relance par erreur la cellule 2.2 une deuxième fois. Conséquence ?', ['Les températures perdent encore 273,15 (vers −250 °C)', 'Rien : pandas détecte que c’est déjà en °C', 'Une erreur de type', 'Les températures repassent en kelvins'], R`La cellule soustrait sans condition. Il faut recharger le fichier et relancer les cellules dans l’ordre.`, I('2.2')],
        [1, 'D’où viennent les données météo du dataset ?', ['De l’Open Weather API, pour 5 villes', 'D’ENTSOE', 'De Red Eléctrica de España', 'De capteurs installés par l’UMONS'], R`Consommation et production : ENTSOE ; prix : Red Eléctrica ; météo : Open Weather API (Barcelone, Bilbao, Madrid, Séville, Valence).`, P(1)],
        [1, 'Que cherche-t-on à prédire dans le TP ?', ['La consommation électrique de l’heure suivante', 'Le prix de l’électricité du lendemain', 'La température de Madrid', 'La production solaire'], R`« predict the electricity demands of the next hour given past electricity demands and weather conditions » (figure 1).`, P(1)],
        [2, 'Pour quel accès aux dates faut-il .dt ?', ['Pour lire heure, jour, mois d’une colonne de type datetime', 'Pour convertir du texte en date', 'Pour trier par date', 'Pour définir l’index'], R`<code>dataset['time'].dt.hour</code> : l’accesseur <code>.dt</code> s’applique à une colonne déjà convertie par <code>pd.to_datetime</code>.`, I('2.1')],
      ]),
      ...dl.quiz('tp1-explo', [
        [1, 'Comment décrire la distribution de total load actual ?', ['Bimodale', 'Gaussienne centrée', 'Uniforme', 'Exponentielle décroissante'], R`Deux bosses : heures creuses (vers 24 000 MW) et heures pleines (vers 31 000 MW).`, Q(2)],
        [2, 'Vers quelles valeurs se trouvent les deux modes ?', ['24 000 et 31 000 MW', '18 000 et 41 000 MW', '28 700 MW (un seul mode)', '10 000 et 20 000 MW'], R`Histogramme réel : classes les plus peuplées 23 784-24 933 MW et 30 677-31 825 MW ; creux vers 28 000 MW.`, RUN],
        [2, 'Quelles sont les valeurs extrêmes de la charge ?', ['18 041 et 41 015 MW', '0 et 41 015 MW', '24 000 et 31 000 MW', '28 698 et 41 015 MW'], R`<code>describe()</code> : min 18 041, max 41 015, moyenne 28 698, écart-type 4 576 MW.`, RUN],
        [2, 'Que calcule df_viz["total load actual"].rolling(24).mean() ?', ['La moyenne des 24 dernières heures, à chaque heure', 'La moyenne de chaque jour calendaire', 'La somme des 24 dernières heures', 'La moyenne sur 24 jours'], R`Moyenne <b>glissante</b> : une valeur par heure, qui lisse le cycle jour / nuit.`, I('3.3')],
        [2, 'Combien de valeurs NaN au début de la colonne MA24 ?', ['23', '24', '0', '1'], R`Il faut 24 valeurs pour la première moyenne : les 23 premières heures n’en ont pas.`, I('3.3')],
        [2, 'Pourquoi appliquer un MinMaxScaler avant de tracer température et MA24 ?', ['Pour les comparer sur la même échelle 0-1 malgré leurs unités', 'Pour enlever les valeurs aberrantes', 'Pour les rendre gaussiennes', 'Parce que plotly exige des valeurs entre 0 et 1'], R`Sinon les 30 000 MW écrasent les 15 °C. On compare les <b>formes</b> des courbes.`, I('3.4')],
        [2, 'Question 3 : quelle relation apparaît entre température et MA24 ?', ['En U : consommation haute quand il fait froid et quand il fait chaud', 'Linéaire croissante', 'Linéaire décroissante', 'Aucune relation'], R`Deux pics par an (chauffage en hiver, climatisation en été) alors que la température n’a qu’un cycle.`, Q(3)],
        [2, 'Quels mois consomment le plus en moyenne ?', ['Janvier et juillet', 'Avril et octobre', 'Août et décembre', 'Mars et septembre'], R`Janvier 29 793 MW, juillet 29 933 MW ; avril 27 597 et octobre 27 676 sont les creux.`, RUN],
        [1, 'Que mesure la corrélation de Pearson ?', ['L’intensité d’une relation linéaire, entre −1 et 1', 'N’importe quelle relation, entre 0 et 1', 'La causalité entre deux variables', 'La différence de moyennes'], R`$r=\frac{\text{cov}(X,Y)}{\sigma_X\sigma_Y}$ : 1 ou −1 pour une droite parfaite, 0 sans tendance linéaire.`, I('3.5')],
        [3, 'MA24 a la plus forte corrélation (0,48). Pourquoi ne pas l’utiliser comme variable ?', ['Elle est calculée à partir de la cible : fuite d’information', 'Parce qu’elle contient des NaN', 'Parce que 0,48 est trop faible', 'Parce qu’elle n’est pas normalisée'], R`C’est la charge lissée : l’utiliser revient à donner la réponse au modèle. Elle reste dans df_viz, pas dans dataset.`, Q(4)],
        [2, 'Hors MA24, quelle variable est la plus corrélée à la charge ?', ['hour (0,40)', 'temp_Madrid (0,19)', 'month (−0,04)', 'pressure_Madrid (0,01)'], R`Le cycle jour / nuit : creux à 2-3 h UTC, pics à 11 h et 19 h.`, RUN],
        [3, 'Pourquoi l’humidité est-elle corrélée négativement (−0,2 à −0,3) à la charge ?', ['L’air est plus humide la nuit, quand on consomme moins', 'L’humidité fait baisser la consommation des appareils', 'Les villes humides consomment moins', 'C’est une erreur du dataset'], R`Corrélation n’est pas causalité : l’heure agit sur les deux (humidité haute et charge basse la nuit).`, Q(4)],
        [2, 'Que signifie la corrélation négative de weekday (−0,20) ?', ['Le week-end (5 et 6) consomme moins', 'Le lundi consomme moins', 'La consommation baisse au fil des années', 'Rien : weekday est catégoriel'], R`Moyennes réelles : lundi-vendredi 29 100 à 29 700 MW, samedi 27 415, dimanche 26 356.`, RUN],
        [3, 'Que vaut l’autocorrélation de la charge à une heure d’écart ?', ['0,95', '0,70', '0,48', '0,40'], R`0,95 à 1 h, 0,70 à 24 h, 0,66 à 168 h : le passé immédiat est très informatif, d’où les fenêtres d’historique.`, RUN],
        [2, 'À quelles heures UTC la charge moyenne est-elle maximale ?', ['11 h et 19 h', '0 h et 12 h', '6 h et 18 h', '15 h et 23 h'], R`32 193 MW à 11 h et 32 223 MW à 19 h UTC (12-13 h et 20-21 h en Espagne).`, RUN],
        [3, 'La température n’a que 0,15 à 0,24 de corrélation. Que conclure ?', ['Pearson sous-estime un lien qui est en U, non linéaire', 'La température n’a aucun effet sur la consommation', 'Il faut retirer les températures du modèle', 'Les températures sont mal converties'], R`Un lien fort mais non monotone (froid et chaud augmentent la charge) donne une corrélation linéaire faible.`, Q(4)],
        [2, 'Quelle ville a la température moyenne la plus élevée ?', ['Séville (20,0 °C)', 'Madrid (15,1 °C)', 'Valence (17,6 °C)', 'Barcelone (16,7 °C)'], R`describe() : Séville 20,0 °C ; Madrid a la plus grande amplitude (écart-type 9,3 °C, climat continental) ; Bilbao est la plus fraîche (13,3 °C).`, I('3.2')],
        [2, 'Que fait .sort_values(ascending=False) sur la colonne de corrélations ?', ['Trie de la plus positive à la plus négative', 'Trie par valeur absolue', 'Garde seulement les positives', 'Trie par nom de variable'], R`Les valeurs négatives (humidité, weekday) se retrouvent en bas : pour classer par intensité, il faudrait trier <code>abs()</code>.`, I('3.5')],
      ]),
      ...dl.quiz('tp1-ml', [
        [3, 'Expérience complémentaire : un gradient boosting sans historique fait 1 907 MW de MAE. Avec cinq colonnes de retard de la charge ?', ['366 MW, autant que le meilleur réseau', '1 800 MW, presque pareil', '3 000 MW, pire', '50 MW'], R`Retards t−1, t−2, t−3, t−24, t−168 : $R^2$ de 0,655 à 0,984. L’information (l’historique) compte plus que le type de modèle.`, RUN],
        [2, 'Sans historique, les meilleurs modèles tabulaires (vers 1 900 MW) font-ils mieux que la persistance (1 051 MW) ?', ['Non, moins bien', 'Oui, deux fois mieux', 'Ils font exactement pareil', 'On ne peut pas comparer'], R`Prédire la charge de l’heure précédente bat des forêts qui ne voient que l’instant présent : preuve que l’historique est l’information clé.`, RUN],
        [1, 'Quelle découpe la partie 4 utilise-t-elle ?', ['80 % train, 20 % test', '70 / 15 / 15', '50 / 50', '90 % train, 10 % test'], R`<code>train_size = int(len(dataset) * 0.8)</code> : 28 051 heures pour l’entraînement, 7 013 pour le test.`, I('4.1')],
        [2, 'Quelle est la forme de train en partie 4 ?', ['(28051, 57)', '(28051, 50)', '(24544, 57)', '(7013, 57)'], R`$\lfloor0{,}8\times35\,064\rfloor=28\,051$ lignes, toutes les 57 colonnes (la cible est désignée dans setup).`, I('4.1')],
        [2, 'Pourquoi découper avec iloc[:train_size] plutôt qu’un split aléatoire ?', ['Pour apprendre sur le passé et tester sur le futur, sans fuite', 'Parce que iloc est plus rapide', 'Parce que PyCaret refuse les données mélangées', 'Pour avoir autant de lignes dans chaque jeu'], R`Un split aléatoire mettrait en test des heures voisines d’heures d’entraînement : le score serait trop optimiste.`, I('4.1')],
        [2, 'Question 5 : comment PyCaret valide-t-il les modèles ?', ['Par validation croisée à 5 plis à l’intérieur du train', 'Sur un jeu de validation séparé de 15 %', 'Sur le jeu de test', 'Il ne valide pas'], R`<code>fold=5</code> : les scores de compare_models sont des moyennes sur 5 plis ; le test (test_data) est le hold-out final.`, Q(5)],
        [2, 'Avec fold=5, combien de fois chaque modèle est-il entraîné dans compare_models ?', ['5 fois, chaque fois sur 4/5 du train', 'Une fois sur tout le train', '5 fois sur tout le train', '4 fois'], R`Chaque pli sert une fois de validation, les 4 autres d’entraînement (validation croisée k-fold, chapitre 1).`, Q(5)],
        [2, 'À quoi sert session_id=123 dans setup ?', ['Fixer la graine aléatoire pour des résultats reproductibles', 'Identifier la session Colab', 'Limiter à 123 modèles', 'Choisir le GPU numéro 123'], R`Même graine, mêmes plis, mêmes résultats d’une exécution à l’autre.`, I('4.2')],
        [2, 'Que renvoie best = compare_models() ?', ['Le meilleur modèle selon la métrique de tri (R² par défaut)', 'Un tableau sans modèle', 'Tous les modèles entraînés', 'Les prédictions sur le test'], R`Elle affiche le tableau des scores moyens (MAE, MSE, RMSE, R², RMSLE, MAPE) et renvoie le modèle classé premier.`, I('4.3')],
        [2, 'Quelle colonne predict_model ajoute-t-il au DataFrame de test ?', ['prediction_label', 'y_pred', 'pred', 'total load predicted'], R`La cellule 4.4 trace <code>["total load actual", "prediction_label"]</code>.`, I('4.4')],
        [2, 'Question 15 : les modèles de ML de la partie 4 tiennent-ils compte de l’historique ?', ['Non : chaque heure est prédite avec les variables du même instant', 'Oui, grâce aux colonnes hour et month', 'Oui, PyCaret crée des retards automatiquement', 'Seulement les forêts aléatoires'], R`Figure 2.b : une ligne → une prédiction. Ils ne voient jamais la charge des heures précédentes.`, Q(15)],
        [3, 'Comment donner l’historique à un modèle tabulaire ?', ['Ajouter des colonnes de retard : charge à t−1, t−2, t−24…', 'Augmenter le nombre de plis', 'Normaliser les données', 'Trier les lignes par date'], R`Le feature engineering de retards (lags) transforme l’historique en colonnes ; la fenêtre glissante des réseaux le fait automatiquement.`, Q(15)],
        [2, 'setup(…, use_gpu=True) sur une session Colab sans GPU : que faire ?', ['Passer use_gpu=False (ou activer un GPU)', 'Rien, c’est ignoré sans conséquence', 'Mettre fold=1', 'Réinstaller PyCaret'], R`Le GPU sert à certains modèles (LightGBM, XGBoost, CatBoost) ; sans GPU, use_gpu=True peut provoquer une erreur.`, I('4.2')],
        [3, 'Quel réglage de PyCaret rendrait la validation croisée respectueuse du temps ?', ['fold_strategy="timeseries"', 'fold=10', 'transform_target=True', 'session_id=None'], R`Par défaut, KFold : un pli de validation peut précéder des données d’entraînement. « timeseries » valide toujours dans le futur de l’entraînement.`, Q(5)],
        [2, 'La figure 2.b de l’énoncé représente :', ['La représentation tabulaire : une heure, ses variables, une prédiction', 'La fenêtre de 24 heures', 'L’architecture du LSTM', 'La découpe 70 / 15 / 15'], R`Figure 2 : (a) temporelle, utilisée à partir de la partie 5 ; (b) tabulaire, la partie 4.`, P(4)],
        [2, 'transform_target=False dans setup signifie :', ['La cible est prédite telle quelle, sans transformation', 'La cible est normalisée entre 0 et 1', 'La cible est retirée', 'On prédit le logarithme de la cible'], R`True appliquerait une transformation (type Yeo-Johnson) à la cible avant l’apprentissage.`, I('4.2')],
      ]),
      ...dl.quiz('tp1-fenetres', [
        [1, 'Quelle longueur de fenêtre (window_length) l’énoncé impose-t-il ?', ['24', '12', '48', '168'], R`« define window length of 24h » : un cycle quotidien complet.`, I('5.1')],
        [2, 'Que vaut train_size en partie 5 ?', ['24 544', '24 520', '28 051', '24 545'], R`$\lfloor0{,}70\times35\,064\rfloor=24\,544$ heures.`, I('5.1')],
        [2, 'Combien de fenêtres d’entraînement multivariate_data produit-il ?', ['24 520', '24 544', '24 521', '24 568'], R`$24\,544-24$ : la boucle commence à $i=24$ (il faut 24 heures d’historique).`, I('5.6')],
        [3, 'Pourquoi le test a-t-il 5 236 fenêtres et non 5 237 ?', ['L’appel s’arrête à len(dataset) − 1', 'Une heure manquante dans le fichier', 'Le DataLoader supprime le dernier lot', 'À cause du shuffle'], R`$5\,261-24=5\,237$ moins 1, car <code>end_index = len(dataset) - 1</code>.`, I('5.6')],
        [2, 'Quelle est la forme de X_train ?', ['(24520, 24, 57)', '(24520, 57, 24)', '(24520, 1368)', '(24544, 24, 57)'], R`(exemples, pas de temps, variables).`, I('5.6')],
        [2, 'Quelle est la forme de y_train ?', ['(24520,)', '(24520, 1)', '(24520, 24)', '(24520, 57)'], R`Une valeur par fenêtre : <code>target[i]</code>, un scalaire.`, I('5.6')],
        [3, 'Pour la cible de l’heure i, que contient la fenêtre ?', ['Les heures i−24 à i−1, les 57 colonnes (charge passée comprise)', 'Les heures i−23 à i, les 57 colonnes', 'Les heures i−24 à i−1, la météo seulement', 'La charge des heures i−24 à i−1 seulement'], R`<code>range(i - history_size, i)</code> exclut $i$ ; <code>dataset[indices]</code> prend toutes les colonnes, dont la charge (indice 56).`, I('5.5')],
        [3, 'Pourquoi le MinMaxScaler est-il ajusté sur X[:train_size] seulement ?', ['Pour éviter une fuite d’information du futur vers l’entraînement', 'Pour aller plus vite', 'Parce que le test contient des NaN', 'Pour que le test soit exactement entre 0 et 1'], R`Les extrêmes de la validation et du test ne doivent pas influencer le prétraitement : on simule des données jamais vues.`, I('5.3')],
        [2, 'Pourquoi y.reshape(-1, 1) avant le scaler ?', ['Les scalers de scikit-learn attendent un tableau 2D', 'Pour inverser l’ordre du temps', 'Pour ajouter une colonne de biais', 'Pour passer en float32'], R`Forme (n_échantillons, n_variables) : (35064, 1) pour une seule variable.`, I('5.4')],
        [2, 'À quoi sert scaler_y, renvoyé par normalize_dataset ?', ['Remettre les prédictions en MW (inverse_transform)', 'Normaliser les variables météo', 'Mélanger les données', 'Calculer la MSE'], R`Les métriques et les courbes sont en MW : <code>scaler_y.inverse_transform</code>.`, I('5.3')],
        [2, 'Où se trouve la cible dans dataset_norm ?', ['Dernière colonne (indice 56)', 'Première colonne (indice 0)', 'Dans un tableau séparé seulement', 'Colonne 48'], R`<code>np.concatenate((X_norm, y_norm), axis=1)</code> la place après les 56 variables ; d’où <code>dataset_norm[:, -1]</code> comme target.`, I('5.4')],
        [2, 'Une valeur de test normalisée peut-elle valoir 1,05 ?', ['Oui, si elle dépasse le maximum observé dans le train', 'Non, MinMaxScaler borne toujours à [0, 1]', 'Non, c’est une erreur de code', 'Seulement pour la cible'], R`Le scaler applique la formule du train sans écrêter : un nouvel extrême sort de l’intervalle.`, I('5.3')],
        [3, 'La météo de l’heure à prédire fait-elle partie de l’entrée ?', ['Non : la fenêtre s’arrête une heure avant', 'Oui, en dernière ligne de la fenêtre', 'Oui, en colonne 56', 'Seulement la température'], R`Le modèle prédit l’heure $i$ à partir des heures $i-24\dots i-1$ uniquement.`, I('5.5')],
        [2, 'Quelle est la forme de dataset_norm ?', ['(35064, 57)', '(35064, 56)', '(24544, 57)', '(35064, 24, 57)'], R`56 colonnes normalisées + la cible normalisée, pour toutes les heures (les fenêtres viennent après).`, I('5.4')],
        [3, 'Les 24 premières heures du bloc de validation…', ['servent d’historique mais ne sont jamais des cibles', 'sont des cibles de l’entraînement', 'sont supprimées du fichier', 'sont dupliquées dans le test'], R`<code>start_index + history_size</code> : la première cible de validation est l’heure train_size + 24.`, I('5.6')],
      ]),
      ...dl.quiz('tp1-lightning', [
        [1, 'Quelle taille de lot (batch_size) le TP utilise-t-il ?', ['32', '64', '24', '128'], R`<code>DataLoader(train_dataset, batch_size=32, shuffle=True)</code>.`, I('5.8')],
        [2, 'Combien de lots par époque d’entraînement ?', ['767', '766', '24 520', '32'], R`$\lceil24\,520/32\rceil=767$ ; le dernier lot contient 8 fenêtres.`, RUN],
        [2, 'Quel shuffle pour val_loader et test_loader ?', ['False : garder l’ordre temporel', 'True, comme le train', 'True pour la validation, False pour le test', 'Peu importe, le résultat est identique partout'], R`Les métriques ne changent pas, mais les courbes réel / prédit et l’animation n’auraient plus de sens.`, I('5.8')],
        [2, 'Que doit renvoyer __len__ d’un Dataset ?', ['Le nombre d’exemples', 'La taille d’un lot', 'Le nombre de variables', 'La longueur de la fenêtre'], R`Le DataLoader en déduit le nombre de lots (« essential for dataloaders to estimate the dataset length »).`, I('5.7')],
        [2, 'Quelle fonction de perte le TP utilise-t-il ?', ['nn.MSELoss()', 'nn.L1Loss()', 'nn.CrossEntropyLoss()', 'La MAPE'], R`Régression : erreur quadratique moyenne sur les valeurs normalisées.`, I('6.2')],
        [2, 'Quel optimiseur et quel taux d’apprentissage par défaut ?', ['Adam, lr = 6e-3', 'SGD, lr = 0,01', 'Adam, lr = 1e-3', 'RMSprop, lr = 6e-3'], R`<code>configure_optimizers</code> renvoie <code>torch.optim.Adam(self.parameters(), lr=self.lr)</code> avec lr = 6e-3.`, I('5.10')],
        [2, 'À quoi sert self(x).squeeze() dans training_step ?', ['Passer la prédiction de (32, 1) à (32,), comme la cible', 'Normaliser la prédiction', 'Retirer le gradient', 'Mettre la prédiction sur le CPU'], R`La cible est un vecteur (32,) : sans squeeze, la MSE diffuserait (32, 1) et (32,) en (32, 32).`, I('5.10')],
        [3, 'Sans squeeze, que se passe-t-il avec nn.MSELoss ?', ['Diffusion en (32, 32) : une perte fausse, sans erreur (simple avertissement)', 'Une erreur immédiate', 'Rien, MSELoss aligne les formes', 'La perte vaut 0'], R`PyTorch avertit (« target size … different to input size ») mais calcule : chaque prédiction est comparée aux 32 cibles.`, I('5.10')],
        [2, 'Que fait ModelCheckpoint(".", filename="mlp", monitor="val_loss", mode="min") ?', ['Sauve dans ./mlp.ckpt l’époque de plus petite val_loss', 'Sauve le modèle à chaque époque', 'Arrête l’entraînement quand val_loss remonte', 'Sauve les métriques dans un CSV'], R`save_top_k=1 : un seul fichier, le meilleur. L’arrêt anticipé, c’est EarlyStopping.`, I('6.2')],
        [2, 'Que fait ckpt_path="best" dans trainer.test ?', ['Recharge la meilleure époque avant de tester', 'Teste chaque checkpoint', 'Sauve le modèle testé', 'Choisit le meilleur modèle parmi MLP, CNN, RNN'], R`Sans lui, on testerait les poids de la dernière époque, qui n’est pas forcément la meilleure.`, I('6.3')],
        [2, 'Où CSVLogger(LOG_DIR, name="mlp", version="") écrit-il ?', ['logs/mlp/metrics.csv', 'logs/version_0/metrics.csv', 'mlp.csv', 'lightning_logs/mlp.csv'], R`<code>plot_metrics("mlp")</code> lit <code>os.path.join(LOG_DIR, "mlp", "metrics.csv")</code>.`, I('6.3')],
        [2, 'Avec log_dict(…, on_step=True, on_epoch=True), quelles colonnes apparaissent ?', ['train_loss_step et train_loss_epoch', 'train_loss seulement', 'loss_step et loss_epoch', 'step et epoch seulement'], R`plot_metrics utilise les colonnes <code>_epoch</code> (moyennes par époque).`, I('5.10')],
        [2, 'Que renvoie training_step et qui fait la rétropropagation ?', ['La perte ; Lightning appelle backward() et optimizer.step()', 'Rien ; on appelle loss.backward() soi-même', 'Les prédictions ; le Trainer calcule la perte', 'Le gradient'], R`C’est tout l’intérêt de Lightning : la boucle (zero_grad, backward, step) est gérée par le Trainer.`, I('5.10')],
        [2, 'En quelle unité sont MAE et MAPE journalisées ?', ['En MW (MAPE : fraction) après inverse_transform', 'En valeurs normalisées', 'En kW', 'En pourcents des valeurs normalisées'], R`<code>custom_MAE</code> et <code>custom_MAPE</code> appellent <code>scaler.inverse_transform</code> ; la MAPE est une fraction (0,019 = 1,9 %).`, I('5.9')],
        [3, 'On relance la cellule d’entraînement du LSTM empilé. Quel piège pour la partie 11 ?', ['Le nouveau checkpoint s’appelle lstm2-v1.ckpt ; "lstm2.ckpt" désigne l’ancien', 'Le checkpoint est écrasé sans problème', 'Lightning refuse de réentraîner', 'Les logs sont supprimés'], R`ModelCheckpoint ne remplace pas un fichier existant : il ajoute -v1. Supprimer l’ancien ou charger le bon nom.`, I('11.2')],
        [2, 'deterministic=True dans le Trainer sert à…', ['Imposer des algorithmes déterministes (résultats reproductibles)', 'Désactiver le dropout', 'Fixer le nombre d’époques', 'Utiliser le CPU'], R`Avec seed_everything(42) : mêmes poids initiaux, mêmes lots, mêmes résultats (sur le même matériel).`, I('6.2')],
      ]),
      ...dl.quiz('tp1-mlpcnn', [
        [2, 'Combien de valeurs sort la couche Flatten du MLP ?', ['1 368', '57', '24', '128'], R`$24\times57=1\,368$.`, I('6.1')],
        [2, 'Combien de paramètres pour la première couche Linear du MLP ?', ['175 232', '175 104', '1 496', '16 512'], R`$1\,368\times128+128$.`, I('6.1')],
        [2, 'Nombre total de paramètres du MLP ?', ['191 873', '175 232', '59 137', '97 153'], R`$175\,232+16\,512+129$.`, I('6.1')],
        [2, 'Que fait nn.LazyLinear(128) ?', ['Déduit sa taille d’entrée au premier passage', 'Une couche Linear sans biais', 'Une couche qui ne s’entraîne pas', 'Une couche Linear plus lente'], R`D’où l’appel à <code>summary(model, (1, 24, 57))</code> avant l’entraînement : il initialise la couche.`, I('6.1')],
        [2, 'Que fait nn.Dropout(0.3) pendant l’entraînement ?', ['Met à zéro 30 % des activations au hasard', 'Supprime 30 % des poids définitivement', 'Réduit le taux d’apprentissage de 30 %', 'Garde 30 % des activations'], R`Régularisation contre l’overfitting ; désactivé en évaluation (model.eval()).`, I('6.1')],
        [2, 'Pourquoi x.permute(0, 2, 1) au début du CNN ?', ['Conv1d attend (batch, canaux, longueur)', 'Pour inverser l’ordre du temps', 'Pour aplatir la fenêtre', 'Pour normaliser'], R`Les 57 variables deviennent les canaux, les 24 heures la longueur où glisse le filtre.`, I('7.1')],
        [2, 'Longueur après Conv1d(k = 6) sur 24 pas, sans padding ?', ['19', '18', '24', '4'], R`$L-k+1=24-6+1=19$ positions possibles pour un filtre de 6 cases.`, I('7.1')],
        [2, 'Paramètres de Conv1d(57 → 64, kernel_size = 6) ?', ['21 952', '448', '21 888', '3 712'], R`$64\times(57\times6)+64$.`, I('7.1')],
        [2, 'Longueur après le premier MaxPool1d(2) ?', ['9', '10', '19', '8'], R`$\lfloor19/2\rfloor=9$.`, I('7.1')],
        [2, 'Longueurs après la deuxième convolution (k = 3) puis le pooling ?', ['7 puis 3', '6 puis 3', '7 puis 4', '9 puis 4'], R`$9-3+1=7$ ; $\lfloor7/2\rfloor=3$.`, I('7.1')],
        [2, 'Combien de valeurs sort le Flatten du CNN ?', ['192', '1 368', '64', '448'], R`$64\text{ canaux}\times3\text{ pas}=192$ ; puis LazyLinear 192 → 128 (24 704 paramètres).`, I('7.1')],
        [2, 'Nombre total de paramètres du CNN 1D ?', ['59 137', '191 873', '34 304', '97 153'], R`$21\,952+12\,352+24\,704+129$ : le plus petit modèle du TP.`, I('7.1')],
        [3, 'Pourquoi le summary du CNN n’affiche-t-il pas de couche ReLU ?', ['Le forward utilise la fonction torch.relu, pas les modules relu1 et relu2', 'Parce que Conv1d contient déjà une ReLU', 'Parce que ReLU n’a pas de paramètres', 'Parce que le CNN n’a pas d’activation'], R`torchinfo liste les modules appelés ; <code>self.relu1</code> est défini mais jamais utilisé.`, I('7.1')],
        [2, 'Quelle information le MLP n’exploite-t-il pas explicitement ?', ['L’ordre et la proximité des heures', 'La valeur de la charge passée', 'Les variables météo', 'L’heure de la journée'], R`Il aplatit tout : chaque valeur a son propre poids, sans notion de voisinage temporel.`, P(6)],
        [1, 'Combien d’époques pour le MLP et pour le CNN ?', ['5 et 3', '3 et 5', '5 et 5', '10 et 3'], R`Instruction 6.2 : 5 époques ; question 6 : 3 époques.`, P('6-7')],
      ]),
      ...dl.quiz('tp1-rnn', [
        [2, 'Combien de paramètres compte nn.RNN(57, 256) ?', ['80 640', '80 384', '65 536', '322 560'], R`$256\times(57+256)+2\times256$.`, I('8.1')],
        [2, 'Nombre total de paramètres du RNNModel ?', ['97 153', '80 640', '96 897', '339 073'], R`$80\,640+16\,448+65$.`, I('8.1')],
        [2, 'Combien de paramètres pour la couche nn.LSTM(57, 256) ?', ['322 560', '80 640', '241 920', '321 536'], R`$4\times80\,640$ : quatre blocs (f, i, g, o).`, Q(10)],
        [2, 'Nombre total de paramètres du LSTMModel ?', ['339 073', '322 560', '528 513', '258 433'], R`$322\,560+16\,448+65$.`, Q(10)],
        [2, 'Combien de paramètres pour nn.GRU(57, 256) ?', ['241 920', '322 560', '161 280', '80 640'], R`$3\times80\,640$ : trois blocs (r, z, n).`, Q(17)],
        [2, 'Que signifie batch_first=True ?', ['Entrée et sortie en (batch, temps, variables)', 'Le premier lot est traité en premier', 'Le batch est mélangé', 'La première couche est un batch norm'], R`Sans lui, PyTorch attend (temps, batch, variables).`, I('8.1')],
        [2, 'Forme de h_n renvoyé par le RNN pour un lot de 32 ?', ['(1, 32, 256)', '(32, 256)', '(32, 24, 256)', '(24, 32, 256)'], R`(couches × directions, batch, hidden) ; d’où <code>squeeze(0)</code>.`, I('8.1')],
        [2, 'Forme de la sortie output de nn.LSTM(57, 256, batch_first=True) pour un lot de 32 ?', ['(32, 24, 256)', '(32, 256)', '(1, 32, 256)', '(32, 24, 57)'], R`L’état caché à chacun des 24 pas.`, Q(10)],
        [2, 'Que fait x[:, -1] dans le forward du LSTM ?', ['Garde la sortie du dernier pas de temps : (batch, 256)', 'Garde la dernière variable', 'Retire le dernier exemple du lot', 'Inverse la séquence'], R`On résume la fenêtre par l’état après la 24e heure, puis Linear 256 → 64 → 1.`, Q(10)],
        [3, 'Pour un LSTM à une couche unidirectionnelle, output[:, -1] et h_n[-1] sont…', ['Le même vecteur', 'Différents : h_n est la mémoire c', 'Différents : output est avant activation', 'De tailles différentes'], R`h_n est l’état caché au dernier pas ; la mémoire est c_n.`, Q(10)],
        [2, 'Que renvoie l’appel self.lstm1(x) ?', ['(output, (h_n, c_n))', '(output, h_n)', 'output seulement', '(h_n, c_n)'], R`D’où <code>x, _ = self.lstm1(x)</code> : le <code>_</code> reçoit le tuple (h_n, c_n).`, Q(10)],
        [2, 'Rôle de la porte d’oubli f_t du LSTM ?', ['Choisir la part de la mémoire c(t−1) à garder', 'Choisir ce qui sort dans h(t)', 'Proposer le nouveau contenu', 'Réinitialiser les poids'], R`$c_t=f_t\odot c_{t-1}+i_t\odot g_t$ : $f_t$ proche de 0 efface, proche de 1 conserve.`, P(9)],
        [3, 'Pourquoi le LSTM résiste-t-il mieux à la disparition du gradient ?', ['Sa mémoire c se met à jour par addition, pas par produits répétés', 'Il a plus de paramètres', 'Il utilise ReLU', 'Il lit la séquence à l’envers'], R`Le chemin de $c_{t-1}$ à $c_t$ passe par $f_t\odot$ et une addition : le gradient n’est pas multiplié 24 fois par $W_{hh}$ et tanh′.`, P(9)],
        [2, 'Quelles portes le GRU utilise-t-il ?', ['Mise à jour (z) et réinitialisation (r)', 'Oubli, entrée et sortie', 'Uniquement une porte de sortie', 'Aucune'], R`Énoncé, figure 3 : « update and reset gates », une alternative simplifiée au LSTM.`, Q(17)],
        [2, 'Quelle activation le RNN du TP utilise-t-il ?', ['tanh', 'ReLU', 'sigmoïde', 'softmax'], R`<code>nonlinearity='tanh'</code>, comme le SimpleRNN de Keras.`, I('8.1')],
        [3, 'Keras annonce 80 384 paramètres pour SimpleRNN(256) sur 57 entrées, PyTorch 80 640. Pourquoi ?', ['PyTorch a deux vecteurs de biais (b_ih et b_hh), Keras un seul', 'PyTorch compte la couche Linear', 'Keras ignore W_hh', 'Une erreur de torchinfo'], R`$80\,640-80\,384=256$ : un biais de plus.`, I('8.1')],
        [2, 'Le summary donne 1,95 M mult-adds pour le RNN et 7,76 M pour le LSTM. Pourquoi ce rapport ?', ['Le LSTM calcule 4 blocs au lieu d’un à chaque pas', 'Le LSTM lit 4 fois la séquence', 'Le LSTM a 4 couches', 'Hasard de mesure'], R`Environ 4 fois plus d’opérations, comme 4 fois plus de paramètres.`, Q(10)],
        [2, 'Dans le LSTM, que fait la porte de sortie o_t ?', ['Elle choisit quelle part de tanh(c_t) passe dans h_t', 'Elle écrit dans la mémoire', 'Elle oublie la mémoire', 'Elle produit la prédiction finale en MW'], R`$h_t=o_t\odot\tanh(c_t)$.`, P(9)],
      ]),
      ...dl.quiz('tp1-eval', [
        [3, 'Le modèle naïf « charge de l’heure précédente » fait 1 047 MW de MAE sur le test. Lesquels des modèles entraînés font pire ?', ['MLP, CNN 1D et RNN', 'Aucun', 'Seulement le RNN', 'Tous sauf le GRU optimisé'], R`MLP 2 381, CNN 1 693, RNN 3 813 MW : au-dessus du seuil naïf. LSTM (539), GRU (568), CNN + LSTM (509) le battent nettement.`, RUN],
        [2, 'À quoi sert de calculer le score d’un modèle naïf (persistance) ?', ['Fixer un seuil minimal : un modèle utile doit faire mieux', 'Remplacer la validation', 'Normaliser les données', 'Initialiser les poids du LSTM'], R`Pour une série très autocorrélée, « l’heure suivante = l’heure actuelle » est déjà bon ($R^2=0{,}909$) : sans ce repère, un $R^2$ de 0,78 semble honorable alors qu’il est pire que ne rien apprendre.`, RUN],
        [2, 'Question 14 : dans le corrigé, le LSTM empilé améliore-t-il le LSTM simple ?', ['Non : 580 MW contre 539 MW, pour 189 440 paramètres de plus', 'Oui : l’erreur est divisée par deux', 'Oui : 372 MW', 'Il diverge comme le RNN'], R`Plus de capacité ne suffit pas avec 3 époques ; les val_loss sont pratiquement égales (0,00119 et 0,00121).`, RUN],
        [2, 'Question 17 : le GRU du corrigé, comparé au LSTM ?', ['Même niveau (568 contre 539 MW) avec 24 % de paramètres en moins', 'Bien meilleur (200 MW)', 'Bien pire (3 800 MW)', 'Impossible à entraîner'], R`258 433 contre 339 073 paramètres : 3 blocs au lieu de 4.`, RUN],
        [2, 'Question 19 : qu’apporte le GRU entraîné avec lr = 1e-3 et EarlyStopping (jusqu’à 15 époques) ?', ['MAE 372 MW, le meilleur réseau du TP', 'Rien : 568 MW comme avant', 'Il surapprend : 1 500 MW', 'Il s’arrête dès la 2e époque'], R`val_loss encore en baisse à la 15e et dernière époque (0,00066 : EarlyStopping ne s’est pas déclenché) ; MAPE 1,30 %, $R^2=0{,}987$. Le gain vient de l’entraînement, pas d’une architecture plus grosse.`, RUN],
        [1, 'Quelle métrique s’exprime directement en MW ?', ['La MAE', 'La MAPE', 'Le R²', 'La perte MSE du TP'], R`MAE = erreur absolue moyenne, dans l’unité de la cible (après inverse_transform). La MSE du TP est sur des valeurs normalisées.`, I('5.9')],
        [2, 'Dans la MAPE, par quoi divise-t-on l’erreur ?', ['Par la valeur réelle A_t', 'Par la prédiction F_t', 'Par la moyenne des valeurs', 'Par n seulement'], R`$\left|\frac{A_t-F_t}{A_t}\right|$ ; A = actual, F = forecast.`, I('5.9')],
        [2, 'custom_MAPE renvoie 0,019. Que signifie-t-il ?', ['Une erreur relative moyenne de 1,9 %', '0,019 %', '19 %', '0,019 MW'], R`La fonction ne multiplie pas par 100 : c’est une fraction.`, I('5.9')],
        [2, 'Un R² de 0 signifie :', ['Le modèle ne fait pas mieux que prédire la moyenne', 'Le modèle est parfait', 'Toutes les prédictions sont nulles', 'Le modèle est impossible à évaluer'], R`$R^2=1-\frac{SSE}{SST}$ : SSE = SST quand on prédit $\bar y$. Il devient négatif si on fait pire.`, I('5.9')],
        [3, 'Pourquoi le R² journalisé par Lightning est-il plus bas que le R² calculé sur tout le test ?', ['Il est moyenné par lot, où la variance des vraies valeurs est petite', 'Lightning utilise les valeurs normalisées', 'Lightning ignore le dernier lot', 'C’est le R² du train'], R`Sur 32 heures consécutives, $\sum(y-\bar y)^2$ est petit : chaque erreur pèse lourd. Exécution réelle : LSTM 0,965 (par lot) contre 0,976 (global) ; RNN −0,38 contre 0,06.`, RUN],
        [2, 'Dans l’exécution du corrigé, quel modèle obtient la plus petite MAE sur le test parmi MLP, CNN, RNN et LSTM ?', ['LSTM (539 MW)', 'CNN (1 693 MW)', 'MLP (2 381 MW)', 'RNN (3 813 MW)'], R`MAPE 1,9 %, $R^2=0{,}976$ : le LSTM retient bien la charge récente.`, RUN],
        [3, 'Le RNN du corrigé voit sa perte d’entraînement passer de 0,045 à 0,85 à la 3e époque. Explication la plus probable ?', ['Explosion du gradient avec lr = 6e-3', 'Le dropout est trop faible', 'Le jeu d’entraînement a changé', 'Le RNN a trop de paramètres'], R`Les produits répétés par $W_{hh}$ sur 24 pas rendent le RNN instable ; remèdes : lr plus petit, écrêtage du gradient (gradient_clip_val), LSTM / GRU.`, RUN],
        [2, 'Pour choisir le meilleur modèle (question 19), sur quel jeu se fonde-t-on ?', ['La validation', 'Le test', 'Le train', 'Le test puis la validation'], R`Le test reste intact pour le bilan final ; ModelCheckpoint et EarlyStopping surveillent val_loss.`, Q(19)],
        [2, 'Combien de paramètres compte la 2e couche nn.LSTM(256, 128) du LSTM empilé ?', ['197 632', '98 816', '49 408', '322 560'], R`$4\times[128\times(256+128)+2\times128]=4\times49\,408$.`, Q(14)],
        [2, 'Nombre total de paramètres du LSTM empilé du corrigé ?', ['528 513', '339 073', '520 192', '661 633'], R`$322\,560+197\,632+8\,256+65$.`, Q(14)],
        [3, 'Dans le LSTM empilé, que doit transmettre la première couche à la seconde ?', ['Toute la séquence (batch, 24, 256)', 'Le dernier pas x[:, -1]', 'h_n seulement', 'c_n seulement'], R`La seconde couche est récurrente : elle a besoin des 24 pas. On ne prend <code>x[:, -1]</code> qu’après la dernière couche.`, Q(14)],
        [2, 'Que fait EarlyStopping(monitor="val_loss", patience=3) ?', ['Arrête l’entraînement si val_loss ne s’améliore pas pendant 3 époques', 'Sauve les 3 meilleurs modèles', 'Réduit le lr toutes les 3 époques', 'Arrête après 3 époques'], R`Il évite de continuer à entraîner un modèle qui commence à surapprendre ; ModelCheckpoint garde la meilleure époque.`, Q(19)],
        [2, 'Dans le modèle CNN + LSTM, pourquoi deux appels à permute ?', ['Conv1d veut (batch, canaux, temps), le LSTM (batch, temps, canaux)', 'Pour inverser deux fois l’ordre du temps', 'Pour aplatir puis déplier', 'Un seul suffit'], R`(batch, 24, 57) → (batch, 57, 24) pour la convolution, puis (batch, 64, 12) → (batch, 12, 64) pour le LSTM.`, Q(18)],
        [2, 'Courbes : la perte de validation remonte alors que celle du train continue de baisser. Diagnostic ?', ['Début d’overfitting', 'Underfitting', 'Taux d’apprentissage nul', 'Fuite d’information'], R`Le modèle colle au train et généralise moins : on garde l’époque de meilleure val_loss (ModelCheckpoint) ou on arrête (EarlyStopping).`, P(10)],
        [3, 'Pourquoi le MLP et le CNN font-ils moins bien que le LSTM ici ?', ['Ils exploitent mal l’ordre temporel : le MLP l’ignore, le CNN ne voit que des motifs locaux', 'Ils ont trop peu d’époques uniquement', 'Ils n’ont pas accès à la charge passée', 'Ils sont mal normalisés'], R`Les trois modèles reçoivent la même fenêtre (charge passée comprise) ; la différence vient de la façon de lire la séquence.`, Q(13)],
      ]),
      ...dl.quiz('tp1-xai', [
        [2, 'La feature ablation est une méthode…', ['par perturbation : on remplace une partie de l’entrée et on mesure la variation de sortie', 'par gradient : on dérive la sortie par rapport à l’entrée', 'qui réentraîne le modèle sans chaque variable', 'qui lit les poids de la première couche'], R`« replacing each input feature with a baseline (e.g. zero values), and computing the difference in output » (énoncé, partie 11).`, P(11)],
        [2, 'Quelle ligne de base l’énoncé utilise-t-il ?', ['Des zéros', 'La moyenne de la variable', 'Du bruit aléatoire', 'La valeur de l’heure précédente'], R`Et comme les données sont normalisées par MinMax, 0 correspond au minimum du train.`, P(11)],
        [3, 'Que vaut, en MW, la ligne de base 0 pour la variable total load actual ?', ['18 041 MW, le minimum du train', '0 MW', 'La moyenne, 28 698 MW', 'Le maximum, 41 015 MW'], R`$x'=0\iff x=\min$ du train : effacer la charge revient à la remplacer par la plus faible consommation observée.`, P(11)],
        [2, 'Que fait n_segments=10 dans myFA.explain ?', ['Découpe la fenêtre de 24 h de chaque variable en 10 segments ablatés un par un', 'Choisit 10 variables', 'Répète l’explication 10 fois', 'Explique 10 exemples'], R`Segments de 2 ou 3 heures : on obtient une attribution par (variable, segment).`, I('11.1')],
        [2, 'Pourquoi TorchRegressorWrapper fait-il X.permute(0, 2, 1) ?', ['tsCaptum fournit (N, canaux, longueur), le réseau attend (N, longueur, canaux)', 'Pour normaliser les données', 'Pour inverser le temps', 'Pour passer sur GPU'], R`explain_model transpose les fenêtres en (1, 57, 24) ; le wrapper les remet en (1, 24, 57).`, I('11.2')],
        [3, 'Quelle erreur provoque la cellule d’origine qui charge "lstm2.ckpt" avec model=lstm_model ?', ['Clés inattendues : le checkpoint contient lstm2.*, absent du LSTM à une couche', 'Aucune', 'Une erreur de GPU', 'Une erreur de taille de lot'], R`Il faut passer une instance de LSTM2Model, l’architecture qui a produit le checkpoint.`, I('11.2')],
        [2, 'Sur la carte de saillance, que signifie le rouge ?', ['Un segment à fort impact sur la prédiction', 'Une valeur élevée de la variable', 'Une erreur du modèle', 'Une valeur manquante'], R`« red for important impact, closer to blue for low impact » (note de l’énoncé). La hauteur de la courbe, elle, est la valeur de la variable.`, Q(16)],
        [2, 'Combien de variables explain_model affiche-t-il ?', ['7 (idx_to_column)', '57', '10', '24'], R`temp_Barcelona, wind_speed_Barcelona, temp_Valencia, wind_speed_Valencia, hour, weekday, total load actual.`, I('11.1')],
        [2, 'Quel indice a total load actual dans les fenêtres ?', ['56', '0', '48', '1'], R`C’est la dernière colonne de dataset_norm (cible concaténée après les 56 variables) ; hour est 48, weekday 49.`, I('11.1')],
        [3, 'Question 16 : quelle zone ressort le plus pour l’exemple 50 ?', ['Les dernières heures de total load actual', 'Les premières heures de temp_Barcelona', 'wind_speed_Valencia sur toute la fenêtre', 'weekday'], R`Calcul refait à la main sur l’exécution du corrigé : la charge récente domine largement ; cohérent avec l’autocorrélation de 0,95 à une heure.`, RUN],
      ]),
    ],
    gens: {
      'tp1-donnees': [G.kelvin],
      'tp1-explo': [G.minmax],
      'tp1-fenetres': [G.split, G.minmax, dl.gens.windows],
      'tp1-lightning': [dl.gens.batches],
      'tp1-mlpcnn': [G.conv1dParams, G.conv1dLen, G.flatDense],
      'tp1-rnn': [G.rnnParams],
      'tp1-eval': [G.metric, G.rnnParams],
    },
  });
})();
