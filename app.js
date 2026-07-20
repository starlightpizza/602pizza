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
  const tabButtons = document.querySelectorAll(".tab-btn[data-tab]");
  const panels = {
    notice: document.getElementById("tab-notice"),
    board: document.getElementById("tab-board")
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

  // ---------- 선생님 모드 ----------
  const teacherBtn = document.getElementById("teacher-btn");
  const noticeForm = document.getElementById("notice-form");
  const noticeLocked = document.getElementById("notice-locked");
  const pinModal = document.getElementById("pin-modal");
  const pinInput = document.getElementById("pin-input");
  const pinConfirm = document.getElementById("pin-confirm");
  const pinCancel = document.getElementById("pin-cancel");

  function refreshTeacherGate() {
    const unlocked = Store.getSettings().teacherUnlocked;
    noticeForm.classList.toggle("hidden", !unlocked);
    noticeLocked.classList.toggle("hidden", unlocked);
    teacherBtn.textContent = unlocked ? "🔓 선생님 모드 켜짐" : "🔒 선생님 모드";
  }

  function openPinModal() {
    pinInput.value = "";
    pinModal.classList.remove("hidden");
    pinInput.focus();
  }

  function closePinModal() {
    pinModal.classList.add("hidden");
    pinInput.value = "";
  }

  function submitPin() {
    if (pinInput.value === (window.APP_CONFIG && window.APP_CONFIG.TEACHER_PIN)) {
      Store.saveSettings({ teacherUnlocked: true });
      toast("선생님 모드가 켜졌어요.");
      closePinModal();
      refreshTeacherGate();
      if (typeof renderNotices === "function") renderNotices();
    } else {
      toast("암호가 틀렸어요.");
      pinInput.value = "";
      pinInput.focus();
    }
  }

  teacherBtn.addEventListener("click", () => {
    const unlocked = Store.getSettings().teacherUnlocked;
    if (unlocked) {
      Store.saveSettings({ teacherUnlocked: false });
      toast("선생님 모드를 껐어요.");
      refreshTeacherGate();
      if (typeof renderNotices === "function") renderNotices();
    } else {
      openPinModal();
    }
  });

  pinConfirm.addEventListener("click", submitPin);
  pinCancel.addEventListener("click", closePinModal);
  pinInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitPin();
  });

  refreshTeacherGate();

  // ---------- 알림장 ----------
  const noticeList = document.getElementById("notice-list");

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  let editingNoticeId = null;

  function renderNotices() {
    const notices = Store.getNotices();
    if (notices.length === 0) {
      noticeList.innerHTML = '<p class="hint">아직 등록된 알림장이 없어요.</p>';
      return;
    }
    const canManage = Store.getSettings().teacherUnlocked;
    noticeList.innerHTML = notices.map((n) => {
      if (n.id === editingNoticeId) {
        return `
      <article class="item" data-id="${n.id}">
        <form class="edit-form" data-edit-notice-id="${n.id}">
          <input type="text" class="e-title" value="${escapeHtml(n.title)}" required />
          <textarea class="e-body" required>${escapeHtml(n.body)}</textarea>
          <div class="edit-actions">
            <button type="button" class="cancel-edit-btn">취소</button>
            <button type="submit">저장</button>
          </div>
        </form>
      </article>`;
      }
      return `
      <article class="item" data-id="${n.id}">
        <div class="item-head">
          <span class="item-title">${escapeHtml(n.title)}</span>
          <span class="item-meta">${escapeHtml(n.author)} · ${n.dateLabel}${n.editedAt ? " (수정됨)" : ""}</span>
        </div>
        <div class="item-body">${escapeHtml(n.body)}</div>
        ${canManage ? `
        <div class="item-actions">
          <button type="button" data-edit-id="${n.id}">수정</button>
          <button type="button" data-delete-id="${n.id}">삭제</button>
        </div>` : ""}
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
      </article>`;
    }).join("");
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
    const commentForm = e.target.closest(".comment-form");
    if (commentForm) {
      e.preventDefault();
      const noticeId = commentForm.dataset.noticeId;
      const name = commentForm.querySelector(".c-name").value;
      const text = commentForm.querySelector(".c-text").value;
      if (!text.trim()) return;
      Store.addNoticeComment(noticeId, { name, text });
      renderNotices();
      return;
    }

    const editForm = e.target.closest(".edit-form");
    if (editForm) {
      e.preventDefault();
      const noticeId = editForm.dataset.editNoticeId;
      const title = editForm.querySelector(".e-title").value;
      const body = editForm.querySelector(".e-body").value;
      if (!title.trim() || !body.trim()) return;
      Store.updateNotice(noticeId, { title, body });
      editingNoticeId = null;
      renderNotices();
      toast("알림장을 수정했어요.");
    }
  });

  noticeList.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit-id]");
    if (editBtn) {
      editingNoticeId = editBtn.dataset.editId;
      renderNotices();
      return;
    }
    const deleteBtn = e.target.closest("[data-delete-id]");
    if (deleteBtn) {
      if (confirm("이 알림장을 삭제할까요?")) {
        Store.deleteNotice(deleteBtn.dataset.deleteId);
        renderNotices();
        toast("알림장을 삭제했어요.");
      }
      return;
    }
    const cancelBtn = e.target.closest(".cancel-edit-btn");
    if (cancelBtn) {
      editingNoticeId = null;
      renderNotices();
    }
  });

  // ---------- 질문 게시판 ----------
  const boardForm = document.getElementById("board-form");
  const boardList = document.getElementById("board-list");

  let editingQuestionId = null;

  function renderBoard() {
    const questions = Store.getQuestions();
    if (questions.length === 0) {
      boardList.innerHTML = '<p class="hint">아직 등록된 질문이 없어요.</p>';
      return;
    }
    boardList.innerHTML = questions.map((q) => {
      if (q.id === editingQuestionId) {
        return `
      <article class="item" data-id="${q.id}">
        <form class="edit-form" data-edit-question-id="${q.id}">
          <input type="text" class="e-title" value="${escapeHtml(q.title)}" required />
          <textarea class="e-body" required>${escapeHtml(q.body)}</textarea>
          <div class="edit-actions">
            <button type="button" class="cancel-edit-btn">취소</button>
            <button type="submit">저장</button>
          </div>
        </form>
      </article>`;
      }
      return `
      <article class="item" data-id="${q.id}">
        <div class="item-head">
          <span class="item-title">${escapeHtml(q.title)}
            <span class="badge ${q.resolved ? "" : "open"}">${q.resolved ? "답변완료" : "답변대기"}</span>
          </span>
          <span class="item-meta">${escapeHtml(q.author)} · ${q.dateLabel}${q.editedAt ? " (수정됨)" : ""}</span>
        </div>
        <div class="item-body">${escapeHtml(q.body)}</div>
        <div class="item-actions">
          <button type="button" data-edit-id="${q.id}">수정</button>
          <button type="button" data-delete-id="${q.id}">삭제</button>
        </div>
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
      </article>`;
    }).join("");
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
    const commentForm = e.target.closest(".comment-form");
    if (commentForm) {
      e.preventDefault();
      const questionId = commentForm.dataset.questionId;
      const name = commentForm.querySelector(".c-name").value;
      const text = commentForm.querySelector(".c-text").value;
      if (!text.trim()) return;
      Store.addQuestionReply(questionId, { name, text });
      renderBoard();
      return;
    }

    const editForm = e.target.closest(".edit-form");
    if (editForm) {
      e.preventDefault();
      const questionId = editForm.dataset.editQuestionId;
      const title = editForm.querySelector(".e-title").value;
      const body = editForm.querySelector(".e-body").value;
      if (!title.trim() || !body.trim()) return;
      Store.updateQuestion(questionId, { title, body });
      editingQuestionId = null;
      renderBoard();
      toast("질문을 수정했어요.");
    }
  });

  boardList.addEventListener("click", (e) => {
    const resolveBtn = e.target.closest("[data-resolve-id]");
    if (resolveBtn) {
      Store.toggleQuestionResolved(resolveBtn.dataset.resolveId);
      renderBoard();
      return;
    }
    const editBtn = e.target.closest("[data-edit-id]");
    if (editBtn) {
      editingQuestionId = editBtn.dataset.editId;
      renderBoard();
      return;
    }
    const deleteBtn = e.target.closest("[data-delete-id]");
    if (deleteBtn) {
      if (confirm("이 질문을 삭제할까요?")) {
        Store.deleteQuestion(deleteBtn.dataset.deleteId);
        renderBoard();
        toast("질문을 삭제했어요.");
      }
      return;
    }
    const cancelBtn = e.target.closest(".cancel-edit-btn");
    if (cancelBtn) {
      editingQuestionId = null;
      renderBoard();
    }
  });

  // ---------- 초기 렌더 ----------
  renderNotices();
  renderBoard();
})();
