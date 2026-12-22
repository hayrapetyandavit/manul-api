# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS base
# Prisma's migration engine links against OpenSSL, which the slim image leaves out.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS builder
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10 --activate
WORKDIR /app
# The prepare script runs husky, which fails when .git is not in the build context.
ENV HUSKY=0
# prisma.config.ts reads DATABASE_URL. Generate does not connect.
ENV DATABASE_URL="postgresql://user:pass@localhost:5432/manul"

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm prisma generate && pnpm build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production

# node_modules keeps the dev dependencies: the entrypoint runs the Prisma CLI.
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/prisma.config.ts ./prisma.config.ts
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

USER node

EXPOSE 3000
ENTRYPOINT ["docker-entrypoint.sh"]
