// 데이터 레이어: 지금은 localStorage를 사용하지만,
// 나중에 실제 서버(API_BASE_URL)로 교체할 때 이 함수들의 내부 구현만 바꾸면 됩니다.
// (모든 함수가 값을 반환하는 형태라 화면 코드는 그대로 두고 fetch()로 바꿔치기할 수 있습니다)
(function () {
  const KEYS = {
    notices: "ourclass.notices",
    board: "ourclass.board",
    pizza: "ourclass.pizza",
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

  // ---------- 피제리아 점수판 ----------
  const SLICES_PER_PIZZA = 8;
  const DEFAULT_TEAMS = ["1모둠", "2모둠", "3모둠", "4모둠"];

  function getPizzaBoard() {
    let board = load(KEYS.pizza, null);
    if (!board) {
      board = {
        teams: DEFAULT_TEAMS.map((name) => ({ id: uid(), name, points: 0 }))
      };
      save(KEYS.pizza, board);
    }
    return board;
  }

  function addPizzaPoint(teamId, delta) {
    const board = getPizzaBoard();
    const team = board.teams.find((t) => t.id === teamId);
    if (!team) return null;
    team.points = Math.max(0, team.points + delta);
    save(KEYS.pizza, board);
    return team;
  }

  function addTeam(name) {
    const board = getPizzaBoard();
    const team = { id: uid(), name: name.trim(), points: 0 };
    board.teams.push(team);
    save(KEYS.pizza, board);
    return team;
  }

  function removeTeam(teamId) {
    const board = getPizzaBoard();
    board.teams = board.teams.filter((t) => t.id !== teamId);
    save(KEYS.pizza, board);
  }

  // ---------- 설정 ----------
  function getSettings() {
    return load(KEYS.settings, { myName: "", pushEnabled: false });
  }

  function saveSettings(patch) {
    const current = getSettings();
    const next = Object.assign({}, current, patch);
    save(KEYS.settings, next);
    return next;
  }

  window.Store = {
    SLICES_PER_PIZZA,
    getNotices,
    addNotice,
    addNoticeComment,
    getQuestions,
    addQuestion,
    addQuestionReply,
    toggleQuestionResolved,
    getPizzaBoard,
    addPizzaPoint,
    addTeam,
    removeTeam,
    getSettings,
    saveSettings
  };
})();
