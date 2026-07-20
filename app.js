(function () {
  const { Store, Push } = window;

  // ---------- 서비스 워커 등록 ----------
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch((err) => {
        console.error("서비스워커 등록 실패", err);
      });
    });
  }

  // ---------- 토스트 ----------
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2200);
  }

  // ---------- 탭 전환 ----------
  const tabButtons = document.querySelectorAll(".tab-btn");
  const panels = {
    notice: document.getElementById("tab-notice"),
    board: document.getElementById("tab-board"),
    pizza: document.getElementById("tab-pizza")
  };

  function switchTab(name) {
    Object.entries(panels).forEach(([key, panel]) => {
      panel.classList.toggle("hidden", key !== name);
    });
    tabButtons.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === name));
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  const params = new URLSearchParams(location.search);
  if (params.get("tab") && panels[params.get("tab")]) {
    switchTab(params.get("tab"));
  }

  // ---------- 알림 켜기 버튼 ----------
  const notifyBtn = document.getElementById("notify-btn");
  function refreshNotifyBtn() {
    if (!Push.isSupported()) {
      notifyBtn.textContent = "🔕 알림 미지원";
      notifyBtn.disabled = true;
      return;
    }
    if (Notification.permission === "granted") {
      notifyBtn.textContent = "🔔 알림 켜짐";
    } else {
      notifyBtn.textContent = "🔔 알림 켜기";
    }
  }

  notifyBtn.addEventListener("click", async () => {
    try {
      const { permission } = await Push.requestAndSubscribe();
      if (permission === "granted") {
        Store.saveSettings({ pushEnabled: true });
        toast("알림이 켜졌어요!");
      } else {
        toast("알림 권한이 거부되었어요.");
      }
    } catch (e) {
      toast("이 브라우저에서는 알림을 사용할 수 없어요.");
    }
    refreshNotifyBtn();
  });

  refreshNotifyBtn();

  // ---------- 알림장 ----------
  const noticeForm = document.getElementById("notice-form");
  const noticeList = document.getElementById("notice-list");

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function renderNotices() {
    const notices = Store.getNotices();
    if (notices.length === 0) {
      noticeList.innerHTML = '<p class="hint">아직 등록된 알림장이 없어요.</p>';
      return;
    }
    noticeList.innerHTML = notices.map((n) => `
      <article class="item" data-id="${n.id}">
        <div class="item-head">
          <span class="item-title">${escapeHtml(n.title)}</span>
          <span class="item-meta">${escapeHtml(n.author)} · ${n.dateLabel}</span>
        </div>
        <div class="item-body">${escapeHtml(n.body)}</div>
        <div class="comments">
          ${n.comments.map((c) => `
            <div class="comment"><b>${escapeHtml(c.name)}</b> ${escapeHtml(c.text)}<span>${c.dateLabel}</span></div>
          `).join("")}
        </div>
        <form class="comment-form" data-notice-id="${n.id}">
          <input type="text" placeholder="이름" class="c-name" required />
          <input type="text" placeholder="댓글을 남겨보세요" class="c-text" required />
          <button type="submit">등록</button>
        </form>
      </article>
    `).join("");
  }

  noticeForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const author = document.getElementById("notice-author").value;
    const title = document.getElementById("notice-title").value;
    const body = document.getElementById("notice-body").value;
    if (!title.trim() || !body.trim()) return;

    const notice = Store.addNotice({ title, body, author });
    noticeForm.reset();
    renderNotices();
    toast("알림장이 등록되었어요.");

    // 백엔드가 없어도 지금 바로 배너가 뜨도록 로컬 알림 발송
    await Push.notifyLocal(`📋 새 알림장: ${notice.title}`, notice.body, {
      url: "index.html?tab=notice",
      tag: "notice-" + notice.id
    });
  });

  noticeList.addEventListener("submit", (e) => {
    const form = e.target.closest(".comment-form");
    if (!form) return;
    e.preventDefault();
    const noticeId = form.dataset.noticeId;
    const name = form.querySelector(".c-name").value;
    const text = form.querySelector(".c-text").value;
    if (!text.trim()) return;
    Store.addNoticeComment(noticeId, { name, text });
    renderNotices();
  });

  // ---------- 질문 게시판 ----------
  const boardForm = document.getElementById("board-form");
  const boardList = document.getElementById("board-list");

  function renderBoard() {
    const questions = Store.getQuestions();
    if (questions.length === 0) {
      boardList.innerHTML = '<p class="hint">아직 등록된 질문이 없어요.</p>';
      return;
    }
    boardList.innerHTML = questions.map((q) => `
      <article class="item" data-id="${q.id}">
        <div class="item-head">
          <span class="item-title">${escapeHtml(q.title)}
            <span class="badge ${q.resolved ? "" : "open"}">${q.resolved ? "답변완료" : "답변대기"}</span>
          </span>
          <span class="item-meta">${escapeHtml(q.author)} · ${q.dateLabel}</span>
        </div>
        <div class="item-body">${escapeHtml(q.body)}</div>
        <div class="comments">
          ${q.replies.map((r) => `
            <div class="comment"><b>${escapeHtml(r.name)}</b> ${escapeHtml(r.text)}<span>${r.dateLabel}</span></div>
          `).join("")}
        </div>
        <form class="comment-form" data-question-id="${q.id}">
          <input type="text" placeholder="이름" class="c-name" required />
          <input type="text" placeholder="답변을 남겨보세요" class="c-text" required />
          <button type="submit">등록</button>
        </form>
        <button class="resolve-btn" data-resolve-id="${q.id}">${q.resolved ? "다시 열기" : "해결됨으로 표시"}</button>
      </article>
    `).join("");
  }

  boardForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const author = document.getElementById("board-author").value;
    const title = document.getElementById("board-title").value;
    const body = document.getElementById("board-body").value;
    if (!title.trim() || !body.trim()) return;
    Store.addQuestion({ title, body, author });
    boardForm.reset();
    renderBoard();
    toast("질문이 등록되었어요.");
  });

  boardList.addEventListener("submit", (e) => {
    const form = e.target.closest(".comment-form");
    if (!form) return;
    e.preventDefault();
    const questionId = form.dataset.questionId;
    const name = form.querySelector(".c-name").value;
    const text = form.querySelector(".c-text").value;
    if (!text.trim()) return;
    Store.addQuestionReply(questionId, { name, text });
    renderBoard();
  });

  boardList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-resolve-id]");
    if (!btn) return;
    Store.toggleQuestionResolved(btn.dataset.resolveId);
    renderBoard();
  });

  // ---------- 피제리아 점수판 ----------
  const pizzaList = document.getElementById("pizza-list");
  const teamForm = document.getElementById("team-form");
  const SLICES = Store.SLICES_PER_PIZZA;

  function pizzaSvg(points) {
    const pizzaCount = Math.floor(points / SLICES);
    const filled = points % SLICES;
    const deg = (filled / SLICES) * 360;
    const style = filled === 0
      ? "background:#f1e4d2;"
      : `background: conic-gradient(#ffb454 0deg ${deg}deg, #f1e4d2 ${deg}deg 360deg);`;
    return `
      <div class="pizza-svg" style="border-radius:50%;${style} border:3px solid #e8712a; position:relative;">
        ${pizzaCount > 0 ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#7a3b0f;background:rgba(255,255,255,.6);border-radius:50%;">🍕×${pizzaCount}</div>` : ""}
      </div>`;
  }

  function renderPizza() {
    const board = Store.getPizzaBoard();
    pizzaList.innerHTML = board.teams.map((t) => {
      const filled = t.points % SLICES;
      return `
      <div class="pizza-card" data-team-id="${t.id}">
        ${pizzaSvg(t.points)}
        <div class="pizza-info">
          <div class="pizza-name">${escapeHtml(t.name)}</div>
          <div class="pizza-points">${t.points}점 · 조각 ${filled}/${SLICES}</div>
          <div class="pizza-controls">
            <button class="minus" data-action="minus">−</button>
            <button class="plus" data-action="plus">+</button>
            <button class="del" data-action="del">삭제</button>
          </div>
        </div>
      </div>`;
    }).join("");
  }

  pizzaList.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const card = e.target.closest(".pizza-card");
    const teamId = card.dataset.teamId;
    if (btn.dataset.action === "plus") Store.addPizzaPoint(teamId, 1);
    if (btn.dataset.action === "minus") Store.addPizzaPoint(teamId, -1);
    if (btn.dataset.action === "del") Store.removeTeam(teamId);
    renderPizza();
  });

  teamForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("team-name");
    if (!input.value.trim()) return;
    Store.addTeam(input.value);
    input.value = "";
    renderPizza();
  });

  // ---------- 초기 렌더 ----------
  renderNotices();
  renderBoard();
  renderPizza();
})();
