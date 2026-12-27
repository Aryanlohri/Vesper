FROM node:24-alpine AS deps
WORKDIR /worker
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
FROM node:24-alpine
WORKDIR /worker
COPY --from=deps /worker/node_modules/ipaddr.js ./node_modules/ipaddr.js
COPY lib/publicUrl.ts lib/publicUrl.ts
COPY service/probe.mjs service/probe.mjs
ENV PROBE_BIND=0.0.0.0
USER node
EXPOSE 8787
CMD ["node","--max-old-space-size=96","service/probe.mjs"]
