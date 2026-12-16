// Graphite Paper 그림 앨범: PDF에서 고른 그림·표·수식을 프로젝트별로 모아 두고,
// 제목·메모·AI 그림 설명을 함께 보관하고 언제든 클립보드 복사·PNG 저장·원본 이동할 수 있다.
// paper.js, paper-anatomy.js 다음에 읽힌다.
"use strict";

const ALBUM_KIND_KO = {
  figure: "그림",
  table: "표",
  equation: "수식",
  region: "영역",
};

const album = {
  data: null,           // { projects: [], items: [] }
  loading: false,
  project: store.get("paper.albumProject", "all"), // all | unassigned | <projId>
  folder: "",           // 서재 폴더 ID (빈 값이면 전체)
  paper: "",            // 논문 ID (빈 값이면 전체)
  kind: "all",          // all | figure | table | equation
  query: "",
  lastProject: store.get("paper.albumLastProj", ""),
  pendingTarget: null,  // { paperId, page, rect }

  // 모달 상태
  saveDraft: null,
  saveNewMode: false,
  detailId: null,
  detailNewMode: false,
  detailExpEditing: false,
  projMode: null,       // { mode: "create" | "rename", id?: string }

  async ensureLoaded() {
    if (this.data) return this.data;
    return this.load();
  },

  async load(force = false) {
    if (!T) {
      this.data = this.data ?? { projects: [], items: [] };
      this.render();
      return this.data;
    }
    if (this.loading && !force) return this.data;
    this.loading = true;
    if (!this.data) this.render();
    try {
      this.data = await invoke("figure_album_list");
    } catch (e) {
      toast(koText(e));
      this.data = this.data ?? { projects: [], items: [] };
    } finally {
      this.loading = false;
    }
    if (this.project !== "all" && this.project !== "unassigned") {
      if (!this.data.projects.some((p) => p.id === this.project)) {
        this.project = "all";
        store.set("paper.albumProject", "all");
      }
    }
    this.render();
    return this.data;
  },

  projectName(id) {
    if (!id) return "미분류";
    return this.data?.projects.find((p) => p.id === id)?.name ?? "미분류";
  },

  /** 서재 폴더 · 논문 · 종류 · 검색어 필터를 적용한 항목 (프로젝트 탭 카운트 계산용) */
  baseItems() {
    const all = this.data?.items ?? [];
    const folder = this.folder ? P.folders.find((f) => f.id === this.folder) : null;
    const q = this.query.trim().toLowerCase();
    return all.filter((it) => {
      if (folder && !folder.papers.includes(it.paperId)) return false;
      if (this.paper && it.paperId !== this.paper) return false;
      if (this.kind !== "all") {
        if (this.kind === "figure") {
          if (it.kind !== "figure" && it.kind !== "region") return false;
        } else if (it.kind !== this.kind) {
          return false;
        }
      }
      if (q) {
        const hay = `${it.title} ${it.note} ${it.paperTitle} ${it.caption} ${it.explanation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  },

  filteredItems() {
    const base = this.baseItems();
    if (this.project === "all") return base;
    if (this.project === "unassigned") return base.filter((it) => !it.projectId);
    return base.filter((it) => it.projectId === this.project);
  },

  /** 앨범에 Figure가 있는 논문 목록 */
  paperOptions() {
    const map = new Map();
    for (const it of this.data?.items ?? []) {
      if (!it.paperId) continue;
      const cur = map.get(it.paperId) ?? { id: it.paperId, title: it.paperTitle || it.paperId, count: 0 };
      cur.count++;
      map.set(it.paperId, cur);
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
  },

  render() {
    const body = $("al-body");
    const lead = $("al-lead");
    if (!body) return;

    // 종류 세그먼트
    $("al-kind").querySelectorAll("button").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.kind === this.kind)));

    // 서재 폴더 필터
    const fsel = $("al-folder");
    fsel.replaceChildren(new Option("서재 폴더 전체", ""), ...P.folders.map((f) => new Option(f.name, f.id)));
    if (this.folder && !P.folders.some((f) => f.id === this.folder)) this.folder = "";
    fsel.value = this.folder;
    fsel.hidden = !P.folders.length;

    // 논문 필터
    const psel = $("al-paper");
    const papers = this.paperOptions();
    const shortPaper = (t) => (t.length > 34 ? `${t.slice(0, 32)}…` : t);
    psel.replaceChildren(
      new Option("논문 전체", ""),
      ...papers.map((p) => new Option(`${shortPaper(p.title)} (${p.count})`, p.id)),
    );
    if (this.paper && !papers.some((p) => p.id === this.paper)) this.paper = "";
    psel.value = this.paper;
    psel.hidden = papers.length < 2;

    if (!this.data) {
      lead.textContent = "불러오는 중…";
      body.innerHTML = `<div class="nb-skel"></div><div class="nb-skel nb-skel--tall"></div>`;
      return;
    }

    const totalAll = this.data.items.length;
    const projCount = this.data.projects.length;
    const base = this.baseItems();
    const items = this.filteredItems();

    if (!totalAll) {
      lead.textContent = "PDF에서 그림·표·수식을 골라 프로젝트별로 모아 두고, 메모와 AI 설명을 함께 관리해요.";
    } else {
      const shownText = items.length === totalAll ? `총 ${totalAll}개` : `전체 ${totalAll}개 중 ${items.length}개 표시`;
      lead.textContent = `${shownText} · 프로젝트 ${projCount}개`;
    }

    // 프로젝트 탭 바
    const counts = new Map();
    let unassignedN = 0;
    for (const it of base) {
      if (it.projectId) counts.set(it.projectId, (counts.get(it.projectId) ?? 0) + 1);
      else unassignedN++;
    }
    const chips = [
      { id: "all", name: "전체", count: base.length },
      ...(projCount > 0 || unassignedN > 0 ? [{ id: "unassigned", name: "미분류", count: unassignedN }] : []),
      ...this.data.projects.map((p) => ({ id: p.id, name: p.name, count: counts.get(p.id) ?? 0 })),
    ];
    $("al-projects").innerHTML = chips.map((c) =>
      `<button type="button" role="tab" class="al-proj-chip" data-proj="${esc(c.id)}" aria-selected="${c.id === this.project}">` +
      `<span>${esc(c.name)}</span><em>${c.count}</em></button>`
    ).join("");

    const activeProj = this.data.projects.find((p) => p.id === this.project);
    $("al-proj-acts").hidden = !activeProj;

    if (!totalAll) {
      body.innerHTML =
        `<section class="nb-card nb-empty al-empty">` +
        `<span class="nb-empty__icon">${ico("image")}</span>` +
        `<p class="nb-empty__title">아직 앨범에 담은 그림이 없어요</p>` +
        `<p class="nb-empty__desc">논문 PDF에서 그림·표·수식 위에 마우스를 올리거나 영역을 드래그한 뒤, 북마크 버튼으로 앨범에 담아 보세요.</p>` +
        `</section>`;
      return;
    }

    if (!items.length) {
      body.innerHTML =
        `<section class="nb-card nb-empty al-empty">` +
        `<span class="nb-empty__icon">${ico("search")}</span>` +
        `<p class="nb-empty__title">조건에 맞는 그림이 없어요</p>` +
        `<p class="nb-empty__desc">다른 프로젝트나 필터를 선택하거나 검색어를 지워 보세요.</p>` +
        `</section>`;
      return;
    }

    body.innerHTML = `<div class="al-grid">${items.map((it) => this.cardHtml(it)).join("")}</div>`;
  },

  cardHtml(it) {
    const kindKo = ALBUM_KIND_KO[it.kind] ?? "그림";
    const projName = this.projectName(it.projectId);
    const hasExp = !!it.explanation?.trim();
    const hasPaper = !!it.paperId && P.papers.some((p) => p.id === it.paperId);
    return (
      `<article class="al-card" data-fig="${esc(it.id)}">` +
        `<div class="al-card__thumb">` +
          `<img src="${esc(it.imageUrl)}" alt="${esc(it.title)}" loading="lazy" />` +
          `<div class="al-card__quick">` +
            `<button type="button" class="al-qbtn" data-act="copy" title="클립보드에 이미지 복사" aria-label="이미지 복사">${ico("copy")}</button>` +
            `<button type="button" class="al-qbtn" data-act="save" title="PNG 이미지로 저장" aria-label="PNG 저장">${ico("download")}</button>` +
            (hasPaper ? `<button type="button" class="al-qbtn" data-act="open" title="원본 논문 해당 페이지 열기" aria-label="원본 논문 열기">${ico("ext")}</button>` : "") +
          `</div>` +
        `</div>` +
        `<div class="al-card__body">` +
          `<div class="al-card__tags">` +
            `<span class="al-tag${it.projectId ? " al-tag--proj" : ""}">${esc(projName)}</span>` +
            `<span class="al-tag">${esc(kindKo)} · p.${it.page}</span>` +
            (hasExp ? `<span class="al-tag al-tag--ai">AI 설명</span>` : "") +
          `</div>` +
          `<h3 class="al-card__title">${esc(it.title)}</h3>` +
          (it.note ? `<p class="al-card__note">${esc(it.note)}</p>` : "") +
          (it.paperTitle ? `<p class="al-card__paper" lang="en" title="${esc(it.paperTitle)}">${esc(it.paperTitle)}</p>` : "") +
        `</div>` +
      `</article>`
    );
  },

  // ───────────────────────── 저장/복사/원본 이동 ─────────────────────────

  async copySaved(id) {
    const it = this.data?.items.find((x) => x.id === id);
    if (!it) return;
    if (T) {
      try {
        await invoke("figure_copy_image", { figureId: id });
        toast("이미지를 클립보드에 복사했어요");
        return;
      } catch { /* 웹 API 폴백 */ }
    }
    try {
      const blob = await (await fetch(it.imageUrl)).blob();
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast("이미지를 클립보드에 복사했어요");
    } catch {
      toast("이미지를 복사하지 못했어요");
    }
  },

  async saveSaved(id) {
    const it = this.data?.items.find((x) => x.id === id);
    if (!it) return;
    const defaultName = figure.defaultFileName({
      paperTitle: it.paperTitle,
      label: it.title,
      page: it.page,
      kind: it.kind,
    });
    if (T?.dialog?.save) {
      const path = await T.dialog.save({
        title: "그림을 PNG로 저장",
        defaultPath: defaultName,
        filters: [{ name: "PNG 이미지", extensions: ["png"] }],
      });
      if (typeof path !== "string" || !path) return;
      try {
        await invoke("figure_save_image", { path, figureId: id });
        toast("PNG 이미지로 저장했어요");
      } catch (e) {
        toast(koText(e));
      }
      return;
    }
    const a = document.createElement("a");
    a.href = it.imageUrl;
    a.download = defaultName;
    a.click();
    toast("PNG 이미지로 저장했어요");
  },

  async openSource(it) {
    if (!it?.paperId) return;
    if (!P.papers.some((p) => p.id === it.paperId)) {
      toast("서재에 없는 논문이에요");
      return;
    }
    this.closeDetail();
    this.pendingTarget = { paperId: it.paperId, page: it.page, rect: it.rect ?? null };
    if (isPaper() && P.doc?.id === it.paperId && pdfView.active()) {
      setView("doc");
      this.afterSettle();
      return;
    }
    await openPaper(it.paperId);
    if (P.doc?.id === it.paperId && pdfView.active() && pdfView.pages?.length) {
      this.afterSettle();
    }
  },

  afterSettle() {
    const t = this.pendingTarget;
    if (!t || P.doc?.id !== t.paperId || !pdfView.active() || !pdfView.pages?.length) return;
    this.pendingTarget = null;
    pdfView.gotoPage(t.page, t.rect);
  },

  // ───────────────────────── 앨범에 담기 모달 ─────────────────────────

  fillProjectSelect(sel, selectedId = "") {
    const projs = this.data?.projects ?? [];
    sel.replaceChildren(
      new Option("미분류", ""),
      ...projs.map((p) => new Option(p.name, p.id)),
    );
    sel.value = projs.some((p) => p.id === selectedId) ? selectedId : "";
  },

  async openSaveDialog(draft) {
    await this.ensureLoaded();
    this.saveDraft = draft;
    this.saveNewMode = false;

    const kindKo = ALBUM_KIND_KO[draft.kind] ?? "그림";
    const defaultTitle = draft.label || `p.${draft.page} ${kindKo}`;
    $("fs-img").src = draft.dataUrl || `data:image/png;base64,${draft.imageB64}`;
    $("fs-source").textContent = draft.paperTitle || "열린 문서";
    $("fs-page").textContent = `${kindKo} · p.${draft.page}`;
    $("fs-title").value = defaultTitle;
    $("fs-note").value = "";
    $("fs-error").hidden = true;
    $("fs-error").textContent = "";

    this.fillProjectSelect($("fs-project"), this.lastProject);
    this.toggleSaveNewProject(false);

    const hasExp = !!draft.explanation?.trim();
    $("fs-exp-row").hidden = !hasExp;
    $("fs-inc-exp").checked = hasExp;

    $("fig-save-dialog").hidden = false;
    setTimeout(() => {
      $("fs-title").focus();
      $("fs-title").select();
    }, 0);
  },

  toggleSaveNewProject(on) {
    this.saveNewMode = !!on;
    $("fs-project").hidden = this.saveNewMode;
    $("fs-new-wrap").hidden = !this.saveNewMode;
    $("fs-new-toggle").textContent = this.saveNewMode ? "기존 프로젝트 고르기" : "+ 새 프로젝트";
    if (this.saveNewMode) {
      $("fs-new-name").value = "";
      setTimeout(() => $("fs-new-name").focus(), 0);
    }
  },

  closeSaveDialog() {
    $("fig-save-dialog").hidden = true;
    this.saveDraft = null;
    this.saveNewMode = false;
  },

  async submitSaveDialog() {
    const d = this.saveDraft;
    if (!d) return;
    const errEl = $("fs-error");
    errEl.hidden = true;

    const newName = this.saveNewMode ? $("fs-new-name").value.trim() : "";
    if (this.saveNewMode && !newName) {
      errEl.textContent = "새 프로젝트 이름을 입력해 주세요.";
      errEl.hidden = false;
      $("fs-new-name").focus();
      return;
    }

    const projectId = this.saveNewMode ? null : ($("fs-project").value || null);
    const includeExp = !$("fs-exp-row").hidden && $("fs-inc-exp").checked;
    const btn = $("fs-submit");
    btn.disabled = true;
    try {
      const res = await invoke("figure_album_save", {
        input: {
          imageB64: d.imageB64,
          projectId,
          newProjectName: newName || null,
          paperId: d.paperId || "",
          paperTitle: d.paperTitle || "",
          page: d.page || 1,
          kind: d.kind || "figure",
          title: $("fs-title").value.trim(),
          caption: d.caption || "",
          note: $("fs-note").value.trim(),
          explanation: includeExp ? (d.explanation || "") : "",
          rect: d.rect || null,
        },
      });
      this.data = this.data ?? { projects: [], items: [] };
      if (res.createdProject) this.data.projects.push(res.createdProject);
      this.data.items.unshift(res.item);

      const usedProj = res.item.projectId || "";
      this.lastProject = usedProj;
      store.set("paper.albumLastProj", usedProj);

      this.closeSaveDialog();
      this.render();
      const targetName = res.item.projectId ? this.projectName(res.item.projectId) : "그림 앨범";
      toast(`${targetName}에 담았어요`);
    } catch (e) {
      errEl.textContent = koText(e);
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
    }
  },

  // ───────────────────────── 상세 보기 · 편집 모달 ─────────────────────────

  openDetail(id) {
    const it = this.data?.items.find((x) => x.id === id);
    if (!it) return;
    this.detailId = id;
    this.detailNewMode = false;
    this.detailExpEditing = false;

    const kindKo = ALBUM_KIND_KO[it.kind] ?? "그림";
    $("ad-heading").textContent = it.title;
    $("ad-badge").textContent = `${kindKo} · p.${it.page}`;
    $("ad-img").src = it.imageUrl;
    $("ad-img-btn").classList.remove("is-zoomed");

    const hasPaper = !!it.paperId && P.papers.some((p) => p.id === it.paperId);
    $("ad-open-paper").hidden = !hasPaper;
    $("ad-paper-title").textContent = it.paperTitle || "출처 논문 정보 없음";
    const dims = it.width && it.height ? `${it.width} × ${it.height}px` : "";
    const date = new Date(it.createdAt).toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" });
    $("ad-meta-line").textContent = [dims, `p.${it.page}`, date].filter(Boolean).join(" · ");

    const cap = $("ad-caption");
    cap.hidden = !it.caption?.trim();
    cap.textContent = it.caption || "";

    $("ad-title").value = it.title;
    this.fillProjectSelect($("ad-project"), it.projectId || "");
    this.toggleDetailNewProject(false);
    $("ad-note").value = it.note || "";
    $("ad-exp-input").value = it.explanation || "";
    this.renderDetailExplanation(it.explanation || "");

    $("al-detail-dialog").hidden = false;
  },

  renderDetailExplanation(text) {
    const view = $("ad-exp-view");
    const input = $("ad-exp-input");
    const copyBtn = $("ad-exp-copy");
    const editBtn = $("ad-exp-edit-btn");

    const has = !!text.trim();
    copyBtn.hidden = !has;
    editBtn.textContent = this.detailExpEditing ? "미리보기" : has ? "편집" : "직접 적기";
    view.hidden = this.detailExpEditing;
    input.hidden = !this.detailExpEditing;

    if (!this.detailExpEditing) {
      if (has) {
        ask.markdown(text, view);
      } else {
        view.innerHTML = `<p class="ad-exp__empty">저장된 AI 그림 설명이 없어요. 그림 설명 카드에서 담거나 직접 적어 둘 수 있어요.</p>`;
      }
    }
  },

  toggleDetailNewProject(on) {
    this.detailNewMode = !!on;
    $("ad-project").hidden = this.detailNewMode;
    $("ad-new-wrap").hidden = !this.detailNewMode;
    $("ad-new-toggle").textContent = this.detailNewMode ? "기존 프로젝트 고르기" : "+ 새 프로젝트";
    if (this.detailNewMode) {
      $("ad-new-name").value = "";
      setTimeout(() => $("ad-new-name").focus(), 0);
    }
  },

  closeDetail() {
    $("al-detail-dialog").hidden = true;
    this.detailId = null;
    this.detailNewMode = false;
    this.detailExpEditing = false;
  },

  async saveDetail() {
    if (!this.detailId) return;
    const newName = this.detailNewMode ? $("ad-new-name").value.trim() : "";
    if (this.detailNewMode && !newName) {
      toast("새 프로젝트 이름을 입력해 주세요");
      $("ad-new-name").focus();
      return;
    }
    const btn = $("ad-save");
    btn.disabled = true;
    try {
      const res = await invoke("figure_album_update", {
        input: {
          id: this.detailId,
          projectId: this.detailNewMode ? null : $("ad-project").value,
          newProjectName: newName || null,
          title: $("ad-title").value.trim(),
          note: $("ad-note").value.trim(),
          explanation: $("ad-exp-input").value.trim(),
        },
      });
      if (res.createdProject) this.data.projects.push(res.createdProject);
      const idx = this.data.items.findIndex((x) => x.id === this.detailId);
      if (idx >= 0) this.data.items[idx] = res.item;

      $("ad-heading").textContent = res.item.title;
      if (this.detailNewMode) {
        this.fillProjectSelect($("ad-project"), res.item.projectId || "");
        this.toggleDetailNewProject(false);
      }
      this.detailExpEditing = false;
      this.renderDetailExplanation(res.item.explanation || "");
      this.render();
      toast("변경 내용을 저장했어요");
    } catch (e) {
      toast(koText(e));
    } finally {
      btn.disabled = false;
    }
  },

  async deleteDetail() {
    const it = this.data?.items.find((x) => x.id === this.detailId);
    if (!it) return;
    const ok = T
      ? await T.dialog.ask(`"${it.title}"을(를) 그림 앨범에서 지울까요?`, {
        title: "Graphite Paper",
        kind: "warning",
        okLabel: "지우기",
        cancelLabel: "취소",
      })
      : confirm(`"${it.title}"을(를) 지울까요?`);
    if (!ok) return;
    try {
      await invoke("figure_album_delete", { id: it.id });
      this.data.items = this.data.items.filter((x) => x.id !== it.id);
      this.closeDetail();
      this.render();
      toast("그림을 삭제했어요");
    } catch (e) {
      toast(koText(e));
    }
  },

  // ───────────────────────── 프로젝트 만들기 · 이름 변경 · 삭제 ─────────────────────────

  openProjDialog(mode, proj = null) {
    this.projMode = { mode, id: proj?.id ?? null };
    $("ap-title").textContent = mode === "rename" ? "프로젝트 이름 변경" : "새 프로젝트";
    $("ap-desc").textContent = mode === "rename"
      ? "새 프로젝트 이름을 입력해 주세요"
      : "그림을 프로젝트별로 모아 둘 앨범을 만들어요";
    $("ap-submit").textContent = mode === "rename" ? "변경" : "만들기";
    $("ap-input").value = proj?.name ?? "";
    $("ap-error").hidden = true;
    $("al-proj-dialog").hidden = false;
    setTimeout(() => {
      $("ap-input").focus();
      $("ap-input").select();
    }, 0);
  },

  closeProjDialog() {
    $("al-proj-dialog").hidden = true;
    this.projMode = null;
  },

  async submitProjDialog() {
    const pm = this.projMode;
    if (!pm) return;
    const name = $("ap-input").value.trim();
    const err = $("ap-error");
    err.hidden = true;
    if (!name) {
      err.textContent = "프로젝트 이름을 입력해 주세요.";
      err.hidden = false;
      $("ap-input").focus();
      return;
    }
    const btn = $("ap-submit");
    btn.disabled = true;
    try {
      await this.ensureLoaded();
      if (pm.mode === "rename") {
        const updated = await invoke("figure_project_rename", { id: pm.id, name });
        const idx = this.data.projects.findIndex((p) => p.id === updated.id);
        if (idx >= 0) this.data.projects[idx] = updated;
        toast("프로젝트 이름을 바꿨어요");
      } else {
        const created = await invoke("figure_project_create", { name });
        this.data.projects.push(created);
        this.project = created.id;
        store.set("paper.albumProject", created.id);
        toast(`"${created.name}" 프로젝트를 만들었어요`);
      }
      this.closeProjDialog();
      this.render();
    } catch (e) {
      err.textContent = koText(e);
      err.hidden = false;
    } finally {
      btn.disabled = false;
    }
  },

  async deleteActiveProject() {
    const proj = this.data?.projects.find((p) => p.id === this.project);
    if (!proj) return;
    const ok = T
      ? await T.dialog.ask(`"${proj.name}" 프로젝트를 삭제할까요? 안에 담긴 그림은 지워지지 않고 미분류로 남아요.`, {
        title: "Graphite Paper",
        kind: "warning",
        okLabel: "삭제",
        cancelLabel: "취소",
      })
      : confirm(`"${proj.name}" 프로젝트를 삭제할까요?`);
    if (!ok) return;
    try {
      await invoke("figure_project_delete", { id: proj.id });
      this.data.projects = this.data.projects.filter((p) => p.id !== proj.id);
      for (const it of this.data.items) {
        if (it.projectId === proj.id) it.projectId = null;
      }
      this.project = "all";
      store.set("paper.albumProject", "all");
      this.render();
      toast("프로젝트를 삭제했어요");
    } catch (e) {
      toast(koText(e));
    }
  },
};

// ───────────────────────── 이벤트 바인딩 ─────────────────────────

$("al-search").addEventListener("input", (e) => {
  album.query = e.target.value;
  album.render();
});
$("al-folder").addEventListener("change", (e) => {
  album.folder = e.target.value;
  album.render();
});
$("al-paper").addEventListener("change", (e) => {
  album.paper = e.target.value;
  album.render();
});
$("al-kind").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-kind]");
  if (!b) return;
  album.kind = b.dataset.kind;
  album.render();
});
$("al-projects").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-proj]");
  if (!b) return;
  album.project = b.dataset.proj;
  store.set("paper.albumProject", album.project);
  album.render();
});
$("al-new-proj").addEventListener("click", () => album.openProjDialog("create"));
$("al-proj-rename").addEventListener("click", () => {
  const proj = album.data?.projects.find((p) => p.id === album.project);
  if (proj) album.openProjDialog("rename", proj);
});
$("al-proj-del").addEventListener("click", () => album.deleteActiveProject());

$("al-body").addEventListener("click", (e) => {
  const card = e.target.closest(".al-card[data-fig]");
  if (!card) return;
  const id = card.dataset.fig;
  const actBtn = e.target.closest("[data-act]");
  if (actBtn) {
    e.stopPropagation();
    const act = actBtn.dataset.act;
    if (act === "copy") album.copySaved(id);
    else if (act === "save") album.saveSaved(id);
    else if (act === "open") {
      const it = album.data?.items.find((x) => x.id === id);
      if (it) album.openSource(it);
    }
    return;
  }
  album.openDetail(id);
});

// 앨범에 담기 모달 이벤트
$("fs-new-toggle").addEventListener("click", () => album.toggleSaveNewProject(!album.saveNewMode));
$("fs-close").addEventListener("click", () => album.closeSaveDialog());
$("fs-cancel").addEventListener("click", () => album.closeSaveDialog());
$("fig-save-dialog").addEventListener("click", (e) => {
  if (e.target === $("fig-save-dialog")) album.closeSaveDialog();
});
$("fig-save-form").addEventListener("submit", (e) => {
  e.preventDefault();
  album.submitSaveDialog();
});
$("fs-note").addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    e.preventDefault();
    album.submitSaveDialog();
  }
});

// 상세 보기 · 편집 모달 이벤트
$("ad-close").addEventListener("click", () => album.closeDetail());
$("al-detail-dialog").addEventListener("click", (e) => {
  if (e.target === $("al-detail-dialog")) album.closeDetail();
});
$("ad-img-btn").addEventListener("click", () => $("ad-img-btn").classList.toggle("is-zoomed"));
$("ad-copy-img").addEventListener("click", () => { if (album.detailId) album.copySaved(album.detailId); });
$("ad-save-img").addEventListener("click", () => { if (album.detailId) album.saveSaved(album.detailId); });
$("ad-open-paper").addEventListener("click", () => {
  const it = album.data?.items.find((x) => x.id === album.detailId);
  if (it) album.openSource(it);
});
$("ad-new-toggle").addEventListener("click", () => album.toggleDetailNewProject(!album.detailNewMode));
$("ad-exp-edit-btn").addEventListener("click", () => {
  album.detailExpEditing = !album.detailExpEditing;
  album.renderDetailExplanation($("ad-exp-input").value);
  if (album.detailExpEditing) setTimeout(() => $("ad-exp-input").focus(), 0);
});
$("ad-exp-copy").addEventListener("click", () => {
  const txt = $("ad-exp-input").value.trim();
  if (!txt) return;
  navigator.clipboard?.writeText(txt).then(() => toast("그림 설명을 복사했어요"), () => toast("복사하지 못했어요"));
});
$("ad-delete").addEventListener("click", () => album.deleteDetail());
$("ad-form").addEventListener("submit", (e) => {
  e.preventDefault();
  album.saveDetail();
});
$("ad-form").addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    e.preventDefault();
    album.saveDetail();
  }
});

// 프로젝트 생성/변경 모달 이벤트
$("ap-cancel").addEventListener("click", () => album.closeProjDialog());
$("al-proj-dialog").addEventListener("click", (e) => {
  if (e.target === $("al-proj-dialog")) album.closeProjDialog();
});
$("al-proj-form").addEventListener("submit", (e) => {
  e.preventDefault();
  album.submitProjDialog();
});

// Esc로 모달 닫기
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("al-proj-dialog").hidden) { e.preventDefault(); e.stopPropagation(); album.closeProjDialog(); }
  else if (!$("fig-save-dialog").hidden) { e.preventDefault(); e.stopPropagation(); album.closeSaveDialog(); }
  else if (!$("al-detail-dialog").hidden) { e.preventDefault(); e.stopPropagation(); album.closeDetail(); }
}, true);
