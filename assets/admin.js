(function () {
  var U = window.CtfUi;
  var api = window.CtfApi;
  var KEY = "minitrooper_admin_session";

  var loginView = document.getElementById("login-view");
  var dash = document.getElementById("dashboard");
  var form = document.getElementById("login-form");
  var formError = document.getElementById("login-error");
  var content = document.getElementById("dash-content");
  var liveEl = document.getElementById("live");
  var includeTest = document.getElementById("include-test");
  var modalRoot = document.createElement("div");
  document.body.appendChild(modalRoot);

  var session = sessionStorage.getItem(KEY);
  var data = null;
  var receivedAt = 0;
  var lastOk = 0;
  var poll = null;
  var loading = false;
  var busy = false;
  var modal = null;
  var broadcastDraft = "";
  var replyDrafts = {};
  var tierNames = { easy: "Easy", medium: "Medium", hard: "Medium-hard" };

  function showLogin(message) {
    session = null;
    sessionStorage.removeItem(KEY);
    if (poll) { clearInterval(poll); poll = null; }
    dash.classList.add("hidden");
    loginView.classList.remove("hidden");
    formError.textContent = message || "";
  }

  function showDash() {
    loginView.classList.add("hidden");
    dash.classList.remove("hidden");
    refresh();
    if (poll) clearInterval(poll);
    poll = setInterval(refresh, 10000);
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    btn.textContent = "Signing in...";
    formError.textContent = "";
    var res = await api.call("admin.login", {
      username: form.username.value.trim(),
      password: form.password.value
    });
    btn.disabled = false;
    btn.textContent = "Sign in";
    if (!res.ok) { formError.textContent = res.error || "Sign in failed."; return; }
    session = res.session;
    sessionStorage.setItem(KEY, session);
    form.password.value = "";
    showDash();
  });

  document.getElementById("refresh").addEventListener("click", refresh);
  includeTest.addEventListener("change", render);
  document.getElementById("logout").addEventListener("click", async function () {
    var s = session;
    showLogin("You signed out.");
    if (s) await api.call("admin.logout", { session: s });
  });

  function accept(res) {
    if (!res.ok) {
      if (res.code === "auth") { showLogin(res.error); return false; }
      U.toast(res.error || "Something went wrong.", "bad");
      return false;
    }
    data = res;
    receivedAt = Date.now();
    lastOk = Date.now();
    render();
    return true;
  }

  async function refresh() {
    if (!session || loading || busy) return;
    loading = true;
    var res = await api.call("admin.overview", { session: session });
    loading = false;
    if (!res.ok) {
      if (res.code === "auth") { showLogin(res.error); return; }
      liveEl.classList.add("stale");
      liveEl.querySelector(".live-text").textContent = "Connection problem, retrying";
      return;
    }
    accept(res);
  }

  async function act(action, payload, message) {
    if (busy) return false;
    busy = true;
    setBusy();
    var res = await api.call(action, Object.assign({ session: session }, payload || {}));
    busy = false;
    var ok = accept(res);
    setBusy();
    if (ok && message) U.toast(message);
    return ok;
  }

  function setBusy() {
    document.querySelectorAll("[data-busy]").forEach(function (el) { el.disabled = busy; });
  }

  function activeMs(p) {
    var ms = p.timer.elapsedMs || 0;
    if (p.timer.status === "running") ms += Date.now() - receivedAt;
    return ms;
  }

  function statusText(t) {
    if (t.status === "paused" && t.adminPaused) return "Paused by you";
    return { not_started: "Not started", running: "Running", paused: "Paused", finished: "Finished" }[t.status] || t.status;
  }

  function visiblePlayers() {
    return data.players.filter(function (p) { return p.role !== "test" || includeTest.checked; });
  }

  function qById(id) {
    for (var i = 0; i < data.questions.length; i++) if (data.questions[i].id === id) return data.questions[i];
    return null;
  }

  function pById(id) {
    for (var i = 0; i < data.players.length; i++) if (data.players[i].id === id) return data.players[i];
    return null;
  }

  function valueNow(q, s) {
    return Math.round(q.points * Math.max(0, 1 - 0.15 * s.hints - 0.25 * s.wrong));
  }

  function helpCount(p) {
    return data.questions.filter(function (q) { return p.questions[q.id].help; }).length;
  }

  function playerCard(p) {
    var t = p.totals;
    var pct = t.max ? (t.score / t.max) * 100 : 0;
    var tiers = ["easy", "medium", "hard"];
    var hc = helpCount(p);
    var controls = "";
    if (p.timer.status === "running" || (p.timer.status === "paused" && !p.timer.adminPaused)) {
      controls += '<button class="btn btn-sm" data-action="pause" data-player="' + p.id + '" data-busy>Pause timer</button>';
    }
    if (p.timer.status === "paused") {
      controls += '<button class="btn btn-sm btn-primary" data-action="resume" data-player="' + p.id + '" data-busy>Resume timer</button>';
    }
    controls += '<button class="btn btn-sm btn-danger" data-action="reset-ask" data-player="' + p.id + '" data-busy>Reset</button>';
    return '<section class="card pcard' + (hc || p.waiting ? " needs-help" : "") + '">' +
      '<div class="pcard-head"><div class="pcard-name">' + U.esc(p.name) + (p.role === "test" ? ' <span class="tag tag-warn" style="margin-left:6px">Test</span>' : "") +
      (hc ? ' <span class="tag tag-help">Needs approval (' + hc + ")</span>" : "") +
      (p.waiting ? ' <span class="tag tag-help">New message</span>' : "") + "</div>" +
      '<span class="pill ' + p.timer.status + (p.timer.adminPaused ? " admin" : "") + '">' + statusText(p.timer) + "</span></div>" +
      '<div class="score-line"><span class="big">' + U.num(t.score) + '</span><span class="of">/ ' + U.num(t.max) + " points</span></div>" +
      '<div class="bar"><span class="fill-ok" style="width:' + pct + '%"></span></div>' +
      '<div class="kv-grid">' +
      '<div class="kv"><div class="k">Solved</div><div class="v">' + t.solved + " / " + data.questions.length + "</div></div>" +
      '<div class="kv"><div class="k">Locked</div><div class="v">' + t.locked + "</div></div>" +
      '<div class="kv"><div class="k">Open</div><div class="v">' + t.open + "</div></div>" +
      '<div class="kv"><div class="k">Hints used</div><div class="v">' + t.hintsUsed + "</div></div>" +
      '<div class="kv"><div class="k">Wrong answers</div><div class="v">' + t.wrong + "</div></div>" +
      '<div class="kv"><div class="k">Active time</div><div class="v mono" data-timer="' + U.esc(p.id) + '">' + U.duration(activeMs(p)) + "</div></div>" +
      "</div>" +
      '<div class="tier-row">' + tiers.map(function (k) {
        var tt = t.tiers[k] || { solved: 0, total: 0 };
        return '<span class="tier-chip">' + tierNames[k] + " <strong>" + tt.solved + "/" + tt.total + "</strong></span>";
      }).join("") + "</div>" +
      '<div class="pcard-foot"><span>Started ' + (p.timer.startedAt ? U.clock(p.timer.startedAt) : "-") + (p.timer.finishedAt ? ", finished " + U.clock(p.timer.finishedAt) : "") + "</span>" +
      "<span>Last activity " + U.ago(p.lastActivity, data.serverTime + (Date.now() - receivedAt)) + "</span></div>" +
      '<div class="pcard-actions no-print">' + controls + "</div>" +
      "</section>";
  }

  function cell(p, q) {
    var qs = p.questions[q.id];
    var extra = [];
    if (qs.hints) extra.push(qs.hints + (qs.hints === 1 ? " hint" : " hints"));
    if (qs.wrong) extra.push(qs.wrong + " wrong");
    var meta = extra.join(", ");
    var inner;
    if (qs.status === "solved") {
      inner = '<span class="chip ok">+' + qs.earned + "</span>" +
        '<span class="meta">' + (qs.accepted ? "accepted" : "") + (qs.solvedAfterMs != null ? (qs.accepted ? ", " : "") + "at " + U.shortDuration(qs.solvedAfterMs) : "") + (meta ? ", " + meta : "") + "</span>";
    } else if (qs.status === "locked") {
      inner = '<span class="chip bad">Locked</span><span class="meta">' + meta + "</span>";
    } else if (qs.hints || qs.wrong) {
      inner = '<span class="chip prog">Working</span><span class="meta">' + meta + "</span>";
    } else {
      inner = '<span class="chip none">Open</span>';
    }
    if (qs.help) inner += '<span class="chip help">Approval</span>';
    return '<button class="cell cell-btn' + (qs.help ? " has-help" : "") + '" data-action="cell" data-player="' + p.id + '" data-qid="' + q.id + '" title="Manage ' + U.esc(p.name) + ", " + q.id + '">' + inner + "</button>";
  }

  function matrix(players) {
    var head = "<tr><th>Question</th><th>Points</th>" + players.map(function (p) { return "<th>" + U.esc(p.name) + "</th>"; }).join("") + "</tr>";
    var rows = data.questions.map(function (q) {
      return '<tr><td class="qcell"><span class="id">' + q.id + "</span>" + U.esc(q.title) + "</td><td>" + q.points + "</td>" +
        players.map(function (p) { return "<td>" + cell(p, q) + "</td>"; }).join("") + "</tr>";
    }).join("");
    return '<section class="card table-wrap"><table class="matrix"><thead>' + head + "</thead><tbody>" + rows + "</tbody></table></section>";
  }

  function helpQueue(players) {
    var items = [];
    players.forEach(function (p) {
      data.questions.forEach(function (q) {
        var h = p.questions[q.id].help;
        if (h) items.push({ p: p, q: q, h: h, s: p.questions[q.id] });
      });
    });
    items.sort(function (a, b) { return a.h.ts - b.h.ts; });
    if (!items.length) return '<section class="card"><div class="empty">No answers waiting for approval.</div></section>';
    return '<section class="card help-queue"><ul class="feed">' + items.map(function (it) {
      return '<li class="help-row"><span class="t">' + U.clock(it.h.ts) + '</span><span class="who">' + U.esc(it.p.name) + "</span>" +
        '<span class="what"><strong>' + it.q.id + "</strong> " + U.esc(it.q.title) +
        '<span class="approval-answer">Submitted answer: <code>' + U.esc(it.h.message) + "</code></span>" +
        '<span class="muted small">Accepting gives ' + valueNow(it.q, it.s) + " of " + it.q.points + " points. Rejecting counts as a wrong answer (" + it.s.wrong + " of 3 so far).</span>" +
        '<span class="help-actions"><button class="btn btn-sm btn-primary" data-action="accept" data-player="' + it.p.id + '" data-qid="' + it.q.id + '" data-busy>Accept</button>' +
        '<button class="btn btn-sm btn-danger" data-action="reject" data-player="' + it.p.id + '" data-qid="' + it.q.id + '" data-busy>Reject</button>' +
        '<button class="btn btn-sm btn-ghost" data-action="help-done" data-player="' + it.p.id + '" data-qid="' + it.q.id + '" data-busy>Dismiss</button>' +
        '<button class="btn btn-sm btn-ghost" data-action="cell" data-player="' + it.p.id + '" data-qid="' + it.q.id + '">Details</button></span></span></li>';
    }).join("") + "</ul></section>";
  }

  function conversations(players) {
    var list = players.slice().sort(function (a, b) {
      if (a.waiting !== b.waiting) return a.waiting ? -1 : 1;
      var la = a.messages.length ? a.messages[a.messages.length - 1].ts : 0;
      var lb = b.messages.length ? b.messages[b.messages.length - 1].ts : 0;
      return lb - la;
    });
    return '<div class="convo-grid">' + list.map(function (p) {
      var thread = p.messages.length ? p.messages.slice(-30).map(function (m) {
        return '<div class="bubble ' + (m.from === "organizer" ? "me" : "them") + '">' +
          '<div class="bubble-meta">' + (m.from === "organizer" ? "You" : U.esc(p.name)) + " &middot; " + U.clock(m.ts) + (m.qid ? " &middot; " + m.qid : "") + "</div>" +
          '<div class="bubble-text">' + U.esc(m.text) + "</div></div>";
      }).join("") : '<div class="empty small">No messages yet.</div>';
      return '<section class="card convo' + (p.waiting ? " waiting" : "") + '">' +
        '<div class="convo-head"><strong>' + U.esc(p.name) + "</strong>" + (p.role === "test" ? ' <span class="tag tag-warn">Test</span>' : "") +
        (p.waiting ? '<span class="tag tag-help">Waiting for your reply</span>' : "") + "</div>" +
        '<div class="thread" data-thread="' + p.id + '">' + thread + "</div>" +
        '<div class="reply-row"><input class="input" data-reply="' + p.id + '" maxlength="500" placeholder="Reply to ' + U.esc(p.name) + ' privately" value="' + U.esc(replyDrafts[p.id] || "") + '">' +
        '<button class="btn btn-primary btn-sm" data-action="reply" data-player="' + p.id + '" data-busy>Send</button></div>' +
        "</section>";
    }).join("") + "</div>";
  }

  function controlPanel() {
    var b = data.broadcast;
    var released = data.reviewReleased;
    return '<div class="control-grid no-print">' +
      '<section class="card card-pad"><h3 class="panel-h">Message to students</h3>' +
      (b ? '<div class="broadcast" style="margin:0 0 12px"><div class="broadcast-k">Showing now &middot; since ' + U.clock(b.ts) + '</div><div class="broadcast-t">' + U.esc(b.text) + "</div></div>"
         : '<p class="muted small">No message is showing right now.</p>') +
      '<div class="bc-row"><input class="input" id="bc-input" maxlength="240" placeholder="For example: Wiz is slow, give it a minute" value="' + U.esc(broadcastDraft) + '">' +
      '<button class="btn btn-primary" data-action="broadcast" data-busy>Send</button>' +
      (b ? '<button class="btn btn-ghost" data-action="broadcast-clear" data-busy>Remove</button>' : "") + "</div></section>" +
      '<section class="card card-pad"><h3 class="panel-h">Review after finishing</h3>' +
      '<p class="muted small">Finished students see an explanation for every question. ' +
      (data.allStudentsFinished ? "Both students have finished, so the review is already visible." : released ? "You released it, so finished students can see it now." : "It opens automatically when both students have finished.") + "</p>" +
      '<div style="margin-top:12px">' + (released
        ? '<button class="btn" data-action="review-off" data-busy>Hide review until both finish</button>'
        : '<button class="btn btn-primary" data-action="review-on" data-busy>Release review now</button>') + "</div></section>" +
      "</div>";
  }

  function describe(ev) {
    var admin = ev.detail === "admin";
    if (ev.type === "start") return "Started the timer";
    if (ev.type === "pause") return admin ? '<span class="ev-org">Timer paused by organizer</span>' : "Paused the timer";
    if (ev.type === "resume") return admin ? '<span class="ev-org">Timer resumed by organizer</span>' : "Resumed the timer";
    if (ev.type === "finish") return '<span class="ev-ok">Finished the CTF</span>';
    if (ev.type === "reset") return admin ? '<span class="ev-org">Progress reset by organizer</span>' : "Reset the test progress";
    if (ev.type === "hint") return '<span class="ev-hint">Opened hint ' + U.esc(ev.detail) + " on " + U.esc(ev.qid) + "</span>";
    if (ev.type === "correct") return '<span class="ev-ok">Solved ' + U.esc(ev.qid) + "</span>";
    if (ev.type === "wrong") return '<span class="ev-bad">Wrong answer on ' + U.esc(ev.qid) + "</span> <code>" + U.esc(ev.detail) + "</code>";
    if (ev.type === "accept") return '<span class="ev-org">Answer on ' + U.esc(ev.qid) + " accepted by organizer</span>";
    if (ev.type === "unlock") return '<span class="ev-org">' + U.esc(ev.qid) + " unlocked by organizer</span>";
    if (ev.type === "help") return '<span class="ev-help">Submitted for approval on ' + U.esc(ev.qid) + ":</span> <code>" + U.esc(ev.detail) + "</code>";
    if (ev.type === "help_cancel") return "Withdrew the approval request on " + U.esc(ev.qid);
    if (ev.type === "help_done") return '<span class="ev-org">Approval request on ' + U.esc(ev.qid) + " dismissed</span>";
    if (ev.type === "reject") return '<span class="ev-bad">Answer on ' + U.esc(ev.qid) + " rejected by organizer</span> <code>" + U.esc(ev.detail) + "</code>";
    if (ev.type === "broadcast") return ev.detail ? '<span class="ev-org">Message sent:</span> ' + U.esc(ev.detail) : '<span class="ev-org">Message removed</span>';
    if (ev.type === "msg") return '<span class="ev-help">Message' + (ev.qid ? " about " + U.esc(ev.qid) : "") + ":</span> " + U.esc(ev.detail);
    if (ev.type === "reply") return '<span class="ev-org">You replied:</span> ' + U.esc(ev.detail);
    if (ev.type === "review") return '<span class="ev-org">Review ' + (ev.detail === "on" ? "released" : "hidden") + "</span>";
    return U.esc(ev.type);
  }

  function feed() {
    var items = data.feed.filter(function (ev) { return ev.role !== "test" || includeTest.checked; }).slice(0, 50);
    if (!items.length) return '<section class="card"><div class="empty">' + (data.feedClearedAt ? "The log is empty. New activity shows up here as it happens." : "No activity yet. Events show up here as soon as the students start.") + "</div></section>";
    return '<section class="card"><ul class="feed">' + items.map(function (ev) {
      return '<li><span class="t">' + U.clock(ev.ts) + '</span><span class="who">' + U.esc(ev.name) + '</span><span class="what">' + describe(ev) + "</span></li>";
    }).join("") + "</ul></section>";
  }

  function questionStats(players) {
    var students = players.filter(function (p) { return p.role !== "test"; });
    var pool = students.length ? students : players;
    var rows = data.questions.map(function (q) {
      var solved = 0, wrong = 0, hints = 0;
      pool.forEach(function (p) { var s = p.questions[q.id]; if (s.status === "solved") solved++; wrong += s.wrong; hints += s.hints; });
      return { q: q, solved: solved, wrong: wrong, hints: hints, score: wrong * 2 + hints };
    }).filter(function (r) { return r.wrong || r.hints; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 6);
    if (!rows.length) return '<section class="card"><div class="empty">The questions that cause the most wrong answers and hints will appear here.</div></section>';
    return '<section class="card table-wrap"><table class="matrix"><thead><tr><th>Question</th><th>Wrong</th><th>Hints</th><th>Solved</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td class="qcell"><span class="id">' + r.q.id + "</span>" + U.esc(r.q.title) + "</td><td>" + r.wrong + "</td><td>" + r.hints + "</td><td>" + r.solved + " / " + pool.length + "</td></tr>";
      }).join("") + "</tbody></table></section>";
  }

  function renderModal() {
    if (!modal) { modalRoot.innerHTML = ""; return; }
    var html = "";
    if (modal.type === "clearfeed") {
      modalRoot.innerHTML = '<div class="overlay"><div class="card modal"><h2>Clear the live activity log?</h2>' +
        "<p>This hides all current entries from the Live activity list. Scores, timers, messages and help requests are not affected, and every event stays saved in your Google Sheet.</p>" +
        '<div class="modal-actions"><button class="btn btn-ghost" data-action="modal-close">Cancel</button><button class="btn btn-danger" data-action="clear-feed" data-busy>Clear log</button></div></div></div>';
      setBusy();
      return;
    }
    var p = pById(modal.player);
    if (!p) { modal = null; modalRoot.innerHTML = ""; return; }
    if (modal.type === "reset") {
      html = '<div class="overlay"><div class="card modal"><h2>Reset ' + U.esc(p.name) + "?</h2>" +
        "<p>This clears all of " + U.esc(p.name) + "'s answers, hints, help requests and timer. Their link keeps working and they start from the beginning. The old activity stays in the Sheet for your records.</p>" +
        '<div class="modal-actions"><button class="btn btn-ghost" data-action="modal-close">Cancel</button><button class="btn btn-danger" data-action="reset" data-player="' + p.id + '" data-busy>Reset ' + U.esc(p.name) + "</button></div></div></div>";
    } else if (modal.type === "cell") {
      var q = qById(modal.qid);
      var s = p.questions[q.id];
      var now = valueNow(q, s);
      var status = s.status === "solved" ? (s.accepted ? "Accepted by you" : "Solved") : s.status === "locked" ? "Locked after 3 wrong answers" : (s.hints || s.wrong) ? "Working on it" : "Not attempted";
      var actions = "";
      if (s.status !== "solved") {
        actions += '<div class="action-row"><div><strong>Accept answer</strong><div class="muted small">Marks it as solved and gives ' + now + " of " + q.points + " points (hints and wrong answers still count).</div></div>" +
          '<button class="btn btn-primary btn-sm" data-action="accept" data-player="' + p.id + '" data-qid="' + q.id + '" data-busy' + (p.timer.startedAt ? "" : " disabled") + ">Accept</button></div>";
      }
      if (s.status === "locked") {
        actions += '<div class="action-row"><div><strong>Unlock</strong><div class="muted small">Gives one more attempt. The penalty for the earlier wrong answers stays.</div></div>' +
          '<button class="btn btn-sm" data-action="unlock" data-player="' + p.id + '" data-qid="' + q.id + '" data-busy' + (p.timer.finishedAt ? " disabled" : "") + ">Unlock</button></div>";
      }
      if (s.help) {
        actions = '<div class="action-row approval"><div><strong>Answer waiting for approval</strong><div class="muted small">Submitted at ' + U.clock(s.help.ts) + ': <code class="inline-code">' + U.esc(s.help.message) + "</code></div></div>" +
          '<span class="help-btns"><button class="btn btn-sm btn-danger" data-action="reject" data-player="' + p.id + '" data-qid="' + q.id + '" data-busy>Reject (counts as wrong)</button>' +
          '<button class="btn btn-sm btn-ghost" data-action="help-done" data-player="' + p.id + '" data-qid="' + q.id + '" data-busy>Dismiss</button></span></div>' + actions;
      }
      if (!actions) actions = '<p class="muted small">Nothing to change here. This question is already solved.</p>';
      var recent = s.wrong ? data.feed.filter(function (ev) { return ev.player === p.id && ev.qid === q.id && ev.type === "wrong"; }).slice(0, Math.min(3, s.wrong)) : [];
      html = '<div class="overlay"><div class="card modal modal-wide"><div class="eyebrow">' + U.esc(p.name) + " &middot; " + q.id + "</div>" +
        '<h2 style="margin:6px 0 4px">' + U.esc(q.title) + "</h2>" +
        '<p class="muted small">' + status + " &middot; " + s.hints + " hints &middot; " + s.wrong + " wrong &middot; " + (s.status === "solved" ? s.earned + " points earned" : "worth " + now + " now") + "</p>" +
        (recent.length ? '<div class="recent">Recent wrong answers: ' + recent.map(function (ev) { return "<code>" + U.esc(ev.detail) + "</code>"; }).join(" ") + "</div>" : "") +
        '<div class="actions-list">' + actions + "</div>" +
        '<div class="modal-actions"><button class="btn btn-ghost" data-action="modal-close">Close</button></div></div></div>';
    }
    modalRoot.innerHTML = html;
    setBusy();
  }

  function render() {
    if (!data) return;
    var bc = document.getElementById("bc-input");
    var bcFocus = bc && document.activeElement === bc;
    if (bc) broadcastDraft = bc.value;
    var ae = document.activeElement;
    var replyFocus = ae && ae.dataset && ae.dataset.reply ? ae.dataset.reply : null;
    var players = visiblePlayers();
    content.innerHTML =
      '<div class="print-only print-title"><h1>BMW MiniTrooper CTF results</h1><p>Exported ' + new Date().toLocaleString() + "</p></div>" +
      controlPanel() +
      '<div class="no-print"><div class="section-head"><h2>Messages</h2><span class="muted small">Private conversations. Each student only sees their own.</span></div>' +
      conversations(players) + "</div>" +
      '<div class="no-print"><div class="section-head"><h2>Answers waiting for approval</h2><span class="muted small">Oldest first</span></div>' +
      helpQueue(players) + "</div>" +
      '<div class="section-head"><h2>Players</h2><span class="head-actions no-print"><button class="btn btn-sm" data-action="csv">Export CSV</button><button class="btn btn-sm" data-action="print">Download PDF</button></span></div>' +
      '<div class="player-grid">' + players.map(playerCard).join("") + "</div>" +
      '<div class="section-head"><h2>Question breakdown</h2><span class="muted small no-print">Click a cell to accept an answer, unlock a question or handle an approval request</span></div>' +
      matrix(players) +
      '<div class="two-col no-print">' +
      '<div><div class="section-head"><h2>Live activity</h2><span class="head-actions"><span class="muted small">' + (data.feedClearedAt ? "Cleared at " + U.clock(data.feedClearedAt) : "Newest first") + '</span><button class="btn btn-sm btn-danger" data-action="clear-feed-ask" data-busy>Clear log</button></span></div>' + feed() + "</div>" +
      '<div><div class="section-head"><h2>Toughest questions</h2><span class="muted small">Most wrong answers and hints</span></div>' + questionStats(players) + "</div>" +
      "</div>";
    var bc2 = document.getElementById("bc-input");
    if (bc2) {
      bc2.addEventListener("input", function () { broadcastDraft = bc2.value; });
      bc2.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); sendBroadcast(); } });
      if (bcFocus) { bc2.focus(); bc2.setSelectionRange(bc2.value.length, bc2.value.length); }
    }
    document.querySelectorAll("[data-reply]").forEach(function (inp) {
      inp.addEventListener("input", function () { replyDrafts[inp.dataset.reply] = inp.value; });
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); sendReply(inp.dataset.reply); } });
      if (replyFocus === inp.dataset.reply) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    document.querySelectorAll("[data-thread]").forEach(function (t) { t.scrollTop = t.scrollHeight; });
    renderModal();
    setBusy();
    liveEl.classList.remove("stale");
    liveEl.querySelector(".live-text").textContent = "Live, updated " + U.clock(lastOk);
  }

  function sendReply(pid) {
    var text = (replyDrafts[pid] || "").trim();
    if (!text) { U.toast("Type a reply first.", "bad"); return; }
    act("admin.reply", { player: pid, text: text }, "Reply sent.").then(function (ok) { if (ok) { replyDrafts[pid] = ""; render(); } });
  }

  function sendBroadcast() {
    var text = (broadcastDraft || "").trim();
    if (!text) { U.toast("Type a message first.", "bad"); return; }
    act("admin.broadcast", { text: text }, "Message sent to the students.").then(function (ok) { if (ok) { broadcastDraft = ""; render(); } });
  }

  function csvCell(v) {
    var s = String(v == null ? "" : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCsv() {
    var rows = [["player", "question", "title", "level", "max_points", "status", "points_earned", "hints", "wrong_answers", "solved_after", "accepted_by_organizer"]];
    data.players.filter(function (p) { return p.role !== "test" || includeTest.checked; }).forEach(function (p) {
      data.questions.forEach(function (q) {
        var s = p.questions[q.id];
        rows.push([p.name, q.id, q.title, tierNames[q.tier], q.points, s.status, s.earned, s.hints, s.wrong, s.solvedAfterMs != null ? U.duration(s.solvedAfterMs) : "", s.accepted ? "yes" : "no"]);
      });
      rows.push([p.name, "TOTAL", "", "", p.totals.max, p.timer.status, p.totals.score, p.totals.hintsUsed, p.totals.wrong, U.duration(activeMs(p)), ""]);
    });
    var text = rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n");
    var blob = new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "minitrooper-ctf-results-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function onClick(e) {
    var el = e.target.closest("[data-action]");
    if (!el || el.disabled) return;
    var a = el.dataset.action;
    var player = el.dataset.player;
    var qid = el.dataset.qid;
    if (a === "cell") { modal = { type: "cell", player: player, qid: qid }; renderModal(); return; }
    if (a === "modal-close") { modal = null; renderModal(); return; }
    if (a === "reset-ask") { modal = { type: "reset", player: player }; renderModal(); return; }
    if (a === "reset") { modal = null; act("admin.reset", { player: player }, "Progress reset."); return; }
    if (a === "pause") { act("admin.pause", { player: player }, "Timer paused."); return; }
    if (a === "resume") { act("admin.resume", { player: player }, "Timer resumed."); return; }
    if (a === "accept") { act("admin.accept", { player: player, qid: qid }, qid + " accepted.").then(function (ok) { if (ok) { modal = null; renderModal(); } }); return; }
    if (a === "unlock") { act("admin.unlock", { player: player, qid: qid }, qid + " unlocked.").then(function (ok) { if (ok) { modal = null; renderModal(); } }); return; }
    if (a === "help-done") { act("admin.help_done", { player: player, qid: qid }, "Request dismissed without a penalty.").then(function (ok) { if (ok && modal) { modal = null; renderModal(); } }); return; }
    if (a === "reject") { act("admin.reject", { player: player, qid: qid }, "Answer rejected. It counts as a wrong answer.").then(function (ok) { if (ok && modal) { modal = null; renderModal(); } }); return; }
    if (a === "broadcast") { sendBroadcast(); return; }
    if (a === "reply") { sendReply(player); return; }
    if (a === "broadcast-clear") { act("admin.broadcast", { text: "" }, "Message removed."); return; }
    if (a === "review-on") { act("admin.review", { on: true }, "Review released to finished students."); return; }
    if (a === "review-off") { act("admin.review", { on: false }, "Review hidden until both students finish."); return; }
    if (a === "csv") { exportCsv(); return; }
    if (a === "clear-feed-ask") { modal = { type: "clearfeed" }; renderModal(); return; }
    if (a === "clear-feed") { modal = null; renderModal(); act("admin.clear_feed", {}, "Activity log cleared."); return; }
    if (a === "print") { window.print(); return; }
  }

  content.addEventListener("click", onClick);
  modalRoot.addEventListener("click", onClick);

  setInterval(function () {
    if (!data) return;
    data.players.forEach(function (p) {
      var el = document.querySelector('[data-timer="' + p.id + '"]');
      if (el) el.textContent = U.duration(activeMs(p));
    });
    if (lastOk && Date.now() - lastOk > 35000) {
      liveEl.classList.add("stale");
      liveEl.querySelector(".live-text").textContent = "Last update " + U.clock(lastOk);
    }
  }, 1000);

  if (session) showDash(); else showLogin("");
})();
