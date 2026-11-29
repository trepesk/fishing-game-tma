-- Карма рыбака: значение на момент karma_at, дальше само тает. Растёт, когда игрок отпускает рыбу.
ALTER TABLE players ADD COLUMN IF NOT EXISTS karma REAL NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS karma_at TIMESTAMPTZ NOT NULL DEFAULT now();
-- Удача заброса в процентах, целые 0..100: по ней сервер повторяет бросок. NULL у старых забросов = 0.
ALTER TABLE casts ADD COLUMN IF NOT EXISTS luck SMALLINT;
