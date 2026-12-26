# ==============================================================================
# KlerkPH — Streaming Media & AI Worker Sidecar (O(1) Memory, Node 22 Alpine)
# ==============================================================================
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/contracts/package.json ./packages/contracts/
COPY services/ai-worker/package.json ./services/ai-worker/

RUN npm install --workspace=@klerkph/contracts --workspace=@klerkph/ai-worker --include=dev

COPY packages/contracts ./packages/contracts
COPY services/ai-worker ./services/ai-worker

RUN npm run build --workspace=@klerkph/contracts && npm run build --workspace=@klerkph/ai-worker

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV TZ=Asia/Manila

RUN addgroup -S klerkph && adduser -S klerkph -G klerkph

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/contracts/package.json ./packages/contracts/
COPY --from=builder /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=builder /app/services/ai-worker/package.json ./services/ai-worker/
COPY --from=builder /app/services/ai-worker/dist ./services/ai-worker/dist

USER klerkph
EXPOSE 4001

CMD ["node", "services/ai-worker/dist/index.js"]
