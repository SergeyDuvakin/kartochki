# Арт «Праздник» и «Антон»

`palette.hex` — цвета новогодней темы. `anton-palette.hex` — цвета средневековых тем Антона.

```bash
node tools/art/build-ny.mjs           # пересобрать SVG и theme/palette.js
node tools/art/build-ny.mjs --check   # упасть, если в собранных файлах есть цвет вне палитры
node tools/art/build-anton.mjs        # пересобрать пиксель-арт в assets/anton/
node tools/art/build-anton.mjs --check
```

Собранные файлы коммитятся: приложение их грузит как есть, без шага сборки в браузере. `npm run art:check` проверяет обе палитры.
