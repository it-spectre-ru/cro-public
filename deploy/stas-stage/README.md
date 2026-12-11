# Превью веток на OVH

Workflow [STAS branch preview](../../.github/workflows/stas-stage.yml) проверяет типы и собирает приложение при push в ветку, содержащую этот workflow. Ссылка на превью появляется в summary запуска. После слияния в основную ветку новые ветки наследуют workflow.

VDS проверяет успешные запуски GitHub Actions примерно раз в две минуты. Он сверяет коммит запуска с текущим HEAD ветки, собирает его в Docker и проверяет новый контейнер перед переключением. GitHub Secrets для публичного репозитория не нужны. При ошибке переключения сохраняется предыдущий контейнер.

Превью доступно по адресу `https://vps-66990e80.vps.ovh.net/stas-stage/<slug>/`. Для `main` используется slug `main`, а для `feature/mobile-audit-redesign` — `feature-mobile-audit-redesign`. Если имена веток совпадают после замены слешей или не подходят для DNS, URL получает хеш. Узнать slug можно командой:

```sh
python3 deploy/stas-stage/sync.py slug feature/mobile-audit-redesign
```

## Обслуживание

- Caddy подключён к Docker-сети `stas-stage` и проксирует префикс через [route.caddy](route.caddy).
- Таймер `stas-stage-sync.timer` запускает установленные на VDS `sync.py` и `smoke.mjs` из `/usr/local/libexec/stas-stage`. Рабочий каталог и релизы находятся в `/stas/stage`.
- Контейнеры превью используют PGlite и собственный процесс. Переменные окружения production-сервиса `stas-cro` им не передаются.
- Логи синхронизации доступны через `journalctl -u stas-stage-sync.service`. Для внеочередной проверки выполните `systemctl start stas-stage-sync.service`.
