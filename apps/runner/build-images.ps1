$ErrorActionPreference = "Stop"

docker build -f docker/node.Dockerfile -t vueditor-node-runner:latest .
docker build -f docker/python.Dockerfile -t vueditor-python-runner:latest .
docker build -f docker/cpp.Dockerfile -t vueditor-cpp-runner:latest .
docker build -f docker/java.Dockerfile -t vueditor-java-runner:latest .

Write-Host "Runner images built successfully."
