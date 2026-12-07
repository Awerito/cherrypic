# dev: Vite dev server, the target the dev compose runs
FROM node:26-slim AS dev

RUN npm install -g pnpm@12.16.1

WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# 0.0.0.0: accept connections from outside the container
CMD ["pnpm", "dev", "--host", "0.0.0.0"]

# build: compiles the static site into /app/dist
FROM dev AS build

RUN pnpm build

# prod: the default target, nginx serving the static site and proxying /api
FROM nginx:stable-alpine-slim AS prod

# the image builds its config from every template in this folder at start
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /srv
