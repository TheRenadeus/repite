// Buzón de comentarios de Repite (Cloudflare Worker + D1).
// Cualquiera con la app puede dejar un comentario; leerlos exige la clave CLAVE_LECTURA.
const TIPOS = ['idea', 'falla', 'gusta'];
const MAX_CUERPO = 12000, MAX_DIA = 300, MAX_TOTAL = 20000;

const json = (datos, status, extra) => new Response(JSON.stringify(datos), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } });
const texto = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';

async function autorizado(req, env) {
  if (!env.CLAVE_LECTURA) return false;
  const h = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  const [a, b] = await Promise.all([h(req.headers.get('authorization') || ''), h('Bearer ' + env.CLAVE_LECTURA)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

async function recibir(req, env, cors) {
  const { success } = await env.LIMITE.limit({ key: req.headers.get('cf-connecting-ip') || 'local' });
  if (!success) return json({ error: 'Demasiados envíos seguidos.' }, 429, cors);
  if (+req.headers.get('content-length') > MAX_CUERPO) return json({ error: 'Muy largo.' }, 413, cors);
  const cuerpo = await req.text();
  if (cuerpo.length > MAX_CUERPO) return json({ error: 'Muy largo.' }, 413, cors);
  let c; try { c = JSON.parse(cuerpo); } catch { c = null; }
  const t = texto(c?.texto, 2000);
  if (!t || typeof c.id !== 'string' || !/^[\w-]{8,60}$/.test(c.id) || !TIPOS.includes(c.tipo)) return json({ error: 'Comentario inválido.' }, 400, cors);
  const ahora = Date.now();
  const n = await env.DB.prepare('SELECT count(*) total, coalesce(sum(recibido > ?), 0) dia FROM comentarios').bind(ahora - 864e5).first();
  if (n.dia >= MAX_DIA || n.total >= MAX_TOTAL) return json({ error: 'Buzón lleno por ahora.' }, 429, cors);
  // El id lo genera la app al azar: reenviar el mismo comentario lo corrige en vez de duplicarlo.
  await env.DB.prepare(`INSERT INTO comentarios (id, recibido, tipo, donde, texto, autor, version) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET recibido = excluded.recibido, tipo = excluded.tipo, donde = excluded.donde, texto = excluded.texto, autor = excluded.autor, version = excluded.version, revisado = NULL`)
    .bind(c.id, ahora, c.tipo, texto(c.donde, 40), t, texto(c.autor, 60), Number.isInteger(c.version) ? c.version : 0).run();
  return json({ ok: true }, 201, cors);
}

export default {
  async fetch(req, env) {
    const { pathname, searchParams } = new URL(req.url);
    if (req.method === 'POST' && pathname === '/revisados') {
      if (!await autorizado(req, env)) return json({ error: 'Sin permiso.' }, 401);
      const ids = (await req.json()).ids.slice(0, 50);
      if (ids.length) await env.DB.batch(ids.map(i => env.DB.prepare('UPDATE comentarios SET revisado = ? WHERE id = ?').bind(Date.now(), i)));
      return json({ ok: true }, 200);
    }
    if (req.method === 'GET' && pathname === '/') {
      if (!await autorizado(req, env)) return json({ error: 'Sin permiso.' }, 401);
      const { results } = await env.DB.prepare(`SELECT * FROM comentarios ${searchParams.has('todos') ? '' : 'WHERE revisado IS NULL'} ORDER BY recibido DESC LIMIT 500`).all();
      return json(results, 200);
    }
    const origen = req.headers.get('origin') || '';
    if (pathname !== '/' || !env.ORIGENES.split(',').includes(origen)) return json({ error: 'No permitido.' }, 403);
    const cors = { 'access-control-allow-origin': origen, vary: 'origin' };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    if (req.method !== 'POST') return json({ error: 'No permitido.' }, 405, cors);
    try { return await recibir(req, env, cors); }
    catch (e) { console.error(e); return json({ error: 'No se pudo guardar.' }, 500, cors); }
  },
};
