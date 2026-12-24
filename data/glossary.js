// Textos propios: resumen de habilidades de arma, claves y recordatorio de partida, según las reglas
// básicas y la referencia de Spearhead. [nombre EN, nombre ES, resumen EN, resumen ES]
window.SH_WEAPON = {
  'anti-charge': ['Anti-charge (+1 Rend)', 'Anti Carga (+1 Perforar)', '+1 Rend if the target charged this turn. Different Anti abilities add up.', '+1 a Perforar si el blanco ha cargado este turno. Varias Anti distintas se acumulan.'],
  'anti-cavalry': ['Anti-Cavalry (+1 Rend)', 'Anti Caballería (+1 Perforar)', '+1 Rend against Cavalry.', '+1 a Perforar contra Caballería.'],
  'anti-hero': ['Anti-Hero (+1 Rend)', 'Anti Héroe (+1 Perforar)', '+1 Rend against Heroes.', '+1 a Perforar contra Héroes.'],
  'anti-infantry': ['Anti-Infantry (+1 Rend)', 'Anti Infantería (+1 Perforar)', '+1 Rend against Infantry.', '+1 a Perforar contra Infantería.'],
  'anti-monster': ['Anti-Monster (+1 Rend)', 'Anti Monstruo (+1 Perforar)', '+1 Rend against Monsters.', '+1 a Perforar contra Monstruos.'],
  'anti-priest': ['Anti-Priest (+1 Rend)', 'Anti Sacerdote (+1 Perforar)', '+1 Rend against Priests.', '+1 a Perforar contra Sacerdotes.'],
  'anti-wizard': ['Anti-Wizard (+1 Rend)', 'Anti Mago (+1 Perforar)', '+1 Rend against Wizards.', '+1 a Perforar contra Magos.'],
  'charge': ['Charge (+1 Damage)', 'Carga (+1 Daño)', '+1 Damage if the attacking unit charged this turn.', '+1 a Daño si la unidad atacante ha cargado este turno.'],
  'companion': ['Companion', 'Acompañante', 'Ignores friendly abilities that change its Attacks or its attack sequence.', 'Ignora las habilidades amigas que modifiquen sus Ataques o su secuencia de ataque.'],
  'crit-hits': ['Crit (2 Hits)', 'Crít. (2 impactos)', 'A critical hit scores 2 hits instead of 1; roll to wound for each.', 'Un impacto crítico causa 2 impactos en vez de 1; tira para herir por cada uno.'],
  'crit-wound': ['Crit (Auto-wound)', 'Crít. (herida automática)', 'A critical hit wounds automatically; the target still makes its save roll.', 'Un impacto crítico hiere automáticamente; el blanco sigue haciendo su salvación.'],
  'crit-mortal': ['Crit (Mortal)', 'Crít. (mortal)', 'A critical hit inflicts mortal damage equal to the weapon’s Damage and that attack ends.', 'Un impacto crítico inflige tantos daños mortales como el Daño del arma y ese ataque termina.'],
  'shoot': ['Shoot in Combat', 'A bocajarro', 'Can be used for shooting attacks even while the unit is in combat.', 'Puede usarse en ataques de disparo aunque la unidad esté trabada.'],
};
window.SH_KEYWORDS = {
  ward: ['Ward (X+)', 'Salvaguarda (X+)', 'Roll a D6 for each damage point the unit is about to suffer, mortal damage included: on X+ it is ignored. If it has several, use only the best.', 'Tira 1D6 por cada punto de daño que vaya a sufrir la unidad, incluido el mortal: con X+ se ignora. Si tiene varias, usa solo la mejor.'],
  reinforcements: ['Reinforcements', 'Refuerzos', 'When destroyed, the unit can be replaced once with “Call for Reinforcements”.', 'Si es eliminada, la unidad puede sustituirse una vez con «Solicitar refuerzos».'],
  fly: ['Fly', 'Volar', 'Ignores models, terrain, vertical distance and enemy combat ranges as it moves, but cannot end in combat unless the ability used allows it.', 'Al moverse ignora miniaturas, terreno, distancia vertical y zonas de combate enemigas, pero no puede acabar trabada salvo que la habilidad usada lo permita.'],
  first: ['Strike-first', 'Atacar primero', 'Fights before units without it. Cancels out with Strike-last.', 'Combate antes que las unidades que no lo tengan. Se anula con Atacar último.'],
  last: ['Strike-last', 'Atacar último', 'Cannot fight until every other unit in combat has done so. Cancels out with Strike-first.', 'No puede combatir hasta que lo hayan hecho las demás unidades trabadas. Se anula con Atacar primero.'],
  crit: ['Critical hit', 'Impacto crítico', 'An unmodified hit roll of 6, unless a rule says otherwise.', 'Un 6 sin modificar en la tirada para impactar, salvo que una regla diga otra cosa.'],
};
window.SH_REMINDER = {
  score: ['Scoring', 'Puntuación', 'At the end of your turn: 1 point for controlling one objective or more, 1 for two or more, 1 for controlling more than your opponent, and 1 for each battle tactic completed.', 'Al final de tu turno: 1 punto por controlar al menos un objetivo, 1 por dos o más, 1 por controlar más que tu oponente y 1 por cada táctica de batalla completada.'],
  round: ['Start of the round', 'Inicio de ronda', 'Priority roll (in the first round the attacker chooses), work out the underdog, draw a twist card, draw up to 3 battle tactic cards, and use start of round abilities.', 'Tirada de prioridad (en la primera elige el atacante), jugador en desventaja, carta de giro, robar hasta tener 3 cartas de táctica y habilidades de inicio de ronda.'],
  reinforce: ['Call for Reinforcements', 'Solicitar refuerzos', 'Once per turn, in your movement phase: bring back a destroyed Reinforcements unit wholly within friendly territory, wholly within 6" of the battlefield edge and not in combat. Each unit can be replaced once.', 'Una vez por turno, en tu fase de movimiento: devuelve una unidad con Refuerzos eliminada, completamente en territorio amigo, completamente a 6" o menos del borde y sin quedar trabada. Cada unidad, una sola vez.'],
  double: ['Taking a double turn', 'Doble turno', 'If you went second last round and choose to go first now, you draw no battle tactic cards this round unless you are the underdog by 5 points or more.', 'Si fuiste segundo en la ronda anterior y eliges ir primero, no robas cartas de táctica en esta ronda, salvo que vayas perdiendo por 5 puntos o más.'],
  cover: ['Cover', 'Cobertura', '-1 to hit units behind or wholly on terrain, unless they charged or can Fly.', '-1 a impactar a unidades tras el terreno o completamente encima, salvo que hayan cargado o puedan Volar.'],
};

// Paletas por facción (nombre en inglés): [principal, acento, papel, texto]
window.SH_PALETTES = {
  'Blades of Khorne': ['#8f1414', '#c9962c', '#f6ede4', '#251514'], 'Cities of Sigmar': ['#1f4a63', '#c8402b', '#f5f2e9', '#1a232a'],
  'Daughters of Khaine': ['#5a1230', '#c9a04a', '#f6eeee', '#26161c'], 'Flesh-Eater Courts': ['#5e2f34', '#a9a04a', '#f3eee3', '#251b1b'],
  'Fyreslayers': ['#9c3412', '#e0a526', '#f8efe0', '#2a1a13'], 'Gloomspite Gitz': ['#25303f', '#d6c02c', '#f0f1ea', '#181d26'],
  'Hedonites of Slaanesh': ['#6b2a78', '#d987ad', '#f7eff5', '#251a29'], 'Helsmiths of Hashut': ['#6e1f12', '#d9822b', '#f4ebdf', '#241a16'],
  'Idoneth Deepkin': ['#0f5f6b', '#d98a5b', '#eef5f3', '#152427'], 'Kharadron Overlords': ['#27506e', '#d49a3a', '#f4f1e8', '#1a232b'],
  'Khazalite Holds': ['#7a3b1c', '#4f8a96', '#f6efe3', '#271c16'], 'Lumineth Realm-Lords': ['#1f6fa3', '#e0b54a', '#f7f8f8', '#1a242e'],
  'Maggotkin of Nurgle': ['#56611c', '#a9672c', '#f1f0dc', '#22241a'], 'Nighthaunt': ['#1d5a55', '#8fc7b0', '#eef4f1', '#162322'],
  'Ogor Mawtribes': ['#6e4a2b', '#c9572b', '#f5efe4', '#271f19'], 'Orruk Warclans': ['#3d6420', '#e2b714', '#f4f4e4', '#1e2418'],
  'Ossiarch Bonereapers': ['#3b3f4a', '#4fae9a', '#f3f0e6', '#1c1e24'], 'Skaven': ['#5b4a1e', '#7fb52a', '#f3f0e0', '#231f16'],
  'Slaves to Darkness': ['#2b2b33', '#b8862e', '#f2efe9', '#1b1b20'], 'Sons of Behemat': ['#7a5a2c', '#5b8a4a', '#f7f1e3', '#29211a'],
  'Soulblight Gravelords': ['#4a0d1c', '#b3202c', '#f3eeee', '#221619'], 'Stormcast Eternals': ['#1c3f86', '#d8a93a', '#f6f5ef', '#182036'],
  'Sylvaneth': ['#2c5a2e', '#c0802b', '#f3f5e8', '#1b241b'],
};
