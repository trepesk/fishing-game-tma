-- Рынок за жемчуг: у лота и сделки своя валюта, средняя цена считается отдельно по каждой
ALTER TABLE market_lots ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'coins';
ALTER TABLE market_sales ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'coins';
DROP INDEX IF EXISTS market_sales_item_idx;
CREATE INDEX IF NOT EXISTS market_sales_item_cur_idx ON market_sales (item_id, currency, at DESC);
