// Chapitre 1, seconde partie : diagnostiquer et régulariser (overfitting, CNN, biais et variance, métriques, régularisation,
// validation croisée, batch normalization, NAS). Source : Chapter 01_2026.pdf, slides 50 à 94.
(function () {
  const R = String.raw, dl = COURSE.dl, g = dl.gens;
  const S = n => `Ch. 1, slide ${n}`;

  COURSE.add({
    id: 'c1b', kind: 'Chapitre 1 (2e partie)', seen: '2026-11-24',
    title: 'Diagnostiquer et régulariser un réseau profond',
    short: 'Ch. 1 B · Diagnostic & régularisation',
    source: 'Chapter 01_2026.pdf · slides 50-94',
    pitch: 'Lire les courbes, reconnaître le sur-apprentissage, les CNN, le découpage train/validation/test, biais et variance, les métriques de classification, L1/L2, dropout, validation croisée, batch normalization, et la recherche automatique d’architecture.',
    sections: [
      // ------------------------------------------------------------------
      {
        id: 'c1-overfit', title: 'Le sur-apprentissage (overfitting)', slides: '50-52, 65',
        summary: 'Un modèle en overfitting apprend les données d’entraînement « par cœur » et ne généralise pas : il est très bon sur le train, mauvais sur le test ; six causes possibles, de la petite taille du jeu de données au trop grand nombre d’époques.',
        fiche: R`
${dl.why(R`<p>Le but n’est pas de réussir l’entraînement mais de bien prédire des données jamais vues. Tout le reste du chapitre (régularisation, dropout, validation croisée…) sert à combattre ce problème.</p>`)}
${dl.def(R`<b>Overfitting</b> : le modèle apprend les données d’entraînement « par cœur » et ne peut donc pas généraliser sur d’autres données (slide 52). Il performe très bien sur le train et pas sur le test (slide 73).`)}
<h4>Les six causes possibles (slide 51)</h4>
${dl.ul([R`Jeux de données de <b>petite taille</b>`, R`Données de <b>faible qualité</b>`, R`<b>Déséquilibre de classes</b>`, R`<b>Modèle trop complexe</b>`, R`<b>Trop d’époques</b> d’entraînement`, R`Choix d’<b>hyperparamètres</b>`])}
<h4>Les trois dessins (slide 52, source Montesinos López et al., 2022)</h4>
<p>a) <b>Under-fitting</b> : une droite qui sépare mal croix et ronds. b) <b>Appropriate-fitting</b> : une courbe souple qui suit la forme. c) <b>Over-fitting</b> : une frontière tortueuse qui contourne chaque point, y compris le bruit.</p>
${dl.ex(R`<p>Courbes de la slide 50 (et 65) : la <b>training loss</b> (bleue) descend jusqu’à presque 0 ; la <b>test loss</b> (rouge) baisse puis stagne autour de 10 en oscillant. L’écart qui se creuse = overfitting. Côté accuracy : train ≈ 0,995, test ≈ 0,98.</p>`, 'Lire les courbes')}
${dl.traps([R`Overfitting ≠ mauvais score d’entraînement : c’est l’<b>écart</b> train/test qui compte (train excellent, test moins bon).`, R`Un modèle <b>trop simple</b> ne fait pas d’overfitting mais de l’underfitting.`, R`Le déséquilibre de classes et les hyperparamètres font partie des causes listées : piège classique dans un QCM « laquelle n’est pas une cause ».`])}
${dl.recap([R`Par cœur sur le train, mauvais sur le test.`, R`6 causes : petit jeu, mauvaise qualité, déséquilibre, modèle trop complexe, trop d’époques, hyperparamètres.`, R`Se lit dans l’écart entre training loss et test loss.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-dropout', title: 'Le dropout', slides: '53-54',
        summary: 'Le dropout désactive aléatoirement une fraction des neurones (des connexions entre deux couches) pendant l’entraînement ; le taux peut être réglé couche par couche ; il limite l’overfitting.',
        fiche: R`
${dl.why(R`<p>Si un neurone peut compter sur ses voisins, le réseau développe des co-adaptations fragiles qui collent au jeu d’entraînement. En éteignant des neurones au hasard, on force chacun à être utile seul : le réseau généralise mieux.</p>`)}
${dl.def(R`<b>Dropout</b> : supprimer des connexions entre 2 couches <b>à l’entraînement</b>.<br><b>Taux de dropout</b> : % de neurones désactivés aléatoirement à l’entraînement.<br>Le taux peut être défini <b>pour chaque couche</b> du réseau.<br>Source : Srivastava, Hinton, Krizhevsky, Sutskever, Salakhutdinov (2014), JMLR 15, 1929-1958.`)}
<p>Slide 53 : (a) Standard Neural Net, toutes les connexions ; (b) After applying dropout, des neurones barrés et leurs connexions absentes.</p>
${dl.ex(R`<p>Amélioration n° 4 sur MNIST : 5 couches + ReLU + rate decay + <b>dropout (75 %)</b> → <b>98,2 %</b>, et les loss train/val restent proches. Dans le CNN de la slide 61 : <code>Dropout(0,2)</code> après chaque convolution.</p>`)}
${dl.plus(R`<p>À l’inférence (test), le dropout est désactivé : tous les neurones travaillent, et les activations sont mises à l’échelle pour garder la même espérance qu’à l’entraînement.</p>`)}
${dl.traps([R`Le dropout s’applique <b>pendant l’entraînement</b>, pas au test.`, R`Il désactive des neurones <b>aléatoirement</b>, à chaque mini-batch différemment, pas toujours les mêmes.`, R`Il sert contre l’overfitting, pas contre le vanishing gradient.`])}
${dl.recap([R`Éteindre au hasard une fraction des neurones pendant l’entraînement.`, R`Taux réglable par couche ; CNN du cours : 0,2 ; MNIST : 75 %.`, R`Srivastava et al., 2014.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-cnn', title: 'Les réseaux de neurones convolutionnels (CNN)', slides: '57-61, 63',
        summary: 'Un CNN fait glisser des filtres sur l’image (convolution, avec un stride) pour produire des feature maps, réduit leur taille par pooling, puis classe avec des couches denses ; il garde l’information spatiale et atteint 99 % sur MNIST.',
        fiche: R`
${dl.why(R`<p>Le MLP aplatit l’image et perd l’information 2D. Le CNN exploite le voisinage des pixels : un même petit filtre détecte un motif (bord, texture) partout dans l’image, avec beaucoup moins de paramètres.</p>`)}
<h4>Convolution, feature maps, stride (slides 57-58)</h4>
${dl.def(R`<b>Convolution</b> : un filtre (ex. $3\times3$) glisse sur l’image ; à chaque position, somme des produits terme à terme → une valeur de la <b>feature map</b>. Plusieurs filtres → plusieurs feature maps (slide 57 : trois cartes de contours d’une forêt).<br><b>Stride</b> : le pas de déplacement du filtre. Stride = 1 : on avance d’un pixel ; stride = 2 : de deux pixels, la feature map est environ deux fois plus petite.`)}
<h4>Pooling (slide 59)</h4>
${dl.def(R`<b>Max pooling</b> : on garde le maximum de chaque bloc. Il est <b>inséré entre deux convolutions successives</b>, <b>réduit la taille spatiale progressivement ainsi que le nombre de paramètres</b>, et <b>aide au contrôle du sur-apprentissage</b>.`)}
${dl.ex(R`<p>Matrice $4\times4$ : lignes $(0,1,0,7)$, $(4,8,2,4)$, $(7,6,5,0)$, $(3,3,2,9)$. Max pooling $2\times2$ → $\begin{pmatrix}8&7\\7&9\end{pmatrix}$ : $\max(0,1,4,8)=8$, $\max(0,7,2,4)=7$, $\max(7,6,3,3)=7$, $\max(5,0,2,9)=9$.</p>`, 'Le max pooling de la slide 59')}
<h4>Les deux architectures du cours</h4>
<p><b>Slide 60</b> (Zhao et Liu, 2020, type LeNet) : entrée $32\times32$ → convolution $5\times5$ → C1 : feature maps $28\times28$ → sous-échantillonnage $2\times2$ → S1 : $14\times14$ → convolution $5\times5$ → C2 : $10\times10$ → sous-échantillonnage $2\times2$ → S2 : $5\times5$ → couches entièrement connectées n1, n2 → sortie (10 chiffres). Deux blocs : <b>feature extraction</b> puis <b>classification</b>.</p>
<p><b>Slide 61</b> (CNN entraîné, <b>99 %</b>) : Conv2d(1→32, 3×3) + ReLU → Dropout(0,2) → Conv2d(32→32, 3×3) + ReLU → Dropout(0,2) → MaxPool2d(2×2) → Flatten → Linear(4608→128) + ReLU → Linear(128→NUM_CLASSES).</p>
${dl.ex(R`<p>$28\times28$ → conv $3\times3$ → $26\times26$ → conv $3\times3$ → $24\times24$ → pooling → $12\times12$, avec 32 canaux : $32\times12\times12=4\,608$. Paramètres : conv1 $1\cdot32\cdot9+32=320$ ; conv2 $32\cdot32\cdot9+32=9\,248$ ; dense 1 $4608\cdot128+128=589\,952$.</p>`, 'D’où vient le 4 608 ?')}
${dl.plus(R`<p>Taille de sortie générale : $\left\lfloor\frac{n+2p-k}{s}\right\rfloor+1$ ($n$ taille d’entrée, $k$ filtre, $p$ padding, $s$ stride). Sans padding, stride 1 : $n-k+1$.</p>`)}
<p>Slide 63 (CNN Explainer, poloclub.github.io/cnn-explainer) : <b>couche d’entrée</b> : image 2D (CNN 2D) ou 3D (CNN 3D) ; <b>applications</b> : classification, régression ; <b>exemples</b> : classification d’images, détection d’objets.</p>
${dl.traps([R`Le pooling n’a <b>pas de paramètres</b> à apprendre : il réduit la taille, il ne « filtre » pas.`, R`Stride 2 réduit la taille de la feature map ; il ne double pas le nombre de filtres.`, R`Un filtre couvre <b>tous</b> les canaux d’entrée : Conv2d(32→32, 3×3) a $3\cdot3\cdot32$ poids par filtre.`, R`Le CNN de la slide 61 a <b>un seul</b> MaxPool, après les deux convolutions.`])}
${dl.recap([R`Convolution → feature maps ; stride = pas du filtre.`, R`Max pooling : entre deux convolutions, réduit taille et paramètres, aide contre l’overfitting.`, R`LeNet : 32→28→14→10→5 ; CNN du cours : 28→26→24→12, 4 608 → 128 → 10, 99 %.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-split', title: 'Entraînement, validation et test', slides: '62',
        summary: 'On entraîne sur le training set, on évalue et on ajuste le modèle avec le validation set, on choisit le meilleur modèle sur la validation, puis on confirme ses résultats une seule fois sur le test set.',
        fiche: R`
${dl.why(R`<p>Si on règle le modèle en regardant le test, le test n’est plus une mesure honnête de la généralisation : on a « appris » le test. Un troisième jeu, la validation, sert aux réglages.</p>`)}
${dl.def(R`<b>Phase d’entraînement</b> : former le modèle avec l’ensemble d’<b>apprentissage</b> → l’évaluer avec l’ensemble de <b>validation</b> → modifier le modèle en fonction des résultats de validation → recommencer.<br>
<b>Phase de test</b> : choisir le modèle qui a obtenu les meilleurs résultats <b>avec l’ensemble de validation</b> → confirmer les résultats avec l’ensemble d’<b>évaluation</b> (le test set).`)}
${dl.ex(R`<p>Tu hésites entre dropout 0,2 et 0,5 : tu entraînes les deux sur le train, tu compares sur la validation, tu gardes le meilleur, et tu annonces son score sur le test (mesuré une fois, à la fin).</p>`)}
${dl.traps([R`Le meilleur modèle se choisit sur la <b>validation</b>, pas sur le test.`, R`Le test set sert à <b>confirmer</b>, jamais à modifier le modèle.`, R`Validation et test ne sont pas synonymes, même si les courbes MNIST disent parfois « test loss » pour ce qui joue le rôle de validation.`])}
${dl.recap([R`Train : apprendre. Validation : régler et choisir. Test : confirmer une fois.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-biasvar', title: 'Biais, variance, et que faire', slides: '65-69, 91',
        summary: 'Un biais élevé (erreur forte dès l’entraînement) signale un modèle trop simple : réseau plus grand ; une variance élevée (bon sur le train, mauvais en validation) signale un modèle trop sensible : plus de données et de régularisation.',
        fiche: R`
${dl.why(R`<p>Avant de corriger un modèle, il faut savoir de quoi il souffre. Deux chiffres suffisent (erreur d’entraînement, erreur de validation), et le remède n’est pas le même.</p>`)}
${dl.def(R`<b>Variance</b> : erreur due à la sensibilité du modèle aux petites fluctuations du jeu d’entraînement. Variance élevée : beaucoup d’attention aux données d’entraînement, ne généralise pas ; très bon sur le train, erreurs élevées en test (ou validation).<br>
<b>Biais</b> : différence entre la prédiction moyenne du modèle et les valeurs correctes. Biais élevé : peu d’attention aux données, le modèle simplifie trop ; erreur élevée sur le train <b>et</b> le test.`)}
<h4>Le tableau du chat (slide 69)</h4>
${dl.table(['Erreur d’entraînement', 'Erreur de validation', 'Diagnostic'], [['1 %', '12 %', '<b>High variance</b>'], ['15 %', '1 % (voir encadré)', '<b>High bias</b>'], ['20 %', '30 %', '<b>High bias & variance</b>'], ['1 %', '1,5 %', '<b>Low bias & variance</b>']])}
${dl.slide(R`<p>Colonne « high bias » : la slide écrit 15 % / 1 %. Dans l’exemple d’origine (Andrew Ng), c’est 15 % / <b>16 %</b> : une erreur de validation plus basse que celle d’entraînement serait étrange. Ce qui fait le diagnostic : <b>15 % d’erreur dès l’entraînement</b> (un humain reconnaît un chat sans se tromper). Si le QCM reprend le tableau tel quel, la réponse attendue reste « High bias ».</p>`)}
<h4>Que faire ? (conclusion, slide 91)</h4>
${dl.def(R`<b>High bias ?</b> (regarder l’erreur d’<b>entraînement</b>) : oui → <b>Bigger network</b> (couches et architecture), puis on recommence.<br>
Non → <b>High variance ?</b> (regarder l’erreur de <b>test</b>) : oui → <b>More data & regularization</b> (couches et architecture), puis on recommence.<br>
Non → <b>DONE</b>.`)}
${dl.ex(R`<p>Train 2 %, validation 14 % : biais faible, variance élevée → plus de données, régularisation (L2, dropout, augmentation). Train 18 %, validation 19 % : biais élevé → réseau plus grand, entraîner plus longtemps ; ajouter des données n’aidera pas.</p>`)}
${dl.traps([R`Le biais se lit sur l’erreur d’<b>entraînement</b>, la variance sur l’<b>écart</b> validation − entraînement.`, R`Plus de données ne guérit pas un biais élevé ; un réseau plus grand peut aggraver une variance élevée.`, R`L’ordre de l’organigramme : on traite le biais d’abord, puis la variance.`])}
${dl.recap([R`Biais = trop simple (erreur train haute) → réseau plus grand.`, R`Variance = trop sensible (écart train/val) → plus de données + régularisation.`, R`Tableau : 1/12 variance ; 15/1 (16) biais ; 20/30 les deux ; 1/1,5 bon.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-metrics', title: 'Les métriques de classification', slides: '70-71',
        summary: 'Accuracy (part de bonnes réponses), précision (parmi les positifs prédits, combien sont vrais), rappel (parmi les vrais positifs, combien sont trouvés), F1 (moyenne harmonique), matrice de confusion, courbes précision-rappel et ROC (TPR contre FPR en faisant varier le seuil).',
        fiche: R`
${dl.why(R`<p>L’accuracy seule trompe quand les classes sont déséquilibrées (99 % de « pas de feu » : un modèle qui dit toujours « pas de feu » a 99 % d’accuracy et ne sert à rien). Précision et rappel disent quel type d’erreur on fait.</p>`)}
${dl.def(R`<b>Accuracy</b> : % d’échantillons correctement classés.<br>
<b>Precision</b> : parmi les prédictions positives, combien sont vraiment positives ? $\frac{TP}{TP+FP}$<br>
<b>Recall</b> : parmi les vrais positifs, combien sont correctement identifiés ? $\frac{TP}{TP+FN}$<br>
<b>F1 score</b> : moyenne harmonique de la précision et du rappel : $2\frac{P\cdot R}{P+R}$<br>
<b>Matrice de confusion</b> : confusions entre classes.<br>
<b>Courbe précision-rappel</b> : compromis entre précision et rappel.<br>
<b>Courbe ROC</b> : le rappel (TPR) en fonction du taux de faux positifs (FPR).`)}
${dl.ex(R`<p>Classe positive : feu. Feu réel : <b>40 TP</b>, <b>10 FN</b> (prédits fumée). Fumée réelle : <b>5 FP</b> (prédits feu), <b>45 TN</b>. Total 100.</p>
<p>Accuracy $=\frac{40+45}{100}=0{,}85$ · Precision $=\frac{40}{45}=0{,}8889$ · Recall $=\frac{40}{50}=0{,}8$ · F1 $=2\frac{0{,}8889\cdot0{,}8}{1{,}6889}=84{,}21\,\%$ · TPR $=0{,}8$ · FPR $=\frac{5}{5+45}=0{,}1$.</p>
<p>Point de la courbe ROC : $(FPR;TPR)=(0{,}10;\ 0{,}80)$. On fait <b>varier le seuil</b> pour obtenir les autres points de la courbe.</p>`, 'Feu contre fumée (slide 71)')}
${dl.traps([R`Précision et rappel ont le même numérateur (TP) ; le dénominateur change : FP pour la précision, FN pour le rappel.`, R`F1 est une moyenne <b>harmonique</b>, pas arithmétique : $(0{,}8889+0{,}8)/2=0{,}844\neq0{,}8421$.`, R`ROC : abscisse FPR, ordonnée TPR (= rappel). La diagonale correspond au hasard.`, R`Les formules de la slide sont écrites sans parenthèses (« TP + TN / TP + TN + FP + FN ») : il faut évidemment lire $\frac{TP+TN}{TP+TN+FP+FN}$.`])}
${dl.recap([R`P = TP/(TP+FP) ; R = TP/(TP+FN) ; F1 harmonique.`, R`Feu/fumée : 0,85 ; 0,8889 ; 0,8 ; 84,21 % ; FPR 0,1.`, R`ROC = TPR contre FPR, en faisant varier le seuil.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-reg', title: 'La régularisation L1 et L2', slides: '73-79, 90',
        summary: 'La régularisation ajoute à la perte une pénalité sur les poids (λ Σ|w| pour L1, λ Σ w² pour L2) : on accepte une erreur d’entraînement un peu plus haute pour des poids plus petits, donc un modèle plus simple qui généralise mieux.',
        fiche: R`
${dl.why(R`<p>L’overfitting vient souvent de réseaux trop complexes, aux poids très grands qui épousent le bruit. Pénaliser la taille des poids simplifie le modèle sans changer son architecture.</p>`)}
<h4>La boîte à outils (slide 73)</h4>
${dl.table(['Pour prévenir l’overfitting', 'Pour améliorer entraînement et généralisation'], [['L1 & L2 regularization', 'Cross-validation'], ['Dropout', 'Batch normalization'], ['Data augmentation', ''], ['Early stopping', '']])}
${dl.def(R`Sans régularisation : $Loss=\sum_{i=1}^n(y_i-f(x_i))^2$<br>
$Loss_{L1}=\sum_{i=1}^n(y_i-f(x_i))^2+\lambda\sum_{j=1}^4|w_j|$ $\qquad$ $Loss_{L2}=\sum_{i=1}^n(y_i-f(x_i))^2+\lambda\sum_{j=1}^4 w_j^2$<br>
(4 poids dans l’exemple de la slide 77.)`)}
<h4>Ce qu’en dit le cours (slides 76, 78, 79)</h4>
${dl.ul([R`La régularisation <b>pénalise les coefficients</b> ; en deep learning, elle pénalise les <b>matrices de poids</b> des nœuds.`, R`Coefficient de régularisation <b>élevé</b> : poids proches de zéro → réseau linéaire très simple, léger <b>underfitting</b>. Il faut trouver le meilleur compromis.`, R`On <b>accepte une erreur d’entraînement un peu plus élevée</b> pour réduire la magnitude des poids et limiter la complexité.`, R`Poids plus petits → modèle plus simple qui évite l’overfitting.`, R`<b>λ</b> : l’hyperparamètre de régularisation, à optimiser.`, R`<b>L2</b> = <b>weight decay</b> : force les poids à décroître vers zéro (<b>mais pas exactement zéro</b>).`, R`<b>L1</b> : pénalise la valeur absolue ; des poids <b>peuvent</b> être réduits à zéro.`])}
<p>Slide 79 : <b>No regularization</b> (minimise seulement l’erreur, grands poids, modèle complexe, risque d’overfitting) ; <b>L1 (Lasso)</b> : encourage la parcimonie, contrainte $|w_1|+|w_2|\le C$ (losange), certains poids exactement nuls (sélection de variables), modèle parcimonieux ; <b>L2 (Ridge)</b> : rétrécit les poids, contrainte $w_1^2+w_2^2\le C$ (cercle), poids plus petits, modèle plus stable.</p>
${dl.ex(R`<p>PyTorch (slide 90) : <b>L1</b> à la main : <code>loss += 1e-4 * sum(p.abs().sum() for p in self.parameters())</code>. <b>L2</b> par l’optimiseur : <code>SGD(self.parameters(), lr=1e-3, weight_decay=1e-4)</code>. Ici $\lambda=10^{-4}$ dans les deux cas, et lr $=10^{-3}$.</p>`, 'Le code de la slide 90')}
${dl.traps([R`L2 ramène vers zéro <b>sans</b> annuler ; c’est L1 qui peut annuler (losange : les coins sont sur les axes).`, R`λ trop grand → underfitting (pas seulement « moins d’overfitting »).`, R`Lasso = L1, Ridge = L2 (pas l’inverse).`, R`Dans PyTorch, <code>weight_decay</code> réalise L2 ; L1 doit être ajouté à la loss à la main.`, R`Cross-validation et batch normalization sont classés par le cours dans « améliorer l’entraînement et la généralisation », pas dans « prévenir l’overfitting ».`])}
${dl.recap([R`L1 : $\lambda\sum|w|$, poids nuls, Lasso, losange.`, R`L2 : $\lambda\sum w^2$, weight decay, Ridge, cercle, jamais exactement nul.`, R`λ grand → poids ≈ 0 → underfitting ; compromis à trouver.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-cv', title: 'La validation croisée (k-fold)', slides: '81-84',
        summary: 'On découpe le jeu en k plis à peu près égaux ; chaque pli sert une fois de test pendant que les k − 1 autres servent à l’entraînement ; on résume les k scores. Chaque donnée est testée une fois et entraîne k − 1 fois.',
        fiche: R`
${dl.why(R`<p>Avec un seul découpage train/validation, le score dépend de la chance du découpage, et réutiliser toujours les mêmes données de validation peut mener à l’overfitting. La validation croisée utilise tout le jeu pour l’entraînement <b>et</b> pour la validation.</p>`)}
${dl.def(R`<b>Validation croisée</b> : technique de validation qui estime comment les résultats d’une analyse statistique se généraliseront à un jeu indépendant. Aussi appelée <b>K-fold cross-validation</b>. À la fin, chaque point a été utilisé <b>une fois</b> dans le jeu de test et <b>$k-1$ fois</b> dans le jeu d’entraînement.`)}
<h4>Le processus (slide 84)</h4>
<ol><li><b>Mélanger</b> le jeu de données aléatoirement.</li><li>Le découper en <b>$k$ groupes</b>.</li><li>Pour chaque groupe : le prendre comme jeu de test (hold out) ; prendre les autres comme jeu d’entraînement ; entraîner un modèle et l’évaluer sur le test ; <b>garder le score et jeter le modèle</b>.</li><li><b>Résumer</b> la qualité du modèle avec l’échantillon de scores.</li></ol>
${dl.ex(R`<p>Slide 83 : $k=5$. Itération 1 : pli 1 en test (ronds blancs), plis 2 à 5 en entraînement (ronds noirs) ; itération 2 : pli 2 en test ; … ; itération 5 : pli 5 en test. Avec 1 000 exemples : 200 en test et 800 en entraînement à chaque itération, 5 modèles entraînés.</p>`)}
${dl.traps([R`On <b>jette</b> le modèle de chaque itération : on garde seulement le score.`, R`Chaque point : 1 fois en test, $k-1$ fois en entraînement (pas $k$ fois).`, R`On mélange <b>avant</b> de découper.`])}
${dl.recap([R`$k$ plis ; chacun test une fois ; $k-1$ en entraînement.`, R`Mélanger, découper, boucler (garder le score, jeter le modèle), résumer.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-bn', title: 'La batch normalization', slides: '86-90',
        summary: 'Après chaque mise à jour, les activations d’une couche peuvent beaucoup varier (entraînement instable) ; la batch normalization les centre et les réduit sur le mini-batch (moyenne 0, variance 1) puis les remet à l’échelle, ce qui stabilise et accélère l’entraînement.',
        fiche: R`
${dl.why(R`<p>Chaque couche apprend sur les sorties de la précédente. Si ces sorties changent d’échelle à chaque batch, la couche suivante court après une cible mouvante : gradients instables, apprentissage lent, initialisation délicate.</p>`)}
${dl.def(R`<b>But</b> : stabiliser et accélérer l’entraînement.<br><b>Problème</b> : après chaque batch, les poids sont mis à jour et peuvent causer une grande variation des activations des couches → entraînement instable.<br><b>Conséquences</b> : gradients instables, entraînement lent, initialisation complexe.<br><b>Solution</b> : normaliser les activations pour qu’elles soient centrées et équilibrées (<b>moyenne 0, variance 1</b>) et les <b>remettre à l’échelle</b>.`)}
${dl.def(R`$$\mu_B=\frac1m\sum_{i=1}^m x_i\qquad\sigma_B^2=\frac1m\sum_{i=1}^m(x_i-\mu_B)^2\qquad\hat x_i=\frac{x_i-\mu_B}{\sqrt{\sigma_B^2+\epsilon}}$$ $m$ = taille du mini-batch ; $\epsilon$ = petite constante qui évite la division par zéro.`)}
<p>Slides 87-89 : les entrées $x^1,x^2,x^3$ passent par la même couche $W^1$ et donnent $z^1,z^2,z^3$. <b>$\mu$ et $\sigma$ dépendent des $z^i$</b> (calculés sur le batch), puis $\tilde z^i=\frac{z^i-\mu}{\sigma}$, et enfin l’activation (sigmoïde) donne $a^i$. La normalisation se place <b>entre la couche linéaire et l’activation</b>.</p>
${dl.ex(R`<p>PyTorch (slide 90) : <code>nn.Linear(20, 64)</code>, <code>nn.BatchNorm1d(64)</code>, <code>nn.ReLU()</code>. Le 64 de BatchNorm1d est le nombre de sorties de la couche linéaire. Batch $(1;3;5;7)$ : $\mu=4$, $\sigma^2=5$, la valeur 7 devient $\frac{3}{\sqrt5}\approx1{,}34$.</p>`)}
${dl.plus(R`<p>La « remise à l’échelle » se fait avec deux paramètres appris par neurone, $y=\gamma\hat x+\beta$ (Ioffe et Szegedy, 2015) : le réseau peut ainsi retrouver une autre moyenne et une autre variance s’il en a besoin.</p>`)}
${dl.traps([R`On divise par l’<b>écart-type</b> $\sqrt{\sigma_B^2+\epsilon}$, pas par la variance.`, R`La variance du batch se calcule avec $\frac1m$ (pas $\frac1{m-1}$).`, R`Les statistiques sont celles du <b>mini-batch</b>, pas de tout le jeu de données.`, R`Le cours range la BN dans les techniques qui améliorent entraînement et généralisation, et parmi les solutions à l’exploding gradient (slide 18).`, R`Dans le code, BN se place après Linear et <b>avant</b> ReLU.`])}
${dl.recap([R`Problème : activations qui varient à chaque batch → instable.`, R`$\hat x=(x-\mu_B)/\sqrt{\sigma_B^2+\epsilon}$, puis remise à l’échelle.`, R`Linear → BatchNorm1d(64) → ReLU.`])}`,
      },
      // ------------------------------------------------------------------
      {
        id: 'c1-nas', title: 'La recherche d’architecture neuronale (NAS)', slides: '92-94',
        summary: 'Au lieu de dessiner le réseau à la main, un algorithme cherche la meilleure architecture : un espace de recherche, une stratégie de recherche et une méthode d’évaluation, en boucle jusqu’à épuiser le budget ou obtenir un modèle assez bon.',
        fiche: R`
${dl.why(R`<p>Le nombre de couches, la taille des noyaux, les connexions : ces choix ont été faits à la main pendant tout le chapitre (MLP1 → CNN). La NAS automatise cette exploration.</p>`)}
${dl.def(R`<b>NAS</b> : domaine de recherche très actif <b>depuis 2017</b>. Au lieu de concevoir un réseau à la main, un algorithme cherche pour toi. Idée : pour un jeu de données, définir un <b>espace de recherche</b> d’architectures, puis une <b>stratégie</b> pour trouver la meilleure.<br>
Évolution : des approches par <b>apprentissage par renforcement</b>, très coûteuses en calcul, vers des méthodes plus efficaces : <b>partage de poids</b> (weight sharing), estimation de performance <b>sans entraînement</b> (training-free), etc. (Elsken, Metzen, Hutter, JMLR 2019).`)}
${dl.table(['Étape', 'Question', 'Exemple'], [
  ['<b>Search space</b>', 'Que peut-on faire varier ?', 'Nombre de couches, tailles de noyaux, types d’opérations, connexions'],
  ['<b>Search strategy</b>', 'Comment explorer l’espace et choisir le prochain candidat à évaluer ?', 'Renforcement, évolution, aléatoire…'],
  ['<b>Evaluation method</b>', 'Comment évaluer un candidat ? L’entraîner, ou estimer sa performance à faible coût ?', 'Entraînement complet, partage de poids, training-free'],
])}
<p>On répète « jusqu’à ce que le <b>budget</b> soit utilisé ou que le modèle soit <b>assez bon</b> ».</p>
${dl.ex(R`<p>Slide 94 : espace de recherche : noyau $k\in\{3,5,7\}$, nombre de couches de <b>2 à 5</b> (2 obligatoires, 3 optionnelles), avec BN, avec convolution ; entrée : images, sortie : Dense 10 classes. Résultat de la recherche : <b>Conv 5×5 + BN → Conv 7×7 + BN → Conv 3×3 + BN → Dense 10 classes</b> (3 couches). Si seul le noyau varie : $3^2+3^3+3^4+3^5=360$ architectures possibles.</p>`)}
${dl.traps([R`Les trois composantes sont <b>espace, stratégie, évaluation</b> (pas « données, modèle, perte »).`, R`La NAS par renforcement est la version <b>coûteuse</b> du début ; les méthodes récentes visent à réduire ce coût.`, R`Dans l’exemple, les couches 1 et 2 sont obligatoires, 3 à 5 optionnelles : le résultat en garde 3.`])}
${dl.recap([R`NAS : un algorithme cherche l’architecture (depuis 2017).`, R`Espace → stratégie → évaluation, en boucle jusqu’au budget.`, R`Résultat de l’exemple : Conv 5×5, 7×7, 3×3 (+BN), Dense 10.`])}`,
      },
    ],

    cards: [
      ...dl.cards('c1-overfit', [
        ['def', 'Définition de l’overfitting selon le cours.', 'Le modèle apprend les données d’entraînement « par cœur » et ne peut pas généraliser : très bon sur le train, mauvais sur le test.'],
        ['num', 'Les six causes possibles de l’overfitting (slide 51).', 'Petit jeu de données, données de faible qualité, déséquilibre de classes, modèle trop complexe, trop d’époques, choix d’hyperparamètres.'],
        ['read', 'Comment reconnaître l’overfitting sur des courbes ?', 'La training loss continue de baisser tandis que la test/validation loss stagne ou remonte : l’écart se creuse.'],
        ['trap', 'Un modèle trop simple fait-il de l’overfitting ?', 'Non, de l’underfitting (dessin a de la slide 52).'],
        ['why', 'Pourquoi l’overfitting est-il le problème central du chapitre ?', 'Le but est de bien prédire des données jamais vues ; un modèle qui colle au train (bruit compris) échoue en test. Régularisation, dropout, validation croisée servent à le combattre.'],
      ]),
      ...dl.cards('c1-dropout', [
        ['def', 'Qu’est-ce que le dropout et le taux de dropout ?', 'Supprimer des connexions entre 2 couches à l’entraînement ; le taux = % de neurones désactivés aléatoirement. Réglable par couche.'],
        ['why', 'Pourquoi le dropout réduit-il l’overfitting ?', 'Chaque neurone ne peut plus compter sur des voisins précis : moins de co-adaptations, un réseau plus robuste.'],
        ['trap', 'Le dropout est-il actif au test ?', 'Non, seulement pendant l’entraînement.'],
        ['num', 'Quels taux de dropout dans le cours ?', 'MNIST amélioration 4 : 75 % ; CNN de la slide 61 : 0,2 après chaque convolution.'],
      ]),
      ...dl.cards('c1-cnn', [
        ['def', 'Les trois rôles du pooling selon la slide 59.', 'Inséré entre deux convolutions successives ; réduit progressivement la taille spatiale et le nombre de paramètres ; aide à contrôler l’overfitting.'],
        ['num', 'Max pooling 2×2 de (0,1,0,7 / 4,8,2,4 / 7,6,5,0 / 3,3,2,9) ?', '(8, 7 / 7, 9).'],
        ['num', 'Tailles de l’architecture LeNet de la slide 60.', '32×32 → C1 28×28 → S1 14×14 → C2 10×10 → S2 5×5 → dense → sortie.'],
        ['num', 'D’où vient le 4 608 du CNN de la slide 61 ?', '28 → 26 → 24 (deux conv 3×3) → 12 (pooling), 32 canaux : 32 × 12 × 12 = 4 608.'],
        ['why', 'Pourquoi un CNN fait-il mieux qu’un MLP sur des images ?', 'Il garde l’information 2D (voisinage des pixels) et partage les poids d’un filtre sur toute l’image.'],
        ['trap', 'Le pooling a-t-il des poids à apprendre ?', 'Non : il prend un maximum. Il réduit pourtant le nombre de paramètres des couches suivantes (feature maps plus petites).'],
        ['def', 'Qu’est-ce que le stride ?', 'Le pas de déplacement du filtre : 1 pixel (stride 1) ou 2 pixels (stride 2, feature map environ deux fois plus petite).'],
      ]),
      ...dl.cards('c1-split', [
        ['def', 'Rôle des trois ensembles.', 'Apprentissage : former le modèle. Validation : l’évaluer et le modifier, choisir le meilleur. Test (évaluation) : confirmer les résultats.'],
        ['why', 'Pourquoi ne pas régler le modèle sur le test ?', 'Le test ne mesurerait plus la généralisation : on l’aurait indirectement appris.'],
        ['trap', 'Sur quel ensemble choisit-on le meilleur modèle ?', 'Sur la validation. Le test confirme seulement.'],
        ['decide', 'Tu compares deux taux de dropout. Où compares-tu ?', 'Sur la validation ; le score final annoncé vient du test.'],
      ]),
      ...dl.cards('c1-biasvar', [
        ['def', 'Biais et variance selon le cours.', 'Biais : écart entre la prédiction moyenne et la vérité (modèle trop simple, erreur haute train et test). Variance : sensibilité aux fluctuations du train (bon train, mauvais test).'],
        ['num', 'Le tableau du chat : 1/12, 15/1, 20/30, 1/1,5 ?', 'High variance ; High bias ; High bias & variance ; Low bias & variance.'],
        ['decide', 'Organigramme de la conclusion (slide 91).', 'High bias (erreur train) ? → bigger network. Sinon high variance (erreur test) ? → more data & regularization. Sinon → done.'],
        ['trap', 'Ajouter des données aide-t-il un modèle à biais élevé ?', 'Non : il faut un réseau plus grand (ou une meilleure architecture).'],
        ['why', 'Pourquoi le cas 15 % / 1 % est-il étrange ?', 'Une validation meilleure que l’entraînement est inhabituelle : l’exemple d’origine est 15 % / 16 %. Le diagnostic vient des 15 % d’erreur d’entraînement : biais élevé.'],
      ]),
      ...dl.cards('c1-metrics', [
        ['def', 'Formules de la précision et du rappel.', 'Précision $\\frac{TP}{TP+FP}$ ; rappel $\\frac{TP}{TP+FN}$.'],
        ['num', 'Exemple feu/fumée (40, 10, 5, 45) : les métriques.', 'Accuracy 0,85 ; précision 0,8889 ; rappel 0,8 ; F1 84,21 % ; TPR 0,8 ; FPR 0,1.'],
        ['read', 'Que représente la courbe ROC ?', 'Le rappel (TPR) en fonction du FPR, en faisant varier le seuil de décision.'],
        ['trap', 'F1 = moyenne arithmétique de P et R ?', 'Non, moyenne harmonique $2\\frac{PR}{P+R}$.'],
        ['why', 'Pourquoi l’accuracy ne suffit-elle pas ?', 'Avec des classes déséquilibrées, prédire toujours la classe majoritaire donne une bonne accuracy et un modèle inutile.'],
      ]),
      ...dl.cards('c1-reg', [
        ['def', 'Pertes régularisées L1 et L2.', '$\\sum(y_i-f(x_i))^2+\\lambda\\sum|w_j|$ et $\\sum(y_i-f(x_i))^2+\\lambda\\sum w_j^2$.'],
        ['why', 'Pourquoi accepter une erreur d’entraînement plus élevée ?', 'Pour réduire la magnitude des poids et la complexité du modèle : il généralise mieux.'],
        ['trap', 'Lequel peut annuler exactement des poids, L1 ou L2 ?', 'L1 (Lasso, losange). L2 (Ridge, weight decay) les rapproche de zéro sans les annuler.'],
        ['decide', 'λ très grand : que se passe-t-il ?', 'Poids proches de zéro, réseau quasi linéaire : léger underfitting.'],
        ['num', 'Code PyTorch de la slide 90 pour L1 et L2.', 'L1 : loss += 1e-4 * sum(p.abs().sum() …). L2 : SGD(params, lr=1e-3, weight_decay=1e-4).'],
        ['def', 'Les techniques de la slide 73 et leur rangement.', 'Prévenir l’overfitting : L1 & L2, dropout, data augmentation, early stopping. Améliorer entraînement et généralisation : cross-validation, batch normalization.'],
      ]),
      ...dl.cards('c1-cv', [
        ['def', 'Le processus de validation croisée (slide 84).', 'Mélanger ; découper en k groupes ; pour chaque groupe : test = ce groupe, entraînement = les autres, entraîner, évaluer, garder le score, jeter le modèle ; résumer les scores.'],
        ['num', 'Combien de fois chaque point sert-il en test et en entraînement ?', '1 fois en test, k − 1 fois en entraînement.'],
        ['why', 'Pourquoi la validation croisée ?', 'Utiliser tout le jeu pour l’entraînement et la validation, et éviter l’overfitting dû à la réutilisation des mêmes données de validation.'],
        ['trap', 'Que fait-on du modèle entraîné à chaque itération ?', 'On le jette : seul le score est gardé.'],
      ]),
      ...dl.cards('c1-bn', [
        ['def', 'Formules de la batch normalization.', '$\\mu_B=\\frac1m\\sum x_i$, $\\sigma_B^2=\\frac1m\\sum(x_i-\\mu_B)^2$, $\\hat x_i=\\frac{x_i-\\mu_B}{\\sqrt{\\sigma_B^2+\\epsilon}}$.'],
        ['why', 'Quel problème la BN résout-elle ?', 'Après chaque batch, les poids changent et les activations varient beaucoup : entraînement instable, gradients instables, lent, initialisation complexe.'],
        ['trap', 'Divise-t-on par la variance ou par l’écart-type ?', 'Par l’écart-type $\\sqrt{\\sigma_B^2+\\epsilon}$.'],
        ['decide', 'Où placer la BN dans le code de la slide 90 ?', 'nn.Linear(20, 64) → nn.BatchNorm1d(64) → nn.ReLU() : entre la couche linéaire et l’activation.'],
      ]),
      ...dl.cards('c1-nas', [
        ['def', 'Les trois composantes de la NAS.', 'Search space, search strategy, evaluation method ; on boucle jusqu’à épuiser le budget ou avoir un modèle assez bon.'],
        ['why', 'Pourquoi la NAS a-t-elle évolué depuis le renforcement ?', 'Les approches par renforcement étaient très coûteuses en calcul : on est passé au partage de poids et à l’estimation sans entraînement.'],
        ['num', 'Résultat de la NAS de la slide 94.', 'Conv 5×5 + BN → Conv 7×7 + BN → Conv 3×3 + BN → Dense 10 classes.'],
        ['trap', 'Depuis quand la NAS est-elle un domaine très actif ?', 'Depuis 2017.'],
      ]),
    ],

    quiz: [
      ...dl.quiz('c1-overfit', [
        [1, 'Comment le cours définit-il l’overfitting ?', ['Le modèle apprend les données d’entraînement par cœur et ne généralise pas', 'Le modèle est trop simple pour les données', 'Le modèle n’a pas assez été entraîné', 'Le modèle est bon sur le test mais pas sur le train'], 'Slide 52 : « apprend les données d’entraînement par cœur, et ne peut donc généraliser ».', S(52)],
        [2, 'Laquelle de ces propositions n’est PAS une cause d’overfitting listée slide 51 ?', ['Un taux d’apprentissage trop petit', 'Le déséquilibre de classes', 'Trop d’époques d’entraînement', 'Le choix d’hyperparamètres'], 'Les 6 causes : petit jeu, faible qualité, déséquilibre de classes, modèle trop complexe, trop d’époques, hyperparamètres.', S(51)],
        [2, 'Laquelle de ces causes figure dans la liste de la slide 51 ?', ['Des données de faible qualité', 'Un réseau trop petit', 'Trop peu d’époques', 'Une batch normalization'], 'Faible qualité des données : oui. Un réseau trop petit causerait plutôt de l’underfitting.', S(51)],
        [2, 'Sur des courbes, quel signe indique l’overfitting ?', ['La training loss baisse tandis que la test loss stagne ou remonte', 'Les deux loss restent élevées', 'La training loss remonte', 'Les deux accuracy sont égales'], 'Slide 50 : l’écart entre les courbes bleue (train) et rouge (test).', S(50)],
        [1, 'Dans les trois dessins de la slide 52, lequel montre une frontière qui contourne chaque point ?', ['Over-fitting', 'Under-fitting', 'Appropriate-fitting', 'Aucun'], 'a) droite = under, b) courbe souple = appropriate, c) frontière tortueuse = over.', S(52)],
        [3, 'Sur la slide 50, vers quelle valeur la test loss (cross-entropy) stagne-t-elle ?', ['Environ 10', 'Environ 0', 'Environ 20', 'Environ 1'], 'La courbe rouge descend de 20 puis oscille autour de 10, la bleue tend vers 0-1.', S(50)],
        [2, 'Un modèle très bon sur le train et mauvais sur le test souffre de :', ['Overfitting (variance élevée)', 'Underfitting (biais élevé)', 'Vanishing gradient', 'Neurones morts'], 'C’est la définition (slide 73) et le profil « high variance » (slide 67).', S(73)],
      ]),
      ...dl.quiz('c1-dropout', [
        [1, 'Que fait le dropout selon la slide 53 ?', ['Supprimer des connexions entre 2 couches à l’entraînement', 'Supprimer des couches entières définitivement', 'Supprimer des exemples du jeu de données', 'Réduire le taux d’apprentissage'], 'Dropout : supprimer des connexions entre 2 couches à l’entraînement.', S(53)],
        [2, 'Qu’appelle-t-on le taux de dropout ?', ['Le % de neurones désactivés aléatoirement à l’entraînement', 'Le % de données retirées', 'Le % de poids mis à zéro définitivement', 'Le % d’époques sautées'], R`Slide 53 : c’est une proportion de neurones éteints au hasard à chaque passage d’entraînement ; les données et les poids ne sont pas supprimés.`, S(53)],
        [2, 'Le taux de dropout peut-il varier d’une couche à l’autre ?', ['Oui, il peut être défini pour chaque couche', 'Non, il est global', 'Seulement pour la couche de sortie', 'Seulement pour les CNN'], '« Taux de dropout : peut être défini pour chaque couche du réseau ».', S(53)],
        [2, 'Qui sont les auteurs de l’article de référence sur le dropout (2014) ?', ['Srivastava, Hinton, Krizhevsky, Sutskever, Salakhutdinov', 'Ioffe et Szegedy', 'Rumelhart, Hinton, Williams', 'LeCun, Bottou, Bengio, Haffner'], 'JMLR 15, 1929-1958.', S(53)],
        [3, 'Quel taux de dropout le CNN de la slide 61 utilise-t-il ?', ['0,2 après chaque convolution', '0,75 après la couche dense', '0,5 partout', 'Aucun dropout'], 'Conv2d → Dropout(0,2) → Conv2d → Dropout(0,2) → MaxPool…', S(61)],
        [2, 'Pendant quelle phase le dropout est-il actif ?', ['L’entraînement uniquement', 'Le test uniquement', 'Les deux', 'Aucune, il s’applique aux données'], 'À l’inférence, tous les neurones sont utilisés.', S(53)],
        [3, 'Contre quel problème le dropout est-il principalement utilisé ?', ['L’overfitting', 'Le vanishing gradient', 'Les neurones morts', 'L’underfitting'], 'Slide 73 : il fait partie des techniques pour prévenir l’overfitting.', S(73)],
      ]),
      ...dl.quiz('c1-cnn', [
        [1, 'Que produit le passage d’un filtre de convolution sur une image ?', ['Une feature map', 'Une matrice de confusion', 'Un vecteur one-hot', 'Une probabilité'], 'Slide 57 : CNN & Feature Maps.', S(57)],
        [1, 'Que désigne le stride ?', ['Le pas de déplacement du filtre', 'La taille du filtre', 'Le nombre de filtres', 'Le nombre de couches'], 'Slide 58 : stride 1 ou 2.', S(58)],
        [2, 'Que vaut le max pooling 2×2 de la matrice (0,1,0,7 / 4,8,2,4 / 7,6,5,0 / 3,3,2,9) ?', ['(8, 7 / 7, 9)', '(8, 7 / 6, 9)', '(4, 7 / 7, 9)', '(13, 13 / 19, 16)'], 'Max de chaque bloc 2×2 : 8, 7, 7, 9.', S(59)],
        [2, 'Où le max pooling est-il inséré selon la slide 59 ?', ['Entre deux convolutions successives', 'Avant la première convolution', 'Après la softmax', 'Dans la fonction de perte'], R`Slide 59 : on alterne convolution et pooling (comme les sous-échantillonnages S1 et S2 de la slide 60).`, S(59)],
        [2, 'Lequel de ces effets n’est PAS attribué au pooling par la slide 59 ?', ['Augmenter le nombre de filtres', 'Réduire la taille spatiale', 'Réduire le nombre de paramètres', 'Aider à contrôler l’overfitting'], 'Les trois autres sont listés.', S(59)],
        [2, 'Dans l’architecture de la slide 60, quelle est la taille des feature maps C1 ?', ['28×28', '32×32', '14×14', '10×10'], 'Entrée 32×32, convolution 5×5 → 28×28.', S(60)],
        [3, 'Dans la slide 60, quelle est la taille des feature maps S2 ?', ['5×5', '10×10', '14×14', '7×7'], '32 → 28 (C1) → 14 (S1) → 10 (C2) → 5 (S2).', S(60)],
        [2, 'Dans la slide 60, quels sont les deux grands blocs du CNN ?', ['Feature extraction et classification', 'Encodeur et décodeur', 'Attention et MLP', 'Forward et backward'], 'Les convolutions/sous-échantillonnages extraient, les couches fully connected classent.', S(60)],
        [3, 'Dans le CNN de la slide 61, combien d’entrées a la première couche Linear ?', [R`$4\,608$`, R`$784$`, R`$128$`, R`$18\,432$`], R`Linear(4608 → 128) : $32\times12\times12$.`, S(61)],
        [3, 'Pourquoi 4 608 dans le CNN de la slide 61 ?', ['28→26→24 par deux conv 3×3, puis 12 par pooling, ×32 canaux', '28×28×32/5', '24×24×8', '32×32×4,5'], R`$32\times12\times12=4\,608$.`, S(61)],
        [2, 'Quel score atteint le CNN de la slide 61 ?', ['99 %', '98,2 %', '96 %', '92 %'], R`Slide 61 : 99 %, contre 98,2 % pour le meilleur MLP ; la courbe val_acc est proche de train_acc.`, S(61)],
        [3, 'Combien de MaxPool le CNN de la slide 61 contient-il ?', ['Un seul, après les deux convolutions', 'Un après chaque convolution', 'Aucun', 'Trois'], 'Conv, Dropout, Conv, Dropout, MaxPool2d(2×2), Flatten, Linear, Linear.', S(61)],
        [3, 'Combien de paramètres a Conv2d(32 → 32, 3×3) avec biais ?', [R`$9\,248$`, R`$9\,216$`, R`$320$`, R`$1\,056$`], R`$3\cdot3\cdot32\cdot32+32=9\,248$.`, S(61)],
        [2, 'Selon la slide 63, quelle est l’entrée d’un CNN ?', ['Une image 2D (CNN 2D) ou 3D (CNN 3D)', 'Un vecteur one-hot', 'Une séquence de tokens', 'Une matrice de confusion'], 'Slide 63 : input layer 2D ou 3D ; applications classification, régression.', S(63)],
        [2, 'Quelles applications la slide 63 cite-t-elle pour les CNN ?', ['Classification et régression', 'Génération de texte uniquement', 'Clustering uniquement', 'Compression de données'], 'Exemples : classification d’images, détection d’objets.', S(63)],
        [3, 'Le pooling a-t-il des paramètres à apprendre ?', ['Non', 'Oui, un par pixel', 'Oui, autant qu’un filtre 2×2', 'Oui, un biais par canal'], 'Le max pooling prend un maximum : aucune pondération apprise. Il réduit pourtant les paramètres des couches suivantes.', S(59)],
        [2, 'Quel outil interactif le cours recommande-t-il pour visualiser un CNN ?', ['CNN Explainer (poloclub)', 'Transformer Explainer', 'TensorBoard', 'Netron'], 'https://poloclub.github.io/cnn-explainer/ (slide 63, réf. [31]).', S(63)],
      ]),
      ...dl.quiz('c1-split', [
        [1, 'Sur quel ensemble le meilleur modèle est-il choisi ?', ['L’ensemble de validation', 'L’ensemble de test', 'L’ensemble d’entraînement', 'N’importe lequel'], 'Slide 62 : « Choisir le modèle qui a obtenu les meilleurs résultats avec l’ensemble de validation ».', S(62)],
        [1, 'À quoi sert l’ensemble de test (évaluation) ?', ['Confirmer les résultats du modèle choisi', 'Ajuster les hyperparamètres', 'Entraîner le modèle', 'Choisir le taux de dropout'], '« Confirmer les résultats de l’ensemble d’évaluation ».', S(62)],
        [2, 'Dans la phase d’entraînement de la slide 62, que fait-on après avoir évalué sur la validation ?', ['On modifie le modèle en fonction des résultats de validation', 'On évalue sur le test', 'On arrête', 'On mélange les données'], 'Boucle : former → évaluer (validation) → modifier → former…', S(62)],
        [3, 'Pourquoi ne faut-il pas utiliser le test pour choisir entre deux modèles ?', ['Le test ne mesurerait plus honnêtement la généralisation', 'Le test est trop petit', 'Le test ne contient pas d’étiquettes', 'Le test sert à l’entraînement'], 'Choisir sur le test revient à l’ajuster indirectement.', S(62)],
      ]),
      ...dl.quiz('c1-biasvar', [
        [1, 'Erreur d’entraînement 1 %, erreur de validation 12 % : diagnostic ?', ['High variance', 'High bias', 'High bias & variance', 'Low bias & variance'], 'Slide 69, première colonne.', S(69)],
        [2, 'Erreur d’entraînement 20 %, de validation 30 % : diagnostic ?', ['High bias & variance', 'High variance', 'High bias', 'Low bias & variance'], 'Erreur train haute (biais) et écart de 10 points (variance).', S(69)],
        [1, 'Erreur d’entraînement 1 %, de validation 1,5 % : diagnostic ?', ['Low bias & variance', 'High variance', 'High bias', 'High bias & variance'], 'Slide 69, dernière colonne.', S(69)],
        [2, 'Erreur d’entraînement 15 %, de validation 16 % : diagnostic ?', ['High bias', 'High variance', 'Low bias & variance', 'High bias & variance'], 'Erreur élevée dès l’entraînement, faible écart : biais. (Sur la slide 69 la colonne « High Bias » affiche 15 % / 1 %, l’exemple d’origine est 15 % / 16 %.)', S(69)],
        [2, 'Comment le cours définit-il la variance ?', ['L’erreur due à la sensibilité du modèle aux petites fluctuations du jeu d’entraînement', 'L’écart entre la prédiction moyenne et la vérité', 'La dispersion des étiquettes', 'La variance des poids'], R`Slide 67 : un modèle à variance élevée réagit aux détails (et au bruit) du jeu d’entraînement ; « l’écart entre prédiction moyenne et vérité » est la définition du biais.`, S(67)],
        [2, 'Comment le cours définit-il le biais ?', ['La différence entre la prédiction moyenne du modèle et les valeurs correctes', 'La sensibilité aux fluctuations du train', 'Le terme b du perceptron', 'L’erreur sur le test uniquement'], 'Slide 68. Piège : rien à voir avec le biais b du neurone.', S(68)],
        [2, 'Selon la slide 68, un biais élevé donne :', ['Une erreur élevée sur le train et sur le test', 'Une erreur faible sur le train et élevée sur le test', 'Une erreur nulle sur le train', 'Un modèle qui apprend par cœur'], 'Le modèle simplifie trop la solution.', S(68)],
        [2, 'Selon l’organigramme de la slide 91, que faire en cas de biais élevé ?', ['Un réseau plus grand (bigger network)', 'Plus de données et de régularisation', 'Réduire le nombre de couches', 'Arrêter l’entraînement'], 'High bias → Bigger network (layers & architecture).', S(91)],
        [2, 'Selon la slide 91, que faire en cas de variance élevée ?', ['Plus de données et de régularisation', 'Un réseau plus grand', 'Supprimer la validation', 'Augmenter le taux d’apprentissage'], 'High variance → More data & regularization.', S(91)],
        [3, 'Dans l’organigramme de la slide 91, quelle erreur regarde-t-on pour le biais, puis pour la variance ?', ['L’erreur d’entraînement, puis l’erreur de test', 'L’erreur de test, puis l’erreur d’entraînement', 'L’accuracy, puis la loss', 'La loss de validation dans les deux cas'], 'High Bias : « Training error » ; High Variance : « Test error ».', S(91)],
        [3, 'Ton modèle a 18 % d’erreur en entraînement et 19 % en validation. Quelle action est inutile en priorité ?', ['Collecter beaucoup plus de données', 'Agrandir le réseau', 'Changer d’architecture', 'Entraîner plus longtemps'], 'Biais élevé : plus de données ne réduit pas l’erreur d’entraînement.', S(91)],
        [3, 'Que montre la slide 66 (Bias & Variance) ?', ['Les trois dessins under-fitting, appropriate-fitting, over-fitting', 'Une matrice de confusion', 'Une courbe ROC', 'Un tableau d’erreurs'], 'Under-fitting ↔ biais élevé ; over-fitting ↔ variance élevée.', S(66)],
      ]),
      ...dl.quiz('c1-metrics', [
        [1, 'Quelle est la formule de la précision ?', [R`$\frac{TP}{TP+FP}$`, R`$\frac{TP}{TP+FN}$`, R`$\frac{TP+TN}{TP+TN+FP+FN}$`, R`$\frac{FP}{FP+TN}$`], 'Parmi les prédictions positives, combien sont vraies.', S(70)],
        [1, 'Quelle est la formule du rappel (recall) ?', [R`$\frac{TP}{TP+FN}$`, R`$\frac{TP}{TP+FP}$`, R`$\frac{TN}{TN+FP}$`, R`$\frac{FP}{FP+TN}$`], 'Parmi les vrais positifs, combien sont retrouvés.', S(70)],
        [2, 'Exemple feu/fumée (TP 40, FN 10, FP 5, TN 45) : accuracy ?', [R`$0{,}85$`, R`$0{,}80$`, R`$0{,}8889$`, R`$0{,}40$`], R`$\frac{TP+TN}{TP+TN+FP+FN}=\frac{40+45}{100}=0{,}85$. 0,8889 est la précision et 0,80 le rappel.`, S(71)],
        [2, 'Même exemple : précision ?', [R`$0{,}8889$`, R`$0{,}8$`, R`$0{,}85$`, R`$0{,}9$`], R`$\frac{TP}{TP+FP}=\frac{40}{45}=0{,}8889$ : sur 45 alarmes « feu », 40 sont de vrais feux.`, S(71)],
        [2, 'Même exemple : rappel ?', [R`$0{,}8$`, R`$0{,}8889$`, R`$0{,}85$`, R`$0{,}9$`], R`$\frac{TP}{TP+FN}=\frac{40}{50}=0{,}8$ : sur 50 vrais feux, 40 sont détectés (10 manqués).`, S(71)],
        [3, 'Même exemple : F1-score ?', [R`$84{,}21\,\%$`, R`$84{,}44\,\%$`, R`$85\,\%$`, R`$71{,}1\,\%$`], R`$2\cdot\frac{0{,}8889\cdot0{,}8}{1{,}6889}=0{,}8421$. 84,44 % est la moyenne arithmétique (piège).`, S(71)],
        [2, 'Même exemple : FPR ?', [R`$0{,}1$`, R`$0{,}2$`, R`$0{,}111$`, R`$0{,}05$`], R`$FP/(FP+TN)=5/50$.`, S(71)],
        [3, 'Dans l’exemple feu/fumée, quel point de la courbe ROC obtient-on ?', ['(0,10 ; 0,80)', '(0,80 ; 0,10)', '(0,89 ; 0,80)', '(0,15 ; 0,85)'], 'Abscisse FPR = 0,1 ; ordonnée TPR = 0,8 (point affiché sur la slide 71).', S(71)],
        [2, 'Que trace la courbe ROC selon la slide 70 ?', ['Le rappel en fonction du taux de faux positifs', 'La précision en fonction du rappel', 'La loss en fonction des époques', 'L’accuracy en fonction du seuil'], '« ROC Curve : Plots Recall against False Positive Rate ».', S(70)],
        [2, 'Comment obtient-on les autres points de la courbe ROC ?', ['En faisant varier le seuil de décision', 'En changeant de jeu de données', 'En ajoutant des époques', 'En changeant de fonction de perte'], '« Vary the thresholds to complete the curve ».', S(71)],
        [2, 'Que décrit la courbe précision-rappel ?', ['Le compromis entre précision et rappel', 'L’évolution de la loss', 'Le rappel contre le FPR', 'La confusion entre classes'], R`Slide 70 : en changeant le seuil, gagner en rappel fait souvent perdre en précision ; la courbe montre ce compromis. Le rappel contre le FPR, c’est la ROC.`, S(70)],
        [2, 'Le F1-score est la moyenne ___ de la précision et du rappel.', ['harmonique', 'arithmétique', 'géométrique', 'quadratique'], 'Slide 70 : « Harmonic mean of Precision and Recall ».', S(70)],
        [3, 'Dans l’exemple, combien d’images de feu ont été prises pour de la fumée ?', ['10 (faux négatifs)', '5 (faux positifs)', '45', '40'], 'Ligne Fire (real), colonne Smoke (prediction) : 10 = FN.', S(71)],
        [3, 'Pourquoi l’accuracy seule peut-elle tromper ?', ['Avec des classes déséquilibrées, prédire toujours la majorité donne une accuracy élevée', 'Elle ne tient pas compte des vrais positifs', 'Elle est toujours inférieure au F1', 'Elle dépend du taux d’apprentissage'], 'D’où précision, rappel, F1 et courbes.', S(70)],
      ]),
      ...dl.quiz('c1-reg', [
        [1, 'Selon la slide 73, quelles techniques servent à prévenir l’overfitting ?', ['L1 & L2, dropout, data augmentation, early stopping', 'Cross-validation et batch normalization', 'ReLU et Leaky ReLU', 'Softmax et one-hot'], 'Cross-validation et batch normalization sont rangées dans « améliorer l’entraînement et la généralisation ».', S(73)],
        [2, 'Dans quelle catégorie la slide 73 range-t-elle la batch normalization ?', ['Améliorer l’entraînement et la généralisation', 'Prévenir l’overfitting', 'Fonctions d’activation', 'Métriques'], 'Avec la cross-validation.', S(73)],
        [1, 'Quelle pénalité ajoute la régularisation L1 ?', [R`$\lambda\sum_j|w_j|$`, R`$\lambda\sum_j w_j^2$`, R`$\lambda\max_j|w_j|$`, R`$\lambda\sum_j\sqrt{w_j}$`], R`Slide 77 : somme des valeurs absolues des poids, multipliée par λ ; elle peut annuler des poids (Lasso).`, S(77)],
        [1, 'Quelle pénalité ajoute la régularisation L2 ?', [R`$\lambda\sum_j w_j^2$`, R`$\lambda\sum_j|w_j|$`, R`$\lambda\sum_j w_j$`, R`$\sqrt{\lambda\sum_j w_j}$`], R`Slide 77 : somme des carrés des poids, multipliée par λ ; c’est le weight decay (Ridge).`, S(77)],
        [2, 'Quel autre nom le cours donne-t-il à la régularisation L2 ?', ['Weight decay', 'Lasso', 'Dropout', 'Early stopping'], 'Slide 78 : « weight decay as it forces the weights to decay towards zero ».', S(78)],
        [2, 'Que dit la slide 78 de la régularisation L2 ?', ['Elle force les poids vers zéro, mais pas exactement zéro', 'Elle met des poids exactement à zéro', 'Elle augmente les poids', 'Elle supprime des couches'], '« towards zero (but not exactly zero) ».', S(78)],
        [2, 'Quelle régularisation peut réduire des poids exactement à zéro ?', ['L1', 'L2', 'Les deux toujours', 'Aucune'], 'L1 (Lasso) : sélection de variables, modèle parcimonieux.', S(79)],
        [2, 'Sur la slide 79, quelle forme a la contrainte de L1 ?', ['Un losange', 'Un cercle', 'Un carré aligné sur la courbe', 'Une ellipse'], R`$|w_1|+|w_2|\le C$ : losange (diamond) ; L2 : cercle.`, S(79)],
        [2, 'Lasso et Ridge correspondent respectivement à :', ['L1 et L2', 'L2 et L1', 'Dropout et L2', 'L1 et batch normalization'], R`Slide 79 : L1 (Lasso) encourage la parcimonie (poids nuls) ; L2 (Ridge) rétrécit les poids.`, S(79)],
        [2, 'Que se passe-t-il avec un coefficient de régularisation très élevé ?', ['Les poids sont proches de zéro : réseau très simple, léger underfitting', 'Overfitting garanti', 'Les poids explosent', 'Aucun effet'], R`Slide 76 : la pénalité domine la perte, les matrices de poids tendent vers zéro ; d’où la recherche du meilleur compromis.`, S(76)],
        [2, 'Que représente λ ?', ['L’hyperparamètre de régularisation, à optimiser', 'Le taux d’apprentissage', 'Le nombre de poids', 'Le taux de dropout'], R`Slide 78 : λ dose la pénalité ; c’est un hyperparamètre choisi (par validation), pas un poids appris.`, S(78)],
        [3, 'Dans le code de la slide 90, comment la L2 est-elle appliquée ?', [R`<code>SGD(self.parameters(), lr=1e-3, weight_decay=1e-4)</code>`, R`<code>loss += 1e-4 * sum(p.abs().sum() ...)</code>`, R`<code>nn.BatchNorm1d(64)</code>`, R`<code>nn.Dropout(0.2)</code>`], 'weight_decay de l’optimiseur = L2 ; la somme des valeurs absolues = L1.', S(90)],
        [3, 'Quelle valeur de λ le code L1 de la slide 90 utilise-t-il ?', [R`$10^{-4}$`, R`$10^{-3}$`, R`$0{,}1$`, R`$1$`], 'loss += 1e-4 * sum(…). (lr = 1e-3 dans la ligne L2.)', S(90)],
        [2, 'Avec régularisation, qu’accepte-t-on selon la slide 78 ?', ['Une erreur d’entraînement un peu plus élevée', 'Une erreur de test plus élevée', 'Plus de paramètres', 'Un entraînement sans validation'], 'Pour réduire la magnitude des poids et limiter la complexité.', S(78)],
        [3, 'Sur la slide 79, quel modèle obtient-on sans régularisation ?', ['Grands poids, modèle complexe, risque d’overfitting', 'Poids nuls, modèle parcimonieux', 'Petits poids, modèle stable', 'Modèle linéaire'], '« No regularization (minimize only the error) : Weights large values (risk of overfitting), Complex model ».', S(79)],
        [3, 'Dans les formules de la slide 77, combien de poids la somme de pénalité parcourt-elle ?', ['4', 'n', '3', '10'], R`$\sum_{j=1}^4$ : le petit réseau d’exemple.`, S(77)],
      ]),
      ...dl.quiz('c1-cv', [
        [1, 'Quel autre nom porte la validation croisée du cours ?', ['K-fold cross-validation', 'Hold-out validation', 'Bootstrap', 'Early stopping'], R`Slide 82 : le jeu est divisé en k plis (folds), d’où « k-fold ».`, S(82)],
        [2, 'Combien de fois chaque observation sert-elle au test en validation croisée ?', ['Une fois', 'k fois', 'k − 1 fois', 'Jamais'], 'Slide 81 : une fois en test, k − 1 fois en entraînement.', S(81)],
        [2, 'Quelle est la première étape du processus de la slide 84 ?', ['Mélanger le jeu de données aléatoirement', 'Entraîner un modèle sur tout le jeu', 'Choisir k', 'Calculer la moyenne des scores'], 'Shuffle, split en k groupes, boucle, résumé.', S(84)],
        [2, 'Que fait-on du modèle entraîné à chaque itération ?', ['On garde son score et on jette le modèle', 'On le garde pour le moyenner', 'On le réentraîne sur le test', 'On le combine avec les autres'], '« Retain the evaluation score and discard the model ».', S(84)],
        [2, 'Dans l’illustration de la slide 83, combien de plis ?', ['5', '10', '3', '4'], 'k = 5 : itérations 1 à 5, un pli de test différent à chaque fois.', S(83)],
        [3, 'Validation croisée à 5 plis sur 1 000 exemples : combien servent à l’entraînement à chaque itération ?', ['800', '200', '1 000', '4 000'], 'k − 1 = 4 plis de 200.', S(83)],
        [2, 'Pourquoi la validation croisée selon la slide 81 ?', ['Réutiliser toujours les mêmes données de validation peut causer de l’overfitting', 'Elle accélère l’entraînement', 'Elle supprime le besoin de données de test', 'Elle remplace la régularisation'], 'Et elle permet d’utiliser tout le jeu pour l’entraînement et la validation (slide 82).', S(81)],
        [3, 'Dans quelle catégorie la slide 73 range-t-elle la validation croisée ?', ['Améliorer l’entraînement et la généralisation', 'Prévenir l’overfitting', 'Optimiseurs', 'Fonctions de perte'], 'Avec la batch normalization.', S(73)],
      ]),
      ...dl.quiz('c1-bn', [
        [1, 'Quel est le but de la batch normalization selon la slide 86 ?', ['Stabiliser et accélérer l’entraînement', 'Réduire le nombre de paramètres', 'Augmenter le dropout', 'Remplacer la softmax'], '« Stabilize and speed up neural network training ».', S(86)],
        [2, 'Quel problème la BN vise-t-elle ?', ['Après chaque batch, les poids changent et les activations varient beaucoup : entraînement instable', 'Les données d’entrée sont trop nombreuses', 'Le réseau a trop peu de couches', 'Les étiquettes sont bruitées'], R`Slide 86 : chaque mise à jour change la distribution des activations vues par la couche suivante ; la BN les recentre à chaque mini-batch.`, S(86)],
        [2, 'Quelles conséquences la slide 86 cite-t-elle ?', ['Gradients instables, entraînement lent, initialisation complexe', 'Overfitting, underfitting, neurones morts', 'Perte de l’information 2D', 'Explosion du nombre de paramètres'], R`Slide 86 : « unstable gradients, slow training and complex initialization ».`, S(86)],
        [2, 'Quelle est la formule de normalisation de la BN ?', [R`$\hat x_i=\frac{x_i-\mu_B}{\sqrt{\sigma_B^2+\epsilon}}$`, R`$\hat x_i=\frac{x_i-\mu_B}{\sigma_B^2+\epsilon}$`, R`$\hat x_i=\frac{x_i}{\mu_B}$`, R`$\hat x_i=x_i-\sigma_B$`], 'On divise par l’écart-type (avec ε), pas par la variance.', S(86)],
        [2, 'Vers quelle moyenne et quelle variance la BN ramène-t-elle les activations ?', ['Moyenne 0, variance 1', 'Moyenne 1, variance 0', 'Moyenne 0,5, variance 0,25', 'Moyenne 0, variance 0'], '« centered and balanced (mean 0, variance 1) and rescale them ».', S(86)],
        [3, 'Sur quelles valeurs $\\mu_B$ et $\\sigma_B$ sont-ils calculés ?', ['Sur les activations du mini-batch courant', 'Sur tout le jeu d’entraînement', 'Sur le jeu de test', 'Sur les poids de la couche'], R`$\mu_B=\frac1m\sum_{i=1}^m x_i$, $m$ = taille du batch ; slides 87-89 : « $\mu$ and $\sigma$ depends on $z^i$ ».`, S(87)],
        [3, 'Dans le code de la slide 90, où est placée la BN ?', ['Entre nn.Linear(20, 64) et nn.ReLU()', 'Avant nn.Linear', 'Après nn.ReLU', 'Dans l’optimiseur'], 'nn.Linear(20, 64), nn.BatchNorm1d(64), nn.ReLU().', S(90)],
        [3, 'Pourquoi BatchNorm1d(64) dans le code de la slide 90 ?', ['64 est le nombre de sorties de la couche linéaire précédente', '64 est la taille du batch', '64 est le nombre d’époques', '64 est le nombre de classes'], 'Une normalisation par neurone de sortie de Linear(20, 64).', S(90)],
        [3, 'Dans les slides 87-89, à quoi la normalisation est-elle appliquée avant l’activation ?', [R`Aux $z^i$ (sorties de $W^1$), qui deviennent $\tilde z^i$ puis passent dans la sigmoïde`, R`Aux entrées $x^i$ seulement`, R`Aux sorties $a^i$ après la sigmoïde`, R`Aux poids $W^1$`], R`$\tilde z^i=\frac{z^i-\mu}{\sigma}$, puis sigmoïde → $a^i$.`, S(89)],
        [2, 'À quoi sert $\\epsilon$ dans la formule ?', ['Éviter une division par zéro', 'Régler le taux d’apprentissage', 'Ajouter du bruit', 'Compter les époques'], R`Si toutes les valeurs du batch sont égales, $\sigma_B^2=0$.`, S(86)],
        [3, 'Batch $(1;3;5;7)$ : que vaut la variance $\\sigma_B^2$ utilisée par la BN ?', [R`$5$`, R`$6{,}67$`, R`$2{,}24$`, R`$4$`], R`$\mu=4$ ; $(9+1+1+9)/4=5$ (division par $m$). 6,67 divise par $m-1$.`, S(86)],
      ]),
      ...dl.quiz('c1-nas', [
        [1, 'Que fait la Neural Architecture Search ?', ['Un algorithme cherche l’architecture à la place du concepteur', 'Elle recherche les meilleurs hyperparamètres d’apprentissage seulement', 'Elle cherche les meilleures données', 'Elle compresse un réseau entraîné'], R`Slide 92 : au lieu de dessiner le réseau à la main, on définit un espace d’architectures et une stratégie pour y trouver la meilleure pour son jeu de données.`, S(92)],
        [2, 'Quelles sont les trois composantes de la NAS ?', ['Espace de recherche, stratégie de recherche, méthode d’évaluation', 'Données, modèle, perte', 'Encodeur, attention, décodeur', 'Train, validation, test'], R`Slides 92-93 : search space (que peut-on changer), search strategy (comment explorer), evaluation method (comment juger un candidat).`, S(92)],
        [2, 'Depuis quand la NAS est-elle un domaine de recherche très actif selon le cours ?', ['2017', '2012', '1986', '2021'], '« hot area of research since 2017 ».', S(92)],
        [2, 'Que désigne la « search strategy » ?', ['Comment explorer l’espace et choisir le prochain candidat à évaluer', 'L’ensemble des architectures possibles', 'La façon d’évaluer un candidat', 'Le choix du jeu de données'], R`Slide 93 : l’espace dit ce qui est possible, la stratégie choisit quoi essayer ensuite, l’évaluation juge le candidat.`, S(93)],
        [2, 'Quand la boucle de la NAS s’arrête-t-elle ?', ['Quand le budget est épuisé ou que le modèle est assez bon', 'Après une seule évaluation', 'Quand la loss est nulle', 'Après 100 époques exactement'], '« Repeat until the budget is used or the model is good enough ».', S(93)],
        [3, 'Vers quoi la NAS a-t-elle évolué depuis les approches par renforcement ?', ['Partage de poids et estimation de performance sans entraînement', 'Des approches encore plus coûteuses', 'La conception manuelle', 'Le clustering'], R`Slide 92 : la NAS par renforcement entraînait des milliers de réseaux ; le partage de poids et l’estimation sans entraînement réduisent fortement ce coût.`, S(92)],
        [3, 'Quelle architecture la NAS de la slide 94 trouve-t-elle ?', ['Conv 5×5 + BN → Conv 7×7 + BN → Conv 3×3 + BN → Dense 10', 'Conv 3×3 → Conv 3×3 → Conv 3×3 → Conv 3×3 → Conv 3×3', 'Conv 7×7 → Dense 10', 'Conv 3×3 + BN → Conv 5×5 + BN → Dense 10'], 'Résultat affiché slide 94.', S(94)],
        [3, 'Dans l’exemple de la slide 94, combien de couches sont obligatoires ?', ['2 (sur 2 à 5)', '5', '3', 'Aucune'], 'Deux « required », trois « optional », noyau k ∈ {3, 5, 7}.', S(94)],
        [3, 'Quelle référence le cours cite-t-il pour la NAS ?', ['Elsken, Metzen, Hutter, JMLR 2019', 'Vaswani et al., 2017', 'Srivastava et al., 2014', 'Zhao et al., 2024'], '« Neural architecture search: A survey », JMLR 20(55).', S(92)],
      ]),
    ],

    gens: {
      'c1-cnn': [g.convout, g.convparam, g.pool],
      'c1-metrics': [g.metrics],
      'c1-reg': [g.penalty],
      'c1-cv': [g.kfold],
      'c1-bn': [g.bn],
      'c1-nas': [g.nas],
    },
  });
})();
