FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY src ./src

ENV NODE_ENV=production
EXPOSE 4002
CMD ["node", "src/server.js"]
