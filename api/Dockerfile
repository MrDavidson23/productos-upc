# Multi-stage: compila en una imagen con las herramientas de build (node-gyp
# para bcrypt, el CLI de Prisma) y deja en la imagen final solo lo necesario
# para correr `node dist/main.js`.

FROM node:22-alpine AS build
WORKDIR /app

# python3/make/g++: bcrypt tiene un addon nativo; en node:22-alpine (musl) no
# siempre hay un binario prearmado y node-gyp necesita compilarlo.
RUN apk add --no-cache python3 make g++

# package*.json + prisma/ + prisma.config.ts primero: así "npm ci" (que
# dispara "postinstall": "prisma generate") queda en su propia capa de Docker
# y no se repite si solo cambia el código de src/.
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

COPY . .
RUN npm run build

# Saca las devDependencies (prisma, typescript, jest, ...) ya con todo
# compilado; no hace falta volver a instalar ni recompilar nada nativo.
RUN npm prune --omit=dev

# ---- imagen final: sin toolchain de build, solo lo necesario para correr ----
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/main.js"]
