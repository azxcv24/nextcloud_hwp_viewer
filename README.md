<!--
SPDX-FileCopyrightText: bk <jeon@bokwang.dev>
SPDX-License-Identifier: CC0-1.0
-->

<div align="center">

<img src="docs/logo.svg" width="96" alt="HWP Viewer 로고">

# HWP Viewer for Nextcloud

**Nextcloud에서 한글 문서(`.hwp`, `.hwpx`)를 클릭 한 번으로 바로 여는 뷰어 앱**

[![CI](https://github.com/azxcv24/nextcloud_hwp_viewer/actions/workflows/ci.yml/badge.svg)](https://github.com/azxcv24/nextcloud_hwp_viewer/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/azxcv24/nextcloud_hwp_viewer)](https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest)
[![Nextcloud 31-35](https://img.shields.io/badge/Nextcloud-31%20~%2035-0082c9?logo=nextcloud&logoColor=white)](#호환성)
[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue)](LICENSE)
[![REUSE](https://img.shields.io/badge/REUSE-compliant-green)](https://reuse.software)
[![Online demo](https://img.shields.io/badge/demo-online-0082c9)](https://azxcv24.github.io/nextcloud_hwp_viewer/)

**한국어** | [English](README.en.md)

**[▶ 온라인 데모에서 바로 체험하기](https://azxcv24.github.io/nextcloud_hwp_viewer/)** — 설치 없이 브라우저에서 HWP 파일을 열어 보세요

<img src="docs/demo.gif" width="860" alt="파일 목록에서 HWP 문서를 열고 스크롤·확대하는 모습">

</div>

## 왜 만들었나요?

학교, 관공서, 공공기관에서 주고받는 문서는 대부분 한글(HWP) 파일입니다.
그런데 Nextcloud에는 HWP 미리보기가 없어서, 내용을 확인하려면 파일을 내려받아 한글 프로그램이 깔린 PC에서 열어야 했습니다.

이 앱은 Nextcloud 파일 목록에서 HWP 파일을 클릭하면 **브라우저 안에서 바로** 문서를 보여 줍니다.
렌더링은 Rust로 작성된 오픈소스 HWP 엔진 [rhwp](https://github.com/edwardkim/rhwp)를 WebAssembly로 실행해서 처리합니다.
문서는 **외부 서버로 전송되지 않습니다.**

## 주요 기능

| | |
|---|---|
| 📄 **바로 보기** | 파일 목록에서 `.hwp` / `.hwpx` 클릭 → Nextcloud 기본 뷰어에서 열림 |
| 🧩 **충실한 렌더링** | 표, 이미지, 수식, 다단, 머리말/꼬리말, 각주 (rhwp 지원 범위) |
| 🔍 **보기 도구** | 이전/다음 쪽, 쪽 번호 입력, 확대/축소, 너비에 맞춤, `Ctrl` + 휠 확대 |
| 🔒 **암호 문서** | 암호가 설정된 HWP/HWPX 문서는 암호를 입력해서 열기 |
| 🔗 **공유 링크** | 공개 공유 링크(파일·폴더)로 받은 사람도 바로 열람 |
| ⚡ **가벼운 동작** | 화면에 보이는 쪽만 그리고, 렌더러는 처음 열 때 한 번만 내려받음 |
| 🛡️ **보안** | WebAssembly 실행 권한(CSP)을 뷰어가 뜨는 페이지에만 최소로 추가 |
| 🇰🇷 **한국어** | 한국어 번역 포함, 파일 목록에 문서 아이콘 표시 |

## 스크린샷

| 표가 많은 문서 | 파일 목록 |
|---|---|
| ![표가 많은 문서](screenshots/viewer-tables.png) | ![파일 목록에 표시된 HWP 파일](screenshots/files.png) |

## 설치

> [!IMPORTANT]
> Nextcloud의 앱 폴더 이름은 앱 ID와 같은 **`hwpviewerapp`** 이어야 합니다.
> 저장소 이름(`nextcloud_hwp_viewer`) 그대로 두면 Nextcloud가 앱을 인식하지 못합니다.

### 릴리스 파일로 설치 (권장)

```bash
cd /var/www/nextcloud/custom_apps
curl -LO https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest/download/hwpviewerapp.tar.gz
tar -xzf hwpviewerapp.tar.gz && rm hwpviewerapp.tar.gz
chown -R www-data:www-data hwpviewerapp
sudo -u www-data php /var/www/nextcloud/occ app:enable hwpviewerapp
```

압축을 푼 뒤 관리자 화면의 **앱** 메뉴에서 켜도 됩니다.

<details>
<summary>Docker(공식 <code>nextcloud</code> 이미지)에서 설치</summary>

```bash
curl -LO https://github.com/azxcv24/nextcloud_hwp_viewer/releases/latest/download/hwpviewerapp.tar.gz
tar -xzf hwpviewerapp.tar.gz
docker cp hwpviewerapp nextcloud:/var/www/html/custom_apps/
docker exec nextcloud chown -R www-data:www-data /var/www/html/custom_apps/hwpviewerapp
docker exec -u www-data nextcloud php occ app:enable hwpviewerapp
```

</details>

<details>
<summary>소스에서 빌드해서 설치</summary>

Node.js 22와 npm이 필요합니다.

```bash
cd /var/www/nextcloud/custom_apps
git clone https://github.com/azxcv24/nextcloud_hwp_viewer.git hwpviewerapp
cd hwpviewerapp
npm ci && npm run build      # js/ 폴더가 만들어집니다
sudo -u www-data php /var/www/nextcloud/occ app:enable hwpviewerapp
```

`make package` 를 실행하면 설치용 `build/artifacts/hwpviewerapp.tar.gz` 를 직접 만들 수 있습니다.

</details>

## 호환성

| Nextcloud | 상태 |
|-----------|------|
| 31 ~ 35 | ✅ 지원 — 31.0.14, 32.0.15, 33.0.11, 34.0.6, 35.0.3에서 E2E 테스트 통과 |
| 36 | ⏳ 준비 중 (아직 출시 전, Viewer 연동 방식 변경 예정) |

[E2E 테스트](.github/workflows/e2e.yml)가 커밋마다 각 버전의 Nextcloud를 실제로 띄워 브라우저로 확인합니다.
업로드, MIME 타입 등록, 문서 열기·쪽 이동·확대, 수식 표시, 암호 문서, 손상된 파일, 공개 공유 링크, CSP 범위를 검사합니다.

브라우저는 WebAssembly를 지원하는 최신 Chrome, Edge, Firefox, Safari에서 동작합니다.
Nextcloud 기본 앱인 **Viewer** 가 켜져 있어야 합니다(기본값).
Nextcloud 웹 화면용 앱이며, 모바일·데스크톱 Nextcloud 앱에서는 기기에 설치된 프로그램으로 파일을 엽니다.

> [!NOTE]
> ONLYOFFICE 연동 앱도 HWP/HWPX를 지원합니다. 두 앱을 함께 설치했을 때 어느 쪽이 파일을 여는지는 확인하지 못했습니다.

## 동작 방식

### 파일을 열 때 (브라우저)

```mermaid
sequenceDiagram
    actor U as 사용자
    participant V as Nextcloud Viewer
    participant H as HWP Viewer (Vue 컴포넌트)
    participant N as Nextcloud 서버
    participant R as rhwp (WebAssembly)

    U->>V: .hwp 파일 클릭
    V->>H: 등록된 HWP 핸들러 표시
    par 동시에
        H->>N: WebDAV로 파일 내려받기
    and
        H->>R: 렌더러 로드 (처음 한 번, 이후 브라우저 캐시)
    end
    H->>R: 문서 열기 (암호 문서는 암호 입력 후)
    R-->>H: 쪽 수, 쪽 크기
    loop 화면에 보이는 쪽만, 한 프레임에 한 쪽씩
        H->>R: 쪽을 canvas에 그리기
    end
```

### 서버 쪽 (PHP)

```mermaid
flowchart TB
    subgraph install["설치 / 제거"]
        direction LR
        RM["RegisterMimeTypes<br/>UnregisterMimeTypes"] --> CF["config/mimetypemapping.json<br/>config/mimetypealiases.json"]
        RM --> FC[("기존 파일의<br/>MIME 타입 갱신")]
    end
    subgraph page["Viewer가 있는 페이지 요청"]
        direction LR
        LV(["LoadViewer 이벤트"]) --> LL["LoadViewerListener<br/>뷰어 스크립트 추가"]
        LL --> PS["ViewerPageState"]
        PS --> CL["CspListener<br/>wasm-unsafe-eval 허용"]
    end
```

- **MIME 타입 등록:** Nextcloud는 `.hwp` 확장자를 모르기 때문에, 설치할 때 `.hwp` → `application/x-hwp`, `.hwpx` → `application/hwp+zip` 을 등록하고 문서 아이콘을 지정합니다. 관리자가 이미 정해 둔 값은 건드리지 않고, 앱을 제거하면 이 앱이 추가한 항목만 되돌립니다. `core/` 파일은 수정하지 않아 코드 무결성 검사에 영향이 없습니다.
- **최소 권한 CSP:** WebAssembly를 실행하려면 페이지 보안 정책에 `'wasm-unsafe-eval'` 이 필요합니다. 이 권한은 뷰어 스크립트가 실제로 들어가는 페이지(파일, 공유 링크 등)에만 붙고, 관리자 설정 같은 다른 페이지에는 붙지 않습니다.
- **지연 로딩:** 페이지에는 약 150 KB의 스크립트만 추가됩니다. 11 MB(압축 시 4.4 MB) 렌더러는 HWP 파일을 처음 열 때만 받습니다.

### 기술 스택

| 영역 | 사용 기술 |
|------|-----------|
| 렌더링 엔진 | [rhwp](https://github.com/edwardkim/rhwp) 0.8.7 (Rust → WebAssembly) |
| 프론트엔드 | Vue 2.7 (Nextcloud Viewer 핸들러), Canvas 2D, IntersectionObserver |
| 백엔드 | PHP 8.1+, Nextcloud App Framework (이벤트 리스너, repair step) |
| 빌드 | webpack 5, `@nextcloud/webpack-vue-config` |
| 품질 | ESLint, Stylelint, PHP-CS-Fixer, Psalm, PHPUnit, Playwright E2E, REUSE, Dependabot |
| CI/CD | GitHub Actions (검사·빌드·릴리스 자동화), GitHub Pages (온라인 데모) |

## 문제 해결

<details>
<summary>파일을 클릭하면 열리지 않고 다운로드만 됩니다</summary>

MIME 타입이 등록되지 않은 경우입니다. `config` 폴더에 쓰기 권한이 없으면 등록에 실패하고 `occ app:enable` 출력에 경고가 나옵니다.
아래 두 파일을 직접 만든 뒤 기존 파일을 갱신하세요.

`config/mimetypemapping.json`

```json
{
    "hwp": ["application/x-hwp"],
    "hwpx": ["application/hwp+zip"]
}
```

`config/mimetypealiases.json`

```json
{
    "application/x-hwp": "x-office/document",
    "application/hwp+zip": "x-office/document"
}
```

```bash
sudo -u www-data php occ maintenance:mimetype:update-db --repair-filecache
```

</details>

<details>
<summary>"HWP 렌더러를 불러올 수 없습니다" 라는 오류가 나옵니다</summary>

오류 아래에 원인이 함께 표시됩니다.

- **렌더러 파일(.wasm)을 내려받지 못한 경우:** 웹 서버가 `.wasm` 파일을 제공하지 않는 것입니다.
  최신 [Nextcloud nginx 설정](https://docs.nextcloud.com/server/latest/admin_manual/installation/nginx.html)에는 `wasm` 이 정적 파일 규칙과 `types { application/wasm wasm; }` 에 들어 있습니다. 예전 설정을 쓰고 있다면 추가해 주세요. Apache는 Nextcloud 기본 `.htaccess` 가 처리합니다.
- **보안 정책(CSP)에 막힌 경우:** 리버스 프록시가 CSP 헤더를 따로 덮어쓰고 있다면 `script-src` 에 `'wasm-unsafe-eval'` 을 허용해 주세요.

</details>

<details>
<summary>글자 간격이나 줄바꿈이 원본과 조금 다릅니다</summary>

한컴 전용 글꼴(함초롬바탕 등)이 보는 사람의 컴퓨터에 없으면 비슷한 글꼴로 대체해서 그립니다.
해당 글꼴이 설치된 컴퓨터에서는 원본에 더 가깝게 보입니다.

</details>

<details>
<summary>문서가 서버나 외부로 전송되나요?</summary>

아니요. 파일은 원래 저장된 Nextcloud 서버에서 사용자의 브라우저로만 전달되고, 해석과 렌더링은 모두 브라우저 안에서 이뤄집니다.
외부 서비스나 CDN을 호출하지 않습니다.

</details>

<details>
<summary>공유 링크에서 "다운로드 숨기기"를 켜면 어떻게 되나요?</summary>

보기는 그대로 됩니다. Nextcloud는 다운로드 버튼을 숨기지만, 브라우저에서 문서를 그리려면 파일 데이터가 보는 사람의 브라우저까지는 전달되어야 합니다(PDF 뷰어도 같습니다). 내용 자체를 보호해야 하는 문서라면 공유 링크 대신 접근 권한으로 관리하세요.

</details>

## 로드맵

- [ ] 텍스트 선택과 문서 내 검색
- [ ] 인쇄 / PDF로 저장
- [ ] 파일 목록 썸네일 (문서에 들어 있는 미리보기 이미지 활용)
- [ ] Nextcloud 36 지원 (새 Viewer 핸들러 로딩 방식)
- [ ] rhwp 0.9 업데이트 — 0.9.1과 0.9.2는 수식 속 글자를 한컴 수식 글꼴(HyhwpEQ) 전용 문자로 그려서, 그 글꼴이 없는 PC에서는 수식이 깨집니다. rhwp에 보고된 문제([#9455](https://github.com/edwardkim/rhwp/issues/9455))가 해결되면 올립니다. 새 버전이 나오면 Dependabot이 PR을 열고 E2E 테스트가 수식이 제대로 그려지는지 자동으로 확인합니다. 자세한 조사 내용: [docs/rhwp-0.9-equations.md](docs/rhwp-0.9-equations.md)
- [ ] 한국어 외 번역 추가

아이디어나 요청은 [Issues](https://github.com/azxcv24/nextcloud_hwp_viewer/issues)에 남겨 주세요.

## 개발

```bash
npm ci
npm run watch          # 소스를 고치면 js/ 를 다시 빌드
npm run lint           # ESLint
npm run stylelint      # Stylelint
npm run notices        # 빌드 결과로 THIRD_PARTY_NOTICES.md 갱신
npm run test:e2e:demo  # 온라인 데모 E2E (npm run build:demo 후)
scripts/e2e-nextcloud.sh 35   # Nextcloud 35를 Docker로 띄워 E2E (npm run build 후)
npm run build:demo     # 온라인 데모를 demo-dist/ 에 빌드 (npx serve demo-dist 로 확인)

composer install       # PHP 개발 도구 설치
composer run cs:check  # 코드 스타일 검사 (composer run cs:fix 로 자동 수정)
composer run psalm     # 정적 분석
composer run test:unit # PHPUnit 단위 테스트
```

<details>
<summary>Docker로 테스트 서버 띄우기</summary>

```bash
npm run build
docker run -d --name nc -p 8080:80 \
  -e SQLITE_DATABASE=nextcloud \
  -e NEXTCLOUD_ADMIN_USER=admin -e NEXTCLOUD_ADMIN_PASSWORD=admin-password \
  -v "$PWD":/var/www/html/custom_apps/hwpviewerapp \
  nextcloud:35-apache
# 설치가 끝나면 (http://localhost:8080)
docker exec -u www-data nc php occ app:enable hwpviewerapp
```

</details>

### 프로젝트 구조

```text
appinfo/info.xml                 앱 정보, 지원 버전, 설치/제거 단계
lib/
├── AppInfo/Application.php      이벤트 리스너 등록
├── Listener/                    뷰어 스크립트 추가, 뷰어 페이지에만 CSP 추가
├── MimeType/                    .hwp/.hwpx MIME 타입 등록 로직
├── Migration/                   설치·제거 시 실행되는 repair step
└── Service/ViewerPageState.php  요청 단위 상태 (뷰어가 있는 페이지인지)
src/
├── main.js                      Viewer 핸들러 등록
├── views/HwpViewer.vue          뷰어 화면 (쪽 렌더링, 도구 막대, 암호 입력)
└── services/                    rhwp 로딩, 오류 판별
l10n/                            번역 (한국어)
demo/                            온라인 데모 (같은 뷰어 컴포넌트, GitHub Pages)
tests/                           PHPUnit 단위 테스트
scripts/third-party-notices.mjs  THIRD_PARTY_NOTICES.md 생성
third_party/rhwp/                rhwp 라이선스와 Rust 크레이트 목록
```

### 릴리스

1. `appinfo/info.xml` 과 `package.json` 의 버전을 올리고 `CHANGELOG.md` 를 정리해 `main` 에 반영합니다.
2. GitHub의 **Actions → Release → Run workflow** (`main`) 를 실행하거나 `git tag vX.Y.Z && git push origin vX.Y.Z` 로 태그를 푸시합니다.
3. GitHub Actions가 `hwpviewerapp.tar.gz` 를 빌드해 Releases 에 올립니다.

## 기여

- 버그는 [Issues](https://github.com/azxcv24/nextcloud_hwp_viewer/issues)의 버그 신고 양식으로 알려 주세요. **개인정보나 기밀이 담긴 문서는 첨부하지 마세요.**
- 글자 배치나 표 모양 같은 렌더링 자체의 문제는 [rhwp](https://github.com/edwardkim/rhwp/issues) 쪽 문제일 수 있습니다.
- 보안 문제는 [보안 정책](SECURITY.md)에 따라 비공개로 알려 주세요.
- Pull Request를 환영합니다. 올리기 전에 **개발** 항목의 검사 명령을 실행해 주세요. 변경 내역은 [CHANGELOG.md](CHANGELOG.md)에 있습니다.

## 라이선스

이 앱은 [GNU AGPL v3.0 이상](LICENSE)으로 배포됩니다.
저장소는 [REUSE](https://reuse.software) 규격을 따르며, 파일별 저작권과 라이선스는 각 파일 머리말과 [`REUSE.toml`](REUSE.toml)에 있습니다.

배포 파일에 함께 들어가는 외부 구성 요소:

| 구성 요소 | 라이선스 |
|-----------|----------|
| [rhwp](https://github.com/edwardkim/rhwp) (`@rhwp/core`, WebAssembly) | MIT — 포함된 Rust 크레이트는 [`third_party/rhwp`](third_party/rhwp) |
| Nextcloud 라이브러리 (`@nextcloud/axios`, `l10n`, `router` 등) | GPL-3.0-or-later |
| axios, escape-html, process, css-loader·style-loader·vue-loader 런타임 | MIT |
| DOMPurify | MPL-2.0 또는 Apache-2.0 (Apache-2.0으로 사용) |
| Material Design Icons (`@mdi/js`) | Apache-2.0 |
| semver | ISC |

전체 목록과 라이선스 전문은 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)에 있습니다. 이 파일은 빌드 결과에서 자동으로 만들어지고, CI에서 최신 상태인지 검사합니다.
모든 구성 요소는 AGPL-3.0과 함께 배포할 수 있는 라이선스입니다.

## 감사의 말

- [rhwp](https://github.com/edwardkim/rhwp) — HWP/HWPX를 해석하고 그리는 핵심 엔진. 이 앱은 rhwp 없이는 불가능했습니다.
- [Nextcloud](https://nextcloud.com) — Viewer 앱과 App Framework.
- [Pictogrammers](https://pictogrammers.com) — Material Design Icons.

"한글", "한컴", "HWP", "HWPX"는 주식회사 한글과컴퓨터의 등록 상표입니다.
이 프로젝트는 한글과컴퓨터와 제휴, 후원, 승인 관계가 없는 독립적인 오픈소스 프로젝트입니다.
