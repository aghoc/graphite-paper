// 도구 설명: 아이콘 버튼에 마우스를 올리거나 키보드로 포커스를 주면 이름을 바로 띄운다.
// 눌리지 않는 버튼(disabled)은 왜 안 눌리는지도 함께 알려 준다.
// 글자는 title, data-tip, aria-label 순서로 읽는다. 기본 title 말풍선은 느리고 모양이 달라
// 처음 올릴 때 data-tip으로 옮긴다. JS가 나중에 만든 버튼도 같은 방식으로 처리한다.
(function () {
  const SEL = "button, [role=tab], [data-tip], a[title], label[title], select[title]";
  // 눌리지 않을 때 보여 줄 이유. 아이디별로 적고, 없으면 일반 문구를 쓴다
  const WHY = {
    "btn-figure": "논문을 연 뒤에 쓸 수 있어요",
    "btn-roadmap": "논문을 연 뒤에 쓸 수 있어요",
    "btn-arxiv": "arXiv에서 가져온 논문에서만 쓸 수 있어요",
    "btn-search": "문서를 연 뒤에 쓸 수 있어요",
    "tab-toc": "논문을 열면 목차를 볼 수 있어요",
  };
  const DEFAULT_WHY = "지금은 쓸 수 없어요";

  const tip = document.createElement("div");
  tip.className = "tt";
  tip.setAttribute("role", "tooltip");
  tip.hidden = true;
  document.body.appendChild(tip);

  let target = null, timer = 0, raf = 0;

  const isOff = (el) => el.disabled || el.getAttribute("aria-disabled") === "true";
  const hasText = (el) => (el.textContent || "").replace(/\s+/g, "").length > 0;

  /** 보여 줄 글. 눈에 보이는 이름이 이미 있는 버튼은 title이 있을 때만 */
  function read(el) {
    if (el.hasAttribute("title")) {
      if (el.title) el.dataset.tip = el.title;
      el.removeAttribute("title");
    }
    let name = el.dataset.tip || "";
    if (!name && !hasText(el)) name = el.getAttribute("aria-label") || "";
    const off = isOff(el);
    if (!name && !off) return null;
    if (!name) name = el.getAttribute("aria-label") || (hasText(el) ? el.textContent.trim() : "");
    const why = off ? (WHY[el.id] || DEFAULT_WHY) : "";
    return name || why ? { name, why } : null;
  }

  function show(el) {
    const t = read(el);
    if (!t) return;
    target = el;
    tip.replaceChildren();
    if (t.name) { const b = document.createElement("span"); b.className = "tt__name"; b.textContent = t.name; tip.appendChild(b); }
    if (t.why) { const w = document.createElement("span"); w.className = "tt__why"; w.textContent = t.why; tip.appendChild(w); }
    tip.hidden = false;
    place(el);
  }

  function place(el) {
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight, gap = 8;
    let left, top;
    if (r.right < 96 && r.width < 80) {          // 왼쪽 레일: 오른쪽으로
      left = r.right + gap; top = r.top + (r.height - h) / 2;
    } else {                                      // 그 밖: 아래, 자리가 없으면 위
      left = r.left + (r.width - w) / 2;
      top = r.bottom + gap;
      if (top + h > innerHeight - 8) top = r.top - gap - h;
    }
    tip.style.left = `${Math.min(Math.max(left, 8), innerWidth - w - 8)}px`;
    tip.style.top = `${Math.min(Math.max(top, 8), innerHeight - h - 8)}px`;
  }

  function hide() {
    clearTimeout(timer);
    target = null;
    tip.hidden = true;
  }

  function arm(el) {
    if (el === target) return;
    hide();
    if (!el) return;
    timer = setTimeout(() => show(el), 300);
  }

  /** disabled 버튼은 pointer-events가 꺼져 있어 이벤트가 오지 않으므로 좌표로 찾는다 */
  function offButtonAt(x, y) {
    for (const b of document.querySelectorAll("button:disabled, [aria-disabled=true]")) {
      const r = b.getBoundingClientRect();
      if (r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return b;
    }
    return null;
  }

  document.addEventListener("mousemove", (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const el = e.target.closest?.(SEL) ?? null;
      const found = el && !el.closest(".tt") ? el : offButtonAt(e.clientX, e.clientY);
      if (found !== target) arm(found);
    });
  }, { passive: true });
  document.addEventListener("mouseleave", hide);
  document.addEventListener("mousedown", hide, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); }, true);
  document.addEventListener("scroll", hide, true);
  window.addEventListener("blur", hide);

  // 키보드로 이동할 때도 보여 준다 (포커스가 키보드로 온 경우에만)
  document.addEventListener("focusin", (e) => {
    const el = e.target.closest?.(SEL);
    if (el && el.matches(":focus-visible")) { hide(); show(el); }
  });
  document.addEventListener("focusout", hide);
})();
