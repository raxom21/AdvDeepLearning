// Chapitre 3 : défis clés des réseaux profonds modernes (distribution, auto-supervision, multimodalité, explicabilité).
// Sources : Chapter3.1.pdf (S. A. Mahmoudi, O. Amel, 8 décembre 2026, 20 slides) et Chapter3.2.pdf (« Multimodal and explainable
// Learning using Fusion Architecture Through Exploration », 76 slides, présentation de thèse : MultConcat, H-XAI, FATE).
// Plusieurs slides de la 2e partie sont des captures d'animations (15-16, 39-40, 42, 44-45, 54-56, 58-59, 65) : presque vides en PDF ;
// leur contenu est reconstitué à partir des slides voisines et signalé comme tel (bloc « oral », source « commentaire du cours »).
(function () {
  const R = String.raw, dl = COURSE.dl, { pick, rnd } = COURSE.u;
  const A = n => `Ch. 3.1, slide ${n}`, B = n => `Ch. 3.2, slide ${n}`;
  const BK = n => `Ch. 3.2, slide ${n} (commentaire du cours)`, AK = n => `Ch. 3.1, slide ${n} (commentaire du cours)`;
  const axes = COURSE.u.axes;
  const oral = h => `<div class="oral"><span class="lbl">Ce que le prof explique à l’oral (reconstitué à partir des figures)</span>${h}</div>`;

  // ----- générateurs propres au chapitre (QCM chiffrés, bonne réponse en premier, leurres = erreurs typiques)
  const fr = (x, d = 3) => COURSE.u.f(x, d);
  const uniq = l => [...new Set(l)];
  function mcq(q, good, lures, expl, d = 3, unit = '') {
    const fmt = v => `$${fr(v, d)}$${unit}`, g = fmt(good);
    let opts = uniq([good, ...lures].filter(Number.isFinite).map(fmt)), k = 1;
    while (opts.length < 4 && k < 40) { opts = uniq([...opts, fmt(good * (1 + (k % 2 ? 1 : -1) * 0.13 * Math.ceil(k / 2)) + (good === 0 ? k * 0.1 : 0))]); k++; }
    return { q, opts: [g, ...opts.filter(o => o !== g)].slice(0, 4), a: 0, expl };
  }
  const G = {
    // Accélération (speedup) et efficacité d'un entraînement distribué
    speedup: () => {
      const n = pick([2, 4, 6, 8]), t1 = pick([120, 240, 360, 600, 90]), s = pick([1.5, 1.8, 2.4, 3, 3.6, 5]);
      if (s > n) return G.speedup();
      const tn = t1 / s, m = pick(['s', 'e']);
      return m === 's'
        ? mcq(R`Un entraînement dure ${t1} min sur une machine et ${fr(tn, 1)} min réparti sur ${n} machines. Quelle accélération (speedup) ?`, s, [1 / s, s / n, n], R`Speedup $=T_{\text{réf}}/T_{\text{distribué}}=${t1}/${fr(tn, 1)}=${fr(s, 2)}$ (« ${fr(s, 3).replace('{,}', ',')}x » dans le tableau d’AutoDist, la virgule est décimale). L’accélération idéale serait ${n} ; diviser par $N$ donne l’efficacité, pas le speedup.`, 2)
        : mcq(R`Speedup de ${fr(s, 2)} obtenu avec ${n} machines. Quelle efficacité parallèle (speedup / nombre de machines) ?`, s / n, [s, n / s, s / n * 100], R`Efficacité $=S/N=${fr(s, 2)}/${n}=${fr(s / n)}$ : chaque machine apporte ${fr(s / n * 100, 1)} % de ce qu’elle apporterait sans communication. Les échanges (synchronisation des gradients, réseau à 1 Gbps sur l’infrastructure modeste) expliquent l’écart à 1.`, 3);
    },
    // Parallélisme de données : batch global et moyenne des gradients / des poids (serveur de paramètres)
    dataPar: () => {
      const m = pick(['batch', 'avg']);
      if (m === 'batch') {
        const n = pick([2, 4, 8]), b = pick([2, 16, 32, 64]);
        return mcq(R`Parallélisme de données sur ${n} cœurs, chacun reçoit un mini-batch de ${b} exemples à chaque étape. Combien d’exemples contribuent à une mise à jour des poids (après synchronisation) ?`, n * b, [b, b / n, n + b],
          R`Chaque réplique traite son propre mini-batch ; les gradients sont sommés (ou moyennés) au point de synchronisation $\Sigma$ : une mise à jour résume $${n}\times${b}=${n * b}$ exemples. Slide 6 : deux cœurs, mini-batchs $[d_1,d_3]$ et $[d_2,d_5]$, soit 4 exemples par mise à jour.`, 0);
      }
      const w = [pick([0.2, 0.4, 0.6]), pick([0.3, 0.5, 0.1]), pick([0.8, 0.2, 0.4]), pick([0.1, 0.7, 0.5])], s = w.reduce((a, b) => a + b);
      return mcq(R`Serveur de paramètres à 4 machines (figure de la slide 3) : après une étape, les machines proposent $W_{i+1,j}=(${w.map(x => fr(x)).join(';\\ ')})$. Quel poids le serveur renvoie-t-il ?`, s / 4, [s, Math.max(...w), w[0]],
        R`$W_{i+1}=\frac14\sum_{j=1}^{4}W_{i+1,j}=\frac{${fr(s)}}{4}=${fr(s / 4)}$ : la moyenne des quatre copies, renvoyée à chaque machine avant l’étape suivante. Oublier le $\frac14$ donne la somme.`, 3);
    },
    // Dimension de sortie de MultConcat : C (concaténation) || Z (produit terme à terme)
    multDim: () => {
      const M = pick([2, 3, 4]), d = pick([64, 128, 256, 512]), m = pick(['all', 'z']);
      return m === 'all'
        ? mcq(R`MultConcat avec ${M} modalités, chacune projetée par Linear + ReLU dans un espace partagé de dimension ${d}. Quelle est la dimension du vecteur fusionné $C\,\|\,Z$ ?`, (M + 1) * d, [M * d, d, 2 * d * M],
          R`$C=\|_i\,out_i$ concatène les ${M} vecteurs : $${M}\times${d}=${M * d}$. $Z=\bigodot_i out_i$ (produit terme à terme) garde la dimension $${d}$. MultConcat $=C\,\|\,Z$ : $${M * d}+${d}=${(M + 1) * d}$.`, 0)
        : mcq(R`${M} modalités projetées en dimension ${d}. Quelle est la dimension de $Z=\bigodot_i out_i$ (la partie « mult » de MultConcat) ?`, d, [M * d, (M + 1) * d, d ** M],
          R`Le produit terme à terme multiplie les vecteurs composante par composante : il faut qu’ils aient la même taille (d’où la projection Linear + ReLU préalable), et le résultat garde cette taille : ${d}.`, 0);
    },
    // Étape 1 de H-XAI : contribution d'une modalité par la chute d'accuracy
    contrib: () => {
      const all = pick([0.86, 0.9, 0.78, 0.82, 0.71]), wo = all - pick([0.16, 0.04, 0.1, -0.03, 0]);
      const c = all - wo;
      return mcq(R`H-XAI, étape 1 : le modèle avec toutes les modalités obtient ${fr(all * 100, 0)} % d’accuracy, le même modèle réentraîné sans l’image ${fr(wo * 100, 0)} %. Que vaut la contribution $C_{\text{image}}$ ?`, c, [-c, wo, all / Math.max(wo, 0.01)],
        R`$C_m=\text{Acc}(F_{\text{all}},\mathcal D)-\text{Acc}(F_{\bar m},\mathcal D)=${fr(all)}-${fr(wo)}=${fr(c)}$. ${c > 0 ? 'Positif : retirer l’image fait baisser l’accuracy, elle aide.' : c < 0 ? 'Négatif : le modèle fait mieux sans l’image, elle le trompe (classes 854442, 391990 et 950590 de la slide 47).' : 'Nul : l’image n’apporte rien pour ces données.'} Slide 41 : $0{,}86-0{,}70=+0{,}16$.`, 2);
    },
    // Étape 2 : proportions de contribution (slide 49 : 0,6160 et 0,0245 → 96 % / 4 %)
    share: () => {
      const t = pick([0.616, 0.42, 0.55, 0.3, 0.72]), i = pick([0.0245, 0.08, 0.15, 0.3, 0.05]);
      return mcq(R`MM-SHAP : $\phi_{\text{text}}=${fr(t, 4)}$ et $\phi_{\text{img}}=${fr(i, 4)}$. Quelle part de la décision revient au texte ?`, t / (t + i) * 100, [t * 100, (1 - i) * 100, t / i],
        R`Proportion $=\frac{\phi_{\text{text}}}{\phi_{\text{text}}+\phi_{\text{img}}}=\frac{${fr(t, 4)}}{${fr(t + i, 4)}}=${fr(t / (t + i) * 100, 1)}\ \%$. Slide 49 : $0{,}6160/(0{,}6160+0{,}0245)\approx96\ \%$ pour le texte, 4 % pour l’image.`, 1, ' %');
    },
    // Valeur de Shapley à deux joueurs (MM-SHAP compare deux entrées : texte et image)
    shap2: () => {
      const v0 = pick([0.1, 0.2, 0.15]), vT = v0 + pick([0.4, 0.5, 0.3]), vI = v0 + pick([0.05, 0.1, 0.2]), vTI = Math.max(vT, vI) + pick([0.05, 0.1, 0.15]);
      const phiT = 0.5 * (vT - v0) + 0.5 * (vTI - vI);
      return mcq(R`Score du modèle selon les entrées non masquées : $v(\emptyset)=${fr(v0, 2)}$, $v(\{T\})=${fr(vT, 2)}$, $v(\{I\})=${fr(vI, 2)}$, $v(\{T,I\})=${fr(vTI, 2)}$. Que vaut la valeur de Shapley du texte $\phi_T$ ?`, phiT, [vT - v0, vTI - vI, vTI - v0],
        R`Deux joueurs : chaque ordre d’arrivée a le poids $\frac{|S|!\,(n-|S|-1)!}{n!}=\frac12$. $\phi_T=\frac12[v(\{T\})-v(\emptyset)]+\frac12[v(\{T,I\})-v(\{I\})]=\frac12(${fr(vT - v0, 2)})+\frac12(${fr(vTI - vI, 2)})=${fr(phiT)}$. Prendre une seule des deux différences est l’erreur classique ; $\phi_T+\phi_I=v(\{T,I\})-v(\emptyset)$.`, 3);
    },
    // Taille de l'espace de recherche de FATE et statistiques de la recherche
    fate: () => {
      const F = pick([5, 4, 3]), Ei = pick([2, 3]), Et = pick([2, 3]), T = 2, m = pick(['size', 'frac', 'time']);
      const A = F * Ei * Et * T;
      if (m === 'size') return mcq(R`FATE : ${F} opérateurs de fusion, ${Ei} encodeurs d’image, ${Et} encodeurs de texte, 2 phases de fusion (intermédiaire, tardive). Combien de combinaisons $\alpha$ dans l’espace $A$ ?`, A, [F + Ei + Et + T, A / 2, F * Ei * Et],
        R`Chaque combinaison choisit un élément sur chaque axe : $|A|=${F}\times${Ei}\times${Et}\times2=${A}$. Slide 66 : $5\times2\times2\times2=40$. Additionner les choix ou oublier l’axe « phase » sont les erreurs classiques.`, 0);
      if (m === 'frac') { const done = pick([5, 4, 6, 8]); return mcq(R`Sur ${A} combinaisons, FATE en entraîne ${done} jusqu’au bout (les autres sont arrêtées : incompatibles ou sous la médiane). Quelle fraction est entraînée jusqu’au bout ?`, done / A * 100, [(A - done) / A * 100, done, 100 - done], R`$${done}/${A}=${fr(done / A * 100, 1)}\ \%$. Slide 67 : 5 sur 40, soit 12,5 % ; 4 arrêtées pour incompatibilité, 31 sous la médiane, couverture de $A$ : 100 %.`, 1, ' %'); }
      const full = pick([146, 120, 200, 90]), real = pick([73, 60, 50, 45]);
      return mcq(R`La recherche FATE dure ${real} min avec arrêt précoce et durerait ${full} min sans. Quel pourcentage de temps est économisé ?`, (1 - real / full) * 100, [real / full * 100, full - real, full / real * 100], R`$1-\frac{${real}}{${full}}=${fr((1 - real / full) * 100, 1)}\ \%$. Slide 67 : 1 h 13 min contre 2 h 26 min, soit 50 %.`, 1, ' %');
    },
    // Graphique en cascade SHAP : f(x) = E[f(X)] + somme des contributions
    cascade: () => {
      const base = pick([0.138, 0.2, 0.1]), c = [pick([0.18, 0.1, 0.22]), pick([0.13, 0.05, 0.08]), pick([0.11, 0.09, 0.04]), pick([0.09, 0.02, 0.06]), pick([0.02, 0.01, 0.03])];
      const s = c.reduce((a, b) => a + b);
      return mcq(R`Cascade SHAP de MultConcat : $E[f(X)]=${fr(base)}$ et contributions $+${c.map(x => fr(x)).join(',\\ +')}$ (interactions, titre, description, catégorie, image). Que vaut la sortie $f(x)$ ?`, base + s, [s, base, base + s - c[0]],
        R`Une explication SHAP est additive : $f(x)=E[f(X)]+\sum_j\phi_j=${fr(base)}+${fr(s)}=${fr(base + s)}$. Slide 50 : $0{,}138+0{,}53\approx0{,}673$ (arrondis). Oublier la valeur de base $E[f(X)]$ est le piège.`, 3);
    },
  };

  COURSE.add({
    id: 'c3', kind: 'Chapitre 3', seen: '2026-12-08',
    title: 'Défis des réseaux profonds : distribution, auto-supervision, multimodalité, explicabilité',
    short: 'Ch. 3 · Distribution & multimodal',
    source: 'Chapter3.1.pdf (20 slides) + Chapter3.2.pdf (76 slides)',
    pitch: 'Les quatre défis de l’IA moderne : accélérer l’entraînement (parallélisme de données et de modèle, AutoDist), apprendre avec peu d’étiquettes (auto-supervision, détection d’anomalies), combiner plusieurs modalités (MultConcat, FATE) et expliquer les décisions (H-XAI), puis les métriques pour valider un réseau aujourd’hui.',
    sections: [
      // ------------------------------------------------------------------
      {
        id: 'c3-defis', title: 'Les quatre défis de l’IA moderne et les métriques de validation', slides: '3.1 : 1-4, 17-19',
        summary: 'Quatre questions ouvertes du deep learning : peut-on faire confiance au modèle (XAI), comment accélérer l’entraînement (distribution), comment combiner plusieurs modalités (multimodal) et comment apprendre sans étiquettes (auto-supervision) ; en conclusion, un réseau se valide aujourd’hui sur sept familles de métriques, pas seulement la précision.',
        fiche: R`
${dl.why(R`<p>Les chapitres 1 et 2 apprenaient à construire et entraîner un réseau. Dans un vrai projet, quatre obstacles apparaissent : l’entraînement est trop lent, les données sont de plusieurs types, les étiquettes manquent, et personne ne fait confiance à une boîte noire. Le chapitre 3 donne une réponse de recherche (UMONS, ILIA) à chacun.</p>`)}
<p>Titre de la partie 1 : <b>Key challenges of modern DNN : distribution, explainability, self-supervised and multimodal learning</b> (S. A. Mahmoudi, O. Amel, 8 décembre 2026).</p>
<h4>Les quatre défis (slide 3)</h4>
${dl.table(['Question', 'Ce qu’elle recouvre', 'Réponse', 'Figure de la slide'], [
  ['Explainable and interpretable ?', 'Peut-on faire confiance aux modèles DL ? Pourquoi ? Quand ? Pourquoi choisir un modèle plutôt qu’un autre ?', '<b>XAI</b>', 'Input → <b>Black Box</b> → Output : « Internal behavior of the code is unknown »'],
  ['Slow training process ?', 'Accélérer l’entraînement ; exploiter des ressources distribuées (CPU/GPU)', '<b>Distributed Deep Learning</b>', R`Parameter Server : $W_{i+1}=\frac14\sum_{j=1}^{4}W_{i+1,j}$, machines 1 à 4`],
  ['Multimodal Learning ?', 'Gérer plusieurs modalités : images, vidéos, texte, signaux…', '<b>Multimodal Deep Learning</b>', 'CNN (image de girafe) + BLSTM (question « where is the giraffe ») → LSTM → « behind the fence »'],
  ['Self-supervised Learning ?', 'Données manquantes, étiquettes manquantes, étiquetage coûteux, détection d’anomalies et industrie 4.0', '<b>Self-supervised learning</b>', '(pas de figure)'],
])}
<h4>Plan (slides 2, 4, 14, 17)</h4>
<p>Introduction ; I. Challenge N° 01 : Distributed Deep Learning ; II. Challenge N° 04 : Self-supervised Learning ; III. Challenge N° 03 : Multimodal Deep Learning &amp; explainability ; Conclusion. La partie III est développée dans la présentation de thèse (Chapter3.2.pdf).</p>
${dl.slide(R`<p>Slide 2 : « Challenge N° 02 : Self-supervised Learning » ; slides 4, 14 et 17 : « Challenge N° 04 ». La numérotation saute (01, 04, 03). Slide 3 : « Expensive <b>labialization</b> » pour <i>labelization</i> (étiquetage). Slide 6 : data parallelism « (Zhang, <b>1990</b>) », la référence [2] de la slide 19 date de <b>1989</b>.</p>`)}
<h4>Conclusion : les métriques recommandées (slide 18)</h4>
${dl.table(['Famille', 'Ce qu’on mesure'], [
  ['<b>Precision</b>', 'métrique dépendant de la tâche'],
  ['<b>Loss</b>', 'métrique dépendant de la tâche'],
  ['<b>Training</b>', 'temps, consommation mémoire, consommation énergétique'],
  ['<b>Explainability</b>', 'faithfulness (fidélité), coherence, robustness, complexity, etc.'],
  ['<b>Inference</b>', 'temps, consommation mémoire, consommation énergétique'],
  ['<b>Modality contribution</b>', 'modalité, encodeur, fusion, VLM, etc.'],
  ['<b>Compatibility</b>', 'avec le matériel cible'],
])}
${oral(R`<p>La boîte noire de la slide 3 résume le problème de confiance : on voit l’entrée et la sortie, pas le raisonnement. La figure du VQA (<i>visual question answering</i>) montre le multimodal : un CNN encode l’image, un LSTM bidirectionnel la question, un LSTM génère la réponse « behind the fence ». La conclusion relie tout : un modèle « bon » n’est plus seulement précis ; il doit être rapide et sobre à l’entraînement (défi 1) et à l’inférence, explicable (défi 3), on doit savoir quelle modalité il utilise, et il doit tourner sur le matériel visé (un GPU modeste, un équipement embarqué).</p>`)}
${dl.traps([R`Training et Inference se mesurent tous deux en <b>temps, mémoire et énergie</b> ; l’explicabilité en fidélité, cohérence, robustesse, complexité.`, R`« Compatibility » concerne le <b>matériel cible</b>, pas la compatibilité entre modalités.`, R`Le défi « slow training » se résout par la <b>distribution</b> ; le manque d’étiquettes par l’<b>auto-supervision</b>.`, R`Précision et loss sont « dépendantes de la tâche » : pas de métrique universelle.`])}
${dl.recap([R`4 défis : XAI, distribution, multimodal, auto-supervision.`, R`7 familles de métriques : precision, loss, training, explainability, inference, modality contribution, compatibility.`, R`Coquilles : numérotation 01/04/03, « labialization », Zhang 1990 vs 1989.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c3-dist', title: 'Entraînement séquentiel, parallélisme de données et de modèle', slides: '3.1 : 5-8',
        summary: 'En séquentiel, les données mélangées passent par mini-batchs dans un seul réseau ; en parallélisme de données (Zhang), chaque cœur a une réplique complète du réseau et son propre mini-batch, puis les gradients sont synchronisés ; en parallélisme de modèle (Dean, 2012), le réseau est coupé en parties placées sur des GPU différents qui traitent le même mini-batch à la suite.',
        fiche: R`
${dl.why(R`<p>Un grand réseau sur de grandes données peut demander des jours d’entraînement sur une machine. Deux idées pour répartir le travail : <b>partager les données</b> (chaque machine voit une partie des exemples avec une copie du réseau) ou <b>partager le modèle</b> (chaque machine porte une partie des couches).</p>`)}
<h4>Processus séquentiel (slide 5)</h4>
${dl.ul([R`Les données du <b>trainset</b> sont <b>mélangées</b> : $d_1, d_3, d_4, d_6, d_2, d_5, d_7, d_8$ (cases foncées puis claires).`, R`Plusieurs données sont <b>regroupées</b> : mini-batch de taille 2, d’abord $[d_1, d_3]$.`, R`1) <b>Propagation avant</b> du mini-batch dans le réseau de neurones ; puis perte, rétropropagation, mini-batch suivant.`])}
<h4>[2] Data parallelism (Zhang, slides 6-7)</h4>
${dl.def(R`Chaque <b>cœur</b> (Cœur 1, Cœur 2) possède une <b>réplique complète</b> du réseau (Réplica 1, Réplica 2) et reçoit un <b>mini-batch différent</b> ($[d_1,d_3]$ pour le cœur 1, $[d_2,d_5]$ pour le cœur 2). Sur chaque cœur : <b>1) propagation avant</b>, <b>2) perte</b>, <b>3) synchronisation du gradient</b> (les gradients des cœurs se rejoignent au nœud $\Sigma$), <b>4) rétropropagation</b> avec le gradient commun. Puis chaque cœur charge son <b>mini-batch suivant</b>.`)}
${axes([['Losange Σ', R`Le point de rencontre : les gradients des deux cœurs sont sommés (ou moyennés), puis le résultat repart vers la rétropropagation de <b>chaque</b> cœur. Les répliques restent identiques.`], ['Flèches pleines / pointillées', R`Les données du cœur 1 ($d_1$, $d_3$) et celles du cœur 2 ($d_2$, $d_5$) : chaque cœur voit des exemples différents.`], ['⊗ (slide 7)', R`Les points d’échange où chaque cœur dépend de l’autre : la synchronisation est un point d’attente (le cœur le plus lent fixe le rythme).`]])}
<h4>[3] Model parallelism (Dean, 2012, slide 8)</h4>
${dl.def(R`Le réseau est <b>découpé</b> : <b>Partie 1</b> (premières couches) sur le <b>GPU 1</b>, <b>Partie 2</b> (dernières couches) sur le <b>GPU 2</b>. Un même mini-batch ($[d_4, d_6]$ sur la figure) traverse : <b>1) propagation avant</b> (GPU 1) → <b>2) propagation avant</b> (GPU 2) → <b>3) perte</b> (GPU 2) → <b>4) rétropropagation</b> (GPU 2) → <b>5) rétropropagation</b> (GPU 1). Puis « chargement du mini-batch suivant dans le GPU 1 ».`)}
${dl.table(['', 'Data parallelism', 'Model parallelism'], [
  ['Ce qu’on découpe', 'Les <b>données</b> (mini-batchs différents)', 'Le <b>modèle</b> (couches différentes)'],
  ['Chaque unité porte', 'Une copie <b>complète</b> du réseau', 'Une <b>partie</b> du réseau'],
  ['Échange', 'Les <b>gradients</b> (synchronisation)', 'Les <b>activations</b> (avant) et les gradients (arrière) entre parties'],
  ['Référence du cours', 'Zhang (1989/1990), Connection Machine CM-2', 'Dean et al. (2012), Large scale distributed deep networks'],
  ['Quand', 'Le modèle tient dans une machine, les données sont nombreuses', 'Le modèle est trop gros pour la mémoire d’un GPU'],
])}
${dl.ex(R`<p>Serveur de paramètres (figure de la slide 3) : 4 machines calculent chacune $W_{i+1,j}$ sur leurs données ; le serveur renvoie $W_{i+1}=\frac14\sum_{j=1}^{4}W_{i+1,j}$. Si elles proposent $0{,}2$, $0{,}4$, $0{,}6$ et $0{,}4$, le serveur renvoie $1{,}6/4=0{,}4$ à tout le monde.</p>`, 'Le serveur de paramètres')}
${dl.plus(R`<p>En parallélisme de données synchrone, $N$ cœurs avec des mini-batchs de $b$ exemples équivalent à un mini-batch de $N\times b$ : on ajuste souvent le taux d’apprentissage en conséquence. En parallélisme de modèle naïf, un GPU attend pendant que l’autre calcule ; on remplit ce temps mort en découpant le mini-batch en micro-batchs (<i>pipeline</i>).</p>`)}
${dl.traps([R`Data parallelism : <b>même modèle, données différentes</b> ; model parallelism : <b>même données, morceaux de modèle différents</b>.`, R`En data parallelism, l’étape 3 est la <b>synchronisation du gradient</b>, avant la rétropropagation (étape 4).`, R`En model parallelism, la rétropropagation part du <b>dernier</b> GPU (étape 4, GPU 2) puis revient au premier (étape 5, GPU 1).`, R`La perte se calcule sur le GPU qui porte la <b>sortie</b> (GPU 2).`, R`Le mini-batch séquentiel de la slide 5 a une taille de <b>2</b>, après mélange.`])}
${dl.recap([R`Séquentiel : mélange, mini-batch de 2, avant / perte / arrière.`, R`Data parallel : répliques complètes, mini-batchs différents, synchronisation Σ des gradients (Zhang).`, R`Model parallel : parties du réseau sur GPU 1 et GPU 2, 5 étapes (Dean, 2012).`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c3-autodist', title: 'AutoDist : distribuer automatiquement l’entraînement', slides: '3.1 : 9-13',
        summary: 'Quatre questions pratiques (surveiller les ressources, choisir l’approche, les hyperparamètres, le nombre de ressources) ; réponse : la thèse de J.-S. Lerat (21 novembre 2025) et le framework AutoDist (Profiler, Predictor, Tuner, Trainer), testé sur un cluster HPC (Grid’5000) et sur une infrastructure modeste de 6 PC à RTX 4060 Ti, avec des accélérations de 1 à 243 fois.',
        fiche: R`
${dl.why(R`<p>Savoir qu’il existe deux façons de distribuer ne dit pas laquelle choisir pour <b>son</b> réseau, avec <b>ses</b> machines, ni avec quels hyperparamètres. AutoDist automatise ces choix.</p>`)}
<h4>Les défis (slide 9)</h4>
${dl.ul([R`<b>02</b> approches : Data Parallelism et Model Parallelism.`, R`Besoin de <b>surveiller la consommation de ressources</b> du deep learning ?`, R`Quelle approche est adaptée à la distribution ?`, R`Quels <b>hyperparamètres</b> utiliser en entraînement distribué ?`, R`Combien de ressources peut-on exploiter ?`, R`Réponse : thèse de <b>Jean-Sébastien Lerat</b>, <b>21 novembre 2025</b> → <b>AutoDist</b> : <b>Auto</b>matic <b>DI</b>stributed and <b>S</b>ynchronous <b>T</b>raining framework.`])}
<h4>Le cycle AutoDist (slide 10)</h4>
${dl.table(['Bloc', 'Rôle (lecture de la figure)'], [
  ['DL application', 'L’application à entraîner (vision industrielle : chaîne de production, caméra)'],
  ['<b>Auto-DIST Profiler</b>', 'Mesure la consommation de ressources (courbe et barres croissantes)'],
  ['<b>Auto-DIST Predictor</b>', 'Prédit la meilleure stratégie : <b>GPU</b>, <b>Model Parall</b>, <b>Data Parallel</b>, <b>Distribute</b>'],
  ['<b>Auto-DIST Tuner</b>', 'Règle les hyperparamètres de l’entraînement distribué (histogramme, zone entourée en vert)'],
  ['<b>Auto-DIST Trainer</b>', 'Lance l’entraînement rapide (compteur « SPEED »), et la boucle revient à l’application'],
])}
<h4>Montage expérimental (slide 11)</h4>
${dl.table(['', '<b>HPC</b> : Grid’5000 (ordonnancement par orchestrateur)', '<b>Modest</b> : peu de machines homogènes (HEH.be)'], [
  ['Machines', '6 machines (site de Lille)', '6 machines RTX 4060 Ti'],
  ['GPU', '2 × NVIDIA Tesla P100-PCIE-16GB', 'Nvidia RTX 4060 Ti'],
  ['CPU', 'Intel Xeon Gold 6126', 'Intel i5-13500'],
  ['RAM', '192 GiB', '2 × 32 GB'],
  ['Stockage', 'SSD SATA Intel 480 Go', 'Samsung SSD 990 PRO 2 TB'],
  ['Réseau', '<b>2 × 25 Gbps</b>', '<b>1 × 1 Gbps</b>'],
])}
<h4>Résultats : speedup (slide 12)</h4>
${dl.table(['Cas d’usage', 'Grid 5000 CPU', 'Grid 5000 GPU', 'Modeste CPU', 'Modeste GPU'], [
  ['MLP-MQTT', '18,049x', '4,579x', '15,310x', '<b>243,402x</b>'],
  ['CNN-PCB', '2,240x', '2,061x', '1,153x', '1,233x'],
  ['LSTM-Machines', '5,817x', '4,734x', '2,255x', '7,117x'],
  ['LSTM-RTM', '1,598x', '3,466x', '14,706x', '5,403x'],
  ['AlexNet', '1,133x', '2,597x', '3,328x', '1,618x'],
  ['MobileNet', '2,206x', '1,326x', '2,273x', '1,123x'],
  ['ResNet', '1,208x', '1,247x', '3,123x', '1,008x'],
  ['ViT', '1,124x', '1,739x', '3,365x', '1,138x'],
])}
${axes([['Virgule', R`Décimale (notation belge) : « 18,049x » veut dire environ <b>18 fois</b> plus rapide, pas 18 049 fois.`], ['Speedup', R`$T_{\text{référence}}/T_{\text{AutoDist}}$ : supérieur à 1 = plus rapide. Toutes les valeurs du tableau sont au-dessus de 1.`], ['Extrêmes', R`Le plus grand : MLP-MQTT sur GPU modeste (≈ 243 fois) ; le plus petit : ResNet sur GPU modeste (1,008x, quasiment aucun gain).`]])}
<p>Slide 13 : démo d’AutoDist sur le cas d’usage <b>CNN-PCB</b> (cartes de circuits imprimés).</p>
${oral(R`<p>Le message attendu : la distribution n’est pas « plus de machines = plus vite » de façon uniforme. Le gain dépend du modèle (petit MLP ou gros ViT), du matériel (CPU ou GPU) et du réseau entre machines : l’infrastructure modeste n’a qu’un lien à 1 Gbps, contre 2 × 25 Gbps sur Grid’5000, donc chaque synchronisation coûte plus cher. D’où l’intérêt d’un outil qui <b>mesure</b> d’abord (Profiler), <b>décide</b> ensuite (Predictor) et <b>règle</b> les hyperparamètres (Tuner). Autre message : même un parc de PC de bureau (HEH) obtient des accélérations utiles, comparables au HPC sur plusieurs cas.</p>`)}
${dl.slide(R`<p>Le 243,402x de MLP-MQTT sur GPU modeste est hors d’échelle par rapport au reste du tableau (tous les autres sont sous 19). La slide ne précise pas la référence de temps ; retiens le chiffre tel qu’il est écrit et son statut de maximum.</p>`)}
${dl.traps([R`« 18,049x » : virgule décimale, environ 18 fois.`, R`AutoDist = <b>Automatic DIstributed and Synchronous Training</b> (synchrone, pas asynchrone).`, R`Ordre du cycle : Profiler → Predictor → Tuner → Trainer.`, R`Le réseau de l’infrastructure modeste : <b>1 × 1 Gbps</b> ; Grid’5000 : <b>2 × 25 Gbps</b>.`, R`Grid’5000 : 2 GPU <b>Tesla P100</b> 16 Go par machine, 192 GiB de RAM ; modeste : 1 RTX 4060 Ti, 2 × 32 GB.`, R`Thèse de J.-S. Lerat soutenue le <b>21 novembre 2025</b>.`])}
${dl.recap([R`AutoDist : Profiler, Predictor (GPU / model / data / distribute), Tuner, Trainer.`, R`HPC Grid’5000 (Lille, P100, 2×25 Gbps) contre 6 PC RTX 4060 Ti (1 Gbps).`, R`Speedups de 1,008x à 243,402x ; démo CNN-PCB.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c3-ssl', title: 'Apprentissage auto-supervisé et détection d’anomalies', slides: '3.1 : 14-16',
        summary: 'Dans l’industrie, les étiquettes manquent ou sont inconnues : on apprend avec moins de données annotées grâce à l’auto-supervision ; pour les anomalies de cartes électroniques (PCB), PatchCore compare les patchs d’une image à une banque de patchs normaux, et CutPaste apprend l’aspect normal en fabriquant des anomalies artificielles ; démonstrateur AIDA pour le contrôle qualité.',
        fiche: R`
${dl.why(R`<p>Sur une chaîne de production, les pièces défectueuses sont rares, variées et souvent inconnues à l’avance : impossible de constituer un grand jeu étiqueté « défaut / pas défaut ». Il faut apprendre surtout à partir d’images <b>normales</b>, sans étiquettes.</p>`)}
${dl.def(R`<b>Contexte</b> : détecter et compter des pièces de <b>PCB</b> (cartes de circuits imprimés) et leurs anomalies en environnement industriel.<br><b>Problème</b> : étiquettes <b>manquantes et inconnues</b>.<br><b>Objectif</b> : apprendre avec <b>moins de données annotées</b> grâce au <b>Self-Supervised Learning (SSL)</b>.`)}
${dl.table(['Solution', 'Principe (slide 15)'], [
  ['<b>PatchCore</b> [6] (Roth et al., CVPR 2022)', 'Détecte les anomalies en <b>comparant les features des patchs de l’image</b> à une <b>banque mémoire d’échantillons normaux</b>'],
  ['<b>CutPaste</b> [7]', 'Apprend les motifs visuels <b>normaux</b> par entraînement auto-supervisé, à l’aide d’<b>anomalies générées artificiellement</b>'],
])}
<p>Slide 16 : démonstrateur <b>AIDA</b>, « Towards <b>AI-D</b>riven <b>A</b>utomation for Quality Control » : un bras robotisé avec caméra au-dessus d’un tapis roulant de pièces.</p>
${oral(R`<p>L’idée de l’auto-supervision : fabriquer la supervision à partir des données elles-mêmes. CutPaste découpe un morceau d’une image normale et le recolle ailleurs : le réseau apprend à distinguer l’image intacte de l’image « rapiécée ». Pour réussir, il doit apprendre à quoi ressemble une pièce normale ; une vraie anomalie, jamais vue, s’écartera de cette représentation. PatchCore ne s’entraîne même pas sur des défauts : il découpe les images normales en patchs, garde leurs features (extraites par un réseau pré-entraîné) dans une banque mémoire, et pour une nouvelle image, mesure la distance de chaque patch à son plus proche voisin normal. Un patch loin de tout patch normal = anomalie, et on sait <b>où</b> elle est.</p>`)}
${dl.plus(R`<p>Auto-supervision en général : une <b>tâche prétexte</b> sans étiquettes humaines (prédire une partie cachée, reconnaître une transformation, rapprocher deux vues d’une même image), puis on réutilise la représentation apprise pour la vraie tâche avec peu d’étiquettes. PatchCore, à proprement parler, n’entraîne aucun réseau : il réutilise des features pré-entraînées et n’a besoin que d’images normales (c’est pourquoi le cours le range parmi les solutions « sans étiquettes »).</p>`)}
${dl.traps([R`PatchCore compare des <b>patchs</b> à une banque d’échantillons <b>normaux</b> (pas à une banque d’anomalies).`, R`CutPaste génère des anomalies <b>artificielles</b> pour apprendre le <b>normal</b>.`, R`Le problème de départ : étiquettes <b>manquantes et inconnues</b>, pas un manque d’images.`, R`AIDA vise le <b>contrôle qualité</b> (Quality Control), pas la maintenance prédictive.`])}
${dl.recap([R`PCB : détecter et compter pièces et anomalies ; étiquettes manquantes → SSL.`, R`PatchCore : patchs vs banque mémoire normale ; CutPaste : anomalies artificielles.`, R`AIDA : AI-Driven Automation for Quality Control.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c3-modal', title: 'Modalités et apprentissage multimodal', slides: '3.2 : 1-13',
        summary: 'Une modalité est la manière dont un événement est perçu ou enregistré ; les modalités sont hétérogènes (structure, nature, encodeurs) mais connectées (redondance, unicité, synergie) ; l’apprentissage multimodal les apprend ensemble pour capter leurs interactions, avec six défis (Liang, Zadeh & Morency, 2022) ; la thèse répond à trois questions : fusionner (MultConcat), expliquer (H-XAI), choisir l’architecture (FATE).',
        fiche: R`
${dl.why(R`<p>Le cerveau humain traite séparément ce qu’il voit, entend, touche, puis relie tout sans effort (slide 2 : « process diverse inputs <b>independently</b>, smoothly <b>connect</b> them »). L’IA traditionnelle a un modèle par modalité (une IA pour l’image, une pour l’audio, une pour la vidéo, une pour le texte, slide 3). L’IA moderne doit faire comme le cerveau : les lunettes Meta voient l’Atomium, entendent « What am I looking at ? » et répondent « You’re looking at the Atomium, built for the 1958 Brussels World’s Fair. It represents an iron crystal magnified 165 billion times » (slide 4).</p>`)}
<p>Partie 2 : présentation de thèse « <b>Multimodal and explainable Learning using Fusion Architecture Through Exploration</b> » (durée annoncée 45 min ; numediart, inforTech, TRAIL, UMONS, ILIA).</p>
<h4>IA multimodale (slide 5)</h4>
<p>Image, séquence, texte → <b>modèle multimodal</b> → prédictions. Trois verbes : <b>Combine</b> (fusionner), <b>Design</b> (concevoir l’architecture), <b>Interpret</b> (expliquer).</p>
${dl.def(R`<b>Modalité</b> (Liang, Zadeh &amp; Morency, 2022) : la manière dont un événement est <b>perçu ou enregistré</b> : un signal d’un capteur, ou une représentation construite à partir de lui.<br>Du plus <b>brut</b> (proche du capteur) au plus <b>abstrait</b> (loin du capteur) : audio (enregistrement de parole), image (photo), vidéo (flux caméra), texte (mots, phrases), tabulaire (âge, résultats de tests).<br><b>Multimodalité</b> : le même patient observé par plusieurs modalités : radio du thorax (image), « Cough and fever for five days » (texte, note du médecin), âge 67, température 39,2 °C (tabulaire) → diagnostic : <b>pneumonie</b>.`)}
<h4>Des modalités hétérogènes (slide 7)</h4>
${dl.table(['', 'Image', 'Texte', 'Audio, séries temporelles', 'Tabulaire'], [
  ['Structure', 'grille 2-D de pixels', 'séquence de tokens', 'signal 1-D dans le temps', 'ensemble fixe de features'],
  ['Nature', 'continue, spatiale', 'discrète, symbolique', 'continue, temporelle', 'nombres et catégories'],
  ['Encodeurs typiques', 'CNN, Transformer', 'RNN, LSTM, Transformer', 'CNN, LSTM, Transformer', 'MLP, Transformer'],
])}
<p><b>L’hétérogénéité est un spectre</b>, pas une propriété oui / non : <b>faible</b> (deux photos, même caméra), <b>moyenne</b> (une image RGB et sa carte de profondeur), <b>forte</b> (une image et un texte).</p>
<h4>… mais connectées (slide 8)</h4>
${dl.table(['Notion', 'Définition', 'Exemple (radio + note)'], [
  ['<b>Redondance</b>', 'la même information dans plusieurs modalités', '« un problème pulmonaire » (dans les deux)'],
  ['<b>Unicité</b> (uniqueness)', 'information portée par une seule modalité', 'anatomie du poumon (image seule) ; fièvre depuis cinq jours (texte seul)'],
  ['<b>Synergie</b>', 'information nouvelle qui n’apparaît qu’en combinant', 'le diagnostic, qu’aucune modalité seule ne donne'],
])}
<p>« Les <b>connexions</b> vivent dans les données ; les <b>interactions</b> se produisent dans le modèle quand on combine les modalités. H-XAI mesure les deux (étape 2). »</p>
<h4>Apprentissage multimodal et ses six défis (slide 9)</h4>
<p>Apprendre à partir de plusieurs modalités <b>ensemble</b>, pour que le modèle capte les interactions intermodales qu’une seule modalité manquerait.</p>
${dl.table(['Défi', 'But', 'Exemple de la slide', 'Thèse'], [
  ['<b>Representation</b>', 'résumer toutes les modalités en embeddings utiles (fusion, coordination, fission)', '', 'MultConcat, FATE'],
  ['<b>Alignment</b>', 'trouver quelles parties de chaque modalité se correspondent', 'une étape de recette ↔ son extrait vidéo', ''],
  ['<b>Reasoning</b>', 'combiner les indices en plusieurs étapes', 'visual question answering', ''],
  ['<b>Generation</b>', 'produire une modalité à partir d’une autre', 'texte → image, légende', ''],
  ['<b>Transference</b>', 'qu’une modalité riche aide une plus faible', 'la profondeur aide un modèle RGB', ''],
  ['<b>Quantification</b>', 'comprendre comment et pourquoi le modèle fonctionne', 'quelle modalité pilote la décision ?', 'H-XAI'],
])}
<h4>Questions de recherche (slide 12)</h4>
<ol><li>Comment <b>fusionner</b> efficacement des modalités hétérogènes sans perdre l’information propre à chacune ? → Contribution 1 (<b>MultConcat</b>).</li><li>Peut-on quantifier et <b>interpréter</b> la contribution de chaque modalité de façon compréhensible, <b>sans modifier</b> les mécanismes internes du modèle ? → Contribution 2 (<b>H-XAI</b>).</li><li>Pour un problème multimodal donné, quelle est l’<b>architecture</b> optimale ? → Contribution 3 (<b>FATE</b>).</li></ol>
${oral(R`<p>La slide 6 place les modalités sur un axe : l’audio et l’image sont presque le signal du capteur, le tabulaire est déjà une abstraction (quelqu’un a mesuré et codé l’âge). Plus deux modalités sont éloignées sur cet axe et différentes de structure, plus il est difficile de les fusionner : une image et sa carte de profondeur partagent la même grille de pixels, une image et un texte n’ont rien en commun. C’est pour cela qu’on donne à chaque modalité <b>son propre encodeur</b> (CNN pour l’image, Transformer ou LSTM pour le texte, MLP pour le tabulaire), avant de chercher comment combiner leurs sorties.</p>`)}
${dl.traps([R`La <b>synergie</b> est l’information qui n’apparaît <b>qu’en combinant</b> ; la redondance est la même information répétée.`, R`L’hétérogénéité est un <b>spectre</b> : image RGB + profondeur = hétérogénéité <b>moyenne</b>.`, R`Encodeurs typiques du tabulaire : <b>MLP</b>, Transformer (pas CNN).`, R`Quantification (quelle modalité pilote la décision) = le défi traité par <b>H-XAI</b> ; Representation = MultConcat et FATE.`, R`Les connexions sont dans les <b>données</b>, les interactions dans le <b>modèle</b>.`, R`Dans la table des matières (slide 10), FATE est la partie 04 ; les en-têtes des slides FATE indiquent « 05 » (coquille).`])}
${dl.recap([R`Modalité : façon dont un événement est perçu ou enregistré ; du brut à l’abstrait.`, R`Hétérogènes (structure, nature, encodeur ; spectre faible / moyen / fort) mais connectées (redondance, unicité, synergie).`, R`6 défis : representation, alignment, reasoning, generation, transference, quantification.`, R`Fuser : MultConcat ; expliquer : H-XAI ; choisir l’architecture : FATE.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c3-multconcat', title: 'MultConcat : l’opérateur de fusion proposé', slides: '3.2 : 14-20, 36',
        summary: 'Chaque modalité passe par son propre encodeur (image ℝ²⁰⁴⁸, texte ℝ⁷⁶⁸, tabulaire ℝ³²), une couche linéaire + ReLU les projette dans un espace commun, puis MultConcat garde deux vues : le produit terme à terme Z (interactions intermodales) et la concaténation C (features propres à chaque modalité) ; MultConcat = C ‖ Z ; léger, extensible, mais seulement en fusion intermédiaire et dépendant d’encodeurs robustes.',
        fiche: R`
${dl.why(R`<p>La concaténation simple garde tout, mais laisse le classifieur découvrir seul les interactions. Le produit capte les interactions, mais écrase l’information propre à chaque modalité (un zéro dans une modalité annule tout). MultConcat garde les deux.</p>`)}
<h4>La construction, étape par étape (slides 17-20)</h4>
<ol>
<li><b>Chaque modalité est encodée par son propre réseau</b> : $g_{\text{img}}$, $g_{\text{txt}}$, $g_{\text{tab}}$.</li>
<li><b>… qui produit un embedding latent par modalité</b>, de tailles différentes : image $\mathbb R^{2048}$, texte $\mathbb R^{768}$, tabulaire $\mathbb R^{32}$ (« mais chaque embedding vit dans un espace vectoriel différent »).</li>
<li><b>Une couche linéaire + ReLU les projette dans un espace partagé</b> : $out_i$, tous de la <b>même taille</b>.</li>
<li><b>MultConcat garde deux vues complémentaires</b> :
$$Z=\bigodot_i out_i\quad\text{(interactions intermodales)}\qquad C=\big\|_i\,out_i\quad\text{(features propres à chaque modalité)}$$
$$\text{MultConcat}=C\,\|\,Z$$</li>
</ol>
${axes([[R`$\bigodot$`, R`Produit <b>terme à terme</b> (de Hadamard) : la composante $k$ de $Z$ est le produit des composantes $k$ de toutes les modalités. Il faut des vecteurs de même taille.`], [R`$\|$`, R`<b>Concaténation</b> : on met les vecteurs bout à bout.`], ['Couleurs (slides 18-20)', 'Rouge = image, bleu = texte, vert = tabulaire, violet = $Z$ (le mélange). La longue barre rouge-bleu-vert est $C$.']])}
${dl.ex(R`<p>Trois modalités projetées en dimension 256 : $C$ a $3\times256=768$ composantes, $Z$ en a 256, et le vecteur MultConcat $C\,\|\,Z$ en a $1\,024$, envoyé au classifieur (une couche FC). Sans projection, on ne pourrait pas multiplier un vecteur de 2048 par un de 768.</p>`, 'Les dimensions')}
<h4>Lignes directrices (slide 36)</h4>
${dl.table(['Avantages', 'Propriétés (limites)'], [
  ['Capte l’information <b>inter et intra</b> modalité (partie <b>mult</b>)', 'Ne convient qu’à la <b>fusion intermédiaire</b>'],
  ['Préserve l’information <b>propre à chaque modalité</b> (partie <b>concat</b>)', 'Dépend d’<b>encodeurs robustes</b>'],
  ['<b>Extensible</b> à plusieurs modalités', ''],
  ['<b>Léger</b> (2,18 M paramètres, comme add/mean/mul ; l’attention : 3,18 M)', ''],
])}
${oral(R`<p>Pourquoi seulement la fusion intermédiaire ? MultConcat travaille sur les <b>embeddings</b> (des vecteurs riches) ; en fusion tardive on ne combine que des scores de classes déjà décidés, il n’y a plus d’interactions à capturer. Pourquoi des encodeurs robustes ? Le produit $Z$ amplifie les défauts : si un encodeur produit des features peu fiables, il les multiplie dans toutes les composantes. Les cas d’usage le montrent : excellent avec SlowFast, mauvais avec C3D ou TimeSformer.</p>`)}
${dl.slide(R`<p>Slides 15 et 16 : captures d’animation presque vides dans le PDF ; on devine en filigrane « MultConcat, a multimodal fusion operator » et « MultConcat $=C\,\|\,Z$ ». Slide 20 : la vue $C$ est étiquetée « modality-specific features », la vue $Z$ « cross-modal interactions ».</p>`)}
${dl.traps([R`$Z$ = <b>produit</b> terme à terme (interactions) ; $C$ = <b>concaténation</b> (spécifique à chaque modalité). Ne pas les inverser.`, R`MultConcat $=C\,\|\,Z$ : on <b>concatène</b> les deux vues (pas une somme).`, R`Il faut d’abord projeter dans un espace commun (Linear + ReLU) : le produit exige la même dimension.`, R`Dimensions natives de la slide 18 : image 2048, texte 768, tabulaire 32.`, R`Limites : <b>fusion intermédiaire seulement</b>, encodeurs robustes nécessaires.`])}
${dl.recap([R`Encodeur par modalité → projection Linear + ReLU → $Z=\bigodot out_i$ et $C=\|\,out_i$ → $C\,\|\,Z$.`, R`Mult = interactions ; concat = information propre.`, R`Léger, extensible ; intermédiaire seulement ; encodeurs robustes.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c3-cas', title: 'MultConcat sur trois cas réels', slides: '3.2 : 21-35',
        summary: 'Douanes (code SH de 2 144 déclarations, 16 classes : +10,6 points de top-3 face au texte seul), chantiers ferroviaires (1 632 actions dangereuses simulées, RGB + profondeur : 0,893 avec SlowFast) et Alzheimer (ADNI, 1 179 IRM + données cliniques : 0,992, fusion intermédiaire meilleure que tardive, MLP tabulaire meilleur que ClinicalBERT).',
        fiche: R`
${dl.why(R`<p>Un opérateur de fusion se juge sur des données réelles et variées : texte + image (douane), image + profondeur (sécurité), IRM 3D + tableau clinique (médecine). Chaque cas apporte une leçon différente.</p>`)}
<h4>Cas 1 : prédiction du code SH pour la détection de fraude douanière (slides 21-25)</h4>
${dl.ul([R`Partenaires : Université de Liège, Euroterminal, <b>e-Origin</b>. But : automatiser la validation des déclarations → prédire le code <b>SH</b> (Harmonized System). Exemple : <b>90 07 91</b> = chapitre 90, position (heading) 07, sous-position 91.`, R`Les solutions sont souvent <b>unimodales</b> (information textuelle) ; on étudie l’effet d’ajouter l’<b>image du produit</b>.`, R`Modalités : image du produit + informations produit (description de facture « wires », catégorie « wires cables », titre « awg colors mix stranded wire kit… »).`, R`Données : <b>2 144 déclarations</b> fournies par e-Origin, <b>16 classes HS6</b> uniques. Entrées : description de facture (D), catégorie (C), titre (T), image (I) → classifieur FC → code SH.`])}
${dl.table(['Fusion', 'Image', 'Texte', 'Modalités', 'Top-1', 'Top-3', 'Top-5'], [
  ['MultConcat', 'ViT', 'SimCSE', 'I,T,D,C', '<b>0,653</b>', '0,929', '0,977'],
  ['Concat', 'ViT', 'SimCSE', 'I,T,D,C', '0,624', '0,924', '0,977'],
  ['LMF', 'ViT', 'SimCSE', 'I,T,D,C', '0,088', '0,188', '0,347'],
  ['<b>MultConcat</b>', '<b>ResNet50</b>', '<b>SimCSE</b>', 'I,T,D,C', '0,612', '<b>0,935</b>', '<b>0,982</b>'],
  ['Concat', 'ResNet50', 'SimCSE', 'I,T,D,C', '0,571', '0,924', '0,977'],
  ['MultConcat', 'CLIP', 'SimCSE', 'I,T,D,C', '0,629', '0,918', '0,977'],
  ['MultConcat', '/', 'SimCSE', 'T,D,C', '0,647', '0,930', '0,970'],
  ['Baseline', '/', 'SimCSE', 'D', '0,500', '0,829', '0,906'],
  ['Baseline', 'ViT', '/', 'I', '0,394', '0,729', '0,847'],
  ['Baseline', 'CLIP', '/', 'I', '0,482', '0,806', '0,894'],
])}
<p>Message : résultats sous-optimaux en unimodal (description seule) ; la fusion multimodale dépasse les méthodes classiques ; <b>+10,6 % de top-3</b> par rapport au modèle unimodal ($0{,}935-0{,}829=0{,}106$, des points de pourcentage).</p>
${dl.table(['+ Concat', 'Opération', 'Params', 'Acc', 'Top-3', 'Top-5'], [
  ['True', 'add', '2,18 M', '0,700', '0,929', '0,965'],
  ['True', '<b>attention</b>', '<b>3,18 M</b>', '0,671', '<b>0,947</b>', '<b>0,976</b>'],
  ['True', 'mean', '2,18 M', '0,700', '0,924', '0,959'],
  ['True', '<b>mul</b> (= MultConcat)', '2,18 M', '<b>0,706</b>', '0,929', '0,959'],
  ['False', 'add', '2,18 M', '0,682', '0,935', '0,959'],
  ['False', 'attention', '3,18 M', '0,582', '0,818', '0,888'],
  ['False', 'mean', '2,18 M', '0,682', '0,935', '0,959'],
  ['False', 'mul', '2,18 M', '0,647', '0,829', '0,882'],
])}
<p>Étude d’ablation (slide 25) : <b>mul</b> est meilleur en top-1, l’<b>attention</b> en top-3 et top-5 ; l’attention ajoute des paramètres → <b>plus coûteuse</b>. Ajouter la concaténation améliore presque toutes les opérations (mul : 0,647 → 0,706).</p>
<h4>Cas 2 : reconnaissance d’actions dangereuses RGB-D (slides 26-30)</h4>
${dl.ul([R`Partenaire : Infrabel (INFRA SECURE). But : surveiller automatiquement les chantiers → prédire les actions dangereuses. Souvent unimodal (image RGB) ; effet d’ajouter la <b>carte de profondeur</b>.`, R`Données : <b>1 632 actions dangereuses simulées</b> avec le moteur de jeu <b>Unity</b>, fournies par Infrabel, <b>seulement des flux RGB</b> (séquences d’images) ; cartes de profondeur <b>générées ensuite avec Monodepth</b>.`, R`Classes : 1 – No Danger ; 2 – Danger, subdivisé en <b>Cabin-Worker</b>, <b>Bucket-Worker</b>, <b>Track-Excavator</b>.`, R`Méthodo : ① backbone unique → classifieur ; ② backbones pré-entraînés RGB et Depth (<b>poids gelés</b>) → $Z_{rgb}$, $Z_{depth}$ → fusion au niveau des features (multiplication, moyenne, max, addition, concaténation, MultConcat, gated fusion) → FC + ReLU → softmax.`])}
${dl.table(['Backbone', 'RGB seul', 'Profondeur seule', 'MultConcat RGB-D'], [['C3D (CNN)', '<b>0,806</b>', '0,786', '0,675'], ['TimeSformer (Transformer)', '<b>0,7901</b>', '0,7572', '0,465'], ['SlowFast (CNN)', '0,8601', '0,7984', '<b>0,893</b>']])}
<p>Messages : MultConcat convient à l’encodeur <b>SlowFast</b> ; les modèles font mieux avec RGB seul (l’<b>apparence compte</b>). t-SNE (slide 30) : les embeddings RGB forment des groupes qui se chevauchent ; RGB + profondeur avec MultConcat sépare mieux les groupes (un groupe séparé pour les actions <b>sûres</b>).</p>
<h4>Cas 3 : diagnostic multimodal d’Alzheimer (slides 31-35)</h4>
${dl.ul([R`Partenaires : Faculté de médecine et de pharmacie (UMONS), CHU Ambroise Paré, ISIA Lab. But : automatiser le diagnostic ; effet de fusionner <b>IRM</b> et <b>historique du patient</b> ; importance de la <b>représentation d’entrée</b> de chaque modalité.`, R`Jeu <b>ADNI</b> : <b>1 179</b> échantillons, IRM 3D pondérée <b>T1</b>, collection ADNI-1 1,5 T (suivis jusqu’en 2011), téléchargée en février 2025. AD : 152 participants, 433 IRM, âge moyen 76,80 ; CN (sains) : 179 participants, 746 IRM, âge moyen 77,44.`, R`Prétraitement tabulaire : sélection de colonnes avec des experts → imputation → mise à l’échelle. IRM : IRM d’origine → recalage affine → <b>skull stripping</b> (retrait du crâne), en vues axiale, sagittale, coronale.`, R`Représentations : IRM en <b>2D</b> (coupe coronale du milieu, VGG16) ou <b>3D</b> (DenseNet3D) ; clinique en <b>tabulaire</b> (TabEncoderMLP) ou <b>sérialisée en texte</b> (ClinicalBERT).`])}
${dl.table(['Fusion', 'Encodeur tabulaire', 'Interm. Acc', 'Interm. F1 macro', 'Tardive Acc', 'Tardive F1 macro'], [['<b>MultConcat</b>', 'TabEncoderMLP', '<b>0,992</b>', '<b>0,982</b>', '/', '/'], ['Min', 'TabEncoderMLP', '0,992', '0,982', '0,905', '0,871'], ['Add', 'TabEncoderMLP', '0,984', '0,964', '<b>0,976</b>', '0,946'], ['Average', 'TabEncoderMLP', '0,984', '0,964', '0,952', '0,920'], ['Average', 'ClinicalBERTEncoder', '0,960', '0,953', '0,817', '0,753']])}
${dl.table(['Modalité', 'Représentation', 'Accuracy (%)', 'F1 macro (%)'], [['Tabulaire', '<b>Numérique (TabEncoderMLP)</b>', '<b>96,97</b>', '<b>93,07</b>'], ['Tabulaire', 'Texte sérialisé (ClinicalBERT)', '93,94', '86,15'], ['IRM', '<b>Volume 3D (DenseNet3D)</b>', '<b>92,86</b>', '<b>89,60</b>'], ['IRM', 'Coupe coronale 2D (VGG16)', '86,51', '81,66']])}
<p>Messages (slide 34) : fusion <b>intermédiaire</b> (au niveau des features) &gt; fusion <b>tardive</b> (au niveau des décisions) ; un simple <b>MLP tabulaire</b> &gt; ClinicalBERT ; la fusion riche MultConcat &gt; la simple moyenne. Ablation (slide 35) : le meilleur choix par modalité est la représentation <b>native</b> (nombres pour le tabulaire, volume 3D pour l’IRM).</p>
${dl.slide(R`<p>Slide 29 : « Models perform better with RGB-only » vaut pour C3D et TimeSformer, <b>pas</b> pour SlowFast, où RGB-D MultConcat (0,893) bat RGB seul (0,8601). Slide 34 : <b>Min</b> obtient exactement les mêmes scores que MultConcat en fusion intermédiaire (0,992 / 0,982 / 0,995). Slide 24 : « RestNet50 » pour ResNet50. Slide 23 : la figure de méthodologie est incomplète dans le PDF (animation).</p>`)}
${dl.traps([R`« +10,6 % de top-3 » : 0,935 (MultConcat ResNet50) contre 0,829 (texte seul), des <b>points</b>, pas un pourcentage relatif.`, R`Meilleur top-1 du cas 1 : MultConcat + <b>ViT</b> (0,653) ; meilleurs top-3 et top-5 : MultConcat + <b>ResNet50</b> (0,935 et 0,982).`, R`Les cartes de profondeur du cas 2 ne sont pas filmées : elles sont <b>générées par Monodepth</b> à partir du RGB.`, R`Cas 2 : 1 632 actions <b>simulées</b> (Unity) ; cas 1 : 2 144 déclarations, 16 classes HS6 ; cas 3 : 1 179 échantillons ADNI.`, R`Cas 3 : le texte sérialisé (ClinicalBERT) fait <b>moins bien</b> que les nombres (MLP) ; la 2D (VGG16) moins bien que la 3D (DenseNet3D).`, R`Meilleure fusion <b>tardive</b> du cas 3 : <b>Add</b> (0,976) ; la meilleure intermédiaire : MultConcat (0,992).`])}
${dl.recap([R`Douane : texte + image, +10,6 points de top-3 ; mul meilleur en top-1, attention en top-3/5 mais plus coûteuse.`, R`Chantier : RGB + profondeur (Monodepth) ; MultConcat bon avec SlowFast (0,893), mauvais avec C3D/TimeSformer.`, R`Alzheimer : intermédiaire > tardive, MLP > ClinicalBERT, 3D > 2D, MultConcat 0,992.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c3-hxai', title: 'H-XAI : expliquer un modèle multimodal en trois étapes', slides: '3.2 : 37-52',
        summary: 'H-XAI (XAI hiérarchique) quantifie la contribution des modalités sans toucher au modèle : étape 1, retirer une modalité et mesurer la chute d’accuracy ; étape 2, MM-SHAP masque des patchs et des mots et calcule des valeurs de Shapley (texte 96 %, image 4 % pour la douane), plus InterSHAP pour les interactions ; étape 3, attribution visuelle guidée par segmentation (SAM2 plutôt que Quick Shift).',
        fiche: R`
${dl.why(R`<p>Un modèle multimodal qui a 93 % de top-3 peut très bien ignorer l’image et ne lire que le texte. Pour lui faire confiance et l’améliorer, il faut savoir <b>quelle modalité</b> pilote ses décisions, sur l’ensemble des données, exemple par exemple, et <b>où</b> il regarde dans l’image.</p>`)}
<p>Motivation (slide 38) : image + texte → modèle multimodal → <b>quantification des modalités</b> → importance des modalités (image plus importante, texte moins), <b>explication visuelle</b> et <b>interactions</b>.</p>
<h4>Étape 1 : retirer une modalité, mesurer la chute d’accuracy (slide 41)</h4>
${dl.def(R`$$C_m=\text{Acc}(F_{\text{all}},\mathcal D)-\text{Acc}(F_{\bar m},\mathcal D)$$ $F_{\text{all}}$ : modèle avec toutes les modalités (image, séquences, texte) ; $F_{\bar m}$ : modèle <b>sans</b> la modalité $m$ ; $\mathcal D$ : les données. Exemple (valeurs illustratives) : $0{,}86-0{,}70=+0{,}16$ pour l’image.`)}
<p>Résultat cas 1 (slide 47, contribution par classe) : contribution globalement <b>positive</b> de l’image et des métadonnées pour la plupart des classes (jusqu’à 1,00 pour la classe 820559) ; certaines classes à <b>zéro</b> ou <b>négatives</b> (−0,20 pour 854442 et 391990, −0,15 pour 950590), peut-être à cause d’images sans rapport ou peu claires.</p>
<h4>Étape 2 : MM-SHAP masque des patchs et des mots (slide 43)</h4>
${dl.def(R`On découpe l’image en <b>patchs</b> et le texte en <b>tokens</b> (« brown leather suitcase with straps ») ; on masque des sous-ensembles $S$ et on observe le score $v(S)$ du modèle. La contribution de l’élément $j$ est sa <b>valeur de Shapley</b> :
$$\phi_j=\sum_{S\subseteq N\setminus\{j\}}\frac{|S|!\,(n-|S|-1)!}{n!}\,\big[v(S\cup\{j\})-v(S)\big]$$
On somme les $\phi$ des patchs (image) et des tokens (texte) pour obtenir la part de chaque modalité.`)}
${dl.table(['Paire', 'Score texte', 'Score image', 'Correct : texte / image', 'Incorrect : texte / image'], [
  ['Image-Catégorie', '0,8887', '0,1113', '0,8892 / 0,1108', '0,8816 / 0,1184'],
  ['Image-Description', '0,8807', '0,1193', '0,8839 / <b>0,1161</b>', '0,8295 / <b>0,1705</b>'],
  ['Image-Titre', '0,8759', '0,1241', '0,8752 / 0,1248', '0,8864 / 0,1136'],
])}
<p>Messages (slide 48) : le <b>texte contribue le plus</b> ; parfois l’<b>image induit le modèle en erreur</b> (sa part monte de 0,1161 à 0,1705 sur les prédictions fausses) ; ces scores vont dans le sens des résultats obtenus. Remarque : MM-SHAP est conçu pour <b>deux entrées</b> : seule la paire indiquée est masquée, les autres modalités restent inchangées.</p>
<p>Exemple (slide 49) : « usb type usb cable » ; $\phi_{\text{text}}=0{,}6160$, $\phi_{\text{img}}=0{,}0245$, soit <b>96 % / 4 %</b>. Sur l’image découpée en 3 × 3, les cases vertes (positives, jusqu’à 1,00) sont sur le connecteur, les rouges (−1,00 en haut à gauche) sur le logo UGREEN.</p>
<p>InterSHAP (slide 50), cascade pour MultConcat : $E[f(X)]=0{,}138$ ; image +0,02, catégorie +0,09, description +0,11, titre +0,13, <b>interactions +0,18</b> ; $f(x)=0{,}673$. MultConcat a les meilleurs résultats, ce que confirme InterSHAP : il s’appuie davantage sur les <b>interactions intermodales</b>.</p>
<h4>Étape 3 : comment découper l’image en régions ? (slides 46, 51)</h4>
${dl.table(['', 'Quick Shift', 'SAM2'], [['Régions', '<b>148 superpixels</b>', '<b>7 régions</b>'], ['Effet', 'les objets sont découpés en morceaux', 'les objets restent entiers'], ['Explication', 'mosaïque difficile à lire', 'attribution par objet, lisible par un humain']])}
<p>Slide 51 (sac à main, mallette pour appareil photo, coque d’ordinateur) : avec SAM2, l’attribution LIME / KernelSHAP colore des objets entiers ; avec Quick Shift, une mosaïque de petites zones.</p>
<h4>Ligne directrice (slide 52)</h4>
<ol><li>Commencer par les contributions basées sur l’<b>accuracy</b> pour détecter les modalités utiles et faibles.</li><li>Utiliser <b>MM-SHAP / SHAP</b> pour analyser les contributions au niveau de l’<b>exemple</b> et comprendre le comportement des modalités sur les prédictions correctes et incorrectes.</li><li>Pour les images, améliorer les explications par une <b>attribution guidée par segmentation</b> (LIME / KernelSHAP + SAM) pour des explications visuelles plus compréhensibles.</li></ol>
<p>Les trois vues (slide 69) : <b>globale</b> (accuracy), <b>fine</b> (Shapley), <b>visuelle</b> (segmentation).</p>
${oral(R`<p>Les slides 39-40, 42, 44-45 sont des transitions d’animation vides dans le PDF. Le fil : l’étape 1 est <b>globale</b> et coûteuse (on réentraîne un modèle par modalité retirée) mais facile à lire ; elle ne dit rien d’un exemple précis. L’étape 2 descend à l’<b>exemple</b> : la valeur de Shapley répartit équitablement le score entre les joueurs (patchs et mots), en moyennant la contribution marginale de chacun sur tous les ordres d’arrivée possibles. L’étape 3 rend l’image lisible : expliquer avec des superpixels arbitraires donne une mosaïque ; expliquer avec des objets segmentés (SAM2) donne une explication qu’un humain comprend. Rien de tout cela ne modifie le modèle : c’est la question de recherche 2.</p>`)}
${dl.traps([R`Étape 1 : on <b>retire</b> une modalité et on mesure la <b>chute d’accuracy</b> ; $C_m$ négatif = la modalité <b>nuit</b>.`, R`MM-SHAP masque des <b>patchs et des mots</b> ; il est fait pour <b>deux entrées</b> (les autres modalités restent fixes).`, R`Texte 96 %, image 4 % ($0{,}6160$ contre $0{,}0245$) dans l’exemple USB.`, R`Quick Shift : 148 superpixels, objets coupés ; SAM2 : 7 régions, objets entiers.`, R`Dans la cascade, la plus grande contribution est celle des <b>interactions</b> (+0,18), pas d’une modalité seule.`, R`H-XAI n’a pas besoin de modifier les mécanismes internes du modèle (méthodes <b>post-hoc</b>, par masquage).`])}
${dl.recap([R`Étape 1 globale : $C_m=\text{Acc}(F_{\text{all}})-\text{Acc}(F_{\bar m})$.`, R`Étape 2 fine : MM-SHAP (Shapley sur patchs et mots), InterSHAP (interactions).`, R`Étape 3 visuelle : LIME / KernelSHAP + SAM2 (objets entiers).`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c3-fate', title: 'FATE : explorer l’espace des architectures de fusion', slides: '3.2 : 53-69',
        summary: 'FATE (Fusion Architecture Through Exploration) explore un espace de combinaisons α = (encodeurs, opérateur de fusion, phase) : chaque α passe une boucle (compatible ? entraîner, sous la médiane ? garder) ; sur la douane, 40 combinaisons, 5 entraînées jusqu’au bout (12,5 %), 50 % de temps gagné, et la meilleure est MultConcat + ResNet50 + SimCSE en fusion intermédiaire.',
        fiche: R`
${dl.why(R`<p>Quel encodeur d’image, quel encodeur de texte, quel opérateur de fusion, fusion intermédiaire ou tardive ? Tout essayer jusqu’au bout coûte cher ; choisir à l’intuition rate souvent la meilleure combinaison. FATE explore l’espace et coupe tôt les mauvaises pistes.</p>`)}
<p>« FATE : explore the design space, keep the best combination. » Trois axes de choix :</p>
${dl.ul([R`<b>1 · Encoder selection</b> : un encodeur par modalité $e_1,\dots,e_M$ (par ex. ResNet50 ou ViT pour l’image, SimCSE ou BERT pour le texte).`, R`<b>2 · Fusion phase</b> $T=\{\text{intermediate},\ \text{late}\}$ : <b>intermédiaire</b> (Encoder → Embedding, puis Fusion → Task head) ou <b>tardive</b> (Encoder → Classifier → Scores, puis Fusion → Task head). « Each fusion phase has its trade-offs. »`, R`<b>3 · Fusion method</b> $\bigoplus$ : MultConcat, Concat, Addition, Multiplication, Average…`])}
${dl.def(R`<b>Chaque point de l’espace est une combinaison</b> $\alpha=(e_1,\dots,e_M,\ \bigoplus,\ t)$.<br><b>Boucle de recherche</b> (slides 61-63) : <b>Sample</b> $\alpha\in A$ → <b>Compatible ?</b> (non → arrêt au niveau de la configuration) → <b>Train &amp; evaluate</b> → <b>Below median ?</b> (oui → arrêt médian) → <b>Keep in shortlist</b>.<br><b>FATE renvoie la meilleure combinaison</b> $\alpha^\star$, qui sélectionne les encodeurs, la méthode et la phase de fusion appropriés.`)}
<h4>Cas 1 (douane) : l’espace de recherche (slide 66)</h4>
${dl.table(['Axe', 'Choix', 'Nombre'], [['Opérateur de fusion $F$', 'MultConcat, Concat, Addition, Multiplication, Average', '5'], ['Encodeur d’image $E_{image}$', 'ResNet50, ViT', '2'], ['Encodeur de texte $E_{text}$', 'SimCSE, BERT', '2'], ['Phase de fusion $T$', 'Intermediate, Late', '2'], ['', R`$|A|=5\times2\times2\times2$`, '<b>40</b>']])}
<h4>Statistiques de la recherche (slide 67)</h4>
${dl.table(['Statut', 'Nombre'], [['Combinaisons dans $A$', '40'], ['Terminées (entraînées 10 époques)', '<b>5</b>'], ['Arrêtées (configuration / incompatible)', '4'], ['Arrêtées (entraînement / sous-performantes)', '<b>31</b>'], ['Arrêtées (doublon), échouées, jamais tirées', '0'], ['Couverture de $A$', '100 %'], ['Fraction entraînée jusqu’au bout', '<b>12,5 %</b>']])}
<p>Temps total : <b>1 h 13 min</b> ; sans arrêt : <b>2 h 26 min</b> ; temps gagné : <b>50 %</b>.</p>
${dl.table(['Rang', 'Fusion', 'Image', 'Texte', 'Phase', 'Val. loss ↓'], [['1', '<b>MultConcat</b>', '<b>ResNet50</b>', '<b>SimCSE</b>', 'Intermediate', '<b>0,9411</b>'], ['2', 'Concat', 'ViT', 'SimCSE', 'Intermediate', '0,9571'], ['3', 'Concat', 'ResNet50', 'SimCSE', 'Intermediate', '0,9815'], ['4', 'MultConcat', 'ViT', 'SimCSE', 'Intermediate', '1,0088'], ['5', 'MultConcat', 'ResNet50', 'BERT', 'Intermediate', '1,1477']])}
<p>Les cinq survivants sont tous en fusion <b>intermédiaire</b> ; quatre sur cinq utilisent SimCSE. Interprétation du modèle (slide 69) : les trois vues de H-XAI, globale (accuracy), fine (Shapley), visuelle (segmentation).</p>
${oral(R`<p>Les slides 54-56, 58-59 et 65 sont des étapes d’animation (le cube des combinaisons qui se remplit). Le cube de la slide 60 représente l’espace : chaque petit cube est un $\alpha$. Pendant la recherche, un cube devient <b>rouge</b> quand la combinaison est arrêtée (incompatible, ou sous la médiane des essais déjà faits au même stade) et <b>vert</b> quand elle est gardée. L’arrêt médian est ce qui fait gagner le temps : une combinaison qui, après quelques époques, est déjà moins bonne que la moitié des autres a peu de chances de finir première. Un exemple d’incompatibilité : MultConcat en fusion tardive (il ne convient qu’à la fusion intermédiaire), d’où les 4 arrêts « config-level ».</p>`)}
${dl.traps([R`$|A|$ est un <b>produit</b> des choix ($5\times2\times2\times2=40$), pas une somme.`, R`5 terminées / 40 = <b>12,5 %</b> ; 31 arrêtées par la règle de la médiane ; 4 incompatibles.`, R`On classe par <b>validation loss</b> (plus petite = meilleure) : 0,9411 pour MultConcat + ResNet50 + SimCSE.`, R`« Below median ? » <b>oui</b> → on arrête ; « Compatible ? » <b>non</b> → on arrête.`, R`α contient aussi la <b>phase</b> $t$, pas seulement encodeurs et opérateur.`, R`Temps : 1 h 13 contre 2 h 26 (50 % gagné), et chaque terminée est entraînée <b>10 époques</b>.`])}
${dl.recap([R`$\alpha=(e_1..e_M,\bigoplus,t)$ ; boucle : sample, compatible ?, train, sous la médiane ?, shortlist ; renvoie $\alpha^\star$.`, R`Douane : 40 combinaisons, 5 finies (12,5 %), 31 médiane, 4 incompatibles, 50 % de temps gagné.`, R`$\alpha^\star$ : MultConcat + ResNet50 + SimCSE, intermédiaire, val. loss 0,9411.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c3-vlm', title: 'Modèle modulaire FATE, VLM ou grand VLM : que choisir ?', slides: '3.2 : 70-75',
        summary: 'Trois familles de VLM (two-tower comme CLIP, two-leg comme LXMERT, one-tower comme Qwen-VL) ; sur la douane, le modèle modulaire de FATE (0,7117 / 0,9294 / 0,9588) bat VisualBERT, BLIP, LXMERT, FLAVA, et Qwen-VL en zero-shot s’effondre (0,1823) ; il n’y a pas de solution universelle (no free lunch) : tâche générique → grand VLM avec prompt, tâche spécifique sans extension → VLM fine-tuné, tâche spécifique à étendre à d’autres modalités → FATE.',
        fiche: R`
${dl.why(R`<p>Pourquoi construire un modèle modulaire quand des VLM (vision-language models) déjà entraînés existent ? Parce qu’ils sont limités à l’image et au texte, lourds, et que le zero-shot échoue sur des tâches très spécifiques comme le code douanier.</p>`)}
<h4>Architectures de VLM (slide 70)</h4>
${dl.table(['Type', 'Structure', 'Exemple du cours'], [
  ['(a) <b>Two-Tower</b>', 'deux réseaux séparés (image, texte), leurs embeddings vont directement aux objectifs de pré-entraînement', '<b>CLIP</b>'],
  ['(b) <b>Two-Leg</b>', 'deux réseaux séparés, puis des <b>couches de fusion multimodale</b> communes avant les objectifs', '<b>LXMERT</b>'],
  ['(c) <b>One-Tower</b>', 'un seul réseau <b>unifié</b> reçoit images et textes ensemble', '<b>Qwen-VL 2.5 Instruct 30B</b>'],
])}
<h4>Résultats sur la douane (slide 71)</h4>
${dl.table(['Modèle', 'Accuracy', 'Top-3', 'Top-5'], [['<b>Notre modèle modulaire (FATE)</b>', '<b>0,7117</b>', '<b>0,9294</b>', '<b>0,9588</b>'], ['VisualBERT', '0,71176', '0,90000', '0,94118'], ['BLIP', '0,62940', '0,85290', '0,89412'], ['LXMERT', '0,64706', '0,84118', '0,92353'], ['FLAVA', '0,65880', '0,90000', '0,94118'], ['Qwen-VL 2.5 Instruct', '0,1823', '0,4176', '0,5176']])}
${dl.ul([R`Le modèle modulaire proposé par FATE est <b>le mieux adapté</b> à ce cas.`, R`<b>VisualBERT</b> est le <b>second bon candidat</b>.`, R`Le <b>zero-shot prompting</b> sur Qwen-VL donne de mauvais résultats face aux modèles fine-tunés → <b>pas adapté aux cas d’usage non génériques</b>.`])}
<h4>Lignes directrices (slides 72-73)</h4>
${dl.table(['Approche', 'Pour', 'Contre'], [
  ['<b>Modèles modulaires guidés par FATE</b>', 'recherche d’architecture automatisée → modèle optimal par tâche ; facile d’ajouter une modalité ; léger → embarqué / temps réel', 'pas de zero-shot : toujours besoin d’un entraînement ou fine-tuning spécifique'],
  ['<b>VLMs</b>', 'architecture prête à l’emploi avec de légers changements de tête + fine-tuning ; généralement sobres en ressources', 'limités à image + texte ; difficile voire impossible d’ajouter des modalités'],
  ['<b>Grands VLMs</b>', 'utilisables tout de suite en zero-/few-shot ; très bons une fois fine-tunés', 'extrêmement gourmands ; le zero-/few-shot peut échouer sur des tâches spécifiques ; difficiles à modifier ou étendre'],
])}
${dl.def(R`<b>Que choisir ?</b><br>Tâche vision-langage <b>générique</b> → <b>grands VLM avec prompting</b>.<br>Tâche <b>spécifique</b> + <b>pas</b> d’extension prévue à d’autres modalités → <b>VLM avec fine-tuning</b>.<br>Tâche <b>spécifique</b> + extension <b>prévue</b> à d’autres modalités → <b>FATE</b>.`)}
<h4>Conclusion de la thèse (slide 75)</h4>
${dl.ul([R`<b>Contribution 1</b> : MultConcat dépasse les opérateurs standards <b>quand les encodeurs sont robustes</b> ; la fusion intermédiaire est souvent meilleure que la tardive.`, R`<b>Contribution 2</b> : la feuille de route H-XAI : combiner <b>3 vues XAI</b> (globale, fine, visuelle) est un moyen pratique de comprendre la contribution de chaque modalité.`, R`<b>Contribution 3</b> : FATE identifie la configuration qui équilibre <b>performance, robustesse et extensibilité</b>. <b>No free lunch</b> : ni les modèles modulaires, ni les VLM, ni les grands VLM ne sont idéaux partout ; <b>le choix dépend du cas d’usage</b>.`, R`Tous les résultats sont appuyés par une évaluation réaliste sur <b>trois scénarios</b> variés.`])}
${oral(R`<p>Lecture du tableau 71 : l’accuracy du modèle modulaire (0,7117) et de VisualBERT (0,71176) sont pratiquement égales ; la différence se fait en top-3 et top-5. L’échec de Qwen-VL n’est pas un manque de puissance (30 milliards de paramètres) mais un problème d’adaptation : sans fine-tuning, il ne connaît pas les 16 codes SH du jeu. D’où la règle : plus la tâche est spécifique, plus l’entraînement sur ses propres données compte.</p>`)}
${dl.traps([R`CLIP = <b>two-tower</b> ; LXMERT = <b>two-leg</b> (couches de fusion communes) ; Qwen-VL = <b>one-tower</b>.`, R`Le second meilleur est <b>VisualBERT</b>, pas BLIP ni FLAVA.`, R`Le modèle FATE <b>n’a pas</b> de zero-shot : c’est sa limite.`, R`Les VLM sont limités à <b>image + texte</b> ; FATE permet d’ajouter des modalités.`, R`Spécifique + extension prévue → <b>FATE</b> ; spécifique sans extension → VLM fine-tuné ; générique → grand VLM avec prompt.`, R`« No free lunch » : aucune architecture n’est universellement idéale.`])}
${dl.recap([R`Two-tower (CLIP), two-leg (LXMERT), one-tower (Qwen-VL).`, R`Douane : FATE 0,7117 / 0,9294 / 0,9588 ; VisualBERT 2e ; Qwen-VL zero-shot 0,1823.`, R`Générique → LVLM + prompt ; spécifique fermé → VLM fine-tuné ; spécifique extensible → FATE.`])}`,
      },
    ],

    // ==================================================================
    cards: [
      ...dl.cards('c3-defis', [
        ['why', 'Pourquoi le chapitre 3 parle-t-il de « défis » ?', 'Construire et entraîner un réseau ne suffit pas : l’entraînement est lent (→ distribution), les données sont de plusieurs types (→ multimodal), les étiquettes manquent (→ auto-supervision), et une boîte noire n’inspire pas confiance (→ XAI).'],
        ['def', 'Les quatre défis de la slide 3 et leur réponse.', 'Explainable ? → XAI ; Slow training ? → Distributed DL ; Multimodal ? → Multimodal DL ; Self-supervised ? (données / étiquettes manquantes, étiquetage coûteux, anomalies, industrie 4.0) → SSL.'],
        ['num', 'Les 7 familles de métriques de la conclusion.', 'Precision, Loss (dépendent de la tâche) ; Training et Inference (temps, mémoire, énergie) ; Explainability (fidélité, cohérence, robustesse, complexité) ; Modality contribution ; Compatibility (matériel cible).'],
        ['trap', 'Quelles coquilles dans le plan et la slide 3 ?', 'Numérotation des défis 01, 04, 03 (la slide 2 dit 02 pour le SSL) ; « labialization » pour labelization ; Zhang 1990 sur la slide 6 mais 1989 dans les références.'],
        ['read', 'Que représente la figure du défi multimodal (slide 3) ?', 'Un VQA : un CNN encode l’image de la girafe, un BLSTM la question « where is the giraffe », un LSTM génère « behind the fence ».'],
      ]),
      ...dl.cards('c3-dist', [
        ['why', 'Pourquoi distribuer l’entraînement ?', 'Pour accélérer un entraînement trop lent en exploitant plusieurs CPU/GPU : en partageant les données (data parallelism) ou le modèle (model parallelism).'],
        ['def', 'Les 4 étapes du data parallelism (slide 6).', 'Sur chaque cœur, avec sa réplique et son mini-batch : 1) propagation avant, 2) perte, 3) synchronisation du gradient (Σ), 4) rétropropagation ; puis mini-batch suivant.'],
        ['def', 'Les 5 étapes du model parallelism (slide 8).', '1) avant sur GPU 1 (partie 1), 2) avant sur GPU 2 (partie 2), 3) perte sur GPU 2, 4) arrière sur GPU 2, 5) arrière sur GPU 1 ; puis mini-batch suivant chargé dans le GPU 1.'],
        ['decide', 'Le réseau ne tient pas dans la mémoire d’un GPU : quelle approche ?', 'Model parallelism (Dean, 2012) : couper le réseau en parties sur plusieurs GPU.'],
        ['trap', 'Data vs model parallelism : que découpe-t-on ?', 'Data : les données (chaque unité a le modèle complet). Model : le modèle (chaque unité a une partie des couches, même mini-batch).'],
        ['num', 'Formule du serveur de paramètres (slide 3).', R`$W_{i+1}=\frac14\sum_{j=1}^{4}W_{i+1,j}$ : moyenne des poids proposés par les 4 machines.`],
      ]),
      ...dl.cards('c3-autodist', [
        ['why', 'Pourquoi AutoDist ?', 'Parce qu’il faut savoir surveiller les ressources, choisir l’approche (data / model), régler les hyperparamètres distribués et décider combien de ressources utiliser : AutoDist automatise ces choix.'],
        ['def', 'Les 4 blocs d’AutoDist, dans l’ordre.', 'Profiler (mesure les ressources) → Predictor (GPU, model parallel, data parallel, distribute) → Tuner (hyperparamètres) → Trainer (entraînement rapide).'],
        ['num', 'Les deux infrastructures de test.', 'HPC Grid’5000 Lille : 6 machines, 2 × Tesla P100 16 Go, Xeon Gold 6126, 192 GiB, 2 × 25 Gbps. Modeste (HEH) : 6 machines RTX 4060 Ti, i5-13500, 2 × 32 GB, 1 × 1 Gbps.'],
        ['trap', 'Que veut dire « 18,049x » ?', 'Environ 18 fois plus rapide : la virgule est décimale.'],
        ['read', 'Plus grand et plus petit speedup du tableau ?', 'MLP-MQTT sur GPU modeste : 243,402x ; ResNet sur GPU modeste : 1,008x.'],
        ['num', 'Que signifie AutoDist, et qui l’a proposé ?', 'Automatic DIstributed and Synchronous Training ; thèse de Jean-Sébastien Lerat (21 novembre 2025).'],
      ]),
      ...dl.cards('c3-ssl', [
        ['why', 'Pourquoi l’auto-supervision pour les PCB ?', 'Les étiquettes sont manquantes et les anomalies inconnues : on apprend avec moins de données annotées.'],
        ['def', 'PatchCore.', 'Détecte les anomalies en comparant les features des patchs d’une image à une banque mémoire d’échantillons normaux.'],
        ['def', 'CutPaste.', 'Apprend les motifs normaux par entraînement auto-supervisé, avec des anomalies générées artificiellement (un morceau d’image découpé et recollé ailleurs).'],
        ['trap', 'PatchCore compare les patchs à quoi ?', 'À une banque mémoire d’échantillons NORMAUX (pas d’anomalies) : un patch loin de tout patch normal est anormal.'],
        ['num', 'Que veut dire AIDA ?', 'AI-Driven Automation for Quality Control : démonstrateur avec bras robotisé et tapis roulant.'],
      ]),
      ...dl.cards('c3-modal', [
        ['why', 'Pourquoi l’IA moderne doit-elle être multimodale (slides 2-4) ?', 'Comme le cerveau, elle doit traiter chaque entrée indépendamment puis les relier ; l’IA traditionnelle a un modèle par modalité. Exemple : lunettes Meta, image de l’Atomium + question vocale.'],
        ['def', 'Modalité (Liang, Zadeh & Morency, 2022).', 'La manière dont un événement est perçu ou enregistré : un signal d’un capteur, ou une représentation construite à partir de lui.'],
        ['def', 'Redondance, unicité, synergie.', 'Redondance : même information dans plusieurs modalités. Unicité : information d’une seule modalité. Synergie : information nouvelle qui n’apparaît qu’en combinant.'],
        ['num', 'Les six défis du multimodal.', 'Representation, Alignment, Reasoning, Generation, Transference, Quantification.'],
        ['link', 'Les trois questions de recherche et leurs contributions.', 'Fusionner sans perdre l’information propre → MultConcat ; interpréter la contribution de chaque modalité sans modifier le modèle → H-XAI ; trouver l’architecture optimale → FATE.'],
        ['trap', 'RGB + carte de profondeur : quel niveau d’hétérogénéité ?', 'Moyen (faible : deux photos même caméra ; fort : image et texte).'],
        ['read', 'Encodeurs typiques par modalité (slide 7).', 'Image : CNN, Transformer. Texte : RNN, LSTM, Transformer. Audio / séries : CNN, LSTM, Transformer. Tabulaire : MLP, Transformer.'],
      ]),
      ...dl.cards('c3-multconcat', [
        ['why', 'Pourquoi MultConcat garde-t-il deux vues ?', 'Le produit Z capte les interactions intermodales, la concaténation C préserve l’information propre à chaque modalité ; chacune seule perd quelque chose.'],
        ['def', 'Formule de MultConcat.', R`$Z=\bigodot_i out_i$, $C=\|_i\,out_i$, MultConcat $=C\,\|\,Z$ (après projection Linear + ReLU dans un espace commun).`],
        ['num', 'Dimensions des embeddings de la slide 18.', R`Image $\mathbb R^{2048}$, texte $\mathbb R^{768}$, tabulaire $\mathbb R^{32}$.`],
        ['trap', 'Pourquoi projeter avant de fusionner ?', 'Le produit terme à terme exige des vecteurs de même taille ; les embeddings natifs ont des tailles différentes.'],
        ['decide', 'Fusion tardive envisagée : MultConcat est-il adapté ?', 'Non : MultConcat ne convient qu’à la fusion intermédiaire (sur les embeddings).'],
        ['def', 'Avantages et propriétés de MultConcat (slide 36).', 'Inter + intra (mult), spécifique (concat), extensible, léger ; seulement fusion intermédiaire, dépend d’encodeurs robustes.'],
      ]),
      ...dl.cards('c3-cas', [
        ['why', 'Pourquoi trois cas d’usage ?', 'Pour tester la fusion sur des paires différentes : texte + image (douane), RGB + profondeur (chantier), IRM 3D + clinique (Alzheimer).'],
        ['num', 'Chiffres des trois jeux de données.', 'Douane : 2 144 déclarations, 16 classes HS6 (e-Origin). Chantier : 1 632 actions simulées sous Unity (Infrabel), profondeur par Monodepth. Alzheimer : ADNI, 1 179 échantillons (AD 152 / 433 IRM, CN 179 / 746 IRM).'],
        ['read', 'Ablation de la douane : mul ou attention ?', 'mul (= MultConcat) meilleur en top-1 (0,706) ; attention meilleure en top-3 / top-5 (0,947 / 0,976) mais 3,18 M paramètres contre 2,18 M.'],
        ['trap', 'Le slogan « RGB seul est meilleur » (slide 29) est-il toujours vrai ?', 'Non : vrai pour C3D (0,806 > 0,675) et TimeSformer, faux pour SlowFast où RGB-D MultConcat (0,893) bat RGB seul (0,8601).'],
        ['link', 'Leçons d’Alzheimer.', 'Intermédiaire > tardive ; MLP tabulaire > ClinicalBERT (texte sérialisé) ; 3D DenseNet > 2D VGG16 ; MultConcat 0,992 (Min égal).'],
        ['num', 'Que vaut le « +10,6 % de top-3 » ?', '0,935 (MultConcat ResNet50 + SimCSE) contre 0,829 (texte seul, SimCSE) : 10,6 points.'],
      ]),
      ...dl.cards('c3-hxai', [
        ['why', 'Pourquoi H-XAI ?', 'Savoir quelle modalité pilote la décision (globalement, par exemple, et où dans l’image), sans modifier le modèle, pour lui faire confiance et l’améliorer.'],
        ['def', 'Étape 1 de H-XAI.', R`Retirer une modalité et mesurer la chute d’accuracy : $C_m=\text{Acc}(F_{\text{all}},\mathcal D)-\text{Acc}(F_{\bar m},\mathcal D)$ (ex. $0{,}86-0{,}70=+0{,}16$).`],
        ['def', 'Étape 2 de H-XAI.', 'MM-SHAP masque des patchs et des mots et calcule des valeurs de Shapley ; InterSHAP mesure la part des interactions.'],
        ['def', 'Étape 3 de H-XAI.', 'Attribution visuelle guidée par segmentation : LIME / KernelSHAP + SAM2 (objets entiers) plutôt que superpixels Quick Shift.'],
        ['num', 'Exemple USB (slide 49).', R`$\phi_{\text{text}}=0{,}6160$, $\phi_{\text{img}}=0{,}0245$ : 96 % / 4 %.`],
        ['trap', 'Une contribution $C_m$ négative signifie ?', 'Le modèle fait mieux sans la modalité : elle l’induit en erreur (images sans rapport ou peu claires).'],
        ['read', 'Quick Shift contre SAM2 (slide 46).', '148 superpixels, objets coupés ; 7 régions, objets entiers.'],
      ]),
      ...dl.cards('c3-fate', [
        ['why', 'Pourquoi FATE ?', 'Choisir encodeurs, opérateur et phase de fusion à la main rate souvent la meilleure combinaison, et tout entraîner coûte cher : FATE explore l’espace et arrête tôt les mauvaises pistes.'],
        ['def', 'Une combinaison α.', R`$\alpha=(e_1,\dots,e_M,\ \bigoplus,\ t)$ : un encodeur par modalité, un opérateur de fusion, une phase (intermédiaire ou tardive).`],
        ['def', 'La boucle de recherche.', 'Sample α → Compatible ? (non : arrêt config) → Train & evaluate → Below median ? (oui : arrêt médian) → Keep in shortlist ; FATE renvoie α*.'],
        ['num', 'Statistiques du cas douane.', '40 combinaisons, 5 terminées (10 époques, 12,5 %), 4 incompatibles, 31 sous la médiane ; 1 h 13 contre 2 h 26 (50 % gagné).'],
        ['read', 'La meilleure combinaison trouvée.', 'MultConcat + ResNet50 + SimCSE, fusion intermédiaire, validation loss 0,9411.'],
        ['trap', 'Comment compter |A| ?', 'Produit des choix par axe : 5 opérateurs × 2 encodeurs image × 2 encodeurs texte × 2 phases = 40.'],
      ]),
      ...dl.cards('c3-vlm', [
        ['why', 'Pourquoi ne pas simplement utiliser un grand VLM ?', 'Très gourmand, limité à image + texte, difficile à étendre, et le zero-shot échoue sur les tâches spécifiques (Qwen-VL : 0,1823 sur la douane).'],
        ['def', 'Les trois architectures de VLM.', 'Two-tower (CLIP) : deux réseaux, objectifs directs. Two-leg (LXMERT) : deux réseaux + couches de fusion communes. One-tower (Qwen-VL) : un réseau unifié.'],
        ['decide', 'Tâche spécifique, extension prévue à d’autres modalités : quel choix ?', 'FATE (modèle modulaire).'],
        ['decide', 'Tâche vision-langage générique ?', 'Grand VLM avec prompting.'],
        ['num', 'Résultats douane (slide 71).', 'FATE 0,7117 / 0,9294 / 0,9588 ; VisualBERT 0,71176 / 0,9 / 0,94118 (2e) ; Qwen-VL zero-shot 0,1823 / 0,4176 / 0,5176.'],
        ['trap', 'Quelle est la limite du modèle FATE ?', 'Pas de zero-shot : il faut toujours un entraînement ou un fine-tuning spécifique à la tâche.'],
      ]),
    ],

    // ==================================================================
    quiz: [
      ...dl.quiz('c3-defis', [
        [1, 'Quelle réponse le cours associe-t-il au défi « Slow training process ? » ?', ['Distributed Deep Learning', 'Self-supervised learning', 'XAI', 'Multimodal Deep Learning'], 'Slide 3 : accélérer l’entraînement en exploitant des ressources distribuées (CPU/GPU).', A(3)],
        [1, 'Quelle réponse correspond à « Can we trust DL models ? » ?', ['XAI (explicabilité)', 'Distributed Deep Learning', 'Auto-supervision', 'Data augmentation'], 'Slide 3 : Explainable and interpretable ? → XAI ; figure de la boîte noire.', A(3)],
        [2, 'Lequel n’est PAS listé sous « Self-supervised Learning ? » (slide 3) ?', ['Slow training process', 'Missing labels', 'Expensive labialization', 'Anomaly detection & industry 4.0'], 'Le SSL répond aux données et étiquettes manquantes, à l’étiquetage coûteux et à la détection d’anomalies ; la lenteur relève de la distribution.', A(3)],
        [2, 'Que montre la figure du défi multimodal de la slide 3 ?', ['Un VQA : CNN pour l’image, BLSTM pour la question, LSTM pour la réponse « behind the fence »', 'Un serveur de paramètres à 4 machines', 'Une boîte noire entre entrée et sortie', 'Un autoencodeur'], R`L’image d’une girafe et la question « where is the giraffe » sont encodées puis combinées pour générer la réponse : c’est le visual question answering.`, AK(3)],
        [2, 'Que représente la formule de la figure « Distributed Deep Learning » de la slide 3 ?', [R`Le serveur de paramètres fait la moyenne des poids des 4 machines`, 'La somme des pertes des 4 machines', 'Le produit des gradients', 'La concaténation des modèles'], R`$W_{i+1}=\frac14\sum_{j=1}^{4}W_{i+1,j}$ : moyenne des poids proposés par chaque machine.`, A(3)],
        [2, 'Selon la conclusion (slide 18), comment mesure-t-on l’explicabilité ?', ['Faithfulness, coherence, robustness, complexity', 'Temps, mémoire, énergie', 'Precision et recall', 'Nombre de paramètres'], 'Slide 18 : « Explainability : faithfulness, coherence, robustness, and complexity, etc. »', A(18)],
        [2, 'Quelles mesures le cours associe-t-il à « Training » et à « Inference » ?', ['Temps, consommation mémoire et consommation énergétique', 'Accuracy et loss', 'Fidélité et robustesse', 'Nombre de modalités'], 'Les deux lignes de la slide 18 sont identiques : time, memory consumption and energy consumption.', A(18)],
        [2, 'Que désigne « Compatibility » dans les métriques de la slide 18 ?', ['La compatibilité avec le matériel cible', 'La compatibilité entre modalités', 'La compatibilité entre frameworks', 'La compatibilité des encodeurs'], '« Compatibility : to the target hardware ».', A(18)],
        [3, 'Combien de familles de métriques la conclusion recommande-t-elle ?', ['7', '4', '5', '3'], 'Precision, Loss, Training, Explainability, Inference, Modality contribution, Compatibility.', A(18)],
        [3, 'Quelle coquille trouve-t-on dans le plan du chapitre 3.1 ?', ['Le SSL est numéroté « Challenge N° 04 » (et 02 sur la slide 2), entre 01 et 03', 'Le défi distribué est numéroté 03', 'La conclusion est absente', 'L’explicabilité n’apparaît pas'], 'Slides 4, 14, 17 : 01, 04, 03 ; slide 2 : 02. Le plan saute un numéro.', A(4)],
        [2, 'Selon la slide 18, comment sont caractérisées Precision et Loss ?', ['Des métriques dépendant de la tâche', 'Des métriques universelles', 'Des métriques d’énergie', 'Des métriques d’explicabilité'], '« metric depending on the task » pour les deux.', A(18)],
        [3, 'Que contient la famille « Modality contribution » ?', ['Modalité, encodeur, fusion, VLM…', 'Temps et mémoire', 'Matériel cible', 'Faithfulness et coherence'], 'Slide 18 : « Modality contribution : modality, encoder, fusion, VLM, etc. » (ce que mesure H-XAI).', A(18)],
      ]),
      ...dl.quiz('c3-dist', [
        [1, 'En data parallelism, que possède chaque cœur ?', ['Une réplique complète du réseau', 'Une partie des couches', 'Tout le jeu de données', 'Un réseau différent'], 'Slides 6-7 : Réplica 1, Réplica 2 ; chaque cœur reçoit un mini-batch différent.', A(6)],
        [1, 'En model parallelism, que possède chaque GPU ?', ['Une partie du réseau', 'Une copie complète du réseau', 'Un mini-batch différent', 'Un optimiseur différent'], 'Slide 8 : Partie 1 sur GPU 1, Partie 2 sur GPU 2.', A(8)],
        [2, 'Quelle est l’étape 3 sur chaque cœur en data parallelism ?', ['La synchronisation du gradient', 'La rétropropagation', 'La perte', 'Le chargement du mini-batch'], '1) avant, 2) perte, 3) synchronisation du gradient, 4) rétropropagation.', A(6)],
        [2, 'Que se passe-t-il au losange Σ de la slide 6 ?', ['Les gradients des cœurs sont combinés puis renvoyés à chaque cœur', 'Les pertes sont comparées pour choisir le meilleur cœur', 'Les données sont mélangées', 'Les couches sont concaténées'], 'Les flèches de « Synchronisation du gradient » des deux cœurs convergent vers Σ, qui alimente la rétropropagation des deux répliques.', A(6)],
        [2, 'Dans la slide 6, quel mini-batch reçoit le cœur 2 ?', [R`$[d_2, d_5]$`, R`$[d_1, d_3]$`, R`$[d_4, d_6]$`, R`$[d_7, d_8]$`], R`Le cœur 1 reçoit $[d_1,d_3]$ (traits pleins), le cœur 2 $[d_2,d_5]$ (pointillés).`, A(6)],
        [2, 'Quelle est la taille du mini-batch dans le processus séquentiel (slide 5) ?', ['2', '1', '4', '8'], R`« Plusieurs données sont regroupées (mini-batch de taille 2 : $[d_1, d_3]$) ».`, A(5)],
        [2, 'Que fait-on aux données avant de former les mini-batchs (slide 5) ?', ['On les mélange', 'On les trie', 'On les normalise par lot', 'On les duplique'], R`« Les données sont mélangées » : $d_1, d_3, d_4, d_6, d_2, d_5, d_7, d_8$.`, A(5)],
        [3, 'Dans quel ordre se déroulent les étapes du model parallelism (slide 8) ?', ['Avant GPU 1, avant GPU 2, perte GPU 2, arrière GPU 2, arrière GPU 1', 'Avant GPU 1, perte GPU 1, arrière GPU 1, avant GPU 2, arrière GPU 2', 'Avant GPU 2, avant GPU 1, perte GPU 1, arrière GPU 1, arrière GPU 2', 'Les deux GPU calculent en même temps sur des mini-batchs différents'], 'La perte se calcule là où est la sortie (GPU 2) et la rétropropagation remonte du dernier GPU au premier.', A(8)],
        [2, 'À qui le cours attribue-t-il le model parallelism ?', ['Dean et al., 2012', 'Zhang et al., 1990', 'Lerat, 2025', 'Roth et al., 2022'], '[3] Dean et al., « Large scale distributed deep networks », NIPS 2012.', A(8)],
        [2, 'À qui le cours attribue-t-il le data parallelism ?', ['Zhang et al. (1989/1990)', 'Dean et al., 2012', 'Liang et al., 2022', 'Lerat, 2025'], '[2] Zhang, McKenna, Mesirov, Waltz : back-propagation sur la Connection Machine CM-2.', A(6)],
        [2, 'Le modèle est trop grand pour la mémoire d’un seul GPU. Quelle approche ?', ['Model parallelism', 'Data parallelism', 'Augmenter la taille du mini-batch', 'Mélanger les données'], R`Seul le découpage du modèle réduit la mémoire nécessaire par GPU ; en data parallelism, chaque unité garde le modèle entier.`, AK(8)],
        [3, 'Qu’échangent les unités en data parallelism ?', ['Les gradients (synchronisation)', 'Les activations intermédiaires entre couches', 'Les données brutes', 'Les architectures'], R`Les répliques ont les mêmes poids ; seuls les gradients sont mis en commun. En model parallelism, ce sont les activations (avant) et leurs gradients (arrière) qui passent d’un GPU à l’autre.`, AK(6)],
        [3, 'En data parallelism synchrone, 2 cœurs traitent chacun un mini-batch de 2. Combien d’exemples résume une mise à jour ?', ['4', '2', '1', '8'], 'Les gradients des deux mini-batchs ($[d_1,d_3]$ et $[d_2,d_5]$) sont combinés : 4 exemples par mise à jour.', AK(6)],
      ]),
      ...dl.quiz('c3-autodist', [
        [1, 'Que signifie AutoDist ?', ['Automatic DIstributed and Synchronous Training', 'Automatic Distribution of Datasets', 'Autonomous Distributed Inference System', 'Automatic Data Instance Sampling Tool'], 'Slide 9 : AutoDist (Automatic DIstributed and Synchronous Training) framework.', A(9)],
        [2, 'Quel est l’ordre des blocs AutoDist ?', ['Profiler → Predictor → Tuner → Trainer', 'Predictor → Profiler → Trainer → Tuner', 'Tuner → Profiler → Predictor → Trainer', 'Trainer → Tuner → Predictor → Profiler'], 'Slide 10 : les flèches vont de l’application au Profiler, au Predictor, au Tuner, au Trainer, puis reviennent.', A(10)],
        [2, 'Que choisit l’Auto-DIST Predictor ?', ['GPU, model parallel, data parallel ou distribute', 'Le taux d’apprentissage', 'Le jeu de données', 'La fonction de perte'], 'Slide 10 : les quatre options listées sous Predictor.', A(10)],
        [2, 'Quel bloc règle les hyperparamètres de l’entraînement distribué ?', ['Auto-DIST Tuner', 'Auto-DIST Profiler', 'Auto-DIST Predictor', 'Auto-DIST Trainer'], R`Le Tuner répond à « Which hyperparameters will be used in a distributed training ? ».`, AK(10)],
        [2, 'Quel réseau relie les machines de l’infrastructure modeste ?', ['1 × 1 Gbps', '2 × 25 Gbps', '1 × 10 Gbps', '2 × 1 Gbps'], 'Slide 11 ; Grid’5000 : 2 × 25 Gbps.', A(11)],
        [2, 'Quels GPU équipent les machines Grid’5000 de Lille ?', ['2 × NVIDIA Tesla P100-PCIE-16GB', '1 × RTX 4060 Ti', '4 × A100', '2 × RTX 3090'], 'Slide 11, avec Xeon Gold 6126 et 192 GiB de RAM.', A(11)],
        [2, 'Combien de machines compte chaque infrastructure testée ?', ['6', '4', '8', '2'], '6 machines (site de Lille) et 6 machines RTX 4060 Ti.', A(11)],
        [3, 'Quel speedup AutoDist obtient-il pour MLP-MQTT sur CPU Grid 5000 ?', ['18,049x', '4,579x', '15,310x', '243,402x'], 'Slide 12 : Grid 5000 CPU 18,049x, GPU 4,579x ; modeste CPU 15,310x, GPU 243,402x.', A(12)],
        [3, 'Quel est le plus grand speedup du tableau ?', ['MLP-MQTT, GPU, infrastructure modeste (243,402x)', 'MLP-MQTT, CPU, Grid 5000 (18,049x)', 'LSTM-RTM, CPU, modeste (14,706x)', 'LSTM-Machines, GPU, modeste (7,117x)'], 'Valeur hors d’échelle par rapport aux autres (toutes sous 19).', A(12)],
        [3, 'Quel cas ne gagne quasiment rien sur GPU modeste ?', ['ResNet (1,008x)', 'ViT (1,138x)', 'MobileNet (1,123x)', 'CNN-PCB (1,233x)'], '1,008x : pratiquement le même temps qu’en référence.', A(12)],
        [2, 'Comment lire « 2,240x » dans le tableau ?', ['Environ 2,24 fois plus rapide', '2 240 fois plus rapide', '2,24 % plus rapide', '2,24 fois plus lent'], 'La virgule est décimale (notation belge).', A(12)],
        [2, 'Quel cas d’usage sert à la démo d’AutoDist (slide 13) ?', ['CNN-PCB', 'MLP-MQTT', 'LSTM-RTM', 'ViT'], '« 1) Cas d’utilisation CNN-PCB ».', A(13)],
        [2, 'Quand a été soutenue la thèse de J.-S. Lerat qui répond aux défis ?', ['21 novembre 2025', '8 décembre 2026', '1er décembre 2026', '2012'], 'Slide 9 : « PhD thesis of Jean-Sébastien Lerat, November 21st, 2025 ».', A(9)],
        [3, 'Pourquoi les gains diffèrent-ils entre Grid’5000 et l’infrastructure modeste ?', ['Matériel et réseau différents (P100 et 2 × 25 Gbps contre RTX 4060 Ti et 1 Gbps) : le coût des échanges et du calcul change', 'Parce que les jeux de données sont différents', 'Parce qu’AutoDist n’est pas utilisé sur Grid’5000', 'Parce que la virgule n’a pas le même sens'], R`Le speedup dépend du rapport calcul / communication : un lien lent pénalise la synchronisation, un GPU différent change le temps de calcul.`, AK(12)],
      ]),
      ...dl.quiz('c3-ssl', [
        [1, 'Quel problème motive l’auto-supervision dans le cas PCB ?', ['Des étiquettes manquantes et inconnues', 'Un manque de puissance de calcul', 'Des images trop grandes', 'Un réseau trop profond'], 'Slide 15 : « Problem : Missing and unknown labels ».', A(15)],
        [2, 'Comment PatchCore détecte-t-il une anomalie ?', ['En comparant les features des patchs à une banque mémoire d’échantillons normaux', 'En générant des anomalies artificielles', 'En entraînant un classifieur sur des défauts étiquetés', 'En reconstruisant l’image avec un autoencodeur'], 'Slide 15 : « comparing image patch features against a memory bank of normal samples » ; générer des anomalies, c’est CutPaste.', A(15)],
        [2, 'Comment CutPaste apprend-il ?', ['Par auto-supervision, avec des anomalies générées artificiellement', 'En comparant à une banque mémoire', 'Avec des étiquettes humaines', 'Par apprentissage par renforcement'], 'Slide 15 : il apprend les motifs normaux grâce à des anomalies artificielles.', A(15)],
        [2, 'Quel est le contexte industriel du cas d’usage ?', ['Détecter et compter des pièces de PCB et leurs anomalies', 'Prévoir la demande électrique', 'Reconnaître des actions dangereuses', 'Prédire un code douanier'], 'Slide 15 : « detect and count PCB pieces and anomalies in industrial environments ».', A(15)],
        [2, 'Que signifie AIDA ?', ['AI-Driven Automation for Quality Control', 'Automatic Image Defect Analysis', 'Artificial Intelligence for Data Annotation', 'Autonomous Industrial Deep Agent'], 'Slide 16 : « Towards AI-Driven Automation for Quality Control ».', A(16)],
        [3, 'Pourquoi une banque d’échantillons normaux suffit-elle à PatchCore ?', ['Un patch loin de tous les patchs normaux est jugé anormal, sans avoir vu de défaut', 'Parce que les anomalies sont toujours identiques', 'Parce que la banque contient aussi des anomalies', 'Parce qu’il réentraîne le réseau à chaque image'], R`Le score d’anomalie est la distance au plus proche voisin normal ; il localise aussi l’anomalie (le patch concerné).`, AK(15)],
        [3, 'Comment CutPaste fabrique-t-il une « anomalie » ?', ['Il découpe un morceau d’une image normale et le recolle ailleurs', 'Il ajoute du bruit gaussien', 'Il demande à un expert de dessiner un défaut', 'Il fait pivoter l’image'], R`Le réseau apprend à distinguer l’image intacte de l’image rapiécée, ce qui l’oblige à apprendre l’aspect normal.`, AK(15)],
        [2, 'Quel est l’objectif annoncé du SSL dans ce chapitre ?', ['Apprendre avec moins de données annotées', 'Apprendre sans aucune donnée', 'Accélérer l’inférence', 'Expliquer les décisions'], 'Slide 15 : « Learn with less annotated data through Self-Supervised Learning ».', A(15)],
      ]),
      ...dl.quiz('c3-modal', [
        [1, 'Comment Liang, Zadeh et Morency (2022) définissent-ils une modalité ?', ['La manière dont un événement est perçu ou enregistré', 'Un type de couche neuronale', 'Un format de fichier', 'Une étape d’entraînement'], 'Slide 6 : un signal d’un capteur, ou une représentation construite à partir de lui.', B(6)],
        [2, 'Sur l’axe « brut → abstrait » de la slide 6, quelle modalité est la plus abstraite ?', ['Tabulaire', 'Audio', 'Image', 'Vidéo'], 'L’axe va de l’audio (proche du capteur) au tabulaire (loin du capteur : âge, résultats de tests).', B(6)],
        [2, 'Dans l’exemple du patient (slide 6), quel est le diagnostic ?', ['Pneumonie', 'Alzheimer', 'Covid-19', 'Bronchite'], 'Radio du thorax + « Cough and fever for five days » + âge 67, 39,2 °C → pneumonie.', B(6)],
        [2, 'Quelle est la structure du texte selon la slide 7 ?', ['Une séquence de tokens, discrète et symbolique', 'Une grille 2-D, continue et spatiale', 'Un signal 1-D, continu et temporel', 'Un ensemble fixe de features'], 'Encodeurs typiques : RNN, LSTM, Transformer.', B(7)],
        [2, 'Quels encodeurs typiques la slide 7 donne-t-elle pour le tabulaire ?', ['MLP, Transformer', 'CNN, Transformer', 'RNN, LSTM', 'CNN, LSTM'], 'Tabular : fixed set of features, numbers and categories.', B(7)],
        [2, 'Une image RGB et sa carte de profondeur ont une hétérogénéité :', ['moyenne', 'faible', 'forte', 'nulle'], 'Faible : deux photos de la même caméra ; forte : une image et un texte.', B(7)],
        [2, 'Qu’est-ce que la synergie entre modalités ?', ['Une information nouvelle qui n’apparaît qu’en combinant les modalités', 'La même information dans plusieurs modalités', 'Une information qu’une seule modalité porte', 'L’alignement temporel des modalités'], 'Slide 8 : redondance, unicité, synergie (Liang, Zadeh & Morency, 2022).', B(8)],
        [2, 'Dans le diagramme de Venn de la slide 8, que trouve-t-on seulement dans le texte ?', ['Fièvre, depuis cinq jours', 'Anatomie du poumon', '« Un problème pulmonaire »', 'Âge 67'], 'Seulement dans l’image : anatomie du poumon ; dans les deux : « a lung problem ».', B(8)],
        [3, 'Où vivent les connexions et où se produisent les interactions (slide 8) ?', ['Connexions dans les données, interactions dans le modèle', 'Connexions dans le modèle, interactions dans les données', 'Les deux dans les données', 'Les deux dans le modèle'], '« Connections live in the data ; interactions happen inside the model when modalities are combined. H-XAI measures both (stage 2). »', B(8)],
        [2, 'Lequel n’est PAS un des six défis du multimodal (slide 9) ?', ['Distribution', 'Alignment', 'Transference', 'Quantification'], 'Representation, Alignment, Reasoning, Generation, Transference, Quantification.', B(9)],
        [2, 'Quel défi correspond à « quelle modalité pilote la décision ? » ?', ['Quantification', 'Representation', 'Reasoning', 'Alignment'], 'Slide 9 : Quantification, associée à H-XAI.', B(9)],
        [3, 'Quel exemple illustre le défi Transference ?', ['La profondeur qui aide un modèle RGB', 'Une étape de recette ↔ son extrait vidéo', 'Le visual question answering', 'Texte → image'], 'Transference : une modalité riche aide une plus faible.', B(9)],
        [3, 'Quel exemple illustre le défi Alignment ?', ['Une étape de recette ↔ son extrait vidéo', 'La profondeur qui aide un modèle RGB', 'La génération de légendes', 'Le VQA'], 'Alignment : trouver quelles parties de chaque modalité se correspondent.', B(9)],
        [2, 'Quelle contribution répond à « comment fusionner sans perdre l’information propre à chaque modalité ? » ?', ['MultConcat (contribution 1)', 'H-XAI (contribution 2)', 'FATE (contribution 3)', 'AutoDist'], 'Slide 12 : question 1 → contribution 1.', B(12)],
        [3, 'Quelle contrainte précise la question de recherche 2 ?', ['Interpréter la contribution de chaque modalité sans modifier les mécanismes internes du modèle', 'Utiliser seulement deux modalités', 'Entraîner le modèle plus vite', 'Choisir l’encodeur optimal'], 'Slide 12 : « without modifying the inner mechanisms of the model ».', B(12)],
        [2, 'Que répondent les lunettes Meta devant l’Atomium (slide 4) ?', ['Qu’il a été construit pour l’Exposition universelle de Bruxelles de 1958 et représente un cristal de fer agrandi 165 milliards de fois', 'Qu’il s’agit de la tour Eiffel', 'Qu’il mesure 165 mètres', 'Qu’il a été construit en 1985'], 'Exemple d’IA moderne multimodale : image + question vocale → réponse.', B(4)],
        [2, 'Quels sont les trois verbes de la slide 5 sur l’IA multimodale ?', ['Combine, Design, Interpret', 'Encode, Fuse, Classify', 'Train, Test, Deploy', 'Align, Reason, Generate'], R`Ils annoncent les trois contributions : combiner (MultConcat), concevoir (FATE), interpréter (H-XAI).`, BK(5)],
      ]),
      ...dl.quiz('c3-multconcat', [
        [1, 'Que capte la partie $Z=\\bigodot_i out_i$ de MultConcat ?', ['Les interactions intermodales', 'Les features propres à chaque modalité', 'La position des tokens', 'Le bruit des données'], 'Slide 20 : « cross-modal interactions ».', B(20)],
        [1, 'Que préserve la partie $C=\\|_i\\,out_i$ ?', ['Les features propres à chaque modalité', 'Les interactions intermodales', 'La moyenne des modalités', 'Les gradients'], 'Slide 20 : « modality-specific features ».', B(20)],
        [2, 'Comment s’écrit MultConcat ?', [R`$C\,\|\,Z$`, R`$C+Z$`, R`$C\odot Z$`, R`$\max(C,Z)$`], 'On concatène la vue concaténation et la vue produit (slide 16, en filigrane).', B(16)],
        [2, 'Quelles dimensions d’embedding montre la slide 18 ?', ['Image 2048, texte 768, tabulaire 32', 'Image 768, texte 2048, tabulaire 32', 'Image 512, texte 512, tabulaire 512', 'Image 2048, texte 1024, tabulaire 64'], R`$\mathbb R^{2048}$, $\mathbb R^{768}$, $\mathbb R^{32}$ : chaque embedding vit dans un espace différent.`, B(18)],
        [2, 'Que fait la couche Linear + ReLU de la slide 19 ?', ['Projeter tous les embeddings dans un espace partagé de même dimension', 'Classer le produit', 'Normaliser les images', 'Masquer une modalité'], '« A linear layer + ReLU maps them into one shared space ».', B(19)],
        [2, 'Pourquoi faut-il projeter dans un espace commun avant le produit ?', ['Le produit terme à terme exige des vecteurs de même taille', 'Pour réduire l’overfitting', 'Pour ajouter de la non-linéarité seulement', 'Pour accélérer l’entraînement'], R`On ne peut pas multiplier composante par composante un vecteur de 2048 et un vecteur de 768.`, BK(19)],
        [2, 'Pour quelle phase de fusion MultConcat convient-il ?', ['Seulement la fusion intermédiaire', 'Seulement la fusion tardive', 'Les deux', 'La fusion précoce (sur les données brutes)'], 'Slide 36 : « Multconcat is only suitable for intermediate fusion ».', B(36)],
        [2, 'De quoi MultConcat dépend-il, selon la slide 36 ?', ['D’encodeurs robustes', 'D’un grand nombre de modalités', 'D’un mécanisme d’attention', 'De données étiquetées à la main'], '« It is dependant on robust encoders ».', B(36)],
        [2, 'Lequel n’est PAS un avantage de MultConcat (slide 36) ?', ['Utilisable en zero-shot', 'Capte l’information inter et intra modalité', 'Extensible à plusieurs modalités', 'Léger'], 'Le zero-shot est l’atout des grands VLM ; MultConcat doit être entraîné.', B(36)],
        [3, 'Trois modalités projetées en dimension 128 : quelle taille a le vecteur MultConcat ?', ['512', '384', '128', '256'], R`$C$ : $3\times128=384$ ; $Z$ : 128 ; $C\,\|\,Z$ : 512.`, BK(20)],
        [3, 'Pourquoi le produit seul ($Z$) ne suffit-il pas ?', ['Il écrase l’information propre : une composante faible ou nulle dans une modalité annule le produit', 'Il est trop coûteux', 'Il ne fonctionne qu’avec deux modalités', 'Il ne capte pas les interactions'], R`D’où la concaténation $C$, qui garde chaque modalité intacte à côté des interactions.`, BK(20)],
        [3, 'Pourquoi MultConcat est-il inadapté à la fusion tardive ?', ['En fusion tardive on ne combine que des scores de décision : il n’y a plus d’embeddings riches dont capter les interactions', 'Parce que la fusion tardive interdit la concaténation', 'Parce que les scores sont négatifs', 'Parce que la fusion tardive demande une attention'], R`MultConcat opère sur les embeddings (fusion intermédiaire) ; c’est aussi pourquoi FATE juge incompatibles certaines combinaisons.`, BK(36)],
        [2, 'Combien de paramètres compte le modèle MultConcat (mul + concat) dans l’ablation de la douane ?', ['2,18 M', '3,18 M', '1,18 M', '21,8 M'], 'Comme add et mean ; l’attention monte à 3,18 M.', B(25)],
      ]),
      ...dl.quiz('c3-cas', [
        [1, 'Que prédit le cas d’usage 1 ?', ['Le code SH (Harmonized System) d’une déclaration en douane', 'Une action dangereuse', 'Un diagnostic d’Alzheimer', 'Une anomalie de PCB'], 'Slide 21 : HS-code prediction for customs fraud detection.', B(21)],
        [2, 'Dans le code SH 90 07 91, que désigne « 07 » ?', ['La position (heading)', 'Le chapitre', 'La sous-position', 'Le pays'], 'Chapitre 90, heading 07, sub-heading 91.', B(21)],
        [2, 'Combien de déclarations et de classes contient le jeu de la douane ?', ['2 144 déclarations, 16 classes HS6', '1 632 déclarations, 3 classes', '1 179 déclarations, 2 classes', '2 144 déclarations, 90 classes'], 'Slide 22, données fournies par e-Origin.', B(22)],
        [2, 'Quel est le gain annoncé de la fusion multimodale sur la douane ?', ['+10,6 % de top-3 par rapport au modèle unimodal', '+10,6 % de top-1', '+0,6 % de top-5', '+16 % d’accuracy'], R`$0{,}935-0{,}829=0{,}106$ (MultConcat ResNet50 + SimCSE contre texte seul SimCSE).`, B(24)],
        [3, 'Quelle combinaison obtient le meilleur top-1 de la slide 24 ?', ['MultConcat + ViT + SimCSE (0,653)', 'MultConcat + ResNet50 + SimCSE (0,612)', 'Concat + ViT + SimCSE (0,624)', 'MultConcat sans image (0,647)'], 'Le meilleur top-3/top-5 est MultConcat + ResNet50 (0,935 / 0,982), encadré en vert.', B(24)],
        [3, 'Que donne LMF sur la douane ?', ['De très mauvais scores (top-1 0,088 avec ViT)', 'Les meilleurs scores', 'Les mêmes scores que Concat', 'Des scores proches de MultConcat'], 'LMF : 0,088 / 0,188 / 0,347 (ViT) et 0,047 / 0,182 / 0,241 (ResNet50).', B(24)],
        [2, 'Dans l’ablation (slide 25), quelle opération est la meilleure en top-1 ?', ['mul (0,706)', 'attention (0,671)', 'add (0,700)', 'mean (0,700)'], 'Mul (avec concat) = MultConcat.', B(25)],
        [2, 'Pourquoi ne pas retenir l’attention malgré ses meilleurs top-3 et top-5 ?', ['Elle ajoute des paramètres (3,18 M contre 2,18 M) : plus coûteuse', 'Elle est moins bonne partout', 'Elle ne converge pas', 'Elle est incompatible avec la concaténation'], 'Slide 25 : « Attention mechanism adds extra parameters → more costly ».', B(25)],
        [3, 'Que montre la colonne « + Concat » de l’ablation ?', ['Ajouter la concaténation améliore presque toutes les opérations (mul : 0,647 → 0,706)', 'La concaténation dégrade toujours les résultats', 'La concaténation n’a aucun effet', 'Elle double le nombre de paramètres'], 'C’est la justification de la partie « concat » de MultConcat.', B(25)],
        [2, 'D’où viennent les cartes de profondeur du cas 2 ?', ['Elles sont générées après coup avec Monodepth', 'D’un capteur de profondeur sur le chantier', 'D’un lidar', 'Elles sont dessinées par Unity'], 'Slide 27 : seulement des flux RGB, « Depth maps generated later using Monodepth ».', B(27)],
        [2, 'Combien d’actions dangereuses simulées contient le jeu Infrabel ?', ['1 632', '2 144', '1 179', '746'], 'Slide 27 : simulées avec le moteur de jeu Unity.', B(27)],
        [2, 'Quelles sont les sous-classes « Danger » du cas 2 ?', ['Cabin-Worker, Bucket-Worker, Track-Excavator', 'Fall, Fire, Collision', 'Train, Worker, Track', 'Excavator, Crane, Truck'], 'Slide 27 : 1 – No Danger ; 2 – Danger.', B(27)],
        [3, 'Avec quel backbone MultConcat RGB-D dépasse-t-il le RGB seul ?', ['SlowFast (0,893 contre 0,8601)', 'C3D (0,675 contre 0,806)', 'TimeSformer (0,465 contre 0,7901)', 'Aucun'], 'Slide 29 : « MultConcat suits with SlowFast encoder ».', B(29)],
        [3, 'La slide 29 conclut que « les modèles font mieux en RGB seul ». Qu’en dit le tableau ?', ['C’est vrai pour C3D et TimeSformer mais pas pour SlowFast', 'C’est vrai pour tous les backbones', 'C’est faux pour tous les backbones', 'Le tableau ne contient pas de RGB seul'], 'SlowFast RGB-D (0,893) > RGB seul (0,8601).', B(29)],
        [2, 'Que montre la visualisation t-SNE de la slide 30 ?', ['RGB + profondeur avec MultConcat sépare mieux les groupes, avec un groupe à part pour les actions sûres', 'Les embeddings RGB sont parfaitement séparés', 'Aucune différence entre RGB et RGB-D', 'La profondeur seule sépare tout'], 'Les embeddings RGB forment des groupes qui se chevauchent.', B(30)],
        [2, 'Combien d’échantillons compte le jeu ADNI utilisé ?', ['1 179', '1 632', '2 144', '433'], 'Slide 32 : IRM 3D T1, ADNI-1 1,5 T, téléchargé en février 2025.', B(32)],
        [2, 'Quelle étape de prétraitement de l’IRM retire le crâne ?', ['Le skull stripping', 'Le recalage affine', 'L’imputation', 'La mise à l’échelle'], 'Slide 32 : IRM d’origine → affine registration → skull stripping.', B(32)],
        [2, 'Quelles sont les étapes du prétraitement tabulaire (slide 32) ?', ['Sélection de colonnes avec des experts, imputation, mise à l’échelle', 'Tokenisation, embedding, softmax', 'Recalage, skull stripping, coupe', 'Normalisation, dropout, pooling'], 'Column selection with domain experts → Data imputation → Scaling values.', B(32)],
        [3, 'Que conclut la slide 34 sur la phase de fusion ?', ['La fusion intermédiaire (features) bat la fusion tardive (décisions)', 'La fusion tardive est meilleure', 'Les deux sont équivalentes', 'Il faut fusionner les données brutes'], 'Ex. Average/MLP : 0,984 en intermédiaire contre 0,952 en tardive.', B(34)],
        [3, 'Quelle est la meilleure fusion tardive du cas Alzheimer ?', ['Add (accuracy 0,976)', 'Min (0,905)', 'Average (0,952)', 'MultConcat'], 'MultConcat n’a pas de version tardive (« \\ » dans le tableau).', B(34)],
        [3, 'Quelle représentation du tabulaire donne la meilleure accuracy unimodale (slide 35) ?', ['Numérique avec TabEncoderMLP (96,97 %)', 'Texte sérialisé avec ClinicalBERT (93,94 %)', 'Volume 3D avec DenseNet3D', 'Coupe coronale avec VGG16'], 'Et pour l’IRM : 3D DenseNet3D 92,86 % contre 2D VGG16 86,51 %.', B(35)],
        [3, 'Quelle fusion égale MultConcat en fusion intermédiaire sur Alzheimer ?', ['Min (0,992 / 0,982 / 0,995)', 'Add', 'Average', 'Aucune'], 'Le tableau de la slide 34 donne exactement les mêmes scores à Min et MultConcat.', B(34)],
        [2, 'Combien de participants AD (Alzheimer) compte le tableau ADNI ?', ['152 (433 IRM)', '179 (746 IRM)', '1 179', '76'], 'CN : 179 participants, 746 IRM.', B(32)],
      ]),
      ...dl.quiz('c3-hxai', [
        [1, 'Que fait l’étape 1 de H-XAI ?', ['Retirer une modalité et mesurer la chute d’accuracy', 'Masquer des patchs et des mots', 'Segmenter l’image', 'Chercher la meilleure architecture'], 'Slide 41 : « Stage 1 · remove one modality, measure the accuracy drop ».', B(41)],
        [2, 'Quelle est la formule de la contribution de l’étape 1 ?', [R`$C_m=\text{Acc}(F_{\text{all}},\mathcal D)-\text{Acc}(F_{\bar m},\mathcal D)$`, R`$C_m=\text{Acc}(F_{\bar m},\mathcal D)-\text{Acc}(F_{\text{all}},\mathcal D)$`, R`$C_m=\text{Acc}(F_{\text{all}},\mathcal D)/\text{Acc}(F_{\bar m},\mathcal D)$`, R`$C_m=\phi_m/\sum\phi$`], R`Exemple : $0{,}86-0{,}70=+0{,}16$ (valeurs illustratives).`, B(41)],
        [2, 'Que signifie une contribution négative à l’étape 1 (slide 47) ?', ['La modalité nuit : le modèle fait mieux sans elle', 'La modalité est indispensable', 'Le calcul est faux', 'La modalité est redondante'], 'Classes 854442, 391990 (−0,20) et 950590 (−0,15) ; possibles images sans rapport ou peu claires.', B(47)],
        [2, 'Que masque MM-SHAP à l’étape 2 ?', ['Des patchs d’image et des mots', 'Des modalités entières', 'Des couches du réseau', 'Des neurones'], 'Slide 43 : « MMSHAP hides patches and words ».', B(43)],
        [2, 'Quel est le poids de la formule de Shapley (slide 43) ?', [R`$\frac{|S|!\,(n-|S|-1)!}{n!}$`, R`$\frac{1}{n}$`, R`$\frac{|S|}{n}$`, R`$\frac{n!}{|S|!}$`], R`$\phi_j=\sum_{S\subseteq N\setminus\{j\}}\frac{|S|!(n-|S|-1)!}{n!}[v(S\cup\{j\})-v(S)]$.`, B(43)],
        [2, 'Quelle modalité contribue le plus sur la douane selon MM-SHAP ?', ['Le texte (≈ 0,88)', 'L’image (≈ 0,88)', 'Les deux à égalité', 'La catégorie seule'], 'Slide 48 : texte 0,8887 / 0,8807 / 0,8759 selon la paire.', B(48)],
        [3, 'Sur la paire image-description, que devient la part de l’image sur les prédictions incorrectes ?', ['Elle monte de 0,1161 à 0,1705', 'Elle baisse de 0,1705 à 0,1161', 'Elle reste à 0,1193', 'Elle devient nulle'], '« Sometimes image modality misleads the model ».', B(48)],
        [2, 'Pourquoi, avec MM-SHAP, les autres modalités restent-elles inchangées ?', ['MM-SHAP est conçu pour deux entrées : seule la paire choisie est masquée', 'Parce qu’elles sont inutiles', 'Parce qu’elles sont déjà masquées', 'Parce que SHAP ne masque que le texte'], 'Remarque de la slide 48.', B(48)],
        [2, 'Quelles parts texte / image donne l’exemple « usb type usb cable » ?', ['96 % / 4 %', '4 % / 96 %', '62 % / 38 %', '50 % / 50 %'], R`$\phi_{\text{text}}=0{,}6160$, $\phi_{\text{img}}=0{,}0245$.`, B(49)],
        [3, 'Dans la cascade InterSHAP de MultConcat, quel terme contribue le plus ?', ['Les interactions (+0,18)', 'Le titre (+0,13)', 'L’image (+0,02)', 'La catégorie (+0,09)'], R`De $E[f(X)]=0{,}138$ à $f(x)=0{,}673$ ; MultConcat s’appuie davantage sur les interactions intermodales.`, B(50)],
        [2, 'Combien de régions donnent Quick Shift et SAM2 sur l’exemple de la valise ?', ['148 superpixels contre 7 régions', '7 contre 148', '9 contre 9', '64 contre 12'], 'Slide 46 : Quick Shift coupe les objets, SAM2 les garde entiers.', B(46)],
        [2, 'Quelle méthode d’attribution l’étape 3 combine-t-elle avec SAM ?', ['LIME / KernelSHAP', 'Grad-CAM seulement', 'MM-SHAP', 'Dropout'], 'Slide 52 : « segmentation-guided attribution (LIME / KernelSHAP + SAM) ».', B(52)],
        [2, 'Dans quel ordre la ligne directrice de H-XAI enchaîne-t-elle les étapes ?', ['Accuracy → MM-SHAP / SHAP → segmentation', 'Segmentation → SHAP → accuracy', 'SHAP → accuracy → segmentation', 'Accuracy → segmentation → SHAP'], 'Slide 52 : global, puis par exemple, puis visuel.', B(52)],
        [3, 'Quelles sont les trois vues XAI combinées (slides 69, 75) ?', ['Globale (accuracy), fine (Shapley), visuelle (segmentation)', 'Locale, globale, contrefactuelle', 'Gradient, attention, perturbation', 'Texte, image, tabulaire'], 'Global View, Fine-grained View, Visual View.', B(69)],
        [3, 'Quel est le point faible de l’étape 1 par rapport à l’étape 2 ?', ['Elle est globale (sur tout le jeu) et ne dit rien d’un exemple précis', 'Elle modifie les poids du modèle', 'Elle ne marche que sur le texte', 'Elle demande une segmentation'], R`L’étape 2 descend au niveau de l’exemple et distingue prédictions correctes et incorrectes.`, BK(41)],
        [2, 'Que mesure l’étape 1 sur la figure de la slide 41 ?', ['La chute d’accuracy de 86 % à 70 % quand on retire l’image', 'La part du texte dans une prédiction', 'Le nombre de superpixels', 'Le temps d’entraînement'], R`$C_{\text{image}}=0{,}86-0{,}70=+0{,}16$ (valeurs illustratives).`, B(41)],
      ]),
      ...dl.quiz('c3-fate', [
        [1, 'Que signifie FATE ?', ['Fusion Architecture Through Exploration', 'Feature Alignment Through Encoding', 'Fast Attention Transformer Encoder', 'Fusion And Training Engine'], 'Slide 53 ; « explore the design space, keep the best combination ».', B(53)],
        [2, 'Que contient une combinaison α ?', [R`Les encodeurs $e_1..e_M$, l’opérateur de fusion $\bigoplus$ et la phase $t$`, 'Seulement les encodeurs', 'Seulement l’opérateur de fusion', 'Les hyperparamètres d’entraînement'], R`Slide 60 : $\alpha=(e_1,\dots,e_M,\ \bigoplus,\ t)$.`, B(60)],
        [2, 'Quelles phases de fusion FATE considère-t-il ?', [R`$T=\{\text{intermediate},\ \text{late}\}$`, R`$T=\{\text{early},\ \text{late}\}$`, R`$T=\{\text{early},\ \text{intermediate},\ \text{late}\}$`, R`$T=\{\text{intermediate}\}$`], 'Slide 57 : seules les phases intermédiaire et tardive sont dessinées ; pas de fusion précoce dans l’espace de FATE.', B(57)],
        [2, 'En fusion tardive (slide 57), que fusionne-t-on ?', ['Les scores des classifieurs de chaque modalité', 'Les embeddings', 'Les données brutes', 'Les poids des encodeurs'], 'Encoder → Classifier → Scores → Fusion → Task head ; en intermédiaire : Encoder → Embedding → Fusion.', B(57)],
        [2, 'Que se passe-t-il si une combinaison n’est pas compatible ?', ['Elle est arrêtée au niveau de la configuration (« config-level stopped »)', 'Elle est entraînée quand même', 'Elle est gardée dans la shortlist', 'Elle remplace α*'], 'Slides 61-63 : boucle de recherche.', B(61)],
        [2, 'Que se passe-t-il si une combinaison est sous la médiane ?', ['Elle est arrêtée (median stopped)', 'Elle est gardée', 'Elle est réentraînée', 'On change de phase'], '« Below median ? yes → Median stopped ».', B(62)],
        [2, 'Combien de combinaisons compte l’espace A du cas douane ?', ['40', '11', '20', '80'], R`$5\times2\times2\times2=40$ (opérateur, encodeur image, encodeur texte, phase).`, B(66)],
        [2, 'Quels encodeurs de texte FATE explore-t-il sur la douane ?', ['SimCSE et BERT', 'ResNet50 et ViT', 'CLIP et BLIP', 'GPT-2 et LLaMA'], 'Image : ResNet50, ViT.', B(66)],
        [3, 'Combien de combinaisons ont été arrêtées pour sous-performance ?', ['31', '4', '5', '0'], '4 incompatibles, 31 sous la médiane, 5 terminées.', B(67)],
        [2, 'Quelle fraction de A est entraînée jusqu’au bout ?', ['12,5 %', '50 %', '100 %', '77,5 %'], '5 / 40 ; la couverture de A est de 100 %.', B(67)],
        [2, 'Combien de temps FATE a-t-il économisé sur la douane ?', ['50 % (1 h 13 contre 2 h 26)', '12,5 %', '25 %', '87,5 %'], 'Slide 67 : 1 h 13 min avec les arrêts, 2 h 26 min sans arrêt, soit la moitié du temps gagnée.', B(67)],
        [2, 'Quelle combinaison FATE classe-t-il première ?', ['MultConcat + ResNet50 + SimCSE, intermédiaire', 'Concat + ViT + SimCSE, intermédiaire', 'MultConcat + ViT + SimCSE, tardive', 'MultConcat + ResNet50 + BERT, intermédiaire'], 'Validation loss 0,9411 ; Concat + ViT + SimCSE est 2e (0,9571).', B(68)],
        [3, 'Sur quel critère la shortlist est-elle classée ?', ['La validation loss (la plus basse d’abord)', 'L’accuracy de test', 'Le nombre de paramètres', 'Le temps d’entraînement'], '« Val. loss ↓ » : 0,9411, 0,9571, 0,9815, 1,0088, 1,1477.', B(68)],
        [3, 'Quelle phase ont toutes les combinaisons de la shortlist ?', ['Intermédiaire', 'Tardive', 'Mixte', 'Précoce'], 'Les cinq terminées sont en fusion intermédiaire.', B(68)],
        [3, 'Pourquoi l’arrêt à la médiane fait-il gagner du temps sans trop risquer ?', ['Une combinaison déjà sous la médiane après quelques époques a peu de chances de finir première', 'Parce qu’il arrête les meilleures', 'Parce qu’il réduit le nombre d’époques de toutes les combinaisons', 'Parce qu’il ne garde qu’une combinaison au hasard'], R`C’est une règle d’arrêt précoce : on n’entraîne jusqu’au bout (10 époques) que les candidates prometteuses.`, BK(62)],
        [2, 'Que renvoie FATE à la fin ?', [R`La meilleure combinaison $\alpha^\star$`, 'Toutes les combinaisons entraînées', 'Une moyenne des modèles', 'Un grand VLM'], R`Slide 64 : « FATE returns the best combination $\alpha^\star$ », qui sélectionne encodeurs, méthode et phase.`, B(64)],
      ]),
      ...dl.quiz('c3-vlm', [
        [1, 'Quel exemple le cours donne-t-il d’un VLM two-tower ?', ['CLIP', 'LXMERT', 'Qwen-VL', 'VisualBERT'], 'Slide 70 : (a) Two-Tower VLM → CLIP.', B(70)],
        [2, 'Qu’est-ce qui distingue un VLM two-leg (LXMERT) ?', ['Des couches de fusion multimodale communes après deux réseaux séparés', 'Un seul réseau unifié', 'Deux réseaux sans aucune fusion', 'Un réseau par classe'], 'Slide 70 : (b) Multi-modal Fusion Layers.', B(70)],
        [2, 'Quel VLM est one-tower dans le cours ?', ['Qwen-VL 2.5 Instruct 30B', 'CLIP', 'LXMERT', 'BLIP'], 'Un réseau unifié reçoit images et textes ensemble.', B(70)],
        [2, 'Quelle accuracy obtient le modèle modulaire de FATE sur la douane ?', ['0,7117', '0,1823', '0,6294', '0,9588'], 'Top-3 0,9294, top-5 0,9588.', B(71)],
        [2, 'Quel est le second bon candidat selon la slide 71 ?', ['VisualBERT', 'BLIP', 'LXMERT', 'FLAVA'], 'VisualBERT : 0,71176 / 0,90000 / 0,94118.', B(71)],
        [2, 'Pourquoi Qwen-VL obtient-il de mauvais résultats ?', ['Utilisé en zero-shot prompting, il n’est pas adapté à une tâche non générique', 'Il a trop peu de paramètres', 'Il ne traite pas les images', 'Il a été fine-tuné sur un autre jeu'], 'Slide 71 : accuracy 0,1823 ; « not suitable for non-generic use cases ».', B(71)],
        [2, 'Quelle est la principale limite des modèles modulaires guidés par FATE ?', ['Pas de zero-shot : il faut toujours un entraînement ou fine-tuning spécifique', 'Ils sont limités à image + texte', 'Ils sont extrêmement gourmands', 'On ne peut pas ajouter de modalité'], 'Slide 72 : c’est le seul « contre » listé pour FATE ; image + texte seulement et gourmandise concernent les VLM et grands VLM.', B(72)],
        [2, 'Quelle limite le cours attribue-t-il aux VLM (non « large ») ?', ['Limités à image + texte ; difficile voire impossible d’ajouter des modalités', 'Pas de fine-tuning possible', 'Extrêmement gourmands', 'Pas d’architecture prête à l’emploi'], 'Slide 72 ; leurs atouts : plug-and-play avec tête légère + fine-tuning, plutôt sobres.', B(72)],
        [2, 'Tâche vision-langage générique : que recommande la slide 73 ?', ['Un grand VLM avec prompting', 'FATE', 'Un VLM fine-tuné', 'Un modèle unimodal'], 'For generic VL tasks → LVLMs with prompting.', B(73)],
        [2, 'Tâche spécifique, sans projet d’extension à d’autres modalités ?', ['Un VLM avec fine-tuning', 'FATE', 'Un grand VLM avec prompting', 'MultConcat en fusion tardive'], 'Slide 73 : « specific tasks + no plan for extension to other modalities → VLMs with finetuning ».', B(73)],
        [2, 'Tâche spécifique, avec extension prévue à d’autres modalités ?', ['FATE', 'Un VLM avec fine-tuning', 'Un grand VLM avec prompting', 'CLIP en zero-shot'], 'Slide 73 : FATE permet d’ajouter facilement une modalité.', B(73)],
        [3, 'Que dit le « no free lunch » de la conclusion ?', ['Aucune architecture (modulaire, VLM, grand VLM) n’est idéale partout : le choix dépend du cas d’usage', 'Les grands VLM sont toujours meilleurs', 'FATE est toujours le meilleur choix', 'Le fine-tuning est toujours inutile'], 'Slide 75, contribution 3.', B(75)],
        [3, 'Selon la conclusion, quand MultConcat dépasse-t-il les opérateurs standards ?', ['Quand les encodeurs sont robustes', 'Toujours', 'Seulement en fusion tardive', 'Seulement avec deux modalités'], 'Slide 75, contribution 1 (cohérent avec SlowFast contre C3D / TimeSformer).', B(75)],
        [3, 'Qu’équilibre la configuration identifiée par FATE (slide 75) ?', ['Performance, robustesse et extensibilité', 'Coût, vitesse et mémoire', 'Précision, rappel et F1', 'Biais, variance et bruit'], 'Contribution 3.', B(75)],
        [3, 'Sur combien de scénarios reposent les résultats de la thèse ?', ['Trois (douane, chantier, Alzheimer)', 'Un', 'Cinq', 'Six'], '« All our findings are backed up with realistic evaluation across three diverse scenarios ».', B(75)],
        [3, 'Le modèle FATE et VisualBERT ont presque la même accuracy. Où se fait la différence ?', ['En top-3 et top-5 (0,9294 / 0,9588 contre 0,90 / 0,94118)', 'En accuracy seulement', 'En nombre de paramètres', 'Nulle part'], R`$0{,}7117$ contre $0{,}71176$ : égalité pratique en top-1.`, BK(71)],
      ]),
    ],

    gens: {
      'c3-dist': [G.dataPar],
      'c3-autodist': [G.speedup],
      'c3-multconcat': [G.multDim],
      'c3-hxai': [G.contrib, G.share, G.shap2, G.cascade],
      'c3-fate': [G.fate],
    },
  });
})();
