#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"

# npm 모듈 설치
$(which npm) install

# NestJS 앱 build
$(which npm) run build

# 데이터베이스 테이블 생성
$(which npm) run migration:run

# NestJS 앱 실행
$(which npm) run pm2:start
