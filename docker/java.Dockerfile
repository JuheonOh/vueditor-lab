FROM eclipse-temurin:21-jdk

RUN groupadd -g 10001 runner && useradd -u 10001 -g 10001 -m runner

USER runner
WORKDIR /workspace
