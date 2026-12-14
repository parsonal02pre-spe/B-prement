FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
COPY apps/backend/package.json apps/backend/package.json
RUN npm install --omit=dev
COPY apps/backend apps/backend
EXPOSE 4000
CMD ["npx","tsx","apps/backend/src/index.ts"]
