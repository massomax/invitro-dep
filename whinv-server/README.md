# WHINV Server

Описание

Серверное приложение для управления складом (Express + MongoDB + Bot). Этот репозиторий содержит API и Telegram-бота.

## Краткое техническое описание

- Назначение: backend для управления складом — REST API и Telegram-бот.
- Стек: Node.js, Express, MongoDB, Mongoose, jsonwebtoken, grammy (Telegram), axios.
- Точка входа: `server.js` — подключение к MongoDB, регистрация маршрутов, health/readiness endpoints, graceful shutdown.
- Важные директории и файлы:
  - `controllers/` — обработчики запросов (auth, product, order, report, warehouse, log).
  - `routes/` — маршрутизация API.
  - `models/` — Mongoose-схемы (User, Product, Order, Warehouse, Logs).
  - `middleware/authMiddleware.js` — проверка JWT и прав доступа.
  - `services/imgur.js` — интеграция с Imgur (использует `IMGUR_CLIENT_ID`).
  - `scripts/healthcheck.js` — утилита для проверки readiness в CI/Orchestration.
  - `Dockerfile`, `docker-compose.yml` — контейнеризация сервиса и зависимостей.
  - `DEPLOY.md` — инструкции по развёртыванию.
- Переменные окружения (основные): `MONGO_URI`, `PORT`, `BOT_TOKEN`, `WEBAPP_URL`, `JWT_SECRET`, `IMGUR_CLIENT_ID` (см. `.env.example`).
- Аутентификация: JWT-ключ (`JWT_SECRET`) используется для подписи токенов; токены выдаются в `controllers/authController.js` и проверяются в `middleware/authMiddleware.js`.
- Telegram-бот: `bot.js` создает бота при наличии `BOT_TOKEN` и использует `WEBAPP_URL` для Web App-кнопки.
- Endpoints: `GET /health` — базовый health, `GET /ready` — readiness (проверка подключения к БД).
- Поведение при остановке: обработка `SIGINT`/`SIGTERM` — остановка бота, отключение от MongoDB, закрытие HTTP-сервера.
- Логирование: вывод в stdout/stderr (поддержка просмотра через `docker logs`), health/readiness используются оркестратором для проверки состояния.
- Бэкап/восстановление MongoDB: `mongodump` / `mongorestore` (стандартные команды); подробности в `DEPLOY.md`.

---

## Быстрый старт (локально)

1. Скопируйте `.env.example` в `.env` и заполните значения:

```bash
cp .env.example .env
# Редактируем .env и указываем BOT_TOKEN, WEBAPP_URL, MONGO_URI и т.д.
```

2. Установите зависимости и запустите в режиме разработки:

npm install
npm run dev # запускает nodemon server.js

3. Откройте http://localhost:5000/health — должно вернуть `ok`.

Дополнительно можно запускать встроенную проверку:

```bash
npm run health   # проверит /ready и вернёт код 0 при готовности
```

---

## Docker + Docker Compose (рекомендуемый продовый вариант)

В репозитории есть `Dockerfile` и `docker-compose.yml`, которые поднимают:

- MongoDB
- Ваше приложение

### Пример использования

1. Скопируйте `.env.example` -> `.env` и укажите нужные значения (или используйте переменные окружения на сервере).

2. Запустите стек:

docker compose up -d --build

3. Проверка

- API: http://localhost:5000/
- Health: http://localhost:5000/health
- Mongo: подключиться можно к `mongodb://root:example@localhost:27017/whinv?authSource=admin` (пример из `.env.example`)

### Сборка и запуск вручную

Сборка образа приложения:

docker build -t whinv-server:latest .

Запуск контейнера, если MongoDB работает отдельно:

docker run -e MONGO_URI="mongodb://root:example@mongo-host:27017/whinv?authSource=admin" -p 5000:5000 whinv-server:latest

---

## Переменные окружения

См. файл `.env.example` — основные переменные:

- `BOT_TOKEN` — токен Telegram-бота
- `WEBAPP_URL` — URL фронта для кнопки в боте
- `MONGO_URI` — строка подключения к MongoDB
- `PORT` — порт приложения (по умолчанию 5000)

## Деплой на сервер (кратко)

1. Клонируйте репозиторий на сервер.
2. Скопируйте `.env` с продовыми значениями.
3. Установите Docker и Docker Compose.
4. Запустите `docker compose up -d --build`.
5. Используйте `docker compose logs -f app` для просмотра логов.

Пример systemd unit (опционально) для автозапуска docker-compose:

```ini
[Unit]
Description=WHINV docker-compose
Requires=docker.service
After=docker.service

[Service]
WorkingDirectory=/path/to/whinv-server
ExecStart=/usr/bin/docker compose up -d
ExecStop=/usr/bin/docker compose down
Restart=always

[Install]
WantedBy=multi-user.target
```
