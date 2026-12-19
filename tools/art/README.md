# Арт «Праздник» и «Антон»

`palette.hex` — цвета новогодней темы.

Тема «Антон» собирается из утверждённых PNG в `tools/art/anton/frames/` и палитры `tools/art/anton/palette.hex`. Исходные пиксели не перерисовываются.

```bash
node tools/art/build-ny.mjs           # пересобрать SVG и theme/palette.js
node tools/art/build-ny.mjs --check   # упасть, если в собранных файлах есть цвет вне палитры
npm run art:anton                     # atlas.png + sprites/ из кадров Антона
npm run art:anton:check               # строгая проверка палитры и совпадения собранных файлов
```

`pack-atlas.mjs --strict` требует альфу только 0 или 255 и цвет каждого непрозрачного пикселя из палитры. Спрайты копируются в `assets/anton/sprites/` для `border-image` и `<img>`. В JS и CSS нет base64.

Собранные файлы коммитятся: приложение их грузит как есть, без шага сборки в браузере. `npm run art:check` проверяет новогоднюю палитру, `npm run art:anton:check` — атлас Антона.
