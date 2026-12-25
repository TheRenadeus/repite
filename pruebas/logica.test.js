import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOGO, RUTINAS_INICIALES } from '../catalogo.js';
import * as L from '../logica.js';

const S = (kg, reps, x = {}) => ({ kg, reps, seg: null, ok: true, cal: false, ...x });
const F = (id, inicio, series, ej = 'press-banca') => ({ id, tipo: 'fuerza', nombre: 'x', inicio, fin: inicio + 1, notas: '', ejercicios: [{ ej, series }] });

test('catálogo sin repetidos y rutinas con ejercicios existentes', () => {
  const ids = CATALOGO.map(e => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const e of CATALOGO) assert.ok(['peso', 'reps', 'tiempo'].includes(e.tipo), e.id);
  for (const r of RUTINAS_INICIALES) for (const e of r.ejercicios) assert.ok(ids.includes(e.ej), e.ej);
});
test('números con coma o punto', () => {
  assert.equal(L.num('72,5'), 72.5); assert.equal(L.num(' 8 '), 8); assert.equal(L.num('0'), 0);
  for (const m of ['', '-5', 'abc', '1,2,3', null]) assert.equal(L.num(m), null);
});
test('discos por lado', () => {
  assert.deepEqual(L.discosPorLado(100, 20).discos, [25, 15]);
  assert.deepEqual(L.discosPorLado(62.5, 20).discos, [20, 1.25]);
  assert.equal(L.discosPorLado(61, 20).falta, 1);
  assert.equal(L.discosPorLado(15, 20).bajoBarra, true);
});
test('semana parte el lunes, también en domingo y cambio de año', () => {
  assert.equal(L.fechaLocal(L.lunes(new Date(2026, 11, 27, 23).getTime())), '2026-12-21');
  assert.equal(L.fechaLocal(L.lunes(new Date(2027, 0, 1).getTime())), '2026-12-28');
});
test('récords: ignora calentamiento, primera vez y sesiones posteriores', () => {
  const db = { sesiones: [F('a', 1, [S(60, 5)]), F('z', 99, [S(200, 5)])] }, t = () => 'peso';
  assert.equal(L.records(db, F('b', 5, [S(65, 5)]), t)[0].valor, 65);
  assert.equal(L.records(db, F('b', 5, [S(60, 8)]), t)[0].que, 'rm');
  assert.equal(L.records(db, F('b', 5, [S(80, 5, { cal: true })]), t).length, 0);
  assert.equal(L.records(db, F('b', 5, [S(80, 5)], 'sentadilla'), t).length, 0);
});
test('racha no se corta con la semana en curso incompleta', () => {
  const hoy = new Date(2026, 11, 24, 12).getTime(), d = n => ({ inicio: hoy - n * 864e5 });
  assert.equal(L.racha([d(7), d(8), d(14), d(15)], 2, hoy), 2);
  assert.equal(L.racha([d(0), d(1), d(7), d(8)], 2, hoy), 2);
  assert.equal(L.racha([d(14), d(15)], 2, hoy), 0);
});
test('respaldo: ida y vuelta idéntica', () => {
  const db = L.datosNuevos();
  db.sesiones = [F('a', 1000, [S(60, 5)]), { id: 'c', tipo: 'cardio', inicio: 2000, notas: '', actividad: 'Correr', seg: 1800, km: 5 }];
  db.cuerpo = [{ id: 'p', fecha: '2026-12-01', peso: 80, cintura: null, cadera: null, pecho: null, brazo: null, muslo: null }];
  assert.deepEqual(L.normalizar(JSON.parse(JSON.stringify(db))), db);
});
test('respaldo: rechaza ajenos y limpia lo inválido', () => {
  assert.throws(() => L.normalizar({ a: 1 })); assert.throws(() => L.normalizar(null));
  const r = L.normalizar({ rutinas: [], sesiones: [{ id: '"><img>', inicio: 5, ejercicios: [{ ej: 'raro', series: [{ kg: 'x', reps: 5, ok: true }] }] }, { inicio: 'no' }] });
  assert.equal(r.sesiones.length, 1); assert.match(r.sesiones[0].id, /^\w+$/);
  assert.equal(r.sesiones[0].ejercicios[0].series[0].kg, null);
  assert.equal(r.propios[0].id, 'raro'); assert.equal(r.propios[0].tipo, 'reps');
});
test('comentarios: respaldo antiguo sin ellos, y limpieza', () => {
  assert.deepEqual(L.normalizar({ rutinas: [], sesiones: [] }).ideas, []);
  const t = new Date(2026, 11, 24, 12).getTime();
  const { ideas } = L.normalizar({ rutinas: [], sesiones: [], ideas: [
    { id: 'b', creada: t + 1, tipo: 'constructor', donde: 'Hoy', texto: 'Segundo' }, { id: 'a', creada: t, tipo: 'falla', donde: 'Cardio', texto: 'Primero', compartida: 5 }, { id: 'c', texto: '  ' }] });
  assert.equal(ideas.length, 2); assert.equal(ideas[0].tipo, 'idea'); assert.equal(ideas[1].compartida, 5); assert.equal(ideas[1].cola, false);
});
test('la versión de app.js y sw.js coincide y el buzón está permitido', () => {
  const lee = (f, r) => readFileSync(new URL('../' + f, import.meta.url), 'utf8').match(r)[1];
  // Sin este permiso el navegador bloquea el envío de comentarios.
  assert.ok(lee('index.html', /connect-src ([^;"]+)/).split(' ').includes(new URL(lee('app.js', /const BUZON = '([^']+)'/)).origin));
  assert.equal(lee('app.js', /const VERSION = (\d+)/), lee('sw.js', /repite-v(\d+)/));
});
test('csv: coma decimal, comillas y fórmulas neutralizadas', () => {
  const c = L.aCSV({ sesiones: [F('a', 1000, [S(72.5, 5)])] }, () => '=HOLA;"x"');
  assert.ok(c.includes(`"'=HOLA;""x"""`)); assert.ok(c.includes(';72,5;5;'));
});
