-- Постройки игроков: приносят жемчуг за дни, в которые владелец отработал смену
CREATE TABLE IF NOT EXISTS buildings (
  id          BIGSERIAL PRIMARY KEY,
  player_id   BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  building_id TEXT NOT NULL,
  level       SMALLINT NOT NULL DEFAULT 1,
  -- Начислено, но ещё не забрано (дробное: доход в день бывает нецелым)
  pending     NUMERIC NOT NULL DEFAULT 0,
  built_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS buildings_player_idx ON buildings (player_id);

-- Общий фонд выплат постройкам (одна строка). balance включает резерв.
-- inflow: сколько жемчуга приходит в фонд в день. Пока нет платежей, задаётся вручную (тестовые числа).
CREATE TABLE IF NOT EXISTS econ_fund (
  id       SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  balance  NUMERIC NOT NULL,
  inflow   NUMERIC NOT NULL,
  last_day DATE NOT NULL,
  last_k   NUMERIC NOT NULL DEFAULT 1
);
INSERT INTO econ_fund (id, balance, inflow, last_day) VALUES (1, 90000, 3000, CURRENT_DATE - 1) ON CONFLICT DO NOTHING;

-- Журнал расчётов фонда по дням
CREATE TABLE IF NOT EXISTS fund_days (
  day      DATE PRIMARY KEY,
  inflow   NUMERIC NOT NULL,
  owed     NUMERIC NOT NULL,
  paid     NUMERIC NOT NULL,
  k        NUMERIC NOT NULL,
  k_coins  NUMERIC NOT NULL,
  balance  NUMERIC NOT NULL
);

-- Сколько жемчуга игрок всего заработал на постройках (позже: что можно выводить)
ALTER TABLE players ADD COLUMN IF NOT EXISTS pearls_earned BIGINT NOT NULL DEFAULT 0;
