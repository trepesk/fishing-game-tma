-- Доска заказов: уровень игрока, с которым доска составлена на этот день (чтобы она не менялась после повышения)
CREATE TABLE IF NOT EXISTS order_boards (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  day       DATE NOT NULL,
  level     INT NOT NULL,
  PRIMARY KEY (player_id, day)
);
-- Выполненные заказы
CREATE TABLE IF NOT EXISTS order_claims (
  player_id  BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  day        DATE NOT NULL,
  idx        SMALLINT NOT NULL,
  coins      INT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, day, idx)
);
-- Что стало с рыбой из садка, если её не продали: butchered (разделана), order (сдана в заказ)
ALTER TABLE catches ADD COLUMN IF NOT EXISTS fate TEXT;
