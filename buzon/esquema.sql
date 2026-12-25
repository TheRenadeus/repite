CREATE TABLE IF NOT EXISTS comentarios (
  id TEXT PRIMARY KEY,
  recibido INTEGER NOT NULL,
  tipo TEXT NOT NULL,
  donde TEXT NOT NULL,
  texto TEXT NOT NULL,
  autor TEXT NOT NULL,
  version INTEGER NOT NULL,
  revisado INTEGER
);
CREATE INDEX IF NOT EXISTS comentarios_recibido ON comentarios (recibido);
