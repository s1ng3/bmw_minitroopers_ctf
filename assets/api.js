window.CtfApi = (function () {
  function configured() {
    var url = (window.CTF_CONFIG && window.CTF_CONFIG.apiUrl) || "";
    return /^https?:\/\//.test(url) ? url : null;
  }

  async function call(action, data) {
    var url = configured();
    if (!url) {
      return { ok: false, error: "The CTF server is not connected yet. Ask the organizer to finish the setup." };
    }
    var body = Object.assign({ action: action }, data || {});
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 25000);
    try {
      var res = await fetch(url, {
        method: "POST",
        body: JSON.stringify(body),
        redirect: "follow",
        signal: controller.signal
      });
      if (!res.ok) return { ok: false, error: "The server answered with an error (" + res.status + "). Please try again." };
      return await res.json();
    } catch (err) {
      return { ok: false, error: "Could not reach the server. Check your connection and try again." };
    } finally {
      clearTimeout(timer);
    }
  }

  return { call: call };
})();
