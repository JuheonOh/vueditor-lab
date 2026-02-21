# 러너 이미지 가이드

이 디렉터리는 `apps/api`가 사용하는 언어별 Docker 러너 이미지를 빌드하는 스크립트를 포함합니다.

## 이미지 빌드

Linux/macOS:

```bash
./apps/runner/build-images.sh
```

Windows PowerShell:

```powershell
./apps/runner/build-images.ps1
```

## 생성되는 이미지 태그

- `vueditor-node-runner:latest`
- `vueditor-python-runner:latest`
- `vueditor-cpp-runner:latest`
- `vueditor-java-runner:latest`

모든 이미지는 비루트(non-root) `runner` 사용자로 실행됩니다.
