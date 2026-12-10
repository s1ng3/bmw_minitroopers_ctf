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

  var session = sessionStorage.getItem(KEY);
  var data = null;
  var receivedAt = 0;
  var lastOk = 0;
  var poll = null;
  var loading = false;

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

  async function refresh() {
    if (!session || loading) return;
    loading = true;
    var res = await api.call("admin.overview", { session: session });
    loading = false;
    if (!res.ok) {
      if (res.code === "auth") { showLogin(res.error); return; }
      liveEl.classList.add("stale");
      liveEl.querySelector(".live-text").textContent = "Connection problem, retrying";
      return;
    }
    data = res;
    receivedAt = Date.now();
    lastOk = Date.now();
    render();
  }

  function activeMs(p) {
    var ms = p.timer.elapsedMs || 0;
    if (p.timer.status === "running") ms += Date.now() - receivedAt;
    return ms;
  }

  function statusText(s) {
    return { not_started: "Not started", running: "Running", paused: "Paused", finished: "Finished" }[s] || s;
  }

  function visiblePlayers() {
    return data.players.filter(function (p) { return p.role !== "test" || includeTest.checked; });
  }

  function playerCard(p) {
    var t = p.totals;
    var pct = t.max ? (t.score / t.max) * 100 : 0;
    var tiers = data.questions.reduce(function (acc, q) { if (acc.indexOf(q.tier) === -1) acc.push(q.tier); return acc; }, []);
    var tierNames = { easy: "Easy", medium: "Medium", hard: "Medium-hard" };
    return '<section class="card pcard">' +
      '<div class="pcard-head"><div class="pcard-name">' + U.esc(p.name) + (p.role === "test" ? ' <span class="tag tag-warn" style="margin-left:6px">Test</span>' : "") + "</div>" +
      '<span class="pill ' + p.timer.status + '">' + statusText(p.timer.status) + "</span></div>" +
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
      "</section>";
  }

  function cell(qs) {
    var extra = [];
    if (qs.hints) extra.push(qs.hints + (qs.hints === 1 ? " hint" : " hints"));
    if (qs.wrong) extra.push(qs.wrong + " wrong");
    var meta = extra.join(", ");
    if (qs.status === "solved") {
      return '<span class="cell"><span class="chip ok">+' + qs.earned + "</span>" +
        '<span class="meta">' + (qs.solvedAfterMs != null ? "at " + U.shortDuration(qs.solvedAfterMs) : "") + (meta ? (qs.solvedAfterMs != null ? ", " : "") + meta : "") + "</span></span>";
    }
    if (qs.status === "locked") return '<span class="cell"><span class="chip bad">Locked</span><span class="meta">' + meta + "</span></span>";
    if (qs.hints || qs.wrong) return '<span class="cell"><span class="chip prog">Working</span><span class="meta">' + meta + "</span></span>";
    return '<span class="cell"><span class="chip none">Open</span></span>';
  }

  function matrix(players) {
    var head = "<tr><th>Question</th><th>Points</th>" + players.map(function (p) { return "<th>" + U.esc(p.name) + "</th>"; }).join("") + "</tr>";
    var rows = data.questions.map(function (q) {
      return '<tr><td class="qcell"><span class="id">' + q.id + "</span>" + U.esc(q.title) + "</td><td>" + q.points + "</td>" +
        players.map(function (p) { return "<td>" + cell(p.questions[q.id]) + "</td>"; }).join("") + "</tr>";
    }).join("");
    return '<section class="card table-wrap"><table class="matrix"><thead>' + head + "</thead><tbody>" + rows + "</tbody></table></section>";
  }

  function describe(ev) {
    if (ev.type === "start") return "Started the timer";
    if (ev.type === "pause") return "Paused the timer";
    if (ev.type === "resume") return "Resumed the timer";
    if (ev.type === "finish") return '<span class="ev-ok">Finished the CTF</span>';
    if (ev.type === "reset") return "Reset the test progress";
    if (ev.type === "hint") return '<span class="ev-hint">Opened hint ' + U.esc(ev.detail) + " on " + U.esc(ev.qid) + "</span>";
    if (ev.type === "correct") return '<span class="ev-ok">Solved ' + U.esc(ev.qid) + "</span>";
    if (ev.type === "wrong") return '<span class="ev-bad">Wrong answer on ' + U.esc(ev.qid) + "</span> <code>" + U.esc(ev.detail) + "</code>";
    return U.esc(ev.type);
  }

  function feed() {
    var items = data.feed.filter(function (ev) { return ev.role !== "test" || includeTest.checked; }).slice(0, 40);
    if (!items.length) return '<section class="card"><div class="empty">No activity yet. Events show up here as soon as the students start.</div></section>';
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
    if (!rows.length) return '<section class="card"><div class="empty">Nothing to show yet. The questions that cause the most wrong answers and hints will appear here.</div></section>';
    return '<section class="card table-wrap"><table class="matrix"><thead><tr><th>Question</th><th>Wrong</th><th>Hints</th><th>Solved</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td class="qcell"><span class="id">' + r.q.id + "</span>" + U.esc(r.q.title) + "</td><td>" + r.wrong + "</td><td>" + r.hints + "</td><td>" + r.solved + " / " + pool.length + "</td></tr>";
      }).join("") + "</tbody></table></section>";
  }

  function render() {
    if (!data) return;
    var players = visiblePlayers();
    content.innerHTML =
      '<div class="section-head" style="margin-top:6px"><h2>Players</h2><span class="muted" style="font-size:13px">Updates every 10 seconds</span></div>' +
      '<div class="player-grid">' + players.map(playerCard).join("") + "</div>" +
      '<div class="section-head"><h2>Question breakdown</h2><span class="muted" style="font-size:13px">Points earned, time solved after start, hints and wrong answers</span></div>' +
      matrix(players) +
      '<div class="two-col">' +
      '<div><div class="section-head"><h2>Live activity</h2><span class="muted" style="font-size:13px">Newest first</span></div>' + feed() + "</div>" +
      '<div><div class="section-head"><h2>Toughest questions</h2><span class="muted" style="font-size:13px">Most wrong answers and hints</span></div>' + questionStats(players) + "</div>" +
      "</div>";
    liveEl.classList.remove("stale");
    liveEl.querySelector(".live-text").textContent = "Live, updated " + U.clock(lastOk);
  }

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
