// Ce que le prof dit à l'oral sur les slides qui n'ont presque pas de texte (figures, schémas, captures d'outils).
// Reconstitué à partir de ce que chaque figure montre et des notions qu'elle illustre ; signalé comme tel dans les fiches
// (bloc « Ce que le prof explique à l'oral ») et dans la source des QCM (« figure » quand l'information est lisible sur la slide,
// « commentaire » quand c'est l'explication attendue autour de la figure).
// Chargé après les chapitres : ajoute une notion (types de réseaux, slides 22-24), complète les fiches, ajoute cartes et QCM.
(function () {
  const R = String.raw, dl = COURSE.dl, C = COURSE;
  const TAGS = { def: 'Définition', why: 'Pourquoi', decide: 'Que décider', read: 'Lire', trap: 'Piège', link: 'Relier', num: 'Chiffre' };
  const oral = h => `<div class="oral"><span class="lbl">Ce que le prof explique à l’oral (reconstitué à partir des figures)</span>${h}</div>`;
  const F = (ch, n) => `Ch. ${ch}, slide ${n} (figure)`;
  const K = (ch, n) => `Ch. ${ch}, slide ${n} (commentaire du cours)`;
  const qn = {};

  // Nouvelle notion insérée dans un chapitre, après une notion donnée
  function addSection(chId, afterId, s) {
    const ch = C.chapter(chId), i = ch.sections.indexOf(afterId) + 1;
    ch.sections.splice(i, 0, s.id);
    C.order.splice(C.order.indexOf(afterId) + 1, 0, s.id);
    C.sections[s.id] = { ...s, ch: chId };
    ch.sections.forEach((id, k) => { C.sections[id].num = k + 1; });
  }
  // Complète une notion : bloc oral dans la fiche (avant les pièges), cartes, QCM [niveau, q, opts, expl, src], générateurs
  function extend(sec, { html, cards = [], quiz = [], gens = [] }) {
    const s = C.sections[sec], ch = s.ch;
    if (html) { const block = oral(html); s.fiche = s.fiche.includes('<div class="traps">') ? s.fiche.replace('<div class="traps">', block + '<div class="traps">') : s.fiche + block; }
    const n = {};
    cards.forEach(([type, q, a]) => { n[type] = (n[type] || 0) + 1; C.cards.push({ id: `${sec}:o${type}${n[type]}`, sec, q: `<span class="tag ${type}">${TAGS[type]}</span>${q}`, a }); });
    quiz.forEach(([lvl, q, opts, expl, src]) => { qn[ch] = (qn[ch] || 0) + 1; C.quiz.push({ id: `${ch}:o${qn[ch]}`, sec, q, opts, a: 0, expl, lvl, src }); });
    if (gens.length) C.gens[sec] = (C.gens[sec] || []).concat(gens);
  }

  // =====================================================================
  // NOUVELLE NOTION : les types de réseaux profonds (slides 22-24, que des figures)
  // =====================================================================
  addSection('c1', 'c1-boucle', {
    id: 'c1-types', title: 'Les types de réseaux profonds', slides: '22-24',
    summary: 'Le cours passe en revue les grandes familles : ANN, MLP, CNN, RNN (cellule LSTM), GAN, autoencodeurs, Transformers, Vision Transformers, LLM (tableau GPT-1 à GPT-4o) et VLM ; chacune répond à un type de données ou de tâche.',
    fiche: R`
${dl.why(R`<p>Les slides 22 à 24 ne contiennent que des schémas : le prof les commente un par un pour situer chaque architecture (ce qu’elle prend en entrée, ce qu’elle produit, à quoi elle sert). Le reste du cours approfondit le MLP, le CNN, le RNN/LSTM et le Transformer.</p>`)}
${dl.table(['Famille', 'Ce que montre la figure', 'À quoi ça sert'], [
  ['<b>ANN</b>', 'Neurones en couches entièrement connectées (réseau de base)', 'Le cadre général : neurones artificiels reliés par des poids'],
  ['<b>MLP</b>', 'Entrées $x_1\\dots x_n$, plusieurs couches cachées, sorties (Outputs)', 'Données tabulaires, régression, classification'],
  ['<b>CNN</b> (LeCun et al., 1998)', 'Image → Convolution + non-linéarité → Pooling → Convolution + non-linéarité → Pooling → Flatten → Fully connected ; « Feature learning » puis « Classification »', 'Images : classification, détection'],
  ['<b>RNN</b>', 'Une cellule LSTM (σ, σ, tanh, σ)', 'Séquences, séries temporelles, texte'],
  ['<b>GAN</b>', 'Random input → Generator → Sample ; Real images → Sample ; les deux vont au Discriminator ; Discriminator loss et Generator loss', 'Générer des données réalistes (images…)'],
  ['<b>Autoencodeurs</b>', 'Input layer → Encoder → Internal representation (coding) → Decoder → Output layer', 'Compression, débruitage, détection d’anomalies'],
  ['<b>Transformers</b>', 'Encodeur (self-attention) sur « Le chat mange la souris », décodeur (masked self-attention) sur « The cat eats the mouse », reliés par la cross-attention', 'Traduction, texte, puis toutes les séquences'],
  ['<b>Vision Transformers</b> (ViT)', 'Image découpée en patches → Linear projection of flattened patches → Patch + Position embedding (+ extra learnable [class] embedding, position 0) → Transformer Encoder → MLP Head → Class (Bird, Ball, Car…)', 'Classification d’images par attention'],
  ['<b>LLM</b>', 'Tableau GPT-1 à GPT-4o', 'Modèles de langage génératifs'],
  ['<b>VLM</b>', 'Images + textes → recherche (détection d’objets, tokenisation, encodeur de fusion, embeddings multimodaux, matching image-texte) → évaluation', 'Relier image et texte'],
])}
<h4>Le tableau des LLM (slide 24)</h4>
${dl.table(['Modèle', 'Paramètres', 'Couches de décodeur', 'Longueur de contexte', 'Taille de la couche cachée'], [
  ['GPT-1 (2018)', '117 millions', '12', '512', '768'],
  ['GPT-2 (2019)', '1,5 milliard', '48', '1 024', '1 600'],
  ['GPT-3 (2020)', '175 milliards', '96', '2 048', '12 288'],
  ['GPT-4 (2023)', '1,76 billion', '120', '8 192', '20 480'],
  ['GPT-4o (2024)', '~ 1,8 billion', '128', '128 000', '~ 49 152'],
])}
<p class="small muted">Données indicatives (documentation OpenAI, mise à jour mai 2024) : pour GPT-4 et GPT-4o, ce sont des estimations non officielles.</p>
${dl.slide(R`<p>Le tableau est en français : « billion » y vaut $10^{12}$ (mille milliards). GPT-4 aurait donc environ <b>1 760 milliards</b> de paramètres, dix fois plus que GPT-3 (175 milliards). Ne pas lire « billion » à l’anglaise ($10^9$), sinon GPT-4 aurait moins de paramètres que GPT-3. Les lignes GPT-2 du tableau (1,5 milliard, 48 couches, 1 600) décrivent le plus grand GPT-2 (XL) ; le GPT-2 « small » du chapitre 2 a 768 dimensions et 12 couches.</p>`)}
${oral(R`<p><b>GAN</b> : deux réseaux en compétition. Le générateur part d’un bruit aléatoire et fabrique un faux échantillon ; le discriminateur reçoit des vrais et des faux et doit dire lequel est vrai. Le générateur apprend à tromper le discriminateur (generator loss), le discriminateur apprend à ne pas se faire tromper (discriminator loss). À la fin, le générateur produit des images réalistes.</p>
<p><b>Autoencodeur</b> : en forme de sablier. L’encodeur compresse l’entrée en une représentation interne plus petite (le code, au milieu), le décodeur la reconstruit ; on entraîne à reproduire l’entrée en sortie. C’est de l’apprentissage <b>non supervisé</b> : pas besoin d’étiquettes. Le code sert de résumé des données (réduction de dimension) ; une reconstruction ratée signale une anomalie.</p>
<p><b>Transformer de la slide 23</b> : la version d’origine (2017) pour la traduction, avec un <b>encodeur</b> qui lit la phrase source en entier (self-attention, chaque mot regarde tous les autres) et un <b>décodeur</b> qui produit la traduction mot par mot (masked self-attention : il ne voit pas les mots futurs) en consultant l’encodeur par la <b>cross-attention</b>. GPT, vu au chapitre 2, ne garde que le décodeur.</p>
<p><b>ViT</b> : on traite une image comme une phrase. On la découpe en petits carrés (patches), chaque patch aplati devient un vecteur (projection linéaire), on ajoute la position, plus un token spécial [class] dont la sortie sert à classer via une tête MLP.</p>
<p><b>LLM</b> : en six ans, on passe de 117 millions à plus de mille milliards de paramètres, de 12 à 128 couches, et le contexte (le nombre de tokens que le modèle peut lire d’un coup) passe de 512 à 128 000.</p>
<p><b>VLM</b> (exemple « Un cheval dans l’herbe ») : l’image et le texte sont encodés, fusionnés dans un espace commun (embeddings multimodaux), et le modèle mesure la correspondance image-texte : le cheval dans l’herbe obtient 0,99 (✓), un cheval brun dans un autre décor 0,15 et un zèbre 0,01 (✗).</p>`)}
${dl.traps([R`L’autoencodeur est non supervisé (il reconstruit son entrée) ; le GAN aussi n’a pas besoin d’étiquettes de classe.`, R`Dans un GAN, c’est le générateur qui part du bruit aléatoire, pas le discriminateur.`, R`Le ViT n’utilise pas de convolution : il découpe l’image en patches et utilise l’attention.`, R`« Billion » en français = $10^{12}$.`, R`La cross-attention relie décodeur et encodeur ; la masked self-attention est dans le décodeur.`])}
${dl.recap([R`ANN, MLP, CNN, RNN, GAN, autoencodeur, Transformer, ViT, LLM, VLM.`, R`GPT-1 117 M / 12 couches / 512 → GPT-4o ~1,8 billion / 128 couches / 128 000.`, R`GAN = générateur contre discriminateur ; autoencodeur = encodeur, code, décodeur.`])}`,
  });
  extend('c1-types', {
    cards: [
      ['def', 'Les deux réseaux d’un GAN et leurs rôles.', 'Le générateur fabrique des faux à partir d’un bruit aléatoire ; le discriminateur distingue vrais et faux. Chacun a sa perte (generator loss, discriminator loss).'],
      ['def', 'Structure d’un autoencodeur.', 'Couche d’entrée → encodeur → représentation interne (code) → décodeur → couche de sortie, entraîné à reconstruire l’entrée.'],
      ['why', 'Pourquoi le cours montre-t-il un Transformer encodeur-décodeur sur une phrase française et anglaise ?', 'C’est la version d’origine, pour la traduction : l’encodeur lit « Le chat mange la souris », le décodeur produit « The cat eats the mouse » en consultant l’encodeur (cross-attention).'],
      ['num', 'Tableau LLM : paramètres, couches, contexte de GPT-1, GPT-3 et GPT-4o.', 'GPT-1 : 117 M, 12, 512. GPT-3 : 175 milliards, 96, 2 048. GPT-4o : ~1,8 billion, 128, 128 000.'],
      ['trap', '« GPT-4 : 1,76 billion » : plus ou moins que GPT-3 ?', 'Plus : en français, un billion = 10¹², soit environ 1 760 milliards, contre 175 milliards pour GPT-3.'],
      ['def', 'Comment un Vision Transformer traite-t-il une image ?', 'Découpage en patches, projection linéaire des patches aplatis, ajout de la position et d’un token [class], Transformer Encoder, tête MLP qui donne la classe.'],
    ],
    quiz: [
      [1, 'Dans un GAN, de quoi part le générateur ?', ['D’un bruit aléatoire (random input)', 'D’images réelles', 'De la sortie du discriminateur', 'D’un texte'], 'Slide 23 : Random input → Generator → Sample. Les images réelles vont directement au discriminateur.', F(1, 23)],
      [2, 'Que doit faire le discriminateur d’un GAN ?', ['Distinguer les échantillons réels des faux produits par le générateur', 'Générer des images', 'Compresser les images', 'Traduire un texte'], 'Il reçoit des Real images et des Samples du générateur ; sa perte mesure ses erreurs de jugement.', K(1, 23)],
      [2, 'Combien de fonctions de perte apparaissent sur le schéma du GAN ?', ['Deux : discriminator loss et generator loss', 'Une seule', 'Trois', 'Aucune'], 'Les deux réseaux s’entraînent en compétition, chacun avec sa perte.', F(1, 23)],
      [1, 'Comment s’appelle la partie centrale (la plus étroite) d’un autoencodeur ?', ['La représentation interne (coding)', 'Le discriminateur', 'La tête MLP', 'Le pooling'], 'Slide 23 : Input layer, Encoder, Internal representation (coding), Decoder, Output layer.', F(1, 23)],
      [2, 'Sur quoi un autoencodeur est-il entraîné ?', ['À reconstruire son entrée en sortie', 'À prédire une classe étiquetée', 'À tromper un discriminateur', 'À prédire le mot suivant'], 'Pas besoin d’étiquettes : la cible est l’entrée elle-même (apprentissage non supervisé).', K(1, 23)],
      [3, 'À quoi peut servir l’erreur de reconstruction d’un autoencodeur ?', ['Détecter des anomalies (une donnée inhabituelle est mal reconstruite)', 'Calculer l’accuracy', 'Choisir le taux d’apprentissage', 'Masquer les tokens futurs'], 'Un autoencodeur apprend les données normales ; une entrée atypique donne une grosse erreur.', K(1, 23)],
      [2, 'Dans le Transformer de la slide 23, que relie la cross-attention ?', ['Le décodeur à l’encodeur', 'Deux têtes du même encodeur', 'Les patches d’une image', 'Le générateur et le discriminateur'], 'L’encodeur lit « Le chat mange la souris » ; le décodeur, qui écrit « The cat eats the mouse », le consulte par cross-attention.', F(1, 23)],
      [2, 'Dans ce même schéma, où se trouve la masked self-attention ?', ['Dans le décodeur', 'Dans l’encodeur', 'Dans le discriminateur', 'Dans la tête MLP du ViT'], 'Le décodeur génère mot par mot : il ne doit pas voir les mots futurs.', F(1, 23)],
      [3, 'Quelle tâche le Transformer de la slide 23 illustre-t-il ?', ['La traduction français → anglais', 'La classification d’images', 'La génération d’images', 'La prévision de séries temporelles'], '« Le chat mange la souris » → « The cat eats the mouse ».', F(1, 23)],
      [2, 'Comment un Vision Transformer découpe-t-il l’image ?', ['En patches (petits carrés) aplatis puis projetés linéairement', 'En pixels individuels', 'Par convolution 3×3', 'En lignes de pixels'], 'Slide 23 : Linear Projection of Flattened Patches, puis Patch + Position Embedding.', F(1, 23)],
      [3, 'Quel token supplémentaire le ViT ajoute-t-il, et à quoi sert-il ?', ['Un token [class] appris, dont la sortie passe dans la tête MLP pour donner la classe', 'Un token de fin de phrase', 'Un token de masque', 'Un token de padding'], '« Extra learnable [class] embedding », position 0, puis MLP Head → Class (Bird, Ball, Car…).', F(1, 23)],
      [2, 'Combien de paramètres le tableau de la slide 24 donne-t-il pour GPT-1 ?', ['117 millions', '1,5 milliard', '175 milliards', '12 millions'], 'GPT-1 (2018) : 117 millions, 12 couches, contexte 512, couche cachée 768.', F(1, 24)],
      [2, 'Combien de paramètres pour GPT-3 selon la slide 24 ?', ['175 milliards', '1,5 milliard', '1,76 billion', '117 millions'], 'GPT-3 (2020) : 175 milliards, 96 couches, contexte 2 048, couche cachée 12 288.', F(1, 24)],
      [3, 'Quelle est la longueur de contexte de GPT-4o selon le tableau ?', ['128 000', '8 192', '2 048', '1 024'], 'GPT-4o (2024) : 128 couches, contexte 128 000, couche cachée ~49 152.', F(1, 24)],
      [3, 'Combien de couches de décodeur pour GPT-3 ?', ['96', '48', '120', '12'], 'GPT-1 12, GPT-2 48, GPT-3 96, GPT-4 120, GPT-4o 128.', F(1, 24)],
      [3, 'Le tableau annonce « 1,76 billion » de paramètres pour GPT-4. Combien cela fait-il ?', [R`Environ $1{,}76\times10^{12}$ (1 760 milliards)`, R`Environ $1{,}76\times10^{9}$`, R`176 millions`, R`17,6 milliards`], 'En français, un billion vaut mille milliards ; c’est cohérent avec la croissance (GPT-3 : 175 milliards).', F(1, 24)],
      [2, 'Quelle est la taille de la couche cachée de GPT-1 ?', ['768', '1 600', '12 288', '512'], '768, comme GPT-2 small au chapitre 2 ; 512 est la longueur de contexte.', F(1, 24)],
      [3, 'Dans l’exemple VLM de la slide 24, quel score reçoit l’image qui correspond au texte « Un cheval dans l’herbe » ?', ['0,99', '0,15', '0,01', '0,50'], 'Évaluation : cheval dans l’herbe 0,99 ✓ ; cheval brun 0,15 ✗ ; zèbre 0,01 ✗.', F(1, 24)],
      [2, 'Que fait un VLM selon le schéma de la slide 24 ?', ['Il encode image et texte, les fusionne en embeddings multimodaux et mesure leur correspondance', 'Il génère du son', 'Il classe des séries temporelles', 'Il compresse une image sans texte'], 'Données d’entrée images + textes → détection d’objets, tokenisation, encodeur de fusion → matching image-texte → évaluation.', F(1, 24)],
      [2, 'Dans le schéma CNN de la slide 22, quelle partie s’appelle « Feature learning » ?', ['Les blocs convolution + non-linéarité et pooling', 'Le flatten et le fully connected', 'L’image d’entrée seule', 'La softmax'], 'Feature learning = convolutions et poolings ; Classification = flatten + couches entièrement connectées.', F(1, 22)],
      [1, 'Quelle cellule représente le RNN sur la slide 22 ?', ['Une cellule LSTM', 'Un perceptron simple', 'Un filtre de convolution', 'Un bloc d’attention'], 'On y voit les portes σ, σ, tanh, σ du LSTM, détaillé au chapitre 2.', F(1, 22)],
    ],
  });

  // =====================================================================
  // CHAPITRE 1, PREMIÈRE PARTIE
  // =====================================================================
  extend('c1-intro', {
    html: R`<p><b>Pourquoi le deep learning ?</b> En machine learning classique, un humain choisit les caractéristiques à donner au modèle (couleur moyenne, contours…). En deep learning, le réseau <b>apprend lui-même les caractéristiques</b> à partir des données brutes : les premières couches détectent des motifs simples (bords), les suivantes des formes, les dernières des objets. C’est ce que « profond » apporte : une hiérarchie de représentations.</p>
<p><b>Les trois apprentissages</b> de la slide 5 : supervisé (données étiquetées, comme feu/forêt/fumée), non supervisé (pas d’étiquettes : regrouper, compresser), par renforcement (un agent agit et reçoit des récompenses, cadre des processus de décision markoviens).</p>
<p><b>L’exemple feu/forêt/fumée</b> (slides 7-8) : c’est une classification supervisée à 3 classes. Les trois pourcentages somment à 100 % (sortie softmax). Avant entraînement, les poids sont aléatoires : la réponse 30/30/40 est presque au hasard (et fausse). L’entraînement répète forward et backward sur les données étiquetées jusqu’à une réponse nette et juste (100/0/0).</p>`,
    cards: [['why', 'Qu’apporte le deep learning par rapport au machine learning classique ?', 'Il apprend lui-même les caractéristiques à partir des données brutes (bords, puis formes, puis objets), au lieu de caractéristiques choisies à la main.']],
    quiz: [
      [2, 'Quel est l’apport principal du deep learning par rapport au machine learning classique, tel que le cours l’introduit ?', ['Le réseau apprend lui-même les caractéristiques à partir des données brutes', 'Il n’a pas besoin de données', 'Il n’utilise pas de poids', 'Il remplace l’entraînement par des règles écrites'], 'Les couches successives construisent des représentations de plus en plus abstraites (bords, formes, objets).', K(1, 6)],
      [2, 'De quel type d’apprentissage relève l’exemple feu/forêt/fumée ?', ['Apprentissage supervisé (classification à 3 classes)', 'Apprentissage non supervisé', 'Apprentissage par renforcement', 'Régression'], 'Les images sont étiquetées (rouge, vert, gris) et le modèle prédit une classe parmi trois.', K(1, 7)],
      [2, 'Pourquoi les trois pourcentages de l’exemple somment-ils à 100 % ?', ['La sortie est une softmax : des probabilités sur les 3 classes', 'C’est une coïncidence', 'Chaque classe vaut un tiers', 'L’accuracy est de 100 %'], 'Une probabilité par classe, de somme 1 (30 + 30 + 40 ; 100 + 0 + 0).', K(1, 7)],
      [3, 'Pourquoi le modèle non entraîné répond-il 30 % / 30 % / 40 % ?', ['Ses poids sont encore aléatoires : la réponse est presque au hasard', 'Il a appris que la fumée est rare', 'Il a déjà convergé', 'La softmax est désactivée'], 'Initialisation aléatoire → sortie proche de l’uniforme ; l’entraînement la rend nette.', K(1, 7)],
      [2, 'Qu’est-ce qui caractérise l’apprentissage par renforcement ?', ['Un agent agit dans un environnement et reçoit des récompenses', 'Des données toutes étiquetées', 'L’absence totale de retour', 'La reconstruction de l’entrée'], 'Slide 5 : renforcement, avec les processus de décision markoviens et le deep RL.', K(1, 5)],
    ],
  });

  extend('c1-perceptron', {
    html: R`<p><b>Ce que calcule un perceptron, géométriquement</b> : l’équation $w_1x_1+w_2x_2+b=0$ est une <b>droite</b> dans le plan des entrées (un hyperplan en dimension plus grande). L’échelon répond 1 d’un côté, 0 de l’autre : le perceptron est un <b>séparateur linéaire</b>. Les poids règlent l’orientation de la droite (et l’importance de chaque entrée), le biais la décale.</p>
<p><b>Sa limite</b> : il ne peut pas séparer des données qui ne le sont pas par une droite. L’exemple classique est le XOR (vrai si une seule des deux entrées vaut 1) : aucune droite ne sépare les deux cas. Il faut empiler des couches : c’est le MLP.</p>
<p>Le perceptron date de Rosenblatt (1958) ; la rétropropagation qui permet d’entraîner les MLP, de 1986.</p>`,
    cards: [['trap', 'Un perceptron seul peut-il apprendre le XOR ?', 'Non : le XOR n’est pas linéairement séparable ; il faut au moins une couche cachée (MLP).']],
    quiz: [
      [2, 'Quelle frontière de décision un perceptron à deux entrées trace-t-il ?', ['Une droite', 'Un cercle', 'Une courbe quelconque', 'Aucune frontière'], R`$w_1x_1+w_2x_2+b=0$ est une droite : le perceptron est un séparateur linéaire.`, K(1, 10)],
      [3, 'Pourquoi un perceptron seul ne peut-il pas apprendre le XOR ?', ['Les deux classes du XOR ne sont pas séparables par une droite', 'Il n’a pas de biais', 'Le XOR a trois entrées', 'La sigmoïde l’en empêche'], 'D’où la nécessité de couches cachées (MLP).', K(1, 10)],
      [2, 'Que règle le biais dans la frontière d’un perceptron ?', ['Il décale la droite sans changer son orientation', 'Il change son orientation', 'Il la rend courbe', 'Il fixe le taux d’apprentissage'], 'Les poids donnent la direction, le biais la position.', K(1, 10)],
      [1, 'Que représente un grand poids $w_i$ (en valeur absolue) ?', ['Une entrée qui influence fortement la sortie', 'Une entrée ignorée', 'Le biais', 'Un taux d’apprentissage élevé'], 'La somme pondérée donne plus d’importance aux entrées de grand poids.', K(1, 10)],
    ],
  });

  extend('c1-activ', {
    html: R`<p><b>Lire les courbes de la slide 11</b> : la sigmoïde (rouge) et tanh (bleue) ont une forme en S. Tanh est plus raide au centre (pente 1 en 0, contre 0,25 pour la sigmoïde) et va de −1 à 1. Au-delà de $|x|\approx4$, les deux sont presque plates : elles <b>saturent</b>, leur dérivée est quasi nulle, le gradient ne passe plus. ReLU est nulle à gauche et monte en ligne droite à droite (non bornée) ; la Leaky ReLU a une pente si faible à gauche ($0{,}01$) qu’on la distingue à peine sur le graphe.</p>
<p><b>Pourquoi ReLU accélère l’entraînement</b> : pas d’exponentielle à calculer, et une dérivée qui vaut exactement 1 pour $x\gt0$ : le gradient traverse les couches sans être écrasé. En plus, beaucoup de neurones sortent 0 : l’activation est creuse (parcimonieuse).</p>
<p><b>Pourquoi « non centrée en zéro » est un défaut</b> : les sorties de la sigmoïde sont toujours positives, donc les gradients des poids d’un neurone ont tous le même signe ; la descente avance en zigzag, plus lentement. Tanh, centrée, n’a pas ce problème.</p>`,
    cards: [['why', 'Pourquoi ReLU accélère-t-elle l’entraînement ?', 'Calcul simple (pas d’exponentielle) et dérivée égale à 1 pour x > 0 : le gradient traverse les couches sans être écrasé.']],
    quiz: [
      [2, 'Sur la slide 11, que se passe-t-il pour la sigmoïde et tanh quand $|x|$ dépasse environ 4 ?', ['Elles saturent : la courbe est plate, la dérivée presque nulle', 'Elles divergent vers l’infini', 'Elles deviennent négatives', 'Elles oscillent'], 'La saturation est la cause du vanishing gradient.', F(1, 11)],
      [2, 'Laquelle de ces fonctions n’est pas bornée vers le haut ?', ['ReLU', 'Sigmoïde', 'tanh', 'Softmax'], 'ReLU(x) = x pour x positif : elle croît sans limite.', F(1, 11)],
      [3, 'Pourquoi des sorties toujours positives (sigmoïde) ralentissent-elles l’apprentissage ?', ['Les gradients des poids d’un neurone ont tous le même signe : la descente zigzague', 'Elles provoquent des neurones morts', 'Elles empêchent la softmax', 'Elles annulent le biais'], 'C’est le sens de « non centrée en zéro » dans le tableau de la slide 19.', K(1, 19)],
      [2, 'Quelle propriété de ReLU rend le gradient « intact » pour les entrées positives ?', ['Sa dérivée vaut exactement 1 pour x > 0', 'Sa dérivée vaut 0,25', 'Elle est bornée entre 0 et 1', 'Elle est centrée en zéro'], 'Aucune atténuation à travers les couches actives, contrairement à la sigmoïde.', K(1, 19)],
      [3, 'Que signifie l’activation « creuse » (parcimonieuse) de ReLU ?', ['Beaucoup de neurones sortent exactement 0 pour une entrée donnée', 'Tous les neurones sortent 1', 'Les poids sont tous nuls', 'Les sorties somment à 1'], 'Les pré-activations négatives donnent 0 : seuls certains neurones s’activent.', K(1, 11)],
    ],
  });

  extend('c1-softmax', {
    html: R`<p><b>Le calcul matriciel des slides 30-32</b>, construit étape par étape : $X$ contient <b>100 images, une par ligne, aplaties</b> (784 pixels). $W$ a <b>784 lignes et 10 colonnes</b> : la colonne $j$ contient les poids du neurone du chiffre $j$. Chaque case $L_{i,j}$ est le produit de la ligne $i$ de $X$ (l’image $i$) par la colonne $j$ de $W$ : c’est le score de l’image $i$ pour le chiffre $j$. Le résultat $L=X\cdot W+b$ est une matrice $L_{0,0}\dots L_{99,9}$ de taille $[100,10]$.</p>
<p><b>Broadcast</b> : le biais n’a que 10 valeurs $b_0\dots b_9$. On ajoute <b>les mêmes 10 biais à toutes les lignes</b> (« same 10 biases on all lines ») : la bibliothèque recopie automatiquement le vecteur sur les 100 lignes.</p>
<p><b>Pourquoi tout faire en une multiplication</b> : traiter les 100 images d’un mini-batch d’un coup est bien plus rapide (calcul matriciel optimisé, GPU) que 100 boucles. Ici : $100\times784\times10=784\,000$ multiplications pour un lot.</p>`,
    cards: [['read', 'Slides 30-32 : que contient $L_{i,j}$ et que signifie « broadcast » ?', '$L_{i,j}$ = image $i$ (ligne de X) · colonne $j$ de W = score de l’image $i$ pour le chiffre $j$. Broadcast : les mêmes 10 biais ajoutés aux 100 lignes.']],
    quiz: [
      [2, 'Dans $L=X\\cdot W+b$ (slides 30-32), que représente la colonne $j$ de $W$ ?', ['Les 784 poids du neurone de sortie du chiffre $j$', 'Les pixels de l’image $j$', 'Les biais du lot', 'La $j$-ième image du lot'], 'W a 784 lignes (pixels) et 10 colonnes (chiffres).', F(1, 30)],
      [2, 'Que vaut $L_{0,0}$ ?', ['Le score de la première image pour le chiffre 0 (sans le biais)', 'Le premier pixel de la première image', 'Le premier poids de W', 'La probabilité finale du chiffre 0'], 'Produit de la ligne 0 de X par la colonne 0 de W (slide 31).', F(1, 31)],
      [2, 'Que signifie « broadcast » sur la slide 32 ?', ['Les mêmes 10 biais sont ajoutés à chacune des 100 lignes', 'Chaque image a ses propres biais', 'On diffuse les poids sur le GPU', 'On envoie la sortie à toutes les couches'], '« Same 10 biases on all lines ».', F(1, 32)],
      [3, 'Combien de multiplications le produit $X\\cdot W$ demande-t-il pour un lot de 100 images MNIST ?', [R`$784\,000$`, R`$7\,840$`, R`$78\,400$`, R`$1\,000$`], R`$100\times784\times10$.`, K(1, 32)],
      [2, 'Pourquoi calculer le mini-batch en une seule multiplication matricielle ?', ['C’est beaucoup plus rapide (calcul vectorisé, GPU) qu’une boucle sur les images', 'Cela change le résultat', 'Pour éviter la softmax', 'Pour réduire le nombre de poids'], 'Même résultat, calcul parallèle optimisé.', K(1, 30)],
    ],
  });

  extend('c1-pbactiv', {
    html: R`<p><b>D’où viennent ces problèmes</b> : la rétropropagation multiplie, couche après couche, les dérivées des activations et les poids (règle de dérivation en chaîne). Si ces facteurs sont souvent plus petits que 1 (sigmoïde : au plus 0,25), le produit s’effondre : <b>vanishing</b>. S’ils sont souvent plus grands que 1 (grands poids), il explose : <b>exploding</b>, les mises à jour deviennent énormes et la perte saute, voire devient « NaN ». Plus le réseau est profond, plus l’effet est fort.</p>
<p>Pour l’exploding, le cours cite régularisation (garder les poids petits) et batch normalization (garder les activations à une échelle raisonnable). Une autre parade classique est de « couper » les gradients trop grands (gradient clipping).</p>`,
    quiz: [
      [3, 'Pourquoi le vanishing gradient s’aggrave-t-il avec la profondeur ?', ['Le gradient est un produit d’un facteur par couche : plus de couches, plus de petits facteurs', 'Les réseaux profonds ont moins de poids', 'La softmax est appliquée à chaque couche', 'Le taux d’apprentissage diminue avec la profondeur'], 'Règle de dérivation en chaîne : des facteurs < 1 multipliés s’effondrent.', K(1, 18)],
      [2, 'Quel symptôme observe-t-on typiquement avec un exploding gradient ?', ['La perte fait des sauts énormes, voire devient NaN', 'La perte baisse très lentement', 'Toutes les sorties valent 0', 'L’accuracy est parfaite'], 'Des mises à jour gigantesques déstabilisent les poids.', K(1, 18)],
      [3, 'Qu’est-ce qui provoque l’exploding gradient dans la rétropropagation ?', ['Des facteurs (poids, dérivées) souvent supérieurs à 1 multipliés couche après couche', 'Une sigmoïde saturée', 'Un dropout trop fort', 'Une validation croisée'], 'C’est le symétrique du vanishing.', K(1, 18)],
    ],
  });

  extend('c1-mlp', {
    html: R`<p><b>Lire le schéma de la slide 17</b> : $x$ et $y$ (verts) sont les deux entrées, $h_1,h_2,h_3$ (violets) les neurones cachés, $\hat z$ (rouge) la sortie prédite et $z$ (jaune) la <b>vraie valeur</b> à laquelle on la compare pour calculer l’erreur. Les nombres sur les flèches sont les poids : 6 poids entrée → cachée ($W^h$, $2\times3$) et 3 poids cachée → sortie ($W^o$). L’exemple n’a pas de biais : 9 paramètres en tout (13 avec un biais par neurone caché et de sortie).</p>
<p><b>Pourquoi des couches cachées ?</b> Chaque couche transforme l’espace des données ; avec assez de neurones cachés et une activation non linéaire, un MLP peut approcher n’importe quelle fonction continue (théorème d’approximation universelle). La profondeur permet d’y arriver avec moins de neurones.</p>
<p>Au chapitre 2 (slide 8), le même MLP est redessiné de façon condensée : un carré gris (vecteur d’entrée), un losange bleu (couche cachée), un carré vert (vecteur de sortie). C’est cette notation qui sert ensuite pour les RNN.</p>`,
    cards: [['read', 'Slide 17 : que représentent $\\hat z$ (rouge) et $z$ (jaune) ?', '$\\hat z$ = la sortie prédite par le réseau ; $z$ = la vraie valeur, avec laquelle on calcule l’erreur.']],
    quiz: [
      [2, 'Sur la slide 17, que représente le nœud jaune $z$ ?', ['La vraie valeur à laquelle on compare la prédiction', 'Un quatrième neurone caché', 'Le biais', 'Une deuxième sortie'], R`$\hat z$ (rouge) est la prédiction, $z$ (jaune) la cible : leur écart donne l’erreur.`, F(1, 17)],
      [3, 'Combien de poids compte le réseau de la slide 17 (sans biais) ?', ['9', '6', '3', '13'], R`6 dans $W^h$ ($2\times3$) + 3 dans $W^o$.`, F(1, 17)],
      [2, 'Que dit le théorème d’approximation universelle évoqué avec le MLP ?', ['Avec assez de neurones cachés et une activation non linéaire, un MLP peut approcher toute fonction continue', 'Un perceptron résout tout problème', 'Un MLP ne fait jamais d’overfitting', 'La profondeur est inutile'], 'Il justifie les couches cachées ; la profondeur rend l’approximation plus économe.', K(1, 26)],
      [2, 'Dans la notation condensée du chapitre 2 (slide 8), que représente le losange bleu ?', ['La couche cachée', 'Le vecteur d’entrée', 'Le vecteur de sortie', 'La fonction de perte'], 'Carré gris = entrée, losange bleu = couche cachée, carré vert = sortie.', F(2, 8)],
      [3, 'Sur la slide 8 du chapitre 2, quelles dimensions sont indiquées pour les couches du MLP dessiné ?', [R`Entrée $\in\mathbb R^3$, cachée $\in\mathbb R^3$, sortie $\in\mathbb R^1$`, R`Entrée $\in\mathbb R^{784}$, sortie $\in\mathbb R^{10}$`, R`Entrée $\in\mathbb R^2$, cachée $\in\mathbb R^3$, sortie $\in\mathbb R^1$`, R`Tout en $\mathbb R^1$`], 'Input Layer ∈ ℝ³, Hidden Layer ∈ ℝ³, Output Layer ∈ ℝ¹.', F(2, 8)],
    ],
  });

  extend('c1-boucle', {
    html: R`<p><b>La rétropropagation, concrètement</b> : on part de l’erreur en sortie et on remonte couche par couche vers l’entrée en appliquant la règle de dérivation en chaîne ; chaque poids reçoit sa part de responsabilité dans l’erreur (son gradient). Puis la descente de gradient corrige chaque poids proportionnellement.</p>
<p><b>Quand s’arrêter (étape e)</b> : on surveille la perte et l’accuracy sur la validation au fil des époques ; quand elles ne s’améliorent plus (ou que la validation se dégrade), on arrête : c’est l’<b>early stopping</b>, cité plus loin parmi les régularisations.</p>`,
    quiz: [
      [2, 'Dans quel sens la rétropropagation parcourt-elle le réseau ?', ['De la sortie vers l’entrée', 'De l’entrée vers la sortie', 'Au hasard', 'Couche du milieu d’abord'], 'Elle part de l’erreur et remonte par la règle de dérivation en chaîne.', K(1, 20)],
      [3, 'Quel outil mathématique permet de calculer le gradient de chaque poids pendant la rétropropagation ?', ['La règle de dérivation en chaîne', 'La transformée de Fourier', 'Le théorème de Bayes', 'L’inversion de matrice'], 'Chaque dérivée se déduit de celles des couches suivantes.', K(1, 20)],
      [2, 'Comment décider d’arrêter d’itérer (étape e) ?', ['Quand la validation ne s’améliore plus (early stopping)', 'Après exactement 10 époques', 'Quand la perte d’entraînement vaut 0', 'Quand tous les poids sont positifs'], 'Continuer quand la validation se dégrade mène à l’overfitting.', K(1, 20)],
    ],
  });

  extend('c1-loss', {
    html: R`<p><b>Lecture de la slide 34</b> : l’image du 9 traverse le réseau, la sortie donne 10 probabilités ; à droite, l’étiquette « 9 » est transformée en vecteur one-hot ; le « calcul d’erreur » compare les deux vecteurs case par case. Les deux mesures n’ont pas le même rôle : la <b>loss</b> sert à corriger le réseau (on la dérive), l’<b>accuracy</b> sert à juger s’il répond juste (« Ok »).</p>
<p><b>Entropie croisée contre MSE</b> : pour une classification, on préfère l’entropie croisée (« cross entropy loss » des courbes MNIST) : elle pénalise très fort une probabilité faible sur la bonne classe ($-\log$ tend vers l’infini quand la probabilité tend vers 0) et donne de meilleurs gradients avec la softmax. La MSE convient surtout à la régression (prédire un nombre).</p>`,
    quiz: [
      [2, 'Pour une classification avec softmax, quelle perte préfère-t-on en général ?', ['L’entropie croisée', 'La MSE', 'L’accuracy', 'La norme L1 des poids'], 'Les courbes MNIST du cours affichent d’ailleurs la « cross entropy loss ».', K(1, 48)],
      [3, 'Pourquoi l’entropie croisée pénalise-t-elle fortement une erreur confiante ?', [R`$-\log p$ tend vers l’infini quand la probabilité $p$ de la bonne classe tend vers 0`, R`Elle est bornée par 1`, R`Elle ignore la bonne classe`, R`Elle vaut toujours 0,5`], R`Avec $p=0{,}01$ : $-\ln0{,}01\approx4{,}6$ ; avec $p=0{,}8$ : $0{,}22$.`, K(1, 34)],
      [1, 'Pour quel type de tâche la MSE est-elle surtout adaptée ?', ['La régression (prédire une valeur numérique)', 'La classification multiclasse', 'Le clustering', 'La traduction'], 'Exemple du chapitre 2 : prédire une demande électrique.', K(1, 34)],
    ],
  });

  extend('c1-gd', {
    html: R`<p><b>L’image d’Homer qui descend l’escalier</b> (slide 36) : la descente de gradient avance <b>marche par marche</b>, toujours vers le bas, sans voir la forme globale du terrain ; elle ne sait que la pente là où elle se trouve.</p>
<p><b>La courbe de la slide 39</b> (Google, « perte vs pondération ») : la perte en fonction d’un seul poids est une cuvette. Le point rouge de départ ($w=0$, perte ≈ 7,5) descend par petits pas jusqu’à l’étoile ($w\approx2$, perte ≈ 0). Plus on approche du fond, plus la pente est faible et plus les pas (proportionnels au gradient) rétrécissent.</p>
<p><b>Dans un vrai réseau</b>, la perte n’est pas une cuvette unique : il y a des minima locaux et des plateaux. La descente trouve un « bon » minimum, pas forcément le meilleur ; le bruit de la SGD aide parfois à s’échapper.</p>`,
    cards: [['read', 'Slide 39 : où part et où arrive la descente de gradient ?', 'Départ en w = 0 (perte ≈ 7,5), arrivée vers w ≈ 2 (perte ≈ 0) ; les pas rétrécissent près du fond car la pente diminue.']],
    quiz: [
      [2, 'Pourquoi les pas de la descente de gradient rétrécissent-ils près du minimum (slide 39) ?', ['La pente (le gradient) diminue, et le pas lui est proportionnel', 'Le taux d’apprentissage change tout seul', 'Les données changent', 'On ajoute du dropout'], R`Le pas vaut $\alpha\,\partial L/\partial w$ : petit gradient, petit pas.`, F(1, 39)],
      [2, 'Que veut illustrer l’image d’Homer qui descend l’escalier (slide 36) ?', ['La descente avance pas à pas vers le bas en ne voyant que la pente locale', 'Le surapprentissage', 'Un réseau trop profond', 'La batch normalization'], 'Un pas à la fois, dans la direction de descente.', K(1, 36)],
      [3, 'Dans un vrai réseau profond, que garantit la descente de gradient ?', ['Un minimum (souvent local), pas forcément le meilleur', 'Le minimum global à coup sûr', 'Une perte exactement nulle', 'Aucune amélioration'], 'La surface de perte a des minima locaux et des plateaux ; le bruit de la SGD aide parfois.', K(1, 38)],
    ],
  });

  extend('c1-variantes', {
    html: R`<p><b>Lire le tableau de la slide 43</b> : en descente <b>classique</b>, une époque = <b>une seule itération</b> qui utilise les données 1 à N. En <b>stochastique</b>, une époque = <b>N itérations</b>, une donnée chacune (It 1 : donnée 1, It 2 : donnée 2…). En <b>mini-batch</b>, une époque = <b>N/k itérations</b> : It 1 utilise les données 1 à K, It 2 les données K+1 à 2K, etc. Puis l’époque 2 recommence.</p>
<p><b>Le compromis</b> : le gradient d’un mini-batch est une estimation un peu bruitée du vrai gradient, mais on fait beaucoup plus de pas par époque, et un lot de 32 à 256 exemples exploite bien le parallélisme du GPU. En pratique, on <b>mélange</b> les données entre les époques pour que les lots changent.</p>`,
    quiz: [
      [2, 'Selon le tableau de la slide 43, combien d’itérations fait une époque en descente classique ?', ['Une seule (toutes les données d’un coup)', 'N', 'N/k', 'k'], 'Epoc 1 → It 1 avec les données 1 à N.', F(1, 43)],
      [2, 'Dans la colonne SGD de la slide 43, que contient l’itération 2 ?', ['Uniquement la donnée 2', 'Les données 1 et 2', 'Les données K+1 à 2K', 'Toutes les données'], 'Une donnée par itération.', F(1, 43)],
      [3, 'Dans la colonne mini-batch, quelles données utilise l’itération 2 ?', ['Les données K+1 à 2K', 'Les données 1 à K', 'La donnée 2', 'Toutes les données'], 'It 1 : 1 à K ; It 2 : K+1 à 2K ; … ; N/k itérations.', F(1, 43)],
      [3, 'Pourquoi le mini-batch est-il le choix habituel ?', ['Gradient assez fiable, beaucoup de pas par époque et bon usage du parallélisme du GPU', 'Il donne le gradient exact', 'Il n’a pas d’hyperparamètre', 'Il évite tout bruit'], 'C’est le compromis entre classique (lourd) et SGD (bruitée).', K(1, 43)],
    ],
  });

  extend('c1-mnist', {
    html: R`<p><b>Le résumé du modèle (slide 44)</b>, sortie de l’outil torchinfo : une seule couche « Linear 1-1 », sortie $[1,10]$, <b>7 850</b> paramètres, tous entraînables ; taille des paramètres 0,03 Mo (7 850 nombres de 4 octets ≈ 31 ko). Le schéma à droite : entrée $[1,784]$ → Linear ($784\times10+10$) → sortie $[1,10]$. Les courbes : la loss d’entraînement et de validation descend, l’accuracy monte vers 0,9 en une quarantaine de pas.</p>
<p><b>Le schéma de MLP2 (slide 46)</b> : un entonnoir : Entrée $[1,784]$ → Linear 1-1 (157 000 paramètres) → $[1,200]$ → Linear 1-2 (20 100) → $[1,100]$ → Linear 1-3 (6 060) → $[1,60]$ → Linear 1-4 (1 830) → $[1,30]$ → Linear 1-5 (310) → Sortie $[1,10]$ ; total 185 300. La première couche porte à elle seule 85 % des paramètres.</p>
<p><b>Comment le prof lit les courbes</b> : à chaque étape, il fait observer un symptôme et propose un remède : démarrage lent → changer d’activation ; courbe bruitée → réduire le pas ; écart train/test → régulariser (dropout) ; plafond → changer d’architecture (CNN). C’est la démarche à reproduire face à n’importe quelle courbe d’entraînement.</p>`,
    cards: [['decide', 'Démarche du prof devant une courbe d’entraînement.', 'Démarrage lent → changer d’activation ; courbe bruitée → réduire le taux d’apprentissage ; écart train/test → régulariser ; plafond → changer d’architecture.']],
    quiz: [
      [3, 'Quelle part des 185 300 paramètres de MLP2 la première couche contient-elle ?', ['Environ 85 % (157 000)', 'Environ 50 %', 'Environ 11 %', 'Environ 99 %'], R`$157\,000/185\,300\approx0{,}85$ : relier 784 pixels à 200 neurones coûte cher.`, F(1, 46)],
      [3, 'Dans le résumé de la slide 44, pourquoi la taille des paramètres est-elle d’environ 0,03 Mo ?', ['7 850 nombres flottants de 4 octets ≈ 31 ko', '7 850 octets', 'Parce qu’il y a 30 couches', 'Parce que l’entrée fait 784 pixels'], R`$7\,850\times4=31\,400$ octets.`, F(1, 44)],
      [2, 'Dans le schéma de MLP2, quelle est la sortie de la couche Linear 1-3 ?', [R`$[1,60]$`, R`$[1,100]$`, R`$[1,30]$`, R`$[1,200]$`], '784 → 200 → 100 → 60 → 30 → 10.', F(1, 46)],
      [2, 'Face à un écart qui se creuse entre training loss et test loss, quel remède le cours applique-t-il ?', ['Une régularisation (le dropout)', 'Changer d’activation', 'Augmenter le taux d’apprentissage', 'Supprimer la validation'], 'C’est l’amélioration n° 4.', K(1, 50)],
      [2, 'Face à un démarrage d’entraînement lent avec la sigmoïde, quel remède le cours applique-t-il ?', ['Passer à ReLU', 'Ajouter du dropout', 'Réduire le taux d’apprentissage', 'Ajouter des données'], 'Amélioration n° 2.', K(1, 47)],
      [2, 'Combien de paramètres compte la couche Linear 1-4 (60 → 30) de MLP2 ?', ['1 830', '1 800', '6 060', '310'], R`$60\times30+30$.`, F(1, 46)],
    ],
  });

  // =====================================================================
  // CHAPITRE 1, SECONDE PARTIE
  // =====================================================================
  extend('c1-overfit', {
    html: R`<p><b>Commenter les trois dessins (slide 52)</b> : en (a), la droite ignore la forme des données : trop simple, elle se trompe même sur l’entraînement. En (b), la courbe suit la tendance et laisse de côté les quelques points mal placés (du bruit) : elle généralisera. En (c), la frontière fait des détours pour classer chaque point, y compris le bruit : parfaite sur l’entraînement, elle se trompera sur de nouveaux points.</p>
<p><b>Les remèdes</b> répondent aux causes : plus de données (ou augmentation de données), un modèle plus simple ou régularisé, moins d’époques (early stopping), un meilleur choix d’hyperparamètres, des classes rééquilibrées.</p>`,
    quiz: [
      [2, 'Dans le dessin (b) « appropriate fitting » de la slide 52, que fait la frontière des quelques points mal placés ?', ['Elle les laisse de côté : ce sont probablement du bruit', 'Elle les contourne un par un', 'Elle les supprime du jeu de données', 'Elle change de classe'], 'Une bonne frontière suit la tendance générale, pas chaque point.', F(1, 52)],
      [2, 'Quel remède répond à la cause « trop d’époques d’entraînement » ?', ['L’early stopping', 'Un réseau plus grand', 'Un taux d’apprentissage plus grand', 'Supprimer la validation'], 'On arrête quand la validation cesse de s’améliorer.', K(1, 51)],
      [3, 'Quel remède répond à la cause « jeu de données de petite taille » ?', ['Collecter plus de données ou faire de l’augmentation de données', 'Ajouter des couches', 'Entraîner plus longtemps', 'Retirer la régularisation'], 'Data augmentation : rotations, recadrages, etc. des images existantes.', K(1, 73)],
    ],
  });

  extend('c1-dropout', {
    html: R`<p><b>Pourquoi ça marche</b> (intuition donnée en cours) : à chaque mini-batch, on entraîne un sous-réseau différent (des neurones tirés au hasard sont éteints). Le réseau final se comporte comme la <b>moyenne de nombreux sous-réseaux</b>, et aucun neurone ne peut se reposer sur un autre en particulier.</p>
<p><b>En pratique</b> : taux courants de 0,2 à 0,5 ; l’entraînement converge un peu plus lentement (on bride le réseau), mais la courbe de validation reste proche de celle d’entraînement. À l’inférence, tous les neurones sont actifs (le dropout est désactivé).</p>`,
    quiz: [
      [3, 'Quelle intuition explique l’efficacité du dropout ?', ['Le réseau final se comporte comme une moyenne de nombreux sous-réseaux', 'Il supprime les données bruitées', 'Il augmente la taille du réseau', 'Il normalise les activations'], 'Chaque mini-batch entraîne un sous-réseau différent.', K(1, 53)],
      [2, 'Quel effet secondaire le dropout a-t-il sur l’entraînement ?', ['Une convergence un peu plus lente', 'Une convergence instantanée', 'Une perte d’entraînement nulle', 'Aucun effet'], 'On bride le réseau pendant l’entraînement ; en échange, il généralise mieux.', K(1, 54)],
    ],
  });

  extend('c1-cnn', {
    html: R`<p><b>Le calcul de convolution de la slide 57</b>, à refaire : image $5\times5$ de lignes $(0,1,0,7,7)$, $(4,8,2,4,4)$, $(7,6,5,0,0)$, $(3,3,2,9,9)$, $(0,1,0,7,7)$ ; filtre $3\times3$ dont chaque ligne vaut $(-1,0,1)$. On pose le filtre en haut à gauche, on multiplie terme à terme et on additionne : $(0+2+5)-(0+4+7)=-4$. On décale d’un pixel (stride 1) : $(7+4+0)-(1+8+6)=-4$ ; puis $(7+4+0)-(0+2+5)=4$. Ligne suivante : $-5,-4,4$ ; dernière : $-3,6,9$. La feature map fait $3\times3$ (= $5-3+1$).</p>
<p><b>Ce que détecte ce filtre</b> : il soustrait la colonne de gauche à celle de droite : c’est un <b>détecteur de bords verticaux</b> (fort quand l’intensité change de gauche à droite). Les trois feature maps de la forêt (slides 57-58) font ressortir les troncs et les contours : chaque filtre met en évidence un type de motif. Dans un CNN, les valeurs des filtres ne sont pas choisies à la main : elles sont <b>apprises</b>.</p>
<p><b>Stride 2</b> (slide 58) : le filtre saute un pixel sur deux ; la feature map est environ deux fois plus petite dans chaque direction, moins détaillée, et coûte moins de calcul.</p>
<p><b>CNN Explainer</b> (slide 63, démonstration en cours) : un petit CNN (Tiny VGG) sur des images couleur $64\times64\times3$ (canaux rouge, vert, bleu) : conv_1_1 et conv_1_2 ($62\times62\times10$ puis $60\times60\times10$, chacune suivie de ReLU), max_pool_1 ($30\times30\times10$), conv_2_1, conv_2_2 ($28$ puis $26$), max_pool_2 ($13\times13\times10$), puis 10 classes de sortie (lifeboat, ladybug, pizza, bell pepper, school bus, koala, espresso, red panda, orange, sport car). On voit que chaque convolution $3\times3$ sans padding retire 2 pixels et chaque pooling divise par 2.</p>`,
    cards: [
      ['num', 'Convolution de la slide 57 : première ligne de la feature map ?', '−4, −4, 4 (puis −5, −4, 4 et −3, 6, 9) : le filtre (−1, 0, 1) soustrait la colonne gauche de la droite.'],
      ['why', 'Que détecte un filtre dont chaque ligne vaut (−1, 0, 1) ?', 'Les bords verticaux : il réagit aux changements d’intensité de gauche à droite.'],
    ],
    quiz: [
      [3, 'Slide 57 : quelle est la première valeur de la feature map (filtre en haut à gauche) ?', [R`$-4$`, R`$4$`, R`$-5$`, R`$7$`], R`Colonne droite $(0+2+5)=7$ moins colonne gauche $(0+4+7)=11$.`, F(1, 57)],
      [3, 'Slide 57 : quelle est la dernière valeur (en bas à droite) de la feature map ?', [R`$9$`, R`$6$`, R`$-3$`, R`$4$`], R`Fenêtre lignes 3-5, colonnes 3-5 : $(0+9+7)-(5+2+0)=9$.`, F(1, 57)],
      [2, 'Quelle est la taille de la feature map de la slide 57 (image 5×5, filtre 3×3, stride 1) ?', ['3×3', '5×5', '2×2', '4×4'], R`Sans padding et avec un stride de 1 : $5-3+1=3$ positions par direction.`, F(1, 57)],
      [2, 'Quel type de motif détecte le filtre de la slide 57 (lignes $(-1,0,1)$) ?', ['Les bords verticaux', 'Les bords horizontaux', 'Les coins', 'La couleur moyenne'], 'Il compare la gauche et la droite de chaque position.', K(1, 57)],
      [2, 'Dans un CNN entraîné, d’où viennent les valeurs des filtres ?', ['Elles sont apprises par rétropropagation', 'Elles sont fixées à la main par l’ingénieur', 'Elles sont aléatoires et ne changent jamais', 'Elles valent toutes 1'], 'Le filtre de la slide 57 est un exemple pédagogique ; un CNN apprend ses propres filtres.', K(1, 57)],
      [2, 'Que montrent les trois feature maps de la forêt (slide 57) ?', ['Chaque filtre fait ressortir un type de motif (troncs, contours…)', 'Trois photos d’arbres différents', 'Trois couleurs de l’image', 'Trois époques d’entraînement'], 'Un filtre = un détecteur de motif appliqué partout dans l’image.', F(1, 57)],
      [2, 'Quel effet a un stride de 2 par rapport à un stride de 1 (slide 58) ?', ['Une feature map environ deux fois plus petite dans chaque direction', 'Deux fois plus de feature maps', 'Une image deux fois plus grande', 'Aucun effet sur la taille'], 'Le filtre saute une position sur deux.', F(1, 58)],
      [3, 'Dans CNN Explainer (slide 63), quelle est la taille de l’image d’entrée ?', [R`$64\times64\times3$`, R`$28\times28\times1$`, R`$32\times32\times3$`, R`$224\times224\times3$`], 'Image couleur (trois canaux rouge, vert, bleu).', F(1, 63)],
      [3, 'Dans CNN Explainer, combien de classes de sortie ?', ['10', '2', '1 000', '3'], 'lifeboat, ladybug, pizza, bell pepper, school bus, koala, espresso, red panda, orange, sport car.', F(1, 63)],
      [3, 'Dans CNN Explainer, que devient une carte $26\\times26\\times10$ après max_pool_2 ?', [R`$13\times13\times10$`, R`$24\times24\times10$`, R`$26\times26\times5$`, R`$12\times12\times10$`], 'Le pooling 2×2 divise chaque dimension spatiale par 2 et garde les 10 canaux.', F(1, 63)],
      [2, 'Combien de canaux a une image couleur en entrée d’un CNN 2D ?', ['3 (rouge, vert, bleu)', '1', '10', '784'], 'CNN Explainer montre les canaux Red, Green, Blue.', F(1, 63)],
    ],
  });

  extend('c1-split', {
    html: R`<p><b>Proportions usuelles</b> (citées en cours comme ordre de grandeur) : environ 70 % entraînement, 15 % validation, 15 % test, ou 80/10/10. Le point essentiel est que le test reste <b>jamais vu</b> pendant tout le développement ; si une information du test « fuit » dans les choix (normalisation calculée sur tout le jeu, réglages faits en regardant le test), le score final est trop optimiste.</p>`,
    quiz: [
      [2, 'Quel découpage est un ordre de grandeur courant ?', ['70 % entraînement, 15 % validation, 15 % test', '10 % entraînement, 45 % validation, 45 % test', '100 % entraînement', '50 % test, 50 % validation'], 'Le gros des données sert à apprendre ; validation et test restent assez grands pour être fiables.', K(1, 62)],
      [3, 'Pourquoi le score sur le test devient-il trop optimiste si on règle le modèle en le regardant ?', ['Le test a influencé les choix : il ne mesure plus des données vraiment nouvelles', 'Le test contient plus de données', 'Le modèle oublie l’entraînement', 'La validation devient inutile'], 'Le test doit rester jamais vu jusqu’à la fin.', K(1, 62)],
    ],
  });

  extend('c1-biasvar', {
    html: R`<p><b>Le chat et le chien de la slide 69</b> : la tâche est « est-ce un chat ? ». Un humain ne se trompe presque jamais : c’est la référence (l’erreur minimale atteignable). On compare donc l’erreur d’entraînement à ~0 % pour juger le biais, puis l’écart entraînement/validation pour juger la variance. Le chiot sert de piège : un modèle trop simple (biais) peut le prendre pour un chat.</p>
<p><b>Lien avec les dessins de la slide 66</b> : under-fitting = biais élevé ; over-fitting = variance élevée ; appropriate fitting = le compromis. Augmenter la complexité du modèle fait baisser le biais mais monter la variance : c’est le <b>compromis biais-variance</b>.</p>`,
    quiz: [
      [2, 'Dans l’exemple du chat (slide 69), à quelle référence compare-t-on l’erreur d’entraînement pour juger le biais ?', ['À l’erreur humaine, presque nulle', 'À l’erreur de validation uniquement', 'À 50 % (le hasard)', 'À l’erreur du test'], 'Un humain reconnaît un chat quasi sans erreur : 15 % d’erreur d’entraînement, c’est beaucoup.', K(1, 69)],
      [3, 'Qu’est-ce que le compromis biais-variance ?', ['Rendre le modèle plus complexe baisse le biais mais augmente la variance', 'Plus de données augmente le biais', 'Biais et variance baissent toujours ensemble', 'La variance ne dépend pas du modèle'], 'Il faut trouver la complexité intermédiaire (appropriate fitting).', K(1, 66)],
      [2, 'À quel dessin de la slide 66 correspond une variance élevée ?', ['Over-fitting', 'Under-fitting', 'Appropriate-fitting', 'Aucun'], 'La frontière tortueuse dépend fortement des points d’entraînement.', K(1, 66)],
    ],
  });

  extend('c1-metrics', {
    html: R`<p><b>Lire la matrice de la slide 71</b> : les <b>lignes</b> sont la réalité (feu réel, fumée réelle), les <b>colonnes</b> la prédiction. La diagonale (40 et 45, en gris) contient les bonnes réponses. La classe positive est le feu.</p>
<p><b>Quelle erreur est la plus grave ?</b> Pour une alarme incendie, un faux négatif (un feu non détecté, ici 10) est bien plus grave qu’une fausse alerte (5) : on privilégie le <b>rappel</b>. Pour un filtre anti-spam, c’est l’inverse : un faux positif (un vrai mail jeté) coûte cher, on privilégie la <b>précision</b>.</p>
<p><b>Lire la courbe ROC</b> : le point $(0{,}10;\ 0{,}80)$ est en haut à gauche de la diagonale en pointillés. La diagonale correspond à un classifieur qui répond au hasard ; le coin $(0;1)$ est le classifieur parfait. Plus la courbe s’approche de ce coin, meilleur est le modèle (l’aire sous la courbe, AUC, résume cette qualité : 0,5 = hasard, 1 = parfait).</p>`,
    cards: [['decide', 'Alarme incendie : précision ou rappel en priorité ?', 'Le rappel : rater un vrai feu (faux négatif) est bien plus grave qu’une fausse alerte.']],
    quiz: [
      [2, 'Dans la matrice de la slide 71, que représentent les lignes ?', ['La réalité (feu réel, fumée réelle)', 'Les prédictions', 'Les seuils', 'Les époques'], 'Les colonnes sont les prédictions ; la diagonale, les bonnes réponses.', F(1, 71)],
      [2, 'Pour une alarme incendie, quelle métrique faut-il privilégier ?', ['Le rappel', 'La précision', 'L’accuracy seule', 'Le FPR élevé'], 'Un feu manqué (FN) coûte bien plus qu’une fausse alerte (FP).', K(1, 71)],
      [3, 'Pour un filtre anti-spam, quelle métrique faut-il privilégier (classe positive = spam) ?', ['La précision', 'Le rappel', 'Le taux de faux négatifs', 'Aucune'], 'Un vrai mail classé spam (FP) est l’erreur la plus coûteuse.', K(1, 70)],
      [2, 'Sur une courbe ROC, que représente la diagonale ?', ['Un classifieur qui répond au hasard', 'Le classifieur parfait', 'Le seuil optimal', 'La précision'], 'Le point parfait est le coin (FPR 0 ; TPR 1).', F(1, 71)],
      [3, 'Que vaut l’aire sous la courbe ROC (AUC) d’un classifieur aléatoire ?', ['0,5', '1', '0', '0,8'], 'AUC 0,5 = hasard, 1 = parfait.', K(1, 70)],
    ],
  });

  extend('c1-reg', {
    html: R`<p><b>L’illustration des slides 75-76</b> : un réseau à 5 entrées ($x_1\dots x_5$), deux couches cachées de 5 neurones ReLU et une sortie $\hat y$. À droite, deux classes (ronds = classe 1, triangles = classe 2) et la <b>frontière de décision</b> : très sinueuse, elle épouse chaque point (overfitting). Slide 76 : avec un coefficient de régularisation élevé, beaucoup de poids tombent à presque zéro (neurones barrés d’une croix) : le réseau devient quasi linéaire et la frontière presque droite, avec un léger <b>underfitting</b>. D’où le compromis : ni trop, ni trop peu.</p>
<p><b>Lire la slide 79</b> : les ellipses sont les courbes de niveau de l’erreur (le point au centre = le minimum sans régularisation). La régularisation impose de rester dans une zone autour de l’origine : un <b>losange</b> pour L1, un <b>cercle</b> pour L2. La solution est le premier point où une ellipse touche cette zone. Le losange a des coins sur les axes : on le touche souvent par un coin, où un poids vaut exactement 0 (ici $w_1=0$, « weight eliminated »). Le cercle n’a pas de coin : les poids rétrécissent sans s’annuler.</p>`,
    cards: [['why', 'Pourquoi L1 annule-t-elle des poids et pas L2 (slide 79) ?', 'La zone L1 est un losange dont les coins sont sur les axes : l’ellipse d’erreur le touche souvent en un coin, où un poids vaut 0. Le cercle de L2 n’a pas de coin.']],
    quiz: [
      [2, 'Sur la slide 75, comment est la frontière de décision du réseau non régularisé ?', ['Très sinueuse, elle épouse chaque point (overfitting)', 'Une droite', 'Absente', 'Un cercle parfait'], 'Elle sépare parfaitement ronds et triangles d’entraînement, bruit compris.', F(1, 75)],
      [3, 'Sur la slide 75, quelle est l’architecture du réseau d’exemple ?', ['5 entrées, deux couches cachées de 5 neurones ReLU, une sortie', '3 entrées, une couche cachée, une sortie', '784 entrées, 10 sorties', '5 entrées, une couche de 10 neurones sigmoïdes'], 'Input features x1…x5, Hidden layers (ReLU), Output layer ŷ.', F(1, 75)],
      [2, 'Que représentent les croix sur les neurones de la slide 76 ?', ['Des poids ramenés à presque zéro par une forte régularisation (neurones quasi éteints)', 'Des erreurs de classification', 'Des données supprimées', 'Des neurones ajoutés'], 'Le réseau devient quasi linéaire : frontière presque droite, léger underfitting.', F(1, 76)],
      [2, 'Sur la slide 79, que représentent les ellipses ?', ['Les courbes de niveau de l’erreur', 'Les données', 'Les neurones', 'Les classes'], 'Le point central est le minimum de l’erreur sans régularisation.', F(1, 79)],
      [3, 'Sur la slide 79, où se trouve la solution régularisée ?', ['Au premier point où une ellipse d’erreur touche la zone de contrainte (losange ou cercle)', 'Au centre des ellipses', 'À l’origine', 'Hors de la zone de contrainte'], 'C’est le compromis entre erreur faible et poids petits.', F(1, 79)],
      [3, 'Pourquoi la solution L1 tombe-t-elle souvent sur un axe ($w_1=0$) ?', ['Le losange a des coins sur les axes, que les ellipses touchent en premier', 'Le cercle est plus petit', 'L1 ignore l’erreur', 'Les ellipses sont centrées à l’origine'], 'D’où la parcimonie de L1 (sélection de variables).', F(1, 79)],
    ],
  });

  extend('c1-cv', {
    html: R`<p><b>Pourquoi on jette les modèles</b> : la validation croisée sert à <b>évaluer</b> une façon de faire (une architecture, des hyperparamètres), pas à produire le modèle final. Une fois la meilleure configuration choisie d’après la moyenne des $k$ scores, on la réentraîne sur toutes les données d’entraînement.</p>
<p><b>Le coût</b> : $k$ entraînements au lieu d’un. En deep learning, où un entraînement peut prendre des heures, on l’utilise surtout sur des jeux de données petits ou moyens ; $k=5$ ou $k=10$ sont les choix habituels. La moyenne des scores est plus fiable qu’un seul découpage, et leur écart-type dit si le modèle est stable.</p>`,
    quiz: [
      [3, 'À quoi sert la validation croisée, si on jette les modèles entraînés ?', ['À évaluer une configuration (architecture, hyperparamètres), qu’on réentraîne ensuite sur tout le jeu', 'À produire directement le modèle final', 'À remplacer le jeu de test', 'À accélérer l’entraînement'], 'On compare des configurations sur la moyenne des k scores.', K(1, 84)],
      [2, 'Quel est le principal coût de la validation croisée en deep learning ?', ['Il faut entraîner k modèles au lieu d’un', 'Elle demande plus de données étiquetées', 'Elle supprime la validation', 'Elle réduit l’accuracy'], 'D’où son usage surtout sur des jeux petits ou moyens.', K(1, 82)],
      [2, 'Que renseigne l’écart-type des k scores ?', ['La stabilité du modèle d’un découpage à l’autre', 'Le taux d’apprentissage optimal', 'Le nombre de couches', 'La taille du jeu de test'], 'Des scores très dispersés signalent un modèle instable ou trop peu de données.', K(1, 84)],
    ],
  });

  extend('c1-bn', {
    html: R`<p><b>La construction des slides 87-89</b> : (1) chaque exemple du batch ($x^1,x^2,x^3$) passe par la même couche $W^1$ et donne $z^1,z^2,z^3$ ; (2) on calcule $\mu$ et $\sigma$ <b>à partir de tous les $z^i$ du batch</b> (la flèche noire) ; (3) chaque $z^i$ est normalisé en $\tilde z^i=(z^i-\mu)/\sigma$ ; (4) seulement ensuite on applique l’activation (sigmoïde) qui donne $a^i$.</p>
<p><b>Pourquoi avant l’activation</b> : des $z$ centrés et réduits tombent dans la zone où la sigmoïde n’est pas saturée (autour de 0, là où sa pente est maximale) : le gradient passe mieux. C’est aussi pour cela que la BN aide contre les gradients instables.</p>
<p><b>Conséquence</b> : la normalisation d’un exemple dépend des autres exemples du batch. Au moment du test, on n’a pas de batch : on utilise une moyenne et une variance accumulées pendant l’entraînement.</p>`,
    quiz: [
      [2, 'Dans les slides 87-89, à partir de quoi $\\mu$ et $\\sigma$ sont-ils calculés ?', [R`De tous les $z^i$ du batch`, R`D’un seul $z^i$`, R`Des poids $W^1$`, R`Des sorties $a^i$`], '« μ and σ depends on zⁱ » : la flèche part de l’ensemble des z.', F(1, 88)],
      [3, 'Pourquoi normaliser avant la sigmoïde (slide 89) ?', ['Les valeurs centrées tombent dans la zone non saturée de la sigmoïde, où le gradient passe', 'Pour que les sorties somment à 1', 'Pour supprimer le biais', 'Pour réduire le nombre de neurones'], 'Autour de 0, la pente de la sigmoïde est maximale.', K(1, 89)],
      [3, 'Comment la BN fonctionne-t-elle au moment du test, sans batch ?', ['Avec une moyenne et une variance accumulées pendant l’entraînement', 'Elle est supprimée et le réseau change', 'Elle utilise un seul exemple', 'Elle utilise les statistiques du jeu de test'], 'Les statistiques mobiles remplacent celles du batch.', K(1, 87)],
      [2, 'Dans la construction des slides 87-89, dans quel ordre se font les opérations ?', ['Couche W¹ → z → calcul de μ, σ → normalisation z̃ → sigmoïde → a', 'Sigmoïde → normalisation → W¹', 'Normalisation des x → W¹ → sigmoïde sans z̃', 'W¹ → sigmoïde → normalisation'], 'La normalisation s’insère entre la couche linéaire et l’activation.', F(1, 89)],
    ],
  });

  extend('c1-nas', {
    html: R`<p><b>Commentaire de l’exemple (slide 94)</b> : en haut, le gabarit : deux couches obligatoires (cadres bleus), trois optionnelles (cadres rouges), chaque « ? » choisit son noyau dans $\{3,5,7\}$, entre une entrée image et une sortie dense à 10 classes. En bas, ce que la recherche a retenu : trois couches seulement (5×5, 7×7, 3×3, chacune avec BN). Les couches optionnelles non retenues montrent que la recherche peut aussi <b>simplifier</b> le réseau.</p>
<p><b>Stratégies de recherche</b> citées comme exemples : recherche aléatoire, renforcement (un contrôleur propose des architectures et reçoit le score comme récompense), algorithmes évolutionnaires, méthodes par gradient. <b>Évaluation à faible coût</b> : entraîner peu d’époques, sur une partie des données, ou partager les poids entre candidats.</p>`,
    quiz: [
      [2, 'Sur la slide 94, combien de couches de convolution l’architecture trouvée garde-t-elle ?', ['3', '5', '2', '1'], 'Conv 5×5, 7×7, 3×3 (+BN) : deux optionnelles sur trois ont été écartées.', F(1, 94)],
      [3, 'Dans une NAS par renforcement, que reçoit le contrôleur comme récompense ?', ['Le score de l’architecture proposée', 'Le nombre de couches', 'La taille du jeu de données', 'Le temps de calcul seul'], 'Il apprend à proposer de meilleures architectures.', K(1, 92)],
      [2, 'Comment réduire le coût d’évaluation d’un candidat en NAS ?', ['L’entraîner peu d’époques, sur une partie des données, ou partager les poids', 'L’entraîner plus longtemps', 'Tester sur le jeu de test', 'Ne jamais l’évaluer'], 'C’est l’« evaluation method » à faible coût de la slide 93.', K(1, 93)],
    ],
  });

  // =====================================================================
  // CHAPITRE 2
  // =====================================================================
  extend('c2-seq', {
    html: R`<p><b>Les exemples associés à chaque type (slide 5)</b> : one to one : classer une image ; one to many : décrire une image par une phrase (légende) ; many to one : classer le sentiment d’une phrase, ou prédire la demande de l’heure suivante à partir de 24 heures ; many to many : traduire une phrase, ou étiqueter chaque image d’une vidéo.</p>
<p><b>La notation (slide 8)</b> : le MLP entier (entrée $\in\mathbb R^3$, cachée $\in\mathbb R^3$, sortie $\in\mathbb R^1$) est redessiné en trois symboles : carré gris (vecteur d’entrée), losange bleu (couche cachée), carré vert (vecteur de sortie). Toutes les figures de RNN réutilisent ces symboles.</p>
<p><b>Les features de la slide 11</b> : pour chaque heure, on dispose de 56 features ($f_1\dots f_{56}$ : demandes passées, météo des 5 villes…) et de la demande $T$. La séquence d’entrée empile 24 heures de ces vecteurs ; la cible est la demande de l’heure suivante.</p>
<p><b>Pourquoi le temporel gagne</b> : la demande d’une heure dépend fortement des heures précédentes (inertie, rythme de la journée) et de la saisonnalité (jour/nuit, semaine, saison). Un modèle non temporel ne voit qu’une heure isolée.</p>`,
    cards: [['num', 'Combien de features par heure dans l’exemple électrique (slide 11) ?', '56 (f1 à f56), plus la demande T de l’heure ; la séquence empile 24 heures.']],
    quiz: [
      [3, 'Combien de features par heure la slide 11 indique-t-elle ?', ['56 (f1 à f56)', '24', '5', '4'], 'Chaque heure : f1 … f56 et la demande T.', F(2, 11)],
      [2, 'Traduire une phrase est un modèle :', ['many to many', 'one to many', 'many to one', 'one to one'], 'Séquence en entrée, séquence en sortie.', K(2, 5)],
      [2, 'Classer le sentiment d’un avis client (positif/négatif) est un modèle :', ['many to one', 'one to many', 'many to many', 'one to one'], 'Une séquence de mots → une étiquette.', K(2, 5)],
      [2, 'Pourquoi la demande électrique demande-t-elle un modèle temporel ?', ['Elle dépend des heures précédentes et de la saisonnalité (jour, semaine, saison)', 'Elle est constante', 'Elle ne dépend que de la météo de l’heure', 'Elle est aléatoire'], 'Le non temporel voit chaque heure isolément.', K(2, 13)],
      [2, 'Dans les figures de RNN, que représente le carré vert ?', ['Le vecteur de sortie', 'Le vecteur d’entrée', 'La couche cachée', 'La fonction de perte'], 'Notation de la slide 8.', F(2, 8)],
    ],
  });

  extend('c2-rnn', {
    html: R`<p><b>Lire les slides 15-17</b> : le même losange (la même cellule) est dessiné trois fois, pour $t-1$, $t$, $t+1$ : c’est le <b>déroulement</b> du réseau dans le temps. La flèche jaune transporte l’état caché d’un instant au suivant ; c’est la mémoire. À chaque instant, la cellule reçoit deux choses : l’entrée $x_t$ et l’état précédent $h_{t-1}$.</p>
<p><b>Pourquoi tanh</b> : elle garde l’état entre −1 et 1, ce qui évite qu’il grossisse sans limite au fil des pas.</p>
<p><b>Le rappel Python (slide 18)</b> : <code>np.dot(x, W) + b</code> donne 4 valeurs $(1{,}873;\ 2{,}077;\ 1{,}237;\ 3{,}255)$, et la sigmoïde les ramène entre 0 et 1 : $(0{,}867;\ 0{,}889;\ 0{,}775;\ 0{,}963)$. Une cellule RNN fait la même chose, avec en plus le terme $W_{hh}h_{t-1}$ et une tanh.</p>
<p><b>Entraîner un RNN</b> : on déroule le réseau sur la séquence et on rétropropage l’erreur à travers tous les pas de temps (« rétropropagation à travers le temps », BPTT). Comme les poids sont partagés, chaque pas ajoute sa contribution au même gradient, et le gradient d’un instant lointain traverse beaucoup de facteurs : d’où le vanishing gradient.</p>`,
    quiz: [
      [2, 'Que transporte la flèche jaune des slides 15 et 19 ?', ['L’état caché d’un instant au suivant', 'L’entrée x', 'La sortie y', 'Le gradient'], 'C’est la mémoire du RNN (poids $W_{hh}$).', F(2, 15)],
      [3, 'Slide 18 : que donne la sigmoïde appliquée à 1,87339572 ?', [R`$\approx0{,}867$`, R`$\approx0{,}952$`, R`$\approx0{,}5$`, R`$1{,}873$`], 'array([0.8668507, 0.88862501, 0.77508052, 0.96286266]).', F(2, 18)],
      [2, 'Pourquoi la tanh convient-elle à l’état caché d’un RNN ?', ['Elle garde l’état entre −1 et 1, il ne grossit pas sans limite', 'Elle est linéaire', 'Elle évite tout vanishing', 'Elle donne des probabilités'], 'Un état non borné pourrait exploser au fil des pas.', K(2, 19)],
      [3, 'Comment appelle-t-on la rétropropagation d’un RNN déroulé sur la séquence ?', ['La rétropropagation à travers le temps (BPTT)', 'La batch normalization', 'La validation croisée', 'L’attention'], 'L’erreur remonte à travers tous les pas de temps.', K(2, 20)],
      [2, 'Que signifie « dérouler » un RNN (slides 15-17) ?', ['Dessiner la même cellule une fois par instant, reliée par l’état caché', 'Ajouter une couche par instant avec de nouveaux poids', 'Supprimer la récurrence', 'Trier la séquence'], 'Mêmes poids à chaque copie.', F(2, 16)],
    ],
  });

  extend('c2-vanish', {
    html: R`<p><b>« What do you remark ? » (slides 24-25)</b> : la réponse attendue : la dérivée de la sigmoïde (pointillés bleus) ne dépasse jamais 0,25 et devient presque nulle dès qu’on s’éloigne de 0 ; celle de tanh monte à 1 en 0 mais retombe aussi ; seule la fonction linéaire a une dérivée constante (1). Comme la mise à jour $w_{t+1}=w_t-\alpha\,\partial L/\partial w_t$ est proportionnelle au gradient, de petits gradients font de toutes petites corrections.</p>
<p><b>Dans un RNN</b>, le gradient qui remonte du pas 24 au pas 1 traverse 23 fois la cellule : multiplié 23 fois par des facteurs souvent petits, il s’éteint. Le réseau n’apprend donc pas les dépendances lointaines (la demande d’il y a 24 heures, un mot au début d’une longue phrase). Si au contraire les facteurs sont grands (poids $W_{hh}$ importants), il explose.</p>`,
    quiz: [
      [2, 'Quelle remarque attend-on sur la slide 24 (« What do you remark ? ») ?', ['La dérivée de la sigmoïde reste petite (≤ 0,25) et s’annule loin de 0', 'La sigmoïde est linéaire', 'La dérivée vaut toujours 1', 'La sigmoïde est négative'], 'D’où des gradients minuscules après plusieurs couches.', K(2, 24)],
      [3, 'Dans un RNN déroulé sur 24 pas, combien de fois le gradient du dernier pas traverse-t-il la cellule pour atteindre le premier ?', ['23 fois', '1 fois', '24 000 fois', '0 fois'], 'Un facteur par transition entre pas : 23 multiplications.', K(2, 20)],
      [2, 'Quelle conséquence pratique a le vanishing gradient dans un RNN ?', ['Il n’apprend pas les dépendances lointaines dans la séquence', 'Il apprend trop vite', 'Il devient un CNN', 'Il ignore l’entrée courante'], 'L’influence des premiers pas sur l’apprentissage disparaît.', K(2, 22)],
    ],
  });

  extend('c2-lstm', {
    html: R`<p><b>Lire la slide 40 (overview)</b> : trois cellules LSTM côte à côte, celle du milieu mise en évidence. Deux lignes horizontales traversent chaque cellule : celle du <b>haut</b> est l’état de cellule (la mémoire à long terme), celle du <b>bas</b> l’état caché (ce que la cellule transmet et sort). Les cercles × et + sont des opérations point à point : multiplier par une porte entre 0 et 1, c’est laisser passer une fraction de l’information ; additionner, c’est ajouter de l’information nouvelle.</p>
<p><b>Pourquoi le gradient passe mieux</b> : le long de la ligne du haut, il n’y a qu’une multiplication par la porte d’oubli et une addition, pas de tanh qui écrase à chaque pas. Si la porte d’oubli reste proche de 1, l’information (et le gradient) traverse de nombreux pas presque intacte. C’est pour cela qu’on parle de mémoire « longue ».</p>
<p><b>RNN contre LSTM (slide 41)</b> : le RNN n’a qu’une couche (tanh) et une seule ligne d’état ; le LSTM a quatre couches (σ, σ, tanh, σ) et deux lignes : environ quatre fois plus de paramètres et de calcul, mais il retient l’information pertinente bien plus longtemps.</p>`,
    quiz: [
      [2, 'Sur la slide 40, que représente la ligne horizontale du haut de la cellule LSTM ?', ['L’état de cellule (la mémoire à long terme)', 'L’entrée x', 'La sortie y uniquement', 'Le gradient'], 'La ligne du bas est l’état caché.', F(2, 40)],
      [3, 'Pourquoi le gradient circule-t-il mieux le long de l’état de cellule ?', ['On n’y fait qu’une multiplication par la porte d’oubli et une addition, sans tanh qui écrase à chaque pas', 'Il n’y a aucun poids dans le LSTM', 'La sigmoïde y est remplacée par ReLU', 'Le LSTM n’est pas entraîné par gradient'], 'Avec une porte d’oubli proche de 1, l’information traverse de nombreux pas.', K(2, 40)],
      [2, 'Que fait une multiplication point à point par une porte (valeurs entre 0 et 1) ?', ['Elle laisse passer une fraction de chaque composante de l’information', 'Elle ajoute de l’information', 'Elle normalise le vecteur', 'Elle trie les valeurs'], '0 = bloquer, 1 = tout laisser passer.', K(2, 40)],
      [3, 'Combien de fois plus de paramètres qu’un RNN un LSTM de même taille d’état a-t-il environ ?', ['Environ 4 fois', 'Environ 2 fois', 'Autant', 'Environ 10 fois'], 'Quatre couches (σ, σ, tanh, σ) au lieu d’une (slide 41).', K(2, 41)],
    ],
  });

  extend('c2-tf', {
    html: R`<p><b>La démonstration Transformer Explainer (slide 56)</b> : l’outil fait tourner GPT-2 small (124 millions de paramètres) dans le navigateur. On tape un début de phrase (« Data visualization empowers users to ») et on suit chaque étape : tokens, embeddings, attention de chaque tête, MLP, probabilités du mot suivant. On peut faire varier la température et voir les probabilités changer.</p>
<p><b>GPT contre le Transformer d’origine</b> : le Transformer de 2017 (slide 23 du chapitre 1) a un encodeur et un décodeur ; GPT ne garde que la partie <b>décodeur</b> (d’où l’attention masquée) et génère le texte un token à la fois : il prédit le mot suivant, l’ajoute à l’entrée, et recommence. BERT, à l’inverse, est un encodeur (il lit toute la phrase dans les deux sens).</p>
<p><b>Pourquoi « peu intensif »</b> malgré leur taille : à longueur de séquence égale, tous les tokens sont traités en même temps (parallélisme), au lieu d’attendre l’état caché de l’instant précédent comme dans un RNN.</p>`,
    quiz: [
      [2, 'Quel modèle fait tourner Transformer Explainer ?', ['GPT-2 small', 'BERT-large', 'GPT-4', 'LeNet'], 'Environ 124 millions de paramètres, directement dans le navigateur.', K(2, 56)],
      [3, 'Quelle partie du Transformer d’origine GPT conserve-t-il ?', ['Le décodeur (attention masquée)', 'L’encodeur', 'Les deux', 'Aucune'], 'BERT, lui, est un encodeur.', K(2, 52)],
      [2, 'Comment GPT génère-t-il un texte ?', ['Il prédit le token suivant, l’ajoute à l’entrée et recommence', 'Il produit toute la phrase d’un coup', 'Il traduit depuis une autre langue', 'Il trie des mots existants'], 'Génération autorégressive, token par token.', K(2, 55)],
      [2, 'Pourquoi un Transformer est-il moins intensif qu’un RNN à longueur égale ?', ['Il traite tous les tokens en parallèle au lieu d’attendre l’état de l’instant précédent', 'Il a toujours moins de paramètres', 'Il n’a pas de couches', 'Il ne fait pas de multiplications'], 'Conclusion de la slide 57 : « low intensive ».', K(2, 57)],
    ],
  });

  extend('c2-embed', {
    html: R`<p><b>Lire les figures 46-49</b> : colonne 1, les tokens (Data, visualization, em, powers, users, to) ; colonne 2, l’identifiant de chaque token dans le vocabulaire (3145, 8123, 6919, 9621, 5679, 7586) et son vecteur ; colonne 3, la position (0 à 5) et son vecteur ; colonne 4, la somme des deux.</p>
<p><b>D’où vient le vecteur d’un token</b> : d’une grande table apprise (une ligne par token du vocabulaire, environ 50 000 tokens pour GPT-2, chacune de 768 valeurs). L’identifiant sert d’index dans la table. Des tokens de sens proche finissent avec des vecteurs proches.</p>
<p><b>Pourquoi des fragments de mots</b> : un vocabulaire de mots entiers serait énorme et ne connaîtrait pas les mots rares ou nouveaux ; avec des fragments (« em » + « powers »), on peut écrire n’importe quel mot avec un vocabulaire limité.</p>`,
    quiz: [
      [2, 'Dans la figure des slides 46-49, à quoi sert l’identifiant d’un token (3145 pour « Data ») ?', ['D’index dans la table d’embeddings apprise', 'De position dans la phrase', 'De probabilité', 'De nombre de lettres'], 'La ligne 3145 de la table donne le vecteur de 768 valeurs.', F(2, 47)],
      [3, 'Quelle position reçoit le premier token dans la figure de l’encodage positionnel ?', ['0', '1', '3145', '768'], 'Positions 0 à 5 pour les 6 tokens.', F(2, 48)],
      [2, 'Pourquoi découper les mots en fragments ?', ['Pour écrire n’importe quel mot, même rare, avec un vocabulaire limité', 'Pour réduire la dimension des vecteurs', 'Pour masquer le futur', 'Pour accélérer la softmax uniquement'], 'Ex. « empowers » = « em » + « powers ».', K(2, 46)],
      [2, 'Que se passe-t-il, après entraînement, pour des tokens de sens proche ?', ['Leurs vecteurs d’embedding sont proches', 'Ils ont le même identifiant', 'Ils ont la même position', 'Ils sont supprimés'], 'L’embedding encode le sens.', K(2, 47)],
    ],
  });

  extend('c2-attn', {
    html: R`<p><b>Lire la figure de la slide 52</b> : les points forment une matrice $6\times6$ : une ligne par token qui « regarde » (requête), une colonne par token regardé (clé). Après le masque, le <b>triangle supérieur est vide</b> : un token ne voit que lui-même et les tokens d’avant. La première ligne n’a donc qu’un point (« Data » ne peut regarder que lui-même), la dernière en a six. Après la softmax, chaque ligne somme à 1 : ce sont les poids avec lesquels on mélange les vecteurs Value.</p>
<p><b>Pourquoi diviser par $\sqrt{d_k}$</b> : un produit scalaire de vecteurs de 64 dimensions peut être grand ; sans mise à l’échelle, la softmax deviendrait presque un « tout ou rien » (saturation) et les gradients s’annuleraient.</p>
<p><b>Les 12 têtes (slide 51)</b> : la figure montre, pour la phrase « Artificial Intelligence is transforming the », les lignes Q, K, V de chaque token réparties entre têtes. Une tête peut suivre les liens grammaticaux (sujet → verbe), une autre les liens de sens ; leur concaténation donne une représentation riche.</p>`,
    cards: [['read', 'Slide 52 : pourquoi le triangle supérieur de la matrice d’attention est-il vide ?', 'C’est le masque : un token ne voit que lui-même et les tokens précédents. La 1re ligne a 1 point, la dernière 6 ; chaque ligne somme à 1 après softmax.']],
    quiz: [
      [2, 'Dans la matrice d’attention masquée de la slide 52, pourquoi le triangle supérieur est-il vide ?', ['Le masque empêche chaque token de regarder les tokens suivants', 'Ces tokens n’existent pas', 'Le dropout les a supprimés', 'Les scores y valent 1'], 'Seuls le token lui-même et les précédents restent.', F(2, 52)],
      [3, 'Combien de tokens le premier token (« Data ») peut-il regarder ?', ['Un seul : lui-même', 'Six', 'Aucun', 'Cinq'], 'Première ligne de la matrice masquée : un seul point.', F(2, 52)],
      [2, 'Après la softmax, que vaut la somme de chaque ligne de la matrice d’attention ?', ['1', '0', '6', '64'], 'Chaque ligne donne les poids de mélange des vecteurs Value.', K(2, 52)],
      [3, 'Pourquoi met-on les scores à l’échelle (division par $\\sqrt{d_k}$) ?', ['Sinon les produits scalaires sont grands et la softmax sature, ce qui annule les gradients', 'Pour masquer le futur', 'Pour normaliser les embeddings', 'Pour réduire le nombre de têtes'], 'Avec $d_k=64$, on divise par 8.', K(2, 52)],
      [2, 'Quelle phrase illustre la figure du multi-head splitting (slide 51) ?', ['« Artificial Intelligence is transforming the »', '« The cat sitting on the roof meowed »', '« Data visualization empowers users to »', '« How are you »'], 'Chaque token a ses lignes Q, K, V réparties entre les têtes.', F(2, 51)],
    ],
  });

  extend('c2-out', {
    html: R`<p><b>Lire la figure du MLP (slide 54)</b> : chaque token (Data, visualization, em, powers, users, to) passe par le <b>même</b> MLP, indépendamment des autres : la représentation s’élargit (vector(3072)) puis se resserre. Le mot « Residual » au-dessus indique une connexion résiduelle : l’entrée du bloc est ajoutée à sa sortie, ce qui aide le gradient à traverser les nombreux blocs empilés (12 dans GPT-2 small).</p>
<p><b>Lire le tableau de la slide 55</b> : colonnes Tokens, Logits, Scaled logits (÷ température 0,8), Top-k (les 5 premiers gardés, les autres à $-\infty$), Softmax. Les logits sont très proches (−135,91 à −138,05) : la softmax ne regarde que les <b>écarts</b> entre eux, d’où 54,67 % pour « visualize » malgré des logits négatifs.</p>
<p><b>Ensuite</b>, on tire le mot suivant selon ces probabilités (ou on prend le plus probable), on l’ajoute à la phrase et on recommence tout le passage dans le réseau.</p>`,
    quiz: [
      [2, 'Dans la figure de la slide 54, le MLP traite-t-il les tokens ensemble ou séparément ?', ['Séparément : le même MLP est appliqué à chaque token', 'Ensemble, comme l’attention', 'Seul le dernier token passe dans le MLP', 'Il ne traite que les tokens masqués'], 'L’échange d’information entre tokens se fait dans l’attention ; le MLP transforme chaque token.', F(2, 54)],
      [3, 'Que signifie le mot « Residual » sur la figure du MLP ?', ['Une connexion résiduelle : l’entrée du bloc est ajoutée à sa sortie', 'Un résidu d’erreur à minimiser', 'Les tokens non utilisés', 'Le reste de la division par la température'], 'Elle aide le gradient à traverser les nombreux blocs empilés.', F(2, 54)],
      [3, 'Les logits de la slide 55 sont tous négatifs. Pourquoi « visualize » obtient-il pourtant 54,67 % ?', ['La softmax ne dépend que des écarts entre logits', 'Les logits négatifs sont ignorés', 'La température rend les logits positifs', 'Top-k fixe les probabilités'], 'Ajouter une constante à tous les logits ne change pas la softmax.', F(2, 55)],
      [2, 'Que fait le modèle une fois le mot suivant choisi ?', ['Il l’ajoute à l’entrée et recommence pour prédire le suivant', 'Il s’arrête toujours', 'Il retraduit la phrase', 'Il réentraîne ses poids'], 'Génération autorégressive.', K(2, 55)],
    ],
  });
})();
