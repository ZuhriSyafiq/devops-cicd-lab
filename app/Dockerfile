FROM node:22-alpine AS base
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY test ./test

FROM base AS test
RUN npm test

FROM node:22-alpine AS production
WORKDIR /app
ARG APP_VERSION=1.0.0
ENV NODE_ENV=production
ENV PORT=3000
ENV APP_VERSION=${APP_VERSION}

COPY package.json ./
COPY src ./src

EXPOSE 3000
USER node
CMD ["node", "src/server.js"]
