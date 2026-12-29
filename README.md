# Pudge Raid

Откройте собранный файл Pudge-Raid.html в настольном браузере с WebGL 2. Нажмите «Начать рейд» и разрешите захват мыши. Первая волна состоит из пяти противников. Каждая следующая добавляет двух, на арене одновременно до десяти. Между волнами даётся пять секунд и пополняется магазин. Здоровье сохраняется. С вероятностью 30% после убийства выпадает еда. Подойдите к зелёному кресту, чтобы вернуть 10–15 HP (максимум 100). При полном здоровье еда остаётся на земле.

С каждой волной Пуджи быстрее и больнее бьют. Каждый Пудж с вероятностью 5% получает одно применение хука. С дистанции 3–10 метров он может притянуть игрока и оглушить на 3 секунды. Во время оглушения урон проходит каждые полсекунды.

WASD — движение, мышь — обзор, пробел — прыжок, 1 — пулемёт Negev, 2 — катана, колёсико — смена оружия, левая кнопка — атака, правая — прицел, R — смена магазина, Esc — пауза. При низкой частоте кадров поставьте разрешение 85% или 65% в настройках.

## Разработка

Для Node.js 22.12+ или 24 выполните `npm ci`, затем `npm run dev`. Команда `npm run build` создаёт сайт в dist и автономный dist/Pudge-Raid.html.

## Материалы

[Pudge DOTA 2](https://sketchfab.com/3d-models/pudge-dota-2-3d9199345fc746bdbe4296dffe443d8f) — ansaldotoys2, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Оружие перепривязано к рукам, позы и анимация формируются программно. Модели и четыре MP3 предоставлены пользователем. Музыка background_music.mp3 зациклена с отдельной регулировкой громкости. Перед распространением проверьте права на персонажа и звуки.

Модели еды (масштабирование и анимация в игре), CC BY 4.0 https://creativecommons.org/licenses/by/4.0/

- Snickers (FREE) — Polza (https://sketchfab.com/8.in.glasses) https://sketchfab.com/3d-models/snickers-free-c5c716bba063443da8d6112ff1bd7123

- Добрый Кола — REENOIP (https://sketchfab.com/vrzwmusic) https://sketchfab.com/3d-models/ecd44dbdbdf24d19ad691431199a6a63

- Чипсы краб — Heronzavr1 (https://sketchfab.com/Heronzavr1) https://sketchfab.com/3d-models/b184aca2e41849459a7c709f334f9661

- Doshirak     :) — MCemplesd3D (https://sketchfab.com/Jack.Vert.) https://sketchfab.com/3d-models/doshirak-04dbd87c552e4c6eb146e462e25fa49c

Модели оружия подогнаны под вид от первого лица, у катаны скрыты ножны. CC BY 4.0 https://creativecommons.org/licenses/by/4.0/

- Negev Counter Strike 2 — blazitt https://sketchfab.com/3d-models/negev-counter-strike-2-18dac0143e294f26aa83642c24a76da7
- Dragon katana «Oni koroshi» — Sky_Hunter https://sketchfab.com/3d-models/dragon-katana-oni-koroshi-778d3dfe4cc549dd93c9bdc5ad78a420

## GitHub Pages

В Settings → Pages выберите Deploy from a branch, ветку `main` и папку `/ (root)`. Исходники находятся в `src/`. После изменений выполните `npm run build` и включите сгенерированный корневой `index.html` в коммит вместе с исходниками. Страница загружает модель и звуки из соседней папки `public/`.
