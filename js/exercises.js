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

// Rôles : main = mouvement principal (le plus lourd), sec = secondaire,
// acc = accessoire (isolation), core = gainage.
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

export const ROLE_LABEL ={ main: 'Principal', sec: 'Secondaire', acc: 'Accessoire', core: 'Gainage' };
export const ROLE_REST = {
  main: { text: '2 min 30 à 3 min', sec: 165 },
  sec: { text: '2 min', sec: 120 },
  acc: { text: '1 min 15 à 1 min 30', sec: 80 },
  core: { text: '45 s à 1 min', sec: 50 },
};

// Groupes musculaires "principaux" pour le comptage des séries dures par semaine.
export const MUSCLE_GROUPS = {
  Pectoraux: ['bench', 'dips', 'dev_incline_halteres', 'ecarte_poulie', 'pompes'],
  Dos: ['rowing_barre', 'tractions', 'tirage_vertical', 'rowing_unilateral', 'tirage_horizontal', 'face_pull', 'oiseau'],
  Épaules: ['ohp', 'elev_laterales', 'face_pull', 'oiseau'],
  Bras: ['curl_ez', 'curl_incline', 'ext_triceps_poulie', 'ext_triceps_nuque', 'dips'],
  Quadriceps: ['squat', 'presse', 'legext', 'fente_bulgare'],
  'Ischios & fessiers': ['deadlift', 'legcurl_allonge', 'legcurl_assis', 'hip_thrust', 'fente_bulgare'],
  Mollets: ['mollets_debout', 'mollets_assis'],
  Abdos: ['planche', 'pallof'],
};

export function exName(id, settings) {
  const sub = settings?.subs?.[id];
  return sub ? `${sub}` : EXERCISES[id]?.name || id;
}
