// Cálculos puros, sin pantalla ni almacenamiento. Se prueban con: npm test
import { CATALOGO, RUTINAS_INICIALES } from './catalogo.js';

export const MEDIDAS = [
  ['peso', 'Peso', 'kg'], ['cintura', 'Cintura', 'cm'], ['cadera', 'Cadera', 'cm'],
  ['pecho', 'Pecho', 'cm'], ['brazo', 'Brazo', 'cm'], ['muslo', 'Muslo', 'cm'],
];
export const TIPOS_IDEA = { idea: 'Idea', falla: 'Algo falla', gusta: 'Me gusta' };
export const DISCOS = [25, 20, 15, 10, 5, 2.5, 1.25];
const TIPOS = ['peso', 'reps', 'tiempo'];

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const datosNuevos = () => ({
  v: 1,
  ajustes: { descanso: 90, meta: 3, barra: 20, sonido: true, respaldo: null, autor: '' },
  propios: [], rutinas: structuredClone(RUTINAS_INICIALES), sesiones: [], cuerpo: [], ideas: [],
  activa: null, edicion: null, descanso: null,
});

/** "72,5" o "72.5" -> 72.5. Vacío, negativo o inválido -> null. */
export function num(t) {
  const s = String(t ?? '').trim().replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(s) ? +s : null;
}

const dos = n => String(n).padStart(2, '0');
export const fechaLocal = ms => { const d = new Date(ms); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };
export const deFecha = f => { const [a, m, d] = f.split('-').map(Number); return new Date(a, m - 1, d, 12).getTime(); };
export const reloj = seg => {
  const s = Math.max(0, Math.round(seg)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${dos(m)}:${dos(s % 60)}` : `${m}:${dos(s % 60)}`;
};
/** Lunes a las 00:00 de la semana, corrida n semanas. */
export function lunes(ms, n = 0) {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7 + n * 7).getTime();
}

export const unoRM = (kg, reps) => !kg || !reps ? 0 : reps === 1 ? kg : kg * (1 + reps / 30);
export const ritmo = s => s.km > 0 && s.seg > 0 ? s.seg / s.km : null;

export function discosPorLado(total, barra) {
  let falta = Math.round((total - barra) * 100) / 200;
  if (falta < 0) return { discos: [], falta: 0, bajoBarra: true };
  const discos = [];
  for (const d of DISCOS) while (falta >= d - 1e-9) { discos.push(d); falta -= d; }
  return { discos, falta: Math.round(falta * 200) / 100, bajoBarra: false };
}

/** Series que cuentan: marcadas y que no son de calentamiento. */
export const validas = e => e.series.filter(s => s.ok && !s.cal);
export const volumen = s => (s.ejercicios || []).reduce((t, e) => t + validas(e).reduce((a, x) => a + (x.kg || 0) * (x.reps || 0), 0), 0);
export const totalSeries = s => (s.ejercicios || []).reduce((t, e) => t + validas(e).length, 0);

export function marcas(series, tipo) {
  const max = f => series.reduce((m, s) => Math.max(m, f(s) || 0), 0);
  if (tipo === 'peso') return {
    kg: max(s => s.kg),
    // Sobre 12 repeticiones la estimación deja de ser confiable.
    rm: max(s => s.reps <= 12 ? unoRM(s.kg, s.reps) : 0),
    vol: series.reduce((t, s) => t + (s.kg || 0) * (s.reps || 0), 0),
  };
  const c = tipo === 'reps' ? 'reps' : 'seg';
  return { max: max(s => s[c]), total: series.reduce((t, s) => t + (s[c] || 0), 0) };
}

/** Una entrada por sesión en que se hizo el ejercicio, de la más antigua a la más nueva. */
export const historialEj = (db, ej, antesDe = Infinity, sin = null) => db.sesiones
  .filter(s => s.tipo === 'fuerza' && s.id !== sin && s.inicio < antesDe)
  .sort((a, b) => a.inicio - b.inicio)
  .map(s => ({ s, series: s.ejercicios.filter(e => e.ej === ej).flatMap(validas) }))
  .filter(x => x.series.length);

/** Récords de una sesión contra todo lo anterior. La primera vez no es récord. */
export function records(db, sesion, tipoDe) {
  const r = [];
  for (const ej of new Set(sesion.ejercicios.map(e => e.ej))) {
    const antes = historialEj(db, ej, sesion.inicio, sesion.id).flatMap(x => x.series);
    const ahora = sesion.ejercicios.filter(e => e.ej === ej).flatMap(validas);
    if (!antes.length || !ahora.length) continue;
    const t = tipoDe(ej), a = marcas(antes, t), b = marcas(ahora, t);
    if (t === 'peso') {
      if (b.kg > a.kg) r.push({ ej, que: 'kg', valor: b.kg });
      else if (b.rm > a.rm + 1e-9) r.push({ ej, que: 'rm', valor: b.rm });
    } else if (b.max > a.max) r.push({ ej, que: t, valor: b.max });
  }
  return r;
}

/** Semanas seguidas cumpliendo la meta. La actual suma solo si ya se cumplió. */
export function racha(sesiones, meta, ahora) {
  const c = {};
  for (const s of sesiones) { const l = lunes(s.inicio); c[l] = (c[l] || 0) + 1; }
  let n = (c[lunes(ahora)] || 0) >= meta ? 1 : 0;
  for (let i = 1; (c[lunes(ahora, -i)] || 0) >= meta; i++) n++;
  return n;
}

export const porSemana = (sesiones, valor, semanas, ahora) => Array.from({ length: semanas }, (_, i) => {
  const x = lunes(ahora, i - semanas + 1), fin = lunes(ahora, i - semanas + 2);
  return { x, y: sesiones.filter(s => s.inicio >= x && s.inicio < fin).reduce((t, s) => t + valor(s), 0) };
});

/** Quita series sin marcar y ejercicios vacíos antes de guardar. */
export const limpiar = s => ({ ...s, ejercicios: s.ejercicios.map(e => ({ ...e, series: e.series.filter(x => x.ok) })).filter(e => e.series.length) });

/** Reconstruye un respaldo campo por campo; lo que no calza se descarta. Lanza error si no es un respaldo. */
export function normalizar(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.sesiones) || !Array.isArray(x.rutinas)) throw new Error('El archivo no es un respaldo de Repite.');
  const arr = v => Array.isArray(v) ? v.filter(o => o && typeof o === 'object') : [];
  const txt = (v, d = '', n = 80) => typeof v === 'string' ? v.slice(0, n) : d;
  const n = (v, d = null) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d;
  const id = v => typeof v === 'string' && /^[\w-]{1,60}$/.test(v) ? v : nuevoId();
  const rango = (v, a, b, d) => Math.min(b, Math.max(a, n(v, d)));
  const base = datosNuevos(), a = x.ajustes || {};
  const propios = arr(x.propios).map(p => ({ id: id(p.id), nombre: txt(p.nombre, 'Ejercicio'), grupo: txt(p.grupo, 'En casa', 30), tipo: TIPOS.includes(p.tipo) ? p.tipo : 'peso', barra: p.barra === true }));
  const conocidos = new Set([...CATALOGO, ...propios].map(e => e.id));
  // Un ejercicio desconocido se conserva como propio para no perder su historial.
  const ej = (v, tipo = 'peso') => {
    const i = id(v);
    if (!conocidos.has(i)) { conocidos.add(i); propios.push({ id: i, nombre: 'Ejercicio recuperado', grupo: 'En casa', tipo, barra: false }); }
    return i;
  };
  const adivina = ss => ss.some(s => n(s.seg) !== null) ? 'tiempo' : ss.some(s => n(s.kg) !== null) ? 'peso' : 'reps';
  const sesion = s => {
    const inicio = n(s.inicio);
    if (inicio === null || inicio > 8e15) return null;
    const c = { id: id(s.id), tipo: s.tipo === 'cardio' ? 'cardio' : 'fuerza', inicio, notas: txt(s.notas, '', 2000) };
    if (c.tipo === 'cardio') return { ...c, actividad: txt(s.actividad, 'Otro', 40), seg: n(s.seg, 0), km: n(s.km) };
    return { ...c, nombre: txt(s.nombre, 'Entrenamiento'), fin: n(s.fin), ejercicios: arr(s.ejercicios).map(e => {
      const ss = arr(e.series);
      return { ej: ej(e.ej, adivina(ss)), series: ss.map(k => ({ kg: n(k.kg), reps: n(k.reps), seg: n(k.seg), ok: k.ok === true, cal: k.cal === true })) };
    }) };
  };
  const unicos = l => { const v = new Set(); return l.filter(o => o && !v.has(o.id) && v.add(o.id)); };
  const abierta = v => { const s = v && typeof v === 'object' ? sesion(v) : null; return s?.tipo === 'fuerza' ? s : null; };
  const db = {
    ...base,
    ajustes: { descanso: rango(a.descanso, 0, 600, 90), meta: Math.round(rango(a.meta, 1, 7, 3)), barra: rango(a.barra, 0, 50, 20), sonido: a.sonido !== false, respaldo: n(a.respaldo), autor: txt(a.autor, '', 60) },
    propios,
    rutinas: unicos(arr(x.rutinas).map(r => ({ id: id(r.id), nombre: txt(r.nombre, 'Rutina'), ejercicios: arr(r.ejercicios).map(e => ({ ej: ej(e.ej), series: Math.round(rango(e.series, 1, 20, 3)) })) }))),
    sesiones: unicos(arr(x.sesiones).map(sesion)),
    cuerpo: unicos(arr(x.cuerpo).filter(c => /^\d{4}-\d\d-\d\d$/.test(c.fecha)).map(c => ({ id: id(c.id), fecha: c.fecha, ...Object.fromEntries(MEDIDAS.map(([k]) => [k, n(c[k])])) }))),
    ideas: unicos(arr(x.ideas).filter(i => txt(i.texto).trim()).map(i => ({ id: id(i.id), creada: rango(i.creada, 0, 8e15, 0), tipo: Object.hasOwn(TIPOS_IDEA, i.tipo) ? i.tipo : 'idea', donde: txt(i.donde, 'Toda la app', 40), texto: txt(i.texto, '', 2000), compartida: n(i.compartida) }))),
    activa: abierta(x.activa), edicion: abierta(x.edicion),
  };
  if (x.descanso && n(x.descanso.fin) !== null && n(x.descanso.total)) db.descanso = { fin: x.descanso.fin, total: x.descanso.total };
  return db;
}

/** Mensaje listo para WhatsApp o correo, del comentario más antiguo al más nuevo. */
export const textoIdeas = (ideas, autor, version) => [
  `Comentarios sobre Repite${autor ? ' de ' + autor : ''} (versión ${version})`,
  ...[...ideas].sort((a, b) => a.creada - b.creada).map((i, k) => `${k + 1}. ${TIPOS_IDEA[i.tipo]}, ${i.donde} (${fechaLocal(i.creada).split('-').reverse().join('-')})\n${i.texto}`),
].join('\n\n');

/** CSV con punto y coma y coma decimal, para Excel en español. */
export function aCSV(db, nombreDe) {
  const c = v => {
    if (v === null || v === undefined) return '';
    if (typeof v === 'number') return String(v).replace('.', ',');
    const t = /^[=+\-@\t\r]/.test(v) ? "'" + v : v; // evita que Excel lo ejecute como fórmula
    return /[;"\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  const filas = [['Fecha', 'Sesión', 'Ejercicio', 'Serie', 'Calentamiento', 'Kg', 'Repeticiones', 'Segundos', 'Km']];
  for (const s of [...db.sesiones].sort((a, b) => a.inicio - b.inicio)) {
    const f = fechaLocal(s.inicio);
    if (s.tipo === 'cardio') filas.push([f, 'Cardio', s.actividad, null, null, null, null, s.seg, s.km]);
    else for (const e of s.ejercicios) e.series.forEach((x, i) => filas.push([f, s.nombre, nombreDe(e.ej), i + 1, x.cal ? 'Sí' : 'No', x.kg, x.reps, x.seg, null]));
  }
  return '\ufeff' + filas.map(l => l.map(c).join(';')).join('\r\n');
}
