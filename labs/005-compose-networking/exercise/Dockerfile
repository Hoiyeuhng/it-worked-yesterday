FROM node:22.16.0-alpine3.22
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server.mjs ./
USER node
EXPOSE 8080
CMD ["node", "server.mjs"]
