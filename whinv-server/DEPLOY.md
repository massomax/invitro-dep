# DEPLOY — подробная пошаговая инструкция для администратора

Эта страница описывает развертывание приложения на сервере — как с Docker (рекомендуется), так и без Docker (Node + PM2).

---

## Требования к серверу

- Операционная система: Ubuntu 20.04+ или аналогичная Linux (для Windows Server см. раздел ниже)
- Docker (engine) и Docker Compose v2
- Доменное имя (например: example.com)
- Порты: 80 (HTTP), 443 (HTTPS), 5000 (приложение, опционально локально)

### Windows Server (коротко)

- Рекомендуется использование Docker Desktop / Docker Engine for Windows + WSL2
- Альтернатива: запуск Node.js напрямую и использование NSSM/PM2-Windows-Service для автозапуска
- Настройка TLS выполняется с помощью обратного прокси (IIS, nginx) — для Windows часто используют IIS/letsencrypt-win-simple

### Ubuntu (коротко)

- Рекомендуется Ubuntu 20.04+ (или аналогичная Linux). Для продакшена — используйте LTS-релизы.
- Короткие шаги:
  1. Создать пользователя для деплоя и настроить SSH.
  2. Клонировать репозиторий и скопировать `.env` из `.env.example`.
  3. Выполнить `docker compose up -d --build` (Docker и docker-compose описаны в разделе 1).
- Базовая безопасность и настройки:
  - Настроить UFW: `sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable`.
  - Настроить nginx в качестве reverse-proxy и получить TLS через `certbot --nginx -d your.domain.example`.
- Автозапуск и управление:
  - Рекомендуется настроить systemd unit для автоматического поднятия `docker compose` (пример в `README.md`).
  - Проверки: `curl -i http://localhost:5000/health`, `curl -i http://localhost:5000/ready`, `docker compose logs -f app`.

---

## 1) Быстрая установка (Docker, рекомендуется)

1. Установите Docker и Docker Compose (если ещё не установлены):

```bash
# на Ubuntu
sudo apt update
sudo apt install -y docker.io
sudo apt install -y docker-compose-plugin
sudo systemctl enable --now docker
```

2. Клонируйте репозиторий и перейдите в папку:

```bash
git clone https://github.com/your-org/whinv-server.git
cd whinv-server
```

3. Скопируйте пример `.env` и отредактируйте его:

```bash
cp .env.example .env
# Откройте .env в редакторе и вставьте реальные значения
```

Для Docker Compose укажите `MONGO_INITDB_ROOT_USERNAME` и `MONGO_INITDB_ROOT_PASSWORD` и, если хотите, задайте `MONGO_URI` как
`mongodb://root:example@mongo:27017/whinv?authSource=admin`.

4. Запустите стек:

```bash
docker compose up -d --build
```

5. Проверка:

- HTTP health: `curl -i http://localhost:5000/health` (должен вернуть 200)
- Readiness: `curl -i http://localhost:5000/ready` (200 когда DB подключена)
- Логи: `docker compose logs -f app`

6. Обновление/откат:

- Для обновления: `git pull && docker compose up -d --build`
- Откат: используйте `docker image ls` + `docker run` с нужным тегом или используйте предыдущий образ.

---

## 2) Развёртывание без Docker (Node + PM2)

1. Установите Node 18+, npm
2. Установите зависимости и соберите (если нужно):

```bash
npm install --production
```

3. Установите PM2 и запустите:

```bash
sudo npm i -g pm2
pm2 start server.js --name whinv-server
pm2 save
pm2 startup systemd
```

4. Настройте reverse-proxy (nginx) и TLS (см. секцию ниже).

---

## 3) Nginx + TLS (Let's Encrypt)

1. Установите nginx и certbot:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

2. Скопируйте конфигурацию из `deploy/nginx.conf` → `/etc/nginx/sites-available/whinv` и исправьте `server_name`.
3. Включите сайт и перезапустите nginx:

```bash
sudo ln -s /etc/nginx/sites-available/whinv /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

4. Получите сертификат и настройте автоматическое обновление:

```bash
sudo certbot --nginx -d your.domain.example
```

---

## 4) Бэкап и восстановление MongoDB

### Бэкап (mongodump)

```bash
# Бэкап всей базы
mongodump --uri="mongodb://root:example@mongo:27017/whinv?authSource=admin" --out /backups/whinv-$(date +%F)
```

### Восстановление (mongorestore)

```bash
mongorestore --uri="mongodb://root:example@mongo:27017/whinv?authSource=admin" /backups/whinv-2025-01-01
```

Если вы используете контейнеры, можно выполнить mongodump внутри mongo-контейнера.

---

## 5) CI/CD (рекомендации)

- В репозитории есть пример GitHub Actions workflow: `.github/workflows/docker-publish.yml` — билдит и пушит образ в GHCR.
- На GitHub нужно задать секреты (если пушим в Docker Hub — `DOCKER_USERNAME` и `DOCKER_PASSWORD`).

### Docker secrets (рекомендация для продакшена)

Docker secrets позволяют не хранить пароли прямо в `.env` и предоставляют безопасный способ передачи секретов в контейнеры.

Пример создания секретов на хосте и использование в `docker-compose`:

```bash
# Создать секреты на хосте
printf "root" | docker secret create mongo-root-user -
printf "example" | docker secret create mongo-root-pass -
```

В `docker-compose.yml` нужно подключить секреты к сервису и использовать их в командах инициализации, либо шаблонизировать `MONGO_URI` во время деплоя.

_Примечание_: Docker secrets поддерживаются только в Docker Swarm и в некоторых сценариях с Compose v2/standalone. Для простого docker-compose часто используют переменные окружения, но для продакшена стоит рассмотреть Docker secrets или внешний секрет-менеджер (Vault, AWS Secrets Manager и т.д.).

---

## 6) Проверка и устранение неполадок

- Проверить логи приложения: `docker compose logs -f app` или `pm2 logs whinv-server`.
- Проверить состояние mongo: `docker exec -it <mongo_container> mongo --eval "db.stats()"`
- Убедиться, что `.env` корректно заполнен (особенно `MONGO_URI` и `BOT_TOKEN`).

---
