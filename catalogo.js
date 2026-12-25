// tipo: 'peso' (kg x reps), 'reps' (solo repeticiones), 'tiempo' (segundos). barra: se carga con discos.
// Los id no se cambian nunca: el historial los usa.
const lista = (grupo, texto) => texto.trim().split('\n').map(l => {
  const [id, nombre, tipo, barra] = l.trim().split('|');
  return { id, nombre, grupo, tipo, barra: barra === 'b' };
});

export const GRUPOS = ['Pecho', 'Espalda', 'Piernas', 'Hombros', 'Brazos', 'Abdomen', 'En casa'];

export const CATALOGO = [
  ...lista('Pecho', `press-banca|Press banca|peso|b
    press-inclinado|Press inclinado con barra|peso|b
    press-mancuernas|Press con mancuernas|peso
    press-inclinado-mancuernas|Press inclinado con mancuernas|peso
    aperturas|Aperturas con mancuernas|peso
    cruce-poleas|Cruce de poleas|peso
    press-maquina|Press de pecho en máquina|peso`),
  ...lista('Espalda', `peso-muerto|Peso muerto|peso|b
    remo-barra|Remo con barra|peso|b
    remo-mancuerna|Remo con mancuerna|peso
    remo-polea|Remo en polea baja|peso
    jalon|Jalón al pecho|peso
    dominadas|Dominadas|reps
    dominadas-lastre|Dominadas con lastre|peso
    face-pull|Face pull|peso`),
  ...lista('Piernas', `sentadilla|Sentadilla con barra|peso|b
    sentadilla-frontal|Sentadilla frontal|peso|b
    peso-muerto-rumano|Peso muerto rumano|peso|b
    hip-thrust|Hip thrust|peso|b
    prensa|Prensa de piernas|peso
    extension-piernas|Extensión de piernas|peso
    curl-femoral|Curl femoral|peso
    zancadas-mancuernas|Zancadas con mancuernas|peso
    bulgara|Sentadilla búlgara|peso
    gemelos|Elevación de gemelos|peso`),
  ...lista('Hombros', `press-militar|Press militar|peso|b
    press-hombros-mancuernas|Press de hombros con mancuernas|peso
    elevaciones-laterales|Elevaciones laterales|peso
    pajaros|Pájaros|peso
    encogimientos|Encogimientos de hombros|peso`),
  ...lista('Brazos', `curl-barra|Curl con barra|peso|b
    curl-mancuernas|Curl con mancuernas|peso
    curl-martillo|Curl martillo|peso
    triceps-polea|Extensión de tríceps en polea|peso
    press-frances|Press francés|peso
    fondos-paralelas|Fondos en paralelas|reps`),
  ...lista('Abdomen', `plancha|Plancha|tiempo
    plancha-lateral|Plancha lateral|tiempo
    abdominales|Abdominales|reps
    elevacion-piernas|Elevación de piernas|reps
    crunch-polea|Crunch en polea|peso
    russian-twist|Giros rusos|reps`),
  ...lista('En casa', `flexiones|Flexiones|reps
    flexiones-diamante|Flexiones diamante|reps
    flexiones-pica|Flexiones en pica|reps
    fondos-silla|Fondos en silla|reps
    sentadilla-libre|Sentadillas sin peso|reps
    zancadas|Zancadas sin peso|reps
    puente-gluteo|Puente de glúteo|reps
    burpees|Burpees|reps
    escaladores|Escaladores|tiempo
    sentadilla-pared|Sentadilla en la pared|tiempo
    saltos-tijera|Saltos de tijera|tiempo
    superman|Superman|tiempo`),
];

export const ACTIVIDADES = ['Correr', 'Caminar', 'Bicicleta', 'Trotadora', 'Elíptica', 'Natación', 'Remo', 'Trekking', 'Otro'];

export const RUTINAS_INICIALES = [
  ['Empuje', 'press-banca:4 press-hombros-mancuernas:3 press-inclinado-mancuernas:3 elevaciones-laterales:3 triceps-polea:3'],
  ['Tirón', 'peso-muerto:3 jalon:4 remo-polea:3 face-pull:3 curl-mancuernas:3'],
  ['Piernas', 'sentadilla:4 peso-muerto-rumano:3 prensa:3 curl-femoral:3 gemelos:4'],
  ['En casa', 'flexiones:4 sentadilla-libre:4 zancadas:3 puente-gluteo:3 plancha:3'],
].map(([nombre, t], i) => ({
  id: 'inicial-' + (i + 1), nombre,
  ejercicios: t.split(' ').map(p => { const [ej, n] = p.split(':'); return { ej, series: +n }; }),
}));
