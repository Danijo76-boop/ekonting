import "server-only";

/* ── Écrans du cours ──
   Balisage fixe, animé par public/js/cours.js. L'écran des gammes n'est envoyé qu'aux abonnés. */

const GAMMES = `<section id="v-gammes" hidden>
 <div class="band field stack-y"><h1 id="gName"></h1><div class="row" id="gPick"></div><div class="scroll"><div id="fret" style="min-width:600px"></div></div>
  <div class="row"><button class="go" id="gPlay">Écouter la gamme</button><button id="gDown" aria-pressed="false">Aller-retour</button><span id="gTempo"></span></div>
  <p id="gTip"></p><div class="paper" id="gScore"></div></div>
 <div class="band two"><div class="stack-y"><h2>Les notes de chaque gamme</h2><p><b>La formule :</b> 1 – 1 – ½ – 1 – 1 – 1 – ½ (1 ton = 2 cases).</p><table id="gT"><thead><tr><th>Gamme</th><th>Notes</th></tr></thead><tbody><tr><td>Do</td><td>Do Ré Mi Fa Sol La Si</td></tr><tr><td>Sol</td><td>Sol La Si Do Ré Mi Fa♯</td></tr><tr><td>Ré</td><td>Ré Mi Fa♯ Sol La Si Do♯</td></tr><tr><td>La</td><td>La Si Do♯ Ré Mi Fa♯ Sol♯</td></tr><tr><td>Mi</td><td>Mi Fa♯ Sol♯ La Si Do♯ Ré♯</td></tr><tr><td>Fa</td><td>Fa Sol La Si♭ Do Ré Mi</td></tr></tbody></table></div>
  <div class="stack-y"><h2>Les 7 modes</h2><p>Une gamme majeure commencée sur une autre note. Ici, tous partent de Do pour comparer leur couleur.</p><table id="mT"><thead><tr><th>Mode</th><th>Degrés</th><th>Couleur</th></tr></thead><tbody><tr><td><button data-m="0" aria-label="Écouter le mode Ionien">Ionien</button></td><td>1 2 3 4 5 6 7</td><td>joyeux</td></tr><tr><td><button data-m="1" aria-label="Écouter le mode Dorien">Dorien</button></td><td>1 2 ♭3 4 5 6 ♭7</td><td>mineur lumineux</td></tr><tr><td><button data-m="2" aria-label="Écouter le mode Phrygien">Phrygien</button></td><td>1 ♭2 ♭3 4 5 ♭6 ♭7</td><td>sombre, espagnol</td></tr><tr><td><button data-m="3" aria-label="Écouter le mode Lydien">Lydien</button></td><td>1 2 3 ♯4 5 6 7</td><td>rêveur</td></tr><tr><td><button data-m="4" aria-label="Écouter le mode Mixolydien">Mixolydien</button></td><td>1 2 3 4 5 6 ♭7</td><td>blues, rock</td></tr><tr><td><button data-m="5" aria-label="Écouter le mode Éolien">Éolien</button></td><td>1 2 ♭3 4 5 ♭6 ♭7</td><td>triste</td></tr><tr><td><button data-m="6" aria-label="Écouter le mode Locrien">Locrien</button></td><td>1 ♭2 ♭3 4 ♭5 ♭6 ♭7</td><td>tendu</td></tr></tbody></table></div></div>
 <div class="band stack-y"><h2>Construire des accords</h2><p>Majeur = degrés 1-3-5, mineur = 1-♭3-5, septième = 1-3-5-♭7.</p><p>Les accords d’une tonalité : I majeur, ii mineur, iii mineur, IV majeur, V majeur, vi mineur, vii diminué. En Do : C, Dm, Em, F, G, Am, Bdim.</p></div>
</section>`;

const GAMMES_FERMEES = `<section id="v-gammes" hidden>
 <div class="band field stack-y"><h1>Gammes et modes</h1><p>Cinq gammes majeures, une forme à déplacer sur tout le manche et les sept modes : à écouter, à voir sur le manche et à lire sur la portée.</p><p>Cet écran fait partie de Premium.</p><div><a class="btn go" href="/abonnement">Voir les formules</a></div></div>
</section>`;

export const ecransCours = (premium: boolean) => `<section id="v-seance" hidden>
 <div class="band field"><div class="two">
  <div class="stack-y"><h1>Votre séance de 20 minutes</h1>
   <div class="big" id="clock" role="timer">3:00</div><p id="partTip"></p>
   <div class="row"><button class="go" id="play">Commencer</button><button id="next">Étape suivante</button><button id="reset">Recommencer</button></div></div>
  <div class="stack-y"><h3 id="weekMin"></h3>${premium ? '<div class="days" id="days"></div>' : '<p><a href="/abonnement">Premium</a> garde l’historique de toute la semaine.</p>'}</div></div>
  <div class="parts" id="parts" style="margin-top:28px"></div></div>
 <div class="band stack-y"><h2>Programme sur 8 semaines</h2><p>Passez à la suite quand l’objectif est atteint, même si cela prend plus d’une semaine.</p><div class="weeks" id="weeks"></div></div>
 <div class="band stack-y"><h2>Exercices pas à pas</h2><p>Faites-les dans l’ordre. Ne passez au suivant que lorsque l’objectif est atteint.</p><div id="exos"></div></div>
</section>

<section id="v-accords" hidden>
 <div class="band field two">
  <div class="stack-y"><h1 id="chName"></h1><p id="chFing"></p><p id="chNotes"></p>
   <div class="pick" id="pick"></div>
   <div class="row"><button class="go" id="strum">Écouter l’accord</button><button id="arp">Corde par corde</button></div>
   <p>Apprenez-les dans cet ordre. Posez l’accord, jouez les cordes une par une et corrigez celles qui sonnent mal.</p></div>
  <div class="stack-y"><div class="neck" id="chord"></div><p style="text-align:center;margin:auto">Corde grave à gauche. × ne pas jouer, ○ corde à vide. Touchez une corde pour l’entendre.</p></div></div>
 <div class="band two">
  <div class="stack-y"><h2>Changer d’accord en une minute</h2>
   <div class="row"><label class="sr" for="cA">Premier accord</label><select id="cA"></select> vers <label class="sr" for="cB">Deuxième accord</label><select id="cB"></select></div>
   <div class="count"><button id="minus" aria-label="Retirer un changement">−</button><div class="big" id="cnt" aria-live="off">0</div><button id="plus" class="go" aria-label="Ajouter un changement réussi">+</button></div>
   <p id="chgInfo" aria-live="polite"></p>
   <div class="row"><button id="chgGo" class="go">Lancer la minute</button><button id="chgSave">Enregistrer le score</button></div></div>
  <div class="stack-y"><h2>La bonne méthode</h2><ol><li>Repérez les doigts qui restent en place ou gardent la même forme.</li><li>Posez tous les doigts en même temps, sans gratter.</li><li>Répétez le changement pendant une minute et comptez les réussites, avec le bouton + ou la barre d’espace.</li><li>Ajoutez le rythme, lentement, avec un métronome à 60.</li></ol><h3>Vos meilleurs scores</h3><div id="best"></div></div></div>
</section>

<section id="v-rythme" hidden>
 <div class="band field stack-y"><h1>Rythme et accompagnement</h1>
  <div class="row" id="pats"></div><div class="beat" id="beat"></div>
  <div class="two"><div class="stack-y"><label for="bpm"><span class="big" id="bpmV">60</span> battements par minute</label>
    <div class="row" style="flex-wrap:nowrap"><button id="b-" aria-label="Ralentir de 5">−5</button><input type="range" id="bpm" min="40" max="160"><button id="b+" aria-label="Accélérer de 5">+5</button></div>
    <div class="row"><button class="go" id="jam">Jouer</button><button id="tap">Taper le tempo</button></div>
    <div class="row"><label class="goal"><input type="checkbox" id="oG">Guitare</label><label class="goal"><input type="checkbox" id="oC">Clic</label></div></div>
   <div class="stack-y"><label for="prog"><b>Suite à travailler</b></label><select id="prog"></select><div class="chg" id="chg"></div></div></div></div>
 <div class="band stack-y"><p>Comptez à voix haute. ↓ = coup vers le bas, ↑ = coup vers le haut, – = la main bouge sans toucher les cordes. Une mesure de clic vous laisse le temps de vous placer, puis chaque accord dure une mesure.</p></div>
</section>

${premium ? GAMMES : GAMMES_FERMEES}

<section id="v-partitions" hidden>
 <div class="band field stack-y"><h1 id="sName"></h1><p id="sInfo"></p>
  <div class="row"><button class="go" id="sPlay">Écouter</button><button class="volet" aria-expanded="false" aria-controls="sReglages">Réglages</button><button id="sImprimer">Imprimer en PDF</button></div><p id="sImprimerMsg" aria-live="polite"></p>
  <div class="panneau" id="sReglages" hidden><div class="reglages"><label>Instrument<select id="sInst"></select></label><label>Vitesse<select id="sSpeed"><option value=".5">Très lent</option><option value=".75" selected>Lent</option><option value="1">Normal</option></select></label></div>
   <div class="row"><label class="goal"><input type="checkbox" id="sChord" checked>Accords</label><label class="goal"><input type="checkbox" id="sLoop">En boucle</label><label class="goal"><input type="checkbox" id="sNames" checked>Nom des notes</label></div><p id="sInstTexte"></p></div>
  <div class="paper" id="score" aria-label="Partition et tablature"></div>
  <label class="goal"><input type="checkbox" id="sDone">Je sais jouer ce morceau</label></div>
 <div class="band stack-y"><h2>Choisir un morceau</h2><div class="list" id="songs"></div></div>
 <div class="band two"><div class="stack-y"><h2>Lire la partition</h2><p>La portée du haut donne la hauteur et la durée des notes. La tablature du bas montre où poser les doigts : une ligne par corde, le chiffre est la case. Touchez une note pour l’entendre.</p><p>Pour changer d’instrument, touchez « Réglages » : guitare, ukulélé, basse, piano, violon, flûte à bec, kora ou balafon. Les doigtés et le son suivent.</p><p>Avec la guitare, le petit 8 sous la clé de sol rappelle que la guitare sonne une octave plus bas que ce qui est écrit.</p></div>
  <div class="stack-y"><h2>Durée des notes</h2><table id="dT"><thead><tr><th>Note</th><th>Durée</th></tr></thead><tbody><tr><td>Ronde</td><td>4 temps</td></tr><tr><td>Blanche pointée</td><td>3 temps</td></tr><tr><td>Blanche</td><td>2 temps</td></tr><tr><td>Noire pointée</td><td>1 temps et demi</td></tr><tr><td>Noire</td><td>1 temps</td></tr><tr><td>Croche</td><td>un demi-temps</td></tr></tbody></table></div></div>
 <div class="band stack-y"><h2>Toutes les notes du manche</h2><div class="row" id="nPick"></div><div class="scroll"><div id="nNeck" style="min-width:980px"></div></div>
  <div class="two"><div class="stack-y"><p id="nMsg" aria-live="polite"></p><div class="row"><button class="go" id="nGame">Jouer à trouver la note</button></div></div><div class="paper" id="nStaff" style="min-height:120px"></div></div></div>
</section>

<section id="v-dechiffrer" hidden>
 <div class="band field stack-y"><h1>Déchiffrez vos partitions</h1><p>Donnez une photo, un PDF ou un fichier MusicXML. Ekonting retrouve les notes et les paroles, écrit les doigtés de votre instrument et cherche les accords à poser. Pour un chœur, choisissez votre voix : soprano, alto, ténor ou basse.</p>
  <div class="depot" id="dDepot"><p class="souris">Glissez votre partition ici, ou choisissez-la sur votre appareil.</p><div class="row"><label class="btn go" for="dFichier">Choisir une partition</label><input class="sr" type="file" id="dFichier" accept="image/*,.pdf,.xml,.musicxml,.mxl,.json" multiple><button id="dEcrire">Écrire les notes</button></div></div>
  <p>Le fichier reste sur votre appareil. Seule la partition que vous enregistrez va sur votre compte, et vous seul la voyez.</p><p id="dMsg" aria-live="polite"></p></div>
 <div id="dAtelier" hidden>
  <div class="band stack-y"><div id="dSource" class="stack-y"><div class="reglages"><label>À lire<select id="dPortee"></select></label><label id="dVoixBloc">Voix<select id="dVoix"><option value="haute">La plus haute</option><option value="basse">La plus basse</option></select></label></div><details id="dOriginal"><summary>Voir l’original</summary><div id="dVues"></div></details></div>
   <div class="voix" id="dVoixListe" role="group" aria-label="Voix à déchiffrer" hidden></div>
   <div class="stack-y" id="dChanteurs" hidden><p id="dQuiChante"></p><p id="dMeme"></p><p class="legende"><span><i class="sigle v0">S</i> pleine : la voix chante</span><span><i class="sigle v0 muette">S</i> vide : elle se tait</span><span><i class="paire"><i class="sigle v0">S</i><i class="sigle v1">A</i></i> entourées : même mélodie</span></p></div>
   <div class="row"><button class="go" id="dJouer">Écouter</button><button class="volet" aria-expanded="false" aria-controls="dReglages">Réglages</button><button class="volet" aria-expanded="false" aria-controls="dParoles">Paroles</button><button class="volet" aria-expanded="false" aria-controls="dOutils">Corriger</button><button class="volet" aria-expanded="false" aria-controls="dFiche">Titre et signature</button><button class="volet" aria-expanded="false" aria-controls="dDeco">Décorer</button></div>
   <div class="panneau" id="dReglages" hidden><div class="reglages"><label>Instrument<select id="dInst"></select></label><label>Son<select id="dSon"><option value="chant" selected>Voix chantée</option><option value="instrument">Son de l’instrument</option></select></label><label>Vitesse<select id="dVitesse"><option value=".5">Très lent</option><option value=".75" selected>Lent</option><option value="1">Normal</option></select></label></div>
    <div class="row"><label class="goal"><input type="checkbox" id="dAvec">Accords à la guitare</label><label class="goal" id="dToutesBloc" hidden><input type="checkbox" id="dToutes">Toutes les voix</label><label class="goal"><input type="checkbox" id="dBoucle">En boucle</label><label class="goal"><input type="checkbox" id="dNoms" checked>Nom des notes</label></div><p id="dHauteur"></p></div>
   <div class="panneau" id="dParoles" hidden role="group" aria-label="Paroles"><div class="reglages"><label>Couplet<select id="dCouplet"></select></label></div>
    <label class="champ">Paroles de cette voix<textarea id="dTexte" rows="5" maxlength="9000" spellcheck="false" autocapitalize="sentences" placeholder="Sei-gneur, prends pi-tié"></textarea></label><p id="dParolesMsg" aria-live="polite"></p>
    <div class="row"><button id="dCouper">Couper les mots en syllabes</button><button id="dParolesTout" hidden>Mettre sur toutes les voix</button></div>
    <p>Une syllabe par note, séparées par un tiret. Pour garder une syllabe sur la note suivante, écrivez _ à sa place.</p></div>
   <div class="panneau" id="dFiche" hidden><div class="reglages"><label>Titre<input id="dTitre" maxlength="100"></label><label>Compositeur (musique)<input id="dCompositeur" maxlength="100"></label><label>Auteur (paroles)<input id="dAuteur" maxlength="100"></label><label>Arrangeur<input id="dArrangeur" maxlength="100"></label><label>Votre signature<input id="dSignature" maxlength="100" placeholder="Votre nom"></label></div>
    <div class="signer"><p id="dSignerTitre">Signez ici avec le doigt ou la souris</p>
     <svg id="dSigner" class="vide" viewBox="0 0 600 300" role="img" aria-labelledby="dSignerTitre"><line x1="40" y1="230" x2="560" y2="230"/><path/></svg>
     <div class="row"><button id="dSignerAnnuler">Annuler le dernier trait</button><button id="dSignerEffacer">Effacer la signature</button></div></div>
    <div class="reglages"><label>Tonalité<select id="dTon"></select></label><label>Mesure<select id="dMesure"></select></label><label>Tempo<input id="dTempo" type="number" min="30" max="240" inputmode="numeric"></label></div>
    <p>Laissez vide ce que vous ne savez pas : seul le titre est obligatoire.</p></div>
   <div class="feuille" id="dFeuille"><div class="couche" id="dCouche"></div><div class="place" id="dPlaceHaut" hidden></div>
    <div class="entete" id="dEntete"><h2 id="eTitre"></h2><p id="eCredits"></p><p id="eSignature"></p></div>
    <div class="paper" id="dScore" tabindex="0" aria-label="Partition et tablature"></div><div class="place" id="dPlaceBas" hidden></div></div><p id="dFaux" aria-live="polite"></p>
   <div id="dOutils" hidden role="group" aria-label="Corriger la note choisie"><p id="dNote" aria-live="polite"></p>
    <div class="outils"><button data-a="avant" aria-label="Note précédente">‹</button><button data-a="apres" aria-label="Note suivante">›</button><button data-a="haut">Plus haut</button><button data-a="bas">Plus bas</button><button data-a="octave">Octave +</button><button data-a="octaveBas">Octave −</button></div>
    <div class="outils"><button data-d="w">Ronde</button><button data-d="h">Blanche</button><button data-d="q">Noire</button><button data-d="e">Croche</button><button data-d="s">Double</button><button data-a="dot">Pointée</button><button data-a="tri">Triolet</button><button data-a="tie">Liée</button><button data-a="silence">Silence</button></div>
    <div class="outils"><button data-a="ajouter">Ajouter une note</button><button data-a="supprimer">Supprimer</button><button data-a="couper">Barre de mesure après</button><button data-a="joindre">Enlever la barre</button><label class="accord">Accord<input id="dAccord" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><button data-a="annuler">Annuler</button></div>
    <div class="outils"><label class="accord syllabe">Syllabe<input id="dSyllabe" maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"></label><button data-a="parolesAvant">‹ Paroles une note plus tôt</button><button data-a="parolesApres">Paroles une note plus tard ›</button></div>
    <div class="outils"><button id="dPlusBas">Tout baisser d’un demi-ton</button><button id="dPlusHaut">Tout monter d’un demi-ton</button></div></div>
   <div class="panneau" id="dDeco" hidden role="group" aria-label="Décorer la partition">
    <div class="row"><label class="btn go" for="dImage">Ajouter une image</label><input class="sr" type="file" id="dImage" accept="image/*" multiple><div class="motifs" id="dMotifs" role="group" aria-label="Ajouter un motif"></div></div>
    <p id="dObjetAide" hidden>Touchez une image pour la déplacer, l’agrandir ou l’enlever.</p>
    <div id="dObjet" class="outils" hidden><button data-deco="moins">Plus petit</button><button data-deco="plus">Plus grand</button><button data-deco="gauche" aria-label="Tourner à gauche">↺</button><button data-deco="droite" aria-label="Tourner à droite">↻</button><button data-deco="enlever">Enlever</button><label class="opacite">Transparence<input type="range" id="dOpacite" min="0" max=".9" step=".01"></label><div class="couleurs" id="dCouleurs" role="group" aria-label="Couleur du motif"></div></div>
    <div class="reglages"><label>Cadre<select id="dCadre"><option value="aucun">Aucun</option><option value="trait">Trait simple</option><option value="double">Double trait</option><option value="pagne">Bande tissée</option></select></label><label>Papier<select id="dPapier"><option value="blanc">Blanc</option><option value="creme">Crème</option><option value="ciel">Bleu ciel</option><option value="rose">Rose</option><option value="vert">Vert clair</option></select></label><label>Place libre<select id="dPlace"><option value="non">Aucune</option><option value="haut">Au-dessus</option><option value="bas">Au-dessous</option><option value="deux">Au-dessus et au-dessous</option></select></label></div></div>
   <div class="row"><button class="go" id="dSauver">Enregistrer</button><button id="dImprimer">Imprimer en PDF</button><button id="dImprimerTout" hidden>Imprimer toutes les voix</button><button id="dSuppr" hidden>Supprimer la partition</button></div></div>
  <div class="band stack-y"><h2>Accords à poser</h2><p id="dSansAccord">Aucun accord écrit pour l’instant.</p><div class="schemas" id="dAccords"></div><div id="dCapoBloc" class="stack-y" hidden><p id="dCapoTexte"></p><div class="schemas" id="dCapo"></div></div><div class="row"><button id="dTrouver">Chercher les accords d’après la mélodie</button></div><p>Quand la partition a plusieurs voix, les accords viennent des notes chantées ensemble. Avec une seule voix, ce sont des propositions : votre oreille décide.</p></div></div>
 <div class="band stack-y"><h2>Mes partitions</h2><p id="dVide"></p><div class="list" id="dListe"></div></div>
 <div class="band two"><div class="stack-y"><h2>Réussir la photo</h2><ul><li>Posez la feuille à plat, en pleine lumière, sans ombre.</li><li>Cadrez une page entière, droite, au plus près.</li><li>Le PDF d’origine se lit mieux qu’une photo.</li><li>Une capture d’écran doit être large et nette : agrandissez la partition avant de la prendre.</li><li>Partition en plusieurs images : choisissez-les ou glissez-les ensemble. Elles se suivent dans l’ordre de leur nom.</li></ul></div><div class="stack-y"><h2>Ce qu’il faut vérifier</h2><p>La lecture se trompe parfois sur une durée ou une altération. Les mesures qui ne tombent pas juste sont en jaune. Les paroles d’une photo sont moins sûres que celles d’un PDF : relisez-les. Les reprises et les partitions écrites à la main ne sont pas lues.</p><p>La voix chante sur « ah », sans les paroles. Voix de chœur, piano, violon, flûte, basse et lames : Fluid R3, de Frank Wen, <a href="https://creativecommons.org/licenses/by/3.0/us/" target="_blank" rel="noopener">licence CC BY 3.0</a>. Lecture des paroles : <a href="https://github.com/tesseract-ocr/tesseract" target="_blank" rel="noopener">Tesseract</a>, licence Apache 2.0.</p></div></div>
</section>

<section id="v-instruments" hidden>
 <div class="band field stack-y"><div class="scene"><div class="stack-y"><h1 id="iNom"></h1><p id="iTexte"></p><div class="row"><button id="iEcouter">Écouter sa gamme</button><span id="iOctaves" class="row" hidden><button id="iBas">Plus grave</button><button id="iHaut">Plus aigu</button></span></div><p class="big" id="iNote" aria-live="polite"></p></div><img id="iImage" alt="" width="600" height="400"></div>
  <div id="iJeu" class="jeu" role="group" aria-label="Surface de jeu"></div><p id="iAide">Au clavier : Tab pour choisir une note, Entrée pour la jouer.</p></div>
 <div class="band stack-y"><h2>Tous les instruments</h2><div class="galerie" id="iGalerie"></div><p>Sons de piano, violon, flûte, basse et lames : Fluid R3, de Frank Wen, <a href="https://creativecommons.org/licenses/by/3.0/us/" target="_blank" rel="noopener">licence CC BY 3.0</a>. Les sons de kora et de balafon sont des imitations.</p></div>
</section>

<section id="v-accordeur" hidden>
 <div class="band field stack-y"><h1>Accordez avant chaque séance</h1>
  <div id="gauge" style="max-width:620px;width:100%;margin:auto"></div><p id="tMsg" style="text-align:center;margin:auto;min-height:3em" aria-live="polite">Touchez une corde pour entendre la note juste, ou activez le micro.</p>
  <div class="strings" id="strs"></div><div class="row" style="justify-content:center"><button class="go" id="mic">Activer le micro</button></div></div>
 <div class="band stack-y"><h2>Sans accordeur</h2><p>Une fois le Mi grave juste, la case 5 d’une corde donne la note de la corde suivante à vide. Exception : de Sol à Si, c’est la case 4.</p></div>
</section>

<section id="v-guide" hidden>
 <div class="band field two"><div class="stack-y"><h1>Connaître sa guitare</h1><p>Le corps, le manche et ses frettes, la tête et ses mécaniques pour accorder, le chevalet où les cordes sont fixées. Une case est l’espace entre deux frettes.</p><p>Accessoires utiles : accordeur ou application, médiators, sangle, cordes de rechange.</p></div><div id="gtr"></div></div>
 <div class="band stack-y"><h2>Choisir sa guitare</h2><table id="types"><thead><tr><th>Type</th><th>Cordes</th><th>Points forts</th><th>Idéal pour</th></tr></thead><tbody><tr><td>Classique</td><td>nylon</td><td>douce pour les doigts, abordable</td><td>classique, bossa, débuter en douceur</td></tr><tr><td>Folk</td><td>métal</td><td>son brillant et puissant</td><td>accompagner des chansons</td></tr><tr><td>Électrique</td><td>métal</td><td>manche fin, facile à jouer</td><td>rock, blues (ampli nécessaire)</td></tr></tbody></table></div>
 <div class="band two"><div class="stack-y"><h2>Se tenir, placer les mains</h2><ul><li><b>Posture :</b> assis au bord de la chaise, dos droit, épaules relâchées, guitare contre le ventre.</li><li><b>Main gauche</b> (droitier) : pouce derrière le manche, doigts arrondis, bout du doigt juste derrière la frette.</li><li><b>Main droite :</b> poignet souple, le mouvement vient surtout du poignet et de l’avant-bras. Tenez le médiator entre le pouce et le côté de l’index.</li></ul><p>Gaucher : inversez les mains avec une guitare pour gaucher.</p></div>
  <div class="stack-y"><h2>Lire schémas et tablatures</h2><p>Dans un <b>schéma d’accord</b>, les lignes verticales sont les cordes (grave à gauche) et les points sont les doigts : 1 index, 2 majeur, 3 annulaire, 4 auriculaire.</p><p>Dans une <b>tablature</b>, les lignes sont les cordes (aiguë en haut) et les chiffres sont les cases à jouer, de gauche à droite. 0 = corde à vide.</p><div data-tab="araignee"></div></div></div>
 <div class="band stack-y"><h2>Erreurs fréquentes</h2><table id="errs"><thead><tr><th>Problème</th><th>Solution</th></tr></thead><tbody><tr><td>La corde grésille</td><td>appuyer plus près de la frette</td></tr><tr><td>Une note est étouffée</td><td>arrondir le doigt, ne pas toucher la corde voisine</td></tr><tr><td>Le rythme s’arrête au changement</td><td>ralentir et garder la main droite en mouvement</td></tr><tr><td>Mal au bout des doigts</td><td>normal au début, séances courtes et pause</td></tr><tr><td>Douleur au poignet ou à la main</td><td>arrêter et revoir la position</td></tr></tbody></table></div>
 <div class="band stack-y"><h2>Entretien</h2><p>Essuyez les cordes après avoir joué, changez-les quand elles ternissent ou ne tiennent plus l’accord, et rangez la guitare dans sa housse, loin de la chaleur et de l’humidité.</p></div>
</section>
<dialog id="offre" aria-labelledby="offreTitre"><div class="stack-y"><h2 id="offreTitre"></h2><p>Ce contenu fait partie de Premium, avec les 8 semaines du programme, tous les accords, les gammes et toutes les partitions.</p><div class="row"><a class="btn go" href="/abonnement">Voir les formules</a><form method="dialog"><button>Fermer</button></form></div></div></dialog>`;
