-- Покупка жемчуга за Telegram Stars. charge_id от Telegram уникален: повторное уведомление не начислит дважды.
CREATE TABLE IF NOT EXISTS star_payments (
  id          BIGSERIAL PRIMARY KEY,
  player_id   BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  pack_id     TEXT NOT NULL,
  stars       INT NOT NULL,
  pearls      INT NOT NULL,
  charge_id   TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  refunded_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS star_payments_player_idx ON star_payments (player_id, created_at DESC);
-- Сколько жемчуга игрок купил за всё время: купленное и заработанное считаются отдельно
ALTER TABLE players ADD COLUMN IF NOT EXISTS pearls_bought BIGINT NOT NULL DEFAULT 0;
