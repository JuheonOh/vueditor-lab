FROM python:3.12-alpine

RUN addgroup -S runner && adduser -S -G runner -u 10001 runner

USER runner
WORKDIR /workspace
