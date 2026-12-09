FROM node:24-alpine

WORKDIR /app
COPY server/ ./server/

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3002 \
    DATABASE_PATH=/app/data/chathub.sqlite

EXPOSE 3002
CMD ["node", "server/index.mjs"]
