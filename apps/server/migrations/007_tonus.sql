-- Тонус рыбака: значение на момент tonus_at, дальше растёт сам (отдых) до ёмкости шкалы на уровне игрока.
-- По умолчанию заведомо больше любой ёмкости: шкала сразу полная, сервер обрезает до максимума.
ALTER TABLE players ADD COLUMN tonus REAL NOT NULL DEFAULT 100000;
ALTER TABLE players ADD COLUMN tonus_at TIMESTAMPTZ NOT NULL DEFAULT now();
-- Тонус на момент подсечки в процентах шкалы, целые 0..100: по нему сервер повторяет бой
ALTER TABLE casts ADD COLUMN vigor SMALLINT;
