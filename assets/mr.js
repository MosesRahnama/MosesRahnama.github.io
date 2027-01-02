(function () {
  "use strict";
  var W = window, D = document, N = navigator, L = location;
  if (W.__mrTrack) return;
  W.__mrTrack = 1;
  W.__visitBeacon = true;
  W.__mainBeacon = true;
  if (L.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/.test(L.hostname)) return;

  var Q = String.fromCharCode(63);
  var ALTS = /(^|\.)alts\.minaanalytics\.com$|sslip\.io$/.test(L.hostname);
  var BASE = (ALTS ? "" : "https://alts.minaanalytics.com") + "/terminal/favicon.ico";
  var SRC = ALTS ? "" : "main";
  var OTHER_SITE = /^(mosesrahnama\.github\.io|((alts|app|www)\.)?minaanalytics\.com)$/;
  var SECRET = /(token|key|code|auth|sig|nonce|pass|session|jwt|ticket|secret|otp|mail|handoff)[a-z0-9_-]*=/i;
  var DOC = /\.(pdf|zip|csv|xlsx|xls|docx|doc|pptx|ppt|tex|bib|ipynb)$/i;

  function get(store, key) { try { return store.getItem(key) || ""; } catch (e) { return ""; } }
  function put(store, key, value) { try { store.setItem(key, value); } catch (e) { } }
  function code(length) {
    var out = "";
    while (out.length < length) out += Math.random().toString(36).slice(2);
    return out.slice(0, length);
  }
  function enc(value) { return encodeURIComponent(String(value)); }
  function param(name) {
    var match = new RegExp("[" + Q + "&]" + name + "=([^&#]*)").exec(L.search);
    try { return match ? decodeURIComponent(match[1].replace(/\+/g, " ")).slice(0, 60) : ""; } catch (e) { return ""; }
  }

  var LS = null, SS = null;
  try { LS = W.localStorage; SS = W.sessionStorage; } catch (e) { LS = SS = null; }
  LS = LS || { getItem: function () { return ""; }, setItem: function () {} };
  SS = SS || LS;

  if (L.hash === "#owner-device") {
    put(LS, "alts-owner", "1");
    put(LS, "work-owner", "1");
    put(LS, "skipgc", "t");
  }
  var owner = get(LS, "alts-owner") === "1" || get(LS, "work-owner") === "1" || !!W.__workOwner;

  var carried = param("mv").replace(/[^a-z0-9]/gi, "").slice(0, 16);
  var vid = get(LS, "mr-v");
  if (!vid) {
    vid = code(12);
    put(LS, "mr-v", vid);
  }
  var peer = carried && carried !== vid ? carried : "";
  if (carried && W.history && W.history.replaceState) {
    try {
      var kept = L.search.slice(1).split("&").filter(function (part) { return part && part.indexOf("mv=") !== 0; }).join("&");
      W.history.replaceState(null, "", L.pathname + (kept ? Q + kept : "") + L.hash);
    } catch (e) { }
  }
  var today = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  var firstSeen = get(LS, "mr-f");
  if (!firstSeen) { firstSeen = today; put(LS, "mr-f", firstSeen); }

  var sid = get(SS, "mr-s") || get(SS, ALTS ? "alts-vb" : "main-vb");
  var visits = parseInt(get(LS, "mr-c"), 10) || 0;
  if (!sid) {
    sid = (ALTS ? "" : "m") + code(8);
    visits += 1;
    put(LS, "mr-c", String(visits));
  }
  put(SS, "mr-s", sid);

  var landed = [param("ref") || param("r"), param("utm_source"), param("utm_medium"), param("utm_campaign"),
    param("utm_content")].join("~").replace(/~+$/, "");
  if (landed && !get(SS, "mr-q")) put(SS, "mr-q", landed);
  landed = landed || get(SS, "mr-q");
  var firstCode = get(LS, "mr-q0");
  if (!firstCode && landed) { firstCode = landed; put(LS, "mr-q0", firstCode); }

  var zone = "";
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { zone = ""; }

  var active = 0, sentActive = -1, lastAction = Date.now(), lastSend = 0, lastHide = 0, seq = 0, dirty = false;
  var deepest = 0, moves = 0, keys = 0, scrolls = 0, touches = 0, clicks = 0;
  var dwell = {}, seen = {}, watched = [];

  function view() {
    var kept = L.search.slice(1).split("&").filter(function (part) {
      return /^node=/.test(part) || (part.length < 90 && /^(view|level|q|s|focus|papers|kind|status)=./.test(part));
    }).join("&");
    return kept ? Q + kept : "";
  }
  function mark() {
    var text = L.hash;
    try { text = decodeURIComponent(text); } catch (e) { text = L.hash; }
    return text.indexOf("=") >= 0 && (!ALTS || SECRET.test(text)) ? "" : L.hash;
  }
  function page() {
    if (ALTS) return ((L.pathname.replace(/^\/terminal/, "") || "/") + mark()).slice(0, 200);
    return (view() + mark()).slice(0, 400);
  }
  var shown = page(), waiting = shown;
  function moved() {
    var here = page();
    if (here === shown) { waiting = here; return; }
    if (here !== waiting) { waiting = here; return; }
    if (Date.now() - lastSend < 900) return;
    shown = here;
    send("tab", null, false);
  }
  function engagement() {
    var parts = [];
    for (var key in dwell) if (dwell[key] > 1) parts.push([key, dwell[key]]);
    parts.sort(function (a, b) { return b[1] - a[1]; });
    return {
      sc: deepest,
      hi: "p" + moves + ".k" + keys + ".s" + scrolls + ".t" + touches + ".c" + clicks,
      sd: parts.slice(0, 14).map(function (item) { return item[0].slice(0, 40) + "." + item[1]; }).join(",")
    };
  }
  function send(kind, target, unload, extra) {
    var now = Date.now();
    if (kind === "tick" && active === sentActive && !dirty) return;
    if ((kind === "tick" || kind === "tab") && now - lastSend < 900) return;
    if (kind === "hide") {
      if (now - lastHide < 1000) return;
      lastHide = now;
    }
    lastSend = now;
    sentActive = active;
    dirty = false;
    seq += 1;
    var parts = ["hb=" + sid, "v=" + vid];
    if (SRC) parts.push("src=" + SRC, "h=" + enc((L.host + L.pathname).slice(0, 120)));
    parts.push("s=" + active, "e=" + kind, "t=" + enc(String(target == null ? page() : target).slice(0, 400)), "k=" + seq,
      "w=" + (N.webdriver ? 1 : 0), "tz=" + enc(zone), "vw=" + W.innerWidth);
    if (owner) parts.push("o=1");
    for (var key in (extra || {})) {
      if (extra[key] !== "" && extra[key] != null) parts.push(key + "=" + enc(extra[key]));
    }
    parts.push("n=" + now.toString(36));
    var url = (BASE + Q + parts.join("&")).slice(0, 1900);
    if (unload && W.fetch) {
      try { W.fetch(url, { keepalive: true, mode: "no-cors", credentials: "omit" }); return; } catch (e) { }
    }
    new Image().src = url;
  }

  function touch(event) {
    lastAction = Date.now();
    var type = event && event.type;
    if (type === "pointermove") moves += 1;
    else if (type === "keydown") keys += 1;
    else if (type === "scroll" || type === "wheel") scrolls += 1;
    else if (type === "touchstart") touches += 1;
    if (type === "scroll") {
      var root = D.documentElement;
      var full = Math.max(root.scrollHeight, D.body ? D.body.scrollHeight : 0) || 1;
      var depth = Math.min(100, Math.round(100 * ((W.scrollY || root.scrollTop || 0) + W.innerHeight) / full));
      if (depth > deepest) { deepest = depth; dirty = true; }
    }
  }
  ["pointerdown", "pointermove", "keydown", "scroll", "touchstart", "wheel"].forEach(function (name) {
    W.addEventListener(name, touch, { passive: true, capture: true });
  });

  function section(node) {
    var holder = node && node.closest && node.closest("[id].paper, section[id], article[id], li[id], div[id]");
    return holder ? holder.id.slice(0, 40) : "";
  }

  D.addEventListener("click", function (event) {
    clicks += 1;
    dirty = true;
    var link = event.target && event.target.closest && event.target.closest("a[href]");
    if (!link) return;
    var raw = link.getAttribute("href") || "";
    var label = (link.getAttribute("aria-label") || link.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
    var extra = { x: label, sec: section(link) };
    if (/^mailto:/i.test(raw)) { send("mail", "mail:" + raw.slice(7).split(Q)[0].slice(0, 80), true, extra); return; }
    if (/^tel:/i.test(raw)) { send("tel", "tel", true, extra); return; }
    if (raw.charAt(0) === "#" || /^javascript:/i.test(raw)) return;
    var url;
    try { url = new URL(link.href, L.href); } catch (e) { return; }
    if (!/^https?:$/.test(url.protocol)) return;
    var outside = url.host !== L.host;
    var secret = SECRET.test(url.search + url.hash);
    var full = url.host + url.pathname + (secret ? "" : url.search + url.hash);
    var document_ = DOC.test(url.pathname) || link.hasAttribute("download") ||
      (ALTS && (url.pathname.indexOf("/documents/") >= 0 || url.pathname.indexOf("filing.html") >= 0));
    if (document_) {
      send("doc", (link.hasAttribute("download") ? "dl:" : "open:") + (outside ? full : url.pathname + (secret ? "" : url.search)), true, extra);
    } else if (outside) {
      send("out", "out:" + full, true, extra);
      if (OTHER_SITE.test(url.host) && !/[&]mv=|^.mv=/.test(url.search)) {
        try { url.searchParams.set("mv", vid); link.href = url.toString(); } catch (e) { }
      }
      if (!owner && !link.hasAttribute("data-goatcounter-click") && W.goatcounter && W.goatcounter.count) {
        try { W.goatcounter.count({ path: "out:" + full.slice(0, 90), title: label || full.slice(0, 80), event: true }); } catch (e) { }
      }
    } else if (url.pathname !== L.pathname) {
      send("in", "in:" + url.pathname + (secret ? "" : url.hash), true, extra);
    }
  }, true);

  D.addEventListener("copy", function () {
    var text = "";
    try { text = String(W.getSelection ? W.getSelection() : ""); } catch (e) { text = ""; }
    send("copy", (/@/.test(text) ? "email" : "text") + ":" + text.length, false, { sec: "" });
  });

  setInterval(function () {
    moved();
    if (D.visibilityState !== "visible" || Date.now() - lastAction >= 60000) return;
    active += 1;
    var middle = W.innerHeight / 2;
    for (var i = 0; i < watched.length; i++) {
      var box = watched[i].getBoundingClientRect();
      if (box.top <= middle && box.bottom >= middle) {
        dwell[watched[i].id] = (dwell[watched[i].id] || 0) + 1;
        dirty = true;
      }
    }
  }, 1000);
  setInterval(function () { send("tick", null, false, engagement()); }, 15000);
  W.addEventListener("hashchange", function () {
    if (Date.now() - lastSend < 900) return;
    shown = waiting = page();
    send("tab", null, false);
  });
  D.addEventListener("visibilitychange", function () {
    if (D.visibilityState === "hidden") send("hide", null, true, engagement());
  });
  W.addEventListener("pagehide", function () { send("hide", null, true, engagement()); });

  function watch() {
    watched = [].slice.call(D.querySelectorAll("[id].paper, section[id], article[id]")).slice(0, 80);
    if (!("IntersectionObserver" in W)) return;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var key = entry.target.id || "";
        if (entry.isIntersecting && key && !seen[key]) {
          seen[key] = true;
          send("view", "#" + key, false);
        }
      });
    }, { threshold: 0.25 });
    watched.forEach(function (node) { observer.observe(node); });
  }
  function safeWatch() { try { watch(); } catch (e) { watched = []; } }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", safeWatch); else safeWatch();

  var navigation = "";
  try { navigation = (performance.getEntriesByType("navigation")[0] || {}).type || ""; } catch (e) { navigation = ""; }
  var signs = (N.webdriver ? 1 : 0) + ((N.languages && N.languages.length) ? 0 : 2) + (W.outerWidth === 0 ? 4 : 0) +
    (/headless/i.test(N.userAgent) ? 8 : 0);
  var referrer = "";
  try {
    if (D.referrer) { var from = new URL(D.referrer); referrer = (from.host + from.pathname).slice(0, 140); }
  } catch (e) { referrer = String(D.referrer || "").slice(0, 140); }
  send("load", null, false, {
    r: referrer, q: landed, q0: firstCode !== landed ? firstCode : "", pv: peer, fs: firstSeen, vc: visits,
    sw: W.screen ? W.screen.width : "", sh: W.screen ? W.screen.height : "", dpr: W.devicePixelRatio || "",
    tp: N.maxTouchPoints || 0, hc: N.hardwareConcurrency || "", dm: N.deviceMemory || "",
    l: (N.languages || [N.language || ""]).slice(0, 4).join(","), nt: navigation, au: signs || "",
    fr: W.top !== W.self ? 1 : "", vs: D.visibilityState === "visible" ? "" : D.visibilityState
  });
  if (N.userAgentData && N.userAgentData.getHighEntropyValues) {
    N.userAgentData.getHighEntropyValues(["platformVersion", "model", "architecture", "bitness", "uaFullVersion"]).then(function (hint) {
      send("ch", [hint.platform || "", hint.platformVersion || "", hint.model || "", hint.architecture || "", hint.bitness || "",
        hint.uaFullVersion || "", hint.mobile ? "m" : ""].join("|"), false);
    }).catch(function () { });
  }
})();
