// Bibliothèque d'exercices et séances types.
// unit : 'kg' (charge totale ou par haltère selon perHand), 'bw' (poids du corps,
// champ charge = lest éventuel), 's' (exercice tenu en secondes).
// inc : incrément de charge conseillé (kg) pour les suggestions.

export const EXERCISES = {
  // ---------------------------------------------------------------- bas du corps
  squat: {
    name: 'Squat barre', muscles: ['Quadriceps', 'Fessiers', 'Adducteurs', 'Gainage'], equip: 'Barre + rack', unit: 'kg', inc: 2.5, lower: true,
    cues: [
      'Barre posée sur les trapèzes, mains serrées, coudes sous la barre.',
      'Inspire et gaine fort (abdos + lombaires) avant chaque descente, souffle en haut.',
      'Genoux dans l’axe des pieds, poids réparti sur tout le pied.',
      'Descends au moins à la parallèle si ta mobilité le permet, sans arrondir le bas du dos.',
      'Remonte en poussant le sol, poitrine haute : hanches et épaules montent ensemble.',
      'Règle toujours les barres de sécurité du rack juste sous ta position basse.',
    ],
    alt: 'Hack squat ou goblet squat (gêne au dos, rack occupé).',
  },
  presse: {
    name: 'Presse à cuisses', muscles: ['Quadriceps', 'Fessiers'], equip: 'Machine', unit: 'kg', inc: 5, lower: true,
    cues: [
      'Pieds au milieu de la plateforme, largeur de hanches.',
      'Descends jusqu’à environ 90° de flexion sans décoller le bassin du dossier.',
      'Pousse avec tout le pied, ne verrouille pas brutalement les genoux en haut.',
      'Descente contrôlée en 2 secondes.',
    ],
    alt: 'Squat goblet ou fentes avant.',
  },
  legcurl_allonge: {
    name: 'Leg curl allongé', muscles: ['Ischio-jambiers'], equip: 'Machine', unit: 'kg', inc: 2.5,
    cues: ['Hanches plaquées sur le banc, ne cambre pas.', 'Monte franchement, redescends en 2-3 secondes.', 'Amplitude complète.'],
    alt: 'Leg curl assis ou curl nordique assisté.',
  },
  legext: {
    name: 'Leg extension', muscles: ['Quadriceps'], equip: 'Machine', unit: 'kg', inc: 2.5,
    cues: ['Règle le dossier pour aligner le genou avec l’axe de la machine.', 'Marque 1 seconde de contraction en haut.', 'Descente contrôlée, sans faire claquer les charges.'],
    alt: 'Sissy squat assisté ou fentes.',
  },
  mollets_debout: {
    name: 'Mollets debout', muscles: ['Mollets (gastrocnémiens)'], equip: 'Machine ou presse', unit: 'kg', inc: 5,
    cues: ['Étirement complet en bas avec une pause d’1 seconde, monte au maximum sur la pointe des pieds.', 'Aucun rebond : la course à pied sollicite déjà beaucoup tes mollets, la qualité prime.'],
    alt: 'Mollets à la presse ou sur une marche avec haltère.',
  },
  planche: {
    name: 'Gainage planche', muscles: ['Abdominaux', 'Gainage'], equip: 'Poids du corps', unit: 's', inc: 0,
    cues: ['Coudes sous les épaules, corps aligné de la tête aux talons.', 'Serre fessiers et abdos, bassin légèrement rentré.', 'Respire calmement ; arrête dès que le bas du dos se creuse.'],
    alt: 'Planche sur les genoux pour débuter.',
  },
  deadlift: {
    name: 'Soulevé de terre', muscles: ['Ischio-jambiers', 'Fessiers', 'Lombaires', 'Dos'], equip: 'Barre', unit: 'kg', inc: 2.5, lower: true,
    cues: [
      'Barre au-dessus du milieu du pied, tibias à 2-3 cm de la barre.',
      'Dos neutre : poitrine sortie, épaules légèrement devant la barre.',
      'Gaine fort et « tends » la barre (bras tendus, épaules tirées vers l’arrière) avant de décoller.',
      'Pousse le sol avec les jambes, la barre frôle les cuisses.',
      'Verrouille en serrant les fessiers sans te pencher en arrière. Repose la barre à chaque répétition.',
    ],
    alt: 'Soulevé de terre à la trap bar (plus doux pour le dos) ou soulevé de terre roumain.',
  },
  fente_bulgare: {
    name: 'Fentes bulgares (haltères)', muscles: ['Quadriceps', 'Fessiers'], equip: 'Haltères + banc', unit: 'kg', inc: 2, perHand: true, perSide: true,
    cues: [
      'Pied arrière posé sur un banc, pied avant assez loin pour garder le genou au-dessus du pied.',
      'Descends verticalement jusqu’à frôler le sol avec le genou arrière.',
      'Buste un peu penché = plus de fessiers ; buste droit = plus de quadriceps.',
      'Commence par la jambe la plus faible, même nombre de répétitions des deux côtés.',
    ],
    alt: 'Fentes marchées ou split squat sans surélévation.',
  },
  hip_thrust: {
    name: 'Hip thrust barre', muscles: ['Fessiers', 'Ischio-jambiers'], equip: 'Barre + banc', unit: 'kg', inc: 5,
    cues: ['Bas des omoplates sur le banc, pieds à plat, tibias verticaux en position haute.', 'Menton rentré, côtes basses : l’extension vient des hanches, pas du bas du dos.', 'Pause d’1 seconde en haut en serrant fort les fessiers.'],
    alt: 'Hip thrust machine ou pont fessier lesté.',
  },
  legcurl_assis: {
    name: 'Leg curl assis', muscles: ['Ischio-jambiers'], equip: 'Machine', unit: 'kg', inc: 2.5,
    cues: ['Buste légèrement penché vers l’avant pour étirer les ischios.', 'Contrôle la remontée en 2-3 secondes.'],
    alt: 'Leg curl allongé.',
  },
  mollets_assis: {
    name: 'Mollets assis', muscles: ['Mollets (soléaire)'], equip: 'Machine', unit: 'kg', inc: 2.5,
    cues: ['Étirement complet en bas, pause d’1 seconde.', 'Le soléaire est très sollicité en course : il protège tendon d’Achille et tibias.'],
    alt: 'Mollets assis avec haltères sur les genoux.',
  },
  pallof: {
    name: 'Pallof press (poulie)', muscles: ['Abdominaux', 'Obliques'], equip: 'Poulie ou élastique', unit: 'kg', inc: 2.5, perSide: true,
    cues: ['De profil à la poulie, bras tendus devant la poitrine.', 'Résiste à la rotation : bassin et épaules restent face à l’avant.', 'Expire en tendant les bras et tiens 2 secondes.'],
    alt: 'Gainage latéral.',
  },
  // ---------------------------------------------------------------- haut du corps
  bench: {
    name: 'Développé couché', muscles: ['Pectoraux', 'Triceps', 'Épaules (avant)'], equip: 'Barre + banc', unit: 'kg', inc: 2.5,
    cues: [
      'Omoplates serrées et abaissées, légère cambrure naturelle, pieds bien ancrés.',
      'Prise un peu plus large que les épaules, poignets droits au-dessus des coudes.',
      'Descends la barre sur le bas des pectoraux, coudes à 45-70° du buste.',
      'Pousse en ligne légèrement oblique vers les épaules.',
      'Pareur ou sécurités réglées obligatoires sur les séries lourdes.',
    ],
    alt: 'Développé couché haltères ou machine.',
  },
  rowing_barre: {
    name: 'Rowing barre buste penché', muscles: ['Grand dorsal', 'Trapèzes', 'Biceps', 'Lombaires'], equip: 'Barre', unit: 'kg', inc: 2.5,
    cues: ['Buste penché à environ 45°, dos neutre, genoux légèrement fléchis.', 'Tire la barre vers le nombril en gardant les coudes près du corps.', 'Serre les omoplates 1 seconde en haut, descente contrôlée.'],
    alt: 'Rowing poitrine appuyée sur banc incliné (si le bas du dos fatigue).',
  },
  tractions: {
    name: 'Tractions', muscles: ['Grand dorsal', 'Biceps', 'Avant-bras'], equip: 'Barre fixe', unit: 'bw', inc: 2.5,
    cues: ['Prise un peu plus large que les épaules, départ bras tendus, épaules engagées.', 'Tire la poitrine vers la barre, coudes vers les hanches.', 'Pas d’élan, descente contrôlée jusqu’aux bras tendus.', 'Moins de 5 tractions : élastique d’assistance ou tirage vertical à la poulie (note la charge).'],
    alt: 'Tirage vertical à la poulie.',
  },
  dips: {
    name: 'Dips', muscles: ['Pectoraux (bas)', 'Triceps'], equip: 'Barres parallèles', unit: 'bw', inc: 2.5,
    cues: ['Épaules basses et en arrière, buste légèrement penché vers l’avant.', 'Descends jusqu’à avoir les épaules au niveau des coudes, pas plus bas en cas de gêne.', 'Remonte sans verrouiller brutalement.'],
    alt: 'Développé couché prise serrée ou dips assistés.',
  },
  curl_ez: {
    name: 'Curl barre EZ', muscles: ['Biceps', 'Avant-bras'], equip: 'Barre EZ', unit: 'kg', inc: 2.5,
    cues: ['Coudes fixes le long du corps.', 'Aucun balancement du buste.', 'Descente en 2-3 secondes jusqu’aux bras presque tendus.'],
    alt: 'Curl haltères.',
  },
  face_pull: {
    name: 'Face pull (corde)', muscles: ['Deltoïdes postérieurs', 'Coiffe des rotateurs', 'Trapèzes moyens'], equip: 'Poulie', unit: 'kg', inc: 2.5,
    cues: ['Poulie à hauteur du visage, tire la corde vers le front en écartant les mains.', 'Finis coudes hauts, pouces vers l’arrière.', 'Charge légère et mouvement propre : c’est un exercice de santé des épaules.'],
    alt: 'Oiseau avec élastique.',
  },
  dev_incline_halteres: {
    name: 'Développé incliné haltères', muscles: ['Pectoraux (haut)', 'Épaules (avant)', 'Triceps'], equip: 'Haltères + banc', unit: 'kg', inc: 2, perHand: true,
    cues: ['Banc à 30° maximum, omoplates serrées.', 'Descends les haltères sur les côtés de la poitrine, coudes à environ 45°.', 'Remonte en rapprochant les haltères sans les cogner.'],
    alt: 'Développé incliné à la machine ou à la barre.',
  },
  tirage_vertical: {
    name: 'Tirage vertical prise neutre', muscles: ['Grand dorsal', 'Biceps'], equip: 'Poulie', unit: 'kg', inc: 2.5,
    cues: ['Buste légèrement incliné en arrière, poitrine sortie.', 'Tire la poignée vers le haut de la poitrine, coudes vers le bas.', 'Remontée lente avec un étirement complet en haut.'],
    alt: 'Tractions prise neutre.',
  },
  rowing_unilateral: {
    name: 'Rowing un bras haltère', muscles: ['Grand dorsal', 'Trapèzes', 'Biceps'], equip: 'Haltère + banc', unit: 'kg', inc: 2, perSide: true,
    cues: ['Main et genou en appui sur le banc, dos plat.', 'Tire l’haltère vers la hanche, pas vers l’épaule.', 'Étire bien en bas sans tourner le buste.'],
    alt: 'Rowing machine unilatéral.',
  },
  ecarte_poulie: {
    name: 'Écarté poulie vis-à-vis', muscles: ['Pectoraux'], equip: 'Poulies', unit: 'kg', inc: 2.5,
    cues: ['Un pas en avant, buste légèrement penché, coudes un peu fléchis et fixes.', 'Ramène les mains devant la poitrine en serrant les pectoraux.', 'Ouvre lentement jusqu’à un étirement confortable.'],
    alt: 'Pec deck ou écarté haltères.',
  },
  elev_laterales: {
    name: 'Élévations latérales', muscles: ['Deltoïdes latéraux'], equip: 'Haltères', unit: 'kg', inc: 1, perHand: true,
    cues: ['Buste légèrement penché vers l’avant, coudes un peu fléchis.', 'Monte jusqu’à l’horizontale, les coudes mènent le mouvement.', 'Charge légère, aucune impulsion du buste, descente en 2 secondes.'],
    alt: 'Élévations latérales à la poulie.',
  },
  ext_triceps_poulie: {
    name: 'Extension triceps poulie haute', muscles: ['Triceps'], equip: 'Poulie', unit: 'kg', inc: 2.5,
    cues: ['Coudes collés au corps et immobiles.', 'Tends complètement les bras, contracte 1 seconde.', 'Remonte jusqu’à environ 90° de flexion.'],
    alt: 'Extension triceps avec élastique.',
  },
  ohp: {
    name: 'Développé militaire debout', muscles: ['Épaules', 'Triceps', 'Gainage'], equip: 'Barre', unit: 'kg', inc: 2.5,
    cues: [
      'Prise largeur d’épaules, barre sur le haut de la poitrine, coudes légèrement devant.',
      'Serre fessiers et abdos : aucune cambrure.',
      'Pousse à la verticale en reculant un peu la tête, puis passe la tête sous la barre en haut.',
    ],
    alt: 'Développé haltères assis (gêne lombaire).',
  },
  tirage_horizontal: {
    name: 'Tirage horizontal poulie', muscles: ['Milieu du dos', 'Grand dorsal', 'Biceps'], equip: 'Poulie', unit: 'kg', inc: 2.5,
    cues: ['Buste droit, léger penché avant dans l’étirement.', 'Tire la poignée vers le nombril, coudes près du corps, omoplates serrées.', 'Ne te balance pas d’avant en arrière.'],
    alt: 'Rowing machine.',
  },
  pompes: {
    name: 'Pompes', muscles: ['Pectoraux', 'Triceps', 'Épaules (avant)'], equip: 'Poids du corps', unit: 'bw', inc: 2.5,
    cues: ['Mains un peu plus larges que les épaules, corps gainé et aligné.', 'Poitrine jusqu’à quelques centimètres du sol, coudes à 45°.', 'Trop facile : gilet lesté ou pieds surélevés (note le lest).'],
    alt: 'Chest press machine.',
  },
  oiseau: {
    name: 'Oiseau poulie / reverse pec deck', muscles: ['Deltoïdes postérieurs', 'Haut du dos'], equip: 'Poulie ou machine', unit: 'kg', inc: 2.5,
    cues: ['Bras presque tendus, ouvre vers l’arrière en gardant les épaules basses.', 'Charge légère, contraction d’1 seconde, retour lent.'],
    alt: 'Oiseau haltères buste penché.',
  },
  curl_incline: {
    name: 'Curl incliné haltères', muscles: ['Biceps'], equip: 'Haltères + banc', unit: 'kg', inc: 1, perHand: true,
    cues: ['Banc à 45-60°, bras pendants à la verticale.', 'Monte sans avancer les coudes.', 'Descente lente jusqu’à l’étirement complet.'],
    alt: 'Curl marteau.',
  },
  ext_triceps_nuque: {
    name: 'Extension triceps nuque', muscles: ['Triceps (longue portion)'], equip: 'Haltère ou poulie', unit: 'kg', inc: 2,
    cues: ['Coudes pointés vers le haut et serrés, gainage pour ne pas cambrer.', 'Descends derrière la tête jusqu’à l’étirement, puis tends complètement.'],
    alt: 'Barre au front (skull crusher).',
  },
};

// ---------------------------------------------------------------- renforcement (sports d'endurance, santé)
Object.assign(EXERCISES, {
  goblet_squat: {
    name: 'Squat goblet', muscles: ['Quadriceps', 'Fessiers', 'Gainage'], equip: 'Haltère ou kettlebell', unit: 'kg', inc: 2, lower: true,
    cues: ['Haltère tenu contre la poitrine, coudes vers le bas.', 'Descends entre tes talons, buste droit, genoux dans l’axe des pieds.', 'Remonte en poussant le sol, sans arrondir le dos.'],
    alt: 'Squat au poids du corps ou presse à cuisses.',
  },
  step_up: {
    name: 'Montées sur banc (step-up)', muscles: ['Quadriceps', 'Fessiers', 'Équilibre'], equip: 'Banc ou marche + haltères', unit: 'kg', inc: 2, perHand: true, perSide: true, lower: true,
    cues: ['Pied entier posé sur le banc (hauteur à mi-cuisse environ).', 'Monte en poussant uniquement avec la jambe du haut, sans t’aider de celle du bas.', 'Redescends lentement en 2-3 secondes : c’est la partie qui protège les genoux en descente.'],
    alt: 'Fentes avant ou split squat.',
  },
  step_down: {
    name: 'Descentes contrôlées (step-down)', muscles: ['Quadriceps', 'Fessiers', 'Stabilité du genou'], equip: 'Marche ou banc bas', unit: 'bw', inc: 2, perSide: true, lower: true,
    cues: ['Debout sur une marche sur une jambe, l’autre dans le vide.', 'Descends en 3 secondes jusqu’à effleurer le sol du talon, genou bien aligné avec le 2e orteil.', 'Le meilleur exercice pour encaisser les descentes en trail. Lest possible avec un haltère.'],
    alt: 'Squat sur une jambe assisté (main sur un mur).',
  },
  sdt_roumain: {
    name: 'Soulevé de terre roumain (haltères)', muscles: ['Ischio-jambiers', 'Fessiers', 'Lombaires'], equip: 'Haltères ou barre', unit: 'kg', inc: 2, perHand: true, lower: true,
    cues: ['Genoux légèrement fléchis et fixes, dos neutre.', 'Recule les hanches en faisant glisser les haltères le long des cuisses jusqu’à l’étirement des ischios.', 'Remonte en poussant les hanches vers l’avant, fessiers serrés.'],
    alt: 'Soulevé de terre roumain à la barre ou good morning léger.',
  },
  sdt_unilateral: {
    name: 'Soulevé de terre une jambe', muscles: ['Ischio-jambiers', 'Fessiers', 'Équilibre'], equip: 'Haltère ou kettlebell', unit: 'kg', inc: 2, perSide: true, lower: true,
    cues: ['Sur une jambe, genou légèrement fléchi, haltère dans la main opposée.', 'Bascule le buste en tendant la jambe libre derrière toi, bassin bien de face.', 'Remonte lentement. Stabilité de la cheville et de la hanche avant la charge.'],
    alt: 'Soulevé de terre roumain sur deux jambes.',
  },
  nordic: {
    name: 'Curl nordique (ischios)', muscles: ['Ischio-jambiers'], equip: 'Pieds calés (partenaire, barre, banc)', unit: 'bw', inc: 0, lower: true,
    cues: ['À genoux, chevilles bloquées, corps aligné des genoux à la tête.', 'Descends le plus lentement possible vers l’avant, rattrape-toi avec les mains.', 'Remonte en t’aidant des bras au début. Prévient les déchirures des ischios chez les coureurs.'],
    alt: 'Leg curl allongé, descente en 4 secondes.',
  },
  mollets_unilateral: {
    name: 'Mollets sur une jambe (marche)', muscles: ['Mollets', 'Tendon d’Achille'], equip: 'Marche (+ haltère)', unit: 'bw', inc: 2, perSide: true,
    cues: ['Avant du pied sur une marche, talon dans le vide, une main au mur pour l’équilibre.', 'Monte au maximum, redescends en 3 secondes jusqu’à l’étirement complet.', 'Protège le tendon d’Achille et les mollets du coureur. Lest dans la main quand 20 répétitions deviennent faciles.'],
    alt: 'Mollets debout à la machine.',
  },
  pont_unilateral: {
    name: 'Pont fessier une jambe', muscles: ['Fessiers', 'Ischio-jambiers'], equip: 'Sol ou banc', unit: 'bw', inc: 2, perSide: true,
    cues: ['Dos au sol (ou épaules sur un banc), un pied à plat, l’autre jambe tendue.', 'Monte les hanches en serrant le fessier, bassin bien horizontal.', 'Pause d’1 seconde en haut.'],
    alt: 'Pont fessier deux jambes lesté.',
  },
  pont_fessier: {
    name: 'Pont fessier', muscles: ['Fessiers', 'Ischio-jambiers'], equip: 'Sol (+ haltère ou disque)', unit: 'bw', inc: 2.5,
    cues: ['Dos au sol, pieds à plat près des fesses.', 'Monte les hanches en serrant les fessiers, côtes basses, sans cambrer.', 'Pause d’1 seconde en haut. Lest posé sur les hanches quand c’est facile.'],
    alt: 'Hip thrust machine.',
  },
  marche_laterale: {
    name: 'Marche latérale avec élastique', muscles: ['Moyen fessier', 'Stabilité du bassin'], equip: 'Mini-élastique', unit: 'bw', inc: 0, perSide: true,
    cues: ['Élastique au-dessus des genoux ou aux chevilles, légère flexion des genoux.', 'Pas latéraux contrôlés, pieds parallèles, sans laisser les genoux rentrer.', 'Renforce le moyen fessier : limite les douleurs de genou et de hanche en course.'],
    alt: 'Abduction de hanche allongé sur le côté.',
  },
  pogo: {
    name: 'Sauts pogo (chevilles)', muscles: ['Mollets', 'Tendons', 'Réactivité'], equip: 'Poids du corps', unit: 'bw', inc: 0,
    cues: ['Petits sauts rapides sur l’avant du pied, genoux presque tendus.', 'Contact au sol le plus court possible, comme un ressort.', 'Arrête dès que la qualité baisse : c’est un exercice de réactivité, pas d’endurance.'],
    alt: 'Corde à sauter.',
  },
  sauts_boite: {
    name: 'Sauts sur box', muscles: ['Quadriceps', 'Fessiers', 'Puissance'], equip: 'Box ou banc stable', unit: 'bw', inc: 0, lower: true,
    cues: ['Saut à deux pieds vers une box basse à moyenne, réception souple et silencieuse.', 'Redescends en marchant (pas en sautant).', 'Repos complet entre les séries : qualité et puissance avant tout.'],
    alt: 'Squat sauté sans réception en hauteur.',
  },
  equilibre: {
    name: 'Équilibre sur une jambe', muscles: ['Chevilles', 'Proprioception'], equip: 'Sol, coussin instable si disponible', unit: 's', inc: 0, perSide: true,
    cues: ['Sur une jambe, genou légèrement fléchi.', 'Progression : yeux fermés, puis sur coussin instable, puis en lançant une balle.', 'Indispensable en trail pour les chevilles.'],
    alt: 'Équilibre sur une jambe en se brossant les dents.',
  },
  gainage_lateral: {
    name: 'Gainage latéral', muscles: ['Obliques', 'Moyen fessier', 'Gainage'], equip: 'Poids du corps', unit: 's', inc: 0, perSide: true,
    cues: ['Coude sous l’épaule, corps aligné de la tête aux pieds.', 'Hanches hautes, ne laisse pas le bassin tomber.', 'Version plus facile : genoux au sol.'],
    alt: 'Pallof press.',
  },
  dead_bug: {
    name: 'Dead bug', muscles: ['Abdominaux profonds', 'Gainage'], equip: 'Poids du corps', unit: 'bw', inc: 0,
    cues: ['Dos au sol, bras vers le plafond, hanches et genoux à 90°.', 'Bas du dos plaqué au sol, tends lentement un bras et la jambe opposée.', 'Expire en tendant, reviens et change de côté.'],
    alt: 'Bird dog (à quatre pattes).',
  },
  extension_lombaire: {
    name: 'Extension lombaire', muscles: ['Lombaires', 'Fessiers', 'Ischio-jambiers'], equip: 'Banc à lombaires ou sol (superman)', unit: 'bw', inc: 2.5,
    cues: ['Bassin calé, descends le buste dos neutre.', 'Remonte jusqu’à l’alignement du corps, sans hyper-extension.', 'Mouvement contrôlé : protège le dos dans la position du cycliste.'],
    alt: 'Superman au sol.',
  },
  pullover_poulie: {
    name: 'Pull-over poulie bras tendus', muscles: ['Grand dorsal', 'Triceps (longue portion)'], equip: 'Poulie haute ou élastique', unit: 'kg', inc: 2.5,
    cues: ['Face à la poulie, bras presque tendus, buste légèrement penché.', 'Ramène la barre jusqu’aux cuisses en gardant les bras tendus.', 'Reproduit la phase de traction de la nage.'],
    alt: 'Pull-over haltère allongé.',
  },
  rotation_externe: {
    name: 'Rotation externe d’épaule', muscles: ['Coiffe des rotateurs'], equip: 'Élastique ou poulie', unit: 'kg', inc: 1, perSide: true,
    cues: ['Coude collé au corps à 90° (serviette roulée sous le bras).', 'Tourne l’avant-bras vers l’extérieur sans décoller le coude.', 'Charge très légère, mouvement lent : protège l’épaule du nageur.'],
    alt: 'Rotation externe allongé sur le côté avec haltère léger.',
  },
  ytw: {
    name: 'Y-T-W (haltères légers)', muscles: ['Trapèzes moyens et inférieurs', 'Deltoïdes postérieurs'], equip: 'Banc incliné + haltères légers', unit: 'kg', inc: 1, perHand: true,
    cues: ['Allongé ventre sur un banc incliné, bras pendants.', 'Monte les bras en Y, puis en T, puis en W : chaque lettre compte pour une répétition.', 'Pouces vers le haut, omoplates serrées, aucune impulsion.'],
    alt: 'Face pull à la poulie.',
  },
  dev_halteres_assis: {
    name: 'Développé épaules haltères assis', muscles: ['Épaules', 'Triceps'], equip: 'Haltères + banc', unit: 'kg', inc: 2, perHand: true,
    cues: ['Dos calé contre le dossier, haltères à hauteur d’oreilles.', 'Pousse à la verticale sans cambrer.', 'Redescends contrôlé jusqu’à environ 90° aux coudes.'],
    alt: 'Développé militaire à la machine.',
  },
  farmer: {
    name: 'Marche du fermier', muscles: ['Avant-bras', 'Trapèzes', 'Gainage'], equip: 'Haltères ou kettlebells lourds', unit: 's', inc: 0,
    cues: ['Un haltère lourd dans chaque main, épaules basses, buste droit.', 'Marche à petits pas en gardant le gainage.', 'Excellent pour la posture et la santé du dos.'],
    alt: 'Tenue statique des haltères.',
  },
});

// Rôles : main = mouvement principal (le plus lourd), sec = secondaire,
// acc = accessoire (isolation), core = gainage, renfo = renforcement
// (sports d'endurance, santé), plyo = pliométrie.
export const SESSIONS = {
  LA: {
    key: 'LA', name: 'Bas du corps A', focus: 'Squat & quadriceps', short: 'Jambes A',
    muscles: ['Quadriceps', 'Fessiers', 'Ischio-jambiers', 'Mollets', 'Abdos'],
    exercises: [
      { ex: 'squat', role: 'main' },
      { ex: 'presse', role: 'sec' },
      { ex: 'legcurl_allonge', role: 'acc' },
      { ex: 'legext', role: 'acc' },
      { ex: 'mollets_debout', role: 'acc' },
      { ex: 'planche', role: 'core' },
    ],
  },
  UA: {
    key: 'UA', name: 'Haut du corps A', focus: 'Force : développé & tirage', short: 'Haut A',
    muscles: ['Pectoraux', 'Dos', 'Épaules', 'Bras'],
    exercises: [
      { ex: 'bench', role: 'main' },
      { ex: 'rowing_barre', role: 'sec' },
      { ex: 'tractions', role: 'sec' },
      { ex: 'dips', role: 'acc' },
      { ex: 'curl_ez', role: 'acc' },
      { ex: 'face_pull', role: 'acc' },
    ],
  },
  UB: {
    key: 'UB', name: 'Haut du corps B', focus: 'Hypertrophie : pectoraux & dos', short: 'Haut B',
    muscles: ['Pectoraux', 'Dos', 'Épaules', 'Triceps'],
    exercises: [
      { ex: 'dev_incline_halteres', role: 'sec' },
      { ex: 'tirage_vertical', role: 'sec' },
      { ex: 'rowing_unilateral', role: 'sec' },
      { ex: 'ecarte_poulie', role: 'acc' },
      { ex: 'elev_laterales', role: 'acc' },
      { ex: 'ext_triceps_poulie', role: 'acc' },
    ],
  },
  LB: {
    key: 'LB', name: 'Bas du corps B', focus: 'Chaîne postérieure', short: 'Jambes B',
    muscles: ['Ischio-jambiers', 'Fessiers', 'Quadriceps', 'Mollets', 'Abdos'],
    exercises: [
      { ex: 'deadlift', role: 'main' },
      { ex: 'fente_bulgare', role: 'sec' },
      { ex: 'hip_thrust', role: 'sec' },
      { ex: 'legcurl_assis', role: 'acc' },
      { ex: 'mollets_assis', role: 'acc' },
      { ex: 'pallof', role: 'core' },
    ],
  },
  UC: {
    key: 'UC', name: 'Haut du corps C', focus: 'Épaules & bras', short: 'Haut C',
    muscles: ['Épaules', 'Dos', 'Pectoraux', 'Biceps', 'Triceps'],
    exercises: [
      { ex: 'ohp', role: 'main' },
      { ex: 'tirage_horizontal', role: 'sec' },
      { ex: 'pompes', role: 'sec' },
      { ex: 'elev_laterales', role: 'acc' },
      { ex: 'oiseau', role: 'acc' },
      { ex: 'curl_incline', role: 'acc', note: 'En superset avec l’extension nuque pour gagner du temps.' },
      { ex: 'ext_triceps_nuque', role: 'acc' },
    ],
  },
};

// Séances « corps complet » (1 à 3 séances par semaine) et séance d'accessoires (6e séance).
Object.assign(SESSIONS, {
  FA: {
    key: 'FA', name: 'Corps complet A', focus: 'Squat & développé couché', short: 'Complet A',
    muscles: ['Quadriceps', 'Pectoraux', 'Dos', 'Épaules', 'Bras', 'Abdos'],
    exercises: [
      { ex: 'squat', role: 'main' },
      { ex: 'bench', role: 'main' },
      { ex: 'rowing_barre', role: 'sec' },
      { ex: 'elev_laterales', role: 'acc' },
      { ex: 'curl_ez', role: 'acc' },
      { ex: 'planche', role: 'core' },
    ],
  },
  FB: {
    key: 'FB', name: 'Corps complet B', focus: 'Soulevé de terre & développé militaire', short: 'Complet B',
    muscles: ['Ischio-jambiers', 'Fessiers', 'Épaules', 'Dos', 'Triceps', 'Abdos'],
    exercises: [
      { ex: 'deadlift', role: 'main' },
      { ex: 'ohp', role: 'main' },
      { ex: 'tractions', role: 'sec' },
      { ex: 'fente_bulgare', role: 'sec' },
      { ex: 'ext_triceps_poulie', role: 'acc' },
      { ex: 'pallof', role: 'core' },
    ],
  },
  FC: {
    key: 'FC', name: 'Corps complet C', focus: 'Volume : presse, incliné, tirage', short: 'Complet C',
    muscles: ['Quadriceps', 'Fessiers', 'Pectoraux', 'Dos', 'Épaules'],
    exercises: [
      { ex: 'presse', role: 'sec' },
      { ex: 'dev_incline_halteres', role: 'sec' },
      { ex: 'tirage_horizontal', role: 'sec' },
      { ex: 'hip_thrust', role: 'sec' },
      { ex: 'face_pull', role: 'acc' },
      { ex: 'mollets_debout', role: 'acc' },
    ],
  },
  AC: {
    key: 'AC', name: 'Bras, épaules & gainage', focus: 'Séance courte d’accessoires', short: 'Accessoires',
    muscles: ['Épaules', 'Biceps', 'Triceps', 'Mollets', 'Abdos'],
    exercises: [
      { ex: 'elev_laterales', role: 'acc' },
      { ex: 'face_pull', role: 'acc' },
      { ex: 'curl_incline', role: 'acc' },
      { ex: 'ext_triceps_nuque', role: 'acc' },
      { ex: 'mollets_assis', role: 'acc' },
      { ex: 'planche', role: 'core' },
    ],
  },
});

// ---------------------------------------------------------------- à la maison (haltères, élastique)
Object.assign(EXERCISES, {
  curl_halteres: {
    name: 'Curl haltères', muscles: ['Biceps', 'Avant-bras'], equip: 'Haltères', unit: 'kg', inc: 1, perHand: true,
    cues: ['Debout, coudes fixes le long du corps, paumes vers l’avant.', 'Monte sans balancer le buste.', 'Descente en 2-3 secondes jusqu’aux bras presque tendus.'],
    alt: 'Curl avec élastique ou curl marteau.',
  },
  dev_sol_halteres: {
    name: 'Développé haltères au sol', muscles: ['Pectoraux', 'Triceps', 'Épaules (avant)'], equip: 'Haltères (banc si disponible)', unit: 'kg', inc: 2, perHand: true,
    cues: ['Allongé au sol (ou sur un banc), genoux fléchis, haltères au-dessus de la poitrine.', 'Descends jusqu’à ce que les coudes touchent le sol, à environ 45° du buste.', 'Pousse en rapprochant les haltères, sans les cogner.'],
    alt: 'Pompes lestées (sac à dos) ou développé couché si tu as un banc et une barre.',
  },
  rowing_halteres: {
    name: 'Rowing deux haltères buste penché', muscles: ['Grand dorsal', 'Trapèzes', 'Biceps', 'Lombaires'], equip: 'Haltères', unit: 'kg', inc: 2, perHand: true,
    cues: ['Buste penché à environ 45°, dos neutre, genoux légèrement fléchis.', 'Tire les haltères vers les hanches, coudes près du corps.', 'Serre les omoplates 1 seconde en haut, descente contrôlée.'],
    alt: 'Rowing un bras en appui sur une chaise, ou rowing avec élastique.',
  },
});

// Séances « maison » (corps complet avec haltères et élastique).
Object.assign(SESSIONS, {
  MA: {
    key: 'MA', name: 'Maison A', focus: 'Squat, pompes, rowing', short: 'Maison A', home: true,
    muscles: ['Quadriceps', 'Fessiers', 'Pectoraux', 'Dos', 'Épaules', 'Abdos'],
    exercises: [
      { ex: 'goblet_squat', role: 'main' },
      { ex: 'pompes', role: 'main' },
      { ex: 'rowing_unilateral', role: 'sec' },
      { ex: 'sdt_roumain', role: 'sec' },
      { ex: 'elev_laterales', role: 'acc' },
      { ex: 'planche', role: 'core' },
    ],
  },
  MB: {
    key: 'MB', name: 'Maison B', focus: 'Fentes, épaules, tirage', short: 'Maison B', home: true,
    muscles: ['Quadriceps', 'Fessiers', 'Épaules', 'Dos', 'Biceps', 'Abdos'],
    exercises: [
      { ex: 'fente_bulgare', role: 'main' },
      { ex: 'dev_halteres_assis', role: 'main' },
      { ex: 'rowing_halteres', role: 'sec' },
      { ex: 'pont_fessier', role: 'sec' },
      { ex: 'curl_halteres', role: 'acc' },
      { ex: 'gainage_lateral', role: 'core' },
    ],
  },
  MC: {
    key: 'MC', name: 'Maison C', focus: 'Unilatéral, pectoraux, bras', short: 'Maison C', home: true,
    muscles: ['Jambes', 'Ischios', 'Pectoraux', 'Dos', 'Triceps', 'Abdos'],
    exercises: [
      { ex: 'step_up', role: 'sec' },
      { ex: 'dev_sol_halteres', role: 'sec' },
      { ex: 'sdt_unilateral', role: 'sec' },
      { ex: 'tractions', role: 'sec', note: 'Sans barre de traction : rowing un bras, ou tractions australiennes sous une table solide.' },
      { ex: 'ext_triceps_nuque', role: 'acc' },
      { ex: 'dead_bug', role: 'core' },
    ],
  },
});

// Séances de renforcement ciblé (30 à 45 min) par sport.
const R = (ex, role = 'renfo', note) => ({ ex, role, ...(note ? { note } : {}) });
Object.assign(SESSIONS, {
  RC: {
    key: 'RC', name: 'Renfo coureur A', focus: 'Jambes unilatérales, mollets, gainage', short: 'Renfo A', renfo: 'run',
    muscles: ['Quadriceps', 'Fessiers', 'Ischios', 'Mollets', 'Gainage'],
    exercises: [R('step_up'), R('sdt_unilateral'), R('mollets_unilateral'), R('marche_laterale'), R('gainage_lateral', 'core'), R('pogo', 'plyo')],
  },
  RD: {
    key: 'RD', name: 'Renfo coureur B', focus: 'Chaîne postérieure, hanches, gainage', short: 'Renfo B', renfo: 'run',
    muscles: ['Fessiers', 'Ischios', 'Quadriceps', 'Mollets', 'Abdos'],
    exercises: [R('fente_bulgare'), R('nordic'), R('pont_unilateral'), R('mollets_assis'), R('dead_bug', 'core'), R('planche', 'core')],
  },
  RT: {
    key: 'RT', name: 'Renfo trail A', focus: 'Montées, descentes, chevilles', short: 'Renfo trail A', renfo: 'trail',
    muscles: ['Quadriceps', 'Fessiers', 'Mollets', 'Chevilles', 'Gainage'],
    exercises: [R('step_up'), R('step_down'), R('sdt_unilateral'), R('mollets_unilateral'), R('equilibre', 'core'), R('sauts_boite', 'plyo')],
  },
  RU: {
    key: 'RU', name: 'Renfo trail B', focus: 'Quadriceps excentriques, hanches, gainage', short: 'Renfo trail B', renfo: 'trail',
    muscles: ['Quadriceps', 'Ischios', 'Fessiers', 'Mollets', 'Abdos'],
    exercises: [R('fente_bulgare', 'renfo', 'Descente lente en 3 secondes : prépare les quadriceps aux descentes.'), R('nordic'), R('marche_laterale'), R('mollets_assis'), R('gainage_lateral', 'core'), R('pogo', 'plyo')],
  },
  RV: {
    key: 'RV', name: 'Renfo cycliste A', focus: 'Force des jambes, bas du dos', short: 'Renfo vélo A', renfo: 'bike',
    muscles: ['Quadriceps', 'Fessiers', 'Ischios', 'Lombaires', 'Gainage'],
    exercises: [R('goblet_squat'), R('sdt_roumain'), R('fente_bulgare'), R('extension_lombaire'), R('planche', 'core'), R('gainage_lateral', 'core')],
  },
  RW: {
    key: 'RW', name: 'Renfo cycliste B', focus: 'Fessiers, posture du haut du corps', short: 'Renfo vélo B', renfo: 'bike',
    muscles: ['Fessiers', 'Quadriceps', 'Dos', 'Épaules', 'Abdos'],
    exercises: [R('step_up'), R('hip_thrust'), R('rowing_unilateral'), R('face_pull'), R('dead_bug', 'core'), R('pallof', 'core')],
  },
  RN: {
    key: 'RN', name: 'Renfo nageur A', focus: 'Traction, coiffe des rotateurs', short: 'Renfo nage A', renfo: 'swim',
    muscles: ['Dos', 'Épaules', 'Coiffe des rotateurs', 'Pectoraux', 'Gainage'],
    exercises: [R('tirage_vertical'), R('pullover_poulie'), R('pompes'), R('rotation_externe'), R('planche', 'core'), R('dead_bug', 'core')],
  },
  RO: {
    key: 'RO', name: 'Renfo nageur B', focus: 'Haut du dos, épaules, jambes', short: 'Renfo nage B', renfo: 'swim',
    muscles: ['Dos', 'Épaules', 'Jambes', 'Gainage'],
    exercises: [R('rowing_unilateral'), R('dev_halteres_assis'), R('ytw'), R('goblet_squat'), R('gainage_lateral', 'core'), R('extension_lombaire')],
  },
  RX: {
    key: 'RX', name: 'Renfo triathlète', focus: 'Jambes, épaules et gainage en une séance', short: 'Renfo tri', renfo: 'tri',
    muscles: ['Jambes', 'Fessiers', 'Dos', 'Épaules', 'Gainage'],
    exercises: [R('step_up'), R('sdt_unilateral'), R('tirage_vertical'), R('rotation_externe'), R('mollets_unilateral'), R('gainage_lateral', 'core')],
  },
  RS: {
    key: 'RS', name: 'Renfo santé A', focus: 'Tout le corps, mouvements de base', short: 'Renfo santé A', renfo: 'sante',
    muscles: ['Jambes', 'Pectoraux', 'Dos', 'Fessiers', 'Gainage'],
    exercises: [R('goblet_squat'), R('pompes'), R('rowing_unilateral'), R('pont_fessier'), R('planche', 'core'), R('farmer', 'core')],
  },
  RR: {
    key: 'RR', name: 'Renfo santé B', focus: 'Tout le corps, équilibre et posture', short: 'Renfo santé B', renfo: 'sante',
    muscles: ['Jambes', 'Épaules', 'Dos', 'Ischios', 'Gainage'],
    exercises: [R('step_up'), R('dev_halteres_assis'), R('tirage_vertical'), R('sdt_roumain'), R('dead_bug', 'core'), R('gainage_lateral', 'core')],
  },
});

export const ROLE_LABEL = { main: 'Principal', sec: 'Secondaire', acc: 'Accessoire', core: 'Gainage', renfo: 'Renforcement', plyo: 'Pliométrie' };
export const ROLE_REST = {
  main: { text: '2 min 30 à 3 min', sec: 165 },
  sec: { text: '2 min', sec: 120 },
  acc: { text: '1 min 15 à 1 min 30', sec: 80 },
  core: { text: '45 s à 1 min', sec: 50 },
  renfo: { text: '1 min à 1 min 30', sec: 75 },
  plyo: { text: '1 min 30 (qualité avant tout)', sec: 90 },
};

// Groupes musculaires "principaux" pour le comptage des séries dures par semaine.
export const MUSCLE_GROUPS = {
  Pectoraux: ['bench', 'dips', 'dev_incline_halteres', 'ecarte_poulie', 'pompes', 'dev_sol_halteres'],
  Dos: ['rowing_barre', 'tractions', 'tirage_vertical', 'rowing_unilateral', 'tirage_horizontal', 'face_pull', 'oiseau', 'pullover_poulie', 'ytw', 'rowing_halteres'],
  Épaules: ['ohp', 'elev_laterales', 'face_pull', 'oiseau', 'dev_halteres_assis', 'rotation_externe', 'ytw'],
  Bras: ['curl_ez', 'curl_incline', 'ext_triceps_poulie', 'ext_triceps_nuque', 'dips', 'curl_halteres'],
  Quadriceps: ['squat', 'presse', 'legext', 'fente_bulgare', 'goblet_squat', 'step_up', 'step_down'],
  'Ischios & fessiers': ['deadlift', 'legcurl_allonge', 'legcurl_assis', 'hip_thrust', 'fente_bulgare', 'sdt_roumain', 'sdt_unilateral', 'nordic', 'pont_unilateral', 'pont_fessier', 'marche_laterale'],
  Mollets: ['mollets_debout', 'mollets_assis', 'mollets_unilateral', 'pogo'],
  Abdos: ['planche', 'pallof', 'gainage_lateral', 'dead_bug', 'extension_lombaire'],
};
// Séances de renforcement ciblé selon le sport (1 à 3 par semaine)
export const RENFO_SPLITS = {
  run: [['RC'], ['RC', 'RD'], ['RC', 'RD', 'RC']],
  trail: [['RT'], ['RT', 'RU'], ['RT', 'RU', 'RT']],
  bike: [['RV'], ['RV', 'RW'], ['RV', 'RW', 'RV']],
  swim: [['RN'], ['RN', 'RO'], ['RN', 'RO', 'RN']],
  tri: [['RX'], ['RC', 'RN'], ['RC', 'RN', 'RV']],
  sante: [['RS'], ['RS', 'RR'], ['RS', 'RR', 'RS']],
};
export const RENFO_LABEL = { run: 'course à pied', trail: 'trail', bike: 'vélo', swim: 'natation', tri: 'triathlon', sante: 'santé et forme' };

export function exName(id, settings) {
  const sub = settings?.subs?.[id];
  return sub ? `${sub}` : EXERCISES[id]?.name || id;
}
