# The Demo lab's screens (CL-001). The same two stages as Vision AI STD's frontend/Dockerfile.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.30-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 40-print-lab-url.sh /docker-entrypoint.d/40-print-lab-url.sh
EXPOSE 80
