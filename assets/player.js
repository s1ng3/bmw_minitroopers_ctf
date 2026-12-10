(function () {
  var C = window.CTF_CONTENT;
  var U = window.CtfUi;
  var api = window.CtfApi;
  var body = document.body;
  var mode = body.dataset.mode === "test" ? "test" : "student";
  var token = mode === "test" ? body.dataset.token : new URLSearchParams(location.search).get("p");

  var app = document.getElementById("app");
  var topRight = document.getElementById("topbar-right");

  var S = null;
  var receivedAt = 0;
  var view = "questions";
  var currentId = C.questions[0].id;
  var busy = false;
  var drafts = {};
  var feedback = {};
  var hintAsk = null;
  var modal = null;
  var lockTimer = null;
  var helpAsk = null;
  var helpDraft = "";
  var msgOpen = false;
  var msgDraft = "";
  var msgQid = "";
  var seenKey = "minitrooper_seen_" + (token || "");
  var seenTs = 0;
  try { seenTs = Number(localStorage.getItem(seenKey) || 0); } catch (e) { seenTs = 0; }
  var drawer = document.createElement("div");
  document.body.appendChild(drawer);
  var fab = document.createElement("button");
  fab.className = "chat-fab hidden";
  fab.type = "button";
  document.body.appendChild(fab);
  fab.addEventListener("click", function () { openMessages(view === "questions" && S && S.timer.status !== "not_started" ? currentId : ""); });

  function renderFab() {
    if (!S) { fab.classList.add("hidden"); return; }
    var unread = msgOpen ? 0 : unreadCount();
    fab.classList.toggle("hidden", msgOpen);
    fab.classList.toggle("has-unread", unread > 0);
    fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z"/></svg>' +
      "<span>Chat with the organizer</span>" + (unread ? '<span class="msg-badge">' + unread + "</span>" : "");
  }

  var byId = {};
  C.questions.forEach(function (q) { byId[q.id] = q; });
  var tierLabel = {};
  C.tiers.forEach(function (t) { tierLabel[t.key] = t.label; });

  function whereLabel(w) {
    if (w === "-" || !w) return "Research";
    return w;
  }

  function elapsedNow() {
    if (!S) return 0;
    var base = S.timer.elapsedMs || 0;
    if (S.timer.status === "running") base += Date.now() - receivedAt;
    return base;
  }

  function hintCost(q) { return Math.round(q.points * 0.15); }
  function wrongCost(q) { return Math.round(q.points * 0.25); }

  function notifyChanges(prev, next) {
    if (!prev) return;
    var pb = prev.broadcast ? prev.broadcast.ts : 0;
    var nb = next.broadcast ? next.broadcast.ts : 0;
    if (nb && nb !== pb) U.toast("New message from the organizer.");
    C.questions.forEach(function (q) {
      var a = prev.questions[q.id], b = next.questions[q.id];
      if (a.status !== "solved" && b.status === "solved" && b.accepted) U.toast("The organizer accepted " + q.id + ". +" + b.earned + " points.");
      if (a.status === "locked" && b.status === "open") U.toast("The organizer unlocked " + q.id + ". You have one more attempt.");
      if (a.help && !b.help && b.status === "open" && b.wrong > a.wrong) U.toast("The organizer rejected your answer on " + q.id + ". It counts as a wrong answer.");
      else if (a.help && !b.help && b.status === "locked") U.toast("The organizer rejected your answer on " + q.id + ". The question is now locked.");
      else if (a.help && !b.help && b.status === "open" && selfAction !== "help_cancel") U.toast("Your approval request on " + q.id + " was closed without a penalty.");
    });
    if (!prev.timer.adminPaused && next.timer.adminPaused) U.toast("The organizer paused your timer.");
    if (prev.timer.adminPaused && next.timer.status === "running") U.toast("The organizer resumed your timer.");
    if (!prev.review && next.review) U.toast("The review is now available in Results.");
    var pm = (prev.messages || []).length, nm = (next.messages || []).length;
    if (nm > pm && next.messages[nm - 1].from === "organizer" && !msgOpen) U.toast("New reply from the organizer. Open Messages to read it.");
  }

  function setState(next) {
    var prev = S;
    notifyChanges(prev, next);
    S = next;
    receivedAt = Date.now();
    if (S.timer.status === "not_started") view = "briefing";
    if (S.timer.status === "finished" && (!prev || prev.timer.status !== "finished")) view = "results";
    render();
  }

  async function load() {
    if (!token) {
      showError("This page needs your personal link. Please use the link the organizer sent you.");
      return;
    }
    var res = await api.call("state", { token: token });
    if (!res.ok) { showError(res.error); return; }
    var firstOpen = C.questions.find(function (q) { return res.questions[q.id].status === "open"; });
    if (firstOpen) currentId = firstOpen.id;
    setState(res);
  }

  var selfAction = "";

  async function act(action, data) {
    if (busy) return null;
    busy = true;
    selfAction = action;
    renderBusy();
    var res = await api.call(action, Object.assign({ token: token }, data || {}));
    busy = false;
    if (!res.ok) {
      renderBusy();
      U.toast(res.error || "Something went wrong.", "bad");
      return null;
    }
    setState(res);
    selfAction = "";
    return res;
  }

  function renderBusy() {
    document.querySelectorAll("[data-busy]").forEach(function (el) { el.disabled = busy; });
  }

  function showError(text) {
    topRight.innerHTML = "";
    app.innerHTML =
      '<div class="center-state"><div class="card">' +
      '<div class="eyebrow">Access problem</div>' +
      '<h2 style="margin:10px 0 12px">We could not open your CTF</h2>' +
      "<p>" + U.esc(text) + "</p>" +
      '<button class="btn" data-action="reload" style="margin-top:12px">Try again</button>' +
      "</div></div>";
  }

  function renderTop() {
    var t = S.timer;
    var timerButtons = "";
    if (t.status === "not_started") {
      timerButtons = '<button class="btn btn-primary btn-sm btn-round" data-action="start" data-busy>Start timer</button>';
    } else if (t.status === "running") {
      timerButtons = '<button class="btn btn-sm btn-round" data-action="pause" data-busy>Pause</button>' +
        '<button class="btn btn-sm btn-round btn-ghost" data-action="finish-ask" data-busy>Finish</button>';
    } else if (t.status === "paused" && t.adminPaused) {
      timerButtons = '<span class="tag tag-warn">Paused by organizer</span>';
    } else if (t.status === "paused") {
      timerButtons = '<button class="btn btn-primary btn-sm btn-round" data-action="resume" data-busy>Resume</button>';
    } else {
      timerButtons = '<span class="tag tag-ice">Finished</span>';
    }
    var done = S.totals.solved + S.totals.locked;
    var unread = msgOpen ? 0 : unreadCount();
    renderFab();
    topRight.innerHTML =
      '<button class="btn btn-sm btn-round msg-btn" data-action="msg-open">Ask the organizer' + (unread ? '<span class="msg-badge">' + unread + "</span>" : "") + "</button>" +
      '<div class="player-chip">Player <strong>' + U.esc(S.player.name) + "</strong></div>" +
      '<div class="stat-inline"><span class="label">Score</span><span class="value">' + U.num(S.totals.score) + " <small>/ " + U.num(S.totals.max) + "</small></span></div>" +
      '<div class="stat-inline"><span class="label">Progress</span><span class="value">' + done + " <small>/ " + C.questions.length + "</small></span></div>" +
      '<div class="timer" data-status="' + t.status + '" title="The timer only measures how long you take. There is no time limit.">' +
      '<span class="timer-dot"></span><span class="timer-value" id="timer-value">' + U.duration(elapsedNow()) + "</span>" +
      timerButtons + "</div>";
  }

  function unreadCount() {
    return (S && S.messages ? S.messages : []).filter(function (m) { return m.from === "organizer" && m.ts > seenTs; }).length;
  }

  function markSeen() {
    var last = 0;
    (S.messages || []).forEach(function (m) { if (m.from === "organizer" && m.ts > last) last = m.ts; });
    if (last > seenTs) {
      seenTs = last;
      try { localStorage.setItem(seenKey, String(last)); } catch (e) {}
    }
  }

  function renderDrawer() {
    if (!msgOpen || !S) { drawer.innerHTML = ""; return; }
    var active = document.activeElement;
    var hadFocus = active && active.id === "msg-text";
    var a = hadFocus ? active.selectionStart : 0, b = hadFocus ? active.selectionEnd : 0;
    var msgs = S.messages || [];
    var thread = msgs.length ? msgs.map(function (m) {
      return '<div class="bubble ' + (m.from === "player" ? "me" : "them") + '">' +
        '<div class="bubble-meta">' + (m.from === "player" ? "You" : "Organizer") + " &middot; " + U.clock(m.ts) + (m.qid ? " &middot; " + m.qid : "") + "</div>" +
        '<div class="bubble-text">' + U.esc(m.text) + "</div></div>";
    }).join("") : '<div class="empty">No messages yet. Ask anything: about a question, the lab, Wiz, or the rules.</div>';
    var options = '<option value="">General question</option>' + C.questions.map(function (q) {
      return '<option value="' + q.id + '"' + (msgQid === q.id ? " selected" : "") + ">" + q.id + " " + U.esc(q.title) + "</option>";
    }).join("");
    drawer.innerHTML = '<div class="drawer-backdrop" data-action="msg-close"></div>' +
      '<aside class="drawer card" role="dialog" aria-label="Messages with the organizer">' +
      '<div class="drawer-head"><div><div class="eyebrow">Private</div><h2>Messages with the organizer</h2></div>' +
      '<button class="btn btn-sm btn-ghost" data-action="msg-close">Close</button></div>' +
      '<p class="muted small drawer-note">Only you and the organizer can see this conversation. Asking costs no points.</p>' +
      '<div class="thread" id="thread">' + thread + "</div>" +
      '<div class="composer"><label class="muted small" for="msg-qid">About</label>' +
      '<select class="input" id="msg-qid">' + options + "</select>" +
      '<textarea class="input" id="msg-text" rows="3" maxlength="500" placeholder="Type your question...">' + U.esc(msgDraft) + "</textarea>" +
      '<div class="composer-row"><span class="muted small">Enter to send, Shift+Enter for a new line</span><button class="btn btn-primary btn-sm" data-action="msg-send" data-busy>Send</button></div></div>' +
      "</aside>";
    var th = document.getElementById("thread");
    if (th) th.scrollTop = th.scrollHeight;
    var ta = document.getElementById("msg-text");
    var sel = document.getElementById("msg-qid");
    ta.addEventListener("input", function () { msgDraft = ta.value; });
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } });
    sel.addEventListener("change", function () { msgQid = sel.value; });
    if (hadFocus) { ta.focus(); try { ta.setSelectionRange(a, b); } catch (e) {} }
    markSeen();
    renderFab();
    renderBusy();
  }

  function openMessages(qid) {
    msgOpen = true;
    if (qid !== undefined) msgQid = qid;
    renderTop();
    renderDrawer();
    var ta = document.getElementById("msg-text");
    if (ta) ta.focus();
    poll();
  }

  async function sendMessage() {
    var text = (msgDraft || "").trim();
    if (!text) { U.toast("Type a message first.", "bad"); return; }
    var res = await act("message", { text: text, qid: msgQid });
    if (res) { msgDraft = ""; renderDrawer(); }
  }

  function paragraphs(list) {
    return (list || []).map(function (p) { return "<p>" + U.esc(p) + "</p>"; }).join("");
  }

  function copyRow(label, value) {
    return '<div class="cred"><span class="cred-k">' + label + '</span><code class="cred-v">' + U.esc(value) + '</code>' +
      '<button class="btn btn-sm btn-ghost" data-action="copy" data-value="' + U.esc(value) + '">Copy</button></div>';
  }

  function renderBriefing() {
    var notStarted = S.timer.status === "not_started";
    var a = S.access || {};
    var hero =
      '<section class="card brief-hero">' +
      '<div class="brief-hero-text">' +
      '<div class="eyebrow">Capture the Flag</div>' +
      "<h1>" + U.esc(C.title) + " <span>" + U.esc(C.subtitle) + "</span></h1>" +
      '<p class="lead">A beginner-friendly security treasure hunt. Find 16 flags hidden in a code lab and the Wiz portal.</p>' +
      (notStarted
        ? '<div class="hero-actions"><button class="btn btn-primary btn-lg" data-action="start" data-busy>Start the CTF</button><span class="muted small">No time limit. The timer only measures your time.</span></div>'
        : '<div class="hero-actions"><button class="btn btn-primary" data-action="tab" data-tab="questions">Back to the questions</button></div>') +
      "</div>" +
      '<div class="brief-stats">' +
      '<div><strong>16</strong><span>flags</span></div>' +
      '<div><strong>3,000</strong><span>points</span></div>' +
      '<div><strong>2</strong><span>hints each</span></div>' +
      '<div><strong>3</strong><span>attempts each</span></div>' +
      "</div></section>";

    var mission =
      '<section class="card card-pad">' +
      '<h2 class="brief-h">The mission</h2>' +
      '<p>The "Beyond AI" website runs on a library with a critical vulnerability, and someone left cloud keys in its code. You are the security team: collect the evidence.</p>' +
      '<div class="where-row">' +
      '<div class="where"><span class="tag tag-ice">LAB</span><span>The Instruqt code lab: files, Pull Request #42 and the terminal</span></div>' +
      '<div class="where"><span class="tag tag-ice">WIZ</span><span>The Wiz security portal: issues, resources and their details</span></div>' +
      "</div></section>";

    var setup =
      '<section class="card card-pad">' +
      '<h2 class="brief-h">Get set up</h2>' +
      '<div class="steps">' +
      '<div class="step"><div class="step-n">1</div><div class="step-body"><div class="step-t">Open the lab</div><p>Press Start inside the lab.</p>' +
      '<a class="btn btn-sm" href="' + U.esc(a.labUrl) + '" target="_blank" rel="noopener">Open the lab</a></div></div>' +
      '<div class="step"><div class="step-n">2</div><div class="step-body"><div class="step-t">Open Wiz side by side</div><p>Right-click the button and choose "Open link in split view".</p>' +
      '<a class="btn btn-sm" href="' + U.esc(a.wizUrl) + '" target="_blank" rel="noopener">Open the Wiz portal</a></div></div>' +
      '<div class="step"><div class="step-n">3</div><div class="step-body"><div class="step-t">Log in to Wiz</div>' +
      copyRow("User", a.wizUser) + copyRow("Pass", a.wizPass) + "</div></div>" +
      "</div></section>";

    var scoring =
      '<section class="card card-pad">' +
      '<h2 class="brief-h">How scoring works</h2>' +
      '<div class="rule-tiles">' +
      '<div class="rule"><strong>-15%</strong><span>per hint you open</span></div>' +
      '<div class="rule"><strong>-25%</strong><span>per wrong answer</span></div>' +
      '<div class="rule"><strong>3 strikes</strong><span>locks the question at 0</span></div>' +
      '<div class="rule"><strong>Never below 0</strong><span>other points stay safe</span></div>' +
      "</div>" +
      '<p class="muted small" style="margin-top:14px">Easy 100, medium 200, medium-hard 300 points. Solve in any order. Capitals don\'t matter, and you can type or paste answers.</p>' +
      "</section>";

    var tips =
      '<details class="card fold"><summary>Tips for first-timers</summary><div class="fold-body"><ul class="clean">' +
      "<li>Hover anything underlined or marked in red. Details hide in pop-ups.</li>" +
      "<li>In Wiz, start from Issues and use the search box with names or IDs from the lab.</li>" +
      "<li>Clicking an issue opens a side panel. Scroll down and check its tabs.</li>" +
      "<li>Claude Code can explain new words, but it can't see the lab or Wiz for you.</li>" +
      "<li>Stuck? A hint costs less than a wrong guess.</li>" +
      "<li>Only look around in Wiz. Please don't change anything.</li>" +
      "</ul></div></details>";

    var glossary =
      '<details class="card fold"><summary>Mini glossary</summary><div class="fold-body"><dl class="gloss">' +
      "<div><dt>CVE</dt><dd>Public ID of one security bug</dd></div>" +
      "<div><dt>CVSS</dt><dd>Severity score from 0 to 10</dd></div>" +
      "<div><dt>RCE</dt><dd>An attacker runs commands on your server</dd></div>" +
      "<div><dt>Package</dt><dd>A ready-made library, listed in package.json</dd></div>" +
      "<div><dt>Secret</dt><dd>A password, key or token</dd></div>" +
      "<div><dt>Container</dt><dd>An app packed with everything it needs</dd></div>" +
      "<div><dt>Kubernetes</dt><dd>Runs many containers. EKS is Amazon's version</dd></div>" +
      "<div><dt>Pull Request</dt><dd>A proposed code change, reviewed before merging</dd></div>" +
      "</dl></div></details>";

    return '<div class="brief">' + hero +
      '<div class="brief-grid">' + mission + scoring + "</div>" +
      setup +
      '<div class="brief-grid">' + tips + glossary + "</div>" +
      "</div>";
  }

  function statusIcon(qs) {
    if (qs.status === "solved") return U.icons.solved;
    if (qs.status === "locked") return U.icons.locked;
    if (qs.wrong > 0 || qs.hints > 0) return U.icons.progress;
    return U.icons.open;
  }

  function renderSidebar() {
    var t = S.totals;
    var okPct = (t.solved / C.questions.length) * 100;
    var lockPct = (t.locked / C.questions.length) * 100;
    var html = '<aside class="card sidebar">' +
      '<div class="progress-block">' +
      '<div class="progress-row"><span>Solved <strong>' + t.solved + "</strong> &middot; Locked <strong>" + t.locked + "</strong></span><span><strong>" + t.open + "</strong> open</span></div>" +
      '<div class="bar"><span class="fill-ok" style="width:' + okPct + '%"></span><span class="fill-lock" style="width:' + lockPct + '%"></span></div>' +
      "</div>";
    C.tiers.forEach(function (tier) {
      var items = C.questions.filter(function (q) { return q.tier === tier.key; });
      var solved = items.filter(function (q) { return S.questions[q.id].status === "solved"; }).length;
      html += '<div class="nav-group"><div class="nav-group-title"><span>' + U.esc(tier.label) + " &middot; " + tier.points + " pts</span><span>" + solved + "/" + items.length + "</span></div>";
      items.forEach(function (q) {
        var qs = S.questions[q.id];
        var cls = "nav-item" + (qs.status === "solved" ? " is-solved" : qs.status === "locked" ? " is-locked" : "") + (qs.help ? " has-help" : "");
        var pts = qs.status === "solved" ? "+" + qs.earned : qs.status === "locked" ? "0" : qs.value;
        html += '<button class="' + cls + '" data-action="go" data-id="' + q.id + '"' + (q.id === currentId ? ' aria-current="true"' : "") + ">" +
          '<span class="status-icon">' + statusIcon(qs) + "</span>" +
          '<span class="nav-id">' + q.id + "</span>" +
          '<span class="nav-title">' + U.esc(q.title) + "</span>" +
          '<span class="nav-pts">' + pts + "</span></button>";
      });
      html += "</div>";
    });
    return html + "</aside>";
  }

  function ghostHtml(q, typed) {
    var pattern = q.pattern;
    var rest = typed.length < pattern.length ? pattern.slice(typed.length) : "";
    if (q.free) rest += typed.length <= pattern.length ? "..." : "";
    return '<span class="typed">' + U.esc(typed) + "</span>" + U.esc(rest);
  }

  function renderHints(q, qs) {
    var open = qs.status === "open";
    var running = S.timer.status === "running";
    var html = '<div class="hints"><div class="hints-title"><h3>Hints</h3><span class="muted" style="font-size:13px">Each hint costs 15% of this question (' + hintCost(q) + " pts). Hint 2 unlocks after hint 1.</span></div>";
    [1, 2].forEach(function (level) {
      var unlocked = qs.hints >= level;
      var text = unlocked ? qs.hintTexts[level - 1] : "";
      html += '<div class="hint-card' + (unlocked ? " open" : "") + '"><div class="hint-head"><div><div class="hint-name">Hint ' + level + "</div>";
      if (unlocked) {
        html += '<div class="hint-cost">Unlocked, -' + hintCost(q) + " pts</div></div></div>";
        html += '<div class="hint-text">' + U.esc(text) + "</div>";
      } else if (!open) {
        html += '<div class="hint-cost">Not used</div></div></div>';
      } else {
        var canOpen = qs.hints === level - 1;
        var label = canOpen ? "Unlock hint " + level : "Unlock hint 1 first";
        html += '<div class="hint-cost">Costs ' + hintCost(q) + " pts</div></div>" +
          '<button class="btn btn-sm" data-action="hint-ask" data-level="' + level + '" data-busy' + (canOpen && running ? "" : " disabled") + ">" + label + "</button></div>";
        if (hintAsk && hintAsk.id === q.id && hintAsk.level === level) {
          html += '<div class="hint-confirm">Opening this hint lowers the value of ' + q.id + " by " + hintCost(q) + " points." +
            '<button class="btn btn-sm btn-primary" data-action="hint" data-level="' + level + '" data-busy>Unlock</button>' +
            '<button class="btn btn-sm btn-ghost" data-action="hint-cancel">Cancel</button></div>';
        }
      }
      html += "</div>";
    });
    return html + "</div>";
  }

  function renderHelp(q, qs) {
    if (qs.status !== "open" || S.timer.status === "finished") return "";
    if (qs.help) {
      return '<div class="help-card sent"><div><div class="hint-name">Waiting for approval</div>' +
        '<div class="hint-cost">You submitted <code class="inline-code">' + U.esc(qs.help.message) + "</code> at " + U.clock(qs.help.ts) +
        ". The organizer will accept or reject it. A rejected answer counts as a wrong answer.</div></div>" +
        '<button class="btn btn-sm btn-ghost" data-action="help-cancel" data-busy>Withdraw</button></div>';
    }
    if (helpAsk === q.id) {
      return '<div class="help-card"><div class="hint-name">Submit an answer for manual approval</div>' +
        '<div class="hint-cost" style="width:100%">Use this if you are sure your answer is right but it is not accepted. The organizer checks it by hand. If it is rejected, it counts as a wrong answer (-25%).</div>' +
        '<input class="input input-mono" id="help-msg" maxlength="200" placeholder="Your answer" value="' + U.esc(helpDraft) + '">' +
        '<div class="hint-confirm" style="color:var(--muted)">' +
        '<button class="btn btn-sm btn-primary" data-action="help-send" data-busy>Submit for approval</button>' +
        '<button class="btn btn-sm btn-ghost" data-action="help-close">Cancel</button></div></div>';
    }
    return '<div class="help-card"><div><div class="hint-name">Stuck?</div><div class="hint-cost">Sure your answer is right but it is not accepted? Submit it for manual approval. Have a question? Send the organizer a private message.</div></div>' +
      '<span class="help-btns"><button class="btn btn-sm btn-ghost" data-action="msg-about">Send a message</button><button class="btn btn-sm" data-action="help-ask"' + (S.timer.status === "running" ? "" : " disabled") + '>Submit for approval</button></span></div>';
  }

  function renderBroadcast() {
    if (!S.broadcast) return "";
    return '<div class="broadcast"><div class="broadcast-k">Message from the organizer &middot; ' + U.clock(S.broadcast.ts) + '</div><div class="broadcast-t">' + U.esc(S.broadcast.text) + "</div></div>";
  }

  function statusText(qs) {
    if (qs.status === "solved") return qs.accepted ? "Accepted" : "Solved";
    if (qs.status === "locked") return "Locked";
    return "Not solved";
  }

  function renderResults() {
    var t = S.totals;
    var rows = C.questions.map(function (q) {
      var qs = S.questions[q.id];
      var cls = qs.status === "solved" ? "ok" : qs.status === "locked" ? "bad" : "none";
      return "<tr><td class=\"qcell\"><span class=\"id\">" + q.id + "</span>" + U.esc(q.title) + "</td>" +
        '<td><span class="chip-s ' + cls + '">' + statusText(qs) + "</span></td>" +
        "<td>" + qs.earned + " / " + q.points + "</td><td>" + qs.hints + "</td><td>" + qs.wrong + "</td>" +
        "<td>" + (qs.solvedAfterMs != null ? U.shortDuration(qs.solvedAfterMs) : "-") + "</td></tr>";
    }).join("");
    var review = "";
    if (S.review) {
      review = '<div class="section-head"><h2>Review</h2><span class="muted small">What each flag was and why it matters</span></div><div class="review-list">' +
        C.questions.map(function (q) {
          var qs = S.questions[q.id];
          return '<div class="card review-item"><div class="review-head"><span class="tag tag-ice">' + q.id + "</span><strong>" + U.esc(q.title) + '</strong><span class="chip-s ' + (qs.status === "solved" ? "ok" : qs.status === "locked" ? "bad" : "none") + '">' + statusText(qs) + "</span></div>" +
            '<p class="muted small" style="margin:8px 0 6px">' + U.esc(q.question) + "</p><p>" + U.esc(qs.explanation) + "</p></div>";
        }).join("") + "</div>";
    } else {
      review = '<div class="card card-pad no-print" style="margin-top:18px"><strong>Review coming soon</strong><p class="muted" style="margin-top:6px">Explanations for every question appear here once both students have finished, or when the organizer releases them.</p></div>';
    }
    return '<section class="card card-pad results-head">' +
      '<div class="results-top"><div><div class="eyebrow">Results</div><h2 style="margin-top:6px">' + U.esc(S.player.name) + ", well done</h2>" +
      '<p class="muted small" style="margin-top:4px">' + U.esc(C.title) + " &middot; " + U.esc(C.subtitle) + (S.timer.finishedAt ? " &middot; finished " + new Date(S.timer.finishedAt).toLocaleString() : "") + "</p></div>" +
      '<button class="btn no-print" data-action="print">Download PDF</button></div>' +
      '<div class="summary">' +
      '<div class="mini-stat"><div class="num">' + U.num(t.score) + '</div><div class="cap">points of ' + U.num(t.max) + "</div></div>" +
      '<div class="mini-stat"><div class="num">' + U.duration(S.timer.elapsedMs) + '</div><div class="cap">total time</div></div>' +
      '<div class="mini-stat"><div class="num">' + t.solved + " / " + C.questions.length + '</div><div class="cap">solved</div></div>' +
      '<div class="mini-stat"><div class="num">' + t.hintsUsed + " &middot; " + t.wrong + '</div><div class="cap">hints &middot; wrong answers</div></div>' +
      "</div></section>" +
      '<section class="card table-wrap" style="margin-top:18px"><table class="matrix"><thead><tr><th>Question</th><th>Result</th><th>Points</th><th>Hints</th><th>Wrong</th><th>Solved after</th></tr></thead><tbody>' + rows + "</tbody></table></section>" +
      review;
  }

  function renderQuestion() {
    var q = byId[currentId];
    var qs = S.questions[q.id];
    var idx = C.questions.indexOf(q);
    var running = S.timer.status === "running";
    var statusTag = qs.status === "solved" ? '<span class="tag tag-ok">Solved</span>'
      : qs.status === "locked" ? '<span class="tag tag-bad">Locked</span>'
      : (qs.wrong || qs.hints) ? '<span class="tag tag-warn">In progress</span>' : "";
    var valueNow = qs.status === "open" ? qs.value : qs.earned;
    var valueCap = qs.status === "solved" ? "points earned" : qs.status === "locked" ? "points" : "points if solved now";
    var tier = C.tiers.find(function (t) { return t.key === q.tier; });

    var html = '<section class="card qpanel">' +
      '<div class="qmeta"><span class="tag tag-ice">' + q.id + "</span><span class=\"tag\">" + U.esc(tierLabel[q.tier]) + '</span><span class="tag">' + U.esc(whereLabel(q.where)) + "</span>" + statusTag + "</div>" +
      '<div class="qhead"><h2 class="qtitle">' + U.esc(q.title) + "</h2>" +
      '<div class="qvalue"><div class="now">' + valueNow + '</div><div class="of">' + valueCap + " &middot; max " + q.points + "</div></div></div>" +
      (tier && tier.note ? '<p class="muted" style="margin-top:8px">' + U.esc(tier.note) + "</p>" : "") +
      '<div class="qbody">' + paragraphs(q.body) + "</div>";

    if (qs.status === "solved") {
      html += '<div class="result-box ok"><span class="status-icon">' + U.icons.solved + '</span><div><div class="big">' + (qs.accepted ? "Accepted by the organizer." : "Solved.") + " You earned " + qs.earned + " points.</div>" +
        '<div class="sub">' + U.esc(q.question) + (qs.answer ? " Your answer: <code>" + U.esc(qs.answer) + "</code>" : "") + "</div></div></div>";
    } else if (qs.status === "locked") {
      html += '<div class="result-box bad"><span class="status-icon">' + U.icons.locked + '</span><div><div class="big">Locked after 3 wrong answers.</div>' +
        '<div class="sub">This question scores 0 points. Your other points are safe, so keep going.</div></div></div>';
    } else {
      var typed = drafts[q.id] || "";
      html += '<div class="question-box"><div class="q">' + U.esc(q.question) + "</div>" +
        '<div class="answer-row"><div class="answer-field">' +
        '<div class="answer-ghost" id="ghost" aria-hidden="true">' + ghostHtml(q, typed) + "</div>" +
        '<input class="input-answer has-ghost" id="answer" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Your answer" value="' + U.esc(typed) + '"' + (running ? "" : " disabled") + ">" +
        "</div>" +
        '<button class="btn btn-primary" data-action="submit" data-busy' + (running ? "" : " disabled") + ">Submit answer</button></div>" +
        '<div class="answer-help">' + (running
          ? "The grey shape shows what the answer looks like: every _ is one letter or digit" + (q.free ? ", and ... means the rest can be any length" : "") + ". Type or paste the whole answer, including symbols. Capitals don't matter."
          : "Press Resume on the timer to answer this question.") + "</div>" +
        '<div class="strikes"><span class="strike-dots">' +
        [0, 1, 2].map(function (i) { return '<span class="' + (i < qs.wrong ? "used" : "") + '"></span>'; }).join("") +
        "</span><span>Wrong answers: " + qs.wrong + " of 3. Each costs 25% (" + wrongCost(q) + " pts). The 3rd one locks the question.</span></div>";
      var fb = feedback[q.id];
      html += '<div class="feedback' + (fb ? " show " + fb.kind : "") + '" id="feedback">' + (fb ? U.esc(fb.text) : "") + "</div></div>";
    }

    if (qs.explanation) {
      html += '<div class="explain"><div class="explain-t">What you found and why it matters</div><p>' + U.esc(qs.explanation) + "</p></div>";
    }
    html += renderHints(q, qs);
    html += renderHelp(q, qs);
    html += '<div class="qnav">' +
      '<button class="btn btn-ghost" data-action="go" data-id="' + (idx > 0 ? C.questions[idx - 1].id : "") + '"' + (idx > 0 ? "" : " disabled") + ">Previous</button>" +
      '<button class="btn" data-action="go" data-id="' + (idx < C.questions.length - 1 ? C.questions[idx + 1].id : "") + '"' + (idx < C.questions.length - 1 ? "" : " disabled") + ">Next question</button>" +
      "</div></section>";
    return html;
  }

  function renderTabs() {
    return '<div class="tabs no-print" role="tablist">' +
      '<button class="tab" role="tab" data-action="tab" data-tab="questions" aria-selected="' + (view === "questions") + '">Questions</button>' +
      (S.timer.status === "finished" ? '<button class="tab" role="tab" data-action="tab" data-tab="results" aria-selected="' + (view === "results") + '">Results</button>' : "") +
      '<button class="tab" role="tab" data-action="tab" data-tab="briefing" aria-selected="' + (view === "briefing") + '">Briefing</button>' +
      "</div>";
  }

  function renderTestBanner() {
    if (mode !== "test") return "";
    return '<div class="banner"><span>Test mode. This progress is separate from the students and does not appear in their results. You can reset it at any time.</span>' +
      '<button class="btn btn-sm btn-danger" data-action="reset-ask" data-busy>Reset test progress</button></div>';
  }

  function renderModal() {
    if (!modal) return "";
    if (modal === "finish") {
      return '<div class="overlay"><div class="card modal"><h2>Finish the CTF?</h2>' +
        "<p>The timer stops for good and you can't answer any more questions. Your score so far is " + U.num(S.totals.score) + " points with " + S.totals.open + " questions still open.</p>" +
        '<div class="modal-actions"><button class="btn btn-ghost" data-action="modal-close">Keep playing</button><button class="btn btn-primary" data-action="finish" data-busy>Yes, finish</button></div></div></div>';
    }
    if (modal === "reset") {
      return '<div class="overlay"><div class="card modal"><h2>Reset test progress?</h2>' +
        "<p>This clears the test player's answers, hints and timer. Student progress is not affected.</p>" +
        '<div class="modal-actions"><button class="btn btn-ghost" data-action="modal-close">Cancel</button><button class="btn btn-danger" data-action="reset" data-busy>Reset</button></div></div></div>';
    }
    return "";
  }

  function renderPaused() {
    if (S.timer.status !== "paused" || view !== "questions") return "";
    if (S.timer.adminPaused) {
      return '<div class="overlay"><div class="card modal" style="text-align:center"><div class="eyebrow">Timer paused</div>' +
        '<h2 style="margin:8px 0 10px">The organizer paused your timer</h2>' +
        "<p>Your progress is saved. The questions come back as soon as the organizer resumes your timer.</p>" +
        renderBroadcast() +
        '<div class="modal-actions" style="justify-content:center"><button class="btn btn-ghost" data-action="tab" data-tab="briefing">Read the briefing</button></div></div></div>';
    }
    return '<div class="overlay"><div class="card modal" style="text-align:center"><div class="eyebrow">Timer paused</div>' +
      '<h2 style="margin:8px 0 10px">Take a break</h2>' +
      "<p>The questions are hidden while the timer is paused. Your progress is saved, so you can even close this window and come back later with the same link.</p>" +
      '<div class="modal-actions" style="justify-content:center"><button class="btn btn-ghost" data-action="tab" data-tab="briefing">Read the briefing</button><button class="btn btn-primary" data-action="resume" data-busy>Resume</button></div></div></div>';
  }

  function render() {
    var active = document.activeElement;
    var keep = active && active.id && (active.id === "answer" || active.id === "help-msg") ? { id: active.id, a: active.selectionStart, b: active.selectionEnd } : null;
    renderTop();
    var html = '<div class="container">' + renderTestBanner() + renderBroadcast();
    if (S.timer.status === "not_started") {
      html += renderBriefing();
    } else {
      html += renderTabs();
      if (view === "briefing") {
        html += renderBriefing();
      } else if (view === "results" && S.timer.status === "finished") {
        html += renderResults();
      } else {
        html += '<div class="layout">' + renderSidebar() + "<div>" + renderQuestion() + "</div></div>";
      }
    }
    html += "</div>" + renderPaused() + renderModal();
    app.innerHTML = html;
    bindAnswer();
    var hm = document.getElementById("help-msg");
    if (hm) {
      hm.addEventListener("input", function () { helpDraft = hm.value; });
      hm.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); var sb = document.querySelector('[data-action="help-send"]'); if (sb && !sb.disabled) sb.click(); } });
    }
    if (keep) {
      var el = document.getElementById(keep.id);
      if (el && !el.disabled) { el.focus(); try { el.setSelectionRange(keep.a, keep.b); } catch (e) {} }
    }
    renderDrawer();
    renderBusy();
  }

  function bindAnswer() {
    var input = document.getElementById("answer");
    var ghost = document.getElementById("ghost");
    if (!input || !ghost) return;
    var q = byId[currentId];
    var sync = function () {
      drafts[q.id] = input.value;
      ghost.innerHTML = ghostHtml(q, input.value);
      ghost.scrollLeft = input.scrollLeft;
    };
    input.addEventListener("input", sync);
    input.addEventListener("scroll", function () { ghost.scrollLeft = input.scrollLeft; });
    input.addEventListener("keyup", function () { ghost.scrollLeft = input.scrollLeft; });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); submit(); }
    });
  }

  function goTo(id) {
    if (!id || !byId[id]) return;
    currentId = id;
    hintAsk = null;
    view = "questions";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function nextOpen(fromId) {
    var idx = C.questions.findIndex(function (q) { return q.id === fromId; });
    for (var i = 1; i <= C.questions.length; i++) {
      var q = C.questions[(idx + i) % C.questions.length];
      if (S.questions[q.id].status === "open") return q.id;
    }
    return null;
  }

  async function submit() {
    var q = byId[currentId];
    var input = document.getElementById("answer");
    var value = input ? input.value : "";
    if (!value.trim()) {
      feedback[q.id] = { kind: "info", text: "Type an answer first." };
      render();
      return;
    }
    var res = await act("submit", { qid: q.id, answer: value });
    if (!res) return;
    if (res.result === "correct") {
      delete feedback[q.id];
      delete drafts[q.id];
      U.toast("Correct. +" + res.questions[q.id].earned + " points on " + q.id + ".");
      render();
    } else if (res.result === "locked") {
      delete drafts[q.id];
      U.toast(q.id + " is locked after 3 wrong answers.", "bad");
      var nxt = nextOpen(q.id);
      if (lockTimer) clearTimeout(lockTimer);
      if (nxt) lockTimer = setTimeout(function () { goTo(nxt); }, 1600);
      render();
    } else {
      var left = res.questions[q.id].attemptsLeft;
      feedback[q.id] = { kind: "bad", text: "Not quite. That cost 25% of this question. " + left + (left === 1 ? " attempt" : " attempts") + " left before it locks." };
      render();
      var input2 = document.getElementById("answer");
      if (input2) { input2.focus(); input2.select(); }
    }
  }

  app.addEventListener("click", function (e) {
    var el = e.target.closest("[data-action]");
    if (!el || el.disabled) return;
    var a = el.dataset.action;
    if (a === "reload") { load(); return; }
    if (a === "start") { act("start").then(function (r) { if (r) { view = "questions"; render(); } }); return; }
    if (a === "resume") { act("resume").then(function (r) { if (r) { view = "questions"; render(); } }); return; }
    if (a === "finish") { modal = null; act("finish"); return; }
    if (a === "finish-ask") { modal = "finish"; render(); return; }
    if (a === "reset-ask") { modal = "reset"; render(); return; }
    if (a === "reset") { modal = null; drafts = {}; feedback = {}; currentId = C.questions[0].id; act("reset"); return; }
    if (a === "modal-close") { modal = null; render(); return; }
    if (a === "tab") { view = el.dataset.tab; render(); window.scrollTo({ top: 0 }); return; }
    if (a === "go") { goTo(el.dataset.id); return; }
    if (a === "submit") { submit(); return; }
    if (a === "hint-ask") { hintAsk = { id: currentId, level: Number(el.dataset.level) }; render(); return; }
    if (a === "hint-cancel") { hintAsk = null; render(); return; }
    if (a === "hint") { var lv = Number(el.dataset.level); hintAsk = null; act("hint", { qid: currentId, level: lv }); return; }
    if (a === "help-ask") { helpAsk = currentId; helpDraft = drafts[currentId] || ""; render(); var hmi = document.getElementById("help-msg"); if (hmi) hmi.focus(); return; }
    if (a === "help-close") { helpAsk = null; render(); return; }
    if (a === "help-send") {
      var msg = (helpDraft || "").trim();
      if (!msg) { U.toast("Type the answer you want to submit.", "bad"); return; }
      act("help", { qid: currentId, message: msg }).then(function (r) { if (r) { helpAsk = null; helpDraft = ""; U.toast("Answer submitted for approval."); render(); } });
      return;
    }
    if (a === "help-cancel") { act("help_cancel", { qid: currentId }); return; }
    if (a === "print") { window.print(); return; }
    if (a === "msg-about") { openMessages(currentId); return; }
    if (a === "copy") {
      var v = el.dataset.value || "";
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(function () { U.toast("Copied to clipboard."); }, function () { U.toast("Copy failed. Select the text and copy it manually.", "bad"); });
      return;
    }
  });

  topRight.addEventListener("click", function (e) {
    var el = e.target.closest("[data-action]");
    if (!el || el.disabled) return;
    var a = el.dataset.action;
    if (a === "start") act("start").then(function (r) { if (r) { view = "questions"; render(); } });
    if (a === "pause") act("pause");
    if (a === "resume") act("resume").then(function (r) { if (r) { view = "questions"; render(); } });
    if (a === "finish-ask") { modal = "finish"; render(); }
    if (a === "msg-open") openMessages(view === "questions" && S.timer.status !== "not_started" ? currentId : "");
  });

  drawer.addEventListener("click", function (e) {
    var el = e.target.closest("[data-action]");
    if (!el || el.disabled) return;
    var a = el.dataset.action;
    if (a === "msg-close") { msgOpen = false; renderDrawer(); renderTop(); renderFab(); }
    if (a === "msg-send") sendMessage();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && msgOpen) { msgOpen = false; renderDrawer(); renderTop(); renderFab(); }
  });

  setInterval(function () {
    var el = document.getElementById("timer-value");
    if (el && S) el.textContent = U.duration(elapsedNow());
  }, 1000);

  function poll() {
    if (!S || busy || modal || document.hidden) return;
    api.call("state", { token: token }).then(function (res) {
      if (!res || !res.ok || busy) return;
      var changed = JSON.stringify(res.questions) !== JSON.stringify(S.questions) ||
        JSON.stringify(res.broadcast) !== JSON.stringify(S.broadcast) ||
        res.timer.status !== S.timer.status || res.timer.adminPaused !== S.timer.adminPaused || res.review !== S.review ||
        (res.messages || []).length !== (S.messages || []).length;
      if (changed) setState(res); else { S = res; receivedAt = Date.now(); }
    });
  }

  setInterval(poll, 15000);
  setInterval(function () { if (msgOpen) poll(); }, 5000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) poll(); });

  window.addEventListener("focus", poll);

  load();
})();
