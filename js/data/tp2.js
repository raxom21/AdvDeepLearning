// TP 2 (Lab 02) : classification de séries temporelles pour la maintenance prédictive (Microsoft Azure Predictive Maintenance, Kaggle).
// Sources : Lab2_Predictive_Maintenance_2026_Transformers.pdf (énoncé, 5 pages), Lab2_Time_Series_Classification_input_TSAI.ipynb
// (notebook principal, tsai) et Lab2_Time_Series_Classification_Pycaret_input.ipynb (partie 7 facultative).
// Les chiffres « exécution réelle » viennent du corrigé exécuté le 17 décembre 2026 sur les vrais fichiers (CPU, graine 23,
// pandas 2.2, torch 2.13, tsai 1.0.1) : sur Colab (GPU), les scores changent un peu ; formes, tailles et nombres de paramètres sont identiques.
(function () {
  const R = String.raw, dl = COURSE.dl, { pick, rnd } = COURSE.u, axes = COURSE.u.axes, walk = COURSE.u.walk, fns = COURSE.u.fns;
  const P = n => `TP2, partie ${n}`, I = n => `TP2, instruction ${n}`, NB = 'TP2, notebook (code fourni)', RUN = 'TP2, exécution réelle du corrigé', ENO = 'TP2, énoncé';
  const sol = (h, t = 'Voir la solution') => `<details class="xd sol"><summary>${t}</summary>${h}</details>`;

  // ----- petits outils de dessin (SVG aux couleurs du thème, voir .schema dans adl.css)
  const fig = (vb, body, cap) => `<figure class="schema"><svg viewBox="${vb}" style="min-width:${Math.round(vb.split(' ')[2] * 1.05)}px" role="img" aria-label="${cap ? cap.replace(/<[^>]+>/g, '').replace(/"/g, '') : 'schéma'}">${body}</svg>${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
  const arrowDef = id => `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>`;
  const T = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
  const box = (x, y, w, h, cls = 'bx', r = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`;
  const arr = (x1, y1, x2, y2, id) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ln" marker-end="url(#${id})"/>`;
  const nf = x => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');            // texte : 876 142
  const nfm = x => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, '\\,');       // formule : 876\,142
  const pc = (x, d = 1) => (x * 100).toFixed(d).replace('.', ',') + ' %';

  // Histogramme / barres verticales
  function bars(vals, { w = 460, h = 200, ymax, labels = [], cap = '', hi = [], yname = '', xname = '', fmt = nf, top = false }) {
    const L = 46, Rm = 8, Tm = 14, B = 38, iw = w - L - Rm, ih = h - Tm - B, bw = iw / vals.length;
    const b = vals.map((v, i) => `<rect x="${(L + i * bw + 1).toFixed(1)}" y="${(Tm + ih - v / ymax * ih).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(v / ymax * ih).toFixed(1)}" rx="2" class="${hi.includes(i) ? 'f2' : 'f1'}" opacity=".85"/>${top ? T((L + (i + 0.5) * bw).toFixed(1), (Tm + ih - v / ymax * ih - 4).toFixed(1), nf(v), 's') : ''}`).join('');
    const lb = labels.map(([i, s]) => T((L + (i + 0.5) * bw).toFixed(1), h - B + 15, s, 's mut')).join('');
    return fig(`0 0 ${w} ${h}`, `${[0, ymax / 2, ymax].map(v => `<line x1="${L}" y1="${Tm + ih - v / ymax * ih}" x2="${w - Rm}" y2="${Tm + ih - v / ymax * ih}" class="grid"/>${T(L - 5, Tm + ih - v / ymax * ih + 4, fmt(v), 's mut', 'end')}`).join('')}${b}${lb}${T(L + iw / 2, h - 6, xname, 's mut')}${yname ? T(L, Tm - 4, yname, 's mut', 'start') : ''}`, cap);
  }
  // Barres horizontales (scores, paramètres)
  function hbars(rows, { w = 460, rowH = 22, lw = 150, vmin = 0, vmax = 1, cap = '', fmt = v => v }) {
    const h = rows.length * rowH + 16, iw = w - lw - 80, X = v => lw + (v - vmin) / (vmax - vmin) * iw, x0 = X(Math.max(vmin, 0));
    const body = rows.map(([name, v, cls], k) => { const y = 8 + k * rowH, wb = Math.abs(X(v) - x0);
      return `${T(lw - 8, y + rowH / 2 + 4, name, 's', 'end')}<rect x="${x0.toFixed(1)}" y="${y + 3}" width="${Math.max(wb, 1).toFixed(1)}" height="${rowH - 6}" rx="3" class="${cls || 'f1'}" opacity=".85"/>${T((x0 + wb + 4).toFixed(1), y + rowH / 2 + 4, fmt(v), 's mut', 'start')}`; }).join('');
    return fig(`0 0 ${w} ${h}`, body, cap);
  }
  // Matrice de confusion (lignes : vérité, colonnes : prédiction)
  function cmFig(m, names, cap) {
    const c = 58, L = 52, Tt = 40, max = Math.max(...m.flat().filter((_, k) => k !== m.length * m.length - 1)) || 1;
    const cells = m.map((row, i) => row.map((v, j) => { const diag = i === j, a = i === m.length - 1 && j === m.length - 1 ? 0.25 : Math.min(1, Math.sqrt(v / max));
      return `<rect x="${L + j * c}" y="${Tt + i * c}" width="${c - 2}" height="${c - 2}" rx="4" fill="${diag ? '#2b6cb0' : '#d7301f'}" fill-opacity="${v ? (0.12 + 0.75 * a).toFixed(2) : 0.03}" stroke="var(--line)"/>${T(L + j * c + (c - 2) / 2, Tt + i * c + c / 2 + 3, nf(v), v ? 's b' : 's mut')}`; }).join('')).join('');
    const hd = names.map((n, k) => T(L + k * c + (c - 2) / 2, Tt - 6, n, 's mut') + T(L - 6, Tt + k * c + c / 2 + 3, n, 's mut', 'end')).join('');
    return fig(`0 0 ${L + names.length * c + 10} ${Tt + names.length * c + 26}`, `${T(L + names.length * c / 2, 14, 'prédit', 's mut')}${T(4, Tt - 6, 'vrai ↓', 's mut', 'start')}${hd}${cells}${T(L + names.length * c / 2, Tt + names.length * c + 18, 'diagonale (bleu) : bien classé ; rouge : erreur', 's mut')}`, cap);
  }

  // ----- données réelles (calculées sur les CSV de Kaggle, 17 décembre 2026)
  const HIST = {
    volt: { c: [9, 57, 398, 2103, 8577, 27366, 65254, 117974, 164528, 176784, 145534, 92375, 46615, 19289, 6537, 1965, 560, 131, 40, 4], lo: '97', hi: '255', mean: '170,8', sd: '15,5', unit: 'V' },
    rotate: { c: [2, 32, 78, 313, 1188, 3898, 11548, 30656, 69745, 125487, 174739, 182834, 142769, 82934, 35405, 11317, 2628, 466, 56, 5], lo: '138', hi: '695', mean: '446,6', sd: '52,7', unit: 'tr/min' },
    pressure: { c: [10, 173, 1644, 10537, 43512, 115719, 198036, 220136, 159469, 77513, 29480, 11520, 5379, 2080, 662, 149, 52, 24, 2, 3], lo: '51', hi: '186', mean: '100,9', sd: '11,1', unit: '' },
    vibration: { c: [5, 48, 573, 3890, 18038, 57787, 126316, 191341, 201026, 148196, 78231, 32192, 11992, 4306, 1460, 484, 164, 40, 9, 2], lo: '15', hi: '77', mean: '40,4', sd: '5,4', unit: '' },
  };
  const ERR = [1010, 988, 838, 727, 356], FAIL = [192, 259, 131, 179], MODELS = [16, 17, 35, 32], MAINT = [804, 863, 808, 811];
  // Lignes et séquences par bloc (exécution réelle)
  const SPLIT = {
    train: { rows: 213211, cls: [61, 56, 34, 50, 213010], seq: [61, 56, 34, 50, 210885], rej: 1325 },
    val: { rows: 216110, cls: [45, 66, 33, 44, 215922], seq: [45, 62, 33, 42, 213886], rej: 1242 },
    test: { rows: 147007, cls: [30, 45, 20, 26, 146886], seq: [30, 44, 18, 25, 145294], rej: 796 },
  };
  const sum = a => a.reduce((s, x) => s + x, 0);
  // ----- schémas propres au TP 2 (dessinés en SVG, classes .schema de adl.css)
  // Les 5 sources et leur fusion en un seul tableau (partie 2)
  const figSources = (() => {
    const id = 'a2src', src = [['telemetry', '876 100 × 6', 'squelette horaire'], ['errors', '3 919 × 3', '→ 5 compteurs sur 24 h'], ['maint', '3 286 × 3', '→ jours depuis remplacement'], ['machines', '100 × 3', '→ model, age'], ['failures', '761 × 3', '→ étiquette failure']];
    const rows = src.map(([n, s, r], k) => { const y = 14 + k * 46;
      return `${box(10, y, 150, 36, k === 0 ? 'b1' : 'bx')}${T(85, y + 15, `<tspan font-weight="650">${n}</tspan>`, 's')}${T(85, y + 29, s, 's mut')}${arr(162, y + 18, 236, 128, id)}${T(300, y + 22 - (k - 2) * 0, '', 's')}${T(168, y + 10, r, 's mut', 'start')}`; }).join('');
    return fig('0 0 470 256', `${arrowDef(id)}${rows}${box(240, 100, 220, 56, 'b2')}${T(350, 122, '<tspan font-weight="650">final_dataset</tspan>', '')}${T(350, 142, '876 142 lignes × 18 colonnes', 's')}${T(350, 186, 'merge(…, on=[datetime, machineID], how="left")', 's mut')}${T(350, 204, 'machines : on=machineID', 's mut')}`, 'Partie 2 : la télémétrie (une ligne par machine et par heure) sert de squelette ; chaque autre source y est accrochée par un merge à gauche.');
  })();

  // Découpe temporelle de 2015 (partie 3)
  const figSplit2 = (() => {
    const L = 30, W = 420, m = i => L + i * W / 12, mois = ['jan', 'fév', 'mar', 'avr', 'mai', 'juin', 'juil', 'août', 'sep', 'oct', 'nov', 'déc'];
    const seg = (a, b, cls, t, s) => `<rect x="${m(a)}" y="34" width="${m(b) - m(a) - 2}" height="34" rx="5" class="${cls}"/>${T((m(a) + m(b)) / 2, 50, `<tspan font-weight="650">${t}</tspan>`, 's')}${T((m(a) + m(b)) / 2, 63, s, 's mut')}`;
    return fig('0 0 480 110', `${seg(0, 3, 'b1', 'train', '213 211 lignes')}${seg(3, 6, 'bx', 'validation', '216 110')}<rect x="${m(6)}" y="34" width="${m(10) - m(6) - 2}" height="34" rx="5" fill="none" stroke="currentColor" stroke-dasharray="4 3" opacity=".5"/>${T((m(6) + m(10)) / 2, 55, 'non utilisé (juillet à octobre)', 's mut')}${seg(10, 12, 'b2', 'test', '147 007')}${mois.map((s, i) => T(m(i) + W / 24, 86, s, 's mut')).join('')}${T(L, 22, '2015-01-01 06:00', 's mut', 'start')}${T(L + W, 22, '2016-01-01 06:00', 's mut', 'end')}`, 'Partie 3 : découpe temporelle fixée par l’énoncé. Apprendre sur janvier-mars, valider sur avril-juin, tester sur novembre-décembre.');
  })();

  // Règle d'étiquetage des séquences (partie 4, figure 1 de l'énoncé redessinée)
  const figSeq = (() => {
    const cw = 22, x0 = 120;
    const row = (y, labels, verdict, cls, note) => labels.map((l, k) => `<rect x="${x0 + k * cw}" y="${y}" width="${cw - 3}" height="22" rx="3" class="${l === 'n' ? 'bx' : 'b2'}"/>${T(x0 + k * cw + (cw - 3) / 2, y + 15, l === 'n' ? '·' : l, 's')}`).join('') + T(x0 - 10, y + 15, note, 's', 'end') + T(x0 + 8 * cw + 12, y + 15, verdict, `s ${cls}`, 'start');
    return fig('0 0 470 132', `${T(x0 + 4 * cw, 12, '8 heures consécutives d’une même machine (· = none)', 's mut')}${row(22, ['n', 'n', 'n', 'n', 'n', 'n', 'n', 'n'], 'étiquette none', 'b', 'tout normal')}${row(56, ['n', 'n', 'n', 'n', 'n', 'n', 'n', 'c2'], 'étiquette comp2', 'b', 'panne à la fin')}${row(90, ['n', 'n', 'c1', 'n', 'n', 'n', 'n', 'n'], 'écartée', 'b', 'panne au milieu')}${T(235, 128, 'l’étiquette est celle de la dernière heure ; une panne ailleurs que dans la dernière heure → séquence rejetée', 's mut')}`, 'Partie 4 : comment <code>generate_sequences</code> étiquette (ou rejette) une fenêtre de 8 heures.');
  })();

  // Glissement de la fenêtre : code (pas de 1) contre texte de l'énoncé (pas de 8)
  const figStep = (() => {
    const cw = 18, x0 = 110, H = n => Array.from({ length: n }, (_, k) => `<rect x="${x0 + k * cw}" y="20" width="${cw - 2}" height="16" rx="2" class="bx"/>${T(x0 + k * cw + 8, 32, k + 1, 's mut')}`).join('');
    const win = (y, a, cls, t) => `<rect x="${x0 + a * cw - 1}" y="${y}" width="${8 * cw}" height="14" rx="3" class="${cls}" opacity=".8"/>${T(x0 + a * cw + 4 * cw, y + 11, t, 's')}`;
    return fig('0 0 470 150', `${T(x0 - 8, 32, 'heures', 's mut', 'end')}${H(18)}${T(x0 - 8, 58, 'code (pas 1)', 's', 'end')}${win(46, 0, 'b1', '1 → 8')}${win(62, 1, 'b1', '2 → 9')}${win(78, 2, 'b1', '3 → 10')}${T(x0 - 8, 118, 'texte (pas 8)', 's', 'end')}${win(106, 0, 'b2', '1 → 8')}${win(122, 8, 'b2', '9 → 16')}`, 'Le code fourni avance d’une heure (<code>window_step=1</code>, fenêtres qui se chevauchent) ; le texte de l’énoncé décrit des fenêtres sans chevauchement. C’est le code qui tourne.');
  })();

  // Format des tenseurs : séquences → format tsai
  const figFormat = (() => {
    const id = 'a2fmt';
    return fig('0 0 470 118', `${arrowDef(id)}${box(10, 30, 130, 56, 'bx')}${T(75, 52, 'X_train_seq', 's b')}${T(75, 70, '[N, 8, 18]', 's')}${arr(142, 58, 192, 58, id)}${T(167, 48, 'transpose', 's mut')}${T(167, 78, '(0, 2, 1)', 's mut')}${box(196, 30, 130, 56, 'b1')}${T(261, 52, 'lot du DataLoader', 's b')}${T(261, 70, '[128, 18, 8]', 's')}${arr(328, 58, 372, 58, id)}${box(376, 30, 86, 56, 'b2')}${T(419, 52, 'modèle', 's b')}${T(419, 70, '[128, 5]', 's')}${T(261, 104, 'N séquences × 8 heures × 18 variables → [lot, variables, temps] → 5 logits', 's mut')}`, '<code>TimeSeriesDataset</code> met les séquences au format de tsai : les variables en canaux, le temps en dernier (comme Conv1d).');
  })();

  // Architecture d'un transformer de classification (TransformerModel / TST)
  const figTransfo = (() => {
    const id = 'a2tr', st = [['entrée [lot, 18, 8]', 'bx'], ['Linear 18 → 32 (chaque heure)', 'b1'], ['+ encodage de position (TST, TSiT)', 'bx'], ['attention multi-têtes : 8 têtes de 4', 'b2'], ['Add & Norm', 'bx'], ['feed-forward 32 → 64 → 32', 'b1'], ['Add & Norm', 'bx'], ['pooling (ou aplatir 8 × 32)', 'bx'], ['Linear → 5 logits', 'b2']];
    return fig('0 0 470 330', `${arrowDef(id)}${st.map(([t, c], k) => `${box(120, 8 + k * 35, 230, 26, c, 6)}${T(235, 25 + k * 35, t, 's')}${k < st.length - 1 ? arr(235, 34 + k * 35, 235, 43 + k * 35, id) : ''}`).join('')}<path d="M352 ${8 + 3 * 35 + 13} h40 v${6 * 35 - 3 * 35 - 0} h-40" fill="none" class="ln" stroke-dasharray="3 3"/>${T(398, 8 + 3 * 35 + 70, '× n_layers', 's mut', 'start')}${T(398, 8 + 3 * 35 + 86, '(= 1)', 's mut', 'start')}`, 'Un transformer pour classer une séquence : chaque heure devient un vecteur de 32, l’attention mélange les 8 heures, puis une tête linéaire donne un score par classe.');
  })();

  // Boucle d'entraînement PyTorch de train_model
  const figLoop2 = (() => {
    const id = 'a2loop', st = ['optimizer.zero_grad()', 'outputs = model(batch_X)', 'loss = CrossEntropy(outputs, y)', 'loss.backward()', 'optimizer.step()'];
    return fig('0 0 470 200', `${arrowDef(id)}${st.map((t, k) => `${box(20 + (k % 5) * 0, 10 + k * 34, 210, 26, k === 3 ? 'b2' : 'bx', 6)}${T(125, 27 + k * 34, `<tspan font-family="monospace">${t}</tspan>`, 's')}${k < 4 ? arr(125, 36 + k * 34, 125, 44 + k * 34, id) : ''}`).join('')}<path d="M232 165 h20 v-155 h-20" fill="none" class="ln" marker-end="url(#${id})"/>${T(262, 90, 'pour chaque lot', 's mut', 'start')}${T(262, 106, 'de train_loader', 's mut', 'start')}${box(330, 60, 130, 70, 'b1', 8)}${T(395, 82, 'fin d’époque :', 's b')}${T(395, 98, 'val_loss, F1 macro', 's')}${T(395, 114, 'meilleure → .pth', 's')}`, '<code>train_model</code> : la boucle que Lightning faisait pour nous au TP 1, écrite à la main.');
  })();

  // ======================================================================
  // Fiche 1 : le problème et les 5 sources (partie 1)
  const S_DONNEES = {
    id: 'tp2-donnees', title: 'La maintenance prédictive et les 5 sources de données (partie 1)', slides: 'énoncé p. 1-2 · notebook 1.0-1.5',
    summary: '100 machines suivies heure par heure pendant toute l’année 2015 : 876 100 mesures de télémétrie (tension, rotation, pression, vibration), 3 919 erreurs, 3 286 remplacements de composants, 761 pannes et la fiche de chaque machine (modèle, âge). Le but : prédire quel composant (comp1 à comp4) va tomber en panne, ou « none ».',
    fiche: R`
${dl.why(R`<p>Une machine qui tombe en panne sans prévenir arrête la production ; remplacer ses pièces « au cas où » coûte cher. La <b>maintenance prédictive</b> cherche le juste milieu : surveiller les capteurs et l’historique de la machine pour <b>anticiper</b> la panne et intervenir juste avant. Le TP 1 prédisait un <b>nombre</b> (régression de la charge électrique) ; le TP 2 prédit une <b>classe</b> parmi cinq : <code>comp1</code>, <code>comp2</code>, <code>comp3</code>, <code>comp4</code> (le composant qui lâche) ou <code>none</code> (fonctionnement normal). C’est une <b>classification de séries temporelles multivariées</b>.</p>`)}
<h4>Le jeu de données : Microsoft Azure Predictive Maintenance (Kaggle)</h4>
${dl.table(['Fichier', 'Forme', 'Contenu', 'À retenir'], [
  [R`<code>PdM_telemetry.csv</code>`, '(876 100, 6)', R`<code>datetime</code>, <code>machineID</code>, <code>volt</code>, <code>rotate</code>, <code>pressure</code>, <code>vibration</code>`, R`une mesure <b>par heure</b> et par machine : $100\times8\,761$ heures, du 1er janvier 2015 6 h au 1er janvier 2016 6 h`],
  [R`<code>PdM_errors.csv</code>`, '(3 919, 3)', R`<code>datetime</code>, <code>machineID</code>, <code>errorID</code> (error1 à error5)`, 'des alertes qui n’arrêtent pas la machine'],
  [R`<code>PdM_maint.csv</code>`, '(3 286, 3)', R`<code>datetime</code>, <code>machineID</code>, <code>comp</code> (comp1 à comp4)`, R`remplacements de pièces, <b>dès juin 2014</b> (400 lignes en 2014)`],
  [R`<code>PdM_failures.csv</code>`, '(761, 3)', R`<code>datetime</code>, <code>machineID</code>, <code>failure</code> (comp1 à comp4)`, 'les pannes : ce qu’on veut prédire'],
  [R`<code>PdM_machines.csv</code>`, '(100, 3)', R`<code>machineID</code>, <code>model</code> (model1 à model4), <code>age</code> (années)`, 'une ligne par machine, pas de date'],
])}
<p>Aucune des cinq sources n’a de valeur manquante (<code>isna().sum()</code> donne 0 partout, instruction 1.4).</p>
<h4>Instruction 1.5 : ce que montrent les graphiques</h4>
${bars(HIST.vibration.c, { ymax: 210000, hi: [8], labels: [[0, '15'], [9, '~43'], [19, '77']], xname: 'vibration (20 classes)', yname: 'nombre d’heures', fmt: v => v ? nf(v / 1000) + ' k' : '0', cap: 'Exécution réelle (1.5.1) : la vibration a une distribution en cloche, moyenne 40,4, écart-type 5,4. Les trois autres mesures ont la même allure.' })}
${dl.table(['Mesure', 'Moyenne', 'Écart-type', 'Min', 'Max'], Object.entries(HIST).map(([k, h]) => [R`<code>${k}</code>`, h.mean + (h.unit ? ' ' + h.unit : ''), h.sd, h.lo, h.hi]))}
${bars(ERR, { ymax: 1200, top: true, labels: ERR.map((_, i) => [i, 'error' + (i + 1)]), xname: 'type d’erreur', cap: 'Exécution réelle (1.5.2) : 3 919 erreurs, de plus en plus rares de error1 (1 010) à error5 (356).' })}
${bars(FAIL, { ymax: 300, top: true, hi: [1], labels: FAIL.map((_, i) => [i, 'comp' + (i + 1)]), xname: 'composant en panne', cap: 'Exécution réelle (1.5.3) : 761 pannes ; comp2 la plus fréquente (259), comp3 la plus rare (131).' })}
${bars(MODELS, { ymax: 40, top: true, labels: MODELS.map((_, i) => [i, 'model' + (i + 1)]), xname: 'modèle de machine', cap: 'Exécution réelle (1.5.4) : 100 machines ; model3 (35) et model4 (32) dominent.' })}
${axes([['Histogramme (1.5.1)', 'Axe x : la valeur mesurée découpée en 50 classes dans le notebook ; axe y : le nombre d’heures dans chaque classe, toutes machines confondues.'], ['Barres (1.5.2 à 1.5.4)', 'Un comptage par catégorie : type d’erreur, composant en panne, modèle de machine.'], ['À voir', 'Des capteurs « normaux » en apparence et très peu de pannes : 761 événements pour 876 100 heures, soit moins d’une heure sur mille.']])}
<h4>Instruction 1.5.5 : la machine 1 sur l’année</h4>
<p>La machine 1 (model3, 18 ans) a 35 erreurs, 33 remplacements en 2015 et <b>7 pannes</b> : comp4 le 5 janvier, comp1 le 6 mars, comp2 le 20 avril, comp4 le 19 juin, le 2 septembre et le 16 décembre, comp2 le 17 octobre, toutes à 6 h. Les quatre courbes de télémétrie oscillent autour d’un niveau stable : une panne ne se voit pas « à l’œil » sur une année entière. On remarque surtout qu’<b>une panne coïncide toujours avec un remplacement du même composant, à la même heure</b> : on répare ce qui a cassé. Sur tout le jeu, 743 des 761 pannes ont leur maintenance à la même heure (les 18 autres sont datées de 3 h).</p>
${dl.table(['Chiffre', 'Valeur'], [['Pannes par machine (98 machines en ont)', 'de 2 à 19, médiane 7'], ['Machines sans aucune panne', '2'], ['Âge des machines', 'de 0 à 20 ans, moyenne 11,3'], ['Remplacements hors panne en 2015', '2 143 (maintenance planifiée)'], ['Heure des pannes', '743 à 6 h, 18 à 3 h']])}
${dl.slide(R`<p>Le PDF parle du notebook « Lab2_Predictive_Maintenance_2026_input_TSAI.ipynb », le fichier fourni s’appelle « Lab2_Time_Series_Classification_input_TSAI.ipynb ». Les propriétés du PDF gardent le titre « LAB N°01 ». Et le notebook installe <code>tsai</code> avec deux versions figées (<code>pyts==0.13.0</code>, <code>fastcore&lt;2.0</code>), alors que l’instruction 1.0 dit seulement <code>%pip install tsai</code>.</p>`)}
${dl.traps([R`Croire que la télémétrie a une ligne par panne : elle a une ligne par <b>heure</b> et par machine ; les pannes sont des événements rares à part.`, R`Oublier que <code>maint</code> commence en 2014 : ces lignes servent à calculer « depuis quand » un composant a été changé dès janvier 2015.`, R`Lire une distribution en cloche comme « les machines vont bien » : la dégradation d’une machine se voit dans le temps, pas sur l’histogramme global.`, R`Confondre erreur et panne : une erreur (error1-5) est une alerte, une panne (comp1-4) est l’arrêt d’un composant.`])}
${dl.recap([R`5 sources : telemetry (876 100 × 6), errors (3 919), maint (3 286), failures (761), machines (100) ; aucune valeur manquante.`, R`But : classer en 5 classes (comp1 à comp4, none) à partir de l’historique récent de la machine.`, R`Pannes rares (moins de 0,1 % des heures) et presque toujours suivies d’un remplacement à la même heure.`])}`,
  };

  // ======================================================================
  // Fiche 2 : feature engineering (partie 2)
  const S_FEATURES = {
    id: 'tp2-features', title: 'Fusionner les sources : compteurs d’erreurs, âge des composants, étiquettes (partie 2)', slides: 'énoncé p. 2 · notebook 2.1-2.7',
    summary: 'La télémétrie sert de squelette ; on y accroche 5 compteurs d’erreurs sur les 24 dernières heures, 4 durées depuis le dernier remplacement de chaque composant (en jours), le modèle et l’âge de la machine, puis l’étiquette failure (none si pas de panne). Résultat : 876 142 lignes × 18 colonnes, très déséquilibré (99,91 % de none).',
    fiche: R`
${dl.why(R`<p>Un modèle a besoin d’<b>un seul tableau</b> : une ligne par machine et par heure, toutes les informations utiles en colonnes. Les cinq sources n’ont ni le même rythme (mesures horaires contre événements datés) ni les mêmes clés (<code>machines</code> n’a pas de date). La partie 2 transforme chaque source en <b>variables</b> calculées heure par heure, puis les fusionne.</p>`)}
${figSources}
${walk({ id: 'tp2-fusion', title: 'Les cellules 2.1 à 2.6 complétées', steps: [
  ['Convertir les dates (2.1) et initialiser (2.2)', `telemetry['datetime'] = pd.to_datetime(telemetry['datetime'], format="%Y-%m-%d %H:%M:%S")
errors['datetime']    = pd.to_datetime(errors['datetime'],    format='%Y-%m-%d %H:%M:%S')
maint['datetime']     = pd.to_datetime(maint['datetime'],     format='%Y-%m-%d %H:%M:%S')
failures['datetime']  = pd.to_datetime(failures['datetime'],  format='%Y-%m-%d %H:%M:%S')
final_dataset = telemetry.copy()`, R`Lues par <code>read_csv</code>, les dates sont du <b>texte</b> : impossible de les comparer, de les soustraire ou de fusionner sur elles de façon fiable. Le <code>format</code> évite à pandas de deviner. <code>copy()</code> : on part d’une copie de la télémétrie pour ne pas la modifier.`, 'Initial dataset shape: (876100, 6)'],
  ['Compter les erreurs des 24 dernières heures (2.3, code fourni)', `error_count = pd.get_dummies(errors.set_index('datetime')).reset_index()
error_count.columns = ['datetime', 'machineID', 'error1', 'error2', 'error3', 'error4', 'error5']
error_count = error_count.groupby(['machineID', 'datetime']).sum().reset_index()
error_count = telemetry[['datetime', 'machineID']].merge(error_count, on=['machineID', 'datetime'], how='left').fillna(0.0)
for col in ['error1', 'error2', 'error3', 'error4', 'error5']:
    error_count[col + 'count'] = error_count.groupby('machineID')[col].transform(
        lambda x: x.rolling(window=24, min_periods=1).sum())`, R`<code>get_dummies</code> : une colonne 0/1 par type d’erreur. <code>groupby(...).sum()</code> : plusieurs erreurs à la même heure s’additionnent. Le <code>merge</code> sur la télémétrie ajoute toutes les heures sans erreur (NaN → 0). <code>rolling(24, min_periods=1).sum()</code>, <b>machine par machine</b> (<code>groupby</code> + <code>transform</code>), compte les erreurs des 24 lignes jusqu’à l’heure courante comprise ; <code>min_periods=1</code> évite 23 NaN au début de chaque machine.`, 'Error count features shape: (876100, 7)'],
  ['Fusionner les erreurs (2.3, à compléter)', `final_dataset = final_dataset.merge(error_count, on=['datetime', 'machineID'], how='left')`, R`La clé est le <b>couple</b> (heure, machine) : fusionner sur <code>datetime</code> seul mélangerait les machines. <code>how='left'</code> garde toutes les lignes de la télémétrie.`, '(876100, 11)'],
  ['Jours depuis le dernier remplacement (2.4, code fourni)', `for comp in components:
    comp_replacement.loc[comp_replacement[comp] < 1, comp] = None           # pas de remplacement : vide
    comp_replacement.loc[~comp_replacement[comp].isnull(), comp] = comp_replacement.loc[..., 'datetime']  # sinon : la date
    comp_replacement[comp] = comp_replacement.groupby('machineID')[comp].ffill()  # propager la dernière date
comp_replacement = comp_replacement.loc[comp_replacement['datetime'] > pd.to_datetime('2015-01-01')]
for comp in components:
    comp_replacement[comp] = (comp_replacement['datetime'] - comp_replacement[comp]) / np.timedelta64(1, 'D')`, R`Chaque colonne <code>comp1</code> à <code>comp4</code> devient « <b>nombre de jours</b> depuis le dernier remplacement de ce composant ». <code>ffill</code> (forward fill) recopie vers le bas la dernière date connue, par machine. Diviser une durée par <code>np.timedelta64(1, 'D')</code> la convertit en jours décimaux (1 heure = 0,0417 jour). Un composant jamais remplacé reçoit le nombre de jours depuis le 1er janvier 2015 (d’où 0,25 à 6 h le 1er janvier).`, 'Maintenance features shape: (876100, 6)'],
  ['Fusionner composants et machines (2.4-2.5, à compléter)', `final_dataset = final_dataset.merge(comp_replacement, on=['datetime', 'machineID'], how='left')
final_dataset = final_dataset.merge(machines, on=['machineID'], how='left')`, R`<code>machines</code> n’a pas de date : la clé est <code>machineID</code> seule, et chaque machine recopie son modèle et son âge sur ses 8 761 heures.`, '(876100, 15)\n(876100, 17)'],
  ['Construire l’étiquette (2.6, à compléter)', `failures['datetime'] = failures['datetime'].dt.round('h')
final_dataset = final_dataset.merge(failures, on=['datetime', 'machineID'], how='left')
final_dataset.head()                       # failure vaut NaN : aucune panne à ces heures
final_dataset['failure'] = final_dataset['failure'].fillna('none')`, R`Après le merge, la colonne <code>failure</code> vaut <b>NaN</b> partout où il n’y a pas eu de panne (la réponse à « What do you observe? ») : 875 381 lignes sur 876 142. <code>fillna('none')</code> en fait la classe « fonctionnement normal ». Les dates de panne sont déjà à l’heure pile : l’arrondi demandé ne change rien ici.`, 'Final labeled dataset shape: (876142, 18)'],
] })}
<h4>Pourquoi 876 142 lignes et pas 876 100 ?</h4>
${sol(R`<p>Sur 42 couples (heure, machine), <b>deux composants</b> tombent en panne en même temps : <code>failures</code> a alors deux lignes pour la même clé. Un <code>merge</code> associe chaque ligne de gauche à <b>toutes</b> les lignes de droite qui ont la même clé : la ligne de télémétrie est <b>dupliquée</b>, une fois avec chaque composant. $876\,100+42=876\,142$. Ces lignes en double ont la même heure et les mêmes mesures, seule l’étiquette change.</p>`, 'Voir l’explication')}
<h4>Les 18 colonnes du tableau final (2.7)</h4>
${dl.table(['Groupe', 'Colonnes', 'Nombre'], [['Identifiants', R`<code>datetime</code>, <code>machineID</code>`, '2'], ['Télémétrie', 'volt, rotate, pressure, vibration', '4'], ['Erreurs des 24 dernières heures', 'error1count … error5count', '5'], ['Jours depuis le remplacement', 'comp1 … comp4', '4'], ['Machine', R`<code>model</code> (texte), <code>age</code>`, '2'], ['Étiquette', R`<code>failure</code>`, '1']])}
${dl.table(['Classe', 'Lignes', 'Part'], [['none', '875 381', '99,913 %'], ['comp2', '259', '0,030 %'], ['comp1', '192', '0,022 %'], ['comp4', '179', '0,020 %'], ['comp3', '131', '0,015 %']])}
<p>Aucune valeur manquante après le <code>fillna</code>. Le tableau est sauvegardé en CSV puis relu en partie 3.</p>
${dl.plus(R`<p><b>Un indice très fort, et un peu suspect.</b> Comme une panne est suivie d’un remplacement <b>à la même heure</b>, la colonne du composant en panne vaut <b>0 jour</b> exactement à l’heure de la panne : <code>comp2 = 0</code> à la ligne étiquetée <code>comp2</code>. Le modèle peut donc « voir la réparation » au lieu d’anticiper la panne. Ce n’est pas une prédiction à l’avance au sens strict : c’est une forme de <b>fuite d’information</b>. Les remplacements planifiés (2 143 en 2015) donnent aussi des 0 sans panne : source possible de fausses alarmes. À garder en tête pour la partie 8.</p>`)}
${dl.slide(R`<p>La cellule 2.7 sauvegarde dans <code>'PdM_final_labeled_dataset.csv'</code> (dossier courant) mais affiche « saved to 'data/PdM_final_labeled_dataset.csv' » : relire le même chemin que celui de la sauvegarde en 3.1. Le notebook PyCaret, lui, sauvegarde bien dans <code>data/</code>.</p>`)}
${dl.traps([R`Fusionner sur <code>datetime</code> seul : chaque heure serait associée aux erreurs de <b>toutes</b> les machines.`, R`Oublier <code>how='left'</code> : un <code>merge</code> par défaut (inner) ne garde que les heures présentes dans les deux tables, il supprimerait toutes les heures sans panne.`, R`S’étonner de 876 142 lignes : les 42 pannes doubles dupliquent des heures.`, R`<code>rolling</code> sans <code>groupby('machineID')</code> : la fenêtre déborderait d’une machine sur la suivante.`, R`Remplir <code>failure</code> par 0 au lieu de <code>'none'</code> : la colonne mélangerait nombres et textes.`])}
${dl.recap([R`Squelette = télémétrie ; merge à gauche sur (datetime, machineID), machines sur machineID.`, R`Variables créées : 5 compteurs d’erreurs sur 24 h (rolling), 4 durées en jours depuis le remplacement (ffill), model, age.`, R`876 142 × 18 ; failure = NaN → 'none' ; 99,91 % de none ; comp = 0 à l’heure d’une panne.`])}`,
  };

  // ======================================================================
  // Fiche 3 : découpe et normalisation (partie 3)
  const S_SPLIT = {
    id: 'tp2-split', title: 'Découpe temporelle, MinMax et one-hot (partie 3)', slides: 'énoncé p. 3 · notebook 3.1-3.3',
    summary: 'Train de janvier à fin mars (213 211 lignes), validation d’avril à fin juin (216 110), test en novembre-décembre (147 007) ; juillet à octobre ne servent pas. scale_encode_dataframe met 14 variables entre 0 et 1 et encode model en 4 colonnes one-hot, avec un scaler et un encodeur ajustés sur le train seulement : 18 variables par heure.',
    fiche: R`
${dl.why(R`<p>Comme au TP 1, on veut savoir si le modèle prédit <b>le futur</b> : il apprend sur le début de l’année et il est jugé sur la fin. Et comme les variables n’ont pas les mêmes ordres de grandeur (rotation vers 450, compteurs d’erreurs entre 0 et 3, jours depuis un remplacement jusqu’à plusieurs centaines), on les ramène toutes entre 0 et 1.</p>`)}
${figSplit2}
${walk({ id: 'tp2-decoupe', title: 'Instructions 3.1 et 3.2 complétées', steps: [
  ['Relire le tableau final', `pdm_data = pd.read_csv('data/PdM_final_labeled_dataset.csv')
pdm_data['datetime'] = pd.to_datetime(pdm_data['datetime'], format="%Y-%m-%d %H:%M:%S")`, R`Un CSV ne garde pas les types : <code>datetime</code> redevient du texte et doit être reconverti.`, 'Dataset shape: (876142, 18)\nDate range: 2015-01-01 06:00:00 to 2016-01-01 06:00:00'],
  ['Les bornes (3.1)', `first_train_date = pd.to_datetime(pdm_data['datetime'].min())   # 2015-01-01 06:00
last_train_date  = pd.to_datetime('2015-03-31 01:00:00')
first_val_date   = pd.to_datetime('2015-04-01 01:00:00')
last_val_date    = pd.to_datetime('2015-06-30 01:00:00')
first_test_date  = pd.to_datetime('2015-11-01 01:00:00')
last_test_date   = pd.to_datetime(pdm_data['datetime'].max())   # 2016-01-01 06:00`, R`Les dates viennent de l’énoncé. Ce sont des <code>Timestamp</code> : on peut les comparer à la colonne <code>datetime</code>.`],
  ['Sélectionner chaque bloc', `train_df = pdm_data.loc[(pdm_data['datetime'] >= first_train_date) &
                        (pdm_data['datetime'] <= last_train_date)].copy()
val_df   = pdm_data.loc[(pdm_data['datetime'] >= first_val_date) &
                        (pdm_data['datetime'] <= last_val_date)].copy()
test_df  = pdm_data.loc[(pdm_data['datetime'] >= first_test_date) &
                        (pdm_data['datetime'] <= last_test_date)].copy()`, R`Un masque booléen par condition, combinés avec <code>&amp;</code> (et chaque condition <b>entre parenthèses</b> : <code>&amp;</code> est prioritaire sur <code>&gt;=</code>). Les bornes sont incluses (<code>&gt;=</code>, <code>&lt;=</code>). <code>.copy()</code> évite l’avertissement SettingWithCopy quand on modifiera le bloc.`, 'TRAIN : 2015-01-01 06:00:00 → 2015-03-31 01:00:00 | Samples: 213211\nVAL   : 2015-04-01 01:00:00 → 2015-06-30 01:00:00 | Samples: 216110\nTEST  : 2015-11-01 01:00:00 → 2016-01-01 06:00:00 | Samples: 147007'],
  ['Normaliser et encoder (3.2)', `train_df_processed, scaler, encoder = scale_encode_dataframe(
    train_df, columns_to_encode=['model'], target_col='failure')
val_df_processed, _, _ = scale_encode_dataframe(
    val_df, columns_to_encode=['model'], target_col='failure', scaler=scaler, encoder=encoder)
test_df_processed, _, _ = scale_encode_dataframe(
    test_df, columns_to_encode=['model'], target_col='failure', scaler=scaler, encoder=encoder)`, R`Premier appel sans <code>scaler</code> ni <code>encoder</code> : la fonction les <b>ajuste</b> sur le train (<code>fit_transform</code>). Les deux appels suivants <b>réutilisent</b> ceux du train (<code>transform</code>) : la validation et le test sont mis à l’échelle avec le min et le max du train, sans fuite d’information.`, '(213211, 21) (216110, 21) (147007, 21)'],
] })}
${dl.table(['Bloc', 'Période', 'Lignes', 'comp1', 'comp2', 'comp3', 'comp4', 'none'], Object.entries(SPLIT).map(([k, s]) => [k, { train: 'janvier → 31 mars 1 h', val: '1er avril 1 h → 30 juin 1 h', test: '1er novembre 1 h → 1er janvier 2016 6 h' }[k], nf(s.rows), ...s.cls.map(nf)]))}
<h4>Ce que fait scale_encode_dataframe</h4>
${dl.ul([R`<b>Variables numériques</b> : toutes les colonnes sauf <code>datetime</code>, <code>machineID</code>, la cible et les catégorielles, soit 14 (4 mesures, 5 compteurs, 4 composants, <code>age</code>). <code>MinMaxScaler</code> : $x'=\frac{x-\min}{\max-\min}$ avec le min et le max <b>du train</b>.`, R`<b>Variable catégorielle</b> <code>model</code> : <code>OneHotEncoder(sparse_output=False, handle_unknown='ignore')</code> crée 4 colonnes 0/1, <code>model_model1</code> à <code>model_model4</code>. <code>handle_unknown='ignore'</code> : une catégorie inconnue donnerait quatre zéros au lieu d’une erreur.`, R`<b>Ordre des colonnes</b> : <code>datetime</code>, <code>machineID</code>, les 14 normalisées, les 4 one-hot, puis <code>failure</code> en <b>dernier</b>. 21 colonnes, dont 18 variables. <code>generate_sequences</code> dépend de cet ordre.`])}
${dl.def(R`Pourquoi one-hot et pas 1, 2, 3, 4 ? Coder <code>model</code> en entier ferait croire au réseau que model4 est « deux fois » model2 et que model2 est « entre » model1 et model3. Le one-hot donne une colonne indépendante à chaque modèle.`)}
${dl.slide(R`<p>Juillet à octobre (4 mois) ne sont utilisés nulle part, et les bornes à 1 h laissent de côté une vingtaine d’heures entre deux blocs (31 mars 2 h → 1er avril 0 h). Le notebook annonce « Load the final labeled dataset » alors que la cellule de sauvegarde écrit dans le dossier courant (voir la fiche précédente).</p>`)}
${dl.traps([R`Ajuster le scaler sur tout le dataset : la validation et le test influenceraient la mise à l’échelle (fuite).`, R`Appeler <code>scale_encode_dataframe(val_df, …)</code> sans <code>scaler=scaler</code> : un nouveau scaler serait ajusté sur la validation, avec un autre min et max que le train.`, R`Écrire <code>a &gt;= x &amp; a &lt;= y</code> sans parenthèses : erreur ou masque faux à cause de la priorité de <code>&amp;</code>.`, R`Encoder <code>model</code> comme un entier ordinal : ordre artificiel entre les modèles.`, R`Valeurs de validation ou de test un peu hors de [0 ; 1] : normal, le min et le max viennent du train.`])}
${dl.recap([R`Train janvier-mars (213 211), validation avril-juin (216 110), test novembre-décembre (147 007) ; juillet-octobre inutilisés.`, R`14 variables MinMax + 4 colonnes one-hot de model = 18 variables ; failure en dernière colonne.`, R`fit sur le train, transform sur validation et test (scaler et encoder réutilisés).`])}`,
  };

  // ======================================================================
  // Fiche 4 : séquences, étiquettes, LabelEncoder (partie 4.1-4.3)
  const S_SEQ = {
    id: 'tp2-sequences', title: 'Fenêtres de 8 heures et étiquette de la dernière heure (partie 4)', slides: 'énoncé p. 3-4 · notebook 4.1-4.3',
    summary: 'generate_sequences fait glisser, machine par machine, une fenêtre de 8 heures d’un pas d’une heure ; l’étiquette est celle de la dernière heure, et une fenêtre qui contient une panne ailleurs qu’à la fin est écartée. Formes : (211 086, 8, 18) en train, (214 068, 8, 18) en validation, (145 411, 8, 18) en test ; 201 séquences de panne seulement dans le train. LabelEncoder : comp1 → 0 … none → 4.',
    fiche: R`
${dl.why(R`<p>Un réseau récurrent ou un transformer lit une <b>séquence</b>. Pour savoir si un composant va lâcher, on lui montre l’<b>évolution récente</b> de la machine (8 heures de mesures, d’erreurs, d’usure) et on lui demande l’état à la fin de la fenêtre. La règle d’étiquetage évite qu’une fenêtre « normale » contienne en réalité une panne.</p>`)}
${figSeq}
${walk({ id: 'tp2-generate', title: 'La fonction generate_sequences (4.1, fournie), ligne par ligne', steps: [
  ['Parcourir les machines', `def generate_sequences(data, sequence_length=8, window_step=1):
    grouped_data = data.groupby('machineID')
    X, y = [], []
    for machine_id, group in tqdm(list(grouped_data), desc="Generating sequences", unit="machine"):
        n_rows = group.shape[0]`, R`On découpe <b>machine par machine</b> : une fenêtre ne doit jamais mélanger deux machines. <code>tqdm</code> affiche une barre de progression (100 machines).`],
  ['Faire glisser la fenêtre', `        for idx in range(0, n_rows - sequence_length, window_step):
            window = group.iloc[idx:idx + sequence_length]`, R`<code>iloc[idx:idx+8]</code> : 8 lignes consécutives. Avec <code>window_step=1</code>, la fenêtre avance d’<b>une heure</b> : 1-8, 2-9, 3-10… (fenêtres qui se chevauchent). Détail : <code>range(0, n_rows - 8)</code> s’arrête une fenêtre trop tôt, la dernière fenêtre possible de chaque machine n’est pas créée.`],
  ['Panne à la dernière heure', `            if window.iloc[-1, -1] != 'none':
                X.append(window.iloc[:, 2:-1])
                y.append(window.iloc[-1, -1])`, R`<code>iloc[-1, -1]</code> : dernière ligne, dernière colonne, donc l’étiquette de la dernière heure. Si c’est une panne, la fenêtre est gardée avec cette étiquette. <code>iloc[:, 2:-1]</code> : toutes les lignes, colonnes 2 à l’avant-dernière (on retire <code>datetime</code>, <code>machineID</code> et <code>failure</code>) : 18 variables.`],
  ['Sinon : tout normal ou rejet', `            else:
                if Counter(list(window.iloc[:, -1]))['none'] < sequence_length:
                    continue                      # une panne au milieu : on jette
                else:
                    X.append(window.iloc[:, 2:-1])
                    y.append(window.iloc[-1, -1])   # 'none'
    return np.array(X).astype(float), y`, R`<code>Counter</code> compte les étiquettes des 8 heures. Moins de 8 <code>none</code> alors que la dernière est <code>none</code> : il y a une panne plus tôt dans la fenêtre, on <b>saute</b> la fenêtre (<code>continue</code>). <code>np.array(X)</code> empile les fenêtres en un tableau (N, 8, 18).`],
  ['Appliquer aux trois blocs (4.2, à compléter)', `sequence_length = 8
n_features = train_df_processed.shape[1] - 3     # 21 colonnes - datetime, machineID, failure = 18
X_train_seq, y_train = generate_sequences(train_df_processed, sequence_length=sequence_length)
X_val_seq, y_val     = generate_sequences(val_df_processed, sequence_length=sequence_length)
X_test_seq, y_test   = generate_sequences(test_df_processed, sequence_length=sequence_length)`, R`Chaque bloc est découpé <b>séparément</b> : une fenêtre ne peut pas commencer dans le train et finir dans la validation.`, '(211086, 8, 18) (214068, 8, 18) (145411, 8, 18)'],
  ['Encoder les étiquettes (4.3, fourni)', `label_encoder = LabelEncoder()
y_train_encoded = label_encoder.fit_transform(y_train)
y_val_encoded   = label_encoder.transform(y_val)
y_test_encoded  = label_encoder.transform(y_test)
class_names = label_encoder.classes_`, R`Les classes sont triées par <b>ordre alphabétique</b> : comp1 → 0, comp2 → 1, comp3 → 2, comp4 → 3, none → 4. <code>fit</code> sur le train seulement ; le test doit contenir les mêmes classes (sinon <code>transform</code> lève une erreur).`, "Classes: ['comp1' 'comp2' 'comp3' 'comp4' 'none']\nMapping: {0: 'comp1', 1: 'comp2', 2: 'comp3', 3: 'comp4', 4: 'none'}"],
] })}
${figStep}
${dl.table(['Bloc', 'Lignes', 'Séquences', 'comp1', 'comp2', 'comp3', 'comp4', 'none', 'Rejetées'], Object.entries(SPLIT).map(([k, s]) => [k, nf(s.rows), '<b>' + nf(sum(s.seq)) + '</b>', ...s.seq.map(nf), nf(s.rej)]))}
${sol(R`<p>Par machine, le train a 2 132 ou 2 133 lignes, donc $2\,132-8=2\,124$ fenêtres possibles avec le <code>range</code> du code (100 machines : environ 212 450). On en retire les <b>fenêtres rejetées</b> : chaque panne au milieu d’une fenêtre en élimine jusqu’à 7 (les fenêtres qui la contiennent sans finir dessus). 1 325 rejets dans le train : $212\,411-1\,325=211\,086$.</p><p>Les séquences de panne sont presque aussi nombreuses que les lignes de panne : une par panne, sauf quand la panne tombe dans les 8 premières heures d’un bloc (pas de fenêtre complète avant elle). Validation : 66 lignes comp2 mais 62 séquences.</p>`, 'Comment retrouver 211 086 ?')}
<p><b>Le déséquilibre</b> : dans le train, 201 séquences de panne pour 210 885 normales (0,095 %). Une prédiction « toujours none » aurait une accuracy de 99,9 % : il faudra juger par classe.</p>
${dl.slide(R`<p>Le texte de l’énoncé dit : « the first sequence contains records from hour 1 to hour 8, the <b>second sequence from hour 9 to hour 16</b> » (fenêtres sans chevauchement). Le code fourni utilise <code>window_step=1</code> : la deuxième séquence va de 2 à 9. Avec un pas de 8, il y aurait 8 fois moins de séquences et la plupart des pannes ne tomberaient pas sur la dernière heure d’une fenêtre. Le commentaire « If 'none' is dominant in the entire window » est aussi trompeur : la condition exige que les 8 heures soient <code>none</code>.</p>`)}
${dl.traps([R`Croire que l’étiquette est la classe majoritaire de la fenêtre : c’est celle de la <b>dernière</b> heure.`, R`Penser que les fenêtres ne se chevauchent pas (texte de l’énoncé) : le code avance d’une heure.`, R`Mélanger l’ordre des colonnes avant <code>generate_sequences</code> : <code>iloc[:, 2:-1]</code> et <code>iloc[:, -1]</code> supposent datetime, machineID en tête et failure en dernier.`, R`<code>LabelEncoder</code> ne met pas <code>none</code> en 0 : ordre alphabétique, none = 4.`, R`Une fenêtre avec une panne au milieu n’est pas étiquetée « panne » : elle est supprimée.`])}
${dl.recap([R`Fenêtre de 8 heures, pas de 1, par machine ; étiquette = dernière heure ; panne au milieu → rejet.`, R`Formes (N, 8, 18) : 211 086 / 214 068 / 145 411 séquences ; 201 pannes dans le train.`, R`LabelEncoder alphabétique : comp1 0, comp2 1, comp3 2, comp4 3, none 4.`])}`,
  };

  // ======================================================================
  // Fiche 5 : PyTorch sans Lightning (4.4-4.8)
  const S_TORCH = {
    id: 'tp2-pytorch', title: 'Entraîner en PyTorch pur : Dataset, DataLoader, train_model (partie 4)', slides: 'énoncé p. 4 · notebook 4.4-4.8',
    summary: 'Au TP 2, plus de Lightning : train_model écrit la boucle à la main (zero_grad, prédiction, CrossEntropyLoss, backward, step, puis validation sans gradient), suit la perte et le F1 macro, et garde l’époque de plus petite perte de validation. TimeSeriesDataset transpose les séquences au format de tsai [lot, 18 variables, 8 heures]. 8 époques, lots de 128.',
    fiche: R`
${dl.why(R`<p>PyTorch Lightning (TP 1) cachait la boucle d’entraînement. Ici, on la voit en entier : c’est ce qu’on écrit dans la plupart des projets PyTorch, et c’est ce que l’examen peut demander de lire ou de compléter. Les modèles viennent de <b>tsai</b>, une bibliothèque de modèles pour séries temporelles construite sur PyTorch (et fastai) : ce sont des <code>nn.Module</code> ordinaires.</p>`)}
${figLoop2}
${walk({ id: 'tp2-boucle', title: 'train_model (4.4, fournie), l’essentiel', steps: [
  ['Perte et optimiseur', `def train_model(model, train_loader, val_loader, num_epochs=50, lr=0.0005,
                model_name='model', save_best=True, use_wandb=False):
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=lr)`, R`<code>CrossEntropyLoss</code> = softmax + log-vraisemblance négative : elle prend les <b>logits</b> bruts (5 nombres par exemple) et l’indice de la vraie classe (0 à 4). Attention aux valeurs par défaut (50 époques, lr 0,0005) : il faut passer <code>num_epochs=n_epoch</code> et le <code>lr</code> de l’énoncé.`],
  ['Une époque d’entraînement', `    for epoch in range(num_epochs):
        model.train()
        for batch_X, batch_y in train_loader:
            batch_X, batch_y = batch_X.to(device), batch_y.to(device)
            optimizer.zero_grad()
            outputs = model(batch_X)              # (128, 5) logits
            loss = criterion(outputs, batch_y)
            loss.backward()
            optimizer.step()
            train_predictions.extend(outputs.argmax(1).cpu().numpy())`, R`<code>model.train()</code> active le dropout et la mise à jour des statistiques de BatchNorm. <code>zero_grad</code> remet les gradients à zéro (sinon ils s’additionnent d’un lot à l’autre), <code>backward</code> les calcule, <code>step</code> met à jour les poids. <code>argmax(1)</code> : la classe prédite est celle du plus grand logit.`],
  ['Validation', `        model.eval()
        with torch.no_grad():
            for batch_X, batch_y in val_loader:
                outputs = model(batch_X.to(device))
                val_loss += criterion(outputs, batch_y.to(device)).item()
        val_f1 = f1_score(val_labels, val_predictions, average='macro')`, R`<code>model.eval()</code> coupe le dropout et fige BatchNorm ; <code>torch.no_grad()</code> ne construit pas le graphe de calcul (plus rapide, moins de mémoire). Le F1 est <b>macro</b> : la moyenne des F1 des 5 classes, chacune pèse autant, donc les pannes comptent autant que <code>none</code>.`],
  ['Garder la meilleure époque', `        if save_best and val_loss < best_val_loss:
            best_val_loss = val_loss
            best_model_state = model.state_dict().copy()
            torch.save(best_model_state, model_path)        # '<nom>.pth'
    if save_best and best_model_state is not None:
        model.load_state_dict(torch.load(model_path))`, R`Le critère est la <b>perte de validation</b> (pas le F1). <code>state_dict().copy()</code> est une copie <b>superficielle</b> : le dictionnaire pointe vers les mêmes tenseurs, que l’optimiseur continue de modifier. Ça marche quand même parce que <code>torch.save</code> écrit tout de suite sur le disque, et c’est le fichier qu’on recharge à la fin.`],
  ['Prédire (predict_model, fournie)', `def predict_model(model, test_loader):
    model.eval()
    with torch.no_grad():
        for batch_X, batch_y in test_loader:
            outputs = model(batch_X.to(device))
            _, predicted = torch.max(outputs.data, 1)
    return np.array(all_true_labels), np.array(all_predictions)`, R`<code>torch.max(…, 1)</code> renvoie (valeurs, indices) : on garde les indices, comme <code>argmax</code>. La fonction renvoie <b>(vrai, prédit)</b>, dans cet ordre.`],
] })}
${walk({ id: 'tp2-loaders', title: 'Instructions 4.5 à 4.8 complétées', steps: [
  ['Dimensions et réglages (4.5-4.6)', `from tsai.all import RNN, LSTM, GRU, TransformerModel, TST, TSTPlus, TSiT
n_vars = X_train_seq.shape[2]      # 18
seq_len = X_train_seq.shape[1]     # 8
n_classes = len(class_names)       # 5
n_epoch = 8
batch_size = 128`, R`Tous les modèles de tsai prennent <code>c_in</code> (variables) et <code>c_out</code> (classes) ; les transformers prennent aussi <code>seq_len</code>.`, '  n_vars (features): 18\n  seq_len: 8\n  n_classes: 5'],
  ['Le Dataset (4.7, fourni)', `class TimeSeriesDataset(Dataset):
    def __init__(self, X, y):
        X_array = np.array(X) if not isinstance(X, np.ndarray) else X
        if len(X_array.shape) == 3:
            X_array = X_array.transpose(0, 2, 1)   # [N, 8, 18] -> [N, 18, 8]
        self.X = torch.FloatTensor(X_array)
        self.y = torch.LongTensor(y)
    def __len__(self):
        return len(self.X)
    def __getitem__(self, idx):
        return self.X[idx], self.y[idx]`, R`tsai suit la convention de <code>Conv1d</code> : <b>[lot, canaux, temps]</b>, les variables sont des canaux. <code>FloatTensor</code> pour les entrées (le type des poids), <code>LongTensor</code> pour les étiquettes : <code>CrossEntropyLoss</code> veut des indices entiers, pas des flottants ni du one-hot.`],
  ['Les DataLoaders (4.8, à compléter)', `train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True)
val_loader   = DataLoader(val_dataset,   batch_size=batch_size, shuffle=False)
test_loader  = DataLoader(test_dataset,  batch_size=batch_size, shuffle=False)`, R`Train <b>mélangé</b> : chaque séquence porte ses 8 heures, l’ordre entre séquences n’a pas d’importance, et mélanger évite des lots faits d’heures presque identiques d’une même machine. Validation et test dans l’ordre. $\lceil211\,086/128\rceil=1\,650$ lots par époque.`, '1650 1673 1137\ntorch.Size([128, 18, 8]) torch.Size([128]) torch.float32 torch.int64'],
] })}
${figFormat}
${dl.table(['', 'TP 1 (Lightning)', 'TP 2 (PyTorch pur)'], [
  ['Boucle', R`<code>Trainer.fit</code>`, R`<code>train_model</code>, écrite à la main`],
  ['Tâche, perte', 'régression, MSELoss', 'classification à 5 classes, CrossEntropyLoss'],
  ['Sortie du modèle', '1 valeur', '5 logits (pas de softmax dans le modèle)'],
  ['Choix de la meilleure époque', R`<code>ModelCheckpoint(monitor="val_loss")</code>`, R`<code>if val_loss &lt; best_val_loss</code> → <code>torch.save</code>`],
  ['Format d’entrée', '[lot, 24 heures, 57 variables]', '[lot, 18 variables, 8 heures]'],
  ['Lots', '32', '128'],
])}
<p>Les deux fonctions de tracé : <code>plot_learning_curve</code> (perte et F1 macro, train en noir, validation en gris, par époque) et <code>plot_confusion_matrix</code> (heatmap seaborn, lignes = vraies classes, colonnes = prédites).</p>
${dl.traps([R`Appeler <code>train_model</code> sans <code>num_epochs</code> ni <code>lr</code> : 50 époques à 0,0005 par défaut.`, R`Ajouter un softmax à la sortie du modèle avant <code>CrossEntropyLoss</code> : elle applique déjà log-softmax, on l’appliquerait deux fois.`, R`Étiquettes en <code>FloatTensor</code> : <code>CrossEntropyLoss</code> attend des <code>int64</code> (ou des probabilités de même forme que la sortie).`, R`Oublier <code>model.eval()</code> en prédiction : le dropout reste actif et les prédictions deviennent aléatoires.`, R`Oublier <code>zero_grad()</code> : les gradients s’accumulent d’un lot à l’autre.`, R`Passer [N, 8, 18] à un modèle tsai : il lirait 8 variables sur 18 pas de temps.`])}
${dl.recap([R`Boucle : zero_grad → model(x) → CrossEntropyLoss → backward → step ; validation en eval + no_grad.`, R`Meilleure époque = plus petite val_loss, sauvée dans &lt;nom&gt;.pth puis rechargée.`, R`Entrée tsai [lot, 18, 8] ; étiquettes LongTensor ; 8 époques, lots de 128, train mélangé.`])}`,
  };

  // ======================================================================
  // Fiche 6 : les quatre transformers (partie 5)
  const PARAMS_TR = [['TransformerModel', 9381], ['TST', 10565], ['TSTPlus', 10694], ['TSiT', 9766]];
  const S_TRANSFO = {
    id: 'tp2-transformers', title: 'Quatre transformers de tsai : TransformerModel, TST, TSTPlus, TSiT (partie 5)', slides: 'énoncé p. 4 · notebook 5.1-5.4',
    summary: 'Même configuration pour les quatre : d_model 32, 1 couche d’encodeur, 8 têtes d’attention (de dimension 4), feed-forward de 64, dropout 0,1 ; lr 0,003 ou 0,004. Ils diffèrent par l’encodage de position (absent dans TransformerModel), la normalisation (LayerNorm ou BatchNorm) et la tête (max sur le temps, aplatissement 8 × 32, ou pooling moyen + max). Environ 10 000 paramètres chacun.',
    fiche: R`
${dl.why(R`<p>Le chapitre 2 a présenté le Transformer pour le texte : chaque mot devient un vecteur, l’<b>attention</b> laisse chaque mot regarder tous les autres. Une série temporelle se traite de la même façon : chaque <b>heure</b> devient un « jeton », et l’attention laisse chaque heure regarder les 7 autres. Contrairement à un RNN, tout est calculé en parallèle, et une heure lointaine est aussi accessible qu’une heure voisine.</p>`)}
${figTransfo}
<h4>Les réglages de l’énoncé et leurs noms dans tsai</h4>
${dl.table(['Énoncé', 'TransformerModel', 'TST et TSTPlus', 'TSiT'], [
  ['variables, classes', R`<code>c_in=18, c_out=5</code>`, R`<code>c_in, c_out, seq_len=8</code>`, R`<code>c_in, c_out, seq_len=8</code>`],
  ['embedding dimension 32', R`<code>d_model=32</code>`, R`<code>d_model=32</code>`, R`<code>d_model=32</code>`],
  ['1 encoder layer', R`<code>n_layers=1</code>`, R`<code>n_layers=1</code>`, R`<code>depth=1</code>`],
  ['8 attention heads', R`<code>n_head=8</code>`, R`<code>n_heads=8</code>`, R`<code>n_heads=8</code>`],
  ['feed-forward 64', R`<code>d_ffn=64</code>`, R`<code>d_ff=64</code>`, R`<code>mlp_ratio=2</code> ($2\times32$)`],
  ['dropout 0,1', R`<code>dropout=0.1</code>`, R`<code>dropout=0.1</code>`, R`<code>dropout=0.1</code>`],
  ['learning rate', '0,003', 'TST 0,004 ; TSTPlus 0,003', '0,004'],
])}
${walk({ id: 'tp2-transfo', title: 'Définir et entraîner (5.1, à compléter ; 5.2 à 5.4 sur le même modèle)', steps: [
  ['TransformerModel (5.1)', `transformer_base = TransformerModel(c_in=n_vars, c_out=n_classes, d_model=32,
                                   n_head=8, d_ffn=64, dropout=0.1, n_layers=1)
model_transformer = transformer_base.to(device)
history_transformer = train_model(model=model_transformer, train_loader=train_loader,
                                  val_loader=val_loader, num_epochs=n_epoch, lr=0.003,
                                  model_name='TransformerModel_tsai', save_best=True, use_wandb=False)`, R`<code>.to(device)</code> envoie les poids sur le GPU s’il y en a un. Le modèle est entraîné 8 époques ; la meilleure (val_loss) est rechargée depuis <code>TransformerModel_tsai.pth</code>.`, '  Parameters: 9,381'],
  ['Évaluer (5.1, à compléter)', `plot_learning_curve(history_transformer, model_name='TransformerModel_tsai')
y_true_transformer, y_pred_transformer = predict_model(model_transformer, test_loader)
print(classification_report(y_true_transformer, y_pred_transformer, target_names=class_names, digits=4))
plot_confusion_matrix(y_true_transformer, y_pred_transformer, class_names, model_name='TransformerModel')`, R`<code>target_names=class_names</code> remplace 0…4 par comp1…none dans le rapport. <code>digits=4</code> : assez de décimales pour voir les petites différences.`],
  ['TST (5.2)', `tst_base = TST(c_in=n_vars, c_out=n_classes, seq_len=seq_len,
               n_layers=1, d_model=32, n_heads=8, d_ff=64, dropout=0.1)
# puis train_model(..., lr=0.004, model_name='TST_tsai')`, R`Attention aux noms : <code>n_heads</code> et <code>d_ff</code> (avec un s et sans n). <code>seq_len</code> est obligatoire : TST apprend un encodage de position de taille (8, 32) et aplatit la sortie.`, '  Parameters: 10,565'],
  ['TSTPlus (5.3) et TSiT (5.4)', `tstplus_base = TSTPlus(c_in=n_vars, c_out=n_classes, seq_len=seq_len,
                       n_layers=1, d_model=32, n_heads=8, d_ff=64, dropout=0.1)   # lr 0.003
tsit_base = TSiT(c_in=n_vars, c_out=n_classes, seq_len=seq_len,
                 d_model=32, depth=1, n_heads=8, mlp_ratio=2, dropout=0.1)       # lr 0.004`, R`TSiT parle comme ViT : <code>depth</code> pour le nombre de couches, <code>mlp_ratio</code> pour la taille du feed-forward relative à <code>d_model</code>.`, '  Parameters: 10,694\n  Parameters: 9,766'],
] })}
<h4>Ce qui distingue les quatre modèles</h4>
${dl.table(['', 'TransformerModel', 'TST', 'TSTPlus', 'TSiT'], [
  ['Origine', R`<code>nn.TransformerEncoder</code> de PyTorch`, 'Zerveas et al., 2021 (KDD)', 'TST enrichi par tsai', 'inspiré de ViT (Dosovitskiy, 2021)'],
  ['Projection d’entrée', 'Linear 18 → 32 puis ReLU', 'Linear 18 → 32', 'Linear 18 → 32', 'Linear 18 → 32'],
  ['Encodage de position', '<b>aucun</b>', 'appris (8 × 32)', 'appris (8 × 32)', 'appris (1 × 8 × 32)'],
  ['Normalisation', 'LayerNorm', 'BatchNorm', 'BatchNorm', 'LayerNorm'],
  ['Activation du feed-forward', 'ReLU', 'GELU', 'GELU', 'GELU'],
  ['Tête', 'max sur les 8 heures → Linear 32 → 5', 'aplatir 8 × 32 = 256 → Linear 256 → 5', 'idem TST', 'moyenne + max sur le temps (64) → Linear 64 → 5'],
  ['Paramètres', '9 381', '10 565', '10 694', '9 766'],
])}
${hbars(PARAMS_TR.map(([n, v]) => [n, v]), { vmax: 11000, lw: 130, fmt: v => nf(v), cap: 'Nombre de paramètres (instanciation réelle avec c_in = 18, c_out = 5, seq_len = 8).' })}
<h4>D’où viennent les 9 381 paramètres de TransformerModel ?</h4>
${dl.table(['Bloc', 'Calcul', 'Paramètres'], [
  ['Projection 18 → 32', R`$18\times32+32$`, '608'],
  ['Attention : Q, K, V', R`$3\times(32\times32+32)$`, '3 168'],
  ['Attention : projection de sortie', R`$32\times32+32$`, '1 056'],
  ['Feed-forward 32 → 64 → 32', R`$(32\times64+64)+(64\times32+32)$`, '4 192'],
  ['3 LayerNorm (γ et β)', R`$3\times2\times32$`, '192'],
  ['Tête 32 → 5', R`$32\times5+5$`, '165'],
  ['<b>Total</b>', '', '<b>9 381</b>'],
])}
<p>Les 8 têtes ne multiplient pas les paramètres : les matrices Q, K, V restent de taille 32 × 32, simplement découpées en 8 morceaux de 4 colonnes. Chaque tête calcule sa propre matrice d’attention 8 × 8 (une heure regarde chacune des 8 heures) : $\text{softmax}\!\left(\frac{QK^\top}{\sqrt{4}}\right)V$. TST : pas de biais dans Q, K, V et la sortie (−128), mais un encodage de position (+256) et une tête plus grosse (1 285 au lieu de 165). TSTPlus ajoute les biais et un facteur d’échelle appris (+129).</p>
${dl.def(R`Sans encodage de position, l’attention est <b>insensible à l’ordre</b> des heures : permuter les 8 heures permute les sorties, et le max sur le temps efface la permutation. TransformerModel voit donc un « sac de 8 heures ». Les compteurs d’erreurs (sur 24 h) et les jours depuis le remplacement portent une partie de l’information temporelle, ce qui limite le handicap ici.`)}
${dl.traps([R`Écrire <code>n_head</code> pour TST ou <code>n_heads</code> pour TransformerModel : erreur d’argument inattendu (les deux bibliothèques ne nomment pas pareil).`, R`Oublier <code>seq_len</code> pour TST, TSTPlus, TSiT : argument obligatoire.`, R`Croire que 8 têtes = 8 fois plus de paramètres : la dimension par tête est $32/8=4$.`, R`<code>mlp_ratio=64</code> pour TSiT : c’est un <b>rapport</b> (64 / 32 = 2), pas une taille.`, R`Ajouter un softmax en sortie : les modèles tsai renvoient des logits, comme l’attend CrossEntropyLoss.`])}
${dl.recap([R`d_model 32, 1 couche, 8 têtes de 4, d_ff 64, dropout 0,1 ; lr 0,003 (Transformer, TSTPlus) ou 0,004 (TST, TSiT).`, R`TransformerModel : sans position, LayerNorm, max ; TST/TSTPlus : position apprise, BatchNorm, aplatissement ; TSiT : style ViT, LayerNorm, pooling moyen + max.`, R`9 381 / 10 565 / 10 694 / 9 766 paramètres.`])}`,
  };

  // ======================================================================
  // Fiche 7 : RNN, LSTM, GRU (partie 6)
  const S_RNN = {
    id: 'tp2-rnn', title: 'RNN, LSTM et GRU de tsai à 32 unités (partie 6)', slides: 'énoncé p. 5 · notebook 6.1-6.3',
    summary: 'Les trois modèles récurrents de tsai lisent les 8 heures une à une, gardent la sortie du dernier pas et la passent dans une couche linéaire vers les 5 classes. 1 couche de 32 unités : 1 829 paramètres (RNN), 6 821 (LSTM), 5 157 (GRU). lr 0,003 pour le RNN, 0,002 pour le LSTM (et le GRU, que l’énoncé ne précise pas).',
    fiche: R`
${dl.why(R`<p>Au TP 1, les réseaux récurrents étaient écrits à la main (<code>nn.LSTM</code> dans une classe). tsai fournit des modèles prêts à l’emploi avec la même interface que ses transformers (<code>c_in</code>, <code>c_out</code>) : on compare donc les deux familles dans les mêmes conditions. Les séquences ne font que 8 pas : la disparition du gradient, gênante sur 24 pas au TP 1, l’est beaucoup moins ici.</p>`)}
${walk({ id: 'tp2-recurrents', title: 'Instructions 6.1 à 6.3 complétées', steps: [
  ['RNN (6.1)', `rnn_base = RNN(c_in=n_vars, c_out=n_classes, hidden_size=32, n_layers=1)
model_rnn = rnn_base.to(device)
history_rnn = train_model(model=model_rnn, train_loader=train_loader, val_loader=val_loader,
                          num_epochs=n_epoch, lr=0.003, model_name='RNN_tsai')`, R`À l’intérieur : <code>nn.RNN(18, 32, batch_first=True)</code>, puis <code>fc = Linear(32, 5)</code> sur la sortie du <b>dernier</b> pas. Le modèle transpose lui-même l’entrée [lot, 18, 8] en [lot, 8, 18].`, '  Parameters: 1,829'],
  ['LSTM (6.2)', `lstm_base = LSTM(c_in=n_vars, c_out=n_classes, hidden_size=32, n_layers=1)
# train_model(..., lr=0.002, model_name='LSTM_tsai')`, R`Même interface, cellule LSTM : 4 blocs de poids (portes d’oubli, d’entrée, de sortie et candidat).`, '  Parameters: 6,821'],
  ['GRU (6.3)', `gru_base = GRU(c_in=n_vars, c_out=n_classes, hidden_size=32, n_layers=1)
# train_model(..., lr=0.002, model_name='GRU_tsai')`, R`3 blocs (portes de mise à jour et de réinitialisation, candidat). L’énoncé dit « same number of layers and units as for LSTM » sans donner de lr : on garde 0,002.`, '  Parameters: 5,157'],
] })}
${dl.table(['Modèle', 'Couche récurrente', 'Tête Linear(32, 5)', 'Total'], [
  ['RNN', R`$32\times(18+32)+2\times32=1\,664$`, '165', '<b>1 829</b>'],
  ['LSTM', R`$4\times1\,664=6\,656$`, '165', '<b>6 821</b>'],
  ['GRU', R`$3\times1\,664=4\,992$`, '165', '<b>5 157</b>'],
])}
${dl.def(R`Un bloc récurrent PyTorch : $W_{ih}$ ($h\times n$), $W_{hh}$ ($h\times h$) et deux biais $b_{ih}$, $b_{hh}$ ($2h$) : $h(n+h)+2h$. Avec $n=18$ variables et $h=32$ unités : $32\times50+64=1\,664$. LSTM : 4 blocs, GRU : 3 blocs. La formule est celle du TP 1 (où $n=57$, $h=256$ donnait 80 640 pour le RNN).`)}
${dl.traps([R`Oublier la tête : la couche linéaire 32 → 5 ajoute 165 paramètres aux trois modèles.`, R`Compter un seul biais par bloc (convention Keras) : PyTorch en a deux.`, R`Donner [lot, 8, 18] au modèle tsai : il attend [lot, 18, 8] et transpose lui-même.`, R`Confondre <code>hidden_size</code> (unités) et <code>n_layers</code> (couches empilées).`])}
${dl.recap([R`tsai RNN / LSTM / GRU : couche récurrente (32) → dernier pas → Linear(32, 5).`, R`1 829 / 6 821 / 5 157 paramètres ; formule k × [h(n + h) + 2h] + 165.`, R`lr : RNN 0,003, LSTM 0,002, GRU 0,002 (non précisé).`])}`,
  };

  // ======================================================================
  // Cartes et QCM des fiches 1 à 7
  const CARDS_1 = [
    ...dl.cards('tp2-donnees', [
      ['def', 'Qu’est-ce que la maintenance prédictive ?', R`Anticiper la panne d’un équipement à partir de ses données (capteurs, erreurs, historique d’entretien) pour intervenir juste avant : moins d’arrêts imprévus, moins de remplacements inutiles.`],
      ['why', 'Pourquoi le TP 2 est-il une classification et non une régression ?', R`On prédit une <b>classe</b> parmi 5 (comp1, comp2, comp3, comp4, none) : quel composant va lâcher, ou aucun. Le TP 1 prédisait un nombre (la charge en MW).`],
      ['num', 'Formes des 5 sources ?', R`telemetry (876 100, 6), errors (3 919, 3), maint (3 286, 3), failures (761, 3), machines (100, 3). 876 100 = 100 machines × 8 761 heures.`],
      ['read', 'Que montrent les graphiques de la partie 1 ?', R`Télémétrie en cloche (volt ≈ 171, rotate ≈ 447, pressure ≈ 101, vibration ≈ 40) ; erreurs de plus en plus rares de error1 (1 010) à error5 (356) ; pannes : comp2 259, comp1 192, comp4 179, comp3 131 ; model3 (35) et model4 (32) dominent.`],
      ['trap', 'Pourquoi maint commence-t-il en 2014 alors que la télémétrie commence en 2015 ?', R`Les 400 remplacements de 2014 servent à savoir depuis combien de jours chaque composant a été changé dès le 1er janvier 2015. Ils sont retirés ensuite.`],
      ['link', 'Quel lien entre pannes et maintenances ?', R`743 des 761 pannes ont un remplacement du même composant à la même heure : on répare ce qui a cassé. Conséquence : à l’heure d’une panne, « jours depuis le remplacement » vaut 0.`],
    ]),
    ...dl.cards('tp2-features', [
      ['why', 'Pourquoi fusionner sur (datetime, machineID) et pas sur datetime seul ?', R`Chaque heure existe pour 100 machines : fusionner sur l’heure seule associerait à une machine les erreurs, remplacements et pannes de toutes les autres.`],
      ['def', 'Que valent error1count … error5count ?', R`Le nombre d’erreurs de chaque type dans les <b>24 dernières heures</b> (heure courante comprise), machine par machine : <code>rolling(window=24, min_periods=1).sum()</code> après <code>groupby('machineID')</code>.`],
      ['def', 'Que valent les colonnes comp1 … comp4 du tableau final ?', R`Le nombre de <b>jours</b> (décimaux) depuis le dernier remplacement de ce composant sur cette machine ; dernière date propagée par <code>ffill</code>, durée divisée par <code>np.timedelta64(1, 'D')</code>.`],
      ['num', 'Pourquoi 876 142 lignes au lieu de 876 100 ?', R`42 heures ont deux pannes simultanées sur la même machine : le merge duplique la ligne de télémétrie (une par composant). $876\,100+42$.`],
      ['read', 'Que contient failure juste après le merge (instruction 2.6) ?', R`NaN pour toutes les heures sans panne (875 381 lignes) et comp1 à comp4 aux heures de panne. On remplace NaN par 'none'.`],
      ['trap', 'Quel indice « trop facile » contient le tableau final ?', R`À l’heure d’une panne, la colonne du composant en panne vaut 0 jour (remplacement à la même heure) : le modèle peut reconnaître la réparation plutôt qu’anticiper la panne. Une fuite d’information à signaler.`],
      ['decide', 'Fusion par défaut (inner) ou how=\'left\' ?', R`<code>how='left'</code> : on garde toutes les heures de la télémétrie. Un inner merge avec failures ne garderait que les 761 heures de panne.`],
    ]),
    ...dl.cards('tp2-split', [
      ['num', 'Les trois blocs de la partie 3 ?', R`Train 1er janvier 6 h → 31 mars 1 h (213 211 lignes), validation 1er avril 1 h → 30 juin 1 h (216 110), test 1er novembre 1 h → 1er janvier 2016 6 h (147 007). Juillet-octobre inutilisés.`],
      ['why', 'Pourquoi une découpe temporelle ?', R`Pour juger le modèle sur le futur, comme en production. Mélanger les heures ferait tester sur des heures voisines d’heures vues à l’entraînement.`],
      ['why', 'Pourquoi passer scaler et encoder du train aux appels de validation et de test ?', R`Pour appliquer exactement la même transformation (min, max, catégories) ajustée sur le train : sans fuite d’information, et avec des colonnes identiques.`],
      ['def', 'Combien de variables après scale_encode_dataframe ?', R`18 : 14 numériques en MinMax (4 mesures, 5 compteurs, 4 composants, age) + 4 colonnes one-hot de model. Avec datetime, machineID et failure : 21 colonnes.`],
      ['trap', 'Pourquoi ne pas coder model en 1, 2, 3, 4 ?', R`Le réseau y verrait un ordre et des distances (model4 « plus grand » que model1) qui n’existent pas. Le one-hot donne une colonne indépendante à chaque modèle.`],
      ['read', 'À quoi sert handle_unknown=\'ignore\' ?', R`Si une catégorie jamais vue au train apparaît en validation ou en test, l’encodeur met des zéros au lieu de lever une erreur.`],
    ]),
    ...dl.cards('tp2-sequences', [
      ['def', 'Quelle étiquette reçoit une séquence de 8 heures ?', R`Celle de la <b>dernière</b> heure : compX si la dernière heure est une panne, none si les 8 heures sont none. Une panne ailleurs qu’à la fin → séquence rejetée.`],
      ['why', 'Pourquoi rejeter une fenêtre qui contient une panne au milieu ?', R`Pour ne pas étiqueter « normal » une fenêtre qui contient un événement de panne : on évite de mélanger panne et fonctionnement normal dans la même séquence.`],
      ['trap', 'Les fenêtres se chevauchent-elles ?', R`Oui dans le code (<code>window_step=1</code> : 1-8, 2-9…). Le texte de l’énoncé décrit 1-8 puis 9-16 : c’est une incohérence, et c’est le code qui tourne.`],
      ['num', 'Formes des séquences ?', R`X_train_seq (211 086, 8, 18), X_val_seq (214 068, 8, 18), X_test_seq (145 411, 8, 18) ; 201 séquences de panne dans le train (61 / 56 / 34 / 50).`],
      ['read', 'Que fait window.iloc[:, 2:-1] ?', R`Toutes les lignes de la fenêtre, colonnes 2 à l’avant-dernière : on retire datetime (0), machineID (1) et failure (dernière). Restent les 18 variables.`],
      ['num', 'Codes du LabelEncoder ?', R`Ordre alphabétique : comp1 0, comp2 1, comp3 2, comp4 3, none 4.`],
    ]),
    ...dl.cards('tp2-pytorch', [
      ['why', 'Pourquoi écrire la boucle à la main au TP 2 ?', R`Pour voir ce que Lightning cachait : zero_grad, prédiction, perte, backward, step, puis validation en eval sans gradient, et la sauvegarde de la meilleure époque.`],
      ['def', 'Que reçoit CrossEntropyLoss ?', R`Les logits bruts (lot, 5) et les indices de classe (lot,) en int64. Elle applique elle-même log-softmax.`],
      ['read', 'Sur quel critère train_model garde-t-il la meilleure époque ?', R`La plus petite <b>perte de validation</b> ; le F1 macro est seulement affiché.`],
      ['why', 'Pourquoi TimeSeriesDataset transpose-t-il les séquences ?', R`tsai attend [lot, variables, temps] (convention Conv1d) ; les séquences sont [N, 8, 18]. transpose(0, 2, 1) donne [N, 18, 8].`],
      ['trap', 'Pourquoi state_dict().copy() fonctionne-t-il malgré une copie superficielle ?', R`Le dictionnaire copié pointe vers les tenseurs que l’optimiseur modifie ensuite ; mais torch.save écrit l’état sur le disque immédiatement, et c’est le fichier qui est rechargé à la fin.`],
      ['decide', 'shuffle pour quels DataLoaders ?', R`True pour le train, False pour la validation et le test.`],
      ['num', 'Combien de lots par époque d’entraînement ?', R`$\lceil211\,086/128\rceil=1\,650$.`],
    ]),
    ...dl.cards('tp2-transformers', [
      ['def', 'Configuration commune des transformers de la partie 5 ?', R`d_model 32, 1 couche d’encodeur, 8 têtes, feed-forward 64, dropout 0,1. lr : TransformerModel 0,003, TST 0,004, TSTPlus 0,003, TSiT 0,004.`],
      ['why', 'Pourquoi un transformer pour une série temporelle ?', R`Chaque heure devient un jeton ; l’attention relie directement chaque heure aux autres, en parallèle, sans propager un état pas à pas comme un RNN.`],
      ['num', 'Dimension de chaque tête d’attention ?', R`$d_{model}/h=32/8=4$ ; chaque tête calcule une matrice d’attention 8 × 8.`],
      ['trap', 'Pourquoi TransformerModel est-il insensible à l’ordre des heures ?', R`Il n’a pas d’encodage de position et sa tête prend le max sur le temps : permuter les 8 heures ne change pas la sortie.`],
      ['read', 'Différences entre TST et TSiT ?', R`TST : BatchNorm, aplatissement 8 × 32 = 256 → Linear 256 → 5. TSiT (style ViT) : LayerNorm, pooling moyen + max (64) → Linear 64 → 5 ; arguments depth et mlp_ratio.`],
      ['num', 'Paramètres des 4 transformers ?', R`TransformerModel 9 381, TST 10 565, TSTPlus 10 694, TSiT 9 766.`],
    ]),
    ...dl.cards('tp2-rnn', [
      ['num', 'Paramètres des modèles récurrents de tsai (18 variables, 32 unités) ?', R`RNN 1 829, LSTM 6 821, GRU 5 157 : $k\times[32(18+32)+64]+165$ avec k = 1, 4, 3.`],
      ['why', 'Pourquoi la disparition du gradient gêne-t-elle moins qu’au TP 1 ?', R`Les séquences ne font que 8 pas (24 au TP 1) : le gradient traverse moins de multiplications par $W_{hh}$.`],
      ['read', 'Que fait le modèle RNN de tsai après la couche récurrente ?', R`Il garde la sortie du dernier pas (32 valeurs) et la passe dans Linear(32, 5) : 5 logits.`],
      ['trap', 'Quel lr pour le GRU ?', R`L’énoncé ne le donne pas (« same number of layers and units as for LSTM ») : on garde celui du LSTM, 0,002, et on le dit.`],
    ]),
  ];

  const QUIZ_1 = [
    ...dl.quiz('tp2-donnees', [
      [1, 'Combien de machines contient le jeu Microsoft Azure Predictive Maintenance ?', ['100', '1 000', '761', '4'], R`100 machines, de model1 à model4 ; 761 est le nombre de pannes.`, ENO],
      [1, 'Combien de classes le modèle doit-il distinguer ?', ['5 : comp1, comp2, comp3, comp4 et none', '4 : comp1 à comp4', '2 : panne ou non', '5 : error1 à error5'], R`Quatre composants plus « aucune panne ».`, ENO],
      [2, 'Que contient PdM_telemetry.csv ?', ['Une mesure par heure et par machine : volt, rotate, pressure, vibration', 'Les pannes de chaque machine', 'Le modèle et l’âge des machines', 'Les erreurs error1 à error5'], R`876 100 lignes × 6 colonnes (datetime, machineID et 4 mesures).`, I('1.3')],
      [2, 'Forme de telemetry ?', ['(876 100, 6)', '(8 761, 6)', '(876 142, 18)', '(876 100, 4)'], R`$100\times8\,761$ heures ; (876 142, 18) est le tableau final.`, RUN],
      [2, 'Forme de PdM_failures.csv ?', ['(761, 3)', '(3 286, 3)', '(3 919, 3)', '(100, 3)'], R`3 286 = maint, 3 919 = errors, 100 = machines.`, RUN],
      [2, 'Quel composant tombe le plus souvent en panne ?', ['comp2 (259)', 'comp1 (192)', 'comp4 (179)', 'comp3 (131)'], R`comp3 est le plus rare.`, RUN],
      [2, 'Quel type d’erreur est le plus rare ?', ['error5 (356)', 'error1 (1 010)', 'error3 (838)', 'error4 (727)'], R`Les erreurs sont de plus en plus rares de error1 à error5.`, RUN],
      [2, 'Quels modèles de machine sont les plus nombreux ?', ['model3 (35) et model4 (32)', 'model1 (16) et model2 (17)', 'model1 et model4', 'tous à égalité (25)'], R`16 + 17 + 35 + 32 = 100.`, RUN],
      [2, 'Combien de valeurs manquantes contient la télémétrie brute ?', ['0', '42', '875 381', 'Une par machine'], R`Aucune source n’a de valeur manquante ; les NaN apparaissent seulement après le merge des pannes.`, I('1.4')],
      [2, 'Pourquoi le fichier de maintenance commence-t-il en juin 2014 ?', ['Pour connaître la date du dernier remplacement dès janvier 2015', 'C’est une erreur de saisie', 'Pour entraîner le modèle sur 2014', 'Pour équilibrer les classes'], R`400 lignes en 2014 initialisent le compteur « jours depuis le remplacement », puis sont retirées.`, I('2.4')],
      [3, 'Sur les 761 pannes, combien ont un remplacement du même composant à la même heure ?', ['743', '761', '18', '0'], R`Les 18 autres sont datées de 3 h. C’est pourquoi « jours depuis le remplacement » vaut 0 à l’heure d’une panne.`, RUN],
      [2, 'Quelle allure ont les distributions de volt, rotate, pressure et vibration ?', ['En cloche, presque gaussiennes', 'Bimodales', 'Uniformes', 'Très asymétriques avec beaucoup de zéros'], R`Moyennes 170,8 / 446,6 / 100,9 / 40,4 : la dégradation d’une machine ne se voit pas sur l’histogramme global.`, I('1.5.1')],
      [2, 'Différence entre une erreur et une panne ?', ['Une erreur est une alerte, une panne est l’arrêt d’un composant', 'Aucune, ce sont des synonymes', 'Une panne est une erreur de type 5', 'Une erreur arrête la machine, une panne non'], R`errorID (error1-5) dans errors ; failure (comp1-4) dans failures.`, ENO],
      [3, 'À quelle fréquence la télémétrie est-elle relevée ?', ['Toutes les heures', 'Toutes les minutes', 'Une fois par jour', 'À chaque erreur'], R`8 761 relevés par machine sur un an (365 × 24 + 1).`, I('1.3')],
    ]),
    ...dl.quiz('tp2-features', [
      [2, 'Quelle base sert de squelette au tableau final ?', ['La télémétrie', 'Les pannes', 'Les machines', 'Les erreurs'], R`<code>final_dataset = telemetry.copy()</code> : une ligne par machine et par heure.`, I('2.2')],
      [2, 'Quelle clé pour fusionner les compteurs d’erreurs ?', ['on=[\'datetime\', \'machineID\']', 'on=\'datetime\'', 'on=\'machineID\'', 'on=\'errorID\''], R`Le couple (heure, machine) identifie une ligne de télémétrie.`, I('2.3')],
      [2, 'Quelle clé pour fusionner PdM_machines ?', ['on=\'machineID\'', 'on=[\'datetime\', \'machineID\']', 'on=\'model\'', 'on=\'datetime\''], R`machines n’a pas de date : chaque machine recopie son modèle et son âge sur toutes ses heures.`, I('2.5')],
      [2, 'Que calcule rolling(window=24, min_periods=1).sum() dans la cellule 2.3 ?', ['Le nombre d’erreurs des 24 dernières heures, heure courante comprise', 'La moyenne des erreurs sur 24 h', 'Les erreurs des 24 heures suivantes', 'Le nombre total d’erreurs de la machine'], R`Une somme glissante, machine par machine (groupby + transform).`, I('2.3')],
      [3, 'À quoi sert min_periods=1 dans le rolling ?', ['À ne pas produire de NaN pour les 23 premières heures de chaque machine', 'À compter au moins une erreur', 'À ignorer les heures sans erreur', 'À arrondir les compteurs'], R`Sans lui, il faudrait 24 valeurs pour produire une somme.`, NB],
      [2, 'Que représente la colonne comp3 du tableau final ?', ['Le nombre de jours depuis le dernier remplacement de comp3', 'Le nombre de pannes de comp3', '1 si comp3 est en panne, sinon 0', 'L’âge de la machine en jours'], R`Calculé par ffill de la dernière date de remplacement, puis différence en jours.`, I('2.4')],
      [3, 'Que fait (datetime − date du remplacement) / np.timedelta64(1, \'D\') ?', ['Convertit la durée en nombre de jours décimaux', 'Arrondit la durée au jour près', 'Compte les jours ouvrables', 'Renvoie une date'], R`1 heure = 1/24 ≈ 0,042 jour. À 6 h le 1er janvier 2015, un composant jamais remplacé vaut 0,25.`, NB],
      [2, 'Que contient la colonne failure juste après le merge avec PdM_failures ?', ['NaN pour les heures sans panne, compX aux heures de panne', '0 et 1', '\'none\' partout sauf aux pannes', 'Une erreur de fusion'], R`C’est l’observation demandée à l’instruction 2.6 ; on remplace ensuite NaN par 'none'.`, I('2.6')],
      [2, 'Pourquoi le tableau final a-t-il 876 142 lignes ?', ['42 heures ont deux pannes simultanées et le merge duplique ces lignes', 'Le rolling ajoute 42 lignes', 'Il y a 42 machines de plus', 'Les maintenances de 2014 sont ajoutées'], R`Un merge associe une ligne de gauche à toutes les lignes de droite de même clé.`, RUN],
      [2, 'Combien de colonnes a le tableau final ?', ['18', '21', '17', '14'], R`datetime, machineID, 4 mesures, 5 compteurs, 4 composants, model, age, failure. 21 après le one-hot de la partie 3.`, I('2.7')],
      [2, 'Quelle part des lignes du tableau final est \'none\' ?', ['Environ 99,91 %', 'Environ 90 %', 'Environ 50 %', 'Environ 75 %'], R`875 381 sur 876 142 : classification très déséquilibrée.`, RUN],
      [3, 'Pourquoi la colonne « jours depuis le remplacement » est-elle une fuite d’information ?', ['Elle vaut 0 à l’heure même de la panne, car la pièce est remplacée à cette heure', 'Elle contient la date de la prochaine panne', 'Elle est normalisée sur tout le dataset', 'Elle utilise les maintenances de 2014'], R`Le modèle peut reconnaître la réparation plutôt qu’anticiper la panne ; les remplacements planifiés donnent aussi des 0.`, RUN],
      [2, 'Que se passerait-il avec un merge inner (par défaut) entre final_dataset et failures ?', ['Seules les lignes de panne seraient gardées', 'Rien ne changerait', 'Les lignes seraient dupliquées 100 fois', 'Les NaN deviendraient \'none\''], R`inner garde les clés présentes des deux côtés : 761 lignes environ.`, I('2.6')],
      [2, 'Que fait pd.get_dummies(errors.set_index(\'datetime\')) ?', ['Une colonne 0/1 par type d’erreur', 'Compte les erreurs par machine', 'Supprime les doublons', 'Trie par date'], R`errorID devient error1 … error5 ; machineID (numérique) reste tel quel.`, NB],
    ]),
    ...dl.quiz('tp2-split', [
      [2, 'Période du jeu d’entraînement ?', ['Du début (1er janvier 2015 6 h) au 31 mars 2015 1 h', 'Janvier à juin', 'Les 70 % premières lignes', 'Janvier à octobre'], R`Puis validation d’avril à juin, test en novembre-décembre.`, I('3.1')],
      [2, 'Quels mois ne sont utilisés ni pour l’entraînement, ni pour la validation, ni pour le test ?', ['Juillet à octobre', 'Novembre et décembre', 'Janvier à mars', 'Aucun'], R`La validation s’arrête le 30 juin 1 h, le test commence le 1er novembre 1 h.`, I('3.1')],
      [2, 'Combien de lignes dans le jeu de test ?', ['147 007', '213 211', '216 110', '876 142'], R`213 211 = train, 216 110 = validation.`, RUN],
      [2, 'Combien de lignes de panne (toutes classes) dans le train ?', ['201', '761', '61', '1 325'], R`61 comp1 + 56 comp2 + 34 comp3 + 50 comp4.`, RUN],
      [2, 'Pourquoi chaque condition est-elle entre parenthèses dans (d >= a) & (d <= b) ?', ['& est prioritaire sur les comparaisons', 'Pour accélérer pandas', 'Par convention de style seulement', 'Pour inclure les bornes'], R`Sans parenthèses, Python évaluerait a & d d’abord.`, NB],
      [2, 'Comment scale_encode_dataframe est-il appelé pour le test ?', ['Avec scaler=scaler et encoder=encoder du train', 'Sans scaler : un nouveau est ajusté', 'Sur le train et le test concaténés', 'Avec le scaler de la validation'], R`Le premier appel (train) renvoie scaler et encoder ajustés ; on les réutilise.`, I('3.2')],
      [2, 'Quelle colonne est encodée en one-hot ?', ['model', 'machineID', 'failure', 'age'], R`<code>columns_to_encode=['model']</code> : 4 colonnes model_model1 … model_model4.`, I('3.2')],
      [3, 'Combien de colonnes a train_df_processed ?', ['21', '18', '19', '25'], R`datetime, machineID, 14 normalisées, 4 one-hot, failure.`, RUN],
      [2, 'Quelles colonnes passent dans le MinMaxScaler ?', ['Toutes sauf datetime, machineID, failure et model', 'Toutes les colonnes', 'Seulement les 4 mesures de télémétrie', 'Seulement age'], R`14 colonnes : 4 mesures, 5 compteurs, 4 composants, age.`, NB],
      [2, 'Un compteur d’erreurs de validation vaut 1,5 après normalisation. Est-ce une erreur ?', ['Non : la valeur dépasse simplement le maximum vu au train', 'Oui : MinMax donne toujours [0 ; 1]', 'Oui : le scaler a été réajusté', 'Non : c’est l’encodage one-hot'], R`Le min et le max viennent du train ; hors train, les valeurs peuvent sortir de l’intervalle.`, I('3.2')],
      [3, 'Pourquoi failure doit-elle rester en dernière colonne après le prétraitement ?', ['generate_sequences lit l’étiquette avec iloc[:, -1]', 'Pour que le scaler l’ignore', 'Pour PyCaret', 'Ce n’est pas nécessaire'], R`Et les variables avec iloc[:, 2:-1] : l’ordre des colonnes est un contrat implicite.`, NB],
    ]),
    ...dl.quiz('tp2-sequences', [
      [1, 'Quelle longueur de séquence demande l’énoncé ?', ['8 heures', '24 heures', '1 heure', '168 heures'], R`« a sequence length of 8 » : les 8 heures qui précèdent.`, I('4.2')],
      [2, 'Quelle étiquette reçoit une séquence ?', ['Celle de sa dernière heure', 'La classe majoritaire de la fenêtre', 'Celle de sa première heure', 'La panne la plus fréquente'], R`« we assign a label based on the last record in that sequence ».`, ENO],
      [2, 'Une fenêtre a une panne comp1 à sa 3e heure et none à sa dernière heure. Que fait generate_sequences ?', ['Elle la rejette', 'Elle l’étiquette comp1', 'Elle l’étiquette none', 'Elle la coupe en deux'], R`Pour éviter de mélanger panne et normal dans une séquence « none ».`, ENO],
      [2, 'Avec window_step=1, quelle est la deuxième fenêtre d’une machine ?', ['Heures 2 à 9', 'Heures 9 à 16', 'Heures 8 à 15', 'Heures 1 à 9'], R`Le texte de l’énoncé (9 à 16) décrit un pas de 8 ; le code avance d’une heure.`, NB],
      [3, 'Combien de fenêtres le code crée-t-il au plus pour une machine de n lignes (avec sequence_length = 8) ?', ['n − 8', 'n − 7', 'n / 8', 'n'], R`<code>range(0, n_rows - 8)</code> : la dernière fenêtre possible (n − 7 au total) est oubliée.`, NB],
      [2, 'Forme de X_train_seq ?', ['(211 086, 8, 18)', '(211 086, 18, 8)', '(213 211, 8, 18)', '(201, 8, 18)'], R`La transposition en [N, 18, 8] se fait plus tard, dans TimeSeriesDataset.`, RUN],
      [2, 'Combien de séquences de panne dans le jeu d’entraînement ?', ['201', '761', '1 325', '210 885'], R`61 comp1, 56 comp2, 34 comp3, 50 comp4 ; 1 325 = fenêtres rejetées.`, RUN],
      [2, 'Combien de variables par heure dans une séquence ?', ['18', '21', '17', '14'], R`iloc[:, 2:-1] retire datetime, machineID et failure des 21 colonnes.`, I('4.2')],
      [2, 'Quel code le LabelEncoder donne-t-il à none ?', ['4', '0', '-1', '5'], R`Ordre alphabétique : comp1 0, comp2 1, comp3 2, comp4 3, none 4.`, I('4.3')],
      [2, 'Pourquoi appliquer generate_sequences séparément au train, à la validation et au test ?', ['Pour qu’aucune fenêtre ne chevauche deux blocs', 'Pour aller plus vite', 'Parce que la fonction ne prend qu’un mois', 'Pour équilibrer les classes'], R`Une fenêtre à cheval sur train et validation mélangerait les deux jeux.`, I('4.2')],
      [3, 'Pourquoi la validation a-t-elle 66 lignes comp2 mais seulement 62 séquences comp2 ?', ['Des pannes tombent dans les 8 premières heures d’une machine, sans fenêtre complète', 'Le LabelEncoder en supprime', 'Des séquences comp2 sont rejetées par erreur', 'Le scaler les écarte'], R`Il faut 7 heures avant la panne dans le même bloc ; la dernière fenêtre de chaque machine est aussi oubliée.`, RUN],
      [2, 'Que vérifie Counter(list(window.iloc[:, -1]))[\'none\'] < sequence_length ?', ['Qu’au moins une heure de la fenêtre n’est pas none', 'Que la fenêtre est trop courte', 'Que la dernière heure est none', 'Que la machine a des erreurs'], R`Moins de 8 « none » : une panne se cache dans la fenêtre, on passe (continue).`, NB],
      [3, 'Si on suivait le texte de l’énoncé (fenêtres 1-8, 9-16…), que se passerait-il ?', ['Environ 8 fois moins de séquences, et la plupart des pannes ne tomberaient pas en fin de fenêtre', 'Exactement les mêmes séquences', 'Deux fois plus de séquences', 'Aucune séquence de panne ne serait rejetée'], R`Une panne n’est gardée que si elle tombe à la 8e heure d’une fenêtre : avec un pas de 8, une chance sur 8 environ.`, ENO],
    ]),
    ...dl.quiz('tp2-pytorch', [
      [2, 'Quelle fonction de perte utilise train_model ?', ['nn.CrossEntropyLoss', 'nn.MSELoss', 'nn.BCELoss', 'nn.L1Loss'], R`Classification à 5 classes ; MSELoss était celle du TP 1 (régression).`, NB],
      [2, 'Que doit renvoyer le modèle pour CrossEntropyLoss ?', ['Des logits bruts, un par classe', 'Des probabilités après softmax', 'La classe prédite (argmax)', 'Un one-hot'], R`La perte applique log-softmax elle-même.`, NB],
      [2, 'Dans quel ordre s’enchaînent les étapes d’un lot ?', ['zero_grad, prédiction, perte, backward, step', 'prédiction, step, backward, zero_grad', 'backward, zero_grad, step, prédiction', 'step, prédiction, perte, backward'], R`On remet les gradients à zéro avant de les recalculer, et on met à jour après les avoir calculés.`, NB],
      [2, 'Sur quel critère train_model sauvegarde-t-il le meilleur modèle ?', ['La perte de validation la plus basse', 'Le F1 de validation le plus haut', 'La perte d’entraînement la plus basse', 'La dernière époque'], R`<code>if val_loss &lt; best_val_loss</code>.`, NB],
      [2, 'Quel F1 suit train_model ?', ['Le F1 macro', 'Le F1 pondéré', 'Le F1 de la classe none', 'Le F1 binaire'], R`<code>f1_score(…, average='macro')</code> : chaque classe pèse autant.`, NB],
      [2, 'Que fait model.eval() ?', ['Coupe le dropout et fige les statistiques de BatchNorm', 'Évalue la perte', 'Désactive le calcul des gradients', 'Charge le meilleur modèle'], R`C’est torch.no_grad() qui coupe le graphe de calcul.`, NB],
      [2, 'Format des entrées attendu par les modèles tsai ?', ['[lot, variables, temps]', '[lot, temps, variables]', '[temps, lot, variables]', '[variables, temps]'], R`Comme Conv1d : [128, 18, 8].`, I('4.7')],
      [2, 'Pourquoi les étiquettes sont-elles en LongTensor ?', ['CrossEntropyLoss attend des indices de classe entiers', 'Pour économiser la mémoire', 'Pour le GPU', 'Pour le one-hot'], R`int64 ; un FloatTensor de la forme (lot,) provoquerait une erreur.`, I('4.7')],
      [1, 'Valeurs de n_epoch et batch_size de l’énoncé ?', ['8 et 128', '50 et 32', '5 et 128', '8 et 32'], R`« Set n_epoch and batch_size to 8 and 128 » (instruction 4.6).`, I('4.6')],
      [2, 'Quel DataLoader est mélangé ?', ['Seulement celui du train', 'Les trois', 'Seulement celui du test', 'Aucun'], R`Validation et test dans l’ordre.`, I('4.8')],
      [2, 'Combien de lots par époque d’entraînement (211 086 séquences, lots de 128) ?', ['1 650', '1 649', '211 086', '128'], R`$\lceil211\,086/128\rceil$ : le dernier lot est incomplet (14 séquences).`, RUN],
      [3, 'best_model_state = model.state_dict().copy() est une copie superficielle. Pourquoi le meilleur modèle est-il quand même bien rechargé ?', ['torch.save écrit l’état sur le disque immédiatement, et on recharge le fichier', 'state_dict() renvoie toujours une copie profonde', 'L’optimiseur ne modifie pas les tenseurs', 'Il n’est pas bien rechargé'], R`Sans le torch.save, best_model_state contiendrait les poids de la dernière époque. copy.deepcopy serait la vraie copie.`, NB],
      [2, 'Valeurs par défaut de train_model si on oublie de les passer ?', ['50 époques, lr 0,0005', '8 époques, lr 0,003', '10 époques, lr 0,001', '1 époque, lr 0,01'], R`D’où l’importance de passer num_epochs=n_epoch et le lr de l’énoncé.`, NB],
      [2, 'Que renvoie predict_model ?', ['(vraies classes, classes prédites)', '(classes prédites, vraies classes)', 'Les probabilités', 'La perte de test'], R`<code>return np.array(all_true_labels), np.array(all_predictions)</code>.`, NB],
      [2, 'Quelle bibliothèque pilotait l’entraînement au TP 1 et n’est plus utilisée ici ?', ['PyTorch Lightning', 'Keras', 'fastai', 'scikit-learn'], R`« unlike in Lab 1 where we used PyTorch Lightning » (instruction 4.4).`, I('4.4')],
    ]),
    ...dl.quiz('tp2-transformers', [
      [1, 'Quelle dimension d’embedding (d_model) demande l’énoncé ?', ['32', '64', '8', '128'], R`64 est la dimension du feed-forward.`, I('5.1')],
      [2, 'Combien de têtes d’attention et de couches d’encodeur ?', ['8 têtes, 1 couche', '1 tête, 8 couches', '8 têtes, 8 couches', '4 têtes, 2 couches'], R`« 1 encoder (transformer) layer with 8 attention heads ».`, I('5.1')],
      [2, 'Dimension de chaque tête d’attention ?', ['4', '32', '8', '64'], R`$d_{\text{model}}/n_{\text{heads}}=32/8=4$ valeurs par tête.`, I('5.1')],
      [2, 'Taille de chaque matrice d’attention pour une séquence de 8 heures ?', ['8 × 8', '32 × 32', '18 × 18', '8 × 32'], R`Chaque heure (requête) donne un poids à chacune des 8 heures (clés).`, P(5)],
      [2, 'Quel taux d’apprentissage pour TST ?', ['0,004', '0,003', '0,002', '0,0005'], R`TransformerModel et TSTPlus : 0,003 ; TST et TSiT : 0,004.`, I('5.2')],
      [2, 'Comment s’appelle l’argument du nombre de têtes dans TST ?', ['n_heads', 'n_head', 'heads', 'num_heads'], R`TransformerModel utilise n_head, TST / TSTPlus / TSiT n_heads.`, I('5.2')],
      [2, 'Comment demander un feed-forward de 64 à TSiT ?', ['mlp_ratio=2', 'd_ff=64', 'mlp_ratio=64', 'd_ffn=64'], R`mlp_ratio = d_ff / d_model = 64 / 32.`, I('5.4')],
      [2, 'Comment demander 1 couche d’encodeur à TSiT ?', ['depth=1', 'n_layers=1', 'layers=1', 'n_blocks=1'], R`Vocabulaire de ViT.`, I('5.4')],
      [2, 'Combien de paramètres compte TransformerModel avec cette configuration ?', ['9 381', '10 565', '1 829', '6 821'], R`10 565 = TST ; 1 829 = RNN ; 6 821 = LSTM.`, RUN],
      [3, 'Quel modèle n’a pas d’encodage de position ?', ['TransformerModel', 'TST', 'TSTPlus', 'TSiT'], R`Sa tête prend le max sur le temps : il est insensible à l’ordre des 8 heures.`, NB],
      [3, 'Quelle normalisation utilise TST dans ses couches d’encodeur ?', ['BatchNorm', 'LayerNorm', 'Aucune', 'GroupNorm'], R`Choix de Zerveas et al. (2021) pour les séries temporelles ; TransformerModel et TSiT utilisent LayerNorm.`, NB],
      [3, 'Pourquoi la tête de TST a-t-elle 1 285 paramètres ?', ['Elle aplatit 8 × 32 = 256 valeurs vers 5 classes', 'Elle a une couche cachée de 256', 'Elle prend le max sur le temps', 'Elle inclut l’encodage de position'], R`$256\times5+5=1\,285$ ; la tête de TransformerModel (max sur le temps) n’en a que $32\times5+5=165$.`, NB],
      [3, 'Combien de paramètres pour les projections Q, K, V de TransformerModel (avec biais) ?', ['3 168', '1 056', '3 072', '96'], R`$3\times(32\times32+32)$ ; 1 056 est la projection de sortie.`, NB],
      [2, 'Les 8 têtes multiplient-elles les paramètres de l’attention par 8 ?', ['Non : les matrices restent 32 × 32, découpées en 8 morceaux', 'Oui', 'Seulement pour K et V', 'Seulement dans TST'], R`Chaque tête travaille sur 4 dimensions.`, P(5)],
      [2, 'Quel modèle est inspiré de Vision Transformer (ViT) ?', ['TSiT', 'TST', 'TSTPlus', 'TransformerModel'], R`Time Series Transformer façon ViT : chaque pas de temps est un jeton.`, ENO],
      [2, 'Que renvoient les modèles tsai en classification ?', ['Des logits (lot, 5)', 'Des probabilités (lot, 5)', 'La classe (lot,)', 'Un vecteur (lot, 32)'], R`Pas de softmax final : CrossEntropyLoss l’applique.`, NB],
    ]),
    ...dl.quiz('tp2-rnn', [
      [1, 'Combien d’unités et de couches pour le RNN de l’énoncé ?', ['32 unités, 1 couche', '256 unités, 1 couche', '32 unités, 2 couches', '64 unités, 1 couche'], R`« 1 layer composed of 32 units ».`, I('6.1')],
      [2, 'Taux d’apprentissage du RNN et du LSTM ?', ['0,003 et 0,002', '0,002 et 0,003', '0,004 et 0,003', '0,0005 et 0,0005'], R`Le GRU n’a pas de lr précisé : on garde 0,002.`, I('6.2')],
      [2, 'Combien de paramètres pour le RNN de tsai (18 variables, 32 unités, 5 classes) ?', ['1 829', '1 664', '1 797', '6 821'], R`$32\times(18+32)+64=1\,664$, plus la tête $32\times5+5=165$.`, RUN],
      [2, 'Combien de paramètres pour le LSTM ?', ['6 821', '6 656', '5 157', '1 829'], R`$4\times1\,664+165$.`, RUN],
      [2, 'Combien de paramètres pour le GRU ?', ['5 157', '4 992', '6 821', '3 328'], R`$3\times1\,664+165$.`, RUN],
      [2, 'Quelle sortie de la couche récurrente passe dans la tête linéaire ?', ['Celle du dernier pas de temps', 'La moyenne des 8 pas', 'Le maximum sur les 8 pas', 'Celle du premier pas'], R`Comme x[:, -1] au TP 1.`, NB],
      [2, 'Pourquoi le LSTM a-t-il environ 4 fois les paramètres récurrents du RNN ?', ['Il a 4 blocs de poids : portes f, i, o et candidat g', 'Il a 4 couches', 'Il a 4 fois plus d’unités', 'Il a un biais par porte seulement'], R`Le GRU en a 3 (r, z, candidat).`, P(6)],
      [3, 'Pourquoi la disparition du gradient est-elle moins grave ici qu’au TP 1 ?', ['Les séquences font 8 pas au lieu de 24', 'Le lr est plus grand', 'tsai utilise ReLU', 'Il n’y a pas de rétropropagation dans le temps'], R`Moins de multiplications successives par $W_{hh}$ et la dérivée de tanh.`, P(6)],
    ]),
  ];

  // ======================================================================
  // Résultats réels du corrigé (test : 145 411 séquences, dont 117 pannes : 30 comp1, 44 comp2, 18 comp3, 25 comp4)
  // [nom, paramètres, temps d'entraînement (s, CPU), mémoire d'un pas d'entraînement (Ko, lot de 128), précision macro, rappel macro, F1 macro,
  //  pannes trouvées par classe, pannes trouvées, fausses alarmes, pannes manquées, meilleure val_loss]
  const RES = [
    ['TransformerModel', 9381, 486, 3418, 0.8384, 0.9098, 0.8718, [26, 36, 17, 23], 102, 22, 9, 0.0005],
    ['TST', 10565, 512, 3481, 0.8803, 0.8575, 0.8540, [28, 37, 15, 17], 97, 22, 16, 0.0007],
    ['TSTPlus', 10694, 571, 3611, 0.7339, 0.8990, 0.7762, [30, 26, 17, 24], 97, 39, 5, 0.0008],
    ['TSiT', 9766, 499, 3416, 0.7993, 0.8148, 0.7949, [22, 28, 17, 19], 86, 25, 24, 0.0009],
    ['RNN', 1829, 173, 407, 0.7881, 0.8397, 0.8058, [27, 37, 14, 17], 95, 27, 15, 0.0008],
    ['LSTM', 6821, 174, 2499, 0.9366, 0.8157, 0.8703, [21, 37, 14, 19], 91, 3, 21, 0.0007],
    ['GRU', 5157, 261, 1283, 0.8782, 0.9222, 0.8978, [28, 40, 16, 22], 106, 13, 7, 0.0003],
  ];
  // Première exécution du même corrigé (sans la mesure de mémoire, donc autres poids initiaux) : [F1 macro, pannes trouvées, fausses alarmes, pannes manquées]
  const RUN_A = { TransformerModel: [0.8718, 102, 22, 9], TST: [0.8071, 99, 29, 3], TSTPlus: [0.8567, 107, 29, 8], TSiT: [0.9029, 108, 21, 5], RNN: [0.8612, 99, 23, 14], LSTM: [0.8158, 82, 4, 32], GRU: [0.9289, 108, 7, 5] };
  const CN = ['comp1', 'comp2', 'comp3', 'comp4', 'none'];
  // Matrices de confusion réelles sur le test (lignes : vrai, colonnes : prédit)
  const CM = {
    GRU: [[28, 1, 0, 0, 1], [0, 40, 0, 1, 3], [0, 0, 16, 1, 1], [0, 0, 1, 22, 2], [1, 2, 4, 6, 145281]],
    TSTPlus: [[30, 0, 0, 0, 0], [4, 26, 10, 0, 4], [0, 0, 17, 1, 0], [0, 0, 0, 24, 1], [14, 1, 4, 20, 145255]],
    LSTM: [[21, 2, 1, 0, 6], [1, 37, 0, 0, 6], [0, 0, 14, 1, 3], [0, 0, 0, 19, 6], [2, 1, 0, 0, 145291]],
  };
  // F1 macro de validation, époque par époque (exécution réelle)
  const VALF1 = {
    TransformerModel: [0.1999, 0.1999, 0.2177, 0.641, 0.8394, 0.8868, 0.7647, 0.9263],
    TST: [0.7002, 0.6583, 0.7742, 0.869, 0.7369, 0.9085, 0.8808, 0.8227],
    TSTPlus: [0.489, 0.7972, 0.8673, 0.844, 0.8629, 0.8909, 0.8514, 0.872],
    TSiT: [0.443, 0.7712, 0.8051, 0.6904, 0.8286, 0.642, 0.813, 0.8445],
    RNN: [0.1999, 0.1999, 0.3594, 0.6598, 0.6995, 0.8152, 0.856, 0.7253],
    LSTM: [0.1999, 0.1999, 0.1999, 0.351, 0.6675, 0.7587, 0.8762, 0.8625],
    GRU: [0.1999, 0.1999, 0.3407, 0.7523, 0.8548, 0.8929, 0.9386, 0.8735],
  };
  const COLR = { TransformerModel: '#d7301f', TST: '#d97706', TSTPlus: '#b45309', TSiT: '#be185d', RNN: '#8b5cf6', LSTM: '#2b6cb0', GRU: '#16a34a' };
  const f3 = v => v.toFixed(3).replace('.', ',');
  // Plusieurs courbes sur les mêmes axes, légende en haut
  function multi(series, { w = 470, h = 260, ymin, ymax, yticks = [], xlab = [], xname = '', cap = '', yfmt = v => String(v).replace('.', ',') }) {
    const L = 44, Rm = 10, Tm = 50, B = 34, iw = w - L - Rm, ih = h - Tm - B, n = Math.max(...series.map(s => s.ys.length));
    const X = i => L + i * iw / (n - 1), Y = v => Tm + ih - (Math.min(Math.max(v, ymin), ymax) - ymin) / (ymax - ymin) * ih;
    const grid = yticks.map(v => `<line x1="${L}" y1="${Y(v).toFixed(1)}" x2="${w - Rm}" y2="${Y(v).toFixed(1)}" class="grid"/>${T(L - 6, (Y(v) + 4).toFixed(1), yfmt(v), 's mut', 'end')}`).join('');
    const xl = xlab.map(([i, s]) => T(X(i).toFixed(1), h - B + 15, s, 's mut')).join('');
    const lines = series.map(s => `<path d="${s.ys.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${s.c}" stroke-width="${s.wd || 1.8}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round"/>`).join('');
    let lx = L, ly = 12; const leg = series.map(s => { if (lx + 30 + s.name.length * 6.3 > w) { lx = L; ly += 16; } const x0 = lx; lx += 30 + s.name.length * 6.3; return `<line x1="${x0}" y1="${ly}" x2="${x0 + 20}" y2="${ly}" stroke="${s.c}" stroke-width="2.4"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>${T(x0 + 24, ly + 4, s.name, 's', 'start')}`; }).join('');
    return fig(`0 0 ${w} ${h}`, `${leg}${grid}<line x1="${L}" y1="${Tm + ih}" x2="${w - Rm}" y2="${Tm + ih}" class="ln"/>${xl}${lines}${T(L + iw / 2, h - 4, xname, 's mut')}`, cap);
  }
  const resTable = () => dl.table(['Modèle', 'Param.', 'F1 macro', 'Précision macro', 'Rappel macro', 'Pannes trouvées / 117', 'Fausses alarmes', 'Pannes manquées', 'Temps (s, CPU)', 'Mémoire (Ko)'],
    RES.map(r => [r[0] === 'GRU' ? '<b>GRU</b>' : r[0], nf(r[1]), r[0] === 'GRU' ? `<b>${f3(r[6])}</b>` : f3(r[6]), f3(r[4]), f3(r[5]), String(r[8]), String(r[9]), String(r[10]), nf(r[2]), nf(r[3])]));

  // ======================================================================
  // Fiche 8 : évaluer une classification déséquilibrée
  const S_METRIQUES = {
    id: 'tp2-metriques', title: 'Évaluer une classification très déséquilibrée : rapport de classification et matrice de confusion', slides: 'énoncé p. 4-5 · notebook 5.1-6.3 (évaluation)',
    summary: 'Avec 99,92 % de séquences none au test, l’accuracy et les moyennes pondérées valent presque 1 pour n’importe quel modèle. On lit la précision, le rappel et le F1 de chaque classe de panne, la moyenne macro et la matrice de confusion : pannes trouvées, pannes manquées (vraie panne prédite none), fausses alarmes (none prédit panne) et confusions entre composants.',
    fiche: R`
${dl.why(R`<p>Au test, 145 294 séquences sont <code>none</code> et 117 sont des pannes. Un modèle qui répond toujours <code>none</code> obtient une accuracy de $145\,294/145\,411=99{,}92\ \%$ et ne trouve <b>aucune</b> panne. Pour la maintenance, ce qui compte est l’inverse : trouver les pannes (rappel) sans déclencher trop d’interventions inutiles (précision). Il faut donc des métriques <b>par classe</b>.</p>`)}
<h4>Lire un classification_report (exécution réelle, GRU)</h4>
${walk({ id: 'tp2-rapport', title: 'Le rapport de classification du GRU sur le test', steps: [
  ['Le code', `y_true_gru, y_pred_gru = predict_model(model_gru, test_loader)
print(classification_report(y_true_gru, y_pred_gru, target_names=class_names, digits=4))
plot_confusion_matrix(y_true_gru, y_pred_gru, class_names, model_name='GRU')`, R`<code>support</code> = nombre de vrais exemples de chaque classe dans le test. <code>target_names</code> remplace les codes 0-4 par les noms.`, `              precision    recall  f1-score   support

       comp1     0.9655    0.9333    0.9492        30
       comp2     0.9302    0.9091    0.9195        44
       comp3     0.7619    0.8889    0.8205        18
       comp4     0.7333    0.8800    0.8000        25
        none     1.0000    0.9999    0.9999    145294

    accuracy                         0.9998    145411
   macro avg     0.8782    0.9222    0.8978    145411
weighted avg     0.9998    0.9998    0.9998    145411`],
] })}
${dl.table(['Métrique', 'Formule', 'Question à laquelle elle répond', 'GRU, comp1'], [
  ['Précision', R`$\frac{TP}{TP+FP}$`, '« Quand le modèle annonce comp1, a-t-il raison ? »', R`$28/29=0{,}966$`],
  ['Rappel (recall)', R`$\frac{TP}{TP+FN}$`, '« Parmi les vraies pannes comp1, combien sont détectées ? »', R`$28/30=0{,}933$`],
  ['F1', R`$\frac{2PR}{P+R}$`, 'compromis (moyenne harmonique)', R`$0{,}949$`],
  ['Macro avg', 'moyenne simple des 5 classes', 'chaque classe pèse autant : les pannes comptent pour 4/5', R`F1 $0{,}898$`],
  ['Weighted avg', 'moyenne pondérée par le support', 'dominée par none (99,92 %)', R`F1 $0{,}9998$`],
  ['Accuracy', 'bien classés / total', 'idem : presque 1 pour tout modèle', R`$0{,}9998$`],
])}
<h4>La matrice de confusion : trois sortes d’erreurs</h4>
${dl.ul([R`<b>Panne manquée</b> : vraie panne, prédite <code>none</code> (colonne none, lignes compX). La pire en maintenance : la machine casse sans prévenir.`, R`<b>Fausse alarme</b> : vraie <code>none</code>, prédite panne (ligne none, colonnes compX). On intervient pour rien : coût d’une intervention.`, R`<b>Confusion entre composants</b> : vraie comp1 prédite comp2, etc. La panne est vue, mais on prépare la mauvaise pièce.`])}
${axes([['Lignes', 'Les vraies classes (comp1 … none), dans l’ordre du LabelEncoder.'], ['Colonnes', 'Les classes prédites.'], ['Diagonale', 'Les bonnes réponses. La case none / none (environ 145 280) écrase l’échelle de couleur : regarder les nombres, pas seulement la couleur.'], ['Hors diagonale', 'Les erreurs : colonne none = pannes manquées ; ligne none = fausses alarmes.']])}
${cmFig(CM.GRU, CN, 'GRU (exécution réelle) : 106 pannes sur la diagonale, colonne none = 7 pannes manquées, ligne none = 13 fausses alarmes, 4 confusions entre composants.')}
<h4>Trois matrices, trois profils d’erreur</h4>
${dl.table(['', 'GRU', 'TSTPlus', 'LSTM'], [
  ['Pannes manquées (colonne none)', '7', '<b>5</b>', '21'],
  ['Fausses alarmes (ligne none)', '13', '39', '<b>3</b>'],
  ['Mauvais composant', '<b>4</b>', '15 (dont 10 comp2 prises pour comp3)', '5'],
  ['F1 macro', '<b>0,898</b>', '0,776', '0,870'],
])}
${cmFig(CM.TSTPlus, CN, 'TSTPlus : toutes les comp1 et 24 comp4 sur 25, mais 10 pannes comp2 classées comp3 et 39 fausses alarmes (dont 20 annoncées comp4).')}
${cmFig(CM.LSTM, CN, 'LSTM : 3 fausses alarmes seulement, mais 21 pannes prédites none (6 comp1, 6 comp2, 3 comp3, 6 comp4).')}
<h4>Pourquoi le F1 vaut 0,1999 aux premières époques</h4>
${sol(R`<p>Au début, presque tous les modèles prédisent <code>none</code> pour tout : la classe none a un F1 de 1, les quatre classes de panne un F1 de 0 (aucune prédite, ou aucune juste). Le F1 <b>macro</b> vaut alors $\frac{1+0+0+0+0}{5}\approx0{,}2$ (0,1999 car none a quelques erreurs). Tant que le F1 reste à 0,1999, le réseau n’a encore rien appris d’utile : c’est le cas du LSTM pendant 3 époques, des RNN, GRU et TransformerModel pendant 2. La perte, elle, baisse déjà (le modèle apprend à être très sûr de none).</p>`, 'Voir l’explication')}
${multi(Object.entries(VALF1).map(([n, ys]) => ({ name: n, ys, c: COLR[n], wd: n === 'GRU' ? 2.8 : 1.6, dash: ['RNN', 'LSTM', 'GRU'].includes(n) ? '' : '5 3' })), { ymin: 0, ymax: 1, yticks: [0, 0.2, 0.4, 0.6, 0.8, 1], xlab: [[0, '1'], [1, '2'], [2, '3'], [3, '4'], [4, '5'], [5, '6'], [6, '7'], [7, '8']], xname: 'époque', yfmt: v => String(v).replace('.', ','), cap: 'Exécution réelle : F1 macro de validation par époque (pointillés : transformers ; traits pleins : récurrents). Les récurrents partent de 0,2 (tout prédire none) ; les transformers TST, TSTPlus et TSiT décollent dès la 1re époque. Courbes en dents de scie : 182 séquences de panne seulement en validation.' })}
${dl.plus(R`<p><b>Et le déséquilibre ?</b> Le TP n’utilise aucune correction. Les outils classiques : pondérer la perte (<code>nn.CrossEntropyLoss(weight=…)</code>, poids inverses des fréquences), sur-échantillonner les pannes (le <code>WeightedRandomSampler</code> de PyTorch, ou SMOTE / imbalanced-learn, installé avec tsai), ou déplacer le seuil de décision (alerter dès que la probabilité de panne dépasse 0,1 au lieu de prendre l’argmax). Chacun échange des pannes manquées contre des fausses alarmes.</p>`)}
${dl.traps([R`Conclure qu’un modèle est excellent parce que son accuracy vaut 0,9997 : c’est le score de « toujours none ».`, R`Comparer les modèles sur le <b>weighted avg</b> : il ne bouge qu’à la 4e décimale, dominé par none.`, R`Confondre précision et rappel : la précision de 0,95 du LSTM sur comp4 cache 6 pannes comp4 manquées sur 25 (rappel 0,76).`, R`Lire seulement les couleurs de la heatmap : la case none / none écrase l’échelle.`, R`Oublier les confusions entre composants : une panne « trouvée » au mauvais composant reste une erreur.`])}
${dl.recap([R`Accuracy et weighted avg ≈ 1 pour tout modèle : inutiles ici.`, R`Lire précision, rappel, F1 de chaque compX et la moyenne macro ; F1 macro de départ ≈ 0,2.`, R`Matrice : colonne none = pannes manquées ; ligne none = fausses alarmes ; hors diagonale entre compX = mauvais composant.`])}`,
  };

  // ======================================================================
  // Fiche 10 : comparaison et choix (partie 8)
  const S_COMPARAISON = {
    id: 'tp2-comparaison', title: 'Comparer les sept réseaux et choisir un modèle de maintenance (partie 8)', slides: 'énoncé p. 5 · partie 8',
    summary: 'Dans le corrigé exécuté, le GRU (5 157 paramètres) est le meilleur compromis : F1 macro 0,898, 106 pannes trouvées sur 117, 7 manquées, 13 fausses alarmes, entraînement en 261 s sur processeur, environ deux fois moins que les transformers. Le LSTM est très prudent (3 fausses alarmes) mais manque 21 pannes ; TSTPlus manque peu de pannes mais donne 39 fausses alarmes. Une première exécution, avec d’autres poids initiaux, change nettement le classement des autres modèles (TSiT passe de 0,903 à 0,795) : seul le GRU reste premier les deux fois.',
    fiche: R`
${dl.why(R`<p>L’énoncé demande de choisir « the most suitable model for predictive maintenance » en tenant compte de tout : précision, matrices de confusion, temps de calcul, mémoire, pannes trouvées par classe et fausses alarmes. En maintenance, une <b>panne manquée</b> coûte un arrêt de production ; une <b>fausse alarme</b> coûte une intervention inutile ; un modèle lourd coûte du matériel. Il n’y a pas de score unique : il faut peser.</p>`)}
<h4>Le tableau de la partie 8 (corrigé exécuté)</h4>
${resTable()}
<p>Test : 145 411 séquences dont 117 pannes (30 comp1, 44 comp2, 18 comp3, 25 comp4). Temps mesurés sur un processeur portable (Intel Core i7-10510U, 8 époques) : sur le GPU T4 de Colab, tout est beaucoup plus rapide et les scores peuvent varier (calculs GPU non déterministes). Mémoire : poids, gradients et deux moments d’Adam (16 octets par paramètre) plus les activations gardées pour la rétropropagation d’un lot de 128.</p>
${hbars(RES.map(r => [r[0], r[6], r[0] === 'GRU' ? 'f2' : 'f1']), { vmin: 0, vmax: 1, lw: 130, fmt: f3, cap: 'F1 macro sur le test.' })}
${hbars(RES.map(r => [r[0], r[9], r[0] === 'GRU' ? 'f2' : 'f1']), { vmin: 0, vmax: 40, lw: 130, fmt: v => String(v), cap: 'Fausses alarmes sur le test (vraie none prédite panne).' })}
${hbars(RES.map(r => [r[0], r[10], r[0] === 'GRU' ? 'f2' : 'f1']), { vmin: 0, vmax: 25, lw: 130, fmt: v => String(v), cap: 'Pannes manquées sur le test (vraie panne prédite none).' })}
${dl.table(['Modèle', 'comp1 / 30', 'comp2 / 44', 'comp3 / 18', 'comp4 / 25'], RES.map(r => [r[0], ...r[7].map((v, k) => v === Math.max(...RES.map(x => x[7][k])) ? `<b>${v}</b>` : String(v))]))}
<h4>Ce qu’on en tire</h4>
${dl.ul([
  R`<b>GRU</b> : le meilleur F1 macro (0,898), le plus de pannes trouvées (106 sur 117, dont 40 comp2 sur 44), 7 manquées, 13 fausses alarmes, la meilleure perte de validation (0,0003), 5 157 paramètres et un entraînement environ deux fois plus court que celui des transformers (261 s contre 486 à 571 s).`,
  R`<b>TransformerModel</b> : le meilleur des transformers (0,872 ; 102 trouvées, 22 fausses alarmes, 9 manquées) pour 1,8 fois les paramètres du GRU et 2,7 fois sa mémoire d’entraînement.`,
  R`<b>LSTM</b> : le plus prudent (3 fausses alarmes, précision macro 0,937) mais il manque 21 pannes sur 117 ; ses courbes restent à 0,1999 pendant 3 époques avant de décoller.`,
  R`<b>TSTPlus</b> : toutes les comp1 (30 / 30) et 24 comp4 sur 25, seulement 5 pannes manquées, mais 39 fausses alarmes et 10 comp2 classées comp3 : F1 macro le plus bas (0,776).`,
  R`<b>TSiT</b> : 86 pannes trouvées seulement, 24 manquées (0,795) ; <b>TST</b> 0,854 avec 16 manquées ; <b>RNN</b> 0,806 avec 1 829 paramètres et le temps le plus court (173 s).`,
])}
<h4>Deux exécutions du même corrigé</h4>
<p>Le corrigé a été exécuté deux fois avec la même graine (23) et le même code d’entraînement ; la seconde ajoute seulement la mesure de mémoire après chaque modèle, qui tire quelques nombres aléatoires. Comme la graine est refixée <b>après</b> la création de chaque modèle (juste avant l’entraînement), les poids initiaux des modèles suivants changent. Seul TransformerModel, créé en premier, donne exactement les mêmes résultats.</p>
${dl.table(['Modèle', 'F1 macro, exécution 1', 'F1 macro, exécution 2 (corrigé livré)', 'Pannes trouvées 1 → 2', 'Fausses alarmes 1 → 2'], RES.map(r => { const a = RUN_A[r[0]]; return [r[0] === 'GRU' ? '<b>GRU</b>' : r[0], f3(a[0]), f3(r[6]), `${a[1]} → ${r[8]}`, `${a[2]} → ${r[9]}`]; }))}
${dl.ul([R`Le <b>GRU</b> est premier les deux fois (0,929 puis 0,898) : c’est le seul résultat robuste.`, R`<b>TSiT</b> passe de 0,903 (2e) à 0,795 (6e), TSTPlus de 0,857 à 0,776, le LSTM de 0,816 à 0,870 : entre deux initialisations, le F1 macro d’un même modèle peut varier de plus de 0,1.`, R`Avec 117 pannes au test, une panne de plus ou de moins dans une classe de 18 (comp3) change son rappel de 0,056 : les écarts de quelques centièmes entre modèles ne sont pas significatifs.`])}
${sol(R`<p><b>Modèle retenu : le GRU.</b> Il trouve 106 pannes sur 117 (91 %), en manque 7 et ne donne que 13 fausses alarmes sur 145 294 séquences normales, avec le meilleur F1 macro (0,898) ; il était déjà premier dans la première exécution (0,929, 108 pannes trouvées). Il est aussi léger (5 157 paramètres, 1,3 Mo par pas d’entraînement) et rapide (261 s sur processeur contre 486 à 571 s pour les transformers). Les transformers n’apportent pas de gain ici : les séquences ne font que 8 heures, ce qui ne met pas en valeur l’attention à longue portée, et les variables les plus informatives (compteurs d’erreurs, jours depuis le remplacement) résument déjà le passé.</p><p>Trois réserves à écrire dans le rapport. (1) Les résultats des autres modèles changent beaucoup d’une initialisation à l’autre (TSiT : 0,903 puis 0,795) : il faudrait répéter chaque entraînement avec plusieurs graines et donner moyenne et écart-type. (2) Le choix de l’époque se fait sur la perte de validation, alors que le F1 de validation oscille beaucoup : un critère F1 ou un arrêt anticipé changerait les résultats. (3) Les colonnes « jours depuis le remplacement » valent 0 à l’heure de la panne : les modèles reconnaissent en partie la <b>réparation</b> plutôt que d’anticiper la panne. Pour une vraie prédiction à l’avance, il faudrait prédire la panne des 24 heures suivantes à partir de fenêtres qui s’arrêtent avant elle.</p>`, 'Voir une conclusion rédigée')}
${dl.plus(R`<p>Pour que chaque modèle soit reproductible quel que soit ce qui a été exécuté avant, il faut appeler <code>set_seed_complete(SEED)</code> <b>avant</b> de créer le modèle (les poids initiaux sont tirés à la construction), pas seulement avant l’entraînement.</p>`)}
${dl.prof(R`<p>Justifier le choix par <b>plusieurs</b> critères chiffrés (rappel des pannes, fausses alarmes, F1 macro, temps, mémoire), pas par l’accuracy ; distinguer pannes manquées et fausses alarmes ; savoir expliquer pourquoi un petit GRU peut battre un transformer sur des séquences de 8 pas ; signaler les limites (une seule graine, fuite de la colonne de remplacement, déséquilibre non traité).</p>`)}
${dl.traps([R`Choisir le modèle avec la meilleure précision macro (LSTM, 0,937) : il manque 21 pannes.`, R`Choisir celui qui manque le moins de pannes (TSTPlus, 5) sans regarder ses 39 fausses alarmes et ses confusions entre composants.`, R`Comparer les temps d’entraînement sans dire sur quel matériel ils ont été mesurés.`, R`Conclure sur un écart de quelques centièmes de F1 macro après une seule exécution : la seconde exécution a fait passer TSiT de la 2e à la 6e place.`, R`Conclure « les transformers sont moins bons que les RNN » en général : la conclusion vaut pour ces données, ces réglages et 8 époques.`])}
${dl.recap([R`GRU : F1 macro 0,898, 106 / 117 pannes, 13 fausses alarmes, 7 manquées, 5 157 paramètres, 261 s : le meilleur compromis, et premier dans les deux exécutions.`, R`LSTM prudent (3 fausses alarmes) mais 21 manquées ; TSTPlus 5 manquées mais 39 fausses alarmes ; transformers environ 2 fois plus lents.`, R`Critères : rappel des pannes, fausses alarmes, F1 macro, coût ; limites : variabilité d’une initialisation à l’autre, fuite, déséquilibre.`])}`,
  };

  // ======================================================================
  // Cartes et QCM des fiches 8 et 10 (la fiche 9, PyCaret, est plus bas)
  const CARDS_2 = [
    ...dl.cards('tp2-metriques', [
      ['why', 'Pourquoi l’accuracy est-elle inutile pour juger les modèles du TP 2 ?', R`Au test, 145 294 séquences sur 145 411 sont none (99,92 %) : « toujours none » obtient 0,9992 sans trouver une seule panne. Tous les modèles du TP sont entre 0,9996 et 0,9998.`],
      ['def', 'Précision et rappel d’une classe de panne ?', R`Précision $=\frac{TP}{TP+FP}$ : quand le modèle annonce comp1, a-t-il raison ? Rappel $=\frac{TP}{TP+FN}$ : parmi les vraies comp1, combien sont trouvées ?`],
      ['def', 'Macro avg et weighted avg ?', R`Macro : moyenne simple des 5 classes (chaque classe pèse 1/5). Weighted : moyenne pondérée par le support, donc dominée par none ici (F1 0,9998 pour le GRU).`],
      ['read', 'Dans la matrice de confusion, où sont les pannes manquées et les fausses alarmes ?', R`Lignes = vrai, colonnes = prédit. <b>Colonne none</b> (hors dernière case) : pannes manquées. <b>Ligne none</b> (hors dernière case) : fausses alarmes. Hors diagonale entre compX : mauvais composant.`],
      ['num', 'Pourquoi le F1 macro de validation vaut-il 0,1999 aux premières époques ?', R`Le réseau prédit none partout : F1(none) ≈ 1, F1 des 4 pannes = 0, donc $\approx1/5$. Le LSTM y reste 3 époques.`],
      ['trap', 'Le LSTM a une précision de 0,95 pour comp4. Est-il bon sur comp4 ?', R`Pas forcément : il se trompe rarement quand il annonce comp4, mais il ne trouve que 19 comp4 sur 25 (rappel 0,76). La précision seule ne dit rien des pannes manquées.`],
      ['decide', 'Que faire pour réduire les pannes manquées sans changer d’architecture ?', R`Pondérer la perte (<code>CrossEntropyLoss(weight=…)</code>), sur-échantillonner les pannes, ou abaisser le seuil d’alerte sur la probabilité de panne. Prix à payer : plus de fausses alarmes.`],
      ['num', 'Matrice du GRU : combien de pannes trouvées, manquées, de fausses alarmes ?', R`106 sur la diagonale (sur 117), 7 manquées, 13 fausses alarmes, 4 confusions entre composants.`],
    ]),
    ...dl.cards('tp2-comparaison', [
      ['num', 'F1 macro des 7 réseaux (corrigé exécuté) ?', R`GRU 0,898 ; TransformerModel 0,872 ; LSTM 0,870 ; TST 0,854 ; RNN 0,806 ; TSiT 0,795 ; TSTPlus 0,776.`],
      ['decide', 'Quel modèle retenir pour la maintenance, et pourquoi ?', R`Le <b>GRU</b> : meilleur F1 macro (0,898), 106 pannes sur 117, 7 manquées, 13 fausses alarmes, 5 157 paramètres, 261 s sur processeur (environ 2 fois moins que les transformers), et premier dans les deux exécutions.`],
      ['why', 'Pourquoi un petit GRU bat-il les transformers ici ?', R`Séquences de 8 pas : pas de dépendance longue à capter, l’attention n’apporte rien ; les variables (compteurs d’erreurs sur 24 h, jours depuis le remplacement) résument déjà le passé. Le GRU a moins de paramètres à apprendre avec seulement 201 pannes en train.`],
      ['trap', 'Le LSTM a la meilleure précision macro (0,937). Est-ce le meilleur ?', R`Non : il manque 21 pannes sur 117. Il est prudent (3 fausses alarmes), pas performant.`],
      ['read', 'Que révèle la matrice de TSTPlus ?', R`Seulement 5 pannes manquées, mais 39 fausses alarmes (dont 20 annoncées comp4) et 10 comp2 prises pour comp3 : F1 macro 0,776, le plus bas.`],
      ['num', 'Coût des modèles : temps (CPU) et mémoire d’un pas d’entraînement ?', R`Transformers : 486 à 571 s et 3,3 à 3,5 Mo ; GRU 261 s et 1,3 Mo ; LSTM 174 s et 2,4 Mo ; RNN 173 s et 0,4 Mo. Les activations de l’attention dominent la mémoire.`],
      ['trap', 'Deux exécutions du corrigé donnent-elles le même classement ?', R`Non : avec d’autres poids initiaux, TSiT passe de 0,903 (2e) à 0,795 (6e), le LSTM de 0,816 à 0,870. Seul le GRU reste premier (0,929 puis 0,898). Il faut répéter avec plusieurs graines.`],
      ['why', 'Pourquoi les deux exécutions diffèrent-elles alors que la graine est fixée ?', R`La graine est refixée juste avant l’entraînement, <b>après</b> la création du modèle : les poids initiaux dépendent des tirages faits avant (la mesure de mémoire en ajoute). Appeler <code>set_seed_complete</code> avant de créer le modèle.`],
    ]),
  ];
  const QUIZ_2 = [
    ...dl.quiz('tp2-metriques', [
      [1, 'Au test, quelle accuracy obtient un modèle qui prédit toujours none ?', ['99,92 %', '80 %', '20 %', '50 %'], R`$145\,294/145\,411$. Il ne trouve aucune panne.`, RUN],
      [1, 'Quelle moyenne du classification_report faut-il comparer entre modèles ?', ['La moyenne macro', 'La moyenne pondérée (weighted)', 'L’accuracy', 'Le support'], R`La moyenne macro donne le même poids aux 4 classes de panne qu’à none.`, P(8)],
      [1, 'Que donne la colonne support ?', ['Le nombre de vrais exemples de chaque classe dans le test', 'Le nombre de prédictions de chaque classe', 'Le nombre de bonnes réponses', 'La confiance moyenne'], R`Ici 30, 44, 18, 25 et 145 294.`, NB],
      [2, 'Rappel de comp1 pour le GRU (28 trouvées sur 30) ?', ['0,933', '0,966', '0,949', '0,280'], R`$28/30$. La précision (28 justes sur 29 annonces comp1) vaut 0,966.`, RUN],
      [2, 'Dans la matrice de confusion du notebook, où lire les pannes manquées ?', ['Dans la colonne none, hors case none / none', 'Dans la ligne none, hors case none / none', 'Sur la diagonale', 'Dans la case none / none'], R`Vraie panne (ligne compX), prédite none (colonne none).`, NB],
      [2, 'Et les fausses alarmes ?', ['Dans la ligne none, hors case none / none', 'Dans la colonne none, hors case none / none', 'Sur la diagonale', 'Hors diagonale entre compX'], R`Vraie none, prédite compX.`, NB],
      [2, 'Pourquoi le F1 macro de validation vaut-il 0,1999 au début de l’entraînement ?', ['Le modèle prédit none partout : F1 de 1 pour none, 0 pour les 4 pannes', 'Le modèle répond au hasard entre 5 classes', 'Le lr est trop grand', 'La perte est nulle'], R`$(1+0+0+0+0)/5\approx0{,}2$.`, RUN],
      [2, 'La perte d’entraînement baisse mais le F1 macro reste à 0,1999. Que se passe-t-il ?', ['Le réseau devient plus sûr de none sans encore séparer les pannes', 'Le réseau sur-apprend', 'Le code de F1 est faux', 'Le lr est nul'], R`99,9 % des exemples sont none : la perte baisse d’abord grâce à eux.`, RUN],
      [2, 'Le LSTM a précision 0,95 et rappel 0,76 sur comp4. Que veut dire ce couple ?', ['Ses annonces comp4 sont presque toutes justes, mais il manque 6 comp4 sur 25', 'Il trouve toutes les comp4 mais se trompe souvent', 'Il ne prédit jamais comp4', 'Il confond comp4 et comp2'], R`Prudent : peu d’annonces, presque toutes justes.`, RUN],
      [2, 'Matrice de TSTPlus : 10 vraies comp2 prédites comp3. Comment compter cette erreur ?', ['Une panne vue mais au mauvais composant', 'Une panne manquée', 'Une fausse alarme', 'Une bonne réponse'], R`Elle fait baisser le rappel de comp2 et la précision de comp3.`, RUN],
      [3, 'Pourquoi la case none / none écrase-t-elle la heatmap de seaborn ?', ['Elle vaut environ 145 000, les autres cases moins de 50', 'seaborn normalise par ligne', 'Elle est sur la diagonale', 'Elle est la dernière'], R`L’échelle de couleur va de 0 à 145 000 : toutes les autres cases sont blanches. Lire les nombres.`, RUN],
      [3, 'Quelle option augmente le rappel des pannes sans changer d’architecture ?', ['Pondérer la perte par l’inverse des fréquences de classe', 'Augmenter batch_size', 'Retirer la validation', 'Prendre la moyenne pondérée'], R`Contrepartie : davantage de fausses alarmes.`, P(8)],
    ]),
    ...dl.quiz('tp2-comparaison', [
      [1, 'Quel modèle a le meilleur F1 macro dans le corrigé exécuté ?', ['GRU (0,898)', 'TransformerModel (0,872)', 'LSTM (0,870)', 'TSiT (0,795)'], R`TransformerModel est le meilleur transformer.`, RUN],
      [1, 'Quel modèle donne le moins de fausses alarmes ?', ['LSTM (3)', 'GRU (13)', 'TST (22)', 'TSTPlus (39)'], R`Mais il manque 21 pannes.`, RUN],
      [1, 'Quel modèle manque le moins de pannes ?', ['TSTPlus (5)', 'GRU (7)', 'LSTM (21)', 'TSiT (24)'], R`Au prix de 39 fausses alarmes et de 10 comp2 prises pour comp3.`, RUN],
      [2, 'Combien de pannes le GRU trouve-t-il sur les 117 du test ?', ['106', '117', '91', '86'], R`28 comp1, 40 comp2, 16 comp3, 22 comp4.`, RUN],
      [2, 'Quel modèle trouve toutes les pannes comp1 ?', ['TSTPlus', 'GRU', 'LSTM', 'TSiT'], R`30 / 30, mais 39 fausses alarmes, dont 14 annoncées comp1.`, RUN],
      [2, 'Rapport de temps d’entraînement entre les transformers et le GRU (processeur, 8 époques) ?', ['Environ 2 fois plus long', 'Identique', '10 fois plus long', '2 fois plus court'], R`486 à 571 s contre 261 s.`, RUN],
      [2, 'Pourquoi les transformers prennent-ils plus de mémoire que le GRU à nombre de paramètres comparable ?', ['Les activations de l’attention (8 têtes, matrices 8 × 8, couches de normalisation) gardées pour la rétropropagation', 'Leurs poids sont en float64', 'Ils ont 10 fois plus de paramètres', 'Ils ne libèrent pas les gradients'], R`Environ 3,4 Mo par pas contre 1,3 Mo, pour 9 à 11 k paramètres contre 5 k.`, RUN],
      [2, 'Pourquoi un GRU peut-il battre un transformer sur ce TP ?', ['Séquences de 8 pas et variables qui résument déjà le passé : l’attention à longue portée n’apporte rien', 'Le GRU a plus de paramètres', 'Les transformers ne fonctionnent pas sur CPU', 'Le GRU voit le test'], R`Et moins de paramètres à apprendre avec 201 pannes en train.`, P(8)],
      [2, 'Quel critère est le plus important en maintenance prédictive ?', ['Le rappel des pannes, en gardant les fausses alarmes acceptables', 'L’accuracy', 'La moyenne pondérée', 'Le nombre de paramètres'], R`Une panne manquée coûte un arrêt ; une fausse alarme, une intervention.`, P(8)],
      [3, 'Deux exécutions du corrigé (même graine 23) donnent TSiT à 0,903 puis 0,795. Pourquoi ?', ['La graine est refixée après la création du modèle : ses poids initiaux dépendent des tirages faits avant', 'Le test a changé', 'Le GPU n’est pas déterministe', 'Le lr de TSiT est aléatoire'], R`La seconde exécution tire des nombres pour mesurer la mémoire après chaque modèle. Seul TransformerModel, créé en premier, ne change pas.`, RUN],
      [3, 'Quel modèle est premier dans les deux exécutions du corrigé ?', ['GRU (0,929 puis 0,898)', 'TSiT', 'LSTM', 'TransformerModel'], R`C’est le seul classement robuste ; TSiT perd 0,108, TSTPlus 0,081.`, RUN],
      [3, 'Quelle fuite rend les scores trop optimistes ?', ['comp1…comp4 valent 0 à l’heure de la panne, car on remplace le composant cassé', 'La normalisation est calculée sur le test', 'machineID est une variable d’entrée', 'Les séquences de test chevauchent celles du train'], R`Le modèle reconnaît en partie la réparation. Mieux : prédire la panne des 24 h suivantes.`, P(8)],
    ]),
  ];

  // ======================================================================
  // Fiche 9 : PyCaret (partie 7, facultative). Résultats réels de l'exécution du corrigé (processeur, graine 23)
  // [code, modèle, accuracy, AUC, F1 pondéré, Kappa, MCC, temps (s)]
  const PYC = [
    ['rf', 'Random Forest', 0.9994, 0.9968, 0.9993, 0.6174, 0.6401, 13.8],
    ['lr', 'Logistic Regression', 0.9991, 0, 0.9986, 0, 0, 3.6],
    ['knn', 'K Neighbors', 0.9991, 0.5193, 0.9986, 0, 0, 54.5],
    ['svm', 'SVM (noyau linéaire)', 0.9991, 0, 0.9986, 0, 0, 2.0],
    ['dt', 'Decision Tree', 0.9991, 0.798, 0.9991, 0.519, 0.5203, 2.7],
    ['xgboost', 'XGBoost', 0.9991, 0.9809, 0.9989, 0.3902, 0.4133, 7.4],
    ['et', 'Extra Trees', 0.999, 0.952, 0.9986, 0.0188, 0.0443, 4.4],
    ['gbc', 'Gradient Boosting', 0.9988, 0, 0.9986, 0.2057, 0.2365, 179.7],
    ['lightgbm', 'LightGBM', 0.9985, 0.4997, 0.9983, -0.0004, -0.0004, 7.7],
    ['nb', 'Naive Bayes', 0.8993, 0.9535, 0.946, 0.0161, 0.0847, 1.1],
  ];
  const f4 = v => v.toFixed(4).replace('.', ',').replace('-', '−');
  const CM_RF = [[7, 2, 1, 0, 20], [0, 23, 0, 2, 20], [0, 1, 15, 0, 4], [0, 0, 0, 12, 14], [1, 4, 0, 0, 146881]];
  const S_PYCARET = {
    id: 'tp2-pycaret', title: 'PyCaret : dix modèles classiques en quelques lignes, et des scores trompeurs (partie 7)', slides: 'énoncé p. 5 · notebook PyCaret 7.0-7.4',
    summary: 'PyCaret compare 10 modèles tabulaires (une ligne = une heure, sans historique) en validation croisée stratifiée à 5 plis. Tous affichent une accuracy et un F1 pondéré proches de 0,999, même ceux qui prédisent none partout (Kappa 0). La meilleure, la forêt aléatoire, ne trouve au test que 57 pannes sur 121 (F1 macro 0,683), contre 106 sur 117 pour le GRU. Réponse à la question de l’énoncé : les métriques globales de PyCaret masquent l’échec sur les pannes ; seuls le rapport par classe et la matrice de confusion le montrent.',
    fiche: R`
${dl.why(R`<p>PyCaret automatise le travail habituel du machine learning tabulaire : préparation, validation croisée, comparaison de nombreux modèles, réglage des hyperparamètres, prédiction. Dans le TP, il sert de <b>point de comparaison</b> : des modèles classiques qui voient <b>une seule heure</b> à la fois (18 variables), contre les réseaux qui voient 8 heures. L’énoncé pose une question précise : que remarque-t-on entre les métriques affichées par PyCaret et l’évaluation sur le test ?</p>`)}
<h4>Le déroulé (instructions 7.0 à 7.4)</h4>
${walk({ id: 'tp2-pyc', title: 'Le notebook PyCaret, cellule par cellule', steps: [
  ['7.0 et 7.1 : mêmes données, une ligne par heure', `train_pycaret = train_df_processed.drop(columns=['datetime', 'machineID']).copy()
test_pycaret = test_df_processed.drop(columns=['datetime', 'machineID']).copy()`, R`Mêmes étapes que les parties 1 à 3 (fusion, étiquettes, découpe, MinMax, one-hot), sans fenêtres. <code>datetime</code> et <code>machineID</code> sont des identifiants : on les retire. La validation (avril-juin) n’est pas utilisée.`, `Training data shape: (213211, 19)
Test data shape: (147007, 19)
none 213010 · comp1 61 · comp2 56 · comp4 50 · comp3 34`],
  ['7.2 : setup', `s = setup(data=train_pycaret, test_data=test_pycaret, target='failure',
          fold=5, fold_strategy='stratifiedkfold', session_id=SEED,
          use_gpu=torch.cuda.is_available())`, R`Validation croisée à 5 plis <b>stratifiés</b> : chaque pli garde environ 7 comp3 sur les 34. PyCaret encode la cible : comp1 0, comp2 1, comp3 2, comp4 3, none 4.`, `Target mapping   comp1: 0, comp2: 1, comp3: 2, comp4: 3, none: 4
Transformed train set shape (213211, 19)   Numeric features 18   Fold Generator StratifiedKFold`],
  ['7.3 : compare_models', `best_model = compare_models(include=['lr', 'knn', 'nb', 'svm', 'dt', 'rf', 'et',
                                     'xgboost', 'gbc', 'lightgbm'])`, R`Chaque modèle est entraîné 5 fois (un pli de côté à chaque fois). Le tableau est trié par <b>accuracy</b>. Précision, rappel et F1 sont <b>pondérés</b> par le support : dominés par none.`, `Model                Accuracy  AUC     F1      Kappa   MCC
Random Forest        0.9994    0.9968  0.9993  0.6174  0.6401
Logistic Regression  0.9991    0.0000  0.9986  0.0000  0.0000
...`],
  ['7.4 : tune_model puis predict_model', `tuned_best_model = tune_model(best_model, optimize='F1', n_iter=10)
predictions = predict_model(final_model, data=test_pycaret)`, R`10 jeux d’hyperparamètres tirés au hasard, 5 plis chacun (50 entraînements). Ici, la forêt réglée prédit none partout (Kappa 0) : PyCaret garde la forêt d’origine.`, `Fitting 5 folds for each of 10 candidates, totalling 50 fits
Original model was better than the tuned model, hence it will be returned.`],
] })}
<h4>Le tableau de compare_models (exécution réelle)</h4>
${dl.table(['Modèle', 'Accuracy', 'AUC', 'F1 (pondéré)', 'Kappa', 'MCC', 'Temps (s)'], PYC.map(r => [r[0] === 'rf' ? '<b>Random Forest</b>' : r[1], f4(r[2]), f4(r[3]), f4(r[4]), r[5] === 0 ? '<b>0</b>' : f4(r[5]), f4(r[6]), String(r[7]).replace('.', ',')]))}
${hbars(PYC.map(r => [r[1], Math.max(0, r[5]), r[0] === 'rf' ? 'f2' : 'f1']), { vmin: 0, vmax: 1, lw: 150, fmt: v => v.toFixed(2).replace('.', ','), cap: 'Kappa de Cohen en validation croisée : la seule colonne (avec le MCC) qui sépare les modèles. Kappa 0 = pas mieux que prédire la classe majoritaire.' })}
${dl.def(R`<b>Kappa de Cohen</b> : $\kappa=\frac{p_o-p_e}{1-p_e}$, où $p_o$ est l’accuracy et $p_e$ l’accuracy attendue par hasard compte tenu des fréquences des classes. Un modèle qui prédit toujours none a $p_o=p_e$, donc $\kappa=0$, même avec une accuracy de 0,9991. Le <b>MCC</b> (coefficient de Matthews) a la même propriété.`)}
<h4>Sur le test : le rapport par classe</h4>
${walk({ id: 'tp2-pyc-test', title: 'Forêt aléatoire sur le test (novembre-décembre, 147 007 lignes)', steps: [
  ['Rapport', `print(classification_report(y_true_pycaret, y_pred_pycaret, digits=4, zero_division=0))`, R`Supports : 30, 45, 20, 26 pannes (121 lignes). Les réseaux en ont 117 car les séquences dont une panne tombe au milieu sont rejetées.`, `              precision    recall  f1-score   support
       comp1     0.8750    0.2333    0.3684        30
       comp2     0.7667    0.5111    0.6133        45
       comp3     0.9375    0.7500    0.8333        20
       comp4     0.8571    0.4615    0.6000        26
        none     0.9996    1.0000    0.9998    146886
    accuracy                         0.9995    147007
   macro avg     0.8872    0.5912    0.6830    147007
weighted avg     0.9995    0.9995    0.9994    147007`],
] })}
${cmFig(CM_RF, ['comp1', 'comp2', 'comp3', 'comp4', 'none'], 'Forêt aléatoire (exécution réelle) : 57 pannes trouvées sur 121, 58 manquées (colonne none), 5 fausses alarmes, 6 confusions entre composants.')}
<h4>La réponse à la question de l’énoncé</h4>
${sol(R`<p>Les métriques de PyCaret sont toutes proches de 1 : accuracy 0,9985 à 0,9994, F1 pondéré 0,998 à 0,999 pour 9 modèles sur 10. Elles ne départagent rien : la régression logistique, le SVM et les k plus proches voisins ont 0,9991 en prédisant <code>none</code> partout (Kappa 0), et 0,9991 est exactement la part de <code>none</code> dans le train ($213\,010/213\,211$). Ces moyennes sont pondérées par le support, donc dominées par la classe à 99,9 %.</p><p>Le rapport sur le test et la matrice de confusion racontent autre chose : le meilleur modèle, la forêt aléatoire, garde une accuracy de 0,9995 mais son <b>F1 macro vaut 0,683</b>. Il trouve 57 pannes sur 121 et en manque 58 : il ne détecte que 7 pannes comp1 sur 30 (rappel 0,23). Il est précis (peu de fausses alarmes : 5) mais manque près d’une panne sur deux. Le GRU du notebook TSAI, qui voit 8 heures d’historique, trouve 106 pannes sur 117 (F1 macro 0,898).</p><p>Conclusion : avec des classes aussi déséquilibrées, il faut juger un modèle sur le rappel et le F1 de chaque classe de panne, la moyenne macro et la matrice de confusion (ou au moins le Kappa et le MCC), jamais sur l’accuracy ou les moyennes pondérées.</p>`, 'Voir une réponse rédigée')}
${dl.plus(R`<p>Pour améliorer PyCaret sur ce problème : <code>setup(..., fix_imbalance=True)</code> sur-échantillonne les pannes (SMOTE) ; <code>compare_models(sort='Kappa')</code> ou <code>sort='MCC'</code> trie selon un critère qui voit les pannes ; <code>tune_model(..., optimize='Kappa')</code> évite de « régler » vers un modèle qui prédit none partout. On peut aussi ajouter des variables d’historique (moyennes glissantes des capteurs sur 3 ou 24 heures) pour donner aux modèles tabulaires ce que la fenêtre de 8 heures donne aux réseaux.</p>`)}
${dl.traps([R`Choisir un modèle sur l’accuracy de compare_models : 0,9991 pour un modèle qui ne prédit que none.`, R`Croire que tune_model améliore toujours : ici la forêt réglée prédit none partout et PyCaret revient à l’originale (le tableau affiché reste celui du modèle réglé).`, R`Prendre le F1 de PyCaret pour un F1 macro : en multiclasse, il est pondéré par le support.`, R`Utiliser <code>final_model.classes_</code> comme noms de classes : il vaut [0 1 2 3 4] car PyCaret encode la cible.`, R`Comparer directement les supports : 121 pannes en lignes pour PyCaret, 117 séquences pour les réseaux.`])}
${dl.recap([R`PyCaret : setup (5 plis stratifiés), compare_models (tri par accuracy), tune_model (n_iter = 10), predict_model.`, R`Scores PyCaret ≈ 0,999 pour tous ; Kappa et MCC seuls révèlent les modèles « toujours none ».`, R`Forêt aléatoire au test : F1 macro 0,683, 57 / 121 pannes, 58 manquées ; le GRU fait 0,898 et 106 / 117.`])}`,
  };
  const CARDS_3 = dl.cards('tp2-pycaret', [
    ['why', 'Pourquoi PyCaret dans le TP 2 ?', R`Comme point de comparaison : 10 modèles classiques en quelques lignes (setup, compare_models, tune_model), qui voient une heure à la fois, contre des réseaux qui voient 8 heures.`],
    ['def', 'Que fait setup(fold=5, fold_strategy="stratifiedkfold") ?', R`Prépare les données et une validation croisée à 5 plis stratifiés : chaque pli garde la proportion de chaque classe (environ 7 comp3 sur 34 par pli).`],
    ['read', 'Que montre le tableau de compare_models ?', R`Accuracy 0,9985 à 0,9994 et F1 pondéré ≈ 0,999 pour 9 modèles sur 10. Seuls Kappa et MCC les séparent : forêt aléatoire 0,617 / 0,640 ; régression logistique, SVM, KNN : 0 (toujours none).`],
    ['num', 'Pourquoi 0,9991 pour la régression logistique ?', R`C’est la part de none dans le train : $213\,010/213\,211=0{,}9991$. Kappa 0 : elle prédit none partout.`],
    ['trap', 'tune_model a-t-il amélioré la forêt ?', R`Non : la forêt réglée prédit none partout (Kappa 0). PyCaret renvoie l’originale (« Original model was better »), mais affiche le tableau du modèle réglé.`],
    ['num', 'Forêt aléatoire sur le test ?', R`Accuracy 0,9995 mais F1 macro 0,683 : 57 pannes sur 121 (comp1 7 / 30), 58 manquées, 5 fausses alarmes.`],
    ['decide', 'Réponse à la question de l’énoncé (PyCaret contre test) ?', R`Les scores PyCaret (accuracy, moyennes pondérées) ≈ 0,999 masquent l’échec sur les pannes ; le rapport par classe et la matrice montrent un rappel de 0,23 à 0,75. Juger sur le F1 macro, le rappel de chaque compX, Kappa ou MCC.`],
  ]);
  const QUIZ_3 = dl.quiz('tp2-pycaret', [
    [1, 'Quelle forme a train_pycaret ?', ['(213 211, 19)', '(211 086, 8, 18)', '(213 211, 21)', '(876 142, 18)'], R`18 variables + failure ; datetime et machineID retirés.`, RUN],
    [1, 'Quelle stratégie de validation croisée demande l’instruction 7.2 ?', ['5 plis stratifiés', '10 plis simples', 'Un seul découpage 80 / 20', 'Validation temporelle glissante'], R`<code>fold=5, fold_strategy='stratifiedkfold'</code>.`, I('7.2')],
    [1, 'Par quel critère compare_models trie-t-il le tableau par défaut ?', ['Accuracy', 'F1 macro', 'Kappa', 'Temps'], R`D’où des modèles « toujours none » en haut du classement.`, ENO],
    [2, 'Quel modèle compare_models place-t-il en tête dans l’exécution du corrigé ?', ['Random Forest', 'XGBoost', 'LightGBM', 'Logistic Regression'], R`Accuracy 0,9994, Kappa 0,617.`, RUN],
    [2, 'La régression logistique a une accuracy de 0,9991 et un Kappa de 0. Qu’en conclure ?', ['Elle prédit none partout', 'Elle est presque parfaite', 'Elle a sur-appris', 'Elle a mal convergé mais trouve les pannes'], R`0,9991 = part de none dans le train.`, RUN],
    [2, 'Que vaut le Kappa d’un modèle qui prédit toujours la classe majoritaire ?', ['0', '1', '0,5', '−1'], R`$\kappa=\frac{p_o-p_e}{1-p_e}$ avec $p_o=p_e$.`, P(7)],
    [2, 'En multiclasse, le F1 affiché par compare_models est…', ['pondéré par le support (dominé par none)', 'la moyenne macro', 'le F1 de la classe comp1', 'le F1 de la classe none seule'], R`D’où des valeurs ≈ 0,999.`, RUN],
    [2, 'Que s’est-il passé avec tune_model ?', ['La forêt réglée prédisait none partout : PyCaret a gardé l’originale', 'Le F1 est passé de 0,68 à 0,93', 'Il a choisi XGBoost', 'Il a échoué avec une erreur'], R`« Original model was better than the tuned model ».`, RUN],
    [2, 'F1 macro de la forêt aléatoire sur le test ?', ['0,683', '0,9995', '0,898', '0,591'], R`0,591 est le rappel macro.`, RUN],
    [2, 'Combien de pannes la forêt aléatoire trouve-t-elle au test ?', ['57 sur 121', '106 sur 117', '7 sur 30', '115 sur 121'], R`Elle en manque 58 (prédites none).`, RUN],
    [3, 'Pourquoi final_model.classes_ affiche-t-il [0 1 2 3 4] ?', ['PyCaret encode la cible (comp1 → 0 … none → 4)', 'Le modèle a perdu les noms à cause d’une erreur', 'LabelEncoder du notebook TSAI', 'Les classes ont été triées par fréquence'], R`<code>prediction_label</code> redonne les noms.`, RUN],
    [3, 'Pourquoi 121 pannes au test pour PyCaret et 117 pour les réseaux ?', ['Les séquences où une panne tombe au milieu sont rejetées', 'PyCaret duplique des pannes', 'Les réseaux sautent décembre', 'Le test de PyCaret inclut la validation'], R`Une ligne par heure pour PyCaret ; fenêtres de 8 heures pour les réseaux.`, RUN],
    [3, 'Quel réglage de PyCaret vise directement le déséquilibre ?', ['setup(fix_imbalance=True)', 'fold=10', 'use_gpu=True', 'session_id=SEED'], R`Sur-échantillonnage SMOTE des classes rares.`, 'PyCaret, documentation'],
  ]);

  // ======================================================================
  // Générateurs d'exercices chiffrés (QCM tirés au hasard)
  const fr = (x, d = 3) => COURSE.u.f(x, d);
  const uniq = l => [...new Set(l)];
  function mcq(q, good, lures, expl, d = 3, unit = '') {
    const fmt = v => `$${fr(v, d)}$${unit}`, g = fmt(good);
    let opts = uniq([good, ...lures].filter(Number.isFinite).map(fmt)), k = 1;
    while (opts.length < 4 && k < 40) { opts = uniq([...opts, fmt(good * (1 + (k % 2 ? 1 : -1) * 0.13 * Math.ceil(k / 2)) + (good === 0 ? k * 0.1 : 0))]); k++; }
    return { q, opts: [g, ...opts.filter(o => o !== g)].slice(0, 4), a: 0, expl };
  }
  const mcqTxt = (q, good, lures, expl) => ({ q, opts: uniq([good, ...lures]).slice(0, 4), a: 0, expl });
  const G = {
    // Paramètres d'un modèle récurrent de tsai (couche + tête linéaire)
    rnnTsai: () => {
      const kind = pick(['RNN', 'LSTM', 'GRU']), k = { RNN: 1, LSTM: 4, GRU: 3 }[kind], n = pick([18, 10, 14, 24, 6]), h = pick([32, 64, 16, 50, 100]), c = pick([5, 4, 3, 2]);
      const rec = k * (h * (n + h) + 2 * h), head = h * c + c;
      return mcq(R`<code>${kind}(c_in=${n}, c_out=${c}, hidden_size=${h}, n_layers=1)</code> de tsai : une couche <code>nn.${kind}</code> puis <code>Linear(${h}, ${c})</code> sur le dernier pas. Combien de paramètres au total ?`, rec + head, [rec, k * (h * (n + h) + h) + head, k * h * (n + h) + head],
        R`Couche récurrente : ${k} bloc${k > 1 ? 's' : ''} de $${h}\times(${n}+${h})+2\times${h}=${h * (n + h) + 2 * h}$, soit $${rec}$. Tête : $${h}\times${c}+${c}=${head}$. Total $${rec + head}$. Le TP (18 variables, 32 unités, 5 classes) : RNN 1 829, LSTM 6 821, GRU 5 157. Leurres : oublier la tête, ou ne compter qu’un biais par bloc.`, 0);
    },
    // Paramètres de TransformerModel de tsai
    trParams: () => {
      const d = pick([32, 64, 16]), f = d * pick([2, 4]), n = pick([18, 10, 6, 24]), c = pick([5, 3, 2]), L = pick([1, 2]);
      const inp = n * d + d, att = 4 * (d * d + d), ff = 2 * d * f + f + d, ln = 2 * 2 * d, layer = att + ff + ln, head = d * c + c, tot = inp + L * layer + 2 * d + head;
      return mcq(R`<code>TransformerModel(c_in=${n}, c_out=${c}, d_model=${d}, n_head=8, d_ffn=${f}, n_layers=${L})</code> : projection ${n} → ${d}, ${L} couche${L > 1 ? 's' : ''} d’encodeur (attention avec biais, feed-forward, 2 LayerNorm), une LayerNorm finale, tête ${d} → ${c}. Combien de paramètres ?`, tot, [tot - 2 * d - L * ln, tot - L * 4 * d, inp + L * (att + ff) + head + 8 * (d * d)],
        R`Projection $${n}\times${d}+${d}=${inp}$ ; par couche : Q, K, V et sortie $4\times(${d}^2+${d})=${att}$, feed-forward $${d}\times${f}+${f}+${f}\times${d}+${d}=${ff}$, deux LayerNorm $${ln}$ ; LayerNorm finale $${2 * d}$ ; tête $${d}\times${c}+${c}=${head}$. Total $${tot}$. Le nombre de têtes ne change rien. Le TP (18, 5, 32, 64, 1 couche) : 9 381.`, 0);
    },
    // Dimension d'une tête d'attention et taille de la matrice d'attention
    heads: () => {
      const d = pick([32, 64, 128, 256]), h = pick([8, 4, 16, 2]), L = pick([8, 24, 12, 48]), m = pick(['dim', 'att']);
      return m === 'dim'
        ? mcq(R`Transformer avec <code>d_model=${d}</code> et <code>n_heads=${h}</code>. Quelle est la dimension de chaque tête ($d_k$) ?`, d / h, [d, d * h, h], R`$d_k=d_{model}/h=${d}/${h}=${d / h}$ : les projections Q, K, V restent de taille $${d}\times${d}$, découpées en ${h} morceaux. Le TP : $32/8=4$.`, 2)
        : mcq(R`Séquence de ${L} pas de temps, ${h} têtes d’attention. Combien de poids d’attention (coefficients) calcule une couche, par séquence ?`, h * L * L, [L * L, h * L, d * d], R`Chaque tête produit une matrice $${L}\times${L}$ (chaque pas regarde chacun des ${L} pas) : $${h}\times${L}^2=${h * L * L}$. Le TP : $8\times8\times8=512$.`, 0);
    },
    // Nombre de séquences créées par generate_sequences
    seqCount: () => {
      const n = pick([2132, 2161, 1470, 100, 500, 8761]), L = pick([8, 12, 24, 4]), M = pick([100, 10, 50, 1]), rej = pick([0, 0, 30, 120]);
      const v = M * (n - L) - rej;
      return mcq(R`${M} machine${M > 1 ? 's' : ''} de ${nf(n)} lignes chacune, <code>generate_sequences(…, sequence_length=${L})</code> avec <code>window_step=1</code> (boucle <code>range(0, n_rows - ${L})</code>)${rej ? `, et ${rej} fenêtres rejetées car elles contiennent une panne ailleurs qu’à la dernière heure` : ', aucune panne'}. Combien de séquences ?`, v, [M * (n - L + 1) - rej, M * Math.floor(n / L) - rej, M * n - rej],
        R`Par machine : $${n}-${L}=${n - L}$ fenêtres (le <code>range</code> oublie la dernière fenêtre possible, $n-L+1$) ; $${M}\times${n - L}${rej ? `-${rej}` : ''}=${v}$. Un pas de ${L} (texte de l’énoncé) donnerait environ $${n}/${L}$ fenêtres par machine. Le TP (train) : $213\,211-800-1\,325=211\,086$.`, 0);
    },
    // Précision, rappel, F1 d'une classe à partir de la matrice de confusion
    clsMetric: () => {
      const tp = pick([10, 25, 18, 30, 44]), fn = pick([0, 2, 5, 12, 1]), fp = pick([0, 3, 40, 8, 150]), m = pick(['p', 'r', 'f']);
      const P = tp / (tp + fp), Rr = tp / (tp + fn), F = 2 * P * Rr / (P + Rr);
      const head = R`Sur le test, pour la classe comp2 : ${tp} pannes comp2 bien prédites, ${fn} pannes comp2 prédites autre chose, ${fp} séquences d’une autre classe prédites comp2.`;
      if (m === 'p') return mcq(head + ' Précision de comp2 ?', P, [Rr, tp / (tp + fn + fp), F], R`$P=\frac{TP}{TP+FP}=\frac{${tp}}{${tp + fp}}=${fr(P)}$ : parmi les alertes « comp2 », la part de vraies. Les fausses alarmes la font baisser.`);
      if (m === 'r') return mcq(head + ' Rappel (recall) de comp2 ?', Rr, [P, tp / (tp + fn + fp), F], R`$R=\frac{TP}{TP+FN}=\frac{${tp}}{${tp + fn}}=${fr(Rr)}$ : parmi les vraies pannes comp2, la part détectée. Les pannes manquées le font baisser.`);
      return mcq(head + ' F1 de comp2 ?', F, [(P + Rr) / 2, P * Rr, Math.min(P, Rr)], R`$P=${fr(P)}$, $R=${fr(Rr)}$, $F_1=\frac{2PR}{P+R}=${fr(F)}$ (moyenne harmonique : tirée vers la plus faible des deux, contrairement à la moyenne arithmétique).`);
    },
    // Moyenne macro contre moyenne pondérée
    macroW: () => {
      const f = [pick([0.6, 0.8, 0.9, 0.5]), pick([0.7, 0.4, 0.95]), pick([0.3, 0.5, 0.8]), pick([0.6, 0.9, 0.2]), 1], s = [30, 44, 18, 25, 145294], m = pick(['macro', 'w']);
      const macro = f.reduce((a, b) => a + b) / 5, w = f.reduce((a, x, i) => a + x * s[i], 0) / s.reduce((a, b) => a + b);
      return m === 'macro'
        ? mcq(R`F1 par classe sur le test : comp1 $${fr(f[0], 2)}$, comp2 $${fr(f[1], 2)}$, comp3 $${fr(f[2], 2)}$, comp4 $${fr(f[3], 2)}$, none $1$ (supports 30, 44, 18, 25 et 145 294). Que vaut le F1 <b>macro</b> ?`, macro, [w, (f[0] + f[1] + f[2] + f[3]) / 4, f.reduce((a, b) => a * b)], R`Macro = moyenne simple des 5 F1 : $${fr(macro)}$. Chaque classe pèse autant, les pannes comptent donc pour 4/5. La moyenne pondérée par les supports vaudrait $${fr(w, 4)}$, écrasée par none.`)
        : mcq(R`Mêmes F1 par classe : comp1 $${fr(f[0], 2)}$, comp2 $${fr(f[1], 2)}$, comp3 $${fr(f[2], 2)}$, comp4 $${fr(f[3], 2)}$, none $1$, supports 30, 44, 18, 25 et 145 294. Que vaut à peu près le F1 <b>pondéré</b> (weighted avg) ?`, w, [macro, (f[0] + f[1] + f[2] + f[3]) / 4, 0.5], R`Pondéré = $\sum_k F_{1,k}\,n_k/\sum n_k$ : none représente 99,92 % du test, le résultat est presque 1 ($${fr(w, 4)}$) quelles que soient les pannes. C’est pourquoi le F1 pondéré (et l’accuracy) ne disent rien sur la détection des pannes.`, 4);
    },
    // Accuracy d'un modèle qui prédit toujours none
    naive: () => {
      const none = pick([145294, 213886, 210885, 9990]), pannes = pick([117, 182, 201, 10]);
      const acc = none / (none + pannes);
      return mcq(R`Un modèle répond toujours « none ». Le jeu contient ${nf(none)} séquences none et ${pannes} séquences de panne. Quelle accuracy obtient-il ?`, acc * 100, [pannes / (none + pannes) * 100, 50, 80], R`$\frac{${none}}{${none + pannes}}=${fr(acc * 100, 2)}\ \%$, sans détecter une seule panne : son rappel sur chaque compX vaut 0 et son F1 macro $\approx1/5$ (seul none a un F1 de 1). D’où le choix du F1 macro et de la matrice de confusion.`, 2, ' %');
    },
    // Jours depuis le dernier remplacement
    days: () => {
      const d = rnd(0, 24), h = pick([0, 6, 12, 18, 3, 21]), m = pick(['days', 'norm']);
      const v = d + h / 24, mx = pick([180, 300, 450, 120]);
      return m === 'days'
        ? mcq(R`Un composant a été remplacé le 3 mars 2015 à 6 h. Combien vaut sa colonne « jours depuis le remplacement » le ${3 + d + Math.floor((6 + h) / 24)} mars à ${(6 + h) % 24} h (même mois) ?`, v, [d, d + h / 60, (d * 24 + h)], R`Durée $=${d}$ jours et ${h} heures ; divisée par <code>np.timedelta64(1, 'D')</code> : $${d}+${h}/24=${fr(v, 3)}$ jour. À l’heure même d’un remplacement (donc d’une panne), la colonne vaut 0.`, 3)
        : mcq(R`Au train, la colonne comp1 va de 0 à ${mx} jours. Après MinMaxScaler, quelle valeur pour ${d} jours ?`, d / mx, [d / 365, (mx - d) / mx, d], R`$x_{\text{norm}}=\frac{x-0}{${mx}-0}=${fr(d / mx)}$. Une heure de panne (0 jour) donne exactement 0 : un repère très net pour le réseau.`);
    },
    // Compteur d'erreurs sur 24 heures
    rolling: () => {
      const gap = pick([3, 10, 20, 23, 24, 30]);
      const n1 = pick([1, 2]), n2 = pick([1, 3]), v = n2 + (gap <= 23 ? n1 : 0);
      return mcq(R`Une machine a ${n1} erreur${n1 > 1 ? 's' : ''} error1 à 6 h, puis ${n2} erreur${n2 > 1 ? 's' : ''} error1 ${gap} heures plus tard. Que vaut <code>error1count</code> (somme glissante sur <code>window=24</code> lignes horaires) à l’heure de la seconde série ?`, v, [n1 + n2 === v ? n2 : n1 + n2, n2 + 0.5, gap <= 23 ? n2 : n1], R`La fenêtre couvre les 24 lignes qui finissent à l’heure courante (incluse), donc les 23 heures précédentes. Écart de ${gap} h : ${gap <= 23 ? `la première série est dedans, $${n1}+${n2}=${v}$` : `la première série est sortie, il reste $${n2}$`}.`, 0);
    },
    // Nombre de lots
    batches: () => {
      const N = pick([211086, 214068, 145411, 50000, 1000]), b = pick([128, 64, 32, 256]);
      return mcq(R`${nf(N)} séquences, <code>DataLoader(…, batch_size=${b})</code>. Combien de lots par époque ?`, Math.ceil(N / b), [Math.floor(N / b), N * b, Math.round(N / b / 8)], R`$\lceil ${N}/${b}\rceil=${Math.ceil(N / b)}$ : le dernier lot ${N % b ? `est incomplet (${N % b} séquences)` : 'est complet'} mais compte (<code>drop_last=False</code> par défaut).`, 0);
    },
    // LabelEncoder : ordre alphabétique
    labels: () => {
      const sets = [['comp1', 'comp2', 'comp3', 'comp4', 'none'], ['none', 'panne'], ['cat', 'chien', 'oiseau'], ['model1', 'model2', 'model3', 'model4'], ['ok', 'alerte', 'arret']];
      const s = pick(sets), sorted = s.slice().sort(), x = pick(s), k = sorted.indexOf(x);
      return mcq(R`<code>LabelEncoder().fit(${JSON.stringify(s.slice().reverse()).replace(/"/g, "'")})</code>. Quel code reçoit <code>'${x}'</code> ?`, k, [s.slice().reverse().indexOf(x), k + 1, s.length - 1 - k === k ? k + 2 : s.length - 1 - k], R`Les classes sont triées par ordre alphabétique : ${sorted.map((c, i) => `${c} → ${i}`).join(', ')}. L’ordre d’apparition ne compte pas. Le TP : none → 4.`, 0);
    },
  };

  // ======================================================================
  COURSE.add({
    id: 'tp2', kind: 'TP 2', space: 'tp',
    title: 'TP 2 : classification de séries temporelles pour la maintenance prédictive',
    short: 'TP 2 · Maintenance prédictive',
    source: 'Lab2_Predictive_Maintenance_2026_Transformers.pdf + 2 notebooks (tsai, PyCaret)',
    pitch: 'Prédire quel composant d’une machine industrielle va tomber en panne (comp1 à comp4) ou none, à partir des 8 dernières heures de capteurs, d’erreurs et d’usure. On fusionne 5 sources, on fabrique des séquences, puis on compare quatre transformers (TransformerModel, TST, TSTPlus, TSiT) et trois réseaux récurrents (RNN, LSTM, GRU) de tsai, entraînés avec une boucle PyTorch écrite à la main, et des modèles PyCaret en option.',
    lab: {
      folder: 'Lab 02 : Time series classification for Predictive Maintenance',
      files: ['Lab2_Predictive_Maintenance_2026_Transformers.pdf', 'Lab2_Time_Series_Classification_input_TSAI.ipynb', 'Lab2_Time_Series_Classification_Pycaret_input.ipynb'],
      before: 'Avant la séance : ouvre le notebook TSAI dans Google Colab avec un GPU (Exécution > Modifier le type d’exécution > GPU T4), lis les fiches 1 à 5 (données, fusion, découpe, séquences, boucle PyTorch), puis les fiches 6 à 10 (modèles, métriques, PyCaret, comparaison). Les corrigés complets (TP2_corrige.ipynb et TP2_corrige_PyCaret.ipynb) sont dans le dossier TPs\\TP2 sur ton PC.',
      checklist: [
        { id: 'tp2-i1', group: 'Partie 1 : données', title: 'Instructions 1.0 à 1.4 : installer tsai, graine, télécharger, charger les 5 sources, head et isna', hint: 'telemetry (876 100, 6), errors (3 919, 3), maint (3 286, 3), failures (761, 3), machines (100, 3) ; aucune valeur manquante.', sec: 'tp2-donnees' },
        { id: 'tp2-i15', group: 'Partie 1 : données', title: 'Instruction 1.5 : distributions de la télémétrie, erreurs, pannes, modèles', hint: 'Cloches ; error1 1 010 → error5 356 ; comp2 259, comp1 192, comp4 179, comp3 131 ; model3 35, model4 32.', sec: 'tp2-donnees' },
        { id: 'tp2-i2', group: 'Partie 2 : feature engineering', title: 'Instructions 2.1 à 2.5 : dates, squelette, compteurs d’erreurs, jours depuis remplacement, machines', hint: 'merge(…, on=["datetime", "machineID"], how="left") ; machines sur machineID ; (876 100, 17).', sec: 'tp2-features' },
        { id: 'tp2-q1', group: 'Partie 2 : feature engineering', title: 'Instruction 2.6 : construire l’étiquette. What do you observe?', hint: 'failure = NaN pour les heures sans panne → fillna("none") ; 876 142 lignes (42 pannes doubles dupliquent des heures).', sec: 'tp2-features' },
        { id: 'tp2-i27', group: 'Partie 2 : feature engineering', title: 'Instruction 2.7 : vérifier, compter les classes, sauvegarder', hint: '(876 142, 18), aucun NaN ; none 99,91 %.', sec: 'tp2-features' },
        { id: 'tp2-i3', group: 'Partie 3 : découpe et normalisation', title: 'Instructions 3.1 et 3.2 : découpe temporelle, scale_encode_dataframe', hint: '213 211 / 216 110 / 147 007 lignes ; scaler et encoder ajustés sur le train et réutilisés.', sec: 'tp2-split' },
        { id: 'tp2-i4', group: 'Partie 4 : séquences et PyTorch', title: 'Instructions 4.1 à 4.3 : séquences de 8 heures, LabelEncoder', hint: '(211 086, 8, 18) ; étiquette = dernière heure ; comp1 0 … none 4.', sec: 'tp2-sequences' },
        { id: 'tp2-i44', group: 'Partie 4 : séquences et PyTorch', title: 'Instructions 4.4 à 4.8 : fonctions fournies, imports tsai, n_epoch, Dataset, DataLoaders', hint: 'n_epoch 8, batch 128 ; shuffle train seulement ; lot [128, 18, 8].', sec: 'tp2-pytorch' },
        { id: 'tp2-i51', group: 'Partie 5 : transformers', title: 'Instruction 5.1 : TransformerModel (lr 0,003)', hint: 'd_model 32, n_head 8, d_ffn 64, dropout 0,1, n_layers 1 ; 9 381 paramètres.', sec: 'tp2-transformers' },
        { id: 'tp2-i52', group: 'Partie 5 : transformers', title: 'Instructions 5.2 à 5.4 : TST (0,004), TSTPlus (0,003), TSiT (0,004)', hint: 'seq_len obligatoire ; n_heads, d_ff ; TSiT : depth=1, mlp_ratio=2.', sec: 'tp2-transformers' },
        { id: 'tp2-i5e', group: 'Partie 5 : transformers', title: 'Après chaque modèle : classification report et matrice de confusion', hint: 'classification_report(y_true, y_pred, target_names=class_names) ; regarder chaque compX et la moyenne macro.', sec: 'tp2-metriques' },
        { id: 'tp2-i6', group: 'Partie 6 : récurrents', title: 'Instructions 6.1 à 6.3 : RNN (0,003), LSTM (0,002), GRU', hint: '32 unités, 1 couche ; 1 829 / 6 821 / 5 157 paramètres.', sec: 'tp2-rnn' },
        { id: 'tp2-i7', group: 'Partie 7 : PyCaret (facultatif)', title: 'Instructions 7.0 à 7.4 : setup stratifié à 5 plis, compare_models, tune_model, rapport', hint: 'train_pycaret = sans datetime ni machineID (213 211, 19) ; fold_strategy="stratifiedkfold".', sec: 'tp2-pycaret' },
        { id: 'tp2-q7', group: 'Partie 7 : PyCaret (facultatif)', title: 'Question : métriques de PyCaret contre rapport sur le test', hint: 'Scores de PyCaret ≈ 0,999 pour tous (même « toujours none », Kappa 0) ; forêt aléatoire au test : F1 macro 0,683, 57 pannes sur 121.', sec: 'tp2-pycaret' },
        { id: 'tp2-q8', group: 'Partie 8 : comparaison', title: 'Comparer : précision, matrices, temps, mémoire, pannes trouvées, fausses alarmes ; choisir', hint: 'Corrigé : GRU (F1 macro 0,898, 106 / 117 pannes, 13 fausses alarmes, 261 s), premier dans les deux exécutions ; LSTM 3 fausses alarmes mais 21 manquées.', sec: 'tp2-comparaison' },
      ],
    },
    sections: [S_DONNEES, S_FEATURES, S_SPLIT, S_SEQ, S_TORCH, S_TRANSFO, S_RNN, S_METRIQUES, S_PYCARET, S_COMPARAISON],
    cards: [...CARDS_1, ...CARDS_2, ...CARDS_3],
    quiz: [...QUIZ_1, ...QUIZ_2, ...QUIZ_3],
    gens: {
      'tp2-features': [G.days, G.rolling],
      'tp2-split': [G.days],
      'tp2-sequences': [G.seqCount, G.labels],
      'tp2-pytorch': [G.batches, G.labels],
      'tp2-transformers': [G.trParams, G.heads],
      'tp2-rnn': [G.rnnTsai],
      'tp2-metriques': [G.clsMetric, G.macroW, G.naive],
      'tp2-pycaret': [G.naive, G.macroW],
      'tp2-comparaison': [G.clsMetric, G.trParams, G.rnnTsai],
    },
  });
})();
