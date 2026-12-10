window.CtfUi = (function () {
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function duration(ms) {
    var total = Math.max(0, Math.floor((ms || 0) / 1000));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    return pad(h) + ":" + pad(m) + ":" + pad(s);
  }

  function shortDuration(ms) {
    var total = Math.max(0, Math.floor((ms || 0) / 1000));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    return h > 0 ? h + "h " + pad(m) + "m" : m + "m " + pad(s) + "s";
  }

  function clock(ts) {
    if (!ts) return "-";
    var d = new Date(ts);
    return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  function ago(ts, now) {
    if (!ts) return "never";
    var diff = Math.max(0, Math.floor(((now || Date.now()) - ts) / 1000));
    if (diff < 10) return "just now";
    if (diff < 60) return diff + " s ago";
    if (diff < 3600) return Math.floor(diff / 60) + " min ago";
    return Math.floor(diff / 3600) + " h ago";
  }

  function num(n) {
    return Number(n || 0).toLocaleString("en-US");
  }

  function toast(text, kind) {
    var wrap = document.querySelector(".toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "toast-wrap";
      document.body.appendChild(wrap);
    }
    var el = document.createElement("div");
    el.className = "toast" + (kind ? " " + kind : "");
    el.textContent = text;
    wrap.appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
  }

  var icons = {
    flake: '<svg viewBox="0 0 24 24" fill="none" stroke="#8fd3ff" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.6 10.4L6.8 9.5 5.9 6.3M18.1 17.7l-.9-3.2 3.2-.9M3.6 13.6l3.2.9-.9 3.2M18.1 6.3l-.9 3.2 3.2.9"/></svg>',
    open: '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="#8ea6bf" stroke-width="1.6"/></svg>',
    progress: '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="#ffd58a" stroke-width="1.6"/><circle cx="10" cy="10" r="2.6" fill="#ffd58a"/></svg>',
    solved: '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="8" fill="rgba(111,220,176,0.18)" stroke="#6fdcb0" stroke-width="1.6"/><path d="M6.5 10.3l2.3 2.3 4.8-5" stroke="#6fdcb0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    locked: '<svg viewBox="0 0 20 20" fill="none"><rect x="4.5" y="9" width="11" height="8" rx="2" stroke="#ff8a9a" stroke-width="1.6"/><path d="M7 9V6.8a3 3 0 016 0V9" stroke="#ff8a9a" stroke-width="1.6"/></svg>'
  };

  return { esc: esc, duration: duration, shortDuration: shortDuration, clock: clock, ago: ago, num: num, toast: toast, icons: icons };
})();
