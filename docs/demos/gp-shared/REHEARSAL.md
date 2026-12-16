# Graphite Paper 기능별 데모 — 리허설 기록

출발한 골드: `examples/graphite-paper`(이전 데모) 구조 + `examples/ai-chat`(스트리밍), `google-docs`(드래그 선택).
바꾼 것: 앱이 콘솔 스타일로 바뀌었고 기본 색 결은 그라파이트(Codex: `src/theme.css`의 `data-style=codex`, 캔버스 `#f3f3f3`, 주색 `#090b0c`, 선택은 중성 회색 필; 파랑 `#3182f6`은 토스 결이라 쓰지 않음, Pretendard) 데모 토큰·레이아웃을 새로 맞춤.

| 데모 | 이야기 | 게이트 |
|---|---|---|
| gp-translate | 초록 번역 도착 → 문장 가리키면 짝 번역 강조 → 클릭으로 고정 | 통과 |
| gp-figure | 그림에 마우스 → 설명(E) → 플로팅 카드가 한 단어씩 풀이, 이어서 질문 | 통과 |
| gp-ask | 구절 드래그 선택 → 말풍선 '쉬운 설명' → 질문 탭에서 답 스트리밍 | 통과 |
| gp-find | AI 논문 찾기: 주제 입력 → 추천 두 편 → 서재에 담기 → 담았어요 | 통과 |

확인하지 않은 것: 390 폭 compact 디자인(와이드만 만듦), 다크 테마, fresh-eye 리뷰, 실제 호스트 페이지.
남은 후보 줄: Field 타이핑 글자 폭 jump, 선택이 늘어나는 jump(의도), 리셋 때 Segmented 썸 이동. 모델 연결(CLI) 데모는 만들지 않음.
