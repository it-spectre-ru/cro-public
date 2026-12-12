# Основная версия на OVH

[STAS live deployment](../../.github/workflows/stas-live.yml) запускается при каждом push в `main`, включая слияния PR. Повторный запуск доступен в GitHub Actions через **Run workflow** для `main`. Параллельные релизы исключены. Повторная публикация активного SHA только проверяет сайт.

GitHub передаёт SHA через SSH. На OVH [deploy.sh](deploy.sh) сверяет его с HEAD публичной ветки `main` до сборки и перед переключением. Скрипт собирает приложение с базой `/stas/` через [build.sh](../stas-stage/build.sh), который устанавливает зависимости, проверяет типы и добавляет файлы PGlite. Сборка и тестовый процесс работают без переменных production-сервиса.

Перед переключением [smoke.mjs](../stas-stage/smoke.mjs) проверяет страницу, CSS, JS, manifest и API аудита на loopback. После замены ссылки `/stas/live/current` и перезапуска `stas-cro.service` те же проверки проходят на [публичном адресе](https://vps-66990e80.vps.ovh.net/stas/). Ошибка возвращает ссылку на предыдущий релиз и перезапускает сервис. GitHub Actions отдельно проверяет сайт со своего runner.

В каждый релиз входит `live-preview.svg` с версией из `package.json` и первыми восемью символами SHA. Скрипт сверяет полный SHA в SVG на обоих этапах. Кнопка в корневом README использует [этот файл](https://vps-66990e80.vps.ovh.net/stas/live-preview.svg), поэтому обновляется и при откате. GitHub может ненадолго кешировать изображение.

## Обслуживание

- Ключ из секрета Actions `STAS_MAIN_DEPLOY_KEY` привязан к пользователю `stas-deploy`. В его `authorized_keys` используется `restrict,command="/usr/local/libexec/stas-live/deploy.sh"`. Файл и домашний каталог принадлежат root. Через sudo доступен только `/usr/bin/systemctl restart stas-cro.service`. Публичный ключ хоста закреплён в workflow.
- При изменении серверных скриптов администратор обновляет копии `deploy.sh` и `smoke.mjs` в `/usr/local/libexec/stas-live/`. Они принадлежат root. Приложение загружается из GitHub при каждом новом релизе.
- Сервис использует `/stas/https-release`, который указывает на `/stas/live/current`. Релизы хранятся в `/stas/live/releases/<sha>`. После успешного переключения удаляются каталоги старше недели, кроме текущего и предыдущего. Первый ручной релиз сохранён отдельно в `/stas/releases/pre-ci-3a23981`.
- Логи сборки доступны в Actions, логи приложения через `journalctl -u stas-cro.service`. При использовании PGlite в памяти перезапуск очищает временные данные.
