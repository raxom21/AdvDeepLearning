// Glossaire des notations du cours Advanced Deep Learning. Chaque entrée dit comment lire un symbole et ce qu'il désigne.
// `re` repère le symbole dans le texte source (LaTeX) d'une fiche, d'une carte ou d'un exercice.
// L'app en tire l'encadré « Notations » en tête de chaque fiche et le bouton « Notations » des cartes et exercices.
(function () {
  const R = String.raw;
  const E = (sym, name, def, re, chs = null) => ({ sym, name, def, re: new RegExp(re), chs });

  COURSE.glossary = [
    E(R`x_i,\ w_i,\ b`, 'entrées, poids, biais', R`Les entrées d’un neurone, le poids de chaque entrée, et le biais qui décale le seuil.`, R`w_1x_1|w_ix_i|\\sum_i w_i`),
    E(R`z`, 'pré-activation', R`La somme pondérée $z=\sum_i w_ix_i+b$, avant la fonction d’activation.`, R`\$z=|z=w|\(z\)|f\(z\)`),
    E(R`\hat y`, 'prédiction', R`La sortie du réseau (le chapeau signale une valeur estimée) ; $y$ est la vraie valeur (l’étiquette).`, R`\\hat y`),
    E(R`\sigma(x)`, 'sigmoïde', R`$\frac{1}{1+e^{-x}}$, valeurs dans $]0;1[$, dérivée $\sigma(1-\sigma)\le0{,}25$. Attention : dans la batch normalization, $\sigma_B$ désigne un écart-type.`, R`\\sigma\(|\\sigma'|\\text\{Sigmoid`),
    E(R`\tanh`, 'tangente hyperbolique', R`$\frac{e^x-e^{-x}}{e^x+e^{-x}}$, valeurs dans $]-1;1[$, centrée en zéro.`, R`\\tanh`),
    E(R`\max(0,x)`, 'ReLU', R`Rectified Linear Unit : 0 pour $x\lt0$, $x$ sinon.`, R`\\max\(0|\\text\{ReLU`),
    E(R`\text{softmax}`, 'softmax', R`$\frac{e^{x_i}}{\sum_j e^{x_j}}$ : transforme des scores en probabilités de somme 1.`, R`softmax`),
    E(R`K`, 'nombre de classes', R`La somme de la softmax porte sur les $K$ classes.`, R`\\sum_\{j=1\}\^\{K\}|\^K`),
    E(R`[100,784]`, 'dimensions d’une matrice', R`[lignes, colonnes] : 100 images de 784 pixels. Le produit $X\cdot W$ exige que les colonnes de $X$ égalent les lignes de $W$.`, R`\[100,\s?784\]|\[784,\s?10\]`),
    E(R`W^h,\ W^o`, 'poids caché et de sortie', R`$W^h$ relie l’entrée à la couche cachée, $W^o$ la couche cachée à la sortie.`, R`W\^h|W\^o`),
    E(R`\alpha`, 'taux d’apprentissage', R`La taille du pas de la descente de gradient ($w_{t+1}=w_t-\alpha\,\partial L/\partial w_t$). Dans les slides 40-42, il est noté $\sigma$. Dans le tableau des activations, $\alpha$ est aussi la pente de la Leaky ReLU.`, R`\\alpha`),
    E(R`\frac{\partial L}{\partial w}`, 'gradient de la perte', R`De combien la perte $L$ change quand le poids $w$ bouge un peu : la pente qu’on descend.`, R`\\partial`),
    E(R`L,\ \ell`, 'fonction de perte', R`L’erreur à minimiser ; $\ell(h(x_i,w),y_i)$ est la perte d’un exemple.`, R`\\ell\(|\$L\$|Loss`),
    E(R`MSE`, 'erreur quadratique moyenne', R`$\frac1n\sum_i(y_i-\hat y_i)^2$.`, R`MSE`),
    E(R`\mathbb 1(\cdot)`, 'indicatrice', R`Vaut 1 si la condition est vraie, 0 sinon (accuracy : argmax juste ou non).`, R`\\mathbb 1`),
    E(R`\arg\max`, 'argument du maximum', R`L’indice (la classe) qui donne la plus grande valeur, pas la valeur elle-même.`, R`\\arg\\max`),
    E(R`P_k,\ E_i`, 'paramètres et erreur locale', R`$P_k=(a_1,\dots,a_N)$ : les paramètres à l’étape $k$ ; $E_i=(y_i-F(X_i))^2$ : erreur sur la donnée $i$ ; $E=\sum E_i$.`, R`P_0|P_1|E_1|E_i|P_k`),
    E(R`N,\ k`, 'données, taille de mini-batch', R`$N$ données ; mini-batchs de $k$ : $N/k$ itérations par époque.`, R`N/k|\\lceil N/k`),
    E(R`TP,\ FP,\ TN,\ FN`, 'cases de la matrice de confusion', R`Vrais positifs, faux positifs, vrais négatifs, faux négatifs.`, R`\bFP\b|\bFN\b|\bTN\b`), // « TP » seul : ambigu (travaux pratiques)
    E(R`\lambda`, 'coefficient de régularisation', R`Pondère la pénalité L1 ($\lambda\sum|w_j|$) ou L2 ($\lambda\sum w_j^2$) ; hyperparamètre à optimiser.`, R`\\lambda`),
    E(R`\mu_B,\ \sigma_B^2,\ \epsilon`, 'statistiques du mini-batch', R`Moyenne et variance des activations sur le mini-batch ; $\epsilon$ évite la division par zéro.`, R`\\mu_B|\\sigma_B`),
    E(R`\hat x`, 'activation normalisée', R`$\frac{x-\mu_B}{\sqrt{\sigma_B^2+\epsilon}}$ (batch normalization).`, R`\\hat x`),
    E(R`h_t,\ x_t,\ y_t`, 'état caché, entrée, sortie à l’instant t', R`Dans un RNN, $h_t$ résume le passé jusqu’à $t$.`, R`h_t|h_\{t-1\}|x_t`, ['c2']),
    E(R`W_{hh},\ W_{xh}`, 'poids récurrents', R`$W_{hh}$ : état précédent → état courant ; $W_{xh}$ : entrée → état. Partagés à chaque instant.`, R`W_\{hh\}|W_\{xh\}`, ['c2']),
    E(R`C_t,\ f_t,\ i_t,\ o_t`, 'état de cellule et portes du LSTM', R`$C_t$ : la mémoire ; $f_t$ porte d’oubli, $i_t$ porte d’entrée, $o_t$ porte de sortie (des sigmoïdes entre 0 et 1).`, R`C_t|f_t|o_t`, ['c2']),
    E(R`\odot`, 'produit terme à terme', R`Multiplication composante par composante de deux vecteurs.`, R`\\odot`, ['c2']),
    E(R`Q,\ K,\ V`, 'requête, clé, valeur', R`Q : ce qu’un token cherche ; K : ce qu’il offre ; V : l’information partagée.`, R`QK\^T|Q\\cdot K|\\text\{Attention`, ['c2']),
    E(R`d_k`, 'dimension d’une tête', R`Dimension des clés (64 pour GPT-2 small) ; on divise les scores par $\sqrt{d_k}$.`, R`d_k`, ['c2']),
    E(R`T_{25}`, 'demande électrique cible', R`La demande de l’heure 25 prédite à partir des 24 heures précédentes ; $T'$ est la prédiction.`, R`T_\{25\}|T_\{n\+25\}`, ['c2']),
    E(R`W_{i+1,j}`, 'poids proposés par la machine j', R`Serveur de paramètres : chaque machine $j$ calcule ses poids $W_{i+1,j}$ ; le serveur renvoie la moyenne $W_{i+1}=\frac14\sum_j W_{i+1,j}$.`, R`W_\{i\+1,j\}|W_\{i\+1\}`, ['c3']),
    E(R`g_{\text{img}},\ out_i`, 'encodeur d’une modalité, embedding projeté', R`$g$ encode une modalité (image, texte, tabulaire) ; $out_i$ est son embedding après la projection Linear + ReLU dans l’espace commun.`, R`g_\{\\text|out_i`, ['c3']),
    E(R`\bigodot,\ \|`, 'produit terme à terme, concaténation', R`$Z=\bigodot_i out_i$ multiplie les embeddings composante par composante (interactions) ; $C=\|_i\,out_i$ les met bout à bout (information propre). MultConcat $=C\,\|\,Z$.`, R`\\bigodot|\\\|`, ['c3']),
    E(R`C_m,\ F_{\text{all}},\ F_{\bar m}`, 'contribution d’une modalité (H-XAI, étape 1)', R`$F_{\text{all}}$ : modèle avec toutes les modalités ; $F_{\bar m}$ : sans la modalité $m$ ; $C_m$ : différence de leurs accuracies sur les données $\mathcal D$.`, R`C_m|F_\{\\bar m\}|F_\{\\text\{all`, ['c3']),
    E(R`\phi_j,\ v(S)`, 'valeur de Shapley, score d’une coalition', R`$v(S)$ : score du modèle quand seuls les éléments de $S$ (patchs, mots) sont visibles ; $\phi_j$ : contribution moyenne de l’élément $j$ sur toutes les coalitions.`, R`\\phi_|v\(S`, ['c3']),
    E(R`\alpha,\ \alpha^\star,\ A`, 'combinaison, meilleure combinaison, espace de recherche (FATE)', R`$\alpha=(e_1,\dots,e_M,\bigoplus,t)$ : encodeurs, opérateur de fusion, phase ; $A$ : toutes les combinaisons ; $\alpha^\star$ : celle que FATE renvoie.`, R`\\alpha|\|A\|`, ['c3']),
  ];

  // Notations présentes dans un texte, pour un chapitre donné, dans l'ordre de première apparition
  COURSE.notationsIn = (text, ch) => {
    const out = [];
    for (const g of COURSE.glossary) {
      if (g.chs && !g.chs.includes(ch)) continue;
      const m = g.re.exec(text);
      if (m) out.push({ g, at: m.index });
    }
    const seen = new Set();
    return out.filter(x => { const k = x.g.sym; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.at - b.at).map(x => x.g);
  };
  // Première notion (dans l'ordre du cours, chapitre de la notion) où une notation apparaît
  COURSE.firstUse = (g, ch) => COURSE.chapter(ch).sections.find(id => g.re.test(COURSE.sections[id].fiche + COURSE.sections[id].summary));
})();
