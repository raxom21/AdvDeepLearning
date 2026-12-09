// Outils communs aux chapitres d'Advanced Deep Learning : blocs du gabarit d'une notion, cartes typées, QCM avec niveau et source,
// et générateurs d'exercices chiffrés (toujours sous forme de QCM : l'examen est un QCM ; les leurres reprennent les erreurs classiques).
(function () {
  const { pick, rnd } = COURSE.u;
  const ul = items => `<ul>${items.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const TAGS = { def: 'Définition', why: 'Pourquoi', decide: 'Que décider', read: 'Lire', trap: 'Piège', link: 'Relier', num: 'Chiffre' };

  const dl = {
    // ----- blocs d'une fiche
    why: h => `<div class="why"><span class="lbl">Pourquoi ça existe</span>${h}</div>`,
    ex: (h, t = 'Exemple travaillé') => `<div class="ex"><span class="lbl">${t}</span>${h}</div>`,
    traps: items => `<div class="traps"><span class="lbl">Pièges</span>${ul(items)}</div>`,
    recap: items => `<div class="recap"><span class="lbl">À retenir</span>${ul(items)}</div>`,
    prof: h => `<div class="prof"><span class="lbl">Ce que le prof peut demander</span>${h}</div>`,
    slide: h => `<div class="slidefix"><span class="lbl">Attention à la slide</span>${h}</div>`,
    plus: h => `<div class="plus"><span class="lbl">Complément (hors slides)</span>${h}</div>`,
    def: h => `<div class="def">${h}</div>`,
    table: (head, rows) => `<div class="t-wrap"><table class="t"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
    ul,
    // ----- cartes typées : cards('c1-relu', [['why', question, réponse], …]) ; l'id garde le type (why1, trap2…)
    cards(sec, list) { const n = {}; return list.map(([type, q, a]) => { n[type] = (n[type] || 0) + 1; return [sec, type + n[type], `<span class="tag ${type}">${TAGS[type]}</span>${q}`, a]; }); },
    // ----- QCM : [niveau 1-3, question, [bonne réponse, leurre, leurre, leurre], explication, source] ; la bonne réponse est toujours en premier (l'app mélange)
    quiz: (sec, list, src) => list.map(([lvl, q, opts, expl, s]) => [sec, q, opts, 0, expl, lvl, s || src || '']),
  };

  // ----- générateurs : chaque appel renvoie un QCM neuf (chiffres tirés au hasard)
  const fr = (x, d = 3) => COURSE.u.f(x, d);        // nombre pour une formule ($…$), virgule belge
  const uniq = list => { const seen = new Set(); return list.filter(x => { if (seen.has(x)) return false; seen.add(x); return true; }); };
  // QCM chiffré : la bonne valeur et des leurres (erreurs typiques), mis en forme, dédoublonnés ; on complète si deux leurres coïncident
  function mcq(q, good, lures, expl, d = 3, unit = '') {
    const fmt = v => `$${fr(v, d)}$${unit}`;
    let opts = uniq([good, ...lures].filter(Number.isFinite).map(fmt));
    const g = fmt(good); let k = 1;
    while (opts.length < 4 && k < 40) { const v = good * (1 + (k % 2 ? 1 : -1) * 0.13 * Math.ceil(k / 2)) + (good === 0 ? k * 0.1 : 0); opts = uniq([...opts, fmt(v)]); k++; }
    opts = [g, ...opts.filter(o => o !== g)].slice(0, 4);
    return { q, opts, a: 0, expl };
  }
  const mcqTxt = (q, good, lures, expl) => ({ q, opts: uniq([good, ...lures]).slice(0, 4), a: 0, expl });
  const sig = z => 1 / (1 + Math.exp(-z));

  dl.gens = {
    // Pré-activation et sortie d'un perceptron à deux entrées (slide 10 du ch. 1)
    perceptron: () => {
      const x1 = pick([0, 1, 2, -1, 0.5]), x2 = pick([1, 2, -1, 0.5, 3]), w1 = pick([0.5, -1, 2, 1, -0.5]), w2 = pick([1, 0.5, -2, -1, 1.5]), b = pick([-1, 0, 0.5, 1, -0.5]);
      const z = w1 * x1 + w2 * x2 + b, act = pick(['ReLU', 'sigmoïde']);
      if (Math.abs(z) > 3.5 || z === 0) return dl.gens.perceptron(); // sigmoïde lisible au millième, leurres distincts
      const out = act === 'ReLU' ? Math.max(0, z) : sig(z);
      return mcq(`Perceptron : $x_1=${fr(x1)}$, $x_2=${fr(x2)}$, $w_1=${fr(w1)}$, $w_2=${fr(w2)}$, $b=${fr(b)}$, activation ${act}. Que vaut la sortie $\\hat y$ ?`,
        out, [z, act === 'ReLU' ? Math.abs(z) : Math.max(0, z), act === 'ReLU' ? sig(z) : sig(z - b), w1 * x1 + w2 * x2],
        `Pré-activation : $z=w_1x_1+w_2x_2+b=${fr(z)}$. Activation : ${act === 'ReLU' ? `$\\max(0,z)=${fr(out)}$` : `$\\sigma(z)=1/(1+e^{-z})=${fr(out)}$`}. Leurres : oublier l’activation (donner $z$), oublier le biais.`);
    },
    // Softmax de trois scores (slides 12 et 29 du ch. 1)
    softmax: () => {
      const s = [rnd(0, 4), rnd(0, 4), rnd(1, 5)].map(v => v + pick([0, 0.5])), k = rnd(0, 2);
      const e = s.map(Math.exp), S = e.reduce((a, b) => a + b), p = e[k] / S;
      const lin = s[k] / s.reduce((a, b) => a + b);
      return mcq(`Scores de la dernière couche : $(${s.map(v => fr(v)).join(';\\ ')})$. Quelle probabilité la softmax donne-t-elle à la classe ${k + 1} ?`,
        p, [lin, 1 / 3, e[k] / (S - e[k]), sig(s[k])],
        `$\\text{softmax}(x_i)=\\dfrac{e^{x_i}}{\\sum_j e^{x_j}}$ : $e^{${fr(s[k])}}/(${e.map(v => fr(v, 2)).join('+')})=${fr(p)}$. Diviser les scores par leur somme (sans exponentielle) est l’erreur classique : la softmax amplifie les écarts.`);
    },
    // Dérivée de la sigmoïde : jamais plus de 0,25 (ch. 2, slides 22-25)
    sigder: () => {
      const z = pick([0, 0.5, 1, 2, -1, 3, -2]), s = sig(z), d = s * (1 - s);
      return mcq(`Que vaut la dérivée de la sigmoïde en $z=${fr(z)}$ ? (rappel : $\\sigma'(z)=\\sigma(z)\\,(1-\\sigma(z))$)`,
        d, [s, 1 - s, 0.25 + (z ? 0.05 : 0.1), Math.tanh(z)],
        `$\\sigma(${fr(z)})=${fr(s)}$ donc $\\sigma'=${fr(s)}\\times${fr(1 - s)}=${fr(d)}$. Son maximum est $0{,}25$ (en $z=0$) : c’est pourquoi, multipliée couche après couche, elle fait disparaître le gradient.`);
    },
    // Borne du gradient à travers n sigmoïdes empilées
    vanish: () => {
      const n = pick([5, 8, 10, 20]), v = 0.25 ** n;
      return mcqTxt(`Le gradient traverse ${n} couches sigmoïdes (on ne regarde que le facteur $\\sigma'$ de chaque couche). Au mieux, par quel facteur est-il multiplié ?`,
        `$0{,}25^{${n}}\\approx ${(() => { const [m, e] = v.toExponential(1).split('e'); return `${m.replace('.', '{,}')}\\times10^{${+e}}`; })()}$`,
        [`$0{,}25\\times ${n} = ${fr(0.25 * n, 2)}$`, `$1$ (la sigmoïde conserve le gradient)`, `$0{,}5^{${n}}$`],
        `Chaque couche multiplie le gradient par $\\sigma'(z)\\le0{,}25$. Après ${n} couches : au plus $0{,}25^{${n}}$. Petite dérivée → petit gradient → poids presque pas modifiés (ch. 2, slide 22). Avec tanh, $\\tanh'(0)=1$ : mieux, mais toujours $\\lt 1$ ailleurs.`);
    },
    // ReLU et Leaky ReLU sur une entrée négative
    leaky: () => {
      const z = -pick([2, 3, 5, 10, 0.5]), f = pick(['ReLU', 'Leaky ReLU']);
      const v = f === 'ReLU' ? 0 : 0.01 * z;
      return mcq(`Que vaut ${f} en $z=${fr(z)}$ ? (Leaky ReLU du cours : $0{,}01z$ si $z\\lt 0$)`, v, [z, f === 'ReLU' ? 0.01 * z : 0, Math.abs(z)],
        f === 'ReLU' ? `$\\text{ReLU}(z)=\\max(0,z)=0$ pour $z\\lt0$ : le neurone ne transmet rien et sa dérivée est nulle (neurone mort).` : `Leaky ReLU : $0{,}01\\times(${fr(z)})=${fr(v)}$. La petite pente négative garde un gradient non nul : elle corrige les neurones morts.`);
    },
    // Métriques de classification à partir d'une matrice de confusion (slides 70-71)
    metrics: () => {
      const TP = rnd(20, 60), FN = rnd(2, 20), FP = rnd(2, 20), TN = rnd(20, 60), m = pick(['acc', 'prec', 'rec', 'f1', 'fpr']);
      const P = TP / (TP + FP), R = TP / (TP + FN), A = (TP + TN) / (TP + TN + FP + FN), F = 2 * P * R / (P + R), FPR = FP / (FP + TN);
      const v = { acc: A, prec: P, rec: R, f1: F, fpr: FPR }[m];
      const name = { acc: 'l’accuracy', prec: 'la précision', rec: 'le rappel (recall, TPR)', f1: 'le F1-score', fpr: 'le taux de faux positifs (FPR)' }[m];
      const lures = { acc: [TP / (TP + TN + FP + FN), P, R], prec: [R, TP / (TP + FN + FP), A], rec: [P, TN / (TN + FP), A], f1: [(P + R) / 2, A, P * R], fpr: [FP / (FP + TP), FN / (FN + TP), TN / (TN + FP)] }[m];
      return mcq(`Matrice de confusion (classe positive = « feu ») : TP = ${TP}, FN = ${FN}, FP = ${FP}, TN = ${TN}. Que vaut ${name} ?`, v, lures,
        { acc: `$\\frac{TP+TN}{TP+TN+FP+FN}=\\frac{${TP + TN}}{${TP + TN + FP + FN}}=${fr(A)}$.`, prec: `Parmi les prédictions positives, combien sont vraies : $\\frac{TP}{TP+FP}=\\frac{${TP}}{${TP + FP}}=${fr(P)}$.`, rec: `Parmi les vrais positifs, combien sont retrouvés : $\\frac{TP}{TP+FN}=\\frac{${TP}}{${TP + FN}}=${fr(R)}$.`, f1: `Moyenne harmonique : $2\\frac{P\\cdot R}{P+R}$ avec $P=${fr(P)}$, $R=${fr(R)}$ : $${fr(F)}$. La moyenne arithmétique $(P+R)/2$ est le leurre classique.`, fpr: `$FPR=\\frac{FP}{FP+TN}=\\frac{${FP}}{${FP + TN}}=${fr(FPR)}$ : l’abscisse d’un point de la courbe ROC.` }[m]);
    },
    // Paramètres d'une couche dense (slides 44-46 : 784 × 10 + 10 = 7 850)
    dense: () => {
      const i = pick([784, 200, 100, 64, 20, 128, 4608]), o = pick([10, 30, 60, 64, 128, 200]);
      return mcq(`Combien de paramètres entraînables compte une couche dense (Linear) de ${i} entrées vers ${o} sorties ?`, i * o + o, [i * o, i + o, (i + 1) * (o + 1)],
        `Un poids par couple (entrée, sortie) plus un biais par sortie : $${i}\\times${o}+${o}=${i * o + o}$. Exemple du cours : $784\\times10+10=7\\,850$ (MLP1).`, 0);
    },
    // Taille de sortie d'une convolution (formule générale : complément, le cours montre stride 1 et 2)
    convout: () => {
      const n = pick([28, 32, 26, 64, 224]), k = pick([3, 5, 7]), s = pick([1, 1, 2]), p = pick([0, 0, 1]);
      const out = Math.floor((n + 2 * p - k) / s) + 1;
      return mcq(`Image $${n}\\times${n}$, filtre $${k}\\times${k}$, stride ${s}, padding ${p}. Quelle est la taille de la feature map ?`, out, [n - k, Math.floor(n / s), n, Math.floor((n - k) / s)],
        `$\\left\\lfloor\\frac{n+2p-k}{s}\\right\\rfloor+1=\\left\\lfloor\\frac{${n}+${2 * p}-${k}}{${s}}\\right\\rfloor+1=${out}$. Exemples du cours : $32\\to28$ avec un filtre $5\\times5$ (LeNet), $28\\to26\\to24$ avec deux filtres $3\\times3$.`, 0);
    },
    // Paramètres d'une couche de convolution
    convparam: () => {
      const cin = pick([1, 3, 32, 16]), cout = pick([32, 16, 64]), k = pick([3, 5]);
      return mcq(`Combien de paramètres pour une couche Conv2d(${cin} → ${cout}, ${k}×${k}) avec biais ?`, k * k * cin * cout + cout, [k * k * cout + cout, k * k * cin * cout, k * k * cin + cout],
        `Chaque filtre a $${k}\\times${k}\\times${cin}$ poids (il couvre tous les canaux d’entrée) et un biais ; il y a ${cout} filtres : $${k * k * cin}\\times${cout}+${cout}=${k * k * cin * cout + cout}$. Le CNN du cours : Conv2d(1→32, 3×3) = 320, Conv2d(32→32, 3×3) = 9 248.`, 0);
    },
    // Une étape de descente de gradient (slide 38 : w_{t+1} = w_t − α ∂L/∂w)
    gdstep: () => {
      const w = pick([2, -1, 0.5, 3, 1.5]), g = pick([4, -2, 0.8, -6, 10]), a = pick([0.1, 0.01, 0.5, 0.05]);
      return mcq(`Poids $w_t=${fr(w)}$, gradient $\\partial L/\\partial w_t=${fr(g)}$, taux d’apprentissage $\\alpha=${fr(a)}$. Que vaut $w_{t+1}$ ?`, w - a * g, [w + a * g, w - g, a * g],
        `$w_{t+1}=w_t-\\alpha\\,\\frac{\\partial L}{\\partial w_t}=${fr(w)}-${fr(a)}\\times(${fr(g)})=${fr(w - a * g)}$. On va dans le sens <b>opposé</b> au gradient : la pente monte, on descend.`);
    },
    // Itérations par époque en mini-batch (slide 42 : N/k itérations = 1 époque)
    batches: () => {
      const N = pick([60000, 50000, 1000, 12800, 6400]), k = pick([100, 32, 64, 128, 50]), E = pick([1, 5, 10, 20]);
      const it = Math.ceil(N / k);
      return mcq(`${N} exemples d’entraînement, mini-batchs de ${k}, ${E} époque${E > 1 ? 's' : ''}. Combien de mises à jour des poids en tout ?`, it * E, [it, N * E, E],
        `Une époque = chaque donnée vue une fois = $\\lceil N/k\\rceil=${it}$ itérations (une mise à jour par mini-batch). ${E} époques : $${it * E}$. En descente classique : 1 mise à jour par époque ; en SGD pur : $N$ par époque.`, 0);
    },
    // Batch normalization d'une valeur (slide 86)
    bn: () => {
      const xs = pick([[1, 3, 5, 7], [2, 4, 6, 8], [0, 2, 4, 10], [1, 1, 3, 3]]), i = rnd(0, 3);
      const mu = xs.reduce((a, b) => a + b) / 4, v = xs.reduce((a, b) => a + (b - mu) ** 2, 0) / 4, xh = (xs[i] - mu) / Math.sqrt(v);
      return mcq(`Mini-batch de 4 activations : $(${xs.join(';\\ ')})$. Que vaut $\\hat x$ pour la valeur $${xs[i]}$ (on néglige $\\epsilon$) ?`, xh, [(xs[i] - mu) / v, xs[i] - mu, (xs[i] - mu) / Math.sqrt(v * 4 / 3)],
        `$\\mu_B=${fr(mu)}$, $\\sigma_B^2=\\frac1m\\sum(x_i-\\mu_B)^2=${fr(v)}$ (division par $m$, pas $m-1$), $\\hat x=\\frac{x-\\mu_B}{\\sqrt{\\sigma_B^2+\\epsilon}}=${fr(xh)}$. Diviser par la variance au lieu de l’écart-type est le piège.`);
    },
    // Validation croisée k-fold (slides 81-84)
    kfold: () => {
      const N = pick([1000, 500, 1200, 600]), k = pick([5, 10, 4]), m = pick(['test', 'train', 'fits']);
      const v = { test: N / k, train: N - N / k, fits: k }[m];
      const qq = { test: 'Combien d’exemples dans le pli de test à chaque itération ?', train: 'Combien d’exemples servent à l’entraînement à chaque itération ?', fits: 'Combien de modèles sont entraînés ?' }[m];
      return mcq(`Validation croisée à $k=${k}$ plis sur ${N} exemples. ${qq}`, v, { test: [N - N / k, k, N / (k - 1)], train: [N / k, N, N * (k - 1)], fits: [k - 1, 1, N / k] }[m],
        `Chaque pli contient $N/k=${N / k}$ exemples ; à chaque itération 1 pli sert de test et les $k-1$ autres (${N - N / k} exemples) d’entraînement ; on entraîne $k=${k}$ modèles, chaque exemple est testé une fois et sert $k-1$ fois à l’entraînement.`, 0);
    },
    // Têtes d'attention (GPT-2 small : 768, 12 têtes)
    heads: () => {
      const d = pick([768, 1024, 512]), h = pick([12, 8, 16]);
      if (d % h) return dl.gens.heads();
      const m = pick(['head', 'qkv']);
      return m === 'head' ? mcq(`Embedding de dimension ${d}, ${h} têtes d’attention. Quelle dimension pour les Q, K, V de chaque tête ?`, d / h, [d, d * h, 3 * d / h],
        `On découpe Q, K, V en ${h} morceaux : $${d}/${h}=${d / h}$ par tête. GPT-2 small : $768/12=64$. Les sorties des têtes sont ensuite concaténées ($${h}\\times${d / h}=${d}$) puis projetées.`, 0)
        : mcq(`Embedding de dimension ${d}. La matrice de poids qui produit Q, K et V d’un coup est de taille $(${d},\\ ?)$. Que vaut ?`, 3 * d, [d, d / h, 2 * d],
          `Q, K et V ont chacun la dimension ${d} : la matrice concatène les trois, d’où $3\\times${d}=${3 * d}$. Slide 50 : $(768, 2304)$ pour GPT-2 small, et une entrée de 6 tokens donne $(6, 2304)$.`, 0);
    },
    // Température (slide 55 : logits divisés par la température)
    temp: () => {
      const l = -pick([135.91, 120, 80, 50, 10]), T = pick([0.8, 0.5, 2, 1.5]);
      return mcq(`Logit $${fr(l, 2)}$, température $T=${fr(T)}$. Que vaut le logit mis à l’échelle ?`, l / T, [l * T, l - T, l],
        `On divise par la température : $${fr(l, 2)}/${fr(T)}=${fr(l / T, 2)}$ (slide 55 : $-135{,}91/0{,}8=-169{,}89$). $T\\lt1$ creuse les écarts (sortie plus sûre d’elle), $T\\gt1$ les aplatit (plus de diversité).`, 2);
    },
    // Pénalités L1 et L2 (slide 77)
    penalty: () => {
      const w = [pick([0.5, -1, 2]), pick([-0.5, 1, 3]), pick([0, -2, 0.1])], lam = pick([0.1, 0.01, 0.5]), m = pick(['L1', 'L2']);
      const L1 = lam * w.reduce((a, b) => a + Math.abs(b), 0), L2 = lam * w.reduce((a, b) => a + b * b, 0);
      return mcq(`Poids $(${w.map(x => fr(x)).join(';\\ ')})$, $\\lambda=${fr(lam)}$. Que vaut le terme de régularisation ${m} ajouté à la perte ?`, m === 'L1' ? L1 : L2,
        [m === 'L1' ? L2 : L1, m === 'L1' ? lam * w.reduce((a, b) => a + b, 0) : Math.sqrt(L2 / lam) * lam, m === 'L1' ? L1 / lam : L2 / lam],
        m === 'L1' ? `L1 : $\\lambda\\sum_j|w_j|=${fr(lam)}\\times${fr(L1 / lam)}=${fr(L1)}$. Valeurs absolues : un poids négatif compte positivement.` : `L2 : $\\lambda\\sum_j w_j^2=${fr(lam)}\\times${fr(L2 / lam)}=${fr(L2)}$. Le carré pénalise fortement les grands poids (weight decay).`);
    },
    // MSE (slide 34)
    mse: () => {
      const y = [1, 0, 0].map(() => pick([0, 1])), yh = y.map(() => pick([0.2, 0.5, 0.8, 0.9, 0.1]));
      const se = y.reduce((a, v, i) => a + (v - yh[i]) ** 2, 0);
      return mcq(`Vérités $y=(${y.join(';\\ ')})$, prédictions $\\hat y=(${yh.map(v => fr(v)).join(';\\ ')})$. Que vaut la MSE ?`, se / 3, [se, Math.sqrt(se), y.reduce((a, v, i) => a + Math.abs(v - yh[i]), 0) / 3],
        `$MSE=\\frac1n\\sum(y_i-\\hat y_i)^2=\\frac{${fr(se)}}{3}=${fr(se / 3)}$. La « $L_2$ » de la slide 34 est $\\sqrt{\\sum(y_i-\\hat y_i)^2}=${fr(Math.sqrt(se))}$ : sans le $\\frac1n$ et avec une racine.`);
    },
    // Nombre de séquences glissantes (ch. 2 : [t1…t24] → T25, [t2…t25] → T26…)
    windows: () => {
      const n = pick([100, 168, 8760, 48]), w = pick([24, 12, 48]);
      if (n <= w) return dl.gens.windows();
      return mcq(`Série horaire de ${n} valeurs, fenêtre de ${w} heures pour prédire l’heure suivante (fenêtre glissante d’un pas). Combien de couples (séquence, cible) ?`, n - w, [n - w + 1, Math.floor(n / w), n],
        `La première séquence $[t_1\\dots t_{${w}}]$ prédit $T_{${w + 1}}$, la dernière doit laisser une cible : $${n}-${w}=${n - w}$ séquences. Chaque séquence décale la précédente d’une heure.`, 0);
    },
    // Taille de l'espace de recherche du NAS (slide 94)
    nas: () => {
      const ks = pick([[3, 5, 7], [3, 5]]), lo = 2, hi = pick([4, 5]);
      let tot = 0; for (let L = lo; L <= hi; L++) tot += ks.length ** L;
      return mcq(`NAS : de ${lo} à ${hi} couches de convolution, chaque couche choisit sa taille de noyau dans $\\{${ks.join(',')}\\}$ (tout le reste est fixé). Combien d’architectures possibles ?`, tot, [ks.length ** hi, ks.length * hi, (hi - lo + 1) * ks.length],
        `Pour $L$ couches : $${ks.length}^L$ combinaisons. Somme pour $L=${lo}\\dots${hi}$ : $${Array.from({ length: hi - lo + 1 }, (_, i) => `${ks.length}^{${lo + i}}`).join('+')}=${tot}$. Avec $\\{3,5,7\\}$ et 2 à 5 couches (slide 94) : $9+27+81+243=360$.`, 0);
    },
    // Taille après pooling 2×2
    pool: () => {
      const n = pick([28, 24, 10, 14, 32, 26]);
      return mcq(`Feature map $${n}\\times${n}\\times32$. Après un max pooling $2\\times2$ (stride 2), combien de valeurs au total ?`, (n / 2) * (n / 2) * 32, [n * n * 32 / 2, (n / 2) * (n / 2), (n - 1) * (n - 1) * 32],
        `Le pooling divise chaque dimension spatiale par 2 et garde les 32 canaux : $${n / 2}\\times${n / 2}\\times32=${(n / 2) ** 2 * 32}$. Le CNN du cours : $24\\to12$, d’où $32\\times12\\times12=4\\,608$ entrées pour la couche dense.`, 0);
    },
  };

  COURSE.dl = dl;
})();
