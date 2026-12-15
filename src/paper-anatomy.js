// Graphite Paper 기출분석: 잘 쓴 논문을 섹션마다 해체해 논문 쓰는 법을 배우게 한다.
// 1) 오른쪽 사이드 뷰 "분석" 탭: 문장마다 역할 색(배경·공백·목적·방법·결과·의의), 6부분 구조 카드,
//    파트별 해설·대표 표현·문장 틀. 문장을 누르면 PDF의 그 자리로 가고, PDF 위에도 역할 색을 칠할 수 있다.
// 2) 기출 노트(넓은 화면): 여러 논문의 분석을 모아 구조를 비교하고, 표현·문장 틀을 모으고, AI로 공통점을 정리한다.
// paper.js 다음에 읽힌다. paper.js의 전역(P, pdfView, rside, ask, openPaper …)을 그대로 쓴다.
"use strict";

const ROLES = [
  { id: "background", name: "연구 배경", short: "배경", q: "왜 중요한 연구인가?" },
  { id: "gap", name: "연구 공백", short: "공백", q: "기존 연구의 한계는?" },
  { id: "aim", name: "연구 목적", short: "목적", q: "무엇을 해결하려는가?" },
  { id: "method", name: "연구 방법", short: "방법", q: "어떻게 연구했는가?" },
  { id: "result", name: "핵심 결과", short: "결과", q: "무엇을 발견했는가?" },
  { id: "implication", name: "연구 의의", short: "의의", q: "어떤 가치를 가지는가?" },
];
const ROLE_OTHER = { id: "other", name: "기타", short: "기타", q: "역할이 없는 문장" };
const roleOf = (id) => ROLES.find((r) => r.id === id) ?? ROLE_OTHER;
const roleNum = (id) => ROLES.findIndex((r) => r.id === id) + 1;
const CIRCLED = ["", "①", "②", "③", "④", "⑤", "⑥"];
const CONF_TEXT = { high: "확신 높음", mid: "확신 중간", low: "애매함" };
const KIND_TEXT = { abstract: "Abstract", introduction: "Introduction", body: "본문" };

/** 문장 틀의 [자리]를 칠한다 */
const templateHtml = (t) => esc(t).replace(/\[([^\]]+)\]/g, '<span class="an-slot">$1</span>');

/** 문장 번호(`문단:문장`) → 원문 문장 (수식 자리 그대로) */
function anSentence(key) {
  const hit = sentenceUnit(key);
  return hit?.unit.sentences?.[hit.idx] ?? "";
}

function sectionLabel(s) {
  if (s.key === "front") return "제목 앞 본문 (초록)";
  const t = s.title.replace(/\s+/g, " ").trim();
  return t.length > 42 ? `${t.slice(0, 40)}…` : t;
}

const ANALYZABLE = new Set(["abstract", "introduction", "body"]);

// ───────────────────────── 분석 탭 ─────────────────────────

const anView = {
  docId: null,
  docRef: null,
  lang: null,
  ov: null,              // anatomy_overview
  key: null,             // 고른 섹션
  running: null,         // { docId, key, done, total }
  error: null,
  sel: null,             // 고른 문장
  loading: false,
  seq: 0,
  paint: store.get("paper.anPaint", false),
  pendingSent: null,     // 기출 노트에서 연 문장: PDF 문장 자리가 준비되면 간다

  get section() { return this.ov?.sections.find((s) => s.key === this.key) ?? null; },
  get analysis() { return (this.key && this.ov?.saved[this.key]) || null; },

  /** 논문·언어가 바뀌면 다시 읽는다 (탭이 열려 있을 때만 바로) */
  docChanged() {
    const doc = isPaper() ? P.doc : null;
    if (doc === this.docRef && P.lang === this.lang) return;
    this.docRef = doc;
    this.docId = doc?.id ?? null;
    this.lang = P.lang;
    this.ov = null; this.key = null; this.error = null; this.sel = null;
    this.clearPaint();
    if (rside.isOpen("an")) this.load();
    else this.render();
  },
  show() {
    if ((isPaper() ? P.doc : null) !== this.docRef || P.lang !== this.lang) return this.docChanged();
    if (isPaper() && !this.ov && !this.loading) return this.load();
    this.render();
  },
  async load() {
    if (!isPaper()) return this.render();
    const seq = ++this.seq, docId = P.doc.id;
    this.loading = true;
    this.render();
    try {
      const ov = await invoke("anatomy_overview", { docId, lang: P.lang });
      if (seq !== this.seq) return;
      this.ov = ov;
      const want = store.get(`paper.anSec.${docId}`, null);
      const ok = (k) => ov.sections.some((s) => s.key === k && ANALYZABLE.has(s.kind));
      this.key = ok(want) ? want : ov.defaultKey;
      this.error = null;
    } catch (e) {
      if (seq !== this.seq) return;
      this.error = koText(e);
    } finally {
      if (seq === this.seq) this.loading = false;
    }
    this.render();
    this.paintPdf();
    // 분석은 '분석하기'를 누르거나 요청할 때만 한다. 탭을 열었다고 저절로 시작하지 않는다.
  },
  pick(key) {
    this.key = key;
    this.sel = null;
    this.error = null;
    store.set(`paper.anSec.${this.docId}`, key);
    this.render();
    $("an-scroll").scrollTop = 0;
  },
  async run() {
    if (!isPaper() || !this.key || this.running) return;
    if (P.llm?.problem) { modelDialog.show(); return; }
    const docId = this.docId, key = this.key, lang = P.lang;
    this.running = { docId, key, done: 0, total: 0 };
    this.error = null;
    this.sel = null;
    this.render();
    const ch = new T.core.Channel();
    ch.onmessage = (m) => {
      const d = m?.data ?? m;
      if (this.running?.key === key && d?.type === "step") {
        Object.assign(this.running, { done: d.done, total: d.total });
        if (this.docId === docId) this.render();
      }
    };
    try {
      const made = await invoke("anatomy_analyze", { docId, section: key, lang, onEvent: ch });
      if (this.docId === docId && this.ov && this.lang === lang) {
        this.ov.saved[key] = made;
        notes.stale = true;
      }
    } catch (e) {
      const msg = koText(e);
      if (this.docId === docId && !/^Canceled$|^멈/.test(String(e))) this.error = msg;
    } finally {
      this.running = null;
    }
    if (this.docId === docId) { this.render(); this.paintPdf(); }
  },
  cancel() {
    if (this.running) invoke("anatomy_cancel", { docId: this.running.docId }).catch(() => {});
  },

  // ── 그리기 ──
  renderLegend() {
    $("an-legend").hidden = !isPaper();
    const a = this.analysis;
    const count = (id) => a ? a.tags.filter((t) => t.role === id).length : 0;
    $("an-legend").innerHTML = `<div class="an-legend__grid">${ROLES.map((r, i) =>
      `<div class="an-lg r-${r.id}"><span class="an-lg__dot"></span><span class="an-lg__n">${CIRCLED[i + 1]}</span>` +
      `<span class="an-lg__txt"><b>${r.name}</b><small>${r.q}</small></span>${a ? `<em>${count(r.id)}</em>` : ""}</div>`).join("")}</div>` +
      `<p class="an-legend__hint"><span class="an-hint-sub">밑줄</span> 겸하는 역할 · <span class="an-hint-low">점선<sup>?</sup></span> 애매한 문장</p>`;
  },
  renderBar() {
    const sel = $("an-section"), run = $("an-run");
    const on = isPaper() && !!this.ov;
    $("rs-an").classList.toggle("is-off", !isPaper());
    sel.disabled = !on || !!this.running;
    sel.replaceChildren(...(this.ov?.sections ?? []).filter((s) => s.kind !== "meta").map((s) => {
      const ok = ANALYZABLE.has(s.kind);
      const o = new Option(`${this.ov.saved[s.key] ? "✓ " : ""}${sectionLabel(s)}${ok ? "" : " · 준비 중"}`, s.key);
      o.disabled = !ok;
      return o;
    }));
    if (this.key) sel.value = this.key;
    run.hidden = !on || !this.section;
    run.textContent = this.running ? "멈추기" : this.analysis ? "다시 분석" : "분석하기";
    run.className = `t-btn t-btn--xs ${this.running || this.analysis ? "t-btn--grey" : "t-btn--primary"}`;
    const paint = $("an-paint");
    paint.setAttribute("aria-pressed", String(this.paint));
    paint.disabled = !on;
  },
  render() {
    this.renderBar();
    this.renderLegend();
    const body = $("an-body");
    if (!this.analysis) $("an-detail").hidden = true;
    if (!isPaper()) {
      body.innerHTML = `<div class="an-empty"><p>논문을 열면 문장마다 역할을 나눠 해체해 볼 수 있어요.</p><p class="an-tip">초록과 서론을 배경 · 공백 · 목적 · 방법 · 결과 · 의의로 나누고, 표현과 문장 틀을 기출 노트에 모아요.</p></div>`;
      return;
    }
    if (this.loading && !this.ov) { body.innerHTML = `<div class="an-wait">${spinner()}<span>불러오는 중…</span></div>`; return; }
    if (!this.ov) { body.innerHTML = this.error ? `<div class="t-callout t-callout--danger"><div class="t-callout__body">${esc(this.error)}</div></div>` : ""; return; }
    const s = this.section;
    if (!s) {
      body.innerHTML = `<div class="an-empty"><p>분석할 초록이나 서론을 찾지 못했어요.</p><p class="an-tip">위에서 섹션을 직접 골라 주세요. 지금은 초록·서론과 이름 없는 본문 섹션을 분석할 수 있어요.</p></div>`;
      return;
    }
    const a = this.analysis;
    const run = this.running && this.running.docId === this.docId && this.running.key === s.key ? this.running : null;
    let html = "";
    if (run) {
      const tagging = !run.total || run.done < run.total - 1;
      const pct = run.total ? Math.round(((run.done + 0.5) / run.total) * 100) : 5;
      html += `<div class="an-progress">${spinner()}<div><b>${tagging ? "문장마다 역할을 나누는 중" : "파트별 해설과 문장 틀을 쓰는 중"}</b>` +
        `<span class="tr-progress__bar"><i style="width:${pct}%"></i></span><small>${s.sentences}문장 · 1분쯤 걸려요</small></div></div>`;
    } else if (this.error) {
      html += `<div class="t-callout t-callout--danger an-err"><div class="t-callout__body">${esc(this.error)}</div></div>`;
    }
    if (!a) {
      if (!run) html += `<div class="an-intro"><p><b>${esc(sectionLabel(s))}</b>의 ${s.sentences}문장을 역할별로 해체해요.</p><p class="an-tip">문장 역할 · 6부분 구조 · 파트별 해설 · 대표 표현과 문장 틀을 만들어요. 1분쯤 걸려요.</p><button class="t-btn t-btn--sm t-btn--primary" type="button" data-act="run">분석하기</button></div>`;
      html += `<div class="an-text is-plain">${this.textHtml(s, null)}</div>`;
      body.innerHTML = html;
      renderMathIn(body);
      return;
    }
    if (a.flow) html += `<div class="an-flow"><span>흐름</span><p>${esc(a.flow)}</p></div>`;
    if (a.truncated) html += `<p class="an-note">문장이 많아 앞의 ${this.ov.maxSentences}문장까지만 분석했어요.</p>`;
    html += `<div class="an-text">${this.textHtml(s, a)}</div>`;
    html += this.cardsHtml(a);
    html += a.parts.map((p) => this.partHtml(p)).join("");
    html += `<div class="an-foot"><p>대표 표현과 문장 틀은 기출 노트에 쌓여요. 여러 논문을 분석하면 공통점을 모아 볼 수 있어요.</p><button class="t-btn t-btn--sm t-btn--grey" type="button" data-act="notes">기출 노트 열기</button></div>`;
    body.innerHTML = html;
    renderMathIn(body);
    if (this.sel) this.showDetail(this.sel, false);
    else $("an-detail").hidden = true;
  },
  /** 섹션 원문: 문단마다, 문장마다 역할 색 */
  textHtml(s, a) {
    const tags = new Map((a?.tags ?? []).map((t) => [t.key, t]));
    const units = new Map();
    for (const b of P.doc.blocks) if (b.kind === "para") units.set(b.unit.id, b.unit);
    return s.unitIds.map((id) => {
      const u = units.get(id);
      if (!u) return "";
      const sents = u.sentences.map((txt, i) => {
        const key = `${id}:${i}`;
        const t = tags.get(key);
        if (!t) return `<span class="an-s${a ? " is-none" : ""}" data-s="${key}">${paperInline(txt, P.doc.math)}</span>`;
        const cls = [`an-s`, `r-${t.role}`, t.sub ? `has-sub sub-${t.sub}` : "", t.conf === "low" ? "is-low" : ""].filter(Boolean).join(" ");
        return `<span class="${cls}" data-s="${key}">${paperInline(txt, P.doc.math)}${t.conf === "low" ? '<sup class="an-q">?</sup>' : ""}</span>`;
      }).join(" ");
      return `<p class="an-p" data-u="${id}" lang="en">${sents}</p>`;
    }).join("");
  },
  cardsHtml(a) {
    const by = new Map(a.parts.map((p) => [p.role, p]));
    return `<h3 class="an-h">6부분 구조 요약</h3><div class="an-cards">${ROLES.map((r, i) => {
      const p = by.get(r.id);
      return `<button type="button" class="an-card r-${r.id}${p ? "" : " is-none"}" data-part="${r.id}"${p ? "" : " disabled"}>` +
        `<span class="an-card__head"><span class="an-dot"></span>${r.name}</span>` +
        `<span class="an-card__sum">${p ? esc(p.summary) : "이 섹션에는 없어요"}</span></button>`;
    }).join("")}</div>`;
  },
  partHtml(p) {
    const r = roleOf(p.role);
    const exprs = p.expressions.map((e, i) =>
      `<button type="button" class="an-expr" data-k="${esc(p.expressionKeys?.[i] ?? "")}" lang="en">${esc(e)}</button>`).join("");
    const tpls = p.templates.map((t) =>
      `<div class="an-tpl"><p lang="en">${templateHtml(t)}</p><button type="button" class="t-iconbtn t-iconbtn--sm" data-copy="${esc(t)}" title="문장 틀 복사" aria-label="문장 틀 복사">${ico("copy")}</button></div>`).join("");
    return `<section class="an-part r-${p.role}" id="an-part-${p.role}">` +
      `<header><span class="an-part__dot"></span><b>${r.name}</b><small>${r.q}</small></header>` +
      (p.commentary ? `<p class="an-part__c">${esc(p.commentary)}</p>` : "") +
      (exprs ? `<div class="an-sub">대표 표현</div><div class="an-exprs">${exprs}</div>` : "") +
      (tpls ? `<div class="an-sub">문장 틀</div>${tpls}` : "") +
      `</section>`;
  },
  /** 고른 문장의 역할·근거·담기 카드 (탭 아래쪽에 고정) */
  showDetail(key, reveal = true) {
    const body = $("an-body"), card = $("an-detail");
    body.querySelectorAll(".an-s.is-sel").forEach((el) => el.classList.remove("is-sel"));
    const el = body.querySelector(`.an-s[data-s="${CSS.escape(key)}"]`);
    const t = this.analysis?.tags.find((x) => x.key === key);
    if (!el || !t) return this.hideDetail();
    this.sel = key;
    el.classList.add("is-sel");
    const r = roleOf(t.role), sub = t.sub ? roleOf(t.sub) : null;
    card.className = `an-detail r-${t.role}`;
    card.innerHTML =
      `<div class="an-detail__chips"><span class="an-chip r-${t.role}">${r.name}</span>` +
      (sub ? `<span class="an-chip an-chip--sub r-${sub.id}">겸함 · ${sub.name}</span>` : "") +
      `<span class="an-conf an-conf--${t.conf}">${CONF_TEXT[t.conf] ?? ""}</span>` +
      `<button class="t-iconbtn t-iconbtn--sm an-detail__x" type="button" data-act="close" aria-label="닫기">${ico("close")}</button></div>` +
      (t.why ? `<p class="an-detail__why">${esc(t.why)}</p>` : "") +
      `<div class="an-detail__acts"><button class="t-btn t-btn--xs t-btn--grey" type="button" data-act="pick">노트에 담기</button></div>`;
    card.hidden = false;
    if (reveal) {
      const box = $("an-scroll").getBoundingClientRect(), rr = el.getBoundingClientRect();
      if (rr.top < box.top + 140 || rr.bottom > box.bottom - 40) $("an-scroll").scrollTop += rr.top - box.top - box.height * 0.35;
    }
  },
  hideDetail() {
    this.sel = null;
    $("an-detail").hidden = true;
    $("an-body").querySelectorAll(".an-s.is-sel").forEach((el) => el.classList.remove("is-sel"));
  },
  /** PDF에서 누른 문장이 지금 분석한 섹션에 있으면 그 문장을 고른다 */
  showSent(key) {
    if (!rside.isOpen("an") || !this.analysis?.tags.some((t) => t.key === key)) return;
    this.showDetail(key);
  },
  async pickSentence(key) {
    const t = this.analysis?.tags.find((x) => x.key === key);
    if (!t) return;
    try {
      await invoke("notebook_add_pick", { pick: {
        id: "", paperId: this.docId, paperTitle: P.doc.title, kind: this.section?.kind ?? "body",
        key, role: t.role, text: sentenceText(key) || anSentence(key), addedAt: 0,
      } });
      notes.stale = true;
      toast("기출 노트에 담았어요");
    } catch (e) { toast(koText(e)); }
  },

  // ── PDF 위 역할 색 ──
  clearPaint() { document.querySelectorAll("#content .pdf-role").forEach((el) => el.remove()); },
  paintPdf() {
    this.clearPaint();
    if (!this.paint || !this.ov || !isPaper() || P.doc?.id !== this.docId || !pdfView.active() || !pdfView.sents) return;
    for (const a of Object.values(this.ov.saved)) {
      for (const t of a.tags) {
        if (t.role === "other") continue;
        const s = pdfView.sents.get(t.key);
        if (!s) continue;
        for (const b of s.boxes) {
          const el = document.createElement("div");
          el.className = `pdf-role r-${t.role}${t.conf === "low" ? " is-low" : ""}`;
          el.style.left = `calc(var(--scale-factor) * ${b.x - 1.5}px)`;
          el.style.top = `calc(var(--scale-factor) * ${b.y}px)`;
          el.style.width = `calc(var(--scale-factor) * ${b.w + 3}px)`;
          el.style.height = `calc(var(--scale-factor) * ${b.h}px)`;
          pdfView.pages[b.p]?.box.appendChild(el);
        }
      }
    }
  },
  /** PDF 문장 자리가 준비됐을 때 (paper.js의 settle이 부른다) */
  afterSettle() {
    this.paintPdf();
    // 첫 화면에서는 문장 자리가 잡힌 뒤에도 쪽을 다시 그리느라 칠이 빠질 수 있어 한 번 더 칠한다
    clearTimeout(this.repaint);
    this.repaint = setTimeout(() => this.paintPdf(), 900);
    if (this.pendingSent && P.doc?.id === this.pendingSent.docId) {
      const key = this.pendingSent.key;
      this.pendingSent = null;
      pdfView.gotoSent(key);
    }
  },
};

$("an-section").addEventListener("change", (e) => anView.pick(e.target.value));
$("an-run").addEventListener("click", () => (anView.running ? anView.cancel() : anView.run()));
$("an-paint").addEventListener("click", () => {
  anView.paint = !anView.paint;
  store.set("paper.anPaint", anView.paint);
  anView.renderBar();
  anView.paintPdf();
  if (anView.paint && !Object.keys(anView.ov?.saved ?? {}).length) toast("분석한 섹션이 생기면 PDF에도 칠해요");
});
$("an-body").addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (act === "run") return anView.run();
  if (act === "notes") { setView("notes"); return notes.load(); }
  const copy = e.target.closest("[data-copy]");
  if (copy) {
    navigator.clipboard?.writeText(copy.dataset.copy).then(() => toast("문장 틀을 복사했어요"), () => toast("복사하지 못했어요"));
    return;
  }
  const card = e.target.closest(".an-card[data-part]");
  if (card) { $(`an-part-${card.dataset.part}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  const expr = e.target.closest(".an-expr[data-k]");
  if (expr?.dataset.k) {
    anView.showDetail(expr.dataset.k);
    if (pdfView.active()) pdfView.gotoSent(expr.dataset.k);
    return;
  }
  if (getSelection()?.toString()) return;
  const s = e.target.closest(".an-s[data-s]");
  if (!s) return;
  if (pdfView.active()) pdfView.gotoSent(s.dataset.s);
  if (anView.analysis) anView.showDetail(s.dataset.s, false);
});
$("an-detail").addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (act === "pick") anView.pickSentence(anView.sel);
  if (act === "close") anView.hideDetail();
});
$("an-body").addEventListener("mouseover", (e) => {
  const s = e.target.closest?.(".an-s[data-s]");
  if (pdfView.active()) pdfView.mark(s?.dataset.s ?? null, "hover");
});
$("an-body").addEventListener("mouseleave", () => pdfView.active() && pdfView.mark(null, "hover"));

// ───────────────────────── 기출 노트 ─────────────────────────

const shortTitle = (t) => {
  const s = String(t ?? "").replace(/\s+/g, " ").trim();
  return s.length > 34 ? `${s.slice(0, 32)}…` : s;
};
const normExpr = (e) => e.toLowerCase().replace(/[“”"'.,;:]/g, "").replace(/\s+/g, " ").trim();

/** 태그를 같은 역할끼리 이어 붙인 순서 (기타 제외): ["background", "gap", …] */
function roleRuns(tags) {
  const out = [];
  for (const t of tags) if (t.role !== "other" && out[out.length - 1] !== t.role) out.push(t.role);
  return out;
}

const notes = {
  data: null,
  stale: true,
  loading: false,
  kind: store.get("paper.nbKind", "abstract"),
  folder: "",
  role: "background",
  insight: null,        // { text, error } 만드는 중인 공통점 분석
  seq: 0,

  async load() {
    const seq = ++this.seq;
    this.loading = true;
    if (!this.data) this.render();
    try {
      this.data = await invoke("notebook_overview", { lang: P.lang });
      this.stale = false;
    } catch (e) {
      if (seq === this.seq) toast(koText(e));
    } finally {
      if (seq === this.seq) this.loading = false;
    }
    if (seq === this.seq) this.render();
  },
  /** 지금 섹션 종류·폴더에 맞는 논문과 그 섹션 분석 */
  rows() {
    const folder = this.folder ? P.folders.find((f) => f.id === this.folder) : null;
    return (this.data?.papers ?? [])
      .filter((p) => !folder || folder.papers.includes(p.id))
      .map((p) => ({ paper: p, sec: p.sections.find((s) => s.kind === this.kind) }))
      .filter((r) => r.sec);
  },
  render() {
    $("nb-kind").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === this.kind)));
    const fsel = $("nb-folder");
    fsel.replaceChildren(new Option("서재 전체", ""), ...P.folders.map((f) => new Option(f.name, f.id)));
    fsel.value = this.folder;
    fsel.hidden = !P.folders.length;
    const body = $("nb-body"), lead = $("nb-lead");
    const busy = !!this.insight && !this.insight.done;
    $("nb-insight-btn").textContent = busy ? "비교하는 중…" : "공통점 찾기";
    if (!this.data) { lead.textContent = ""; body.innerHTML = `<div class="nb-skel"></div><div class="nb-skel nb-skel--tall"></div>`; return; }
    const rows = this.rows();
    const kindName = KIND_TEXT[this.kind];
    if (!rows.length) {
      lead.textContent = `${kindName}을(를) 해체한 논문이 쌓이면 공통 흐름과 표현이 여기에 보여요.`;
      body.innerHTML = `<section class="nb-card nb-empty"><span class="nb-empty__icon">${ico("doc")}</span>` +
        `<p class="nb-empty__title">아직 ${kindName}을(를) 분석한 논문이 없어요</p>` +
        `<p class="nb-empty__desc">논문을 열고 오른쪽 사이드 뷰의 분석 탭에서 해체해 보세요. 분석할 때마다 이 화면이 채워져요.</p></section>`;
      return;
    }
    const st = this.stats(rows);
    lead.textContent = st.lead;
    body.innerHTML = this.kpisHtml(rows, st) +
      `<div class="nb-row">${this.structureHtml(rows, st)}${this.partsHtml(rows, st)}</div>` +
      this.bankHtml(rows) + this.insightHtml(rows);
    body.querySelectorAll(".nb-ins__md[data-i]").forEach((el) => {
      const ins = this.data.insights.find((i) => i.id === el.dataset.i);
      if (ins) ask.markdown(ins.text, el);
    });
    if (this.insight?.text) ask.markdown(this.insight.text, body.querySelector(".nb-ins__live"));
  },
  /** 흔한 흐름, 파트별 사용, 길이 */
  stats(rows) {
    const n = rows.length;
    const seqCount = new Map();
    for (const { sec } of rows) {
      const k = roleRuns(sec.tags).join(">");
      if (k) seqCount.set(k, (seqCount.get(k) ?? 0) + 1);
    }
    const [topSeq, topN] = [...seqCount.entries()].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
    const parts = ROLES.map((r) => {
      const counts = rows.map(({ sec }) => sec.tags.filter((t) => t.role === r.id).length);
      const used = counts.filter((c) => c > 0);
      return { role: r, used: used.length, avg: used.length ? used.reduce((a, b) => a + b, 0) / used.length : 0 };
    });
    const lens = rows.map(({ sec }) => sec.tags.length);
    const seqText = topSeq ? topSeq.split(">").map((r) => roleOf(r).short).join(" → ") : "";
    const rare = parts.filter((p) => p.used < n).sort((a, b) => a.used - b.used)[0];
    let lead = n === 1 ? `1편을 해체했어요. ${seqText} 순서로 썼어요.` : `${n}편 중 ${topN}편이 ${seqText} 순서예요.`;
    if (n > 1 && rare) lead += rare.used ? ` ${rare.role.short}을(를) 쓴 논문은 ${rare.used}편뿐이에요.` : ` ${rare.role.short}은(는) 아무도 쓰지 않았어요.`;
    return { n, topSeq, topN, seqText, parts, lens, avgLen: lens.reduce((a, b) => a + b, 0) / n, lead };
  },
  kpisHtml(rows, st) {
    let nExpr = 0, nTpl = 0;
    for (const { sec } of rows) for (const p of sec.parts) { nExpr += p.expressions.length; nTpl += p.templates.length; }
    const ids = new Set(rows.map((r) => r.paper.id));
    const nPick = (this.data.picks ?? []).filter((p) => p.kind === this.kind && ids.has(p.paperId)).length;
    const kpi = (icon, label, value, unit, sub) =>
      `<section class="nb-kpi"><span class="nb-kpi__icon">${icon}</span><div><p class="nb-kpi__label">${label}</p>` +
      `<p class="nb-kpi__value">${value}<small>${unit}</small></p><p class="nb-kpi__sub">${sub}</p></div></section>`;
    const fmt = (x) => (Math.round(x * 10) / 10).toLocaleString("ko-KR");
    return `<div class="nb-kpis">` +
      kpi(ico("doc"), "해체한 논문", rows.length, "편", KIND_TEXT[this.kind]) +
      kpi(ico("route"), "평균 길이", fmt(st.avgLen), "문장", st.lens.length > 1 ? `가장 짧은 ${Math.min(...st.lens)} · 긴 ${Math.max(...st.lens)}` : "한 편 기준") +
      kpi(ico("chat"), "모은 표현", nExpr, "개", `문장 틀 ${nTpl}개`) +
      kpi(ico("check"), "담은 문장", nPick, "개", "분석 탭에서 담아요") +
      `</div>`;
  },
  /** 논문마다 역할 막대. 칸에 올리면 머리 숫자가 그 칸 값으로 바뀐다 */
  structureHtml(rows, st) {
    const bars = rows.map(({ paper, sec }) => {
      const runs = [];
      for (const t of sec.tags) {
        const last = runs[runs.length - 1];
        if (last && last.role === t.role) last.n++;
        else runs.push({ role: t.role, n: 1, key: t.key });
      }
      const segs = runs.map((r, i) =>
        `<button type="button" class="nb-seg-i r-${r.role}" style="flex:${r.n}" data-open="${esc(paper.id)}" data-k="${esc(r.key)}" ` +
        `data-hl-label="${esc(shortTitle(paper.title))}" data-hl-value="${roleOf(r.role).name} ${r.n}문장" data-hl-sub="${i + 1}번째 덩어리 · 누르면 그 문장으로 가요" ` +
        `aria-label="${esc(roleOf(r.role).name)} ${r.n}문장">${r.n > 1 && sec.tags.length <= 24 ? `<span>${r.n}</span>` : ""}</button>`).join("");
      return `<div class="nb-srow"><button type="button" class="nb-srow__t" data-open="${esc(paper.id)}" title="${esc(paper.title)}" lang="en">${esc(paper.title)}</button>` +
        `<div class="nb-sbar">${segs}</div><span class="nb-srow__n">${sec.tags.length}문장</span></div>`;
    }).join("");
    const legend = ROLES.map((r) => `<span class="r-${r.id}"><i></i>${r.short}</span>`).join("");
    const value = st.n === 1 ? "1편" : `${st.topN}/${st.n}편`;
    return `<section class="nb-card nb-card--chart" aria-label="구조 지도" data-hl-home>` +
      `<div class="nb-card__head"><div class="nb-card__titles">` +
      `<p class="nb-card__label" data-hl="label">가장 흔한 흐름</p>` +
      `<p class="nb-card__value" data-hl="value">${value}</p>` +
      `<p class="nb-card__sub" data-hl="sub">${esc(st.seqText)}</p></div>` +
      `<div class="nb-legend" aria-label="역할 색">${legend}</div></div>` +
      `<div class="nb-srows">${bars}</div></section>`;
  },
  /** 파트마다 몇 편이 썼나 (트랙 막대) + 평균 문장 수 */
  partsHtml(rows, st) {
    const rare = [...st.parts].sort((a, b) => a.used - b.used)[0];
    const allUsed = rare.used === st.n;
    const list = st.parts.map((p) =>
      `<div class="nb-bl r-${p.role.id}"><span class="nb-bl__name"><i></i>${p.role.short}</span>` +
      `<span class="nb-bl__track"><b style="width:${Math.round((p.used / st.n) * 100)}%"></b></span>` +
      `<span class="nb-bl__val">${p.used}/${st.n}편</span><span class="nb-bl__avg">${p.used ? `${(Math.round(p.avg * 10) / 10)}문장` : "—"}</span></div>`).join("");
    return `<section class="nb-card nb-card--chart" aria-label="파트별 사용">` +
      `<div class="nb-card__head"><div class="nb-card__titles">` +
      `<p class="nb-card__label">${allUsed ? "파트별 사용" : "가장 자주 빠지는 파트"}</p>` +
      `<div class="nb-card__valuerow"><p class="nb-card__value">${allUsed ? "모두 씀" : rare.role.name}</p>` +
      (allUsed ? "" : `<span class="nb-chip nb-chip--down">${rare.used}/${st.n}편</span>`) + `</div>` +
      `<p class="nb-card__sub">막대는 그 파트를 쓴 논문 비율, 오른쪽은 평균 문장 수</p></div></div>` +
      `<div class="nb-bls">${list}</div></section>`;
  },
  /** 역할별 표현 모음: 대표 표현(여러 논문에 나온 것 먼저), 문장 틀, 담은 문장 */
  bankHtml(rows) {
    const counts = {};
    for (const r of ROLES) counts[r.id] = 0;
    const exprs = new Map(), tpls = [];
    for (const { paper, sec } of rows) {
      for (const p of sec.parts) {
        counts[p.role] = (counts[p.role] ?? 0) + p.expressions.length;
        if (p.role !== this.role) continue;
        p.expressions.forEach((e, i) => {
          const k = normExpr(e);
          const g = exprs.get(k) ?? { text: e, srcs: [] };
          if (!g.srcs.some((s) => s.id === paper.id)) g.srcs.push({ id: paper.id, title: paper.title, key: p.expressionKeys?.[i] ?? "" });
          exprs.set(k, g);
        });
        for (const t of p.templates) tpls.push({ text: t, id: paper.id, title: paper.title });
      }
    }
    const ids = new Set(rows.map((r) => r.paper.id));
    const picks = (this.data.picks ?? []).filter((p) => p.kind === this.kind && p.role === this.role && ids.has(p.paperId));
    const r = roleOf(this.role);
    const tabs = ROLES.map((x) =>
      `<button type="button" role="tab" class="nb-tab r-${x.id}" data-role="${x.id}" aria-selected="${x.id === this.role}"><i></i>${x.short}<em>${counts[x.id]}</em></button>`).join("");
    const src = (s) => `<button type="button" class="nb-src" data-open="${esc(s.id)}" data-k="${esc(s.key ?? "")}" title="${esc(s.title)}" lang="en">${esc(shortTitle(s.title))}</button>`;
    const list = [...exprs.values()].sort((a, b) => b.srcs.length - a.srcs.length);
    const exprHtml = list.length ? list.map((g) =>
      `<div class="nb-item"><p class="nb-item__t" lang="en">${esc(g.text)}</p><div class="nb-item__meta">` +
      `<span class="nb-chip ${g.srcs.length > 1 ? "nb-chip--up" : ""}">${g.srcs.length}편</span>${g.srcs.map(src).join("")}</div></div>`).join("")
      : `<p class="nb-none">이 파트에서 모은 표현이 아직 없어요</p>`;
    const tplHtml = tpls.length ? tpls.map((t) =>
      `<div class="nb-item nb-item--tpl"><p class="nb-item__t" lang="en">${templateHtml(t.text)}</p>` +
      `<div class="nb-item__meta">${src(t)}<button type="button" class="nb-iconbtn" data-copy="${esc(t.text)}" title="문장 틀 복사" aria-label="문장 틀 복사">${ico("copy")}</button></div></div>`).join("")
      : `<p class="nb-none">이 파트에서 모은 문장 틀이 아직 없어요</p>`;
    const pickHtml = picks.length ? `<p class="nb-col__label">담은 문장 ${picks.length}</p>` + picks.map((p) =>
      `<div class="nb-item"><p class="nb-item__t nb-item__t--quote r-${p.role}" lang="en"><span>${esc(p.text)}</span></p>` +
      `<div class="nb-item__meta">${src({ id: p.paperId, title: p.paperTitle, key: p.key })}<button type="button" class="nb-iconbtn" data-del="${esc(p.id)}" title="노트에서 빼기" aria-label="노트에서 빼기">${ico("trash")}</button></div></div>`).join("") : "";
    return `<section class="nb-card" aria-label="표현 모음">` +
      `<div class="nb-card__head"><div class="nb-card__titles"><p class="nb-card__label">표현 모음 · ${r.name}</p>` +
      `<p class="nb-card__value">${list.length}<small>개 표현</small> ${tpls.length}<small>개 틀</small></p>` +
      `<p class="nb-card__sub">${r.q} 여러 논문에서 쓴 표현이 위로 와요</p></div></div>` +
      `<div class="nb-tabs" role="tablist" aria-label="역할">${tabs}</div>` +
      `<div class="nb-cols"><div class="nb-col"><p class="nb-col__label">대표 표현</p>${exprHtml}</div>` +
      `<div class="nb-col"><p class="nb-col__label">문장 틀</p>${tplHtml}${pickHtml}</div></div></section>`;
  },
  insightHtml(rows) {
    const saved = (this.data.insights ?? []).filter((i) => i.kind === this.kind);
    const fmt = (ms) => new Date(ms).toLocaleDateString("ko-KR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
    const live = this.insight && !this.insight.done
      ? `<div class="nb-ins nb-ins--live">${this.insight.text ? "" : `<div class="an-wait">${spinner()}<span>${rows.length}편을 비교하는 중…</span></div>`}<div class="nb-ins__live answer"></div></div>`
      : this.insight?.error ? `<p class="nb-note nb-note--err">${esc(this.insight.error)}</p>` : "";
    const list = saved.map((i) =>
      `<article class="nb-ins"><header><b>${fmt(i.createdAt)}</b><span class="nb-chip">${i.paperIds.length}편 비교</span>` +
      `<button type="button" class="nb-iconbtn" data-del="${esc(i.id)}" title="지우기" aria-label="공통점 분석 지우기">${ico("trash")}</button></header>` +
      `<p class="nb-ins__papers" lang="en">${i.paperTitles.map((t) => esc(shortTitle(t))).join(" · ")}</p><div class="nb-ins__md answer" data-i="${esc(i.id)}"></div></article>`).join("");
    const empty = !live && !list
      ? `<p class="nb-none">${rows.length >= 2 ? "위의 공통점 찾기를 누르면 AI가 공통 전개, 자주 쓰는 표현, 다른 점, 내 글에 쓸 뼈대를 정리해요." : "같은 섹션을 2편 이상 분석하면 공통점을 찾을 수 있어요."}</p>` : "";
    return `<section class="nb-card" aria-label="공통점 분석">` +
      `<div class="nb-card__head"><div class="nb-card__titles"><p class="nb-card__label">공통점 분석</p>` +
      `<p class="nb-card__value">${saved.length}<small>번 정리</small></p>` +
      `<p class="nb-card__sub">${saved.length ? `마지막 ${fmt(saved[0].createdAt)}` : "아직 정리하지 않았어요"}</p></div></div>` +
      live + list + empty + `</section>`;
  },
  async makeInsight() {
    if (P.llm?.problem) { modelDialog.show(); return; }
    const rows = this.rows();
    if (this.insight && !this.insight.done) return;
    if (rows.length < 2) { toast(`${KIND_TEXT[this.kind]}을(를) 2편 이상 분석하면 공통점을 찾을 수 있어요`); return; }
    const kind = this.kind;
    this.insight = { text: "", done: false };
    this.render();
    const ch = new T.core.Channel();
    let pending = false;
    ch.onmessage = (e) => {
      const d = e?.data ?? e;
      if (d?.kind !== "delta" || !this.insight) return;
      this.insight.text += d.text;
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        const el = $("nb-body").querySelector(".nb-ins__live");
        if (el) { el.closest(".nb-ins").querySelector(".an-wait")?.remove(); ask.markdown(this.insight.text, el); }
      });
    };
    try {
      const made = await invoke("notebook_insight", { kind, paperIds: rows.map((r) => r.paper.id), lang: P.lang, onEvent: ch });
      this.data.insights.unshift(made);
      this.insight = null;
    } catch (e) {
      this.insight = { done: true, error: koText(e) };
    }
    this.render();
  },
  /** 논문을 열고 그 문장으로 간다 */
  async openAt(paperId, key) {
    anView.pendingSent = key ? { docId: paperId, key } : null;
    await openPaper(paperId);
    if (P.doc?.id !== paperId) return;
    rside.show("an");
    if (key && pdfView.sents?.has(key)) { anView.pendingSent = null; pdfView.gotoSent(key); }
  },
};

$("nb-kind").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-kind]");
  if (!b) return;
  notes.kind = b.dataset.kind;
  store.set("paper.nbKind", notes.kind);
  notes.insight = notes.insight?.done ? null : notes.insight;
  notes.render();
});
$("nb-folder").addEventListener("change", (e) => { notes.folder = e.target.value; notes.render(); });
$("nb-insight-btn").addEventListener("click", () => notes.makeInsight());
// 구조 막대 칸에 올리면 카드 머리 숫자가 그 칸 값으로 바뀐다
$("nb-body").addEventListener("mouseover", (e) => {
  const seg = e.target.closest?.("[data-hl-label]");
  const card = (seg ?? e.target).closest?.("[data-hl-home]");
  if (!card) return;
  card.querySelectorAll(".nb-seg-i.is-on").forEach((x) => x.classList.remove("is-on"));
  card.classList.toggle("is-hovering", !!seg);
  if (!card.dataset.home) card.dataset.home = JSON.stringify(["label", "value", "sub"].map((k) => card.querySelector(`[data-hl=${k}]`).textContent));
  const vals = seg ? [seg.dataset.hlLabel, seg.dataset.hlValue, seg.dataset.hlSub] : JSON.parse(card.dataset.home);
  ["label", "value", "sub"].forEach((k, i) => { card.querySelector(`[data-hl=${k}]`).textContent = vals[i]; });
  seg?.classList.add("is-on");
});
$("nb-body").addEventListener("mouseleave", () => {
  const card = $("nb-body").querySelector("[data-hl-home]");
  if (card?.dataset.home) {
    const vals = JSON.parse(card.dataset.home);
    ["label", "value", "sub"].forEach((k, i) => { card.querySelector(`[data-hl=${k}]`).textContent = vals[i]; });
    card.classList.remove("is-hovering");
    card.querySelectorAll(".nb-seg-i.is-on").forEach((x) => x.classList.remove("is-on"));
  }
});
$("nb-body").addEventListener("click", async (e) => {
  const role = e.target.closest(".nb-tab[data-role]");
  if (role) { notes.role = role.dataset.role; return notes.render(); }
  const copy = e.target.closest("[data-copy]");
  if (copy) return navigator.clipboard?.writeText(copy.dataset.copy).then(() => toast("문장 틀을 복사했어요"), () => toast("복사하지 못했어요"));
  const del = e.target.closest("[data-del]");
  if (del) {
    try {
      await invoke("notebook_remove", { id: del.dataset.del });
      notes.data.picks = notes.data.picks.filter((p) => p.id !== del.dataset.del);
      notes.data.insights = notes.data.insights.filter((i) => i.id !== del.dataset.del);
      notes.render();
    } catch (err) { toast(koText(err)); }
    return;
  }
  const open = e.target.closest("[data-open]");
  if (open) notes.openAt(open.dataset.open, open.dataset.k || null);
});

// 저장된 탭이 분석이면 처음부터 그린다
anView.render();
if (rside.isOpen("an")) anView.show();
