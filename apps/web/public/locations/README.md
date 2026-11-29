# Фоны локаций

Положите сюда файл `<id локации>.jpg`, и он заменит нарисованный кодом фон.

| Файл | Локация |
| --- | --- |
| `reed_pond.jpg` | Камышовый пруд |
| `alder_creek.jpg` | Ольховая протока |
| `mill_pool.jpg` | Мельничный омут |
| `village_dam.jpg` | Деревенская запруда |
| `forest_lake.jpg` | Лесное озеро |
| `fish_farm.jpg` | Зеркальные пруды (рыбхоз, за жемчуг) |
| `mill_deep.jpg` | Мельничный омут: яма |
| `sand_spit.jpg` | Песчаная коса |
| `oxbow.jpg` | Старица |
| `river_dam.jpg` | Плотина |
| `fairway.jpg` | Фарватер |
| `drowned_forest.jpg` | Затопленный лес |
| `reed_delta.jpg` | Камышовая дельта |
| `merchant_wharf.jpg` | Купеческая пристань |
| `mountain_stream.jpg` | Горная речка |
| `glacier_lake.jpg` | Ледниковое озеро |
| `rapids_canyon.jpg` | Порожистый каньон |
| `taiga_river.jpg` | Таёжная река |
| `crater_lake.jpg` | Озеро в кратере |
| `stone_abbey.jpg` | Каменная обитель |
| `stone_cape.jpg` | Каменный мыс |
| `fishing_pier.jpg` | Рыбацкий пирс |
| `oyster_shoal.jpg` | Устричная отмель |
| `lighthouse_reef.jpg` | Маячный риф |
| `north_fjord.jpg` | Северный фьорд |
| `sunken_boat.jpg` | Затонувший баркас |
| `pearl_lagoon.jpg` | Жемчужная лагуна |
| `open_sea.jpg` | Открытое море |
| `tuna_bank.jpg` | Тунцовая банка |
| `sargasso.jpg` | Море водорослей |
| `volcano_isle.jpg` | Вулканический остров |
| `shark_shoal.jpg` | Акулья отмель |
| `ocean_edge.jpg` | Край океана (платная) |
| `last_lighthouse.jpg` | Последний маяк |
| `sunken_colossus.jpg` | Затонувший колосс |
| `the_abyss.jpg` | Бездна |
| `whale_graveyard.jpg` | Кладбище китов |
| `storm_cape.jpg` | Мыс Бурь |
| `ghost_town.jpg` | Мёртвый город |
| `zone_heart.jpg` | Сердце Зоны |
| `meteor_crater.jpg` | Метеоритный кратер |
| `drowned_funfair.jpg` | Затонувшая ярмарка |
| `rusty_canal.jpg` | Ржавый канал |
| `crystal_palace.jpg` | Хрустальный дворец |
| `sleeping_ice.jpg` | Озеро Спящего Льда |
| `stargazer_hole.jpg` | Полынья Звездочёта |
| `ice_grotto.jpg` | Ледяной грот |
| `aurora_hole.jpg` | Прорубь под сиянием |
| `frozen_lake.jpg` | Замёрзшее озеро |
| `sky_falls.jpg` | Небесные водопады (платная) |
| `sailfish_isle.jpg` | Остров парусников |
| `galleon_reef.jpg` | Риф затонувшего галеона |
| `marlin_ridge.jpg` | Марлиновая гряда |
| `coral_atoll.jpg` | Коралловый атолл |
| `mangrove_lagoon.jpg` | Мангровая лагуна |
| `muddy_river.jpg` | Мутная река |
| `flooded_jungle.jpg` | Затопленные джунгли |
| `rainbow_falls.jpg` | Водопад Трёх Радуг |
| `black_lake.jpg` | Чёрное озеро |
| `jaguar_temple.jpg` | Храм ягуара (платная) |
| `glow_lagoon.jpg` | Светящаяся лагуна (платная) |

Формат: вертикальный 9:16, около 1080×1920, JPEG до 400 КБ. Горизонт на трети высоты от верха,
нижние две трети занимает открытая вода: там игра рисует поплавок, леску и рыбу.

После добавления или замены фона запустите `python3 scripts/make_thumbs.py`: он сделает размытую миниатюру `<id>.thumb.jpg`, которую игра показывает, пока грузится полная картинка.

## Стиль картинок

Все фоны рисуем в одном стиле, как в Озёрном крае: плоские цветовые формы с лёгкой штриховкой, мало деталей, мягкие градиенты. Фотореализм и детальный «концепт-арт» не подходят. Шаблон промпта для Midjourney:

```
stylized digital painting for a mobile game background, flat color shapes with fine brush line texture, <сцена>, straight frontal view across the water, symmetrical level composition, flat horizontal horizon, <свет>, the lower half of the image is open <вода>, a thin dark strip of <берег> running straight and level across the very bottom edge, clean shapes, soft gradients, few details, <палитра>, no people, no fishing rods, no boats, no text --ar 9:16 --style raw --no diagonal shoreline, slanted foreground
```

Для лодочных локаций вместо берега: `seen from low above the water surface, ... the lower two thirds of the image is open water, no bank in the foreground`.
