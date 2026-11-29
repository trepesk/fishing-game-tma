-- Тонус рыбака: значение на момент tonus_at, дальше растёт сам (отдых) до 100
ALTER TABLE players ADD COLUMN tonus REAL NOT NULL DEFAULT 100;
ALTER TABLE players ADD COLUMN tonus_at TIMESTAMPTZ NOT NULL DEFAULT now();
-- Тонус на момент подсечки, целые 0..100: по нему сервер повторяет бой. NULL: бой без тонуса (турнир)
ALTER TABLE casts ADD COLUMN vigor SMALLINT;
