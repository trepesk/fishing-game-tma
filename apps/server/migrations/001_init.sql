CREATE TABLE players (
  id          BIGINT PRIMARY KEY,           -- Telegram user id
  username    TEXT,
  first_name  TEXT NOT NULL DEFAULT '',
  lang        TEXT NOT NULL DEFAULT 'en',
  coins       BIGINT NOT NULL DEFAULT 0 CHECK (coins >= 0),
  pearls      BIGINT NOT NULL DEFAULT 0 CHECK (pearls >= 0),
  xp          BIGINT NOT NULL DEFAULT 0,
  loadout     JSONB NOT NULL,
  location_id TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE inventory (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  gear_id   TEXT NOT NULL,
  qty       INT NOT NULL CHECK (qty >= 0),
  PRIMARY KEY (player_id, gear_id)
);

CREATE TABLE permits (
  player_id   BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  location_id TEXT NOT NULL,
  day         DATE NOT NULL,
  PRIMARY KEY (player_id, location_id, day)
);

CREATE TABLE casts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id   BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  location_id TEXT NOT NULL,
  loadout     JSONB NOT NULL,
  seed        INT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'waiting',  -- waiting | fighting | landed | lost
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  hooked_at   TIMESTAMPTZ
);
CREATE INDEX casts_player_idx ON casts (player_id, created_at DESC);

CREATE TABLE catches (
  id          BIGSERIAL PRIMARY KEY,
  player_id   BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  cast_id     UUID NOT NULL UNIQUE REFERENCES casts(id),
  fish_id     TEXT NOT NULL,
  weight_kg   NUMERIC(8,3) NOT NULL,
  location_id TEXT NOT NULL,
  caught_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  sold_at     TIMESTAMPTZ,
  sold_price  INT
);
CREATE INDEX catches_player_idx ON catches (player_id, sold_at);
