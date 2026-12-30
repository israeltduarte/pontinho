-- Mesas ao vivo. `owner` é o hash do segredo de quem marca os pontos.
CREATE TABLE mesas (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL
);
CREATE INDEX mesas_updated ON mesas (updated);
