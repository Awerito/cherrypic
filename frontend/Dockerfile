FROM node:26-slim AS dev

RUN npm install -g pnpm@12.16.1

WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

# 0.0.0.0: accept connections from outside the container
CMD ["pnpm", "dev", "--host", "0.0.0.0"]
