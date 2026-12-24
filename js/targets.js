export const TARGETS = [
  { id: '18m', name: '18 metri (indoor)', distance: 18,
    desc: 'Bersaglio da 40 cm a 18 m. Punteggio 1-10 + X (centro).',
    arrowsPerEnd: 3, scoring: 'standard' },
  { id: '30m', name: '30 metri (outdoor)', distance: 30,
    desc: 'Bersaglio da 80 cm a 30 m. Punteggio 1-10 + X.',
    arrowsPerEnd: 3, scoring: 'standard' },
  { id: 'campo', name: 'Campo (field)', distance: null,
    desc: 'Tiro in campo a distanze variabili. Punteggio 1-6 + X.',
    arrowsPerEnd: 3, scoring: 'field' }
];

export function scoresFor(targetId) {
  if (targetId === 'campo') return ['X', '6', '5', '4', '3', '2', '1', 'M'];
  return ['X', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', 'M'];
}

export function scoreValue(targetId, label) {
  if (label === 'M') return 0;
  if (label === 'X') return targetId === 'campo' ? 6 : 10;
  return parseInt(label, 10);
}

export function isX(label) { return label === 'X'; }

export function targetById(id) { return TARGETS.find(t => t.id === id); }
