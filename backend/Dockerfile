# Versi AWAL yang sengaja rentan untuk demonstrasi DevSecOps
# Instruksi `USER node` sengaja tidak disertakan agar ditangkap oleh `trivy config .` (AVD-DS-0002 - HIGH)
FROM node:26-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

# Remove global npm & corepack so Trivy won't flag their bundled dependencies
RUN rm -rf /usr/local/lib/node_modules/npm \
           /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm \
           /usr/local/bin/npx \
           /usr/local/bin/corepack

COPY --chown=node:node src ./src

USER node

EXPOSE 3000

CMD ["node", "src/server.js"]
