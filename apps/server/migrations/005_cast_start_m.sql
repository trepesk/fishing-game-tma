-- Проводка приманкой: с какой дистанции (м) начался бой, она же задаёт startDistance при пересчёте боя
ALTER TABLE casts ADD COLUMN start_m REAL;
