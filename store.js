// 데이터 레이어: 지금은 localStorage를 사용하지만,
// 나중에 실제 서버(API_BASE_URL)로 교체할 때 이 함수들의 내부 구현만 바꾸면 됩니다.
// (모든 함수가 값을 반환하는 형태라 화면 코드는 그대로 두고 fetch()로 바꿔치기할 수 있습니다)
(function () {
  const KEYS = {
    notices: "ourclass.notices",
    board: "ourclass.board",
    settings: "ourclass.settings"
  };

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.error("store load error", key, e);
      return fallback;
    }
  }

  function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function nowLabel() {
    const d = new Date();
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  // ---------- 알림장 ----------
  function getNotices() {
    return load(KEYS.notices, []).sort((a, b) => b.createdAt - a.createdAt);
  }

  function addNotice({ title, body, author }) {
    const notices = load(KEYS.notices, []);
    const notice = {
      id: uid(),
      title: title.trim(),
      body: body.trim(),
      author: (author || "선생님").trim(),
      createdAt: Date.now(),
      dateLabel: nowLabel(),
      comments: []
    };
    notices.push(notice);
    save(KEYS.notices, notices);
    return notice;
  }

  function updateNotice(id, { title, body }) {
    const notices = load(KEYS.notices, []);
    const notice = notices.find((n) => n.id === id);
    if (!notice) return null;
    notice.title = title.trim();
    notice.body = body.trim();
    notice.editedAt = Date.now();
    save(KEYS.notices, notices);
    return notice;
  }

  function deleteNotice(id) {
    const notices = load(KEYS.notices, []).filter((n) => n.id !== id);
    save(KEYS.notices, notices);
  }

  function addNoticeComment(noticeId, { name, text }) {
    const notices = load(KEYS.notices, []);
    const notice = notices.find((n) => n.id === noticeId);
    if (!notice) return null;
    const comment = {
      id: uid(),
      name: (name || "학생").trim(),
      text: text.trim(),
      createdAt: Date.now(),
      dateLabel: nowLabel()
    };
    notice.comments.push(comment);
    save(KEYS.notices, notices);
    return comment;
  }

  // ---------- 질문 게시판 ----------
  function getQuestions() {
    return load(KEYS.board, []).sort((a, b) => b.createdAt - a.createdAt);
  }

  function addQuestion({ title, body, author }) {
    const list = load(KEYS.board, []);
    const q = {
      id: uid(),
      title: title.trim(),
      body: body.trim(),
      author: (author || "학생").trim(),
      createdAt: Date.now(),
      dateLabel: nowLabel(),
      resolved: false,
      replies: []
    };
    list.push(q);
    save(KEYS.board, list);
    return q;
  }

  function updateQuestion(id, { title, body }) {
    const list = load(KEYS.board, []);
    const q = list.find((item) => item.id === id);
    if (!q) return null;
    q.title = title.trim();
    q.body = body.trim();
    q.editedAt = Date.now();
    save(KEYS.board, list);
    return q;
  }

  function deleteQuestion(id) {
    const list = load(KEYS.board, []).filter((item) => item.id !== id);
    save(KEYS.board, list);
  }

  function addQuestionReply(questionId, { name, text }) {
    const list = load(KEYS.board, []);
    const q = list.find((item) => item.id === questionId);
    if (!q) return null;
    const reply = {
      id: uid(),
      name: (name || "선생님").trim(),
      text: text.trim(),
      createdAt: Date.now(),
      dateLabel: nowLabel()
    };
    q.replies.push(reply);
    save(KEYS.board, list);
    return reply;
  }

  function toggleQuestionResolved(questionId) {
    const list = load(KEYS.board, []);
    const q = list.find((item) => item.id === questionId);
    if (!q) return null;
    q.resolved = !q.resolved;
    save(KEYS.board, list);
    return q;
  }

  // ---------- 설정 ----------
  function getSettings() {
    return load(KEYS.settings, { myName: "", pushEnabled: false, teacherUnlocked: false });
  }

  function saveSettings(patch) {
    const current = getSettings();
    const next = Object.assign({}, current, patch);
    save(KEYS.settings, next);
    return next;
  }

  window.Store = {
    getNotices,
    addNotice,
    updateNotice,
    deleteNotice,
    addNoticeComment,
    getQuestions,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    addQuestionReply,
    toggleQuestionResolved,
    getSettings,
    saveSettings
  };
})();
