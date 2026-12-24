---
name: "Android WebView APK Build & Release"
description: "Использовать при разработке, автотестировании, визуальной проверке, сборке подписанного офлайн Android WebView APK (с фиксами Android 14/15 и Samsung One UI) и публикации на GitHub Pages."
---
# Android WebView Offline APK — Сборка, тестирование и релиз

## Когда использовать
Использовать при разработке, доработке, тестировании, сборке офлайн Android WebView APK и обновлении предпросмотра на GitHub Pages.

## 1. Модульная структура и сборка веб-части
- Держать математику / бизнес-логику в чистых ES-модулях (`math/*.js`) без зависимости от DOM, а интерфейс — в `ui/*.js`.
- Собирать единый автономный офлайн `index.html` скриптом (например `node build.mjs`), используя локальный `tailwind.js` (0 внешних CDN и сетевых запросов).
- На узких экранах (`360×800`, `412×915`) обеспечивать `0 px` горизонтального переполнения, крупные тач-таргеты (`>= 44–48 px`) и поддержку зум-жестов на SVG/схемах.

## 2. Автотесты и визуальная проверка до сборки APK
1. Прогнать модульные автотесты формул/логики: `node --test <path>/tests/*.test.mjs` — требовать 100% зелёных тестов.
2. Проверить собранный `index.html` в headless Chrome на вьюпортах `360×800` и `412×915`:
   - убедиться, что `0` ошибок консоли и `pageerror`;
   - проверить `document.documentElement.scrollWidth <= window.innerWidth` на каждой вкладке и модалке;
   - снять скриншоты ключевых экранов (включая дневной и ночной режимы) и просмотреть их глазами через `Read`, исправляя любые наложения или обрезки до сборки APK.

## 3. Обязательные правила стабильности Android 14/15 (Samsung One UI 6/7)
- Вызывать `setContentView(...)` **до** настройки системных панелей (`configureSystemBars()` / `window.getInsetsController()`), а сами системные бары настраивать внутри `decorView.post(...)` с `try/catch`.
- Использовать тему `Theme.Material.NoActionBar` (не `Theme.DeviceDefault.NoActionBar`) и не навешивать лишний `ViewGroup.LayoutParams` на корневой контейнер, если он уже задан.
- Держать защитный fallback-экран при ошибке инициализации WebView.
- Для нативных функций (Wake Lock `FLAG_KEEP_SCREEN_ON`, системный `Intent.ACTION_SEND` Share Sheet) пробрасывать `JavascriptInterface` (`AndroidBridge`) с аккуратным web-фолбэком для браузерного предпросмотра.

## 4. Компиляция, выравнивание и подпись APK (`aapt2` + `d8` + `zipalign` + `apksigner`)
1. Поднять `versionCode` (+1) и `versionName` (semver).
2. Компилировать ресурсы: `aapt2 compile` и `aapt2 link` (`--min-sdk-version 24 --target-sdk-version 34`).
3. Компилировать Java строго в байткод Java 8: `javac -source 8 -target 8 -encoding UTF-8`.
4. Собрать `classes.dex` через `d8 --min-api 24`.
5. Добавить `classes.dex` в APK **без сжатия** (`zip -0`), убедиться, что `resources.arsc` и `classes.dex` имеют тип `Stored (0%)`.
6. Выровнять по 4-байтной границе: `zipalign -p -f 4`.
7. Подписать существующим release keystore (`apksigner sign --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true`), чтобы обновление ставилось поверх предыдущей версии без потери `localStorage`.
8. Обязательно проверить артефакт:
   - `zipalign -c -v 4 <app>.apk` → `Verification succesful`
   - `apksigner verify --verbose --print-certs <app>.apk` → `Verifies` (v2 + v3, совпадение SHA-256 ключа)
   - `aapt2 dump badging <app>.apk` → верные `package`, `versionCode`, `versionName`, `targetSdkVersion`, `application-label`
   - `unzip -v <app>.apk` → `classes.dex` и `resources.arsc` в статусе `Stored`.

## 5. Публикация на GitHub и передача пользователю
- Обновить `index.html`, `<app>.apk` и при необходимости ТЗ в репозитории GitHub (ветка `main`), дождаться пересборки GitHub Pages и проверить по `curl`, что живая страница отдаёт новый `versionName`.
- Передавать пользователю готовый APK, скриншоты проверки и PDF-версию ТЗ (`.md` на телефоне часто неудобно листать).
