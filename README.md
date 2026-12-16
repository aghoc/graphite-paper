<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="96" height="96" alt="Graphite Paper 로고">
</p>

<h1 align="center">Graphite Paper</h1>

<p align="center">
  PDF 원본 옆에서 문장별 번역, 그림 설명, AI 질문을 한 화면에 두고 읽는 논문 리더
</p>

<p align="center">
  <a href="https://github.com/aghoc/graphite-paper/releases/latest/download/Graphite-Paper-macOS.dmg">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/btn-download-macos-dark.svg">
      <img alt="macOS 다운로드 (.dmg)" src="docs/assets/btn-download-macos-light.svg" height="40">
    </picture>
  </a>
  &nbsp;
  <a href="https://github.com/aghoc/graphite-paper/releases/latest/download/Graphite-Paper-Windows.zip">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/btn-download-windows-dark.svg">
      <img alt="Windows 다운로드 (.zip)" src="docs/assets/btn-download-windows-light.svg" height="40">
    </picture>
  </a>
</p>

<p align="center">
  <sub>macOS (Apple Silicon) · Windows (64-bit 포터블) · <a href="https://github.com/aghoc/graphite-paper/releases">릴리스 목록</a> · <a href="https://github.com/aghoc/graphite-paper/releases/latest/download/CHECKSUMS.txt">SHA-256</a></sub>
</p>

<p align="center">
  <img src="docs/demos/translate.gif" alt="원본 PDF와 문장 단위로 짝지어진 한국어 번역" width="840">
</p>

논문을 읽을 때 PDF 뷰어, 번역기, AI 창을 오가는 번거로움을 줄이려고 만든 macOS·Windows 앱이에요. 2단 편집이나 수식이 많은 PDF도 원본 그대로 띄워 두고, 오른쪽 패널에서 문장마다 짝지어진 한국어 번역과 질문을 함께 봐요.

컴퓨터에 로그인해 둔 **Claude Code**, **Codex**, **Gemini CLI**를 그대로 연결해 쓰기 때문에 따로 API 키를 발급받지 않아도 돼요. CLI가 처음이라면 [구독 연결 가이드](docs/CLI-GUIDE.md)를 보고 10분 안에 설정할 수 있어요.

<details>
<summary>처음 실행할 때 보안 경고가 뜬다면</summary>

개인 프로젝트로 배포하는 앱이라 처음 열 때 OS 경고가 뜰 수 있어요.

- **macOS**: "확인되지 않은 개발자" 경고가 뜨면 **시스템 설정 → 개인정보 보호 및 보안**에서 **확인 없이 열기**를 누르거나, 터미널에서 아래 명령을 실행하세요.
  ```bash
  xattr -cr "/Applications/Graphite Paper.app"
  ```
- **Windows**: 압축을 푼 뒤 `Graphite Paper.exe`를 실행하고, "Windows의 PC 보호" 창이 뜨면 **추가 정보 → 실행**을 누르세요.

</details>

---

### 그림·표에 커서를 올리면 바로 설명

PDF 안의 그림과 표를 자동으로 감지해요. 커서를 올리고 `E` 키를 누르거나 원하는 영역을 드래그하면, 그림 설명·핵심 요약·수식 풀이를 플로팅 카드로 띄우고 그 자리에서 이어서 질문할 수 있어요.

<p align="center">
  <img src="docs/demos/figure.gif" alt="PDF 그림 호버 후 플로팅 카드로 설명 보기" width="840">
</p>

### 막히는 구절만 긁어서 질문

본문에서 이해가 안 되는 문장이나 용어를 드래그하면 바로 말풍선이 떠요. 원문 문맥을 함께 넘겨 쉬운 설명을 듣거나, 앞선 대화를 기억하는 질문 탭에서 꼬리 질문을 이어갈 수 있어요.

<p align="center">
  <img src="docs/demos/ask.gif" alt="구절 드래그 선택 후 쉬운 설명 질문하기" width="840">
</p>

### 읽을 논문 찾기부터 서재 정리까지

찾고 싶은 주제를 말하면 AI가 관련 논문을 추려 주고, 마음에 드는 논문은 클릭 한 번으로 서재에 담겨요. PDF 파일이나 arXiv 번호·DOI·링크(`⌘L`)로도 바로 열 수 있고, 폴더별로 드래그해 정리해요.

<p align="center">
  <img src="docs/demos/find.gif" alt="AI로 논문 찾고 서재에 담기" width="840">
</p>

---

## 그 밖에 들어 있는 것들

- **기출분석 & 기출 노트** — 논문의 초록·서론 같은 섹션을 6가지 역할(배경·공백·목적·방법·결과·의의)로 나눠 색으로 표시하고, 여러 논문의 전개와 표현을 모아 비교해요. 사용량이 저절로 나가지 않도록 **분석하기**를 눌렀을 때만 실행돼요.
- **읽기 로드맵 & arXiv 검색** — 지금 읽는 논문 앞뒤로 함께 읽을 선행·후속 논문을 정리해 주고, arXiv 검색과 마크다운 문서 보기·편집도 함께 쓸 수 있어요.
- **자동 백업 & 로컬 로그인** — 주 모델이 사용 한도에 걸리면 설정해 둔 다른 CLI로 자동 전환해요. 로그인 정보는 각 CLI가 내 컴퓨터에만 보관하고, 앱은 계정 정보나 키를 받지 않아요.
- **테마 & 스타일** — 설정에서 무채색 기반의 **그라파이트**와 파란 포인트의 **블루** 스타일, 라이트·다크 모드를 고를 수 있어요.

## 단축키

Windows에서는 `⌘` 대신 `Ctrl`을 써요.

| 단축키 | 동작 |
| --- | --- |
| `⌘O` | PDF 또는 마크다운 파일 열기 |
| `⌘L` | arXiv 번호·논문 링크·DOI로 열기 |
| `⌘J` | 오른쪽 사이드 뷰(번역·질문·분석) 열기/닫기 |
| `⌘F` | 문서에서 찾기 |
| `⌘\` | 왼쪽 사이드바(서재·목차) 열기/닫기 |
| `⌘+` / `⌘−` / `⌘0` | PDF 확대·축소·폭 맞춤 (마크다운에서는 글자 크기) |
| `E` | 마우스를 올린 그림·표 바로 설명 |
| `⌘E` / `⌘S` | 마크다운 원문 편집 전환 / 저장 |

## 직접 빌드하기

Node.js, Rust(1.85 이상), Xcode Command Line Tools(macOS)가 필요해요.

```bash
npm install
npm run dev
```

```bash
cd src-tauri && cargo test    # Rust 테스트
npm run build                 # 현재 OS용 설치 파일 빌드
npm run update                # macOS .app 빌드 후 /Applications 교체
npm run build:win             # macOS에서 Windows x64 포터블(.zip) 크로스 컴파일
npm run publish:downloads     # macOS(.dmg) + Windows(.zip) 빌드 후 downloads/ 배포
```

<details>
<summary>macOS에서 Windows 크로스 컴파일 최초 설정</summary>

```bash
rustup target add x86_64-pc-windows-msvc
brew install llvm lld
cargo install --locked cargo-xwin
```

</details>

구현 구조는 [docs/PLAN.md](docs/PLAN.md), 릴리스 절차는 [docs/RELEASING.md](docs/RELEASING.md)에 정리해 두었어요.

## 라이선스

Graphite Paper는 [MIT 라이선스](LICENSE)를 따라요.

본문과 화면 이모지에는 토스팀의 [토스페이스(Tossface)](https://github.com/toss/tossface) v1.6.1 원본 WOFF2 파일을 수정 없이 포함하고 있어요([저작권 안내](licenses/tossface/NOTICE.md) · [라이선스 전문](licenses/tossface/LICENSE)).

<details>
<summary>사용한 오픈소스 라이브러리·글꼴</summary>

| 이름 | 용도 | 라이선스 |
| --- | --- | --- |
| [OpenPaper](https://github.com/sionic-ai/openpaper) | 논문 처리 백엔드 일부 | [MIT](licenses/openpaper/NOTICE.md) |
| [Tauri](https://tauri.app) | 데스크톱 앱 프레임워크 | MIT / Apache-2.0 |
| [comrak](https://github.com/kivikakk/comrak) | 마크다운 렌더링 | BSD-2-Clause |
| [notify](https://github.com/notify-rs/notify) | 파일 변경 감지 | CC0-1.0 |
| [pdf.js](https://github.com/mozilla/pdf.js) | 원본 PDF 보기 | Apache-2.0 |
| [KaTeX](https://katex.org) | 수식 렌더링 | MIT |
| [Mermaid](https://mermaid.js.org) | 다이어그램 렌더링 | MIT |
| [highlight.js](https://highlightjs.org) | 코드 강조 | BSD-3-Clause |
| [Pretendard](https://github.com/orioncactus/pretendard) | 본문 글꼴 | SIL OFL 1.1 |
| [토스페이스](https://github.com/toss/tossface) v1.6.1 | 이모지 글꼴 | [토스페이스 라이선스](licenses/tossface/LICENSE) |

</details>
