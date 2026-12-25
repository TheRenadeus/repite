# Repite

App web instalable para registrar pesas, cardio, ejercicios en casa y medidas corporales. Sin cuentas ni servidor: los datos quedan en el navegador (`localStorage`, clave `repite`) y se respaldan en Más > Exportar respaldo.

- `logica.js`: cálculos puros y validación del respaldo. `npm test` los prueba.
- `catalogo.js`: ejercicios y rutinas iniciales. No cambiar los `id`: el historial los usa.
- `app.js`: pantallas y acciones. `sw.js`: uso sin conexión.

No hay compilación. Para probar: `python -m http.server 4197` y abrir http://localhost:4197. El modo sin conexión se activa con https, o en local con `?sw`.

Los comentarios de mejora (Más > Ideas para mejorar) quedan en el teléfono de quien los escribe y llegan solo cuando esa persona los comparte.

Al publicar cambios, subir el número de `CACHE` en `sw.js` y `VERSION` en `app.js` (una prueba revisa que coincidan).
