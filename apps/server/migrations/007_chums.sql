-- Прикормка: у игрока одна активная, действует только в локации, где брошена
CREATE TABLE chums (
  player_id   BIGINT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  gear_id     TEXT NOT NULL,
  location_id TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL
);
