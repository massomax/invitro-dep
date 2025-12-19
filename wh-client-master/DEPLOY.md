# DEPLOY — развёртывание клиента (React + Vite)

Эта страница описывает развёртывание клиентского приложения — как с Docker (рекомендуется для компании), так и без Docker (nginx / встроенная раздача). Также здесь примеры для Vercel и интеграции со `whinv-server`.

---

## Требования

- Node.js 18+ (если собираете локально)
- Docker & Docker Compose (рекомендуется для продакшена)
- Домен и обратный прокси/ TLS (nginx + certbot)
- Переменная окружения: `VITE_API_BASE_URL` — URL API (например `https://api.example.com/`)

> Важно: Vite читает переменные `VITE_*` на этапе сборки. При использовании Docker предусмотрите передачу значения как build-arg.

---

## 1) Быстрый старт (Vercel)

1. Подключите репозиторий к Vercel.
2. В настройках проекта (Settings → Environment Variables) добавьте `VITE_API_BASE_URL` для `production` и `preview` с нужными значениями.
3. Vercel выполнит `npm run build` автоматически и задеплоит сайт.

Плюсы: автоматические деплои, HTTPS, простая настройка переменных окружения.

---

## 2) Docker (рекомендуется для запуска на серверах компании)

### Dockerfile

В корне проекта есть `Dockerfile` (multi-stage):

- Stage `builder` — устанавливает зависимости и выполняет `npm run build`.
- Stage `nginx` — отдаёт статические файлы и содержит nginx-конфиг в `deploy/nginx.conf`.

### Сборка и запуск

Сборка образа (передаём `VITE_API_BASE_URL` как build-arg):

```bash
docker build --build-arg VITE_API_BASE_URL="https://api.example.com/" -t wh-client:latest .
```

Запуск контейнера на 80 порту:

```bash
docker run -d --name wh-client -p 80:80 wh-client:latest
```

### Пример `docker-compose.yml` (фрагмент)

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
```

Запуск:

```bash
# Создайте .env с VITE_API_BASE_URL или экспортируйте переменную перед запуском
export VITE_API_BASE_URL="https://api.example.com/"
docker compose up -d --build
```

### Проверка

- Откройте `http://<server>` — должен загружаться SPA.
- При необходимости настройте обратный прокси (nginx) и TLS (см. раздел ниже).

---

## 3) Развёртывание без Docker (nginx)

1. Сборка на сервере / локально:

```bash
npm ci
npm run build
```

2. Копируем `dist/` в директорию сервера, например `/var/www/wh-client`.
3. Настроим nginx конфиг (пример в `deploy/nginx.conf`) — важно правило `try_files $uri $uri/ /index.html;` для SPA.
4. Перезапустите nginx и получите TLS через certbot:

```bash
sudo ln -s /etc/nginx/sites-available/wh-client /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d your.domain.example
```

---

## 4) Интеграция с `whinv-server` (вариант без отдельного reverse-proxy)

Если вы хотите отдавать клиент через backend:

1. В `whinv-server` создайте папку `public/` и поместите туда содержимое `dist/` (или скопируйте напрямую при CI).
2. В `server.js` (Express) добавьте:

```js
const path = require("path");
app.use(express.static(path.join(__dirname, "public")));
app.get("*", (req, res) =>
  res.sendFile(path.join(__dirname, "public", "index.html"))
);
```

3. Перезапустите сервер (или пересоберите контейнер). Важное замечание: в этом варианте frontend и backend разделены только на уровне файловой структуры — CORS не понадобится, но обновление frontend требует переконструкции `dist/` и перезаливки файлов на сервер или в образ.

---

## 5) CI/CD рекомендации

- Содержите сборку в CI: `npm ci && npm run build`.
- Для Docker пуша добавьте шаг сборки и пуша образа в ваш реестр (GHCR/Docker Hub/Private Registry).
- Примерный шаг:
  - Build: `docker build --build-arg VITE_API_BASE_URL=$VITE_API_BASE_URL -t $REGISTRY/wh-client:$GITHUB_SHA .`
  - Push: `docker push $REGISTRY/wh-client:$GITHUB_SHA`
  - Deploy: обновить сервис/compose на сервере (ssh+docker compose pull && docker compose up -d --no-deps --build client)

---

## 6) Полезные заметки

- `VITE_*` переменные инлайнятся в билде — если хотите менять `VITE_API_BASE_URL` без перебилда, потребуется подход с runtime-injection (например, генерировать `window.__APP_CONFIG__` при старте nginx и читать его в приложении). Это немного усложняет CI и требует изменения кода.
- При проблемах присылайте `docker compose ps`, `docker compose logs -f client` или логи nginx (`sudo journalctl -u nginx -f`) — это поможет найти причину.

---

В репозитории добавлены шаблоны и утилиты для быстрого развёртывания:

- `docker-compose.prod.yml` — пример стека для продакшена (включая MongoDB и API)
- `.env.example` — пример значений окружения для клиента
- `.env.server.example` — пример значений окружения для API/DB
- `.github/workflows/docker-publish.yml` — пример workflow для сборки и публикации образа
- `deploy/runtime-config.sh` — генерация runtime-конфигурации (`app-config.js`) для возможности замены API без перебилда

Требуемые секреты и переменные окружения для полного стека:

- `MONGO_INITDB_ROOT_USERNAME` / `MONGO_INITDB_ROOT_PASSWORD` — для инициализации MongoDB (если используете контейнер mongo)
- `MONGO_URI` — строка подключения к MongoDB (если используете внешний экземпляр)
- `BOT_TOKEN` — токен Telegram-бота (если используется)
- `WEBAPP_URL` — URL фронта, используемый ботом
- `JWT_SECRET` — секрет для подписи JWT (обязательно; сгенерируйте сильную случайную строку, например `openssl rand -hex 32`)
- `IMGUR_CLIENT_ID` — Client ID для Imgur (если используете загрузку изображений)
- `IMGUR_CLIENT_SECRET` — опционально, при необходимости

Рекомендации по безопасности:

- Не храните `.env` в git; используйте секрет-менеджер (HashiCorp Vault, AWS Secrets Manager, GitHub Secrets) или Docker secrets.
- На CI используйте секреты репозитория (GitHub Actions Secrets) для передачи `JWT_SECRET`, `IMGUR_CLIENT_ID` и других чувствительных значений.

Если хотите — могу автоматически добавить проверку на отсутствие обязательных переменных и аварийно завершать запуск с понятным сообщением (например, проверку на `JWT_SECRET` и `MONGO_URI`).
