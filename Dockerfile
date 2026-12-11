FROM node:22-slim
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# Las variables NEXT_PUBLIC_* se incrustan al compilar: Railway las pasa como argumentos.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_APP_URL
RUN pnpm build
ENV NODE_ENV=production
EXPOSE 3000
# `next start` usa la variable PORT que Railway define.
CMD ["pnpm", "start"]
