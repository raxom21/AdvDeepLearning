// Chapitre 1, première partie : du perceptron à l'entraînement d'un MLP sur MNIST
// Source : Chapter 01_2026.pdf (S. A. Mahmoudi, I-ILIA-202, 24 novembre 2026), slides 1 à 55.
(function () {
  const R = String.raw, dl = COURSE.dl, g = dl.gens;
  const S = n => `Ch. 1, slide ${n}`;

  COURSE.add({
    id: 'c1', kind: 'Chapitre 1 (1re partie)', seen: '2026-11-24',
    title: 'Du perceptron à l’entraînement d’un réseau profond',
    short: 'Ch. 1 A · Perceptron, MLP, gradient',
    source: 'Chapter 01_2026.pdf · slides 1-55',
    pitch: 'Le neurone, ses fonctions d’activation, la softmax, le MLP et son calcul pas à pas, la boucle d’entraînement, la descente de gradient et ses trois variantes, puis l’exemple MNIST amélioré étape par étape de 92 % à 98,2 %.',
    sections: [
      // ------------------------------------------------------------------
      {
        id: 'c1-intro', title: 'Le paysage du deep learning', slides: '4-8',
        summary: 'Le deep learning est un sous-domaine du machine learning (réseaux à beaucoup de couches cachées) ; un réseau apprend une fonction Y = f(X) par aller (forward) et retour (backward) sur des données étiquetées.',
        fiche: R`
${dl.why(R`<p>Avant d’optimiser un réseau, il faut savoir où il se place : quel type d’apprentissage, quelle famille d’architectures, et ce que « apprendre » veut dire concrètement (ajuster des poids pour que la sortie colle aux étiquettes).</p>`)}
<h4>La carte de la slide 5</h4>
<p>Le <b>machine learning</b> se divise en apprentissage <b>supervisé</b>, <b>non supervisé</b> et <b>par renforcement</b> (avec les processus de décision markoviens et le deep reinforcement learning). Le <b>deep learning</b> est la partie du machine learning qui utilise des réseaux profonds. La frise des architectures du cours, dans l’ordre :</p>
${dl.def(R`<b>Perceptron → MLP → CNN → RNN → GAN → Transformers → LLM → VLM</b>`)}
<h4>Peu profond contre profond (slide 6)</h4>
<p>Même structure (couche d’entrée en rouge, couches cachées en orange, couche de sortie en bleu) : la seule différence est le <b>nombre de couches cachées</b>. Un réseau « non profond » en a une ; un réseau « profond » en a plusieurs.</p>
${dl.ex(R`<p>Slides 7-8 : des images de <b>feu</b>, de <b>forêt</b> et de <b>fumée</b>. Avant entraînement, le modèle $Y=f(x)$ répond au hasard pour une image de fumée : <b>30 % / 30 % / 40 %</b> (croix rouge : erreur). Le <b>forward</b> calcule la prédiction, le <b>backward</b> corrige les paramètres. Après entraînement, pour une image de feu : <b>100 % / 0 % / 0 %</b>.</p>`, 'L’exemple feu, forêt, fumée')}
${dl.traps([R`Confondre <b>forward</b> (calcul de la prédiction, de l’entrée vers la sortie) et <b>backward</b> (rétropropagation de l’erreur pour mettre à jour les poids).`, R`Croire que le deep learning est une famille à part du machine learning : c’en est un sous-ensemble.`, R`« Profond » ne parle pas du nombre de neurones par couche mais du <b>nombre de couches cachées</b>.`])}
${dl.recap([R`ML = supervisé, non supervisé, renforcement ; DL = réseaux profonds.`, R`Frise : Perceptron, MLP, CNN, RNN, GAN, Transformers, LLM, VLM.`, R`Apprendre = forward (prédire) puis backward (corriger), en boucle.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-perceptron', title: 'Le perceptron', slides: '10',
        summary: 'Le perceptron calcule une somme pondérée des entrées plus un biais (la pré-activation z), puis lui applique une fonction d’activation f pour produire la sortie ŷ = f(z).',
        fiche: R`
${dl.why(R`<p>C’est la brique de tous les réseaux du cours : un MLP, un CNN, une cellule RNN ou le MLP d’un Transformer ne sont que des perceptrons assemblés. Comprendre ses deux étapes, c’est comprendre ce que fait une couche.</p>`)}
${dl.def(R`<b>Pré-activation</b> (somme pondérée) : $z=w_1x_1+w_2x_2+b$<br><b>Activation</b> : $\hat y=f(z)$<br>Entrées $x_i$, poids $w_i$, biais $b$, sortie $\hat y$.`)}
<p>Sur la slide 10, la fonction d’activation dessinée est un <b>échelon</b> (marche) : le perceptron historique répond 0 ou 1. Les réseaux modernes remplacent l’échelon par une fonction dérivable (sigmoïde, tanh, ReLU…), indispensable pour la descente de gradient.</p>
${dl.ex(R`<p>$x_1=1$, $x_2=2$, $w_1=0{,}5$, $w_2=-1$, $b=1$ : $z=0{,}5-2+1=-0{,}5$. Avec ReLU, $\hat y=\max(0;-0{,}5)=0$. Avec la sigmoïde, $\hat y=1/(1+e^{0{,}5})\approx0{,}378$.</p>`)}
${dl.traps([R`Oublier le biais $b$ : il décale le seuil d’activation, sans lui la frontière passe toujours par l’origine.`, R`Appeler « activation » la somme pondérée : la somme est la <b>pré-activation</b>, l’activation est $f(z)$.`, R`L’échelon n’est pas dérivable (dérivée nulle presque partout) : on ne peut pas l’entraîner par gradient.`])}
${dl.recap([R`$z=\sum_i w_ix_i+b$ (pré-activation), puis $\hat y=f(z)$ (activation).`, R`Une couche = plusieurs perceptrons en parallèle.`, R`Activation dérivable obligatoire pour la rétropropagation.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-activ', title: 'Les fonctions d’activation', slides: '11, 19',
        summary: 'Sigmoïde (0 à 1, non centrée), tanh (−1 à 1, centrée), ReLU (max(0, x), rapide mais neurones morts), Leaky ReLU (0,01x pour x < 0) et softmax (probabilités) : chacune a ses avantages et ses inconvénients, résumés dans le tableau de la slide 19.',
        fiche: R`
${dl.why(R`<p>Sans fonction non linéaire, empiler des couches ne sert à rien : une composition de fonctions linéaires reste linéaire. L’activation apporte la non-linéarité, et son choix décide de la vitesse d’apprentissage (gradient qui passe ou qui s’éteint).</p>`)}
<h4>Les formules (slide 11)</h4>
${dl.def(R`$\text{Sigmoid}(x)=\dfrac{1}{1+e^{-x}}$ (valeurs dans $]0;1[$)<br>
$\tanh(x)=\dfrac{2}{1+e^{-2x}}-1=\dfrac{e^x-e^{-x}}{e^x+e^{-x}}$ (valeurs dans $]-1;1[$)<br>
$\text{ReLU}(x)=\max(0,x)$ : $0$ si $x\lt0$, $x$ si $x\ge0$<br>
$\text{Leaky ReLU}(x)=0{,}01x$ si $x\lt0$, $x$ si $x\ge0$`)}
<h4>Le tableau de recommandation (slide 19)</h4>
${dl.table(['Fonction', 'Avantages', 'Inconvénients'], [
  ['Sigmoïde', 'Bonne pour une probabilité (entre 0 et 1)', 'Vanishing gradient, <b>non centrée en zéro</b>'],
  ['Tanh', '<b>Centrée en zéro</b>, meilleure que la sigmoïde', 'Vanishing gradient'],
  ['ReLU', 'Rapide, évite <b>en partie</b> le vanishing gradient', 'Neurones morts (pour $x\\lt0$)'],
  ['Leaky ReLU', 'Corrige le problème des neurones morts', 'Paramètre $\\alpha$ à régler'],
  ['Softmax', 'Convertit en probabilités (utile pour la classification)', 'Sensible aux valeurs extrêmes'],
])}
${dl.ex(R`<p>En $x=0$ : sigmoïde $=0{,}5$, tanh $=0$, ReLU $=0$. En $x=-5$ : sigmoïde $\approx0{,}007$, tanh $\approx-1$, ReLU $=0$, Leaky ReLU $=-0{,}05$. Les deux premières <b>saturent</b> aux extrémités (pente quasi nulle) : c’est l’origine du vanishing gradient.</p>`)}
${dl.plus(R`<p>Dérivées : $\sigma'(x)=\sigma(x)(1-\sigma(x))$, maximum $0{,}25$ en 0 ; $\tanh'(x)=1-\tanh^2(x)$, maximum $1$ en 0 ; ReLU : dérivée 1 pour $x\gt0$, 0 pour $x\lt0$. Leaky ReLU avec $\alpha$ appris s’appelle Parametric ReLU (PReLU, slide 18).</p>`)}
${dl.traps([R`Sigmoïde « centrée en zéro » : non, ses sorties sont toujours positives (moyenne autour de 0,5). C’est tanh qui est centrée.`, R`ReLU « supprime » le vanishing gradient : le tableau dit <b>en partie</b>.`, R`L’inconvénient de la softmax n’est pas le vanishing gradient mais la <b>sensibilité aux valeurs extrêmes</b> (l’exponentielle écrase tout derrière le plus grand score).`, R`Leaky ReLU : la pente négative du cours est $0{,}01$ ; l’inconvénient listé est le paramètre $\alpha$ à régler.`])}
${dl.recap([R`Sigmoïde $]0;1[$ non centrée ; tanh $]-1;1[$ centrée ; les deux saturent.`, R`ReLU rapide mais neurones morts ; Leaky ReLU les corrige.`, R`Softmax en sortie de classification, sensible aux extrêmes.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-softmax', title: 'La softmax', slides: '12, 29-33',
        summary: R`La softmax transforme les scores de la dernière couche en probabilités qui somment à 1 : $e^{x_i}$ divisé par la somme des $e^{x_j}$ ; le but est une probabilité proche de 1 pour la bonne classe et proche de 0 pour les autres.`,
        fiche: R`
${dl.why(R`<p>La dernière couche d’un classifieur sort des scores quelconques (négatifs, supérieurs à 1). Pour les comparer à une étiquette encodée en one-hot et calculer une erreur, il faut des <b>probabilités</b> : positives et de somme 1.</p>`)}
${dl.def(R`$$\text{softmax}(x_i)=\frac{e^{x_i}}{\sum_{j=1}^{K}e^{x_j}}$$ $K$ = nombre de classes. Sur la slide 29 elle est écrite $\text{softmax}(L_n)=\dfrac{e^{L_n}}{\lVert e^{L}\rVert}$ : la « norme » au dénominateur est la somme des exponentielles.`)}
${dl.ex(R`<p>Slide 12 : scores $(1{,}3;\ 5{,}1;\ 2{,}2;\ 0{,}7;\ 1{,}1)$ → probabilités $(0{,}02;\ 0{,}90;\ 0{,}05;\ 0{,}01;\ 0{,}02)$. La classe 2 l’emporte nettement : l’exponentielle amplifie les écarts.</p>`)}
${dl.slide(R`<p>Sur la slide 12, la troisième case affiche <b>5,2</b>. Avec 5,2, la troisième classe dépasserait la deuxième (0,51 contre 0,46). Les probabilités affichées correspondent à <b>2,2</b> (vérifié par le calcul) : c’est une coquille.</p>`)}
<h4>Le modèle simple sur MNIST (slides 29-33)</h4>
<p>Chaque image $28\times28$ est aplatie en <b>784 pixels</b>. Chaque neurone de sortie (un par chiffre, 0 à 9) fait la <b>somme pondérée de tous les pixels plus un biais</b>, puis la softmax donne les probabilités. Pour un lot de 100 images :</p>
${dl.def(R`$$Y=\text{softmax}(X\cdot W+b)$$ $Y$ : prédictions $[100,10]$ · $X$ : images $[100,784]$ · $W$ : poids $[784,10]$ · $b$ : biais $[10]$`)}
${dl.traps([R`Diviser les scores par leur somme (sans exponentielle) : ce n’est pas la softmax, et ça ne marche pas avec des scores négatifs.`, R`Les dimensions : $W$ est $[784,10]$ (pas $[10,784]$) puisqu’on calcule $X\cdot W$ avec $X$ en $[100,784]$.`, R`Le biais est un vecteur de 10 valeurs, partagé par les 100 images (ajouté à chaque ligne).`, R`La softmax suppose <b>une seule</b> classe vraie par entrée (classes mutuellement exclusives).`])}
${dl.recap([R`Probabilités positives, somme 1, l’exponentielle amplifie les écarts.`, R`MNIST : $Y[100,10]=\text{softmax}(X[100,784]\cdot W[784,10]+b[10])$.`, R`But : proche de 1 pour la bonne classe, proche de 0 pour les autres.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-pbactiv', title: 'Vanishing, exploding gradient et neurones morts', slides: '18',
        summary: 'Trois problèmes liés aux activations : gradients trop petits (apprentissage lent, solution ReLU), gradients trop grands (apprentissage instable, solution régularisation et batch normalization), neurones qui ne sortent que des zéros avec ReLU (solution Leaky ReLU ou Parametric ReLU).',
        fiche: R`
${dl.why(R`<p>Ces trois pannes expliquent la plupart des choix d’architecture du cours : passer de la sigmoïde à ReLU (amélioration n° 2 sur MNIST), ajouter de la batch normalization, inventer le LSTM (chapitre 2).</p>`)}
${dl.table(['Problème', 'Symptôme', 'Solution du cours'], [
  ['<b>Vanishing gradient</b>', 'Gradients trop petits voire nuls ; apprentissage très lent voire non évolutif', 'ReLU, Leaky ReLU, etc.'],
  ['<b>Exploding gradient</b>', 'Gradients trop grands → apprentissage instable', 'Régularisations, batch normalization, etc.'],
  ['<b>Neurones morts</b>', 'Avec ReLU, certaines unités ne produisent que des zéros', 'Leaky ReLU, Parametric ReLU'],
])}
${dl.ex(R`<p>Un neurone ReLU dont la pré-activation est négative pour toutes les entrées sort toujours 0, et sa dérivée vaut 0 : aucun gradient ne passe, ses poids ne bougent plus jamais. Il est « mort ». Avec Leaky ReLU, la pente $0{,}01$ laisse passer un petit gradient : il peut revivre.</p>`)}
${dl.traps([R`Ne pas inverser les solutions : vanishing → ReLU ; exploding → régularisation et batch normalization ; neurones morts → Leaky/Parametric ReLU.`, R`Les neurones morts sont un problème <b>de ReLU</b>, pas de la sigmoïde.`, R`Vanishing ne veut pas dire « le modèle diverge » : il apprend trop lentement. C’est l’exploding qui rend l’entraînement instable.`])}
${dl.recap([R`Vanishing : trop petit, lent → ReLU.`, R`Exploding : trop grand, instable → régularisation, BN.`, R`Mort : ReLU bloqué à 0 → Leaky ReLU, PReLU.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-mlp', title: 'Le MLP et son calcul pas à pas', slides: '13-17, 26-27',
        summary: 'Un MLP enchaîne une couche d’entrée, une ou plusieurs couches cachées et une couche de sortie ; chaque couche est un ensemble de perceptrons, et le calcul se fait en produits matriciels suivis de l’activation.',
        fiche: R`
${dl.why(R`<p>Le perceptron seul ne sépare que des données linéairement séparables. En empilant des couches (Rumelhart, Hinton et Williams, 1986, rétropropagation), on obtient un approximateur de fonctions bien plus riche. Le prof aime faire refaire le calcul de la slide 17.</p>`)}
${dl.def(R`<b>MLP</b> : couche d’entrée + <b>1 ou plusieurs</b> couches cachées + couche de sortie. <b>1 couche = plusieurs perceptrons.</b> Deep learning ⇒ beaucoup de couches cachées. Poids $W^h$ (entrée → cachée) et $W^o$ (cachée → sortie).`)}
<h4>L’application médicale (slides 13-16)</h4>
<p>Entrées : $X_1$ = nombre de globules rouges, $X_2$ = nombre de globules blancs. Sortie : $Y$ = état du patient. Modèle $Y'=f(X)$. Données d’entraînement : $(1;0)\to0{,}8$, $(0{,}2;0{,}8)\to0{,}1$, $(0{,}9;0{,}1)\to1$, …, $(0{,}8;0{,}2)\to0{,}9$. Activation de la couche cachée : la sigmoïde.</p>
${dl.ex(R`<p>Entrée $(x,y)=(1,0)$, 3 neurones cachés, $W^h=\begin{pmatrix}0&0{,}5&1{,}0\\0{,}1&0{,}2&0{,}3\end{pmatrix}$, $W^o=(0;\ 0{,}2;\ 0{,}8)$.</p>
<ol><li>$(1\ \ 0)\cdot W^h=(0;\ 0{,}5;\ 1{,}0)$ (seule la première ligne compte car $y=0$).</li>
<li>$\sigma$ : $(0{,}5;\ 0{,}62245933;\ 0{,}73105858)$ (car $\sigma(0)=0{,}5$).</li>
<li>$(0{,}5;\ 0{,}622;\ 0{,}731)\cdot(0;\ 0{,}2;\ 0{,}8)^T=0{,}70933873$.</li>
<li>Sortie <b>linéaire</b> : $\hat z=0{,}70933873$. On la compare ensuite à la vraie valeur $z$.</li></ol>`, 'Le calcul de la slide 17')}
<h4>Une image en entrée (slide 27)</h4>
<p>Un MLP ne prend qu’un vecteur : l’image est <b>aplatie</b> (flatten), ligne après ligne. Une image $4\times4$ donne 16 entrées $x_1\dots x_{16}$ ; MNIST $28\times28$ donne 784 entrées. Conséquence vue plus loin : on perd l’information 2D (voisinage des pixels).</p>
${dl.traps([R`Dans l’exemple, la couche de sortie est <b>linéaire</b> (identité), pas sigmoïde : $\hat z=0{,}709$.`, R`$\sigma(0)=0{,}5$ et non 0 : la première composante cachée vaut 0,5 même si sa pré-activation est nulle.`, R`L’aplatissement range les pixels <b>ligne par ligne</b> (Row 1, Row 2…), il ne mélange pas les pixels.`, R`« Une couche cachée minimum » : un MLP en a au moins une ; sans couche cachée, c’est un perceptron (ou une régression softmax).`])}
${dl.recap([R`Entrée → cachées (1 ou +) → sortie ; produit matriciel puis activation à chaque couche.`, R`Slide 17 : $(0;0{,}5;1)\to(0{,}5;0{,}622;0{,}731)\to0{,}709$.`, R`L’image est aplatie : 784 entrées pour MNIST.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-boucle', title: 'Comment un réseau apprend : la boucle', slides: '20, 35',
        summary: 'Initialiser les poids et biais au hasard, faire la propagation avant, calculer l’erreur, rétropropager pour mettre à jour les poids par descente de gradient, et recommencer mini-batch après mini-batch.',
        fiche: R`
${dl.why(R`<p>Toutes les techniques du chapitre (taux d’apprentissage, dropout, batch normalization, régularisation) s’insèrent quelque part dans cette boucle. Il faut savoir dire à quelle étape.</p>`)}
<h4>Les cinq étapes (slide 20)</h4>
${dl.def(R`<b>a. Initialization</b> : poids $W$ et biais $b$ initialisés avec des valeurs <b>aléatoires</b>.<br>
<b>b. Forward pass</b> : prédictions du réseau proposé.<br>
<b>c. Error calculation</b> : comparer valeurs prédites et valeurs réelles.<br>
<b>d. Backpropagation</b> : mettre à jour les poids par <b>descente de gradient</b>.<br>
<b>e. Iterate</b> : répéter jusqu’à obtenir un modèle efficace.`)}
<p>Le schéma « Adjust parameters » : exemples étiquetés $X_j$ → paramètres $W_j$, $b_j$ → $\Sigma$ → $y$ estimé → calcul de l’erreur avec $y$ attendu → ajustement des paramètres.</p>
<h4>Le processus d’entraînement (slide 35)</h4>
<p>Le jeu d’entraînement $d_1\dots d_8$ est découpé en <b>mini-batchs</b>. Pour chaque mini-batch : <b>1) propagation avant</b>, <b>2) perte</b>, <b>3) rétropropagation</b>, puis <b>4) mini-batch suivant</b>.</p>
${dl.ex(R`<p>Pourquoi initialiser au hasard et pas à zéro ? Si tous les poids d’une couche sont égaux, tous ses neurones calculent la même chose et reçoivent le même gradient : ils restent identiques pour toujours. L’aléatoire brise cette symétrie.</p>`, 'La question piège de l’initialisation')}
${dl.traps([R`L’ordre : forward → erreur → backpropagation (jamais la rétropropagation avant le calcul de l’erreur).`, R`La rétropropagation calcule les gradients ; c’est la descente de gradient qui <b>modifie</b> les poids (le cours les regroupe à l’étape d).`, R`Initialisation <b>aléatoire</b>, pas nulle.`])}
${dl.recap([R`Init aléatoire → forward → erreur → backprop + gradient → itérer.`, R`Un mini-batch à la fois : avant, perte, arrière, suivant.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-loss', title: 'Encodage one-hot, perte et accuracy', slides: '34',
        summary: 'L’étiquette est encodée en one-hot (un 1 à la place de la classe, des 0 ailleurs) ; on la compare aux probabilités de la softmax avec une fonction de perte (MSE, L2) et on mesure l’accuracy (proportion d’argmax justes).',
        fiche: R`
${dl.why(R`<p>Pour calculer une erreur, la vérité et la prédiction doivent avoir la même forme. La softmax sort 10 probabilités : l’étiquette « 9 » doit donc devenir un vecteur de 10 cases.</p>`)}
${dl.ex(R`<p>Image d’un <b>9</b>. Prédiction $Y'$ : $0{,}02;\ 0{,}01;\ 0{,}03;\ 0{,}01;\ 0{,}04;\ 0{,}01;\ 0{,}01;\ 0{,}03;\ 0{,}02;\ 0{,}80$. Étiquette one-hot $Y$ : $0;0;0;0;0;0;0;0;0;1$ (le 1 en dixième position, celle du chiffre 9). L’erreur se calcule case par case ; ici le maximum est bien en position 9 : prédiction « Ok » pour l’accuracy.</p>`, 'Le 9 de la slide 34')}
${dl.def(R`<b>Loss</b> (deux formules de la slide) :<br>$MSE=\dfrac1n\sum_{i=1}^n(y_i-\hat y_i)^2$ $\qquad L_2=\sqrt{\sum_{i=1}^n(y_i-\hat y_i)^2}$<br><br>
<b>Accuracy</b> : $\dfrac1N\sum_{i=1}^N\mathbb 1\big(\arg\max_j\hat y_{ij}=y_i\big)$ : la proportion d’exemples dont la classe la plus probable est la bonne.`)}
${dl.plus(R`<p>Les courbes MNIST des slides 48-50 s’appellent « cross entropy loss » : $-\sum_k y_k\log\hat y_k$, soit avec le one-hot $-\log\hat y_{\text{vraie classe}}$. Ici : $-\ln 0{,}80\approx0{,}22$.</p>`)}
${dl.traps([R`La loss mesure <b>à quel point</b> on se trompe (continue, dérivable) ; l’accuracy compte seulement si l’argmax est juste (discontinue) : on optimise la loss, on rapporte l’accuracy.`, R`MSE divise par $n$ ; la $L_2$ de la slide n’a pas de $1/n$ mais une racine.`, R`One-hot du chiffre 9 : 10 cases, le 1 en <b>dernière</b> position (les classes vont de 0 à 9).`])}
${dl.recap([R`One-hot : un 1 à la classe vraie, 0 ailleurs.`, R`Loss (MSE, L2, entropie croisée) pour apprendre ; accuracy (argmax) pour rapporter.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-gd', title: 'La descente de gradient', slides: '36-39',
        summary: R`On minimise la perte moyenne en déplaçant les poids dans le sens opposé au gradient : $w_{t+1}=w_t-alpha\,\partial L/\partial w_t$, où $alpha$ est le taux d’apprentissage ; on répète jusqu’au minimum.`,
        fiche: R`
${dl.why(R`<p>La perte dépend de millions de poids : impossible de chercher le minimum à la main. Le gradient indique la direction de plus forte montée ; aller dans le sens opposé fait descendre la perte, pas à pas.</p>`)}
${dl.def(R`Problème d’optimisation (slide 38) : $$\min_{w\in\mathcal W} f(w)=\frac1n\sum_{i=1}^n\ell\big(h(x_i,w),y_i\big)$$ $n$ = nombre de données, $x_i$ = données d’entraînement, $y_i$ = labels réels. Mise à jour : $$w_{t+1}=w_t-\alpha\frac{\partial L}{\partial w_t}$$`)}
<p>Slide 36 : « pour déterminer le point suivant, l’algorithme ajoute une fraction de la magnitude du gradient au point de départ » (en pratique, il <b>retranche</b> $\alpha$ fois le gradient), et répète jusqu’au minimum. Slide 39 (perte en fonction du poids) : départ à $w=0$ avec une perte d’environ 7,5, minimum vers $w\approx2$.</p>
${dl.ex(R`<p>Slide 37 : on minimise $f(x,y)=3x^2+xy+5y^2$. Dérivées : $\partial_x f=6x+y$, $\partial_y f=10y+x$. Départ $x=10$, $y=-13$ ($f=1015$), pas d’apprentissage <code>lr = 0.1</code>, 20 époques.</p>
<p>Époque 1 : $G_x=6\cdot10-13=47$, $G_y=10\cdot(-13)+10=-120$ ; $x=10-4{,}7=5{,}3$, $y=-13+12=-1$ ; $f\approx83{,}97$. Époque 2 : $x=2{,}22$, $y=-0{,}53$, $f\approx15{,}01$. Après 20 époques : $x\approx0$, $y\approx0$, $f\approx0$ (le minimum).</p>`, 'Le code de la slide 37')}
${dl.plus(R`<p>Trop grand $\alpha$ : on saute par-dessus le minimum, la perte oscille ou diverge. Trop petit : convergence très lente. D’où l’amélioration n° 3 sur MNIST (réduire $\alpha$ progressivement).</p>`)}
${dl.traps([R`Le signe : $w-\alpha\nabla$, pas $w+\alpha\nabla$ (on descend).`, R`$\alpha$ s’appelle le taux (ou pas) d’apprentissage, <code>lr</code> dans le code ; ce n’est pas un paramètre appris.`, R`Dans le code de la slide 37, les deux gradients sont calculés <b>avant</b> de modifier $x$ et $y$.`])}
${dl.recap([R`$w_{t+1}=w_t-\alpha\,\partial L/\partial w_t$.`, R`Objectif : $\min_w\frac1n\sum\ell(h(x_i,w),y_i)$.`, R`Exemple : $(10,-13)$, lr 0,1 → $(5{,}3;-1)$ après une époque.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-variantes', title: 'Descente classique, stochastique et par mini-batch', slides: '40-43',
        summary: 'La descente classique calcule le gradient sur toutes les données (lourd en mémoire et en temps), la stochastique sur une seule donnée (légère mais bruitée), la mini-batch sur k données : N/k itérations font une époque.',
        fiche: R`
${dl.why(R`<p>Calculer le gradient sur 60 000 images pour faire un seul pas est trop coûteux. Les variantes échangent précision du gradient contre nombre de pas par époque.</p>`)}
<h4>Le cadre (slide 40, rappel)</h4>
<p>Données $(X_i,y_i)$, $i=1\dots N$, $X_i\in\mathbb R^l$, $y_i\in\mathbb R$. Objectif $F:\mathbb R^l\to\mathbb R$, $F(X_i)=y_i$. $F$ dépend de paramètres $a_1\dots a_N$. Erreur locale $E_i=(y_i-F(X_i))^2$, erreur totale $E=\sum E_i$, gradient classique $\text{grad}\,E=\sum\text{grad}\,E_i$.</p>
${dl.table(['Variante', 'Mise à jour', 'Caractéristiques'], [
  ['<b>Classique</b> (batch complet)', '$P_1=P_0-\\sigma\\,\\text{grad}\\,E(P_0)$', '$E$ dépend de <b>toutes</b> les données ; problèmes de mémoire et de temps de calcul ; 1 itération par époque'],
  ['<b>Stochastique</b> (SGD)', '$P_1=P_0-\\sigma\\,\\text{grad}\\,E_1(P_0)$, puis $E_2$…', 'Erreur <b>locale</b> ; moins intensive et progressive ; trajectoire en zigzag ; $N$ itérations par époque'],
  ['<b>Mini-batch</b>', '$P_1=P_0-\\sigma\\,\\text{grad}(E_1+\\dots+E_k)(P_0)$', 'Solution intermédiaire ; <b>$N/k$ itérations = 1 époque</b>'],
])}
<p>Dans ces slides, le pas d’apprentissage est noté $\sigma$ (et non $\alpha$). Le dessin : la flèche rouge droite (classique) va de $P_k$ à $P_{k+1}$ ; la ligne verte en zigzag est la stochastique ; l’orange (mini-batch) est entre les deux.</p>
${dl.ex(R`<p>$N=60\,000$, $k=100$ : 600 itérations par époque en mini-batch, 1 en classique, 60 000 en SGD. Après 10 époques : 6 000 mises à jour.</p>`)}
${dl.traps([R`Une <b>époque</b> = toutes les données vues une fois ; une <b>itération</b> = une mise à jour. Ne pas confondre.`, R`« Batch gradient descent » sur la slide 42 désigne la version par <b>paquets de $k$</b> (mini-batch), alors que « batch » ailleurs désigne parfois tout le jeu.`, R`La SGD n’est pas plus précise : elle est moins coûteuse par pas, mais bruitée.`])}
${dl.recap([R`Classique : tout le jeu, 1 pas/époque, lourd.`, R`SGD : 1 donnée, $N$ pas/époque, bruité.`, R`Mini-batch : $k$ données, $N/k$ pas/époque, compromis.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-mnist', title: 'MNIST, amélioration par amélioration', slides: '28, 44-55',
        summary: 'Sur MNIST : 1 couche (92 %), 5 couches sigmoïdes (96 %, démarrage lent), ReLU (98 %, courbe bruitée), réduction progressive du taux d’apprentissage (0,003 à 0,0001), sur-apprentissage, dropout (98,2 %), puis la limite du MLP : la perte de l’information 2D, que le CNN résout (99 %).',
        fiche: R`
${dl.why(R`<p>C’est le fil rouge du chapitre : chaque amélioration répond à un symptôme lu sur les courbes. Le prof teste les chiffres et surtout le <b>pourquoi</b> de chaque étape.</p>`)}
<p>MNIST : <b>Mixed National Institute of Standards and Technology</b>, chiffres manuscrits en $28\times28$, 10 classes.</p>
${dl.table(['Étape', 'Architecture', 'Résultat', 'Ce qu’on observe'], [
  ['MLP1', '1 couche Linear 784 → 10, softmax ; <b>7 850</b> paramètres', '<b>92 %</b> (test acc 0,9115, test loss 0,3158)', 'Peut-on faire mieux ?'],
  ['Amélioration 1 : MLP2', '« 4 layers » cachées 200, 100, 60, 30 + sortie 10, <b>sigmoïde</b>, softmax ; <b>185 300</b> paramètres', '<b>96 %</b>', 'Meilleur score mais <b>démarrage d’entraînement plus lent</b>'],
  ['Amélioration 2 : MLP3', 'Même architecture, <b>ReLU</b> à la place de la sigmoïde', '<b>98 %</b>', 'Entraînement et convergence plus rapides ; mais courbe d’accuracy <b>bruitée</b>'],
  ['Amélioration 3', '<b>Rate decay</b> : taux d’apprentissage réduit de <b>0,003 à 0,0001</b>', 'Courbes lissées', 'Mais test loss qui stagne alors que la training loss baisse : <b>overfitting</b>'],
  ['Amélioration 4', '5 couches + ReLU + rate decay + <b>dropout (75 %)</b>', '<b>98,2 %</b>', 'Train et val loss restent proches'],
  ['CNN', 'Convolutions + pooling + dense', '<b>99 %</b>', 'Garde l’information 2D'],
])}
<h4>Les paramètres de MLP2 (et MLP3)</h4>
<p>$784\cdot200+200=157\,000$ ; $200\cdot100+100=20\,100$ ; $100\cdot60+60=6\,060$ ; $60\cdot30+30=1\,830$ ; $30\cdot10+10=310$. Total : <b>185 300</b>. MLP1 : $784\cdot10+10=7\,850$.</p>
${dl.ex(R`<p><b>Pourquoi MLP2 démarre lentement ?</b> La sigmoïde sature et sa dérivée ne dépasse pas 0,25 : le gradient rétropropagé à travers 5 couches est multiplié par de petits facteurs (vanishing gradient), les premières couches apprennent à peine au début.</p>
<p><b>Pourquoi la courbe à 98 % est bruitée ?</b> Le taux d’apprentissage est trop grand près du minimum : les poids « sautent » autour. Le réduire progressivement stabilise.</p>
<p><b>Pourquoi le MLP plafonne ?</b> L’image est aplatie en un vecteur $[784]$ → $[10]$ : <b>perte de l’information 2D</b> (le voisinage des pixels). D’où les CNN.</p>`, 'Les trois « pourquoi » du prof')}
${dl.slide(R`<p>« Dropout (75 %) » : dans la source dont s’inspirent ces slides (Görner, TensorFlow without a PhD), 0,75 est la probabilité de <b>garder</b> un neurone (pkeep), donc 25 % éteints. Si on te demande le chiffre, réponds <b>75 %</b> comme sur la slide ; si on te demande ce que fait le dropout, c’est désactiver aléatoirement une fraction des neurones.</p>`)}
${dl.traps([R`96 % vient avec la <b>sigmoïde</b> (démarrage lent), 98 % avec <b>ReLU</b> : ne pas inverser.`, R`Le rate decay ne remonte pas le score : il <b>lisse</b> la courbe bruitée. C’est le dropout qui mène à 98,2 %.`, R`Overfitting se lit sur la <b>loss</b> de test qui cesse de baisser (ou remonte) pendant que celle d’entraînement continue de baisser.`, R`Le nombre de couches : MLP2 est annoncé « 4 layers » (couches cachées) mais compte 5 couches Linear ; l’amélioration 4 parle de « 05 couches ».`])}
${dl.recap([R`92 % → 96 % (sigmoïde, lent) → 98 % (ReLU, bruité) → rate decay 0,003→0,0001 → overfitting → dropout 98,2 % → CNN 99 %.`, R`7 850 et 185 300 paramètres.`, R`Limite du MLP : perte de l’information 2D.`])}`,
      },
    ],

    cards: [
      ...dl.cards('c1-intro', [
        ['def', 'Donne la frise des architectures du cours, dans l’ordre.', 'Perceptron, MLP, CNN, RNN, GAN, Transformers, LLM, VLM.'],
        ['why', 'Pourquoi parle-t-on de forward et de backward ?', 'Forward : on calcule la prédiction de l’entrée vers la sortie. Backward : on rétropropage l’erreur pour corriger les poids. L’entraînement alterne les deux.'],
        ['trap', 'Qu’est-ce qui distingue un réseau profond d’un réseau non profond ?', 'Le <b>nombre de couches cachées</b> (une seule contre plusieurs), pas le nombre de neurones par couche.'],
        ['num', 'Exemple feu / forêt / fumée : que répond le modèle avant et après entraînement ?', 'Avant : 30 % / 30 % / 40 % pour une image de fumée (erreur). Après : 100 % / 0 % / 0 % pour une image de feu.'],
      ]),
      ...dl.cards('c1-perceptron', [
        ['def', 'Quelles sont les deux étapes du perceptron ?', 'Pré-activation $z=w_1x_1+w_2x_2+b$ (somme pondérée), puis activation $\\hat y=f(z)$.'],
        ['why', 'Pourquoi remplacer l’échelon du perceptron historique par une fonction dérivable ?', 'L’échelon a une dérivée nulle presque partout : aucun gradient ne passe, on ne peut pas entraîner par descente de gradient.'],
        ['trap', 'À quoi sert le biais $b$ ?', 'Il décale le seuil d’activation ; sans lui, la frontière de décision passe forcément par l’origine.'],
        ['decide', '$x=(1,2)$, $w=(0{,}5;-1)$, $b=1$, ReLU : sortie ?', '$z=-0{,}5$, donc ReLU donne 0.'],
      ]),
      ...dl.cards('c1-activ', [
        ['def', 'Formules de la sigmoïde, de tanh, de ReLU et de Leaky ReLU (cours).', '$\\frac{1}{1+e^{-x}}$ ; $\\frac{2}{1+e^{-2x}}-1=\\frac{e^x-e^{-x}}{e^x+e^{-x}}$ ; $\\max(0,x)$ ; $0{,}01x$ si $x\\lt0$, $x$ sinon.'],
        ['why', 'Pourquoi faut-il une activation non linéaire ?', 'Une composition de couches linéaires reste linéaire : sans non-linéarité, empiler des couches ne sert à rien.'],
        ['trap', 'Laquelle est centrée en zéro : sigmoïde ou tanh ?', 'Tanh (sorties entre −1 et 1). La sigmoïde (0 à 1) est « non centrée en zéro », c’est un de ses inconvénients.'],
        ['decide', 'Inconvénients listés au tableau : ReLU, Leaky ReLU, softmax ?', 'ReLU : neurones morts (x < 0). Leaky ReLU : paramètre $\\alpha$ à régler. Softmax : sensible aux valeurs extrêmes.'],
        ['num', 'Maximum de la dérivée de la sigmoïde et de tanh ?', '$0{,}25$ pour la sigmoïde, $1$ pour tanh, tous deux en $x=0$.'],
      ]),
      ...dl.cards('c1-softmax', [
        ['def', 'Formule de la softmax.', '$\\frac{e^{x_i}}{\\sum_{j=1}^K e^{x_j}}$ : probabilités positives de somme 1.'],
        ['why', 'Pourquoi une softmax en sortie d’un classifieur ?', 'Pour transformer des scores quelconques en probabilités comparables à une étiquette one-hot (proche de 1 pour la bonne classe, de 0 pour les autres).'],
        ['num', 'Dimensions de $Y=\\text{softmax}(X\\cdot W+b)$ pour 100 images MNIST ?', '$Y[100,10]$, $X[100,784]$, $W[784,10]$, $b[10]$.'],
        ['trap', 'Slide 12 : scores (1,3 ; 5,1 ; 5,2 ; 0,7 ; 1,1) donnent (0,02 ; 0,90 ; 0,05 ; 0,01 ; 0,02). Où est le problème ?', 'Coquille : avec 5,2 la troisième classe gagnerait (0,51). Les probabilités correspondent à 2,2.'],
      ]),
      ...dl.cards('c1-pbactiv', [
        ['def', 'Les trois problèmes d’activation de la slide 18 et leurs solutions.', 'Vanishing → ReLU, Leaky ReLU. Exploding → régularisations, batch normalization. Neurones morts → Leaky ReLU, Parametric ReLU.'],
        ['why', 'Pourquoi un neurone ReLU peut-il « mourir » ?', 'Si sa pré-activation est négative pour toutes les entrées, il sort 0 et sa dérivée est 0 : plus aucun gradient, ses poids ne bougent plus.'],
        ['trap', 'Exploding gradient : quel symptôme ?', 'Gradients trop grands → apprentissage <b>instable</b> (le vanishing, lui, rend l’apprentissage lent).'],
        ['decide', 'Ton réseau ReLU a beaucoup d’unités qui sortent toujours 0. Que changer ?', 'Passer à Leaky ReLU ou Parametric ReLU.'],
      ]),
      ...dl.cards('c1-mlp', [
        ['def', 'Composition d’un MLP selon le cours.', 'Couche d’entrée + 1 ou plusieurs couches cachées + couche de sortie ; 1 couche = plusieurs perceptrons.'],
        ['num', 'Slide 17 : sorties cachées et sortie finale pour l’entrée (1, 0) ?', 'Pré-activations (0 ; 0,5 ; 1) → sigmoïde (0,5 ; 0,622 ; 0,731) → sortie linéaire 0,709.'],
        ['why', 'Pourquoi le MLP doit-il aplatir une image ?', 'Il n’accepte qu’un vecteur : l’image est mise ligne après ligne (784 entrées pour 28×28). Effet secondaire : on perd l’information 2D.'],
        ['trap', 'Dans l’exemple de la slide 17, quelle activation pour la sortie ?', 'Linéaire (identité) : la sortie vaut le produit scalaire, 0,709.'],
        ['def', 'Qui a popularisé la rétropropagation pour les MLP, et quand ?', 'Rumelhart, Hinton et Williams, 1986 (Nature).'],
      ]),
      ...dl.cards('c1-boucle', [
        ['def', 'Les 5 étapes de « Comment ça marche ? ».', 'a. Initialisation aléatoire de W et b ; b. Forward pass ; c. Calcul de l’erreur ; d. Backpropagation (mise à jour par descente de gradient) ; e. Itérer.'],
        ['why', 'Pourquoi initialiser les poids au hasard plutôt qu’à zéro ?', 'Des poids égaux donnent des neurones identiques qui reçoivent le même gradient : ils restent identiques. Le hasard brise la symétrie.'],
        ['decide', 'Ordre des étapes pour un mini-batch (slide 35) ?', '1) propagation avant, 2) perte, 3) rétropropagation, 4) mini-batch suivant.'],
        ['trap', 'La rétropropagation modifie-t-elle les poids ?', 'Elle calcule les gradients ; la descente de gradient les applique. Le cours regroupe les deux à l’étape d.'],
      ]),
      ...dl.cards('c1-loss', [
        ['def', 'Encode le chiffre 9 en one-hot (10 classes).', '(0, 0, 0, 0, 0, 0, 0, 0, 0, 1) : le 1 en dernière position.'],
        ['def', 'MSE et « L2 » de la slide 34.', '$MSE=\\frac1n\\sum(y_i-\\hat y_i)^2$ ; $L_2=\\sqrt{\\sum(y_i-\\hat y_i)^2}$.'],
        ['why', 'Pourquoi optimiser la loss et pas directement l’accuracy ?', 'L’accuracy (argmax juste ou non) est discontinue, sans gradient utile ; la loss est continue et dérivable.'],
        ['trap', 'Formule de l’accuracy de la slide 34 ?', '$\\frac1N\\sum_i\\mathbb 1(\\arg\\max_j\\hat y_{ij}=y_i)$ : proportion d’argmax justes.'],
      ]),
      ...dl.cards('c1-gd', [
        ['def', 'Règle de mise à jour de la descente de gradient.', '$w_{t+1}=w_t-\\alpha\\,\\frac{\\partial L}{\\partial w_t}$, $\\alpha$ = taux d’apprentissage.'],
        ['why', 'Pourquoi aller dans le sens opposé au gradient ?', 'Le gradient pointe vers la plus forte montée de la perte ; son opposé la fait descendre.'],
        ['num', 'Slide 37 : $f=3x^2+xy+5y^2$, départ (10 ; −13), lr 0,1. Après une époque ?', '$G_x=47$, $G_y=-120$ → $x=5{,}3$, $y=-1$, $f\\approx83{,}97$ (au départ $f=1015$).'],
        ['trap', 'Que se passe-t-il si $\\alpha$ est trop grand ? trop petit ?', 'Trop grand : on saute le minimum, oscillations ou divergence. Trop petit : convergence très lente.'],
      ]),
      ...dl.cards('c1-variantes', [
        ['def', 'Combien d’itérations font une époque en mini-batch ?', '$N/k$ ($N$ données, mini-batchs de $k$).'],
        ['why', 'Inconvénients de la descente de gradient classique ?', 'L’erreur dépend de toutes les données : problèmes de mémoire et de temps de calcul.'],
        ['decide', 'SGD : quels avantages selon la slide 41 ?', 'Erreur locale, moins intensive et progressive (mais trajectoire en zigzag).'],
        ['trap', 'Différence entre époque et itération ?', 'Époque : toutes les données vues une fois. Itération : une mise à jour des poids.'],
      ]),
      ...dl.cards('c1-mnist', [
        ['num', 'Les scores successifs sur MNIST.', 'MLP1 92 % ; MLP2 sigmoïde 96 % ; MLP3 ReLU 98 % ; + rate decay ; + dropout 98,2 % ; CNN 99 %.'],
        ['num', 'Paramètres de MLP1 et de MLP2.', 'MLP1 : 784×10+10 = 7 850. MLP2 : 157 000 + 20 100 + 6 060 + 1 830 + 310 = 185 300.'],
        ['why', 'Pourquoi MLP2 (sigmoïde) démarre-t-il lentement ?', 'Saturation de la sigmoïde (dérivée ≤ 0,25) : vanishing gradient à travers les couches.'],
        ['decide', 'La courbe d’accuracy est bruitée à 98 %. Que fait le cours ?', 'Réduction progressive du taux d’apprentissage, de 0,003 à 0,0001 (rate decay).'],
        ['why', 'Pourquoi un MLP ne peut-il pas dépasser ~98 % sur MNIST ?', 'L’image aplatie en [784] perd l’information 2D (voisinage des pixels) : il faut un CNN.'],
        ['trap', 'Quelle amélioration fait passer à 98,2 % ?', 'Le dropout (75 %), ajouté à 5 couches + ReLU + rate decay. Le rate decay seul lisse mais ne règle pas l’overfitting.'],
      ]),
    ],

    quiz: [
      ...dl.quiz('c1-intro', [
        [1, 'Selon la carte de la slide 5, où se situe le deep learning ?', ['C’est un sous-domaine du machine learning', 'C’est une branche de l’apprentissage par renforcement uniquement', 'C’est un domaine indépendant du machine learning', 'C’est un synonyme d’apprentissage non supervisé'], 'Le DL est la partie du ML qui utilise des réseaux profonds ; il sert en supervisé, non supervisé et renforcement (deep RL).', S(5)],
        [2, 'Dans la frise du cours, quelle architecture vient juste après les CNN ?', ['RNN', 'GAN', 'Transformers', 'MLP'], 'Perceptron → MLP → CNN → RNN → GAN → Transformers → LLM → VLM.', S(5)],
        [2, 'Dans la frise du cours, quelle architecture vient juste avant les LLM ?', ['Transformers', 'GAN', 'VLM', 'RNN'], 'Les LLM reposent sur les Transformers ; les VLM viennent après les LLM.', S(5)],
        [1, 'Qu’est-ce qui distingue le réseau « profond » du réseau « non profond » de la slide 6 ?', ['Le nombre de couches cachées', 'Le nombre de neurones d’entrée', 'Le nombre de neurones de sortie', 'Le type de fonction d’activation'], 'Mêmes couches d’entrée et de sortie ; le réseau profond a plusieurs couches cachées (une seule pour le non profond).', S(6)],
        [2, 'Dans l’exemple feu/forêt/fumée, que répond le modèle non entraîné pour l’image de fumée ?', ['30 % / 30 % / 40 %', '100 % / 0 % / 0 %', '33 % / 33 % / 33 %', '0 % / 0 % / 100 %'], 'Slide 7 : 30 %, 30 %, 40 % avec une croix rouge (erreur). Après entraînement (slide 8) : 100 %, 0 %, 0 % pour une image de feu.', S(7)],
        [1, 'Que fait la phase « backward » ?', ['Elle rétropropage l’erreur pour corriger les paramètres', 'Elle calcule la prédiction à partir de l’entrée', 'Elle charge les données suivantes', 'Elle normalise les entrées'], 'Forward = prédiction ; backward = correction des poids à partir de l’erreur.', S(7)],
        [2, 'Où le cours place-t-il les processus de décision markoviens (MDP) ?', ['Sous l’apprentissage par renforcement', 'Sous l’apprentissage supervisé', 'Sous le deep learning uniquement', 'Sous l’apprentissage non supervisé'], 'Slide 5 : Reinforcement Learning → Markov Decision Process et Deep Reinforcement Learning.', S(5)],
      ]),
      ...dl.quiz('c1-perceptron', [
        [1, 'Comment le cours appelle-t-il la somme $z=w_1x_1+w_2x_2+b$ ?', ['La pré-activation', 'L’activation', 'La fonction de perte', 'La rétropropagation'], 'Slide 10 : somme pondérée = pré-activation ; $f(z)$ = activation.', S(10)],
        [1, 'Quelle fonction d’activation est dessinée dans le perceptron de la slide 10 ?', ['Un échelon (marche)', 'Une sigmoïde', 'Une ReLU', 'Une softmax'], 'Le carré de la slide montre une marche : le perceptron historique sort 0 ou 1.', S(10)],
        [2, R`$x_1=2$, $x_2=-1$, $w_1=0{,}5$, $w_2=2$, $b=1$. Que vaut la pré-activation ?`, [R`$0$`, R`$1$`, R`$-1$`, R`$2$`], R`$z=0{,}5\cdot2+2\cdot(-1)+1=1-2+1=0$.`, S(10)],
        [2, 'Pourquoi le perceptron à échelon ne peut-il pas être entraîné par descente de gradient ?', ['La dérivée de l’échelon est nulle presque partout', 'Il n’a pas de biais', 'Il n’a qu’une seule entrée', 'Sa sortie n’est pas bornée'], 'Un gradient nul ne donne aucune direction de correction : d’où les activations dérivables.', S(10)],
        [2, 'Que se passe-t-il si on supprime le biais d’un perceptron ?', ['La frontière de décision passe obligatoirement par l’origine', 'Le perceptron devient non linéaire', 'La sortie devient une probabilité', 'Rien, le biais est purement décoratif'], 'Le biais décale le seuil ; sans lui, $w\\cdot x=0$ passe par l’origine.', S(10)],
        [3, R`Perceptron : $z=-0{,}5$, activation sigmoïde. Sortie ?`, [R`$\approx0{,}378$`, R`$0$`, R`$0{,}5$`, R`$\approx0{,}622$`], R`$\sigma(-0{,}5)=1/(1+e^{0{,}5})\approx0{,}378$. 0,622 est $\sigma(+0{,}5)$.`, S(11)],
      ]),
      ...dl.quiz('c1-activ', [
        [1, 'Quel est l’intervalle de sortie de la sigmoïde ?', [R`$]0;1[$`, R`$]-1;1[$`, R`$[0;+\infty[$`, R`$]-\infty;+\infty[$`], R`$\sigma(x)=1/(1+e^{-x})$ est strictement entre 0 et 1.`, S(11)],
        [1, 'Quelle fonction est centrée en zéro ?', ['tanh', 'Sigmoïde', 'ReLU', 'Softmax'], 'Tableau slide 19 : tanh « centrée en zéro, meilleure que sigmoïde ».', S(19)],
        [2, 'Selon le tableau de la slide 19, quels sont les inconvénients de la sigmoïde ?', ['Vanishing gradient et non centrée en zéro', 'Neurones morts', 'Paramètre α à régler', 'Sensible aux valeurs extrêmes'], 'Sigmoïde : vanishing gradient, non centrée en zéro. Neurones morts = ReLU ; α = Leaky ReLU ; extrêmes = softmax.', S(19)],
        [2, 'Selon la slide 19, quel est l’inconvénient de la Leaky ReLU ?', ['Le paramètre α à régler', 'Les neurones morts', 'Le vanishing gradient', 'La sensibilité aux valeurs extrêmes'], 'Elle corrige les neurones morts mais introduit la pente α à choisir.', S(19)],
        [2, 'Selon la slide 19, quel est l’inconvénient de la softmax ?', ['Sensible aux valeurs extrêmes', 'Vanishing gradient', 'Neurones morts', 'Non centrée en zéro'], 'L’exponentielle donne un poids écrasant au plus grand score.', S(19)],
        [2, 'Que dit le tableau de la slide 19 sur ReLU et le vanishing gradient ?', ['Elle l’évite en partie', 'Elle l’évite complètement', 'Elle l’aggrave', 'Elle n’a aucun lien avec lui'], '« Rapide, évite en partie le vanishing gradient » : pour x < 0 la dérivée est nulle.', S(19)],
        [2, 'Quelle pente la Leaky ReLU du cours applique-t-elle pour $x\\lt0$ ?', [R`$0{,}01$`, R`$0{,}1$`, R`$0$`, R`$1$`], R`Slide 11 : $f(x)=0{,}01x$ pour $x\lt0$.`, S(11)],
        [3, 'Laquelle de ces écritures est égale à $\\tanh(x)$ ?', [R`$\frac{2}{1+e^{-2x}}-1$`, R`$\frac{1}{1+e^{-x}}$`, R`$\frac{2}{1+e^{-x}}-1$`, R`$\frac{e^x+e^{-x}}{e^x-e^{-x}}$`], R`Slide 11 : $\tanh(x)=\frac{2}{1+e^{-2x}}-1$ ; slide 19 : $\frac{e^x-e^{-x}}{e^x+e^{-x}}$. Autrement dit $\tanh(x)=2\sigma(2x)-1$.`, S(11)],
        [3, 'Pourquoi une activation non linéaire est-elle indispensable dans un réseau profond ?', ['Sans elle, l’empilement de couches reste une fonction linéaire', 'Elle accélère le calcul matriciel', 'Elle réduit le nombre de paramètres', 'Elle remplace la fonction de perte'], 'Une composition de fonctions affines est affine : plusieurs couches linéaires équivalent à une seule.', S(11)],
        [3, 'Que valent tanh(0) et sigmoïde(0) ?', [R`$0$ et $0{,}5$`, R`$0{,}5$ et $0$`, R`$0$ et $0$`, R`$1$ et $0{,}5$`], 'tanh est centrée (tanh(0) = 0) ; la sigmoïde vaut 1/2 en 0.', S(11)],
        [3, 'Quelle est la dérivée maximale de tanh ?', [R`$1$`, R`$0{,}25$`, R`$0{,}5$`, R`$2$`], R`$\tanh'(x)=1-\tanh^2(x)$, maximum $1$ en 0 (contre $0{,}25$ pour la sigmoïde) : tanh transmet mieux le gradient, mais sature aussi.`, 'Ch. 2, slide 25'],
        [2, 'Quelle activation choisir pour sortir une probabilité unique (classe binaire) ?', ['La sigmoïde', 'ReLU', 'tanh', 'Leaky ReLU'], 'Tableau slide 19 : sigmoïde « bonne pour la probabilité (entre 0 et 1) ». Pour plusieurs classes exclusives : softmax.', S(19)],
      ]),
      ...dl.quiz('c1-softmax', [
        [1, 'Que fait la softmax ?', ['Elle traduit les scores de la dernière couche en probabilités', 'Elle met à zéro les valeurs négatives', 'Elle normalise les entrées du réseau', 'Elle calcule le gradient de la perte'], 'Slide 12 : « traduire les scores de la dernière couche en probabilités ».', S(12)],
        [2, 'Pour les scores de la slide 12, quelle probabilité reçoit la classe de score 5,1 ?', [R`$0{,}90$`, R`$0{,}05$`, R`$0{,}51$`, R`$0{,}46$`], 'Avec (1,3 ; 5,1 ; 2,2 ; 0,7 ; 1,1) : 0,02 ; 0,90 ; 0,05 ; 0,01 ; 0,02.', S(12)],
        [3, 'La slide 12 affiche un score de 5,2 dans la troisième case. Que faut-il en penser ?', ['C’est une coquille : les probabilités affichées correspondent à un score de 2,2', 'C’est correct : 5,2 donne bien 0,05', 'La softmax ignore la troisième case', 'Le 5,2 explique le 0,90 de la deuxième case'], 'Avec 5,2, la troisième classe obtiendrait 0,51 et la deuxième 0,46. Le calcul avec 2,2 redonne exactement 0,02/0,90/0,05/0,01/0,02.', S(12)],
        [2, 'Quelle est la somme des sorties d’une softmax ?', [R`$1$`, R`Le nombre de classes`, R`$0$`, R`Elle dépend des scores`], 'Probabilités : positives, de somme 1.', S(12)],
        [2, 'Dans $Y=\\text{softmax}(X\\cdot W+b)$ pour 100 images MNIST, quelle est la taille de $W$ ?', [R`$[784,10]$`, R`$[10,784]$`, R`$[100,784]$`, R`$[100,10]$`], 'Slide 33 : Y [100,10], X [100,784], W [784,10], b [10].', S(33)],
        [2, 'Dans le même modèle, quelle est la taille du biais $b$ ?', [R`$[10]$`, R`$[784]$`, R`$[100]$`, R`$[100,10]$`], 'Un biais par neurone de sortie (10 chiffres), ajouté à chaque ligne du lot.', S(33)],
        [2, 'Que fait chaque neurone de sortie du modèle simple MNIST (slide 29) ?', ['La somme pondérée de tous les pixels plus un biais, puis softmax', 'Le maximum des pixels', 'La moyenne de ses voisins', 'Une convolution 3×3'], 'Slide 29 : « weighted sum of all pixels + bias », puis softmax.', S(29)],
        [3, 'Si on ajoute la même constante à tous les scores, que deviennent les probabilités softmax ?', ['Elles ne changent pas', 'Elles augmentent toutes', 'Elles deviennent uniformes', 'Elles diminuent toutes'], R`$e^{x_i+c}/\sum e^{x_j+c}=e^{x_i}/\sum e^{x_j}$ : seule la différence entre scores compte.`, S(12)],
        [3, 'Quelle hypothèse la softmax fait-elle sur les étiquettes ?', ['Une seule classe vraie par entrée (classes exclusives)', 'Plusieurs classes peuvent être vraies en même temps', 'Les étiquettes sont continues', 'Les classes sont équilibrées'], 'Slide 12 : une probabilité proche de 1 pour la classe, proche de 0 pour les autres : les probabilités se partagent 1.', S(12)],
        [2, 'Comment la slide 29 écrit-elle la softmax ?', [R`$e^{L_n}/\lVert e^{L}\rVert$`, R`$L_n/\sum L$`, R`$\max(0,L_n)$`, R`$1/(1+e^{-L_n})$`], 'Le dénominateur (somme des exponentielles des sorties) est noté comme une norme.', S(29)],
      ]),
      ...dl.quiz('c1-pbactiv', [
        [1, 'Quel est le symptôme du vanishing gradient ?', ['Gradients trop petits voire nuls, apprentissage très lent', 'Gradients trop grands, apprentissage instable', 'Neurones qui ne produisent que des zéros', 'Surapprentissage rapide'], 'Slide 18 : gradients trop petits → apprentissage très lent voire non évolutif.', S(18)],
        [1, 'Quelle solution le cours propose-t-il contre le vanishing gradient ?', ['ReLU, Leaky ReLU', 'Batch normalization uniquement', 'Augmenter le taux d’apprentissage', 'Ajouter des sigmoïdes'], 'Slide 18 : « Solution : Relu, Leaky Relu, etc. ».', S(18)],
        [2, 'Quelle solution le cours propose-t-il contre l’exploding gradient ?', ['Régularisations, batch normalisation', 'ReLU', 'Leaky ReLU', 'Plus de couches'], 'Slide 18 : gradients trop grands → régularisations, batch-normalisation, etc.', S(18)],
        [2, 'Avec quelle activation apparaissent les neurones morts ?', ['ReLU', 'Sigmoïde', 'tanh', 'Softmax'], 'Slide 18 : « Avec Relu : certaines unités produisent que des zéros ».', S(18)],
        [2, 'Quelles solutions le cours donne-t-il aux neurones morts ?', ['Leaky ReLU, Parametric ReLU', 'Sigmoïde, tanh', 'Dropout, early stopping', 'Batch normalization, L2'], R`Slide 18 : la pente non nulle pour x < 0 (Leaky ReLU, ou pente apprise pour la Parametric ReLU) garde un gradient, le neurone peut se réactiver.`, S(18)],
        [3, 'Pourquoi un neurone ReLU mort ne revient-il jamais à la vie par descente de gradient ?', ['Sa dérivée est nulle partout où il est actif, donc ses poids ne reçoivent aucun gradient', 'Ses poids sont remis à zéro par le dropout', 'La softmax le supprime', 'Son biais devient infini'], 'Pré-activation toujours négative → sortie 0 et dérivée 0 → aucune mise à jour.', S(18)],
        [2, 'Quel problème rend l’apprentissage « instable » ?', ['L’exploding gradient', 'Le vanishing gradient', 'Les neurones morts', 'Le dropout'], 'Exploding : gradients trop grands → apprentissage instable.', S(18)],
      ]),
      ...dl.quiz('c1-mlp', [
        [1, 'Combien de couches cachées un MLP compte-t-il au minimum, selon le cours ?', ['Une', 'Zéro', 'Deux', 'Trois'], 'Slide 26 : couche d’entrée + 1 ou plusieurs couches cachées + couche de sortie.', S(26)],
        [2, 'Slide 17 : $(1\\ \\ 0)\\cdot W^h$ avec $W^h=\\begin{pmatrix}0&0{,}5&1\\\\0{,}1&0{,}2&0{,}3\\end{pmatrix}$ donne :', [R`$(0;\ 0{,}5;\ 1{,}0)$`, R`$(0{,}1;\ 0{,}2;\ 0{,}3)$`, R`$(0{,}1;\ 0{,}7;\ 1{,}3)$`, R`$(0;\ 0{,}1)$`], 'Avec y = 0, seule la ligne de x compte.', S(17)],
        [2, 'Slide 17 : que donne la sigmoïde appliquée à $(0;\\ 0{,}5;\\ 1)$ ?', [R`$(0{,}5;\ 0{,}622;\ 0{,}731)$`, R`$(0;\ 0{,}5;\ 1)$`, R`$(0;\ 0{,}622;\ 0{,}731)$`, R`$(0{,}5;\ 0{,}5;\ 0{,}5)$`], R`$\sigma(0)=0{,}5$, $\sigma(0{,}5)\approx0{,}622$, $\sigma(1)\approx0{,}731$.`, S(17)],
        [3, 'Slide 17 : quelle est la sortie finale $\\hat z$ ?', [R`$\approx0{,}709$`, R`$\approx0{,}670$`, R`$1{,}0$`, R`$\approx0{,}731$`], R`$0{,}5\cdot0+0{,}622\cdot0{,}2+0{,}731\cdot0{,}8=0{,}709$, puis activation linéaire (identité). 0,670 serait $\sigma(0{,}709)$.`, S(17)],
        [2, 'Dans l’application médicale du cours, que sont $X_1$ et $X_2$ ?', ['Le nombre de globules rouges et de globules blancs', 'L’âge et le poids du patient', 'La tension et la température', 'Deux pixels d’une radiographie'], 'Slides 13-16 : X1 = N° de globules rouges, X2 = N° de globules blancs ; Y = état du patient.', S(13)],
        [2, 'Quelle activation la couche cachée de l’exemple médical utilise-t-elle ?', ['La sigmoïde', 'ReLU', 'tanh', 'Softmax'], R`Slide 13 : $\sigma(x)=\text{Sigmoïde}(x)=\frac{1}{1+e^{-x}}$ dans la couche cachée.`, S(13)],
        [1, 'Comment une image est-elle donnée à un MLP (slide 27) ?', ['Elle est aplatie ligne après ligne en un vecteur', 'Elle est donnée telle quelle en 2D', 'Seule la diagonale est utilisée', 'Elle est convertie en histogramme'], 'Flatten : Row 1, Row 2… mis bout à bout.', S(27)],
        [2, 'Une image de 4×4 pixels aplatie donne combien d’entrées ?', [R`$16$`, R`$8$`, R`$4$`, R`$32$`], 'Slide 27 : x1 … x16.', S(27)],
        [2, 'Qui sont les auteurs de la référence [2] sur le MLP (1986) ?', ['Rumelhart, Hinton et Williams', 'LeCun, Bottou et Bengio', 'Krizhevsky, Sutskever et Hinton', 'Srivastava et Hinton'], '« Learning representations by back-propagating errors », Nature 323 (1986).', S(17)],
        [3, 'Dans le MLP de la slide 17, combien de poids (sans biais) relient l’entrée à la couche cachée ?', [R`$6$`, R`$3$`, R`$5$`, R`$9$`], R`2 entrées × 3 neurones cachés = 6 poids ($W^h$ est $2\times3$).`, S(17)],
        [2, 'Que représentent $W^h$ et $W^o$ ?', ['Les poids entrée→cachée et cachée→sortie', 'Les biais de chaque couche', 'Les poids de la couche de sortie uniquement', 'Les hyperparamètres du réseau'], 'Poids de la couche cachée (hidden) et de la couche de sortie (output).', S(13)],
      ]),
      ...dl.quiz('c1-boucle', [
        [1, 'Quelle est la première étape de l’entraînement selon la slide 20 ?', ['Initialiser W et b avec des valeurs aléatoires', 'Calculer l’erreur', 'Rétropropager', 'Faire la propagation avant'], 'a. Initialization, b. Forward pass, c. Error calculation, d. Backpropagation, e. Iterate.', S(20)],
        [2, 'Quelle étape vient juste après la propagation avant ?', ['Le calcul de l’erreur', 'La rétropropagation', 'L’initialisation', 'Le mini-batch suivant'], 'On compare prédictions et valeurs réelles avant de rétropropager.', S(20)],
        [2, 'À quelle étape de la slide 20 les poids sont-ils mis à jour ?', ['d. Backpropagation (descente de gradient)', 'b. Forward pass', 'c. Error calculation', 'a. Initialization'], '« Backpropagation : update the weights using gradient descent ».', S(20)],
        [3, 'Pourquoi n’initialise-t-on pas tous les poids à zéro ?', ['Tous les neurones d’une couche resteraient identiques (symétrie jamais brisée)', 'Le réseau ne pourrait plus calculer de softmax', 'La perte serait toujours nulle', 'Les biais deviendraient négatifs'], 'Même valeur → même sortie → même gradient → neurones clones. Le cours impose des valeurs aléatoires.', S(20)],
        [2, 'Dans le processus de la slide 35, que se passe-t-il après la rétropropagation ?', ['On passe au mini-batch suivant', 'On réinitialise les poids', 'On calcule l’accuracy sur le test', 'On arrête l’entraînement'], '1) propagation avant, 2) perte, 3) rétropropagation, 4) mini-batch suivant.', S(35)],
        [2, 'Dans le schéma « Adjust parameters », avec quoi compare-t-on le $y$ estimé ?', ['Le $y$ attendu (étiquette)', 'L’entrée $X_j$', 'Les poids $W_j$', 'Le biais $b_j$'], 'Compute error : estimated $y_j$ contre expected $y_j$, puis ajustement des paramètres.', S(20)],
      ]),
      ...dl.quiz('c1-loss', [
        [1, 'Comment encode-t-on l’étiquette « 9 » en one-hot sur 10 classes ?', ['Un 1 en dernière position, des 0 ailleurs', 'Le nombre 9 dans une seule case', 'Neuf 1 suivis d’un 0', 'Un 1 en neuvième position (indice 8)'], 'Les classes vont de 0 à 9 : la classe 9 est la dixième case.', S(34)],
        [2, 'Quelle formule de la slide 34 contient un facteur $1/n$ ?', ['MSE', 'L2', 'Les deux', 'Aucune'], R`$MSE=\frac1n\sum(y_i-\hat y_i)^2$ ; $L_2=\sqrt{\sum(y_i-\hat y_i)^2}$.`, S(34)],
        [2, 'Comment la slide 34 définit-elle l’accuracy ?', [R`$\frac1N\sum_i\mathbb 1(\arg\max_j\hat y_{ij}=y_i)$`, R`$\frac1N\sum_i(y_i-\hat y_i)^2$`, R`$\frac{TP}{TP+FP}$`, R`$\max_j\hat y_{ij}$`], 'Proportion d’exemples dont la classe la plus probable est la vraie.', S(34)],
        [2, 'Pour l’image du 9, la prédiction met 0,80 sur la classe 9. Que dit l’accuracy pour cet exemple ?', ['Correct (Ok) : l’argmax est la bonne classe', 'Faux car 0,80 est inférieur à 1', 'Correct à 80 %', 'Impossible à dire sans la loss'], 'L’accuracy ne regarde que l’argmax. La loss, elle, mesure l’écart restant (0,20).', S(34)],
        [3, 'Pourquoi entraîne-t-on avec la loss plutôt qu’avec l’accuracy ?', ['L’accuracy est discontinue et ne fournit pas de gradient utile', 'L’accuracy est plus coûteuse à calculer', 'La loss est toujours plus petite', 'L’accuracy n’existe que pour le test'], 'Un petit changement de poids ne change généralement pas l’argmax : gradient nul. La loss varie continûment.', S(34)],
        [3, 'Avec un one-hot et la cross-entropy, quelle perte pour une probabilité de 0,80 sur la bonne classe ?', [R`$-\ln0{,}80\approx0{,}22$`, R`$0{,}80$`, R`$0{,}20^2=0{,}04$`, R`$\ln0{,}80\approx-0{,}22$`], R`$-\sum_k y_k\log\hat y_k=-\log\hat y_{\text{vraie}}$. (Cross entropy loss : nom des courbes des slides 48-50.)`, S(48)],
      ]),
      ...dl.quiz('c1-gd', [
        [1, 'Quelle est la règle de mise à jour de la slide 38 ?', [R`$w_{t+1}=w_t-\alpha\frac{\partial L}{\partial w_t}$`, R`$w_{t+1}=w_t+\alpha\frac{\partial L}{\partial w_t}$`, R`$w_{t+1}=\alpha w_t$`, R`$w_{t+1}=w_t-\frac{\partial L}{\partial \alpha}$`], 'On retranche α fois le gradient.', S(38)],
        [2, 'Dans $\\min_w f(w)=\\frac1n\\sum_{i=1}^n\\ell(h(x_i,w),y_i)$, que désigne $n$ ?', ['Le nombre de données', 'Le nombre de couches', 'Le nombre d’époques', 'Le taux d’apprentissage'], 'Slide 38 : n = nombre de données, x_i = données d’entraînement, y_i = labels réels.', S(38)],
        [2, R`Slide 37 : $f(x,y)=3x^2+xy+5y^2$. Quelles sont les dérivées partielles codées ?`, [R`$6x+y$ et $10y+x$`, R`$3x+y$ et $5y+x$`, R`$6x$ et $10y$`, R`$6x+xy$ et $10y+xy$`], 'D_x = 6*x + y ; D_y = 10*y + x.', S(37)],
        [3, R`Slide 37 : départ $(10;-13)$, lr 0,1. Où est-on après la première époque ?`, [R`$(5{,}3;\ -1)$`, R`$(14{,}7;\ -25)$`, R`$(5{,}3;\ -13)$`, R`$(9{,}53;\ -11{,}8)$`], R`$G_x=47$, $G_y=-120$ ; $x=10-4{,}7$, $y=-13+12$.`, S(37)],
        [3, R`Slide 37 : que vaut $f$ au point de départ $(10;-13)$ ?`, [R`$1015$`, R`$1275$`, R`$845$`, R`$0$`], R`$3\cdot100+10\cdot(-13)+5\cdot169=300-130+845=1015$.`, S(37)],
        [2, 'Quel pas d’apprentissage le code de la slide 37 utilise-t-il, et combien d’époques ?', ['0,1 et 20 époques', '0,01 et 100 époques', '0,003 et 20 époques', '1 et 10 époques'], 'lr = 0.1 ; for epoch in range(0,20).', S(37)],
        [2, 'Sur le graphe « perte vs pondération » (slide 39), où est le minimum ?', ['Vers une valeur de poids de 2', 'En 0', 'En 4', 'En 1'], 'Départ en w = 0 (perte ≈ 7,5), minimum (étoile) vers w ≈ 2.', S(39)],
        [3, 'Que risque-t-on avec un taux d’apprentissage trop grand ?', ['Sauter par-dessus le minimum et osciller ou diverger', 'Une convergence trop lente', 'Des neurones morts garantis', 'Un sous-apprentissage certain'], 'Trop grand : instable ; trop petit : lent. Sur MNIST, c’est la courbe bruitée corrigée par le rate decay.', S(48)],
        [2, 'Dans la boucle de la slide 37, quand les gradients sont-ils calculés ?', ['Pour x et y avant de modifier l’un ou l’autre', 'Le gradient de y est calculé avec le nouveau x', 'Une seule fois avant la boucle', 'Après la mise à jour'], 'G_x et G_y sont évalués au même point, puis x et y sont mis à jour.', S(37)],
      ]),
      ...dl.quiz('c1-variantes', [
        [1, 'En mini-batch avec $N$ données et des lots de $k$, combien d’itérations par époque ?', [R`$N/k$`, R`$N\cdot k$`, R`$k$`, R`$1$`], 'Slide 42 : « N/k iterations : all data have served one time : 1 époque ».', S(42)],
        [2, 'Quels problèmes la slide 41 attribue-t-elle à la descente de gradient classique ?', ['Mémoire et temps de calcul', 'Bruit et zigzags', 'Neurones morts', 'Surapprentissage'], 'E dépend de toutes les données : problems of memory, problems of computation time.', S(41)],
        [2, 'Qu’utilise la SGD pour chaque mise à jour ?', ['L’erreur locale d’une seule donnée', 'L’erreur de toutes les données', 'L’erreur de k données', 'L’erreur du jeu de test'], R`$P_1=P_0-\sigma\,\text{grad}\,E_1(P_0)$ : erreur locale.`, S(41)],
        [2, 'Comment la slide 41 qualifie-t-elle la SGD ?', ['Moins intensive et progressive', 'Plus précise et plus lente', 'Exacte mais coûteuse', 'Sans hyperparamètre'], '« Local error ; less intensive and progressive ».', S(41)],
        [3, 'Dans les slides 41-42, quel symbole désigne le pas d’apprentissage ?', [R`$\sigma$`, R`$\alpha$`, R`$\lambda$`, R`$\epsilon$`], R`$P_1=P_0-\sigma\,\text{grad}\,E(P_0)$. Attention : ailleurs (slide 38) c’est $\alpha$.`, S(41)],
        [2, 'Sur le schéma $P_k\\to P_{k+1}$, quelle trajectoire est en zigzag vert ?', ['La descente stochastique', 'La descente classique', 'La batch normalization', 'Le dropout'], 'Rouge droite : classique ; vert zigzag : stochastique ; orange (slide 42) : mini-batch.', S(41)],
        [2, '60 000 images, lots de 100. Combien de mises à jour par époque en descente classique ?', [R`$1$`, R`$600$`, R`$60\,000$`, R`$100$`], 'Classique : un seul gradient sur tout le jeu par époque. Mini-batch : 600 ; SGD : 60 000.', S(43)],
        [3, 'En mini-batch, que contient la mise à jour $P_2$ de la slide 42 ?', [R`$P_1-\sigma\,\text{grad}(E_{k+1}+\dots+E_{2k})(P_1)$`, R`$P_1-\sigma\,\text{grad}\,E_2(P_1)$`, R`$P_1-\sigma\,\text{grad}\,E(P_1)$`, R`$P_0-\sigma\,\text{grad}(E_1+\dots+E_k)(P_0)$`], 'Le deuxième paquet : données k+1 à 2k, évaluées au point P1.', S(42)],
        [1, 'Qu’appelle-t-on une époque ?', ['Un passage complet sur toutes les données d’entraînement', 'Une mise à jour des poids', 'Un mini-batch', 'Une couche du réseau'], '« All data have served one time : 1 époque ».', S(42)],
      ]),
      ...dl.quiz('c1-mnist', [
        [1, 'Que signifie MNIST ?', ['Mixed National Institute of Standards and Technology', 'Modified Neural Image Set for Training', 'Multi-Network Image Standard Test', 'Machine Numeric Input Standard Table'], R`Slide 28 : base de chiffres manuscrits 28×28 en niveaux de gris, 10 classes (0 à 9), fil rouge des slides 28 à 61.`, S(28)],
        [1, 'Quel score atteint MLP1 (une couche) ?', ['92 %', '96 %', '98 %', '99 %'], 'Slide 44 : 92 % (test acc 0,9115).', S(44)],
        [2, 'Combien de paramètres compte MLP1 ?', [R`$7\,850$`, R`$7\,840$`, R`$185\,300$`, R`$784$`], R`$784\times10+10=7\,850$ (résumé de la slide 44 : Total params 7,850).`, S(44)],
        [2, 'Quelle activation utilise MLP2 (amélioration n° 1) ?', ['Sigmoïde', 'ReLU', 'tanh', 'Leaky ReLU'], 'Slide 46 : MLP2 « 4 layers », sigmoïde dans les couches cachées, softmax en sortie.', S(46)],
        [2, 'Quel score et quel défaut pour MLP2 ?', ['96 %, mais un démarrage d’entraînement plus lent', '98 %, mais une courbe bruitée', '92 %, mais un surapprentissage', '99 %, mais un temps de calcul énorme'], 'Slide 46 : « Meilleur score 96 % mais avec un démarrage d’entraînement plus lent. Pourquoi ? »', S(46)],
        [3, 'Pourquoi MLP2 démarre-t-il lentement ?', ['La sigmoïde sature et sa dérivée (≤ 0,25) fait disparaître le gradient à travers les couches', 'Le taux d’apprentissage est trop grand', 'Le dropout éteint trop de neurones', 'La softmax est mal placée'], 'Vanishing gradient : le remplacement par ReLU (amélioration 2) règle le problème.', S(46)],
        [3, 'Combien de paramètres compte MLP2 (784 → 200 → 100 → 60 → 30 → 10) ?', [R`$185\,300$`, R`$157\,000$`, R`$185\,000$`, R`$7\,850$`], '157 000 + 20 100 + 6 060 + 1 830 + 310 = 185 300.', S(46)],
        [3, 'Combien de paramètres compte la première couche de MLP2 (784 → 200) ?', [R`$157\,000$`, R`$156\,800$`, R`$20\,100$`, R`$984$`], R`$784\times200+200=157\,000$.`, S(46)],
        [2, 'Que change l’amélioration n° 2 (MLP3) ?', ['La sigmoïde est remplacée par ReLU', 'On ajoute du dropout', 'On réduit le taux d’apprentissage', 'On passe à un CNN'], 'Slide 47 : entraînement et convergence plus rapides.', S(47)],
        [2, 'À 98 %, quel défaut montrent les courbes ?', ['Une courbe d’accuracy bruitée', 'Un démarrage lent', 'Une loss qui explose', 'Une accuracy qui baisse'], 'Slide 48 : « Courbe de précision “Accuracy” bruitée ».', S(48)],
        [2, 'Quelle est l’amélioration n° 3 ?', ['La réduction progressive du taux d’apprentissage (rate decay)', 'Le dropout', 'La batch normalization', 'La validation croisée'], 'Slide 49 : rate decay.', S(49)],
        [3, 'Entre quelles valeurs le taux d’apprentissage est-il réduit ?', ['De 0,003 à 0,0001', 'De 0,1 à 0,01', 'De 0,01 à 0,0001', 'De 0,3 à 0,003'], 'Slide 48 : « Réduction progressive du taux d’apprentissage (0,003 à 0,0001) ».', S(48)],
        [3, 'Après le rate decay, quel problème montrent les courbes de la slide 50 ?', ['Overfitting : la test loss stagne pendant que la training loss continue de baisser', 'Underfitting : les deux loss restent hautes', 'Divergence : la training loss remonte', 'Aucun problème'], 'Slide 50 : l’écart entre training loss et test loss signale le surapprentissage.', S(50)],
        [2, 'Quel score atteint l’amélioration n° 4 ?', ['98,2 %', '98 %', '99 %', '96 %'], 'Slide 54 : 05 couches + ReLU + rate decay + dropout (75 %) → 98,2 %.', S(54)],
        [3, 'Quelle combinaison donne 98,2 % ?', ['5 couches + ReLU + rate decay + dropout (75 %)', '5 couches + sigmoïde + dropout', '1 couche + ReLU + rate decay', 'CNN + dropout (0,2)'], R`Slide 54 : les trois améliorations précédentes (couches, ReLU, rate decay) plus le dropout, qui contient l’overfitting apparu à la slide 50.`, S(54)],
        [2, 'Quelle est la limite du MLP soulignée slide 55 ?', ['La perte de l’information 2D', 'Le trop grand nombre de classes', 'L’absence de biais', 'Le manque de données'], 'L’image aplatie en [784] → [10] ne garde pas le voisinage des pixels : d’où les CNN.', S(55)],
        [2, 'Quel score atteint le CNN sur MNIST ?', ['99 %', '98,2 %', '98 %', '96 %'], R`Slide 61 : en gardant l’information 2D, le CNN dépasse le plafond du MLP (98,2 %).`, S(61)],
        [3, 'Le résumé de MLP1 donne test_acc et test_loss. Quelles valeurs ?', ['0,9115 et 0,3158', '0,92 et 0,08', '0,9820 et 0,0620', '0,96 et 0,30'], 'Slide 44 : test_acc 0.9115…, test_loss 0.3158…', S(44)],
        [3, 'Que montre la slide 54 (amélioration n° 4) sur les courbes de loss ?', ['Train et val loss restent proches jusqu’à 50 époques', 'La val loss remonte fortement', 'La train loss reste au-dessus de 0,8', 'Les deux loss divergent'], 'Avec le dropout, l’écart d’overfitting est contenu (val ≈ 0,1, train descend un peu plus bas).', S(54)],
        [3, 'Que représente le « 75 % » du dropout de l’amélioration n° 4, dans la source dont s’inspire le cours (Görner) ?', ['La probabilité de garder un neurone (25 % éteints)', 'La proportion de couches supprimées', 'La part du jeu de test', 'Le taux d’apprentissage final'], 'Dans TensorFlow without a PhD, pkeep = 0,75. Sur la slide, il est écrit « Dropout (75 %) » : retiens ce chiffre tel quel.', S(54)],
      ]),
    ],

    gens: {
      'c1-perceptron': [g.perceptron],
      'c1-activ': [g.leaky, g.sigder],
      'c1-softmax': [g.softmax],
      'c1-pbactiv': [g.vanish, g.leaky],
      'c1-mlp': [g.dense, g.perceptron],
      'c1-loss': [g.mse],
      'c1-gd': [g.gdstep],
      'c1-variantes': [g.batches],
      'c1-mnist': [g.dense],
    },
  });
})();
