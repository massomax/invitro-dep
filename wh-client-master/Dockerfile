# Builder stage
FROM node:18-alpine AS builder
WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci --silent

# Copy sources and build
COPY . .

# Allow passing API URL at build time
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL:-https://whinv-98b4.vercel.app/}

RUN npm run build

# Production stage: nginx serves static files
FROM nginx:stable-alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/runtime-config.sh /docker-entrypoint.d/runtime-config.sh
RUN chmod +x /docker-entrypoint.d/runtime-config.sh

EXPOSE 80
ENTRYPOINT ["/docker-entrypoint.d/runtime-config.sh"]
CMD ["nginx", "-g", "daemon off;"]
