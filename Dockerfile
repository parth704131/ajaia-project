FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci

COPY . .

EXPOSE 5173 3002 3003

CMD ["npm", "run", "dev:docker"]
