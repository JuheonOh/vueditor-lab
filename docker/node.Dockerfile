FROM node:20-alpine

RUN addgroup -S runner && adduser -S -G runner -u 10001 runner \
  && npm install -g tsx@4

USER runner
WORKDIR /workspace
