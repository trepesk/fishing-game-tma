-- Сила заброса приманкой (0..1): от неё дальность и шанс поклёвки, нужна для пересчёта броска
ALTER TABLE casts ADD COLUMN cast_power REAL;
