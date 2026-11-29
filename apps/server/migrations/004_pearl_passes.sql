-- Пропуски на платные локации за жемчуг: на 4 часа, сутки или неделю
CREATE TABLE pearl_passes (
  player_id   BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  location_id TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (player_id, location_id)
);
