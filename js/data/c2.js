// Chapitre 2 : réseaux récurrents (RNN), problème du gradient qui disparaît, LSTM et Transformers.
// Source : Chapter 02_2026.pdf (S. A. Mahmoudi, M. Benkedadra, I-ILIA-202, 1er décembre 2026). Le PDF compte 51 pages :
// les slides 30 à 39 (détail des portes du LSTM) n'y figurent pas ; la fiche LSTM le signale et complète avec les équations standard.
(function () {
  const R = String.raw, dl = COURSE.dl, g = dl.gens;
  const S = n => `Ch. 2, slide ${n}`;

  COURSE.add({
    id: 'c2', kind: 'Chapitre 2', seen: '2026-12-01',
    title: 'RNN, LSTM et Transformers',
    short: 'Ch. 2 · RNN & Transformers',
    source: 'Chapter 02_2026.pdf · 61 slides (51 pages)',
    pitch: 'Pourquoi certaines tâches demandent du contexte, la prévision de la demande électrique en séquences, le RNN « vanilla », le gradient qui disparaît, le LSTM et ses trois portes, puis le Transformer étape par étape : tokenisation, embeddings, encodage positionnel, Q/K/V, attention multi-têtes masquée, MLP et probabilités de sortie.',
    sections: [
      // ------------------------------------------------------------------
      {
        id: 'c2-seq', title: 'Données séquentielles et prévision temporelle', slides: '4-14',
        summary: 'Certaines tâches (parole, texte, séries temporelles) demandent de mémoriser le contexte et l’ordre ; on classe les modèles selon leurs séquences d’entrée et de sortie, et on reformule la prévision de la demande électrique en fenêtres glissantes de 24 heures.',
        fiche: R`
${dl.why(R`<p>Un MLP ou un CNN traite chaque exemple indépendamment : entrée → sortie. Or pour prédire « you » après « How are », il faut considérer <b>les deux entrées ordonnées</b> « how » puis « are ». C’est la motivation des réseaux récurrents.</p>`)}
<h4>Introduction (slide 4)</h4>
${dl.ul([R`MLP : résout plusieurs problèmes (régression, classification…).`, R`CNN : améliore les résultats en considérant l’<b>information spatiale</b> des pixels.`, R`Réseaux traditionnels : exemple en entrée → sortie.`, R`Certains problèmes, comme la <b>reconnaissance de la parole</b>, demandent de <b>stocker et utiliser le contexte</b>.`])}
<h4>Types de modèles selon les séquences (slide 5)</h4>
${dl.table(['Type', 'Entrées → sorties', 'Exemple'], [['one to one', '1 → 1', 'Classification d’une image'], ['one to many', '1 → plusieurs', 'Légende d’une image'], ['many to one', 'plusieurs → 1', 'Prédire T25 à partir de 24 heures ; sentiment d’une phrase'], ['many to many', 'plusieurs → plusieurs', 'Traduction, étiquetage de chaque instant']])}
<h4>L’exemple de la demande électrique (slide 9)</h4>
${dl.ul([R`Données : <b>4 ans</b> de données énergétiques de <b>5 villes espagnoles</b> : Barcelone, Bilbao, Madrid, Séville, Valence.`, R`<b>Série temporelle multivariée</b> : plusieurs variables observées au cours du temps.`, R`<b>Longueur de fenêtre : 24</b> (une mesure par heure).`, R`Entrées : demandes électriques passées et conditions météo. Sortie : la demande de l’<b>heure suivante</b>.`])}
${dl.table(['', 'Non temporel (slides 10, 12)', 'Temporel (slides 11, 13, 14)'], [
  ['Entrée', '$m$ features à l’instant $t_i$ → demande $T_i$ (window length = 0, pas de séquence)', 'Séquence de 24 h de features → demande $T_{25}$'],
  ['Modèles', 'Arbre de décision, Random Forest, KNN, MLP…', 'Réseaux récurrents (RNN)'],
  ['Problèmes / atouts', 'Pas de dépendance temporelle ; features indépendantes d’égale importance ; saisonnalité non prise en compte explicitement', 'Données en séquences ; features dépendantes ; saisonnalité prise en compte'],
])}
${dl.ex(R`<p>Séquence 1 : $[t_1\dots t_{24}]$ → $T_{25}$ ; séquence 2 : $[t_2\dots t_{25}]$ → $T_{26}$ ; … ; séquence $n$ : $[t_n\dots t_{n+24}]$ → $T_{n+25}$. Chaque séquence décale la précédente d’une heure (fenêtre glissante). Une heure $t_i$ contient les $m$ features $f_1\dots f_m$ et la demande $T_i$.</p>`, 'Les fenêtres glissantes')}
${dl.traps([R`Dans l’approche <b>non temporelle</b>, la fenêtre vaut 0 : chaque heure est un exemple indépendant.`, R`Prédire une valeur à partir d’une séquence est du <b>many to one</b>, pas du one to many.`, R`Les données viennent de <b>5</b> villes sur <b>4</b> ans (pas l’inverse).`, R`Le MLP fait partie des modèles « non temporels » cités par le cours.`])}
${dl.recap([R`Contexte et ordre → réseaux récurrents.`, R`one-to-one, one-to-many, many-to-one, many-to-many.`, R`Électricité : 4 ans, 5 villes, fenêtre 24 h, $[t_1..t_{24}]\to T_{25}$.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c2-rnn', title: 'Le RNN « vanilla »', slides: '15-20',
        summary: R`Un RNN garde un état caché $h_t$ qui combine l’entrée courante $x_t$ et l’état précédent $h_{t-1}$ : $h_t=	anh(W_{hh}h_{t-1}+W_{xh}x_t)$ ; les mêmes poids servent à chaque instant ; on l’entraîne par SGD sur la perte des prédictions, ce qui fait apparaître le problème du gradient qui disparaît.`,
        fiche: R`
${dl.why(R`<p>Pour tenir compte du passé, le réseau doit avoir une mémoire : à chaque instant, il reçoit la nouvelle entrée <b>et</b> ce qu’il a retenu jusque-là.</p>`)}
${dl.def(R`$$h_t=f_W(h_{t-1},x_t)\quad\longrightarrow\quad h_t=\tanh(W_{hh}\,h_{t-1}+W_{xh}\,x_t)$$ $x_t$ : entrée à l’instant $t$ · $h_t$ : état caché · $W_{xh}$ : poids entrée → état · $W_{hh}$ : poids état → état · activation <b>tanh</b> · $y_t$ : sortie.`)}
<p>Slide 15 : trois copies de la même cellule (losange bleu, tanh) pour $x_{t-1}$, $x_t$, $x_{t+1}$ ; la flèche jaune transmet $h_{t-1}$ à l’instant suivant. Slide 16 (Olah, 2015) : la sortie de la première couche ($h$) sert de <b>seconde entrée</b> à la cellule suivante avec $x_t$. C’est le même réseau « déroulé » dans le temps : <b>mêmes poids à chaque pas</b>.</p>
<h4>Rappel DNN en Python (slide 18)</h4>
<p><code>W = np.random.randn(3, 4)</code>, <code>b = np.random.randn(4)</code>, <code>x = np.random.randn(3)</code>, puis <code>np.dot(x, W) + b</code> (4 valeurs) et <code>sigmoid(np.dot(x, W) + b)</code>. Le réseau dessiné : 3 entrées, couche cachée de 4 neurones ($W_1$ : $3\times4$, $b_1$ : 4 valeurs, un par neurone), sortie de 1 neurone ($W_2$ : $4\times1$, $b_2$ : 1 valeur).</p>
<h4>Entraînement (slide 20)</h4>
<p>Les séquences $[t_1\dots t_{24}]$, $[t_2\dots t_{25}]$, … donnent des prédictions $T'_{25}, T'_{26}, \dots, T'_{n+25}$ comparées aux vraies valeurs $T_{25}, T_{26}, \dots$ → <b>Loss</b> → <b>SGD</b> → mise à jour en remontant les états $S_1, S_2, S_3, \dots, S_n$ → <b>vanishing gradient problem</b>.</p>
${dl.ex(R`<p>Scalaire : $W_{hh}=0{,}5$, $W_{xh}=1$, $h_0=0$, entrées $x_1=1$, $x_2=0$. $h_1=\tanh(1)\approx0{,}762$ ; $h_2=\tanh(0{,}5\cdot0{,}762+0)=\tanh(0{,}381)\approx0{,}364$. Même sans nouvelle entrée, $h_2$ garde une trace de $x_1$, qui s’efface peu à peu.</p>`)}
${dl.traps([R`L’activation du RNN vanilla du cours est <b>tanh</b>, pas la sigmoïde ni ReLU.`, R`$W_{hh}$ relie l’état précédent à l’état courant ; $W_{xh}$ relie l’entrée à l’état. Ne pas les inverser.`, R`Les poids sont <b>partagés</b> entre les instants (une seule cellule déroulée), pas un jeu de poids par instant.`])}
${dl.recap([R`$h_t=\tanh(W_{hh}h_{t-1}+W_{xh}x_t)$, poids partagés dans le temps.`, R`Entraînement : loss sur $T'$ contre $T$, SGD à travers $S_1\dots S_n$.`, R`D’où le vanishing gradient.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c2-vanish', title: 'Le problème du gradient qui disparaît', slides: '22-26',
        summary: 'La dérivée de la sigmoïde ou de tanh est petite loin de 0 ; dans un RNN, le gradient est multiplié par beaucoup de ces petits facteurs : il devient minuscule et les poids ne bougent presque plus ; c’est un problème des grands réseaux, que le LSTM résout en partie.',
        fiche: R`
${dl.why(R`<p>Un RNN déroulé sur 24 heures est un réseau de 24 couches. Pour que l’heure 1 influence l’apprentissage, son gradient doit traverser toutes ces couches : s’il est réduit à chaque passage, il n’arrive jamais.</p>`)}
${dl.def(R`<b>Petite dérivée → petit gradient → faible modification des poids.</b><br>RNN : le gradient est multiplié par plusieurs petits gradients : petites valeurs de gradient (slide 22).<br>Vanishing gradient : problème lors de l’utilisation de <b>grands réseaux de neurones</b> (slide 23).`)}
<h4>« What do you remark ? » (slides 24-25)</h4>
<p>Slide 24 : la mise à jour $w_{t+1}=w_t-\alpha\frac{\partial L}{\partial w_t}$ dépend du gradient ; la courbe de la sigmoïde (orange) et sa dérivée (bleue) : la dérivée culmine à <b>0,25</b> et s’écrase vers 0 aux extrémités. Slide 23 : tanh (bleu) et sa dérivée (violet) qui culmine à <b>1</b> en 0. Slide 25 : $g_{linear}$, $g_{sigmoid}$, $g_{tanh}$ et leurs dérivées : linéaire constante à 1, tanh max 1, sigmoïde max 0,25.</p>
${dl.ex(R`<p>Facteur $\sigma'\le0{,}25$ par couche : après 10 couches, au mieux $0{,}25^{10}\approx9{,}5\times10^{-7}$. Le gradient des premières couches (ou des premiers instants du RNN) est un million de fois plus petit : elles n’apprennent quasiment pas.</p>`)}
<p>Slide 26 : remplacer la cellule RNN (losange barré) par une cellule <b>LSTM</b>.</p>
${dl.traps([R`La dérivée maximale de la <b>sigmoïde</b> est 0,25 (pas 0,5 ni 1) ; celle de tanh est 1.`, R`Une fonction linéaire a une dérivée constante (1) : pas de vanishing, mais pas de non-linéarité non plus.`, R`Le vanishing ralentit l’apprentissage des couches / instants <b>lointains</b> ; il ne fait pas diverger le réseau.`, R`Le cours dit du LSTM qu’il est une solution <b>partielle</b>.`])}
${dl.recap([R`Petite dérivée → petit gradient → poids figés.`, R`$\sigma'\le0{,}25$, $\tanh'\le1$ ; produit de nombreux facteurs.`, R`Grands réseaux et longues séquences ; LSTM = solution partielle.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c2-lstm', title: 'Le LSTM', slides: '26-29, 40-41',
        summary: 'Le LSTM est une solution partielle au gradient qui disparaît, fondée sur une mémoire (l’état de cellule) et trois portes : la porte d’oubli (oublier une information), la porte d’entrée (ajouter une information) et la porte de sortie (produire la sortie à partir des deux autres).',
        fiche: R`
${dl.why(R`<p>Le RNN écrase son état à chaque pas par une tanh : l’information ancienne s’efface et le gradient aussi. Le LSTM ajoute une « autoroute » de mémoire, l’état de cellule, modifiée seulement par additions et multiplications contrôlées, et choisit ce qu’il garde.</p>`)}
${dl.def(R`<b>LSTM</b> (Long Short-Term Memory) : <b>solution partielle</b> du vanishing gradient ; <b>solution basée sur la mémoire</b> ; <b>réseau plus complexe</b> (slide 28).<br><br>Trois opérations principales (slide 29) :<br>
<b>Forget gate</b> : capacité d’<b>oublier</b> une information.<br>
<b>Input gate</b> : capacité d’<b>ajouter</b> une information d’entrée.<br>
<b>Output gate</b> : sortie qui tient compte de la forget gate et de l’input gate.`)}
<p>Dans le schéma (slides 29, 40, 41) : quatre couches jaunes « neural network layer » dans l’ordre <b>σ, σ, tanh, σ</b> ; les cercles sont des opérations point à point (× et +) ; la ligne du haut est l’<b>état de cellule</b> (la mémoire), celle du bas l’état caché ; une tanh point à point avant la sortie. La porte d’oubli est le premier σ (encadré bleu), la porte d’entrée le σ et la tanh suivants (vert), la porte de sortie le dernier σ (bleu clair).</p>
${dl.slide(R`<p>Le PDF distribué passe de la slide 29 à la slide 40 : les slides 30 à 39 (détail pas à pas des portes) n’y sont pas. Ce qui suit est la formulation standard (Olah, 2015, la source des schémas du cours) : utile pour comprendre et pour une question ouverte, à confronter à tes notes si le prof les a montrées en classe.</p>`)}
${dl.plus(R`<p>$f_t=\sigma(W_f[h_{t-1},x_t]+b_f)$ (oubli) · $i_t=\sigma(W_i[h_{t-1},x_t]+b_i)$ (entrée) · $\tilde C_t=\tanh(W_C[h_{t-1},x_t]+b_C)$ (candidat) · $C_t=f_t\odot C_{t-1}+i_t\odot\tilde C_t$ (nouvel état de cellule) · $o_t=\sigma(W_o[h_{t-1},x_t]+b_o)$ (sortie) · $h_t=o_t\odot\tanh(C_t)$.</p><p>Les portes utilisent la <b>sigmoïde</b> car elle sort entre 0 (tout bloquer) et 1 (tout laisser passer). L’état de cellule n’est modifié que par une multiplication et une addition : le gradient y circule bien mieux.</p>`)}
${dl.ex(R`<p>Prévision de la demande : un pic inhabituel (jour férié) entre dans la cellule par la porte d’entrée ; la porte d’oubli peut l’effacer le lendemain ; la porte de sortie décide ce qui sert à prédire l’heure suivante. Slide 41 : RNN (une seule tanh, $W_{hh}$, $W_{xh}$) contre LSTM (quatre couches, deux lignes d’état).</p>`)}
${dl.traps([R`« Solution partielle », pas solution complète : c’est le mot du cours.`, R`La porte d’oubli <b>oublie</b>, la porte d’entrée <b>ajoute</b>, la porte de sortie <b>produit la sortie</b> en tenant compte des deux autres.`, R`Ordre des couches jaunes : σ, σ, tanh, σ (trois σ pour les trois portes, une tanh pour le candidat).`, R`Le LSTM est <b>plus complexe</b> (plus de paramètres) que le RNN : environ quatre fois plus de poids pour la même taille d’état.`])}
${dl.recap([R`Mémoire (état de cellule) + 3 portes : oubli, entrée, sortie.`, R`Solution partielle du vanishing gradient, réseau plus complexe.`, R`Couches : σ, σ, tanh, σ.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c2-tf', title: 'Les Transformers : vue d’ensemble', slides: '43-45, 56-58',
        summary: 'Architecture proposée en 2017, fondée sur l’attention (relier tous les mots d’une phrase, même éloignés) et parallélisable ; base de GPT, BERT, LLaMA, ChatGPT ; trois grandes étapes : Embedding, Transformer Block, Output Probabilities.',
        fiche: R`
${dl.why(R`<p>Le RNN lit la séquence mot après mot : lent (impossible à paralléliser) et oublieux (vanishing gradient). Le Transformer regarde <b>tous les tokens en même temps</b> et calcule directement leurs liens deux à deux.</p>`)}
${dl.def(R`<b>Transformers</b> (slide 43) : architecture de réseau profond proposée en <b>2017</b> ; <b>mécanisme d’attention</b> : identifie les relations entre tous les mots d’une phrase, même très éloignés ; peut s’exécuter <b>en parallèle</b> : accélération ; base des modèles génératifs de texte : <b>GPT, BERT, LLaMA, ChatGPT</b>… ; proposé d’abord pour les modalités séquentielles et texte, puis adapté à d’autres modalités.`)}
<h4>Les 4 étapes principales (slide 44)</h4>
<ol><li><b>Tokenisation</b> : texte découpé en unités plus petites (tokens).</li><li><b>Génération des embeddings</b> : chaque token devient un vecteur numérique.</li><li><b>Mécanisme d’attention</b> : combien chaque token prête attention aux autres. Exemple : dans « The cat sitting on the roof meowed », <b>cat</b> est fortement lié à <b>meowed</b>, malgré les mots qui les séparent.</li><li><b>Couches Transformer</b> : l’entrée traverse plusieurs couches qui affinent les scores d’attention et la compréhension de la séquence.</li></ol>
<h4>Les 3 grandes étapes et leurs sous-étapes (slide 45)</h4>
${dl.table(['1. Embedding', '2. Transformer Block', '3. Output Prob.'], [
  ['1.1 Tokenization', '2.1 Q, K, V matrices', '3.1 Final hidden state'],
  ['1.2 Token Embedding', '2.2 Multi-head splitting', '3.2 Linear projection (écrit « 1.2 » sur la slide)'],
  ['1.3 Positional Encoding', '2.3 Masked Self-Attention', '3.3 Softmax (écrit « 1.3 »)'],
  ['1.4 Final Embedding', '2.4 Output & concat.', ''],
  ['', '2.5 MLP', ''],
])}
<h4>Conclusion et applications (slides 57-58)</h4>
${dl.ul([R`RNN : considère l’information temporelle ; souffre du vanishing gradient ; très intensif en calcul.`, R`LSTM : ne sélectionne que l’information pertinente ; solution partielle du vanishing.`, R`Transformers : nouvelle architecture pour les séquences, <b>peu intensive</b> (parallélisable).`, R`Cas d’usage des RNN : <b>énergie</b> (consommation, prix journalier de l’électricité, production), <b>industrie 4.0</b> (maintenance prédictive, contrôle qualité des procédés), <b>vision et vidéosurveillance</b> (reconnaissance d’actions, sécurité), <b>analyse de texte</b> (classification, génération).`])}
<p>Outil interactif : Transformer Explainer, <b>poloclub.github.io/transformer-explainer</b> (Cho et al., AAAI 2025), d’où viennent toutes les figures (prompt « Data visualization empowers users to »).</p>
${dl.traps([R`Année : <b>2017</b> (pas 2012 ni 2020).`, R`L’atout clé face au RNN est l’exécution <b>en parallèle</b> (et les dépendances longues), pas un plus petit nombre de paramètres.`, R`Les sous-étapes 3.2 et 3.3 sont numérotées « 1.2 » et « 1.3 » sur la slide 45 : coquille.`, R`Les Transformers ont été proposés pour le texte et les séquences, <b>puis</b> adaptés à l’image (ViT), etc.`])}
${dl.recap([R`2017, attention, parallèle, GPT/BERT/LLaMA/ChatGPT.`, R`Embedding (4 sous-étapes) → Transformer block (5) → Output prob. (3).`, R`« cat » ↔ « meowed ».`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c2-embed', title: 'Embedding : tokens, vecteurs et positions', slides: '46-49',
        summary: 'Le texte est découpé en tokens (mots ou fragments), chaque token devient un vecteur (768 dimensions pour GPT-2 small, 1024 pour GPT-2 medium et BERT-large), on y ajoute un encodage de sa position, et la somme donne l’embedding final.',
        fiche: R`
${dl.why(R`<p>Un réseau ne manipule que des nombres, et l’attention seule ne voit pas l’ordre des mots (elle traite un ensemble). Il faut donc des vecteurs qui portent le sens <b>et</b> la position.</p>`)}
${dl.def(R`<b>1.1 Tokenisation</b> : diviser l’entrée en petites unités, les <b>tokens</b> : un mot complet (« directly ») ou des <b>fragments</b> (« direct » + « ly »). Les versions modernes de GPT et BERT utilisent des <b>fragments de mots</b>.<br>
<b>1.2 Token embedding</b> : représenter chaque token par un vecteur numérique ; la dimension dépend du modèle : <b>768</b> pour GPT-2 small, <b>1024</b> pour GPT-2 medium et BERT-large.<br>
<b>1.3 Positional encoding (PE)</b> : encode la position de chaque token ; permet de considérer l’<b>ordre</b> de l’information ; si deux tokens sont proches, leurs PE sont proches aussi.<br>
<b>1.4 Final embedding</b> = <b>token embedding + positional embedding</b> : sens des tokens et position dans la séquence.`)}
${dl.ex(R`<p>Prompt « Data visualization empowers users to » : 6 tokens (Data, visualization, em, powers, users, to), d’identifiants 3145, 8123, 6919, 9621, 5679, 7586, positions 0 à 5. « empowers » est coupé en <b>em</b> + <b>powers</b>. Chaque token : un vecteur de 768 valeurs ; on ajoute le vecteur de sa position ; on obtient une matrice $6\times768$.</p>`, 'La figure des slides 46-49')}
${dl.traps([R`L’embedding final est une <b>somme</b> (token + position), pas une concaténation : la dimension reste 768.`, R`768 = GPT-2 <b>small</b> ; 1024 = GPT-2 <b>medium</b> et BERT-<b>large</b>.`, R`Le PE ne sert pas au sens du mot mais à l’<b>ordre</b>.`, R`Un token n’est pas toujours un mot entier (em + powers).`])}
${dl.recap([R`Tokens = mots ou fragments.`, R`Vecteur de 768 (GPT-2 small) ou 1024 (GPT-2 medium, BERT-large).`, R`Final = token + position ; positions proches → PE proches.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c2-attn', title: 'Le bloc Transformer : Q, K, V et attention multi-têtes masquée', slides: '50-53',
        summary: 'Chaque token produit une requête Q (ce qu’il cherche), une clé K (ce qu’il offre) et une valeur V (l’information) ; Q, K, V sont découpés en 12 têtes (GPT-2 small) ; chaque tête calcule des scores d’attention, les met à l’échelle, masque le futur, applique softmax et dropout, multiplie par V ; les têtes sont concaténées puis projetées.',
        fiche: R`
${dl.why(R`<p>C’est le cœur du Transformer : chaque token va chercher dans la séquence les tokens qui l’éclairent (« cat » ↔ « meowed »). Plusieurs têtes regardent des types de relations différents en parallèle.</p>`)}
${dl.def(R`<b>2.1 Q, K, V</b> : <b>attention</b> : un token se concentre sur les tokens les plus pertinents (le contexte). <b>Multi-head self-attention</b> : plusieurs types de pertinence en parallèle.<br>
<b>Query (Q)</b> : vecteur qui demande quelle information un token <b>cherche</b>.<br>
<b>Key (K)</b> : vecteur qui représente quelle information un token <b>offre</b>.<br>
<b>Value (V)</b> : vecteur qui contient l’information <b>effectivement partagée</b>.`)}
${dl.ex(R`<p>Embeddings $(6, 768)$ × poids Q·K·V $(768, 2304)$ + biais $(2304)$ = Q·K·V $(6, 2304)$. Formule : $QKV_{ij}=\left(\sum_{d=1}^{768}\text{Embedding}_{i,d}\cdot\text{Weights}_{d,j}\right)+\text{Bias}_j$. $2304=3\times768$ : Q, K et V côte à côte.</p>`, 'Les dimensions de la slide 50')}
${dl.def(R`<b>2.2 Multi-head splitting</b> : découper Q, K, V en plusieurs têtes (<b>12</b> pour GPT-2 small), chaque tête a ses propres Q, K, V, se concentre sur des motifs spécifiques (grammaire, sens…) ; plusieurs têtes = plusieurs types de relations appris en parallèle. $768/12=64$ dimensions par tête.<br>
<b>2.3 Masked self-attention</b>, dans chaque tête : <b>produit scalaire</b> → matrice des scores d’attention (relations entre tokens) ; <b>scaling + masque</b> : mise à l’échelle et masque qui empêche l’accès aux <b>tokens futurs</b> ; <b>softmax + dropout</b> : probabilités (softmax) régularisées (dropout).<br>
<b>2.4 Output & concat.</b> : scores d’attention masqués × <b>Value</b> = la sortie ; GPT-2 a <b>12 têtes</b> qui capturent chacune des relations différentes ; on <b>concatène</b> leurs sorties puis <b>projection linéaire</b>.`)}
${dl.slide(R`<p>Slide 52 : « Dot Product : <b>Q*V</b> attention score matrix ». Le produit qui donne les scores est en réalité $Q\cdot K^T$ (la requête de chaque token contre la clé de chaque autre) ; $V$ n’intervient qu’à l’étape 2.4. Formule standard : $\text{Attention}(Q,K,V)=\text{softmax}\!\left(\frac{QK^T}{\sqrt{d_k}}+M\right)V$, avec $d_k=64$ (division par 8) et $M$ le masque ($-\infty$ au-dessus de la diagonale). Sur la figure : scores de $-25{,}3$ à $7{,}4$, après scaling et masque de $-3$ à $3$, après softmax de 0 à 1.</p>`)}
${dl.traps([R`Q = ce que je <b>cherche</b> ; K = ce que j’<b>offre</b> ; V = l’information <b>partagée</b>.`, R`Le masque cache les tokens <b>futurs</b> (modèle génératif qui prédit le mot suivant), pas les tokens passés.`, R`On <b>concatène</b> les têtes puis on projette (on ne fait pas la moyenne).`, R`Le dropout de l’étape 2.3 s’applique aux probabilités d’attention.`, R`12 têtes et 768 dimensions : GPT-2 <b>small</b>.`])}
${dl.recap([R`Q cherche, K offre, V partage ; QKV $(6,2304)$ avec $2304=3\times768$.`, R`12 têtes de 64 ; scores $QK^T$, scale, masque du futur, softmax, dropout, × V.`, R`Concaténer les 12 têtes, projection linéaire.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c2-out', title: 'MLP du bloc et probabilités de sortie', slides: '54-56',
        summary: 'Après l’attention, un MLP agrandit chaque représentation (vers 3072 dimensions) puis la ramène à sa taille ; à la fin, chaque token du vocabulaire reçoit un logit, divisé par la température, filtré (top-k) puis converti en probabilités par la softmax pour choisir le mot suivant.',
        fiche: R`
${dl.why(R`<p>L’attention mélange l’information entre tokens ; le MLP la transforme token par token, dans un espace plus grand où des motifs complexes deviennent séparables. Puis il faut transformer la dernière représentation en un choix de mot.</p>`)}
${dl.def(R`<b>2.5 MLP</b> : les 12 sorties concaténées → MLP pour augmenter la capacité de représentation. <b>1re couche</b> : vers <b>3072</b> dimensions (plus grande dimension pour capter des motifs plus riches et complexes). <b>2e couche</b> : retour à la taille d’origine. <b>Couche de sortie</b> : projette chaque représentation de token d’un espace vers un autre.`)}
${dl.slide(R`<p>La slide 54 écrit « 378 → 3072 » puis « 3072 → 378 ». Pour GPT-2 small, la dimension d’origine est <b>768</b> (celle des embeddings, slides 47 et 50), et $3072=4\times768$. Si le QCM reprend la slide, retiens <b>3072</b> comme dimension intermédiaire et « retour à la taille d’origine ».</p>`)}
${dl.def(R`<b>3. Output probabilities</b> (slide 55) : représentation finale : chaque token a une valeur correspondante, le <b>logit</b> (écrit « dogit » sur la slide, coquille) ; on <b>classe les tokens</b> selon leur probabilité d’être le mot suivant ; la <b>softmax</b> convertit les logits en probabilités.`)}
${dl.ex(R`<p>Température <b>0,8</b>, échantillonnage <b>top-k</b> avec <b>k = 5</b>. Logits → logits mis à l’échelle (divisés par 0,8) : visualize $-135{,}91\to-169{,}89$, create $-136{,}68\to-170{,}85$, see $-137{,}12\to-171{,}40$, make $-137{,}65\to-172{,}06$, easily $-137{,}67\to-172{,}08$. Les autres (quickly, explore, find…) passent à $-\infty$ (hors top-5) → probabilité 0. Softmax : <b>visualize 54,67 %</b>, create 20,87 %, see 12,09 %, make 6,26 %, easily 6,11 %. Le mot suivant prédit : « visualize ».</p>`, 'La figure de la slide 55')}
${dl.plus(R`<p>Température $T\lt1$ : les écarts entre logits grandissent, la distribution se concentre (texte plus prévisible) ; $T\gt1$ : elle s’aplatit (plus de diversité). Top-k garde les $k$ tokens les plus probables ; top-p garde le plus petit ensemble dont la probabilité cumulée dépasse $p$.</p>`)}
${dl.traps([R`On <b>divise</b> les logits par la température (pas multiplier).`, R`Top-k met les autres logits à $-\infty$ <b>avant</b> la softmax : leur probabilité devient exactement 0.`, R`La dimension intermédiaire du MLP est 3072 ; la taille d’origine (768 pour GPT-2 small) est écrite 378 sur la slide.`, R`« dogit » = logit (coquille).`])}
${dl.recap([R`MLP : 768 → 3072 → 768 (378 sur la slide).`, R`Logits ÷ température (0,8) → top-k (5) → softmax.`, R`visualize 54,67 % : le mot suivant.`])}`,
      },
    ],

    cards: [
      ...dl.cards('c2-seq', [
        ['why', 'Pourquoi un MLP ou un CNN ne suffit-il pas pour la parole ou le texte ?', 'Ces tâches demandent de stocker et d’utiliser le contexte et l’ordre des entrées (« how », « are » → « you ») ; un réseau traditionnel traite chaque exemple indépendamment.'],
        ['def', 'Les quatre types de modèles selon les séquences.', 'one to one, one to many, many to one, many to many.'],
        ['num', 'Le jeu de données de la demande électrique.', '4 ans, 5 villes espagnoles (Barcelone, Bilbao, Madrid, Séville, Valence), série multivariée, fenêtre de 24 (horaire), entrées : demande passée + météo, sortie : demande de l’heure suivante.'],
        ['trap', 'Problèmes de l’approche non temporelle ?', 'Pas de dépendance temporelle, features indépendantes d’égale importance, saisonnalité non prise en compte explicitement.'],
        ['decide', 'Prédire T25 à partir de 24 heures : quel type de modèle ?', 'many to one.'],
      ]),
      ...dl.cards('c2-rnn', [
        ['def', 'Équation du RNN vanilla du cours.', '$h_t=\\tanh(W_{hh}h_{t-1}+W_{xh}x_t)$.'],
        ['why', 'Pourquoi le RNN a-t-il un état caché ?', 'Pour mémoriser le passé : chaque pas reçoit la nouvelle entrée et l’état précédent.'],
        ['trap', 'Le RNN a-t-il des poids différents à chaque instant ?', 'Non : c’est la même cellule déroulée, poids partagés.'],
        ['read', 'Que montre la slide 20 (RNN training) ?', 'Prédictions T′ comparées à T → Loss → SGD → remontée à travers S1…Sn → vanishing gradient problem.'],
      ]),
      ...dl.cards('c2-vanish', [
        ['def', 'La chaîne du vanishing gradient (slide 22).', 'Petite dérivée → petit gradient → faible modification des poids. Dans un RNN, le gradient est multiplié par plusieurs petits gradients.'],
        ['num', 'Maximum de la dérivée de la sigmoïde, de tanh, de la linéaire ?', '0,25 ; 1 ; 1 (constante).'],
        ['why', 'Pourquoi les longues séquences aggravent-elles le problème ?', 'Chaque pas de temps ajoute un facteur < 1 au produit : le gradient des premiers instants s’éteint.'],
        ['trap', 'Le vanishing fait-il diverger l’entraînement ?', 'Non, il le ralentit ou le fige ; c’est l’exploding qui rend instable.'],
      ]),
      ...dl.cards('c2-lstm', [
        ['def', 'Les trois portes du LSTM et leur rôle (slide 29).', 'Forget : oublier une information. Input : ajouter une information d’entrée. Output : sortie qui tient compte des deux autres.'],
        ['def', 'Les trois caractéristiques du LSTM (slide 28).', 'Solution partielle du vanishing gradient ; solution basée sur la mémoire ; réseau plus complexe.'],
        ['why', 'Pourquoi les portes utilisent-elles la sigmoïde ?', 'Elle sort entre 0 (bloquer) et 1 (laisser passer) : un dosage de l’information.'],
        ['num', 'Ordre des couches jaunes dans la cellule LSTM ?', 'σ, σ, tanh, σ.'],
        ['trap', 'Le LSTM résout-il complètement le vanishing gradient ?', 'Non : le cours dit « solution partielle ».'],
      ]),
      ...dl.cards('c2-tf', [
        ['def', 'Les caractéristiques des Transformers (slide 43).', '2017 ; mécanisme d’attention entre tous les mots même éloignés ; exécution en parallèle ; base de GPT, BERT, LLaMA, ChatGPT ; d’abord pour le texte, puis d’autres modalités.'],
        ['def', 'Les 3 grandes étapes et leurs sous-étapes.', 'Embedding (tokenization, token embedding, positional encoding, final embedding) ; Transformer block (Q/K/V, multi-head splitting, masked self-attention, output & concat, MLP) ; Output prob. (final hidden state, linear projection, softmax).'],
        ['why', 'Pourquoi le Transformer est-il plus rapide qu’un RNN ?', 'Il traite tous les tokens en parallèle au lieu de les lire un par un.'],
        ['num', 'L’exemple d’attention du cours.', '« The cat sitting on the roof meowed » : cat est fortement lié à meowed malgré la distance.'],
        ['trap', 'L’avantage clé du Transformer sur le RNN, c’est d’avoir moins de paramètres ?', 'Non : c’est l’exécution en parallèle et les relations directes entre tokens éloignés (GPT-2 small a 124 M de paramètres).'],
        ['link', 'Cas d’usage des RNN listés slide 58.', 'Énergie (consommation, prix, production), industrie 4.0 (maintenance prédictive, contrôle qualité), vision et vidéosurveillance (actions, sécurité), texte (classification, génération).'],
      ]),
      ...dl.cards('c2-embed', [
        ['def', 'Qu’est-ce qu’un token ?', 'Une unité de texte : mot complet (« directly ») ou fragment (« direct » + « ly ») ; GPT et BERT modernes utilisent des fragments.'],
        ['num', 'Dimensions d’embedding citées.', '768 pour GPT-2 small ; 1024 pour GPT-2 medium et BERT-large.'],
        ['why', 'Pourquoi un encodage positionnel ?', 'L’attention ne voit pas l’ordre : le PE encode la position (positions proches → PE proches).'],
        ['trap', 'Embedding final : somme ou concaténation ?', 'Somme : token embedding + positional embedding.'],
      ]),
      ...dl.cards('c2-attn', [
        ['def', 'Rôle de Q, K et V.', 'Q : ce qu’un token cherche. K : ce qu’un token offre. V : l’information effectivement partagée.'],
        ['num', 'Dimensions de la slide 50.', 'Embeddings (6, 768) × poids (768, 2304) + biais (2304) = QKV (6, 2304) ; 2304 = 3 × 768.'],
        ['def', 'Les trois opérations de la masked self-attention.', 'Produit scalaire (scores), scaling + masque (pas d’accès au futur), softmax + dropout.'],
        ['trap', 'La slide 52 dit « Q*V ». Correct ?', 'Non : les scores sont $QK^T$ (mis à l’échelle par $\\sqrt{d_k}$) ; V sert ensuite (scores × V).'],
        ['num', 'Têtes de GPT-2 small et dimension par tête.', '12 têtes, 768/12 = 64 par tête.'],
        ['why', 'Pourquoi masquer les tokens futurs ?', 'Le modèle apprend à prédire le mot suivant : s’il voyait la suite, il tricherait. Le masque garantit qu’un token ne s’appuie que sur le passé.'],
        ['decide', 'Que fait-on des sorties des têtes ?', 'On les concatène puis on applique une projection linéaire.'],
      ]),
      ...dl.cards('c2-out', [
        ['num', 'Dimensions du MLP du bloc (GPT-2 small).', '768 → 3072 → 768 (la slide écrit 378 → 3072 → 378).'],
        ['def', 'Étape 3 : comment obtient-on le mot suivant ?', 'Chaque token du vocabulaire a un logit ; on classe ; la softmax convertit en probabilités.'],
        ['num', 'Exemple de la slide 55 : température, k, et probabilité de « visualize » ?', 'Température 0,8, top-k avec k = 5, visualize 54,67 % (logit −135,91 → −169,89).'],
        ['why', 'Que change la température ?', 'Les logits sont divisés par T : T < 1 concentre la distribution, T > 1 l’aplatit.'],
        ['trap', 'Que vaut la probabilité d’un token hors du top-k ?', '0 : son logit est mis à −∞ avant la softmax.'],
      ]),
    ],

    quiz: [
      ...dl.quiz('c2-seq', [
        [1, 'Pourquoi l’exemple « How are … » motive-t-il les réseaux récurrents ?', ['Pour prédire « you », il faut considérer les deux entrées ordonnées « how » et « are »', 'Parce que la phrase est trop longue pour un MLP', 'Parce que le texte ne peut pas être converti en nombres', 'Parce qu’il faut une convolution'], 'Slide 4 : la prédiction doit tenir compte du contexte et de l’ordre.', S(4)],
        [2, 'Selon la slide 4, qu’apportent les CNN par rapport au MLP ?', ['La prise en compte de l’information spatiale des pixels', 'La mémoire du contexte', 'Le calcul en parallèle des séquences', 'La génération de texte'], 'CNN : « improve the results by considering the spatial information of pixels ».', S(4)],
        [1, 'Quelle tâche le cours cite-t-il comme nécessitant de stocker le contexte ?', ['La reconnaissance de la parole', 'La classification d’images', 'La régression linéaire', 'Le clustering'], R`Slide 4 : la parole est une séquence où chaque son dépend des précédents ; un réseau traditionnel n’a pas de mémoire.`, S(4)],
        [2, 'Générer une légende à partir d’une seule image est un modèle :', ['one to many', 'many to one', 'one to one', 'many to many'], 'Une entrée, une séquence de sortie (slide 5).', S(5)],
        [2, 'Prédire la demande de l’heure 25 à partir des 24 heures précédentes est un modèle :', ['many to one', 'one to many', 'one to one', 'many to many'], 'Une séquence en entrée, une valeur en sortie.', S(13)],
        [2, 'Combien de villes et d’années de données dans l’exemple de la demande électrique ?', ['5 villes, 4 ans', '4 villes, 5 ans', '5 villes, 10 ans', '24 villes, 1 an'], 'Slide 9 : 4 years of energy data from 5 Spanish cities.', S(9)],
        [3, 'Laquelle de ces villes ne fait PAS partie du jeu de données ?', ['Saragosse', 'Bilbao', 'Séville', 'Valence'], 'Barcelone, Bilbao, Madrid, Séville, Valence.', S(9)],
        [2, 'Quelle longueur de fenêtre est utilisée ?', ['24, avec une mesure par heure', '7, une mesure par jour', '12, une mesure toutes les deux heures', '60, une mesure par minute'], 'Window length : 24 (features collected each 1 hour).', S(9)],
        [2, 'Qu’est-ce qu’une série temporelle multivariée selon le cours ?', ['Plusieurs variables observées au cours du temps', 'Une seule variable observée à plusieurs endroits', 'Des données sans ordre', 'Une série avec plusieurs sorties'], R`Slide 9 : ici, la demande électrique et plusieurs variables météo, mesurées chaque heure.`, S(9)],
        [2, 'Quelle est la sortie du modèle de la demande électrique ?', ['La demande électrique de l’heure suivante', 'La météo du lendemain', 'La demande de la semaine suivante', 'Le prix de l’électricité'], 'Output feature : electricity demands for next hour.', S(9)],
        [2, 'Dans l’approche non temporelle, que vaut la longueur de fenêtre ?', ['0 (pas de séquence)', '1', '24', '25'], 'Slide 10 : window length = 0 (no sequence).', S(10)],
        [3, 'Lequel n’est PAS un problème de l’approche non temporelle selon la slide 12 ?', ['Le vanishing gradient', 'Pas de dépendances temporelles', 'Features indépendantes d’égale importance', 'Saisonnalité non prise en compte explicitement'], 'Le vanishing gradient est un problème des RNN, pas des modèles non temporels.', S(12)],
        [2, 'Quels modèles la slide 12 propose-t-elle pour l’approche non temporelle ?', ['Arbre de décision, Random Forest, KNN, MLP', 'RNN et LSTM', 'Transformers', 'GAN et autoencodeurs'], 'Machine learning models : Decision Tree, Random Forest, KNN, MLP…', S(12)],
        [3, 'Quelle séquence prédit $T_{26}$ ?', [R`$[t_2\dots t_{25}]$`, R`$[t_1\dots t_{24}]$`, R`$[t_2\dots t_{26}]$`, R`$[t_3\dots t_{26}]$`], 'Seq 2 = [t2 … t25] → T26.', S(14)],
        [2, 'Quels atouts la slide 14 attribue-t-elle à l’approche temporelle ?', ['Données en séquences, features dépendantes, saisonnalité prise en compte', 'Features indépendantes et calcul plus simple', 'Aucun besoin de données passées', 'Pas besoin d’entraînement'], 'Slide 14 : usage des RNN.', S(14)],
      ]),
      ...dl.quiz('c2-rnn', [
        [1, 'Quelle est l’équation du RNN vanilla du cours ?', [R`$h_t=\tanh(W_{hh}h_{t-1}+W_{xh}x_t)$`, R`$h_t=\sigma(W_{xh}x_t)$`, R`$h_t=\text{ReLU}(W_{hh}h_{t-1})$`, R`$h_t=W_{hh}h_{t-1}+W_{xh}x_t$`], 'Slide 19 : $h_t=f_W(h_{t-1},x_t)$ → $\\tanh(W_{hh}h_{t-1}+W_{xh}x_t)$.', S(19)],
        [2, 'Quelle activation le RNN vanilla utilise-t-il ?', ['tanh', 'Sigmoïde', 'ReLU', 'Softmax'], 'Les losanges des slides 15 et 19 contiennent « tanh ».', S(15)],
        [2, 'Que relie la matrice $W_{hh}$ ?', ['L’état caché précédent à l’état caché courant', 'L’entrée à l’état caché', 'L’état caché à la sortie', 'L’entrée à la sortie'], 'Flèche jaune $W_{hh}$ entre $h_{t-1}$ et $h_t$ (slide 19).', S(19)],
        [2, 'Les poids d’un RNN changent-ils d’un instant à l’autre ?', ['Non, la même cellule est réutilisée à chaque instant', 'Oui, un jeu de poids par instant', 'Seulement $W_{xh}$ change', 'Seulement pour les 24 premiers instants'], 'Le RNN déroulé répète la même cellule (poids partagés).', S(16)],
        [2, 'Sur la slide 16, que reçoit la deuxième cellule en plus de $x_t$ ?', ['La sortie de la première couche (h)', 'La sortie finale y', 'Le gradient', 'Rien d’autre'], '« First layer output » devient la « second input ».', S(16)],
        [3, 'Dans le rappel Python de la slide 18, quelle est la taille de W ?', ['(3, 4)', '(4, 3)', '(3, 1)', '(4, 4)'], 'W = np.random.randn(3, 4) : 3 entrées, 4 neurones cachés ; b = randn(4).', S(18)],
        [3, 'Dans la slide 18, combien de valeurs contient $b_1$ ?', ['4 (un par neurone caché)', '3', '1', '12'], '« b1 : one per neuron, 4 values » ; b2 : 1 value.', S(18)],
        [2, 'Dans l’entraînement de la slide 20, quel optimiseur est indiqué ?', ['SGD', 'Adam', 'RMSprop', 'Aucun'], 'Loss → SGD → S1 … Sn → vanish gradient problem.', S(20)],
        [2, 'Quel problème apparaît lors de l’entraînement du RNN sur la slide 20 ?', ['Le vanishing gradient', 'L’overfitting', 'Les neurones morts', 'L’explosion des données'], R`Slide 20 : en remontant à travers S1 … Sn, le gradient est multiplié à chaque pas et s’éteint.`, S(20)],
        [3, R`RNN scalaire : $W_{hh}=0{,}5$, $W_{xh}=1$, $h_0=0$, $x_1=1$. Que vaut $h_1$ ?`, [R`$\tanh(1)\approx0{,}762$`, R`$1$`, R`$0{,}5$`, R`$\sigma(1)\approx0{,}731$`], R`$h_1=\tanh(0{,}5\cdot0+1\cdot1)$.`, S(19)],
        [2, 'Que compare la loss de la slide 20 ?', ['Les prédictions T′25, T′26… aux vraies valeurs T25, T26…', 'Les entrées aux sorties', 'Les états cachés entre eux', 'Les poids aux biais'], 'T vs T′ → Loss.', S(20)],
      ]),
      ...dl.quiz('c2-vanish', [
        [1, 'Quelle chaîne résume le vanishing gradient (slide 22) ?', ['Petite dérivée → petit gradient → faible modification des poids', 'Grand gradient → poids instables → divergence', 'Petit jeu de données → overfitting', 'Neurone mort → sortie nulle'], R`Slide 22 : avec une dérivée d’activation petite, la correction des poids devient négligeable ; l’exploding est l’inverse.`, S(22)],
        [2, 'Pourquoi le gradient disparaît-il dans un RNN ?', ['Il est multiplié par plusieurs petits gradients', 'Il est divisé par la taille du batch', 'Le dropout le supprime', 'La softmax le normalise'], 'Slide 22 : « gradient multiplicated by several small gradients ».', S(22)],
        [2, 'Selon la slide 23, quand le vanishing gradient pose-t-il problème ?', ['Avec de grands réseaux de neurones', 'Avec de petits réseaux', 'Uniquement avec ReLU', 'Uniquement avec des CNN'], '« problem when using big neural network ».', S(23)],
        [2, 'Quelle est la valeur maximale de la dérivée de la sigmoïde ?', [R`$0{,}25$`, R`$0{,}5$`, R`$1$`, R`$0{,}1$`], 'Atteinte en 0 : σ(0)(1 − σ(0)) = 0,5 × 0,5.', S(25)],
        [2, 'Quelle est la valeur maximale de la dérivée de tanh (slide 23) ?', [R`$1$`, R`$0{,}25$`, R`$0{,}5$`, R`$2$`], 'La courbe violette culmine à 1,0 en 0.', S(23)],
        [3, 'Sur la slide 25, quelle fonction a une dérivée constante égale à 1 ?', [R`$g_{linear}$`, R`$g_{sigmoid}$`, R`$g_{tanh}$`, 'Aucune'], 'La droite rouge de la figure des dérivées.', S(25)],
        [3, 'Au mieux, par quel facteur un gradient est-il multiplié après 10 couches sigmoïdes ?', [R`$0{,}25^{10}\approx10^{-6}$`, R`$2{,}5$`, R`$0{,}25$`, R`$1$`], 'Un facteur ≤ 0,25 par couche.', S(22)],
        [2, 'Quelle solution la slide 26 propose-t-elle ?', ['Remplacer la cellule RNN par une cellule LSTM', 'Ajouter du dropout', 'Augmenter le taux d’apprentissage', 'Supprimer la tanh'], 'Le losange barré devient « LSTM ».', S(26)],
        [3, 'Que se passe-t-il pour une sigmoïde très saturée (|z| grand) ?', ['Sa dérivée est presque nulle : le gradient ne passe plus', 'Sa dérivée vaut 1', 'Sa sortie devient négative', 'Elle devient linéaire'], 'Aux extrémités, la courbe bleue de la dérivée tend vers 0 (slides 22, 24).', S(24)],
      ]),
      ...dl.quiz('c2-lstm', [
        [1, 'Comment le cours qualifie-t-il le LSTM face au vanishing gradient ?', ['Une solution partielle', 'Une solution complète', 'Une aggravation', 'Sans rapport'], 'Slide 28 : « Partial solution of vanish gradient problem ».', S(28)],
        [2, 'Sur quoi la solution LSTM est-elle fondée ?', ['Une mémoire', 'Le dropout', 'La convolution', 'L’attention'], '« Solution based on memory ».', S(28)],
        [2, 'Par rapport au RNN, le LSTM est :', ['Plus complexe', 'Plus simple', 'Identique', 'Sans paramètres'], '« More complex neural network ».', S(28)],
        [1, 'Quelle porte donne la capacité d’oublier une information ?', ['La forget gate', 'L’input gate', 'L’output gate', 'La reset gate'], R`Slide 29 : la forget gate (premier σ de la cellule) décide quelle part de l’état de cellule précédent garder.`, S(29)],
        [2, 'Que fait l’input gate ?', ['Ajouter une information d’entrée', 'Oublier une information', 'Produire la sortie', 'Normaliser l’entrée'], 'Slide 29 : « ability to add input information ».', S(29)],
        [2, 'Selon la slide 29, de quoi l’output gate tient-elle compte ?', ['De la forget gate et de l’input gate', 'Uniquement de l’entrée', 'Uniquement de la sortie précédente', 'Du gradient'], '« output considering Forget Gate and Input Gate ».', S(29)],
        [3, 'Dans quel ordre apparaissent les couches jaunes de la cellule LSTM ?', ['σ, σ, tanh, σ', 'tanh, σ, σ, σ', 'σ, tanh, σ, tanh', 'σ, σ, σ, tanh'], 'Forget (σ), input (σ et tanh), output (σ).', S(29)],
        [3, 'Pourquoi les portes du LSTM utilisent-elles une sigmoïde ?', ['Elle sort entre 0 (bloquer) et 1 (laisser passer)', 'Elle est centrée en zéro', 'Elle évite les neurones morts', 'Elle est linéaire'], 'Une porte dose l’information : 0 tout bloquer, 1 tout garder.', S(29)],
        [3, 'Dans la formulation standard, comment le nouvel état de cellule est-il obtenu ?', [R`$C_t=f_t\odot C_{t-1}+i_t\odot\tilde C_t$`, R`$C_t=\tanh(W_{hh}C_{t-1})$`, R`$C_t=o_t\odot h_{t-1}$`, R`$C_t=f_t+i_t$`], 'Oubli d’une partie de l’ancien état + ajout du candidat dosé par la porte d’entrée (Olah, 2015 ; slides 30-39 absentes du PDF).', S(40)],
        [2, 'Dans la légende de la slide 40, que représente un rectangle jaune ?', ['Une couche de réseau de neurones', 'Une opération point à point', 'Une concaténation', 'Une copie'], 'Neural Network Layer ; cercle = pointwise operation ; flèches = vector transfer, concatenate, copy.', S(40)],
        [3, 'Quelle phrase de la conclusion (slide 57) concerne le LSTM ?', ['Il ne sélectionne que l’information pertinente', 'Il est peu intensif en calcul', 'Il résout complètement le vanishing', 'Il ne considère pas l’information temporelle'], '« LSTM : select only pertinent information » et « partial solution of Vanish problem ».', S(57)],
      ]),
      ...dl.quiz('c2-tf', [
        [1, 'En quelle année les Transformers ont-ils été proposés ?', ['2017', '2012', '2014', '2020'], R`Slide 43 : 2017 (article « Attention is all you need »).`, S(43)],
        [1, 'Sur quel mécanisme les Transformers reposent-ils ?', ['L’attention', 'La convolution', 'La récurrence', 'Le pooling'], R`Slide 43 : l’attention identifie les relations entre tous les mots d’une phrase, même éloignés ; pas de récurrence ni de convolution.`, S(43)],
        [2, 'Quel avantage d’exécution la slide 43 souligne-t-elle ?', ['Exécution en parallèle : accélération', 'Moins de mémoire que tout autre modèle', 'Pas besoin d’entraînement', 'Une seule couche suffit'], '« Can be executed in parallel : acceleration ».', S(43)],
        [2, 'Lequel de ces modèles n’est PAS cité comme basé sur les Transformers ?', ['LeNet', 'GPT', 'BERT', 'LLaMA'], 'Slide 43 : GPT, BERT, LLAMA, ChatGPT. LeNet est un CNN.', S(43)],
        [2, 'Pour quelles modalités les Transformers ont-ils d’abord été proposés ?', ['Séquences et texte, puis adaptés à d’autres modalités', 'Images uniquement', 'Audio uniquement', 'Tableaux de données'], R`Slide 43 : séquences et texte d’abord ; ils ont ensuite été adaptés à l’image (Vision Transformers, cités au chapitre 1) et à d’autres données.`, S(43)],
        [2, 'Dans « The cat sitting on the roof meowed », quel mot est fortement lié à « cat » ?', ['meowed', 'roof', 'sitting', 'The'], 'Slide 44 : l’attention relie des mots même éloignés.', S(44)],
        [2, 'Quelles sont les 3 grandes étapes de la slide 45 ?', ['Embedding, Transformer Block, Output Prob.', 'Tokenization, Attention, Decoding', 'Encoder, Decoder, Softmax', 'Input, Hidden, Output'], R`Slide 45 : 1. Embedding, 2. Transformer Block, 3. Output Probabilities (chacune avec ses sous-étapes).`, S(45)],
        [3, 'Combien de sous-étapes contient le Transformer Block de la slide 45 ?', ['5', '4', '3', '2'], 'Q/K/V, multi-head splitting, masked self-attention, output & concat, MLP.', S(45)],
        [3, 'Quelles sont les sous-étapes de l’étape 3 (Output Prob.) ?', ['Final hidden state, linear projection, softmax', 'Tokenization, token embedding, softmax', 'Q/K/V, softmax, MLP', 'Concat, dropout, softmax'], 'Numérotées 3.1, « 1.2 », « 1.3 » sur la slide (coquille).', S(45)],
        [2, 'Dans la liste des 4 étapes (slide 44), que fait la 4e (Transformer layers) ?', ['Affiner les scores d’attention et la compréhension de la séquence à travers plusieurs couches', 'Découper le texte en tokens', 'Convertir les tokens en vecteurs', 'Calculer la perte'], R`Slide 44 : l’entrée traverse plusieurs couches qui affinent les scores d’attention ; la tokenisation et l’embedding sont les étapes 1 et 2.`, S(44)],
        [2, 'Selon la conclusion (slide 57), les Transformers sont :', ['Une nouvelle architecture pour les séquences, peu intensive', 'Très intensifs en calcul et sujets au vanishing', 'Une variante du LSTM', 'Réservés aux images'], '« Transformers : new DNN architecture for sequence & low intensive ».', S(57)],
        [2, 'Selon la conclusion, quel défaut ont les RNN ?', ['Très intensifs en calcul et sujets au vanishing gradient', 'Ils ignorent l’information temporelle', 'Ils ne peuvent pas traiter du texte', 'Ils n’ont pas de poids'], R`Slide 57 : « RNN networks : highly intensive in computation & Vanish Gradient » ; ils considèrent pourtant bien l’information temporelle.`, S(57)],
        [3, 'Lequel n’est PAS un cas d’usage des RNN listé slide 58 ?', ['Le tri de colis par bras robotisé', 'La maintenance prédictive', 'La prédiction du prix journalier de l’électricité', 'La reconnaissance d’actions en vidéosurveillance'], 'Énergie, industrie 4.0, vision et vidéosurveillance, analyse de texte.', S(58)],
        [2, 'Quel outil interactif le cours recommande-t-il pour les Transformers ?', ['Transformer Explainer (poloclub)', 'CNN Explainer', 'TensorFlow Playground', 'Netron'], 'https://poloclub.github.io/transformer-explainer/ (slide 56).', S(56)],
      ]),
      ...dl.quiz('c2-embed', [
        [1, 'Qu’est-ce que la tokenisation ?', ['Diviser l’entrée en petites unités appelées tokens', 'Convertir les tokens en probabilités', 'Encoder la position', 'Masquer le futur'], R`Slide 46 : première sous-étape (1.1) ; les tokens sont ensuite convertis en vecteurs (1.2).`, S(46)],
        [2, 'Quel exemple de fragmentation le cours donne-t-il ?', ['« directly » → « direct » + « ly »', '« running » → « run » + « ning »', '« unhappy » → « un » + « happy »', '« cats » → « cat » + « s »'], R`Slide 46 : un token peut être un mot complet (« directly ») ou des fragments (« direct » + « ly »).`, S(46)],
        [2, 'Qu’utilisent les versions modernes de GPT et BERT ?', ['Des fragments de mots', 'Des mots complets uniquement', 'Des caractères uniquement', 'Des phrases entières'], R`Slide 46 : des fragments de mots (sous-mots), ce qui permet de représenter des mots rares avec un vocabulaire limité.`, S(46)],
        [2, 'Quelle est la dimension des embeddings de GPT-2 small ?', ['768', '1024', '512', '3072'], R`Slide 47 : 768 ; 1024 pour GPT-2 medium et BERT-large ; 3072 est la couche intermédiaire du MLP.`, S(47)],
        [2, 'Quels modèles ont des embeddings de dimension 1024 selon la slide 47 ?', ['GPT-2 medium et BERT-large', 'GPT-2 small et BERT-base', 'GPT-3 et LLaMA', 'GPT-2 small uniquement'], R`Slide 47 : 1024 pour GPT-2 medium et BERT-large ; GPT-2 small utilise 768.`, S(47)],
        [2, 'À quoi sert l’encodage positionnel ?', ['À encoder la position de chaque token pour tenir compte de l’ordre', 'À encoder le sens du token', 'À masquer les tokens futurs', 'À réduire la dimension'], R`Slide 48 : l’attention seule ne voit pas l’ordre ; le PE apporte la position (« information order »).`, S(48)],
        [3, 'Que dit la slide 48 de deux tokens proches dans la séquence ?', ['Leurs encodages positionnels sont proches aussi', 'Leurs embeddings sont identiques', 'Leur attention est nulle', 'Ils sont fusionnés en un seul token'], '« If two tokens are close, their PE will be close also ».', S(48)],
        [2, 'Comment obtient-on l’embedding final ?', ['Token embedding + positional embedding (somme)', 'Concaténation du token et de la position', 'Produit du token et de la position', 'Uniquement le positional encoding'], 'Slide 49 : « Final Embedding = Token + Positional Embedding ».', S(49)],
        [3, 'Dans la figure des slides 46-49, comment « empowers » est-il tokenisé ?', ['« em » + « powers »', '« empower » + « s »', '« empowers » (un seul token)', '« emp » + « owers »'], 'Tokens : Data, visualization, em, powers, users, to.', S(46)],
        [3, 'Combien de tokens contient le prompt « Data visualization empowers users to » dans la figure ?', ['6', '5', '4', '7'], 'Data, visualization, em, powers, users, to : d’où la matrice (6, 768) de la slide 50.', S(50)],
      ]),
      ...dl.quiz('c2-attn', [
        [1, 'Que représente la Query (Q) ?', ['Le vecteur qui demande quelle information un token cherche', 'Ce qu’un token offre', 'L’information effectivement partagée', 'La position du token'], R`Slide 50 : la requête « pose la question » ; elle est comparée aux clés des autres tokens.`, S(50)],
        [1, 'Que représente la Key (K) ?', ['Ce qu’un token offre comme information', 'Ce qu’un token cherche', 'L’information partagée', 'Le masque'], R`Slide 50 : la clé « annonce » ce que le token peut apporter ; elle est comparée aux requêtes.`, S(50)],
        [1, 'Que représente la Value (V) ?', ['L’information effectivement partagée', 'Ce qu’un token cherche', 'Ce qu’un token offre', 'Le score d’attention'], R`Slide 50 : la valeur est ce qui est transmis, pondéré par les scores d’attention (étape 2.4).`, S(50)],
        [2, 'Quelle est la taille de la matrice de poids Q·K·V de la slide 50 ?', ['(768, 2304)', '(2304, 768)', '(768, 768)', '(6, 2304)'], '(6, 768) × (768, 2304) + (2304) = (6, 2304).', S(50)],
        [3, 'Pourquoi 2304 dans la slide 50 ?', ['2304 = 3 × 768 : Q, K et V côte à côte', '2304 = 12 × 192 têtes', '2304 = 768 + 1536 tokens', '2304 = 48²'], 'Une seule multiplication produit les trois matrices.', S(50)],
        [2, 'Combien de têtes d’attention a GPT-2 small ?', ['12', '8', '16', '6'], 'Slides 51 et 53.', S(51)],
        [3, 'Quelle dimension par tête pour GPT-2 small ?', ['64', '768', '12', '256'], R`768 / 12 = 64 : Q, K, V sont découpés en 12 têtes de 64 dimensions (slide 51).`, S(51)],
        [2, 'Pourquoi plusieurs têtes ?', ['Chacune apprend un type de relation différent (grammaire, sens…) en parallèle', 'Pour réduire le nombre de paramètres à zéro', 'Pour remplacer le MLP', 'Pour traiter plusieurs phrases à la fois'], R`Slide 51 : chaque tête a ses propres Q, K, V et se spécialise (grammaire, sens…) ; elles travaillent en parallèle.`, S(51)],
        [2, 'À quoi sert le masque de la masked self-attention ?', ['Empêcher l’accès aux tokens futurs', 'Empêcher l’accès aux tokens passés', 'Supprimer les mots fréquents', 'Masquer les poids'], 'Slide 52 : « prevent from access to future tokens ».', S(52)],
        [3, 'La slide 52 écrit « Dot Product : Q*V ». Quel produit donne réellement la matrice des scores ?', [R`$Q\cdot K^T$`, R`$Q\cdot V$`, R`$K\cdot V^T$`, R`$V\cdot V^T$`], 'Requêtes contre clés ; V sert à l’étape 2.4 (scores × V). Coquille de la slide.', S(52)],
        [3, 'Dans l’attention standard, par quoi divise-t-on les scores (« scaling ») ?', [R`$\sqrt{d_k}$ (8 pour des têtes de 64)`, R`$d_k$`, R`Le nombre de têtes`, R`La longueur de la séquence`], R`$\text{softmax}(QK^T/\sqrt{d_k})V$ : sans scaling, les scores deviennent trop grands et la softmax sature.`, S(52)],
        [2, 'Dans quel ordre la slide 52 présente-t-elle les opérations de la masked self-attention ?', ['Produit scalaire, scaling + masque, softmax + dropout', 'Softmax, produit scalaire, masque', 'Masque, dropout, produit scalaire', 'Scaling, softmax, produit scalaire'], 'Dot product → Scaling · Mask → Softmax · Dropout.', S(52)],
        [2, 'À quoi sert le dropout de l’étape 2.3 ?', ['Régulariser les probabilités d’attention', 'Masquer le futur', 'Réduire la dimension', 'Choisir le mot suivant'], '« Softmax-Dropout : regularize (dropout) probabilities (softmax) ».', S(52)],
        [2, 'Comment obtient-on la sortie d’une tête (étape 2.4) ?', ['Scores d’attention masqués × Value', 'Query × Key', 'Embedding + position', 'Logits ÷ température'], R`Slide 53 : les scores d’attention masqués (après softmax) pondèrent les vecteurs Value.`, S(53)],
        [2, 'Que fait-on des sorties des 12 têtes ?', ['On les concatène puis on applique une projection linéaire', 'On en fait la moyenne', 'On garde la meilleure', 'On les additionne puis softmax'], R`Slide 53 : concaténation des 12 sorties de 64 dimensions (768 au total), puis projection linéaire.`, S(53)],
        [3, 'Sur la figure de la slide 52, dans quel intervalle sont les scores après « scaling · mask » ?', ['De −3,0 à 3,0', 'De −25,3 à 7,4', 'De −1,0 à 1,0', 'De 0 à 1'], 'Dot product : −25,3 à 7,4 ; scaling · mask : −3,0 à 3,0 ; softmax · dropout : −1,0 à 1,0 (échelle de couleur).', S(52)],
        [3, 'Que donne la formule de la slide 50 pour $QKV_{ij}$ ?', [R`$\left(\sum_{d=1}^{768}\text{Embedding}_{i,d}\cdot\text{Weights}_{d,j}\right)+\text{Bias}_j$`, R`$\sum_{d}\text{Embedding}_{d,i}+\text{Bias}_i$`, R`$\text{softmax}(\text{Embedding}_i)$`, R`$\text{Embedding}_{i,j}\cdot\text{Bias}_j$`], 'Produit matriciel ligne i (token) × colonne j, plus le biais de la colonne.', S(50)],
      ]),
      ...dl.quiz('c2-out', [
        [2, 'Vers quelle dimension la 1re couche du MLP du bloc projette-t-elle ?', ['3072', '768', '378', '2304'], 'Slide 54 : 1st layer → 3072.', S(54)],
        [2, 'Pourquoi le MLP passe-t-il par une dimension plus grande ?', ['Pour capter des motifs plus riches et complexes', 'Pour réduire le temps de calcul', 'Pour masquer le futur', 'Pour normaliser les activations'], R`Slide 54 : la 1re couche passe en haute dimension (3072) pour représenter des motifs plus riches, la 2e revient à la taille d’origine.`, S(54)],
        [3, 'La slide 54 écrit « 378 → 3072 ». Pour GPT-2 small, quelle est la vraie dimension d’origine ?', ['768', '378', '1024', '512'], 'La dimension des embeddings (slides 47 et 50) ; 3072 = 4 × 768.', S(54)],
        [2, 'Que fait la 2e couche du MLP ?', ['Revenir à la taille d’origine', 'Agrandir encore la dimension', 'Calculer la softmax', 'Concaténer les têtes'], 'Slide 54 : « back to the original size ».', S(54)],
        [2, 'Que convertit la softmax de l’étape 3 ?', ['Les logits en probabilités', 'Les tokens en vecteurs', 'Les positions en embeddings', 'Les scores en masques'], R`Slide 55 : chaque token du vocabulaire a un logit ; la softmax les transforme en probabilités d’être le mot suivant.`, S(55)],
        [2, 'Quelle température utilise l’exemple de la slide 55 ?', ['0,8', '1,0', '0,5', '2,0'], 'Temperature 0.8, Sampling Top-k, k5.', S(55)],
        [2, 'Quel échantillonnage l’exemple de la slide 55 utilise-t-il ?', ['Top-k avec k = 5', 'Top-p avec p = 0,9', 'Glouton (argmax)', 'Beam search'], R`Slide 55 : top-k avec k = 5 (option top-p non cochée), température 0,8.`, S(55)],
        [3, 'Le logit de « visualize » est −135,91. Que vaut-il après mise à l’échelle (T = 0,8) ?', [R`$-169{,}89$`, R`$-108{,}73$`, R`$-135{,}11$`, R`$-136{,}71$`], R`$-135{,}91/0{,}8=-169{,}89$.`, S(55)],
        [3, 'Quelle probabilité reçoit « visualize » ?', ['54,67 %', '20,87 %', '100 %', '12,09 %'], 'Puis create 20,87 %, see 12,09 %, make 6,26 %, easily 6,11 %.', S(55)],
        [3, 'Que devient le logit de « quickly » dans l’exemple (hors top-5) ?', [R`$-\infty$ (probabilité 0)`, R`$0$`, R`$-172{,}15$ (probabilité faible mais non nulle)`, R`Il est inchangé`], 'Top-k met les autres tokens à −∞ avant la softmax.', S(55)],
        [2, 'Comment s’appelle la valeur associée à chaque token avant la softmax ?', ['Le logit (écrit « dogit » sur la slide)', 'La query', 'Le positional encoding', 'Le gradient'], 'Slide 55, coquille « dogit ».', S(55)],
        [3, 'Que produit une température inférieure à 1 ?', ['Une distribution plus concentrée sur les tokens les plus probables', 'Une distribution plus uniforme', 'Aucun changement', 'Des probabilités négatives'], 'Diviser par T < 1 creuse les écarts entre logits.', S(55)],
        [2, 'Que fait la « couche de sortie » décrite slide 54 ?', ['Elle projette chaque représentation de token d’un espace vers un autre', 'Elle tokenise le texte', 'Elle calcule Q, K, V', 'Elle applique le masque'], '« Output layer : maps each token representation from one space to another ».', S(54)],
      ]),
    ],

    gens: {
      'c2-seq': [g.windows],
      'c2-vanish': [g.sigder, g.vanish],
      'c2-attn': [g.heads],
      'c2-out': [g.temp, g.softmax],
    },
  });
})();
