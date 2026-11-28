CREATE TABLE tournaments (
  id           BIGSERIAL PRIMARY KEY,
  title        JSONB NOT NULL,               -- { ru, en }
  rules        JSONB NOT NULL,               -- TournamentRules из @bite/shared
  starts_at    TIMESTAMPTZ NOT NULL,
  ends_at      TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
  finalized_at TIMESTAMPTZ,                  -- призы выплачены
  created_by   BIGINT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX tournaments_ends_idx ON tournaments (ends_at);

CREATE TABLE tournament_entries (
  tournament_id BIGINT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  player_id     BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  score         NUMERIC(12,3) NOT NULL DEFAULT 0,
  fish_count    INT NOT NULL DEFAULT 0,
  joined_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  scored_at     TIMESTAMPTZ NOT NULL DEFAULT now(),  -- при равном счёте выше тот, кто набрал его раньше
  place         INT,
  prize_coins   BIGINT NOT NULL DEFAULT 0,
  prize_pearls  BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (tournament_id, player_id)
);
CREATE INDEX tournament_entries_rank_idx ON tournament_entries (tournament_id, score DESC, scored_at);

ALTER TABLE casts ADD COLUMN tournament_id BIGINT REFERENCES tournaments(id) ON DELETE SET NULL;
ALTER TABLE catches ADD COLUMN tournament_id BIGINT REFERENCES tournaments(id) ON DELETE SET NULL;
