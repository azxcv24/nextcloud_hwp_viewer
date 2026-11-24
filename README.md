<!--
SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
SPDX-License-Identifier: CC0-1.0
-->

# HWP Viewer — Nextcloud 한글 문서 뷰어

[![CI](https://github.com/azxcv24/nextcloud_hwp_viewer/actions/workflows/ci.yml/badge.svg)](https://github.com/azxcv24/nextcloud_hwp_viewer/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/azxcv24/nextcloud_hwp_viewer)](https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest)
[![Nextcloud 31-35](https://img.shields.io/badge/Nextcloud-31%20~%2035-0082c9)](https://nextcloud.com)
[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue)](LICENSE)

**한국어** | [English](README.en.md)

Nextcloud 파일 앱에서 한글 문서(`.hwp`, `.hwpx`)를 클릭하면 바로 열어 볼 수 있게 해 주는 Nextcloud 앱입니다.
렌더링은 [rhwp](https://github.com/edwardkim/rhwp)(Rust + WebAssembly)로 **브라우저 안에서만** 이뤄지므로, 문서가 외부 서버로 전송되지 않습니다.

![HWP 문서를 연 화면](screenshots/viewer.png)

## 주요 기능

- 파일 목록에서 `.hwp` / `.hwpx` 파일을 클릭하면 Nextcloud 기본 뷰어 안에서 바로 열림
- 표, 이미지, 수식, 다단, 머리말/꼬리말 렌더링 (rhwp 지원 범위)
- 쪽 이동(이전/다음, 쪽 번호 입력), 확대/축소, 너비에 맞춤, `Ctrl` + 휠 확대
- 암호가 설정된 문서: 암호 입력 후 열기
- 공개 공유 링크(파일/폴더)에서도 동작
- 큰 문서도 화면에 보이는 쪽만 그려서 가볍게 동작
- 한국어 번역 포함
- 파일 목록에 문서 아이콘 표시

![표가 많은 문서](screenshots/viewer-tables.png)

![파일 목록에 표시된 HWP 파일](screenshots/files.png)

## 요구 사항

- Nextcloud **31 ~ 35** (31.0.14, 35.0.2, 35.0.3에서 테스트)
- Nextcloud 기본 앱인 **Viewer** 앱이 켜져 있을 것 (기본값)
- WebAssembly를 지원하는 최신 브라우저 (Chrome, Edge, Firefox, Safari)

## 설치

> Nextcloud의 앱 폴더 이름은 **앱 ID와 같은 `hwpviewerapp`** 이어야 합니다.
> 저장소 이름(`nextcloud_hwp_viewer`) 그대로 두면 Nextcloud가 앱을 인식하지 못합니다.

### 방법 1: 빌드된 파일로 설치 (권장)

1. [Releases](https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest) 에서 최신 `hwpviewerapp.tar.gz` 를 받습니다.
2. Nextcloud 서버의 `custom_apps`(또는 `apps`) 폴더에 압축을 풉니다.

   ```bash
   curl -LO https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest/download/hwpviewerapp.tar.gz
   tar -xzf hwpviewerapp.tar.gz -C /var/www/nextcloud/custom_apps/
   chown -R www-data:www-data /var/www/nextcloud/custom_apps/hwpviewerapp
   ```

3. 앱을 켭니다. (관리자 화면의 **앱** 메뉴에서 켜도 됩니다)

   ```bash
   sudo -u www-data php occ app:enable hwpviewerapp
   ```

Docker(공식 `nextcloud` 이미지)를 쓰는 경우:

```bash
docker cp hwpviewerapp nextcloud:/var/www/html/custom_apps/
docker exec nextcloud chown -R www-data:www-data /var/www/html/custom_apps/hwpviewerapp
docker exec -u www-data nextcloud php occ app:enable hwpviewerapp
```

### 방법 2: 소스에서 빌드

Node.js 22 와 npm 이 필요합니다.

```bash
cd /var/www/nextcloud/custom_apps
git clone https://github.com/azxcv24/nextcloud_hwp_viewer.git hwpviewerapp
cd hwpviewerapp
npm ci
npm run build          # js/ 폴더가 만들어집니다
sudo -u www-data php occ app:enable hwpviewerapp
```

`make appstore` 를 실행하면 설치용 `build/artifacts/hwpviewerapp.tar.gz` 를 직접 만들 수 있습니다.

## 동작 방식

| 부분 | 하는 일 |
|------|---------|
| `lib/Listener/LoadViewerListener.php` | Viewer 앱이 뜨는 페이지(파일, 공유 링크 등)에 이 앱의 스크립트를 추가 |
| `src/main.js` | Viewer에 HWP MIME 타입용 핸들러 등록 |
| `src/views/HwpViewer.vue` | 파일을 WebDAV로 내려받아 rhwp로 각 쪽을 `<canvas>`에 그림 |
| `lib/Listener/CspListener.php` | WebAssembly 실행에 필요한 CSP `'wasm-unsafe-eval'` 을 **뷰어가 있는 페이지에만** 추가 |
| `lib/MimeType/*`, `lib/Migration/*` | 설치 시 `.hwp`/`.hwpx` MIME 타입 등록, 제거 시 원복 |

12 MB 정도인 WebAssembly 파일(`js/hwpviewerapp-rhwp_bg.wasm`)은 HWP 파일을 처음 열 때만 내려받습니다.
일반 페이지 로딩에는 약 150 KB의 작은 스크립트만 추가됩니다.

### MIME 타입 등록

Nextcloud는 기본적으로 `.hwp` 확장자를 모르기 때문에 이 앱이 설치될 때 다음 작업을 합니다.

1. `config/mimetypemapping.json` 에 추가 (이미 관리자가 정한 값이 있으면 그대로 둠)

   ```json
   {
       "hwp": ["application/x-hwp"],
       "hwpx": ["application/hwp+zip"]
   }
   ```

2. `config/mimetypealiases.json` 에 문서 아이콘 별칭 추가

   ```json
   {
       "application/x-hwp": "x-office/document",
       "application/hwp+zip": "x-office/document"
   }
   ```

3. 이미 저장되어 있던 `.hwp`/`.hwpx` 파일의 MIME 타입 갱신

`occ app:remove hwpviewerapp` 로 앱을 제거하면 이 앱이 추가한 항목만 지우고 기존 파일을 원래대로(`application/octet-stream`) 되돌립니다.
`core/` 폴더의 파일은 건드리지 않으므로 Nextcloud 코드 무결성 검사에 영향을 주지 않습니다.

## 문제 해결

**파일을 클릭하면 열리지 않고 다운로드만 됩니다.**
MIME 타입이 등록되지 않은 경우입니다. `config` 폴더에 쓰기 권한이 없으면 등록에 실패하고 `occ app:enable` 출력에 경고가 나옵니다.
위의 두 JSON 파일을 직접 만든 뒤 다음 명령으로 기존 파일을 갱신하세요.

```bash
sudo -u www-data php occ maintenance:mimetype:update-db --repair-filecache
```

**"HWP 렌더러를 불러올 수 없습니다" 라는 오류가 나옵니다.**
웹 서버가 `.wasm` 파일을 제공하지 못하는 경우가 대부분입니다. 브라우저 개발자 도구의 네트워크 탭에서 `hwpviewerapp-rhwp_bg.wasm` 요청이 404/403 인지 확인하세요.

- Nginx: 최신 [Nextcloud 공식 설정](https://docs.nextcloud.com/server/latest/admin_manual/installation/nginx.html)에는 `wasm` 확장자가 정적 파일 규칙과 `types { application/wasm wasm; }` 에 들어 있습니다. 예전 설정을 쓰고 있다면 추가해 주세요.
- Apache: Nextcloud 기본 `.htaccess` 가 처리합니다.
- 리버스 프록시에서 CSP 헤더를 따로 덮어쓰고 있다면 `script-src` 에 `'wasm-unsafe-eval'` 이 필요합니다.

**글자 간격이나 줄바꿈이 원본과 조금 다릅니다.**
한컴 전용 글꼴(함초롬바탕 등)이 컴퓨터에 없으면 비슷한 글꼴로 대체되어 그려집니다. 해당 글꼴이 설치된 컴퓨터에서는 원본에 더 가깝게 보입니다.

## 제한 사항

- 보기 전용입니다. 편집/저장 기능은 없습니다.
- 텍스트 선택, 검색, 인쇄는 아직 지원하지 않습니다.
- 렌더링 품질과 지원 형식(HWP 5.0, HWPX, 일부 HWP 3.0, HWPML)은 rhwp에 따릅니다. DRM 문서는 열 수 없습니다.
- Nextcloud 36부터는 Viewer 연동 방식이 바뀔 예정이라 아직 지원 목록에 넣지 않았습니다.

## 개발

```bash
npm ci
npm run watch          # 소스를 고치면 js/ 를 다시 빌드
npm run lint           # ESLint
npm run stylelint      # Stylelint

composer install       # PHP 개발 도구 설치
composer run cs:check  # 코드 스타일 검사 (composer run cs:fix 로 자동 수정)
composer run psalm     # 정적 분석
composer run test:unit # PHPUnit 단위 테스트
```

Docker로 테스트 서버를 띄우는 예:

```bash
npm run build
docker run -d --name nc -p 8080:80 \
  -e SQLITE_DATABASE=nextcloud \
  -e NEXTCLOUD_ADMIN_USER=admin -e NEXTCLOUD_ADMIN_PASSWORD=admin-password \
  -v "$PWD":/var/www/html/custom_apps/hwpviewerapp \
  nextcloud:35-apache
# 설치가 끝나면
docker exec -u www-data nc php occ app:enable hwpviewerapp
```

### 릴리스

1. `appinfo/info.xml` 과 `package.json` 의 버전을 올리고 `CHANGELOG.md` 를 정리해 `main` 에 반영합니다.
2. 다음 중 하나로 릴리스를 시작합니다.
   - GitHub 저장소의 **Actions → Release → Run workflow** 버튼 (`main` 선택).
     `info.xml` 의 버전으로 `v0.1.0` 같은 태그를 자동으로 만듭니다.
   - 또는 직접 태그를 푸시: `git tag v0.1.0 && git push origin v0.1.0`
3. GitHub Actions가 `hwpviewerapp.tar.gz` 를 빌드해 Releases 에 올립니다.

## 버그 신고와 기여

- 버그나 제안은 [Issues](https://github.com/azxcv24/nextcloud_hwp_viewer/issues) 에 남겨 주세요.
  문서가 잘못 보이는 경우 Nextcloud 버전, 브라우저, 화면 캡처를 함께 알려 주시면 좋습니다.
  **개인정보나 기밀이 담긴 문서는 올리지 마세요.**
- 렌더링(글자 배치, 표 모양 등) 자체의 문제는 [rhwp](https://github.com/edwardkim/rhwp/issues) 쪽 문제일 수 있습니다.
- 보안 문제는 공개 이슈 대신 [보안 정책](SECURITY.md)에 따라 알려 주세요.
- 변경 이력은 [CHANGELOG.md](CHANGELOG.md) 에 있습니다.
- Pull Request 를 환영합니다. 올리기 전에 위 **개발** 항목의 검사 명령을 실행해 주세요.

## 라이선스

- 이 앱: [AGPL-3.0-or-later](LICENSE)
- 함께 배포되는 [rhwp](https://github.com/edwardkim/rhwp) (`@rhwp/core`): MIT License, Copyright (c) 2025-2026 Edward Kim.
  설치 파일의 `js/rhwp.LICENSE.txt` 에 원문이 들어 있습니다. rhwp가 포함한 Rust 크레이트의 라이선스는
  [THIRD_PARTY_LICENSES.md](https://github.com/edwardkim/rhwp/blob/main/THIRD_PARTY_LICENSES.md) 를 참고하세요.

"한글", "한컴", "HWP", "HWPX" 는 주식회사 한글과컴퓨터의 등록 상표입니다.
이 앱은 한글과컴퓨터와 제휴, 후원, 승인 관계가 없는 독립적인 오픈소스 프로젝트입니다.
