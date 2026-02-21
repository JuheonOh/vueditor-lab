# 배포 가이드 (단일 로컬 서버)

## 사전 준비

- Docker + Docker Compose가 설치된 Linux 서버
- 포트 오픈: `80`, `3000` (API를 외부에 직접 공개할 경우)

## 1) 러너 이미지 빌드

```bash
./apps/runner/build-images.sh
```

## 2) 서비스 실행

```bash
cd infra
docker compose up -d --build
```

## 3) 접속 확인

- 웹: `http://<server-ip>/`
- API 상태 확인: `http://<server-ip>/api/v1/health`

## 참고 사항

- 스니펫과 실행 결과는 메모리에 저장됩니다.
- API 컨테이너를 재시작하면 기존 공유 링크/실행 기록이 사라집니다.
- 실행용 샌드박스 컨테이너를 띄우기 위해 API 컨테이너에 Docker 소켓 마운트가 필요합니다.
