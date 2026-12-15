// 업데이트 알림: 시작하고 조금 뒤, 그리고 하루에 한 번 GitHub 릴리스의 최신 버전을 확인한다.
// 새 버전이면 오른쪽 아래에 알림 카드를 띄우고, 다운로드는 릴리스 페이지를 브라우저로 열어 직접 한다.
// 설정 > 일반의 "업데이트 확인"으로 언제든 직접 확인할 수 있다. 전역 invoke, store, toast를 쓴다.
(function () {
  const $ = (id) => document.getElementById(id);
  const DAY = 24 * 3600 * 1000;
  let info = null;      // 마지막으로 받은 결과
  let hiddenNow = false; // "나중에"를 누른 뒤 이번 실행에서는 다시 띄우지 않는다

  const label = (v) => `v${String(v).replace(/^v/i, "")}`;

  function paint() {
    const has = !!info?.hasUpdate;
    $("btn-settings")?.classList.toggle("has-update", has);
    if (!has) { $("update-card").hidden = true; return; }
    $("update-title").textContent = `새 버전 ${label(info.latest)}이 나왔어요`;
    $("update-desc").textContent = `지금 쓰는 버전은 ${label(info.current)}이에요. 다운로드 페이지에서 새 버전을 받아 설치해 주세요.`;
    const notes = $("update-notes");
    notes.textContent = info.notes || "";
    notes.hidden = !info.notes;
  }

  function showCard() {
    if (!info?.hasUpdate || hiddenNow) return;
    if (store.get("update.skip", "") === info.latest) return;
    paint();
    $("update-card").hidden = false;
  }

  async function check({ manual = false } = {}) {
    try {
      info = await invoke("check_update");
      store.set("update.last", Date.now());
      store.set("update.info", info);
      paint();
      if (!manual) showCard();
      return info;
    } catch (e) {
      if (manual) throw e;
      return null; // 조용히 넘어간다 (오프라인이어도 앱은 그대로 쓴다)
    }
  }

  // ── 알림 카드 ──
  const openPage = () => info?.url && invoke("open_release", { url: info.url }).catch(() => toast("브라우저를 열지 못했어요"));
  $("update-open").addEventListener("click", () => { openPage(); $("update-card").hidden = true; hiddenNow = true; });
  $("update-later").addEventListener("click", () => { $("update-card").hidden = true; hiddenNow = true; });
  $("update-skip").addEventListener("click", () => {
    if (info) store.set("update.skip", info.latest);
    $("update-card").hidden = true;
    toast("이 버전은 알리지 않을게요. 설정에서 언제든 확인할 수 있어요");
  });

  // ── 설정 > 일반 ──
  async function showVersion() {
    try { $("set-version").textContent = label(await invoke("app_version")); } catch { /* 버전을 못 읽어도 계속 */ }
  }
  const setMsg = (t) => { $("set-update-msg").textContent = t; };
  $("set-update-check").addEventListener("click", async () => {
    const btn = $("set-update-check");
    btn.disabled = true;
    setMsg("확인하는 중…");
    $("set-update-open").hidden = true;
    try {
      const r = await check({ manual: true });
      if (r.hasUpdate) { setMsg(`새 버전 ${label(r.latest)}이 있어요`); $("set-update-open").hidden = false; }
      else setMsg("가장 최신 버전이에요");
    } catch {
      setMsg("확인하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요");
    } finally { btn.disabled = false; }
  });
  $("set-update-open").addEventListener("click", openPage);
  document.getElementById("btn-settings").addEventListener("click", () => {
    showVersion();
    if (info?.hasUpdate) { setMsg(`새 버전 ${label(info.latest)}이 있어요`); $("set-update-open").hidden = false; }
  });

  // ── 시작할 때 ──
  setTimeout(async () => {
    if (Date.now() - store.get("update.last", 0) < DAY) {
      // 최근에 확인했다면 네트워크를 쓰지 않고, 알려진 새 버전이 있으면 그대로 다시 보여 준다.
      // 그 사이 앱을 업데이트했을 수 있으니 저장된 현재 버전이 지금 버전과 같을 때만 쓴다.
      const cached = store.get("update.info", null);
      const now = await invoke("app_version").catch(() => null);
      if (cached?.hasUpdate && cached.current === now) { info = cached; showCard(); paint(); }
      return;
    }
    check();
  }, 4000);
})();
