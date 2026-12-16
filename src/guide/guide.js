// 구독 연결 가이드 페이지의 동작: 운영체제·프로그램 탭, 내 AI에게 물어볼 프롬프트 만들기.
// 앱은 이 페이지를 대화상자 안의 iframe으로 열고 ?p=<프로그램>&theme=<light|dark>&style=<codex|toss> 를 넘긴다.
(function () {
  const q = new URLSearchParams(location.search);
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  document.body.dataset.theme = q.get("theme") === "dark" ? "dark" : "light";
  document.body.dataset.style = q.get("style") === "toss" ? "toss" : "codex";

  const detectOs = () => {
    const p = navigator.platform || navigator.userAgent || "";
    return /Win/i.test(p) ? "Windows" : /Mac/i.test(p) ? "macOS" : "Linux";
  };
  const PV = {
    "claude-code": { name: "Claude Code", sub: "Claude 구독", cmds: (os) => [`설치: ${os === "Windows" ? "irm https://claude.ai/install.ps1 | iex" : "curl -fsSL https://claude.ai/install.sh | bash"}`, "로그인: claude auth login"], node: false },
    codex: { name: "Codex", sub: "ChatGPT 구독", cmds: () => ["설치: npm install -g @openai/codex", "로그인: codex login"], node: true },
    "gemini-cli": { name: "Gemini CLI", sub: "Google 계정", cmds: () => ["설치: npm install -g @google/gemini-cli", "Google 계정 로그인: gemini"], node: true },
  };

  const guessed = detectOs();
  // 운영체제는 짐작해서 미리 골라 두되, 사용자가 바꿀 수 있고 바꿨는지 구분한다
  const state = { os: guessed, osPicked: false, pv: PV[q.get("p")] ? q.get("p") : "claude-code" };

  function prompt() {
    const pv = PV[state.pv];
    return [
      "나는 컴퓨터를 잘 몰라. 논문 읽기 앱 'Graphite Paper'에서 AI 번역·질문을 쓰려고, 터미널에서 쓰는 AI 프로그램(CLI)을 내 컴퓨터에 설치하고 로그인하고 싶어.",
      "",
      `- 내 컴퓨터: ${state.os}${state.osPicked ? "" : " (앱이 짐작한 값이라 틀릴 수 있어. 먼저 맞는지 물어봐 줘)"}`,
      `- 설치하려는 프로그램: ${pv.name} (${pv.sub})`,
      "- 내가 구독 중인 서비스: [여기에 적어 줘. 예: ChatGPT Plus / Claude Pro / 없음, Google 계정만]",
      "",
      "앱이 알려 준 설치·로그인 명령은 이래:",
      ...pv.cmds(state.os),
      ...(pv.node ? ["(이 프로그램은 npm으로 설치하는데, npm이 없으면 Node.js(https://nodejs.org)부터 설치해야 해.)"] : []),
      "",
      "이렇게 도와줘:",
      "1. 먼저 'CLI'와 '터미널'이 뭔지 두세 문장으로 쉽게 설명해 줘.",
      "2. 내 컴퓨터에서 터미널을 여는 방법을 알려 줘.",
      "3. 명령은 한 번에 하나씩, 복사해서 붙여 넣을 수 있게 코드 블록으로 줘. 실행한 뒤 화면에 어떤 글이 나오면 정상인지도 말해 줘.",
      "4. 에러가 나면 내가 화면의 글을 그대로 붙여 넣을 테니 원인과 해결 방법을 알려 줘.",
      "5. 마지막에 설치와 로그인이 잘 됐는지 확인하는 방법을 알려 줘.",
      "6. 어려운 용어는 풀어서 말해 줘.",
      "",
      "내가 어디까지 했는지 모르니까, 먼저 구독 중인 서비스가 뭔지부터 물어봐 줘.",
    ].join("\n");
  }

  function apply() {
    $$("[data-os]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.os === state.os)));
    $$("[data-pv]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.pv === state.pv)));
    $$("[data-os-panel]").forEach((p) => { p.hidden = p.dataset.osPanel !== state.os; });
    $$("[data-pv-panel]").forEach((p) => { p.hidden = p.dataset.pvPanel !== state.pv; });
    $$("[data-os-code]").forEach((c) => { c.hidden = !c.dataset.osCode.split(" ").includes(state.os); });
    $("#os-note").textContent = state.osPicked ? `${state.os}로 맞춰 안내해요.` : `이 컴퓨터를 ${guessed}로 짐작해서 미리 골라 뒀어요. 아니라면 눌러서 바꿔 주세요.`;
    $("#prompt").textContent = prompt();
  }

  // kit.js의 data-group이 눌림 표시를 바꾼 뒤에 우리 상태를 따라가게 한다
  document.addEventListener("click", (e) => {
    const os = e.target.closest("[data-os]"), pv = e.target.closest("[data-pv]");
    if (os) { state.os = os.dataset.os; state.osPicked = true; }
    if (pv) state.pv = pv.dataset.pv;
    if (os || pv) apply();
  });
  apply();
})();
