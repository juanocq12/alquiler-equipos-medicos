FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY src ./src
COPY public ./public

ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "src/server.js"]
