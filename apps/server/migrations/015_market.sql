-- Рынок между игроками: лоты (товар снят с продавца и ждёт покупателя) и сделки
CREATE TABLE IF NOT EXISTS market_lots (
  id         BIGSERIAL PRIMARY KEY,
  seller_id  BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item_id    TEXT NOT NULL,
  qty        INT NOT NULL,
  left_qty   INT NOT NULL,
  price      BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  closed_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS market_lots_open_idx ON market_lots (item_id, price) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS market_lots_seller_idx ON market_lots (seller_id) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS market_sales (
  id        BIGSERIAL PRIMARY KEY,
  lot_id    BIGINT NOT NULL REFERENCES market_lots(id) ON DELETE CASCADE,
  buyer_id  BIGINT NOT NULL,
  seller_id BIGINT NOT NULL,
  item_id   TEXT NOT NULL,
  qty       INT NOT NULL,
  price     BIGINT NOT NULL,
  at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS market_sales_item_idx ON market_sales (item_id, at DESC);
