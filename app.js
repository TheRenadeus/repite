import { CATALOGO, GRUPOS, ACTIVIDADES } from './catalogo.js';
import * as L from './logica.js';

const CLAVE = 'repite';
const BUZON = 'https://repite-buzon.renadeus.workers.dev/';
const VERSION = 2; // igual al número de CACHE en sw.js; va en los comentarios para saber qué versión usaban
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = (n, d = 2) => Number(n).toLocaleString('es-CL', { maximumFractionDigits: d });
const campo = v => v === null || v === undefined ? '' : String(v).replace('.', ',');
const fecha = (ms, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(ms).toLocaleDateString('es-CL', o);
const plural = (n, a, b = a + 's') => `${fmt(n)} ${n === 1 ? a : b}`;

const TRAZOS = {
  hoy: 'M3 12h2m14 0h2M7 7v10M17 7v10M7 12h10', historial: 'M12 7v5l3 2M21 12a9 9 0 1 1-3-6.7M21 4v4h-4',
  progreso: 'M4 19V5m0 14h16M8 15l4-5 3 3 5-7', cuerpo: 'M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 10h14M12 10v5m0 0-3 6m3-6 3 6',
  mas: 'M4 7h16M4 12h16M4 17h16', x: 'M6 6l12 12M18 6L6 18', ok: 'M5 12.5l4.5 4.5L19 7.5', sube: 'M12 19V5m-6 6 6-6 6 6',
  edita: 'M4 20h4L19 9l-4-4L4 16z', menos: 'M6 12h12', suma: 'M12 6v12M6 12h12',
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRAZOS[n]}"/></svg>`;
const bico = (n, titulo, a, extra = '') => `<button type="button" class="ico" data-a="${a}" ${extra} aria-label="${esc(titulo)}" title="${esc(titulo)}">${ico(n)}</button>`;

/* ---------- Datos ---------- */
let db, dañado = false;
function cargar() {
  const t = localStorage.getItem(CLAVE);
  if (!t) return L.datosNuevos();
  try { return L.normalizar(JSON.parse(t)); }
  catch {
    // Nunca se pisa lo que no se pudo leer: queda una copia aparte.
    dañado = true;
    try { localStorage.setItem(CLAVE + '-ilegible-' + Date.now(), t); } catch { /* sin espacio */ }
    return L.datosNuevos();
  }
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(db)); return true; }
  catch { avisar('No se pudo guardar: el teléfono no tiene espacio. Exporta un respaldo en Más.'); return false; }
}
db = cargar();

const ejercicio = id => db.propios.find(e => e.id === id) || CATALOGO.find(e => e.id === id) || { id, nombre: 'Ejercicio', tipo: 'peso', grupo: '' };
const tipoDe = id => ejercicio(id).tipo;
const nombreDe = id => ejercicio(id).nombre;
const recientes = () => [...db.sesiones].sort((a, b) => b.inicio - a.inicio);

/* ---------- Avisos y hojas ---------- */
let tAviso;
function avisar(texto, deshacer) {
  const a = $('#aviso');
  a.innerHTML = `<span>${esc(texto)}</span>${deshacer ? '<button type="button">Deshacer</button>' : ''}`;
  if (deshacer) a.querySelector('button').onclick = () => { deshacer(); guardar(); a.hidden = true; pintar(); };
  // Un diálogo abierto tapa todo lo demás, así que el aviso se muda adentro.
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(a);
  a.hidden = false; clearTimeout(tAviso);
  tAviso = setTimeout(() => { a.hidden = true; }, deshacer ? 7000 : 4000);
}
let alEnviar = null;
function abrirHoja(titulo, html, enviar) {
  const h = $('#hoja'); alEnviar = enviar;
  document.body.append($('#aviso'));
  h.innerHTML = `<form class="h" novalidate><header><h2 id="hoja-t">${esc(titulo)}</h2>${bico('x', 'Cerrar', 'cerrar')}</header>${html}</form>`;
  if (!h.open) h.showModal();
  h.scrollTop = 0;
}
const cerrarHoja = () => { document.body.append($('#aviso')); $('#hoja').close(); };
const error = t => { const e = $('#hoja .error'); e.textContent = t; e.scrollIntoView({ block: 'nearest' }); };
function confirmar(titulo, texto, si, peligro) {
  return new Promise(r => {
    const d = $('#confirma');
    d.innerHTML = `<form method="dialog" class="h"><h2 id="conf-t" style="margin:0 0 6px">${esc(titulo)}</h2><p style="margin-bottom:18px">${esc(texto)}</p>
      <div class="fila"><button class="b" value="no">Cancelar</button><button class="b ${peligro ? 'peligro' : 'p'}" value="si">${esc(si)}</button></div></form>`;
    d.returnValue = 'no';
    d.onclose = () => r(d.returnValue === 'si');
    d.showModal();
  });
}

/* ---------- Dibujo de la barra ---------- */
const DISCO = { 25: ['#d8352c', 13, 78], 20: ['#2f62e0', 12, 78], 15: ['#ffd21f', 10, 70], 10: ['#2f9e55', 9, 60], 5: ['#f4f4f4', 7, 44], 2.5: ['#d8352c', 6, 34], 1.25: ['#a9adb5', 5, 26] };
function svgBarra(discos, { vacios = 0, texto = '' } = {}) {
  let s = '', x = 0;
  const total = discos.reduce((t, d) => t + DISCO[d][1] + 1, 0) + vacios * 14, k = Math.min(1, 84 / (total || 1));
  const pieza = (a, h, extra) => {
    for (const izq of [true, false]) s += `<rect x="${(izq ? 96 - x - a : 224 + x).toFixed(1)}" y="${45 - h / 2}" width="${a.toFixed(1)}" height="${h}" rx="2.5" ${extra}/>`;
    x += a + 1;
  };
  for (const d of discos) pieza(DISCO[d][1] * k, DISCO[d][2], `fill="${DISCO[d][0]}" stroke="#0005" stroke-width=".8"`);
  for (let i = 0; i < vacios; i++) pieza(13 * k, 78, 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"');
  return `<svg viewBox="0 0 320 90" role="img" aria-label="${esc(texto)}"><rect x="6" y="41" width="308" height="8" rx="4" fill="#a9adb5"/><rect x="6" y="41" width="308" height="3" rx="1.5" fill="#dfe1e6"/><rect x="97" y="36" width="6" height="18" rx="2" fill="#7f848e"/><rect x="217" y="36" width="6" height="18" rx="2" fill="#7f848e"/>${s}</svg>`;
}

/* ---------- Sesión abierta ---------- */
const editando = () => location.hash === '#editar';
const abierta = () => editando() ? db.edicion : db.activa;
const serieVacia = () => ({ kg: null, reps: null, seg: null, ok: false, cal: false });

/** Lo que se hizo la vez anterior en esa posición, o la serie previa de hoy. */
function anterior(s, e, i) {
  const h = L.historialEj(db, e.ej, s.inicio, s.id).pop();
  return h ? h.series[i] || h.series.at(-1) : null;
}
function sugerida(s, e, i) {
  for (let j = i - 1; j >= 0; j--) if (e.series[j].ok && !e.series[j].cal) return e.series[j];
  return anterior(s, e, i);
}
const textoSerie = (x, tipo) => !x ? '–' : tipo === 'peso' ? `${fmt(x.kg || 0)} × ${x.reps}` : tipo === 'reps' ? plural(x.reps, 'rep') : L.reloj(x.seg);

function empezar(nombre, ejercicios) {
  db.activa = { id: L.nuevoId(), tipo: 'fuerza', nombre, inicio: Date.now(), fin: null, notas: '',
    ejercicios: ejercicios.map(e => ({ ej: e.ej, series: Array.from({ length: e.series }, serieVacia) })) };
  guardar(); location.hash = 'entreno';
}
async function puedeEmpezar() {
  if (!db.activa) return true;
  if (!await confirmar('Hay un entrenamiento en curso', `Si empiezas otro, se descarta «${db.activa.nombre}» con lo que anotaste.`, 'Descartar y empezar', true)) return false;
  db.descanso = null; return true;
}

function htmlEjercicio(s, i) {
  const e = s.ejercicios[i], d = ejercicio(e.ej), t = d.tipo;
  let n = 0;
  const filas = e.series.map((x, j) => {
    const sug = sugerida(s, e, j), num = x.cal ? 'Cal.' : ++n, k = `data-i="${i}" data-j="${j}"`;
    const inp = (c, l) => `<input id="s${i}-${j}-${c}" inputmode="${c === 'kg' ? 'decimal' : 'numeric'}" autocomplete="off" maxlength="7" data-c="${c}" ${k} aria-label="${l}, serie ${j + 1}" value="${campo(x[c])}" placeholder="${campo(sug?.[c])}">`;
    return `<div class="serie ${t === 'peso' ? '' : 'uno'} ${x.ok ? 'ok' : ''}">
      <button type="button" class="n ${x.cal ? 'cal' : ''}" data-a="cal" ${k} aria-label="Serie ${j + 1}${x.cal ? ', calentamiento' : ''}. Tocar para cambiar">${num}</button>
      <span class="ant">${esc(textoSerie(anterior(s, e, j), t))}</span>
      ${t === 'peso' ? inp('kg', 'Kilos') + inp('reps', 'Repeticiones') : t === 'reps' ? inp('reps', 'Repeticiones') : inp('seg', 'Segundos')}
      <button type="button" class="v" data-a="hecha" ${k} aria-pressed="${x.ok}" aria-label="Serie ${j + 1} hecha">${ico('ok')}</button></div>`;
  }).join('');
  return `<section class="ej" id="ej${i}"><header><h3>${esc(d.nombre)}</h3>
    ${i ? bico('sube', 'Subir ' + d.nombre, 'subir', `data-i="${i}"`) : ''}${bico('x', 'Quitar ' + d.nombre, 'quitar-ej', `data-i="${i}"`)}</header>
    ${d.barra ? `<div class="barra" id="barra${i}">${htmlBarra(s, i)}</div>` : ''}
    <div class="serie tit ${t === 'peso' ? '' : 'uno'}"><span>Serie</span><span>Anterior</span>${t === 'peso' ? '<span>Kg</span><span>Reps</span>' : `<span>${t === 'reps' ? 'Repeticiones' : 'Segundos'}</span>`}<span>Hecha</span></div>
    ${filas}<div class="acc"><button type="button" class="b" data-a="mas-serie" data-i="${i}">Agregar serie</button>${e.series.length > 1 ? `<button type="button" class="b" data-a="menos-serie" data-i="${i}">Quitar última</button>` : ''}</div></section>`;
}
function htmlBarra(s, i) {
  const e = s.ejercicios[i], j = Math.max(0, e.series.findIndex(x => !x.ok));
  const quedan = e.series.some(x => !x.ok), k = quedan ? j : e.series.length - 1;
  const kg = e.series[k]?.kg ?? sugerida(s, e, k)?.kg;
  if (!kg) return `${svgBarra([], { texto: 'Barra sin discos' })}<span>Anota los kilos totales, con la barra de ${fmt(db.ajustes.barra)} kg incluida.</span>`;
  const r = L.discosPorLado(kg, db.ajustes.barra);
  const t = r.bajoBarra ? `Menos que la barra de ${fmt(db.ajustes.barra)} kg` : (r.discos.length ? `${fmt(kg)} kg: ${r.discos.map(d => fmt(d)).join(' + ')} por lado` : `${fmt(kg)} kg: barra sola`) + (r.falta ? `. Faltan ${fmt(r.falta)} kg con discos estándar` : '');
  return `${svgBarra(r.discos, { texto: t })}<span>${esc(t)}</span>`;
}
const repintarEj = i => { const el = $('#ej' + i); if (el) el.outerHTML = htmlEjercicio(abierta(), i); };

function vistaSesion() {
  const s = abierta(), ed = editando();
  if (!s) { location.replace('#hoy'); return ''; }
  return `<div class="tope"><div class="c"><div><h1>${esc(s.nombre)}</h1><span class="reloj" id="reloj">${ed ? 'Editando' : ''}</span></div>
      <button type="button" class="b am" data-a="terminar">${ed ? 'Guardar' : 'Terminar'}</button></div></div>
    <div class="c">${s.ejercicios.map((_, i) => htmlEjercicio(s, i)).join('') || '<div class="vacio" style="margin-top:20px"><b>Entrenamiento vacío</b><p>Agrega el primer ejercicio para empezar a anotar.</p></div>'}
    <div class="pie"><button type="button" class="b p" data-a="elegir">Agregar ejercicio</button>
      <label class="campo" style="margin:8px 0 0"><span>Nombre</span><input id="s-nombre" maxlength="80" value="${esc(s.nombre)}"></label>
      ${ed ? `<div class="dosc"><label class="campo" style="margin:0"><span>Fecha</span><input type="date" id="s-fecha" max="${L.fechaLocal(Date.now())}" value="${L.fechaLocal(s.inicio)}"></label>
        <label class="campo" style="margin:0"><span>Duración (min)</span><input id="s-min" inputmode="numeric" value="${s.fin ? Math.round((s.fin - s.inicio) / 60000) : ''}"></label></div>` : ''}
      <label class="campo" style="margin:0"><span>Notas</span><textarea id="s-notas" rows="2" maxlength="2000">${esc(s.notas)}</textarea></label>
      <button type="button" class="b peligro" data-a="descartar">${ed ? 'Salir sin guardar cambios' : 'Descartar entrenamiento'}</button></div></div>`;
}

function cambiarFecha(ms, f) { return !f || f === L.fechaLocal(ms) ? ms : L.deFecha(f) > Date.now() ? Date.now() : L.deFecha(f); }

async function terminar() {
  const s = abierta(), ed = editando(), todas = s.ejercicios.flatMap(e => e.series), sin = todas.filter(x => !x.ok).length;
  if (sin === todas.length) return avisar('Marca al menos una serie como hecha.');
  if (sin && !await confirmar(ed ? '¿Guardar cambios?' : '¿Terminar?', `${plural(sin, 'serie quedó', 'series quedaron')} sin marcar y no se ${sin === 1 ? 'guardará' : 'guardarán'}.`, ed ? 'Guardar' : 'Terminar')) return;
  const f = L.limpiar(s);
  if (ed) {
    const min = L.num($('#s-min').value), dur = min !== null ? min * 60000 : null;
    f.inicio = cambiarFecha(s.inicio, $('#s-fecha').value);
    f.fin = dur === null ? null : f.inicio + dur;
    db.sesiones = db.sesiones.map(x => x.id === f.id ? f : x); db.edicion = null;
    guardar(); location.replace('#historial'); return avisar('Cambios guardados.');
  }
  f.fin = Date.now();
  const r = L.records(db, f, tipoDe);
  db.sesiones.push(f); db.activa = null; db.descanso = null;
  if (!guardar()) { db.sesiones.pop(); db.activa = s; return; }
  bloqueo();
  // Después de cambiar de pantalla: el cambio cierra las hojas abiertas.
  addEventListener('hashchange', () => verSesion(f, r, true), { once: true });
  location.replace('#hoy');
}

const textoRecord = r => r.que === 'kg' ? `${fmt(r.valor)} kg` : r.que === 'rm' ? `1RM estimado de ${fmt(r.valor, 1)} kg` : r.que === 'reps' ? plural(r.valor, 'repetición', 'repeticiones') : L.reloj(r.valor);

function verSesion(s, r = L.records(db, s, tipoDe), recien = false) {
  const v = L.volumen(s);
  abrirHoja(recien ? 'Entrenamiento guardado' : s.nombre, `<p class="s">${esc(recien ? s.nombre + ', ' : '')}${fecha(s.inicio, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
    <div class="cifras"><div><strong>${s.fin ? Math.round((s.fin - s.inicio) / 60000) : '–'}</strong><span class="s">minutos</span></div><div><strong>${L.totalSeries(s)}</strong><span class="s">series</span></div><div><strong>${fmt(v, 0)}</strong><span class="s">kg movidos</span></div></div>
    ${r.length ? `<h3 style="margin:18px 0 6px">${plural(r.length, 'récord')}</h3><ul class="lista">${r.map(x => `<li><div class="abre"><b>${esc(nombreDe(x.ej))}</b></div><span class="dato">${textoRecord(x)}</span></li>`).join('')}</ul>` : ''}
    <h3 style="margin:22px 0 6px">Ejercicios</h3><ul class="lista">${s.ejercicios.map(e => `<li><div class="abre"><b>${esc(nombreDe(e.ej))}</b><span class="s">${e.series.map(x => esc(textoSerie(x, tipoDe(e.ej))) + (x.cal ? ' (cal.)' : '')).join(', ')}</span></div></li>`).join('')}</ul>
    ${s.notas ? `<p style="margin-top:14px;white-space:pre-wrap">${esc(s.notas)}</p>` : ''}
    <div class="fila" style="margin-top:20px">${recien ? '<button type="button" class="b p" data-a="cerrar">Listo</button>' : `<button type="button" class="b p" data-a="repetir" data-id="${s.id}">Repetir</button><button type="button" class="b" data-a="editar" data-id="${s.id}">Editar</button><button type="button" class="b peligro" data-a="borrar-sesion" data-id="${s.id}">Eliminar</button>`}</div>`);
}

/* ---------- Elegir ejercicio ---------- */
let elegido = null, grupo = '';
const sinTilde = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function elegirEjercicio(cb) {
  elegido = cb; grupo = '';
  abrirHoja('Elegir ejercicio', `<label class="campo"><span>Buscar</span><input id="busca" type="search" autocomplete="off"></label><div class="chips" id="grupos"></div><ul class="lista" id="res"></ul><button type="button" class="b ancho" style="margin-top:16px" data-a="nuevo-ej">Crear ejercicio propio</button>`);
  pintarBusqueda();
}
function pintarBusqueda() {
  const q = sinTilde($('#busca').value.trim());
  $('#grupos').innerHTML = GRUPOS.map(g => `<button type="button" data-a="grupo" data-g="${g}" aria-pressed="${g === grupo}">${g}</button>`).join('');
  const r = [...db.propios, ...CATALOGO].filter(e => (!grupo || e.grupo === grupo) && sinTilde(e.nombre).includes(q));
  $('#res').innerHTML = r.map(e => `<li><button type="button" class="abre" data-a="elige" data-id="${e.id}"><b>${esc(e.nombre)}</b><span class="s">${esc(e.grupo)}</span></button></li>`).join('') || '<li><p class="abre">No hay ejercicios con ese nombre. Puedes crearlo abajo.</p></li>';
}
function crearEjercicio() {
  const previo = $('#busca')?.value.trim() || '';
  abrirHoja('Ejercicio propio', `<p class="error" role="alert"></p><label class="campo"><span>Nombre</span><input id="e-nombre" maxlength="60" value="${esc(previo)}"></label>
    <label class="campo"><span>Grupo</span><select id="e-grupo">${GRUPOS.map(g => `<option ${g === grupo ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
    <label class="campo"><span>Qué se anota</span><select id="e-tipo"><option value="peso">Kilos y repeticiones</option><option value="reps">Solo repeticiones</option><option value="tiempo">Segundos</option></select></label>
    <label class="ajuste" style="margin-bottom:16px"><span>Se hace con barra y discos</span><input type="checkbox" id="e-barra"></label><button class="b p ancho">Crear ejercicio</button>`, () => {
    const nombre = $('#e-nombre').value.trim(), tipo = $('#e-tipo').value;
    if (!nombre) return error('Escribe un nombre.');
    if ([...db.propios, ...CATALOGO].some(e => sinTilde(e.nombre) === sinTilde(nombre))) return error('Ya existe un ejercicio con ese nombre.');
    const e = { id: 'propio-' + L.nuevoId(), nombre, grupo: $('#e-grupo').value, tipo, barra: tipo === 'peso' && $('#e-barra').checked };
    db.propios.push(e); guardar(); elegido(e.id);
  });
}

/* ---------- Rutinas ---------- */
let rut = null;
function editarRutina(r) { rut = r ? structuredClone(r) : { id: null, nombre: '', ejercicios: [] }; hojaRutina(); }
function hojaRutina(mensaje = '') {
  abrirHoja(rut.id ? 'Editar rutina' : 'Nueva rutina', `<p class="error" role="alert">${esc(mensaje)}</p><label class="campo"><span>Nombre</span><input id="r-nombre" maxlength="80" value="${esc(rut.nombre)}" placeholder="Ej.: Tren superior"></label>
    <ul class="lista">${rut.ejercicios.map((e, i) => `<li><div class="abre"><b>${esc(nombreDe(e.ej))}</b></div><div class="cant">${bico('menos', 'Menos series', 'r-serie', `data-i="${i}" data-n="-1"`)}<output>${plural(e.series, 'serie')}</output>${bico('suma', 'Más series', 'r-serie', `data-i="${i}" data-n="1"`)}</div>${i ? bico('sube', 'Subir', 'r-sube', `data-i="${i}"`) : ''}${bico('x', 'Quitar', 'r-quita', `data-i="${i}"`)}</li>`).join('')}</ul>
    <button type="button" class="b ancho" style="margin:14px 0 20px" data-a="r-agrega">Agregar ejercicio</button>
    <div class="fila"><button class="b p">Guardar rutina</button>${rut.id ? '<button type="button" class="b peligro" data-a="r-borra">Eliminar</button>' : ''}</div>`, () => {
    rut.nombre = $('#r-nombre').value.trim();
    if (!rut.nombre) return error('Escribe un nombre para la rutina.');
    if (!rut.ejercicios.length) return error('Agrega al menos un ejercicio.');
    if (rut.id) db.rutinas = db.rutinas.map(r => r.id === rut.id ? rut : r); else db.rutinas.push({ ...rut, id: L.nuevoId() });
    guardar(); cerrarHoja(); pintar(); avisar('Rutina guardada.');
  });
}

/* ---------- Cardio y cuerpo ---------- */
function hojaCardio(s) {
  const hoy = L.fechaLocal(Date.now()), f0 = s ? L.fechaLocal(s.inicio) : hoy;
  const act = s?.actividad || recientes().find(x => x.tipo === 'cardio')?.actividad || 'Correr';
  abrirHoja(s ? 'Editar cardio' : 'Anotar cardio', `<p class="error" role="alert"></p>
    <label class="campo"><span>Actividad</span><select id="c-act">${[...new Set([...ACTIVIDADES, act])].map(a => `<option ${a === act ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
    <div class="dosc"><label class="campo"><span>Minutos</span><input id="c-min" inputmode="numeric" value="${s ? Math.floor(s.seg / 60) : ''}"></label><label class="campo"><span>Segundos</span><input id="c-seg" inputmode="numeric" placeholder="0" value="${s ? Math.round(s.seg % 60) || '' : ''}"></label>
    <label class="campo"><span>Distancia en km (opcional)</span><input id="c-km" inputmode="decimal" value="${campo(s?.km)}"></label><label class="campo"><span>Fecha</span><input type="date" id="c-fecha" max="${hoy}" value="${f0}"></label></div>
    <label class="campo"><span>Notas</span><textarea id="c-notas" rows="2" maxlength="2000">${esc(s?.notas)}</textarea></label>
    <div class="fila"><button class="b p">Guardar</button>${s ? `<button type="button" class="b peligro" data-a="borrar-sesion" data-id="${s.id}">Eliminar</button>` : ''}</div>`, () => {
    const v = id => $(id).value.trim(), m = v('#c-min') ? L.num(v('#c-min')) : 0, g = v('#c-seg') ? L.num(v('#c-seg')) : 0, km = v('#c-km') ? L.num(v('#c-km')) : 0;
    if (m === null || g === null || m * 60 + g <= 0) return error('Anota cuánto duró, en minutos y segundos.');
    if (km === null) return error('La distancia debe ser un número, por ejemplo 5,2.');
    const n = { id: s?.id || L.nuevoId(), tipo: 'cardio', inicio: cambiarFecha(s?.inicio ?? Date.now(), v('#c-fecha') === f0 ? '' : v('#c-fecha')), notas: v('#c-notas'), actividad: $('#c-act').value, seg: Math.round(m * 60 + g), km: km || null };
    if (s) db.sesiones = db.sesiones.map(x => x.id === s.id ? n : x); else db.sesiones.push(n);
    guardar(); cerrarHoja(); pintar(); avisar('Cardio guardado.');
  });
}
const cuerpoOrden = () => [...db.cuerpo].sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0);
function hojaCuerpo(c) {
  const hoy = L.fechaLocal(Date.now()), f0 = c?.fecha || hoy, ult = cuerpoOrden();
  abrirHoja(c ? 'Editar registro' : 'Anotar peso y medidas', `<p class="error" role="alert"></p><p class="s" style="margin-bottom:12px">Llena solo lo que te mediste.</p><div class="dosc">${L.MEDIDAS.map(([k, n, u]) => `<label class="campo"><span>${n} (${u})</span><input id="m-${k}" inputmode="decimal" value="${campo(c?.[k])}" placeholder="${c ? '' : campo(ult.findLast(x => x[k] !== null)?.[k])}"></label>`).join('')}</div>
    <label class="campo"><span>Fecha</span><input type="date" id="m-fecha" max="${hoy}" value="${f0}"></label>
    <div class="fila"><button class="b p">Guardar</button>${c ? `<button type="button" class="b peligro" data-a="borrar-cuerpo" data-id="${c.id}">Eliminar</button>` : ''}</div>`, () => {
    const n = { id: c?.id || L.nuevoId(), fecha: $('#m-fecha').value || f0 };
    if (!c && n.fecha === f0) n.fecha = L.fechaLocal(Date.now());
    for (const [k, nom] of L.MEDIDAS) {
      const t = $('#m-' + k).value.trim(); n[k] = t ? L.num(t) : null;
      if (t && !n[k]) return error(`${nom} debe ser un número mayor que cero.`);
    }
    if (L.MEDIDAS.every(([k]) => n[k] === null)) return error('Anota al menos una medida.');
    if (c) db.cuerpo = db.cuerpo.map(x => x.id === c.id ? n : x);
    else {
      const mismo = db.cuerpo.find(x => x.fecha === n.fecha); // un registro por día: se completa el que ya existe
      if (mismo) for (const [k] of L.MEDIDAS) mismo[k] = n[k] ?? mismo[k]; else db.cuerpo.push(n);
    }
    guardar(); cerrarHoja(); pintar(); avisar('Registro guardado.');
  });
}

/* ---------- Comentarios para mejorar la app ---------- */
function hojaIdea(i) {
  const donde = ['Toda la app', 'Hoy', 'Entrenamiento', 'Rutinas', 'Cardio', 'Historial', 'Progreso', 'Cuerpo', 'Más'];
  abrirHoja(i ? 'Editar comentario' : 'Dejar un comentario', `<p class="error" role="alert"></p>
    <div class="dosc"><label class="campo"><span>Tipo</span><select id="i-tipo">${Object.entries(L.TIPOS_IDEA).map(([k, n]) => `<option value="${k}" ${k === i?.tipo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="campo"><span>Sobre qué parte</span><select id="i-donde">${[...new Set([...donde, i?.donde || donde[0]])].map(d => `<option ${d === i?.donde ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label></div>
    <label class="campo"><span>Comentario</span><textarea id="i-texto" rows="5" maxlength="2000" placeholder="¿Qué cambiarías, qué falta o qué no se entiende?">${esc(i?.texto)}</textarea></label>
    <label class="campo"><span>Tu nombre (opcional)</span><input id="i-autor" maxlength="60" autocomplete="name" value="${esc(db.ajustes.autor)}"></label>
    <p class="s" style="margin-bottom:14px">Se envía este comentario, tu nombre si lo escribes y la versión de la app. Tus entrenamientos y medidas no se envían.</p>
    <div class="fila"><button class="b p">${i?.compartida ? 'Enviar corrección' : 'Enviar comentario'}</button>${i ? `<button type="button" class="b peligro" data-a="borrar-idea" data-id="${i.id}">Eliminar</button>` : ''}</div>`, () => {
    const texto = $('#i-texto').value.trim();
    if (!texto) return error('Escribe tu comentario.');
    const n = { id: i?.id || crypto.randomUUID(), creada: i?.creada ?? Date.now(), tipo: $('#i-tipo').value, donde: $('#i-donde').value, texto, compartida: null, cola: true };
    db.ajustes.autor = $('#i-autor').value.trim();
    if (i) db.ideas = db.ideas.map(x => x.id === i.id ? n : x); else db.ideas.push(n);
    if (!guardar()) return;
    cerrarHoja(); pintar(); enviarIdeas(true);
  });
}
/** Envía al buzón lo que está en cola. Sin internet queda pendiente y se reintenta solo. */
let enviando = false;
async function enviarIdeas(avisa) {
  const cola = db.ideas.filter(i => i.cola && !i.compartida);
  if (enviando || !cola.length) return;
  enviando = true;
  let mal = '', bien = 0;
  for (const i of cola) {
    let r = null;
    try {
      r = await fetch(BUZON, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(12000),
        body: JSON.stringify({ id: i.id, tipo: i.tipo, donde: i.donde, texto: i.texto, autor: db.ajustes.autor, version: VERSION }) });
    } catch { /* sin conexión */ }
    // Se busca de nuevo: mientras se enviaba pudo editarse, borrarse o recargarse.
    const x = db.ideas.find(y => y.id === i.id && y.texto === i.texto);
    if (r?.ok) { bien++; if (x) x.compartida = Date.now(); }
    else if (r && r.status >= 400 && r.status < 500 && r.status !== 429) { if (x) x.cola = false; mal = 'No se pudo enviar el comentario. Quedó guardado para que lo revises.'; }
    else { mal = 'Sin conexión con el buzón. El comentario se enviará solo más tarde.'; break; }
  }
  enviando = false; guardar();
  if (location.hash === '#mas' && !$('dialog[open]')) pintar();
  if (mal ? avisa : bien) avisar(mal || (avisa ? 'Comentario enviado. ¡Gracias!' : 'Se envió tu comentario pendiente.'));
}

/* ---------- Gráficos ---------- */
const obs = new ResizeObserver(es => es.forEach(e => e.target.dibuja?.()));
const pendientes = [];
/** puntos: [{x: ms, y}] ordenados. Devuelve el html; se dibuja al montar. */
function grafico(puntos, { f, barras = false, titulo, cab = 'Fecha' }) {
  const id = 'g' + pendientes.length;
  pendientes.push({ id, puntos, f, barras, titulo });
  return `<div class="graf" id="${id}"><svg role="img" aria-label="${esc(titulo)}"></svg><div class="t" hidden></div></div>
    <details><summary>Ver en tabla</summary><table><thead><tr><th>${cab}</th><th>${esc(titulo)}</th></tr></thead><tbody>${[...puntos].reverse().map(p => `<tr><td>${fecha(p.x, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${f(p.y)}</td></tr>`).join('')}</tbody></table></details>`;
}
function montarGraficos() {
  obs.disconnect();
  for (const { id, puntos: ps, f, barras } of pendientes.splice(0)) {
    const caja = document.getElementById(id), svg = caja.querySelector('svg'), t = caja.querySelector('.t');
    let sx, H = 210, W;
    svg.dibuja = () => {
      W = svg.clientWidth; if (!W) return;
      const ys = ps.map(p => p.y), hi0 = Math.max(...ys), lo0 = barras ? 0 : Math.min(...ys), m = barras ? 0 : (hi0 - lo0) * .15 || hi0 * .05 || 1;
      const hi = hi0 + m || 1, lo = Math.max(0, lo0 - m), a = 6, b = W - 6, top = 34, base = H - 26;
      const sy = v => base - (v - lo) / (hi - lo) * (base - top), n = ps.length, x0 = ps[0].x, x1 = ps[n - 1].x, paso = (b - a) / n;
      sx = i => barras ? a + paso * (i + .5) : n === 1 || x0 === x1 ? W / 2 : a + 6 + (ps[i].x - x0) / (x1 - x0) * (b - a - 12);
      const corta = ms => fecha(ms, { day: 'numeric', month: 'short' });
      let s = `<line class="g" x1="0" x2="${W}" y1="${base}" y2="${base}"/>`;
      if (barras) ps.forEach((p, i) => { const w = Math.min(28, paso - 4), y = sy(p.y), h = base - y, r = Math.min(4, h); if (h > 0) s += `<path d="M${sx(i) - w / 2} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z" fill="var(--marca)"/>`; });
      else {
        s += `<path d="${ps.map((p, i) => (i ? 'L' : 'M') + sx(i).toFixed(1) + ' ' + sy(p.y).toFixed(1)).join('')}" fill="none" stroke="var(--marca)" stroke-width="2" stroke-linejoin="round"/>`;
        ps.forEach((p, i) => { if (n <= 20 || i === n - 1) s += `<circle cx="${sx(i)}" cy="${sy(p.y)}" r="${i === n - 1 ? 5 : 4}" fill="var(--marca)" stroke="var(--bg)" stroke-width="2"/>`; });
      }
      const u = sx(n - 1);
      // La etiqueta va sobre el punto más alto del tramo que cubre, para no tapar la línea.
      let alto = sy(ps[n - 1].y);
      if (!barras) for (let i = n - 2; i >= 0; i--) {
        const izq = u - 80, xa = sx(i), xb = sx(i + 1), ya = sy(ps[i].y), yb = sy(ps[i + 1].y);
        alto = Math.min(alto, xa >= izq || xa === xb ? ya : yb + (ya - yb) * (xb - izq) / (xb - xa));
        if (xa < izq) break;
      }
      s += `<text class="fin" x="${Math.min(u, W - 4)}" y="${Math.max(20, alto - 12)}" text-anchor="${u > W - 60 ? 'end' : 'middle'}">${esc(f(ps[n - 1].y))}</text>`;
      s += n > 1 ? `<text x="0" y="${H - 6}">${corta(x0)}</text><text x="${W}" y="${H - 6}" text-anchor="end">${corta(x1)}</text>` : `<text x="${W / 2}" y="${H - 6}" text-anchor="middle">${corta(x0)}</text>`;
      svg.innerHTML = s + `<line class="cruz" y1="${top - 6}" y2="${base}" stroke="var(--suave)" visibility="hidden"/>`;
    };
    const mover = ev => {
      if (!sx) return;
      const x = ev.clientX - svg.getBoundingClientRect().left;
      let i = 0; ps.forEach((_, k) => { if (Math.abs(sx(k) - x) < Math.abs(sx(i) - x)) i = k; });
      const c = svg.querySelector('.cruz'); c.setAttribute('x1', sx(i)); c.setAttribute('x2', sx(i)); c.setAttribute('visibility', 'visible');
      t.textContent = `${fecha(ps[i].x, { day: 'numeric', month: 'short', year: '2-digit' })}: ${f(ps[i].y)}`; t.hidden = false;
      t.style.left = Math.max(0, Math.min(W - t.offsetWidth, sx(i) - t.offsetWidth / 2)) + 'px';
    };
    svg.onpointermove = svg.onpointerdown = mover;
    svg.onpointerleave = () => { t.hidden = true; svg.querySelector('.cruz')?.setAttribute('visibility', 'hidden'); };
    obs.observe(svg); svg.dibuja();
  }
}

/* ---------- Vistas ---------- */
function vistaHoy() {
  const ahora = Date.now(), l0 = L.lunes(ahora), meta = db.ajustes.meta;
  const sem = db.sesiones.filter(s => s.inicio >= l0 && s.inicio < L.lunes(ahora, 1)), n = sem.length, r = L.racha(db.sesiones, meta, ahora);
  const dias = new Set(sem.map(s => L.fechaLocal(s.inicio))), hoy = L.fechaLocal(ahora), d0 = new Date(l0);
  const colores = [20, 25, 15, 10, 20, 25, 15];
  const falta = meta - n;
  return `<header class="hero"><div class="c"><p class="s">${fecha(ahora, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <h1>${n >= meta ? 'Meta semanal cumplida' : n ? `${falta === 1 ? 'Falta 1 entreno' : `Faltan ${falta} entrenos`} para tu meta` : 'La barra parte vacía esta semana'}</h1>
      <p class="s">${n} de ${meta} esta semana${r > 1 ? `. ${r} semanas seguidas cumpliendo` : ''}</p>
      ${svgBarra(colores.slice(0, Math.min(n, 7)), { vacios: Math.max(0, falta), texto: `${n} de ${meta} entrenos esta semana` })}
      <div class="semana">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => { const f = L.fechaLocal(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i, 12).getTime()); return `<span class="${dias.has(f) ? 'si' : ''} ${f === hoy ? 'hoy' : ''}" aria-label="${fecha(L.deFecha(f), { weekday: 'long' })}${dias.has(f) ? ', entrenaste' : ''}">${d}</span>`; }).join('')}</div></div></header>
    <div class="c">${db.activa ? `<a class="b am ancho" href="#entreno" style="display:grid;place-items:center;margin-top:18px;color:#111214;text-decoration:none">Seguir con ${esc(db.activa.nombre)}</a>` : ''}
    <h2>Empezar una rutina</h2><ul class="lista">${db.rutinas.map(x => { const u = recientes().find(s => s.nombre === x.nombre); return `<li><button type="button" class="abre" data-a="empezar" data-id="${x.id}"><b>${esc(x.nombre)}</b><span class="s">${plural(x.ejercicios.length, 'ejercicio')}, ${u ? 'última vez ' + fecha(u.inicio) : 'todavía no la haces'}</span></button>${bico('edita', 'Editar ' + x.nombre, 'editar-rutina', `data-id="${x.id}"`)}</li>`; }).join('')}</ul>
    <div class="fila" style="margin-top:14px"><button type="button" class="b" data-a="libre">Entreno libre</button><button type="button" class="b" data-a="nueva-rutina">Nueva rutina</button></div>
    <h2>Cardio</h2><button type="button" class="b p ancho" data-a="cardio">Anotar cardio</button></div>`;
}

let verN = 40;
function vistaHistorial() {
  const r = recientes(); let mes = '';
  return `<div class="c"><div class="cab"><h1>Historial</h1></div>${!r.length ? '<div class="vacio" style="margin-top:16px"><b>Aún no hay entrenamientos</b><p>Cuando termines uno, aparecerá aquí con sus series y récords.</p></div>' : r.slice(0, verN).map(s => {
    const m = fecha(s.inicio, { month: 'long', year: 'numeric' }), h = m !== mes ? `${mes ? '</ul>' : ''}<h2>${m[0].toUpperCase() + m.slice(1)}</h2><ul class="lista">` : ''; mes = m;
    const c = s.tipo === 'cardio', p = c && L.ritmo(s);
    return `${h}<li><button type="button" class="abre" data-a="ver" data-id="${s.id}"><b>${esc(c ? s.actividad : s.nombre)}</b><span class="s">${fecha(s.inicio)}${c ? `, ${L.reloj(s.seg)}${p ? `, ${L.reloj(p)} por km` : ''}` : `, ${plural(L.totalSeries(s), 'serie')}`}</span></button><span class="dato">${c ? (s.km ? fmt(s.km) + ' km' : '') : L.volumen(s) ? fmt(L.volumen(s), 0) + ' kg' : ''}</span></li>`;
  }).join('') + '</ul>'}${r.length > verN ? '<button type="button" class="b ancho" style="margin-top:16px" data-a="mas-historial">Ver más antiguos</button>' : ''}</div>`;
}

let ejProg = null, medProg = null;
function vistaProgreso() {
  const cuenta = {};
  for (const s of recientes()) for (const e of s.ejercicios || []) if (L.validas(e).length) cuenta[e.ej] = (cuenta[e.ej] || 0) + 1;
  const ids = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]), ahora = Date.now();
  if (!cuenta[ejProg]) ejProg = ids[0];
  const cardio = db.sesiones.filter(s => s.tipo === 'cardio');
  let h = '<div class="c"><div class="cab"><h1>Progreso</h1></div>';
  if (!db.sesiones.length) return h + '<div class="vacio" style="margin-top:16px"><b>Todavía no hay nada que medir</b><p>Guarda tu primer entrenamiento y aquí verás cómo cambian tus marcas.</p></div></div>';
  if (ejProg) {
    const t = tipoDe(ejProg), hist = L.historialEj(db, ejProg), ms = hist.map(x => ({ x: x.s.inicio, ...L.marcas(x.series, t) }));
    const mets = t === 'peso' ? [['kg', 'Peso máximo', v => fmt(v) + ' kg'], ['rm', '1RM estimado', v => fmt(v, 1) + ' kg'], ['vol', 'Volumen', v => fmt(v, 0) + ' kg']]
      : t === 'reps' ? [['max', 'Mejor serie', v => plural(v, 'rep')], ['total', 'Repeticiones totales', v => fmt(v)]] : [['max', 'Mejor tiempo', L.reloj], ['total', 'Tiempo total', L.reloj]];
    const m = mets.find(x => x[0] === medProg) || mets[0], ps = ms.map(x => ({ x: x.x, y: x[m[0]] })).filter(p => p.y > 0);
    h += `<label class="campo" style="margin-top:14px"><span>Ejercicio</span><select id="p-ej">${ids.map(i => `<option value="${i}" ${i === ejProg ? 'selected' : ''}>${esc(nombreDe(i))}</option>`).join('')}</select></label>
      <div class="chips" style="margin:0">${mets.map(x => `<button type="button" data-a="metrica" data-m="${x[0]}" aria-pressed="${x === m}">${x[1]}</button>`).join('')}</div>
      ${ps.length ? `<div class="cifras" style="grid-template-columns:repeat(2,1fr)"><div><strong>${m[2](Math.max(...ps.map(p => p.y)))}</strong><span class="s">mejor marca</span></div><div><strong>${ms.length}</strong><span class="s">${ms.length === 1 ? 'sesión' : 'sesiones'}</span></div></div>${grafico(ps, { f: m[2], titulo: m[1] })}` : '<p class="s" style="margin:14px 0">Sin datos para esta medida. El 1RM se estima con series de hasta 12 repeticiones.</p>'}`;
  }
  h += `<h2>Entrenos por semana</h2>${grafico(L.porSemana(db.sesiones, () => 1, 12, ahora), { f: v => fmt(v), barras: true, titulo: 'Entrenos', cab: 'Semana del' })}`;
  if (cardio.length) {
    const km = cardio.some(s => s.km && s.inicio >= L.lunes(ahora, -11));
    h += `<h2>${km ? 'Kilómetros' : 'Minutos de cardio'} por semana</h2>${grafico(L.porSemana(cardio, km ? s => s.km || 0 : s => s.seg / 60, 12, ahora), { f: v => fmt(v, km ? 1 : 0) + (km ? ' km' : ' min'), barras: true, titulo: km ? 'Kilómetros' : 'Minutos', cab: 'Semana del' })}`;
  }
  return h + '</div>';
}

let medCuerpo = 'peso';
function vistaCuerpo() {
  const o = cuerpoOrden(), con = L.MEDIDAS.filter(([k]) => o.some(c => c[k] !== null));
  let h = `<div class="c"><div class="cab"><h1>Peso y medidas</h1></div><button type="button" class="b p ancho" style="margin:14px 0 18px" data-a="cuerpo">Anotar peso y medidas</button>`;
  if (!o.length) return h + '<div class="vacio"><b>Sin registros</b><p>Anota tu peso o cualquier medida para ver su evolución.</p></div></div>';
  const [k, , u] = con.find(x => x[0] === medCuerpo) || con[0], ps = o.filter(c => c[k] !== null).map(c => ({ x: L.deFecha(c.fecha), y: c[k] })), dif = ps.at(-1).y - ps[0].y;
  h += `<div class="chips" style="margin:0">${con.map(x => `<button type="button" data-a="medida" data-m="${x[0]}" aria-pressed="${x[0] === k}">${x[1]}</button>`).join('')}</div>
    <div class="cifras" style="grid-template-columns:repeat(2,1fr)"><div><strong>${fmt(ps.at(-1).y)} ${u}</strong><span class="s">último registro</span></div>${ps.length > 1 ? `<div><strong>${dif > 0 ? '+' : ''}${fmt(dif)} ${u}</strong><span class="s">desde el ${fecha(ps[0].x, { day: 'numeric', month: 'short' })}</span></div>` : ''}</div>
    ${grafico(ps, { f: v => `${fmt(v)} ${u}`, titulo: con.find(x => x[0] === k)[1] })}<h2>Registros</h2><ul class="lista">${o.reverse().map(c => `<li><button type="button" class="abre" data-a="ver-cuerpo" data-id="${c.id}"><b>${fecha(L.deFecha(c.fecha), { day: 'numeric', month: 'long', year: 'numeric' })}</b><span class="s">${L.MEDIDAS.filter(([m]) => c[m] !== null).map(([m, n, w]) => `${n} ${fmt(c[m])} ${w}`).join(', ')}</span></button></li>`).join('')}</ul>`;
  return h + '</div>';
}

function vistaMas() {
  const a = db.ajustes;
  return `<div class="c"><div class="cab"><h1>Más</h1></div><h2>Ideas para mejorar</h2>
    <p style="margin-bottom:14px">¿Algo falta, molesta o no se entiende? Escríbelo aquí y nos llega directo.</p>
    <button type="button" class="b p ancho" data-a="idea">Dejar un comentario</button>
    ${db.ideas.length ? `<ul class="lista" style="margin-top:16px">${[...db.ideas].sort((x, y) => y.creada - x.creada).map(i => `<li><button type="button" class="abre" data-a="ver-idea" data-id="${i.id}"><b class="corta">${esc(i.texto)}</b><span class="s">${L.TIPOS_IDEA[i.tipo]}, ${esc(i.donde)}. ${fecha(i.creada, { day: 'numeric', month: 'short' })}, ${i.compartida ? 'enviado' : i.cola ? 'se enviará cuando haya internet' : 'sin enviar'}</span></button></li>`).join('')}</ul>` : ''}
    <h2>Respaldo</h2>
    <p>Tus datos viven solo en este teléfono. Si borras los datos del navegador o cambias de equipo, se pierden sin un respaldo.</p><p class="s" style="margin:6px 0 14px">${a.respaldo ? 'Último respaldo: ' + fecha(a.respaldo, { day: 'numeric', month: 'long', year: 'numeric' }) : 'Aún no has hecho un respaldo.'}</p>
    <div class="fila"><button type="button" class="b p" data-a="exportar">Exportar respaldo</button><button type="button" class="b" data-a="importar">Importar respaldo</button><button type="button" class="b" data-a="csv">Exportar a Excel (CSV)</button></div><input type="file" id="archivo" accept=".json,application/json" hidden>
    <h2>Ajustes</h2>
    <label class="ajuste"><span>Meta de entrenos por semana</span><select data-aj="meta">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option ${n === a.meta ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="ajuste"><span>Descanso entre series</span><select data-aj="descanso">${[...new Set([0, 30, 45, 60, 90, 120, 150, 180, 240, 300, a.descanso])].sort((x, y) => x - y).map(n => `<option value="${n}" ${n === a.descanso ? 'selected' : ''}>${n ? L.reloj(n) : 'Sin reloj'}</option>`).join('')}</select></label>
    <label class="ajuste"><span>Peso de la barra (kg)</span><input data-aj="barra" inputmode="decimal" value="${campo(a.barra)}"></label>
    <label class="ajuste"><span>Sonido y vibración al terminar el descanso</span><input type="checkbox" data-aj="sonido" ${a.sonido ? 'checked' : ''}></label>
    ${db.propios.length ? `<h2>Ejercicios propios</h2><ul class="lista">${db.propios.map(e => `<li><div class="abre"><b>${esc(e.nombre)}</b><span class="s">${esc(e.grupo)}</span></div>${bico('x', 'Eliminar ' + e.nombre, 'borrar-ej', `data-id="${e.id}"`)}</li>`).join('')}</ul>` : ''}
    <h2>Borrar</h2><button type="button" class="b peligro ancho" data-a="borrar-todo">Borrar todos los datos</button></div>`;
}

const VISTAS = { hoy: ['Hoy', vistaHoy], historial: ['Historial', vistaHistorial], progreso: ['Progreso', vistaProgreso], cuerpo: ['Cuerpo', vistaCuerpo], mas: ['Más', vistaMas] };
function pintar() {
  const r = location.hash.slice(1) || 'hoy', sesion = r === 'entreno' || r === 'editar';
  pendientes.length = 0;
  $('#vista').innerHTML = sesion ? vistaSesion() : (VISTAS[r] || VISTAS.hoy)[1]();
  const actual = sesion ? 'hoy' : VISTAS[r] ? r : 'hoy';
  $('#nav').innerHTML = Object.entries(VISTAS).map(([k, [n]]) => `<a href="#${k}" ${k === actual ? 'aria-current="page"' : ''}>${ico(k)}${n}</a>`).join('');
  montarGraficos(); tic();
}

/* ---------- Relojes ---------- */
let audio, traba = null;
function sonar() {
  if (!db.ajustes.sonido) return;
  navigator.vibrate?.([250, 120, 250]);
  if (audio) [0, .25, .5].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(), i = audio.currentTime + t; o.frequency.value = 880; g.gain.setValueAtTime(.25, i); g.gain.exponentialRampToValueAtTime(.001, i + .18); o.connect(g).connect(audio.destination); o.start(i); o.stop(i + .2); });
}
/** Mantiene la pantalla encendida mientras se entrena, para que el descanso suene. */
async function bloqueo() {
  const quiere = !!db.activa && location.hash === '#entreno' && document.visibilityState === 'visible';
  try {
    if (quiere && !traba) { traba = await navigator.wakeLock?.request('screen'); traba?.addEventListener('release', () => { traba = null; }); }
    else if (!quiere && traba) await traba.release();
  } catch { traba = null; }
}
function tic() {
  const d = db.descanso, caja = $('#descanso'), ahora = Date.now();
  if (d) {
    const q = (d.fin - ahora) / 1000;
    if (q <= 0) { db.descanso = null; guardar(); caja.hidden = true; if (q > -5) { sonar(); avisar('Descanso terminado. Sigue la próxima serie.'); } }
    else {
      if (!caja.firstChild) caja.innerHTML = `<div><strong role="timer" aria-label="Descanso restante"></strong><button type="button" data-a="d-mas" data-n="-15">−15</button><button type="button" data-a="d-mas" data-n="15">+15</button><button type="button" data-a="d-salta">Saltar</button></div><i></i>`;
      caja.hidden = false; caja.querySelector('strong').textContent = L.reloj(Math.ceil(q)); caja.querySelector('i').style.transform = `scaleX(${Math.min(1, q / d.total)})`;
    }
  } else caja.hidden = true;
  if (db.activa && location.hash === '#entreno') { const e = $('#reloj'); if (e) e.textContent = L.reloj((ahora - db.activa.inicio) / 1000); }
}
setInterval(tic, 500);

function descargar(nombre, tipo, texto) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/* ---------- Acciones ---------- */
const acciones = {
  cerrar: cerrarHoja,
  async empezar(d) { const r = db.rutinas.find(x => x.id === d.id); if (await puedeEmpezar()) empezar(r.nombre, r.ejercicios); },
  async libre() { if (await puedeEmpezar()) empezar('Entreno libre', []); },
  async repetir(d) {
    const s = db.sesiones.find(x => x.id === d.id);
    if (await puedeEmpezar()) { cerrarHoja(); empezar(s.nombre, s.ejercicios.map(e => ({ ej: e.ej, series: L.validas(e).length || 1 }))); }
  },
  'nueva-rutina': () => editarRutina(), 'editar-rutina': d => editarRutina(db.rutinas.find(r => r.id === d.id)),
  cardio: () => hojaCardio(), cuerpo: () => hojaCuerpo(), 'ver-cuerpo': d => hojaCuerpo(db.cuerpo.find(c => c.id === d.id)),
  ver(d) { const s = db.sesiones.find(x => x.id === d.id); s.tipo === 'cardio' ? hojaCardio(s) : verSesion(s); },
  editar(d) { db.edicion = structuredClone(db.sesiones.find(x => x.id === d.id)); guardar(); cerrarHoja(); location.hash = 'editar'; },
  'borrar-sesion'(d) { const s = db.sesiones.find(x => x.id === d.id); db.sesiones = db.sesiones.filter(x => x !== s); guardar(); cerrarHoja(); pintar(); avisar('Entrenamiento eliminado.', () => db.sesiones.push(s)); },
  'borrar-cuerpo'(d) { const c = db.cuerpo.find(x => x.id === d.id); db.cuerpo = db.cuerpo.filter(x => x !== c); guardar(); cerrarHoja(); pintar(); avisar('Registro eliminado.', () => db.cuerpo.push(c)); },
  idea: () => hojaIdea(), 'ver-idea': d => hojaIdea(db.ideas.find(i => i.id === d.id)),
  'borrar-idea'(d) { const i = db.ideas.find(x => x.id === d.id); db.ideas = db.ideas.filter(x => x !== i); guardar(); cerrarHoja(); pintar(); avisar(i.compartida ? 'Eliminado de este teléfono. Ya se había enviado.' : 'Comentario eliminado.', () => db.ideas.push(i)); },
  'mas-historial'() { verN += 40; pintar(); },
  metrica(d) { medProg = d.m; pintar(); }, medida(d) { medCuerpo = d.m; pintar(); },

  hecha(d) {
    const s = abierta(), e = s.ejercicios[d.i], x = e.series[d.j], t = tipoDe(e.ej);
    if (x.ok) x.ok = false;
    else {
      const sug = sugerida(s, e, +d.j), c = t === 'tiempo' ? 'seg' : 'reps';
      const valor = x[c] ?? sug?.[c];
      if (!valor) { avisar(c === 'seg' ? 'Anota los segundos de esta serie.' : 'Anota las repeticiones de esta serie.'); $(`#s${d.i}-${d.j}-${c}`).focus(); return; }
      x[c] = valor; if (t === 'peso') x.kg = x.kg ?? sug?.kg ?? 0;
      x.ok = true;
      if (!editando()) {
        const h = L.historialEj(db, e.ej, s.inicio, s.id).flatMap(y => y.series), k = t === 'peso' ? 'kg' : c;
        const previas = [...h, ...e.series.filter(y => y !== x && y.ok && !y.cal)];
        if (h.length && !x.cal && x[k] > Math.max(...previas.map(y => y[k] || 0))) avisar(`Récord en ${nombreDe(e.ej)}: ${textoRecord({ que: k === 'seg' ? 'tiempo' : k, valor: x[k] })}`);
        if (db.ajustes.descanso) db.descanso = { fin: Date.now() + db.ajustes.descanso * 1000, total: db.ajustes.descanso };
      }
    }
    guardar(); repintarEj(+d.i); tic(); $(`#ej${d.i} .v[data-j="${d.j}"]`)?.focus({ preventScroll: true });
  },
  cal(d) { const x = abierta().ejercicios[d.i].series[d.j]; x.cal = !x.cal; guardar(); repintarEj(+d.i); avisar(x.cal ? 'Serie de calentamiento: no cuenta para récords ni volumen.' : 'Serie normal.'); },
  'mas-serie'(d) { abierta().ejercicios[d.i].series.push(serieVacia()); guardar(); repintarEj(+d.i); },
  'menos-serie'(d) { const e = abierta().ejercicios[d.i], x = e.series.pop(); guardar(); repintarEj(+d.i); if (x.ok) avisar('Serie quitada.', () => e.series.push(x)); },
  subir(d) { const l = abierta().ejercicios, i = +d.i;[l[i - 1], l[i]] = [l[i], l[i - 1]]; guardar(); pintar(); },
  'quitar-ej'(d) { const l = abierta().ejercicios, [e] = l.splice(+d.i, 1); guardar(); pintar(); avisar(`${nombreDe(e.ej)} quitado.`, () => l.splice(+d.i, 0, e)); },
  elegir: () => elegirEjercicio(id => { const l = abierta().ejercicios; l.push({ ej: id, series: Array.from({ length: 3 }, serieVacia) }); guardar(); cerrarHoja(); pintar(); $('#ej' + (l.length - 1)).scrollIntoView({ block: 'center' }); }),
  terminar,
  async descartar() {
    const ed = editando();
    if (!await confirmar(ed ? '¿Salir sin guardar?' : '¿Descartar entrenamiento?', ed ? 'La sesión queda como estaba antes de editarla.' : 'Se pierde lo que anotaste en esta sesión.', ed ? 'Salir' : 'Descartar', true)) return;
    if (ed) db.edicion = null; else { db.activa = null; db.descanso = null; }
    guardar(); bloqueo(); location.replace(ed ? '#historial' : '#hoy');
  },
  'd-mas'(d) { if (!db.descanso) return; db.descanso.fin += d.n * 1000; db.descanso.total = Math.max(1, db.descanso.total + +d.n); guardar(); tic(); },
  'd-salta'() { db.descanso = null; guardar(); tic(); },

  grupo(d) { grupo = grupo === d.g ? '' : d.g; pintarBusqueda(); }, elige: d => elegido(d.id), 'nuevo-ej': crearEjercicio,
  'r-serie'(d) { leeRut(); const e = rut.ejercicios[d.i]; e.series = Math.min(20, Math.max(1, e.series + +d.n)); hojaRutina(); },
  'r-sube'(d) { leeRut(); const l = rut.ejercicios, i = +d.i;[l[i - 1], l[i]] = [l[i], l[i - 1]]; hojaRutina(); },
  'r-quita'(d) { leeRut(); rut.ejercicios.splice(+d.i, 1); hojaRutina(); },
  'r-agrega'() { leeRut(); elegirEjercicio(id => { rut.ejercicios.push({ ej: id, series: 3 }); hojaRutina(); }); },
  'r-borra'() { const i = db.rutinas.findIndex(r => r.id === rut.id), [r] = db.rutinas.splice(i, 1); guardar(); cerrarHoja(); pintar(); avisar('Rutina eliminada. Su historial se conserva.', () => db.rutinas.splice(i, 0, r)); },

  exportar() { db.ajustes.respaldo = Date.now(); guardar(); descargar(`repite-${L.fechaLocal(Date.now())}.json`, 'application/json', JSON.stringify(db)); pintar(); avisar('Respaldo creado. Guárdalo fuera del teléfono, por ejemplo en Drive.'); },
  csv() { descargar(`repite-${L.fechaLocal(Date.now())}.csv`, 'text/csv', L.aCSV(db, nombreDe)); },
  importar: () => $('#archivo').click(),
  'borrar-ej'(d) {
    const usa = l => l?.ejercicios?.some(e => e.ej === d.id);
    if ([...db.sesiones, ...db.rutinas, db.activa, db.edicion].some(usa)) return avisar('No se puede eliminar: está en una rutina o en tu historial.');
    const i = db.propios.findIndex(e => e.id === d.id), [e] = db.propios.splice(i, 1); guardar(); pintar(); avisar('Ejercicio eliminado.', () => db.propios.splice(i, 0, e));
  },
  async 'borrar-todo'() { if (await confirmar('¿Borrar todos los datos?', `Se eliminan ${plural(db.sesiones.length, 'entrenamiento')}, tus rutinas, tus medidas y tus comentarios. No se puede deshacer.`, 'Borrar todo', true)) { db = L.datosNuevos(); guardar(); location.hash = 'hoy'; pintar(); avisar('Datos borrados.'); } },
};
const leeRut = () => { rut.nombre = $('#r-nombre').value; };

document.addEventListener('click', e => {
  if (!audio && window.AudioContext) audio = new AudioContext();
  if (audio?.state === 'suspended') audio.resume();
  if (e.target.id === 'hoja') return cerrarHoja();
  const b = e.target.closest('[data-a]'); if (b) acciones[b.dataset.a](b.dataset);
});
$('#hoja').addEventListener('submit', e => { e.preventDefault(); alEnviar?.(); });
$('#hoja').addEventListener('close', () => document.body.append($('#aviso')));

document.addEventListener('input', e => {
  const t = e.target, s = abierta();
  if (t.id === 'busca') return pintarBusqueda();
  if (t.dataset.c && s) {
    const x = s.ejercicios[t.dataset.i].series[t.dataset.j], c = t.dataset.c, v = L.num(t.value);
    x[c] = c === 'kg' || v === null ? v : Math.round(v);
    if (x.ok && c !== 'kg' && !x[c]) { x.ok = false; const f = t.closest('.serie'); f.classList.remove('ok'); f.querySelector('.v').setAttribute('aria-pressed', 'false'); }
    const b = $('#barra' + t.dataset.i); if (b) b.innerHTML = htmlBarra(s, t.dataset.i);
    guardar();
  } else if (t.id === 's-notas' && s) { s.notas = t.value; guardar(); }
  else if (t.id === 's-nombre' && s) { s.nombre = t.value.trim() || 'Entrenamiento'; $('.tope h1').textContent = s.nombre; guardar(); }
});
document.addEventListener('change', async e => {
  const t = e.target, k = t.dataset.aj;
  if (k) {
    if (k === 'sonido') db.ajustes.sonido = t.checked;
    else { const v = L.num(t.value); if (v === null || v > (k === 'barra' ? 50 : 600)) { t.value = campo(db.ajustes[k]); return avisar('La barra debe pesar entre 0 y 50 kg.'); } db.ajustes[k] = v; }
    guardar(); avisar('Ajuste guardado.');
  } else if (t.id === 'p-ej') { ejProg = t.value; pintar(); }
  else if (t.id === 'archivo' && t.files[0]) {
    let n; try { n = L.normalizar(JSON.parse(await t.files[0].text())); } catch { t.value = ''; return avisar('Ese archivo no es un respaldo de Repite. No se cambió nada.'); }
    t.value = '';
    if (!await confirmar('¿Reemplazar tus datos?', `El respaldo trae ${plural(n.sesiones.length, 'entrenamiento')} y ${plural(n.cuerpo.length, 'registro')} de medidas. Reemplaza los ${plural(db.sesiones.length, 'entrenamiento')} que tienes ahora.`, 'Reemplazar', true)) return;
    const previo = db; db = n; if (!guardar()) { db = previo; return; }
    pintar(); avisar('Respaldo importado.', () => { db = previo; });
  }
});
document.addEventListener('focusin', e => { if (e.target.matches('.serie input')) e.target.select(); });
addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); pintar(); scrollTo(0, 0); bloqueo(); });
addEventListener('storage', e => { if (e.key === CLAVE) { db = cargar(); pintar(); } });
let dia = L.fechaLocal(Date.now());
document.addEventListener('visibilitychange', () => {
  bloqueo(); const d = L.fechaLocal(Date.now());
  if (document.visibilityState === 'visible' && d !== dia) { dia = d; if (!location.hash || location.hash === '#hoy') pintar(); }
});

addEventListener('online', () => enviarIdeas());

pintar(); bloqueo(); enviarIdeas();
if (dañado) avisar('Los datos guardados no se pudieron leer. Quedó una copia; importa tu último respaldo en Más.');
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.search === '?sw')) navigator.serviceWorker.register('sw.js');
