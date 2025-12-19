# Клиентское приложение (React + TypeScript + Vite)

Подробная инструкция для новичка — как запустить приложение локально, собрать production-версию, и задеплоить на серверы компании (Docker и без Docker). Всё описано шаг за шагом.

---

## Описание

Это SPA на React и Vite — фронтенд для управления складом. Взаимодействует с API-сервером `whinv-server`. Важно: адрес API задаётся через переменную окружения `VITE_API_BASE_URL` (см. раздел ниже).

---

## Содержимое репозитория

- Исходники приложения: `src/`
- Скрипты сборки: `package.json`
- Конфиг Vite: `vite.config.ts`
- `Dockerfile` для production-образа
- `deploy/nginx.conf` — пример конфигурации nginx
- `DEPLOY.md` — детальная инструкция по деплою
- `docker-compose.prod.yml` — пример для продакшн-стека
- `.env.example` — пример значений окружения
- `.github/workflows/docker-publish.yml` — пример CI workflow (публикация образа)

## Сценарии запуска (npm-скрипты)

В `package.json` добавлены удобные скрипты для сборки и работы с Docker:

- `npm run build` — собрать production-версию (Vite)
- `npm run preview` — локальный просмотр собранной версии
- `npm run build:docker` — собрать Docker-образ (использует `VITE_API_BASE_URL` как build-arg)
- `npm run run:docker` — запустить контейнер из локального образа
- `npm run compose:up` — поднять стек через `docker compose up -d --build`
- `npm run compose:down` — остановить стек

## Plug and play — развертывание на сервере

Требования: Docker и Docker Compose на сервере, наличие домена и настройка TLS по договорённости с администратором.

1. Скопировать репозиторий на сервер или получить последнюю версию из git:

```bash
git clone <repo-url>
cd wh-client-master
```

2. Скопировать пример `.env.example` → `.env` и заполнить значения:

```bash
cp .env.example .env
# Откройте .env и укажите VITE_API_BASE_URL и IMAGE_NAME при необходимости
```

3. Сборка и запуск через docker compose (использует `docker-compose.prod.yml`):

```bash
# При желании экспортируйте переменные окружения перед запуском
export VITE_API_BASE_URL="https://api.example.com/"
export IMAGE_NAME="wh-client:latest"
docker compose -f docker-compose.prod.yml up -d --build
```

4. (Опционально) Для замены API без пересборки образа используйте runtime-переменную `RUNTIME_API_BASE_URL` при запуске контейнера, например:

```bash
docker run -d --name wh-client -e RUNTIME_API_BASE_URL="https://api.example.com/" -p 80:80 wh-client:latest
```

5. Настройка HTTPS: используйте certbot на хосте или интегрируйте получение сертификатов в ваш процесс развертывания (см. `DEPLOY.md`).

6. Мониторинг и обновление:

- Обновление: `git pull && docker compose -f docker-compose.prod.yml up -d --build`
- Логи: `docker compose -f docker-compose.prod.yml logs -f client`

---

## Требования

- Node.js 18+ (https://nodejs.org/)
- npm (идёт вместе с Node) или yarn
- Docker (при необходимости деплой через Docker)
- Домен и nginx + certbot (при необходимости HTTPS)

## Установка зависимостей

Важно: для воспроизводимости сборки рекомендуем использовать `npm ci` и хранить lockfile (`package-lock.json`) в репозитории.

1. Клиент (в корне `wh-client-master`):

```bash
# Однажды (просто при подготовке) — установить зависимости локально
npm ci

# Для разработки
npm run dev
```

2. Сервер (`whinv-server`):

```bash
cd ../whinv-server
npm ci
# Запуск в режиме разработки
npm run dev
```

3. CI / Продакшен

- На CI и на сервере используйте `npm ci` (это гарантирует установку версиям из `package-lock.json`).
- Если `package-lock.json` отсутствует, запустите `npm ci` локально и закоммитьте сгенерированный `package-lock.json` в репозиторий.

4. Примечание про фиксацию версий

- В обоих `package.json` удалены префиксы (`^` / `~`) — версии зафиксированы явно. Для дополнительной гарантии воспроизводимости убедитесь, что `package-lock.json` закоммичен и используется в CI.

---

## Быстрый старт — локально (Windows / Linux)

1. Клонировать репозиторий:

```bash
git clone <repo-url>
cd wh-client-master
```

2. Установить зависимости:

```bash
# Рекомендуем: npm ci (чистая установка)
npm ci
```

3. Создать файл `.env` (или `.env.local`) рядом с `package.json` и добавить переменную `VITE_API_BASE_URL`:

```
# Пример для локального теста с локальным сервером:
VITE_API_BASE_URL=http://localhost:5000
```

> Примечание: Vite читает переменные, начинающиеся с `VITE_`, **только** на этапе сборки/запуска dev-сервера.

4. Запустить в режиме разработки:

```bash
npm run dev
# Откройте в браузере http://localhost:5173 (порт может быть другим, Vite покажет в консоли)
```

5. Как проверить, что всё работает

- Откройте приложение в браузере — страница должна загрузиться.
- Откройте DevTools → Network — убедитесь, что запросы идут на адрес из `VITE_API_BASE_URL`.

---

## Production — сборка и preview

1. Собрать production-версию:

```bash
npm run build
```

2. Локально посмотреть результат (preview):

```bash
npm run preview
# Откроется локальный сервер (обычно на порту 4173)
```

---

## Docker — вариант для сервера

### Что делает Dockerfile

- Stage `builder` — собирает приложение (`npm run build`) с использованием аргумента `VITE_API_BASE_URL`.
- Stage `nginx` — копирует `dist/` и отдаёт через nginx (используется `deploy/nginx.conf`).

### Сборка образа (пошагово)

1. Соберите образ, передав адрес API как build-arg:

```bash
docker build --build-arg VITE_API_BASE_URL="https://api.example.com/" -t wh-client:latest .
```

2. Запустите контейнер:

```bash
docker run -d --name wh-client -p 80:80 wh-client:latest
```

3. Откройте `http://<IP_сервера>` в браузере — приложение должно загрузиться.

### Пример `docker-compose.yml`

```yaml
version: "3.8"
services:
  client:
    build:
      context: .
      args:
        VITE_API_BASE_URL: ${VITE_API_BASE_URL}
    image: wh-client:latest
    ports:
      - "80:80"
    restart: always
```

Запуск:

```bash
# Создайте .env рядом с compose, например:
# VITE_API_BASE_URL=https://api.example.com/
docker compose up -d --build
```

### Советы

- Переменная `VITE_API_BASE_URL` встраивается в билд. Чтобы изменить API без пересборки, нужен runtime-конфиг (см. раздел "Runtime-config").
- Для HTTPS используйте nginx как reverse-proxy и certbot (см. `deploy/nginx.conf` и `DEPLOY.md`).

---

## Развёртывание на Vercel

1. Подключите репозиторий в Vercel.
2. В Settings → Environment Variables добавьте `VITE_API_BASE_URL` (для Production и Preview).
3. Vercel автоматически выполнит `npm run build` и задеплоит.

Плюс: автоматически настраивается HTTPS и CI.

---

## Интеграция с `whinv-server` (вариант — отдавать статикой из backend)

Если хотите хранить фронтенд и бэкенд вместе и отдавать SPA через сервер:

1. Соберите `dist/` (`npm run build`).
2. Скопируйте содержимое `dist/` в `whinv-server/public/` (или в папку, где сервер отдаёт статику).
3. В `whinv-server/server.js` добавьте (если ещё нет):

```js
const path = require("path");
app.use(express.static(path.join(__dirname, "public")));
app.get("*", (req, res) =>
  res.sendFile(path.join(__dirname, "public", "index.html"))
);
```

4. Перезапустите сервер / пересоберите контейнер backend.

Преимущество: не нужно настраивать CORS; недостаток: чтобы обновить фронтенд, нужно обновлять файлы на сервере.

---

## Runtime-config (если нужно менять API без пересборки)

По умолчанию Vite встраивает `VITE_*` переменные в бандл на этапе сборки. Если вам нужно менять `API` без новой сборки, используйте один из подходов:

- Генерировать файл `config.json` при старте nginx (entrypoint), и в приложении делать fetch `/config.json` перед инициализацией React.
- Использовать шаблонную замену в контейнере (например, `envsubst`) для генерации `index.html` или отдельного `app-config.js` с `window.__APP_CONFIG__`.

Это немного сложнее, но позволяет менять настройки без пересборки образа.

---

## Проверка и отладка

- Если при запросах вы видите CORS-ошибки — проверьте настройки backend (разрешён ли ваш Origin) и значение `VITE_API_BASE_URL`.
- 401 — приложение редиректит на `/login?sessionExpired=true` (проверьте токен и логи сервера).
- Если сборка падает — проверьте версию Node.js, установите зависимости `npm ci` и повторите.
- Логи nginx и Docker помогают диагностировать проблемы: `docker logs <container>` и `sudo journalctl -u nginx -f`.

---

## Полезные команды

- Установка зависимостей: `npm ci`
- Dev-сервер: `npm run dev`
- Сборка production: `npm run build`
- Локальный preview сборки: `npm run preview`
- Сборка Docker: `docker build --build-arg VITE_API_BASE_URL="https://api.example.com/" -t wh-client:latest .`
- Запуск Docker: `docker run -d --name wh-client -p 80:80 wh-client:latest`
