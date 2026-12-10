FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY prisma.config.js ./
COPY prisma ./prisma
COPY src ./src

RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate

ENV NODE_ENV=production
EXPOSE 4001

CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
