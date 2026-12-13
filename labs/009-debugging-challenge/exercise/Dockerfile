FROM node:22.16.0-alpine3.22 AS build
WORKDIR /srv
COPY package*.json ./
RUN npm ci --omit=dev --no-fund --no-audit
COPY tsconfig.json ./
COPY src ./src

FROM build AS compile
RUN npm run build

FROM node:22.16.0-alpine3.22
WORKDIR /srv
COPY package*.json ./
RUN npm ci --omit=dev --no-fund --no-audit
COPY --from=compile /srv/dist ./dist
USER node
EXPOSE 8080
CMD ["npm", "start"]
