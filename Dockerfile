FROM node:24-alpine
RUN apk add --no-cache su-exec
WORKDIR /app
COPY --chown=node:node package.json server.mjs ./
COPY --chown=node:node server ./server
COPY --chown=node:node public ./public
COPY docker-entrypoint.sh ./docker-entrypoint.sh
ENV NODE_ENV=production PORT=8080 BIO_DB_PATH=/data/insights.sqlite
EXPOSE 8080
CMD ["sh", "docker-entrypoint.sh"]
