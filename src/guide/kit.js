/* toss-console-style behaviours (no dependencies). Native elements do most of the work; this adds:
   data-theme-toggle · data-group (tabs/segment/pills: pressed state + arrow keys) · data-toggle (chip)
   data-open="id" / data-close (dialog) · popovertarget menus get positioned · data-toast="message"
   data-select-all / data-row-check (table) · data-sort (table header) · data-tree-toggle · data-toc · data-copy · data-rotate="3000"
   data-spark="1,2,3" · data-candles="seed" · data-bars="3,5,2" · data-preview (row -> [data-preview-target])
   "/" opens #tc-search. */
(function () {
  const root = document.querySelector(".tc");
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const r = (v) => Math.round(v * 100) / 100;

  function spark(box) {
    const v = box.dataset.spark.split(",").map(Number), w = Number(box.dataset.w || 56), h = Number(box.dataset.h || 40);
    const min = Math.min(...v), span = Math.max(...v) - min || 1;
    const p = v.map((x, i) => `${r((i / (v.length - 1)) * w)},${r(h - 2 - ((x - min) / span) * (h - 4))}`).join("L");
    const color = v[v.length - 1] >= v[0] ? "var(--tc-price-up)" : "var(--tc-price-down)";
    const svg = svgEl("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true" });
    svg.append(svgEl("path", { d: `M${p}L${w},${h}L0,${h}Z`, fill: color, "fill-opacity": ".12" }), svgEl("path", { d: `M${p}`, fill: "none", stroke: color }));
    box.replaceChildren(svg);
  }
  function candles(box) { /* sample data: replace with real OHLCV */
    let seed = Number(box.dataset.candles) || 1, price = 100;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const bars = Array.from({ length: 56 }, () => { const o = price, c = o + (rnd() - .48) * 8; price = c; return { o, c, h: Math.max(o, c) + rnd() * 3, l: Math.min(o, c) - rnd() * 3, v: .2 + rnd() }; });
    const min = Math.min(...bars.map((b) => b.l)), max = Math.max(...bars.map((b) => b.h));
    const y = (v) => r(8 + (1 - (v - min) / (max - min || 1)) * 140);
    const svg = svgEl("svg", { class: "tc-candles", viewBox: "0 0 328 200", role: "img", "aria-label": "일봉 차트 (예시)" });
    [8, 43, 78, 113, 148].forEach((g) => svg.append(svgEl("line", { x1: 0, x2: 328, y1: g, y2: g, stroke: "var(--tc-fill-2)" })));
    bars.forEach((b, i) => {
      const x = r(i * 5.85), color = b.c >= b.o ? "var(--tc-price-up)" : "var(--tc-price-down)";
      svg.append(svgEl("line", { x1: x + 2, x2: x + 2, y1: y(b.h), y2: y(b.l), stroke: color }),
        svgEl("rect", { x, width: 4.2, y: y(Math.max(b.o, b.c)), height: r(Math.max(1, Math.abs(y(b.o) - y(b.c)))), fill: color }),
        svgEl("rect", { x, width: 4.2, y: r(196 - b.v * 28), height: r(b.v * 28), fill: "var(--tc-fill-3)" }));
    });
    box.replaceChildren(svg);
  }
  function bars(box) {
    const v = box.dataset.bars.split(",").map(Number), labels = (box.dataset.labels || "").split(",");
    const max = Math.max(...v) || 1, W = 600, H = 180, step = W / v.length;
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H + 20}`, width: "100%", role: "img", "aria-label": box.getAttribute("aria-label") || "막대 그래프" });
    v.forEach((x, i) => {
      const h = r((x / max) * (H - 8));
      const rect = svgEl("rect", { x: r(i * step + step * .25), width: r(step * .5), y: H - h, height: h, rx: 6, fill: i === v.length - 1 ? "var(--tc-accent)" : "var(--tc-fill-3)" });
      const title = svgEl("title", {}); title.textContent = `${labels[i] || i + 1}: ${x}`; rect.append(title);
      const t = svgEl("text", { x: r(i * step + step / 2), y: H + 15, "text-anchor": "middle", "font-size": 12, fill: "var(--tc-text-4)" }); t.textContent = labels[i] || "";
      svg.append(rect, t);
    });
    box.replaceChildren(svg);
  }
  $$("[data-spark]").forEach(spark); $$("[data-candles]").forEach(candles); $$("[data-bars]").forEach(bars);

  function toast(message) {
    let host = document.querySelector(".tc-toasts");
    if (!host) { host = document.createElement("div"); host.className = "tc-toasts"; host.setAttribute("role", "status"); (root || document.body).append(host); }
    const node = document.createElement("div"); node.className = "tc-toast"; node.textContent = message; host.append(node);
    setTimeout(() => node.remove(), 3000);
  }
  window.ivToast = toast;

  const stateAttr = (el) => el.getAttribute("role") === "tab" ? "aria-selected" : el.matches("a") ? "aria-current" : "aria-pressed";
  function select(group, item) {
    if (group.matches(".tc-pagination")) {
      if (!/^\d+$/.test(item.textContent.trim())) return;
      $$(":scope > button", group).forEach((b) => (b === item ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
      const numbers = $$(":scope > button", group).filter((b) => /^\d+$/.test(b.textContent.trim()));
      group.firstElementChild.disabled = item === numbers[0];
      group.lastElementChild.disabled = item === numbers[numbers.length - 1];
      return;
    }
    $$(":scope > button, :scope > a, :scope > [role=tab]", group).forEach((b) => {
      const on = b === item, attr = stateAttr(b);
      if (attr === "aria-current") on ? b.setAttribute(attr, "page") : b.removeAttribute(attr); else b.setAttribute(attr, on);
      const panel = b.dataset.panel && document.getElementById(b.dataset.panel);
      if (panel) panel.hidden = !on;
    });
  }
  const openDialog = (id) => { const d = document.getElementById(id); if (d && !d.open) d.showModal(); };

  document.addEventListener("click", (e) => {
    if (e.target.matches("dialog.tc-dialog")) { const b = e.target.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) e.target.close(); return; }
    const t = e.target.closest("button, a");
    if (!t) return;
    if (t.matches("[data-theme-toggle]")) root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    if (t.matches("[data-toggle]")) t.setAttribute("aria-pressed", t.getAttribute("aria-pressed") !== "true");
    const group = t.parentElement?.closest("[data-group]");
    if (group && t.parentElement === group) select(group, t);
    if (t.dataset.open) openDialog(t.dataset.open);
    if (t.matches("[data-close]")) t.closest("dialog").close();
    if (t.dataset.toast) toast(t.dataset.toast);
    if (t.matches("[data-tree-toggle]")) { const sub = t.closest(".tc-tree__row")?.nextElementSibling; if (sub) { const open = t.closest(".tc-tree__row").getAttribute("aria-expanded") !== "true"; t.closest(".tc-tree__row").setAttribute("aria-expanded", open); sub.hidden = !open; } }
    if (t.matches("[data-copy]")) { const code = t.closest(".tc-code")?.querySelector("code"); if (code) { navigator.clipboard?.writeText(code.textContent); toast("복사했어요"); } }
    if (t.closest(".tc-menu") && !t.matches("[aria-haspopup]")) t.closest(".tc-menu").hidePopover?.();
    const th = t.matches(".tc-table__sort") && t.closest("th");
    if (th) {
      const table = th.closest("table"), i = th.cellIndex, desc = th.getAttribute("aria-sort") !== "descending";
      $$("th[aria-sort]", table).forEach((h) => h.removeAttribute("aria-sort"));
      th.setAttribute("aria-sort", desc ? "descending" : "ascending");
      const value = (tr) => { const s = tr.cells[i].dataset.value ?? tr.cells[i].textContent.trim(); const n = parseFloat(s.replace(/[^\d.-]/g, "")); return Number.isNaN(n) ? s : n; };
      const body = table.tBodies[0];
      [...body.rows].sort((a, b) => (value(a) > value(b) ? 1 : value(a) < value(b) ? -1 : 0) * (desc ? -1 : 1)).forEach((row) => body.append(row));
    }
  });

  document.addEventListener("change", (e) => {
    const table = e.target.closest("table");
    if (!table || !e.target.matches("[data-select-all], [data-row-check]")) return;
    const boxes = $$("[data-row-check]", table);
    if (e.target.matches("[data-select-all]")) boxes.forEach((b) => (b.checked = e.target.checked));
    boxes.forEach((b) => b.closest("tr").setAttribute("aria-selected", b.checked));
    const n = boxes.filter((b) => b.checked).length, all = table.querySelector("[data-select-all]");
    all.checked = n === boxes.length; all.indeterminate = n > 0 && n < boxes.length;
    $$("[data-selected-count]").forEach((el) => (el.textContent = n));
    $$("[data-needs-selection]").forEach((el) => (el.disabled = n === 0));
  });

  /* popover menus: place under the button that opened them */
  $$(".tc-menu[popover]").forEach((menu) => menu.addEventListener("toggle", (e) => {
    if (e.newState !== "open") return;
    const by = document.querySelector(`[popovertarget="${menu.id}"]`).getBoundingClientRect(), m = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(by.left, innerWidth - m.width - 8))}px`;
    menu.style.top = `${by.bottom + m.height + 8 > innerHeight ? by.top - m.height - 4 : by.bottom + 4}px`;
    menu.querySelector("button, a")?.focus();
  }));

  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && document.getElementById("tc-search")) { e.preventDefault(); openDialog("tc-search"); }
    const box = e.target.closest?.("[data-group], .tc-menu");
    if (!box) return;
    const vertical = box.matches(".tc-menu, .tc-tree");
    const prev = vertical ? "ArrowUp" : "ArrowLeft", next = vertical ? "ArrowDown" : "ArrowRight";
    if (e.key !== prev && e.key !== next) return;
    const items = $$("button:not(:disabled), a", box), i = items.indexOf(e.target);
    const to = items[(i + (e.key === next ? 1 : -1) + items.length) % items.length];
    e.preventDefault(); to.focus();
    if (to.getAttribute("role") === "tab") select(box, to);
  });

  $$("[data-preview]").forEach((row) => {
    const show = () => {
      $$("[data-preview]").forEach((x) => (x.dataset.active = x === row));
      const panel = document.querySelector("[data-preview-target]");
      if (!panel) return;
      for (const key in row.dataset) $$(`[data-field="${key}"]`, panel).forEach((f) => (f.textContent = row.dataset[key]));
      const chart = panel.querySelector("[data-candles]");
      if (chart) { chart.dataset.candles = row.dataset.preview; candles(chart); }
    };
    row.addEventListener("mouseenter", show); row.addEventListener("focusin", show);
    row.addEventListener("click", (e) => { if (!e.target.closest("a, button, input, label")) show(); });   // 터치와 클릭에서도 상세가 바뀐다
  });

  $$("[data-rotate]").forEach((box) => {
    let i = 0; const items = [...box.children];
    items.forEach((x, n) => (x.hidden = n !== 0));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setInterval(() => { if (box.matches(":hover, :focus-within")) return; items[i].hidden = true; i = (i + 1) % items.length; items[i].hidden = false; }, Number(box.dataset.rotate));
  });
  $$("[data-toc]").forEach((toc) => {
    const links = $$("a[href^='#']", toc), heads = links.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
    if (!heads.length) return;
    const scroller = heads[0].closest(".tc-surface__scroll") || null;
    const io = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) links.forEach((a) => (a.getAttribute("href") === "#" + vis.target.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    }, { root: scroller, rootMargin: "0px 0px -70% 0px" });
    heads.forEach((h) => io.observe(h));
  });
  // 채팅 위젯: [data-chat-toggle] 버튼이 .tc-chat을 열고 닫는다. [data-chat-tab="id"]가 [data-chat-pane="id"]를 보인다.
  document.addEventListener("click", (e) => {
    const fab = e.target.closest("[data-chat-toggle]"), tab = e.target.closest("[data-chat-tab]");
    if (fab) { const chat = document.querySelector(".tc-chat"); const open = chat.hidden; chat.hidden = !open; fab.setAttribute("aria-expanded", open); }
    if (tab) {
      const box = tab.closest(".tc-chat");
      $$("[data-chat-tab]", box).forEach((b) => b.setAttribute("aria-selected", b === tab));
      $$("[data-chat-pane]", box).forEach((p) => (p.hidden = p.dataset.chatPane !== tab.dataset.chatTab));
    }
  });
  // 글자 수: .tc-inputcount > input[maxlength] + output
  $$(".tc-inputcount").forEach((box) => {
    const input = box.querySelector("input"), out = box.querySelector("output");
    const sync = () => (out.textContent = `${input.value.length}/${input.maxLength}`);
    input.addEventListener("input", sync); sync();
  });
  // 폼 검증: form[data-validate] 안의 [data-submit]은 필수 값이 모두 차야 켜진다. 보내기는 하지 않고 대화상자만 닫는다.
  $$("form[data-validate]").forEach((form) => {
    const submit = form.closest("dialog")?.querySelector("[data-submit]") || form.querySelector("[data-submit]");
    if (!submit) return;
    const sync = () => (submit.disabled = !form.checkValidity());
    form.addEventListener("input", sync); form.addEventListener("change", sync); sync();
  });
})();
