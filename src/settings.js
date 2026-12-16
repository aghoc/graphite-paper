// 설정 대화상자: 일반(색 스타일·화면 테마·버전·언어) · 모델 연결 · 오픈소스 라이선스.
// 전역 store, refreshAppearance, themePref, stylePref(main.js), modelDialog, guide, P(paper.js)를 쓴다.
(function () {
  const $ = (id) => document.getElementById(id);
  const dlg = $("settings-dialog");

  // ── 라이선스 목록: 쓰는 것을 모두 여기에 적는다. 새로 넣으면 한 줄 더한다 ──
  const LICENSES = [
    { name: "Graphite Paper", role: "이 앱", license: "MIT", note: "저장소 루트의 LICENSE 파일을 따라요." },
    { name: "OpenPaper", role: "논문 읽기·번역 Rust 코드의 일부를 가져와 고쳐 씀", license: "MIT", by: "Copyright (c) 2026 Sionic AI", url: "https://github.com/sionic-ai/openpaper", file: "vendor/openpaper/LICENSE" },
    { name: "PDF.js", role: "원본 PDF 보기", license: "Apache-2.0", by: "Mozilla 및 기여자", url: "https://github.com/mozilla/pdf.js", file: "vendor/pdfjs/LICENSE" },
    { name: "KaTeX", role: "수식 그리기", license: "MIT", by: "Khan Academy 및 기여자", url: "https://github.com/KaTeX/KaTeX", file: "vendor/katex/LICENSE" },
    { name: "Mermaid", role: "다이어그램 그리기", license: "MIT", by: "Knut Sveidqvist 및 기여자", url: "https://github.com/mermaid-js/mermaid", file: "vendor/mermaid/LICENSE" },
    { name: "highlight.js", role: "코드 색칠", license: "BSD-3-Clause", by: "Ivan Sagalaev 및 기여자", url: "https://github.com/highlightjs/highlight.js", file: "vendor/hljs/LICENSE" },
    { name: "Pretendard", role: "화면 글꼴", license: "SIL OFL 1.1", by: "Kil Hyung-jin", url: "https://github.com/orioncactus/pretendard" },
    { name: "토스페이스 (Tossface)", role: "본문과 화면의 이모지", license: "토스페이스 이용 가이드라인", by: "Copyright (c) 2022, 2023 Viva Republica", url: "https://toss.im/tossface/copyright", file: "vendor/tossface/LICENSE", note: "원본 파일을 고치지 않고 그대로 넣었어요. 판매하지 않아요." },
    { name: "Tauri", role: "데스크톱 앱 틀", license: "Apache-2.0 또는 MIT", by: "Tauri Programme", url: "https://tauri.app" },
    { name: "Rust 라이브러리", role: "comrak, reqwest, serde, pdf-extract 등", license: "라이브러리마다 다름", note: "대부분 MIT 또는 Apache-2.0이고 일부는 BSD 계열이에요. 전체 목록과 버전은 src-tauri/Cargo.lock에 있어요." },
    { name: "AI 서비스 로고", role: "모델 연결 화면의 Claude, Codex(OpenAI), Gemini 표시", license: "각 회사의 상표", note: "연결할 수 있는 서비스를 알리는 용도로만 써요. 각 회사와 제휴하거나 보증을 받은 것이 아니에요." },
  ];

  // ── 일반: 색 스타일 ──
  function syncStyle() {
    const cur = stylePref();
    document.querySelectorAll("#set-style [data-style-pref]").forEach((b) => {
      const on = b.dataset.stylePref === cur;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }
  function pickStyle(val) {
    store.set("stylePref", val);
    refreshAppearance();
    syncStyle();
  }
  $("set-style").addEventListener("click", (e) => {
    const b = e.target.closest("[data-style-pref]");
    if (b) pickStyle(b.dataset.stylePref);
  });
  $("set-style").addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    const items = [...document.querySelectorAll("#set-style [data-style-pref]")];
    const i = items.indexOf(e.target.closest("[data-style-pref]"));
    if (i < 0) return;
    e.preventDefault();
    const next = items[(i + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) + items.length) % items.length];
    pickStyle(next.dataset.stylePref);
    next.focus();
  });

  // ── 일반: 테마 ──
  function syncTheme() {
    const cur = themePref();
    document.querySelectorAll("#set-theme [data-theme-pref]").forEach((b) =>
      b.setAttribute("aria-selected", String(b.dataset.themePref === cur)));
  }
  $("set-theme").addEventListener("click", (e) => {
    const b = e.target.closest("[data-theme-pref]");
    if (!b) return;
    store.set("themePref", b.dataset.themePref);
    refreshAppearance();
    syncTheme();
  });

  // ── 모델 연결 ──
  function syncModel() {
    const st = P.llm;
    $("set-model-now").textContent = !st ? "확인 중…"
      : st.problem ? `${st.label} · 연결이 필요해요`
      : `${st.label} · ${modelLabel(st)}`;
  }
  $("set-open-model").addEventListener("click", () => { close(); modelDialog.show(); });
  $("set-open-guide").addEventListener("click", () => { close(); guide.show(); });

  // ── 라이선스 ──
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function renderLicenses() {
    const list = $("license-list");
    list.replaceChildren(...LICENSES.map((l) => {
      const card = document.createElement("article");
      card.className = "license";
      card.innerHTML =
        `<div class="license__top"><strong>${esc(l.name)}</strong><span class="t-badge">${esc(l.license)}</span></div>` +
        `<p class="license__role">${esc(l.role)}</p>` +
        (l.by ? `<p class="license__meta">${esc(l.by)}</p>` : "") +
        (l.note ? `<p class="license__meta">${esc(l.note)}</p>` : "") +
        (l.url ? `<p class="license__url">${esc(l.url)}</p>` : "");
      if (l.file) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "t-btn t-btn--xs t-btn--grey";
        btn.textContent = "라이선스 원문 보기";
        const pre = document.createElement("pre");
        pre.className = "license__text";
        pre.hidden = true;
        btn.addEventListener("click", async () => {
          if (!pre.hidden) { pre.hidden = true; btn.textContent = "라이선스 원문 보기"; return; }
          if (!pre.dataset.loaded) {
            pre.textContent = "불러오는 중…";
            try {
              const r = await fetch(l.file);
              if (!r.ok) throw new Error(String(r.status));
              pre.textContent = (await r.text()).trim();
              pre.dataset.loaded = "1";
            } catch { pre.textContent = "원문을 불러오지 못했어요. 앱과 함께 들어 있는 licenses 폴더에서 볼 수 있어요."; }
          }
          pre.hidden = false;
          btn.textContent = "원문 접기";
        });
        card.append(btn, pre);
      }
      return card;
    }));
  }

  // ── 열기·닫기·항목 전환 ──
  function pane(name) {
    dlg.querySelectorAll(".settings-nav [data-pane]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.pane === name)));
    dlg.querySelectorAll(".settings-pane").forEach((p) => { p.hidden = p.dataset.pane !== name; });
    if (name === "model") syncModel();
    if (name === "license" && !$("license-list").children.length) renderLicenses();
  }
  function open(name = "general") {
    syncStyle();
    syncTheme();
    dlg.hidden = false;
    pane(name);
    dlg.querySelector(".settings-nav [aria-selected=true]")?.focus();
  }
  function close() { dlg.hidden = true; }

  dlg.querySelector(".settings-nav").addEventListener("click", (e) => {
    const b = e.target.closest("[data-pane]");
    if (b) pane(b.dataset.pane);
  });
  $("settings-close").addEventListener("click", close);
  dlg.addEventListener("mousedown", (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } });
  $("btn-settings").addEventListener("click", () => open());
  window.settingsDialog = { open, close };
})();
