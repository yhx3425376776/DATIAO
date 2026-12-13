FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    DATABASE_PATH=/data/workmanage.db

# The API itself only needs server/. data.js is copied so the optional
# `node server/src/seed.js` demo command also works inside the image.
COPY --chown=node:node server ./server
COPY --chown=node:node assets/js/data.js ./assets/js/data.js

RUN mkdir -p /data && chown node:node /data
USER node

EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD node -e "fetch('http://127.0.0.1:8787/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "--experimental-sqlite", "server/src/index.js"]
