# Repite

App web instalable para registrar pesas, cardio, ejercicios en casa y medidas corporales. Sin cuentas: los entrenamientos quedan en el navegador (`localStorage`, clave `repite`) y se respaldan en Más > Exportar respaldo.

- `logica.js`: cálculos puros y validación del respaldo. `npm test` los prueba.
- `catalogo.js`: ejercicios y rutinas iniciales. No cambiar los `id`: el historial los usa.
- `app.js`: pantallas y acciones. `sw.js`: uso sin conexión.

No hay compilación. Para probar: `python -m http.server 4197` y abrir http://localhost:4197. El modo sin conexión se activa con https, o en local con `?sw`.

## Comentarios

Más > Ideas para mejorar envía el comentario, el nombre opcional y la versión de la app al buzón de `buzon/` (Cloudflare Worker con base D1). Los entrenamientos y medidas nunca se envían. Sin internet, el comentario queda en cola y se reintenta.

- Leer los nuevos: `node buzon/leer.mjs` (`--todos` incluye los revisados, `--revisados <id>` los marca). La dirección y la clave están en `~/.repite-buzon.json`, fuera del repositorio.
- Publicar cambios del buzón: `npx wrangler login` y `npx wrangler deploy` dentro de `buzon/`.

## Publicar

Al publicar cambios, subir el número de `CACHE` en `sw.js` y `VERSION` en `app.js` (una prueba revisa que coincidan).
