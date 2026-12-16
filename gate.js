/* Vorläufige Zugangsschranke für den Kurs. Reiner Browser-Schutz: wer den Quelltext liest, kommt vorbei.
   Vor dem Verkauf durch ein Server-Login ersetzen.
   Neuen Code setzen: in der Browser-Konsole  await kursHash("dein-code")  und unten eintragen. */
(function () {
  var CODES = {
    "36022d73f215ad38fe290146139b487d4700bcda83115b5d14d21de431ac054f": "admin",
    "0f3e723fe31e1683a854f9fd173f550e01c260f173163e0aa9112709305e2590": "teilnehmer"
  };
  var KEY = "kurs_zugang", TAGE = 30, root = document.documentElement;

  async function hash(code) {
    var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kurs-gate:" + code.trim().toLowerCase()));
    return Array.from(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, "0"); }).join("");
  }
  window.kursHash = hash;

  var mem = null;
  function lesen() {
    var stores = ["localStorage", "sessionStorage"];
    for (var i = 0; i < 2; i++) {
      try {
        var s = JSON.parse(window[stores[i]].getItem(KEY));
        if (s && CODES[s.h] && s.bis > Date.now()) return s;
      } catch (e) {}
    }
    return mem;
  }
  function speichern(s, merken) {
    mem = s;
    loeschen();
    try { window[merken ? "localStorage" : "sessionStorage"].setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }
  function loeschen() {
    try { localStorage.removeItem(KEY); } catch (e) {}
    try { sessionStorage.removeItem(KEY); } catch (e) {}
  }

  var css = document.createElement("style");
  css.textContent = "html.kg-zu{overflow:hidden!important}html.kg-zu body{visibility:hidden!important}@media print{html.kg-zu body{display:none!important}}";
  root.appendChild(css);

  function bereit(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn();
  }

  function marke(s) {
    var h = document.createElement("div"), r = h.attachShadow({ mode: "open" });
    r.innerHTML = "<style>button{position:fixed;left:12px;bottom:12px;z-index:2147483646;font:600 12px system-ui,sans-serif;padding:7px 12px;border-radius:99px;border:1px solid #2c3766;background:#131a30;color:#e6e9f5;cursor:pointer;opacity:.85}button:hover,button:focus-visible{opacity:1;outline:2px solid #34d399}@media print{button{display:none}}</style><button type=button></button>";
    var b = r.querySelector("button");
    b.textContent = (s.rolle === "admin" ? "Admin · " : "") + s.name + " · Abmelden";
    b.onclick = function () { mem = null; loeschen(); location.reload(); };
    root.appendChild(h);
  }

  function formular() {
    var h = document.createElement("div"), r = h.attachShadow({ mode: "open" });
    h.id = "kurs-gate";
    r.innerHTML = [
      "<style>",
      ".bg{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:20px;overflow:auto;background:radial-gradient(60% 50% at 20% 10%,#1d3a8a66,transparent),radial-gradient(50% 45% at 85% 90%,#0f766e55,transparent),#0b1020;font:16px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif;color:#e6e9f5}",
      "form{width:min(100%,390px);box-sizing:border-box;padding:32px 28px;border-radius:20px;background:#131a30ee;border:1px solid #27305a;box-shadow:0 30px 80px #0009;animation:auf .35s ease-out}",
      "@keyframes auf{from{opacity:0;transform:translateY(14px)}}@media (prefers-reduced-motion:reduce){form{animation:none}}",
      "h2{margin:0 0 4px;font-size:24px}p{margin:0 0 20px;color:#98a2c3;font-size:14px}",
      "label{display:block;font-size:13px;font-weight:600;margin:14px 0 6px}",
      "input[type=text],input[type=password]{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:11px;border:1px solid #2c3766;background:#0b1020;color:#fff;font:inherit}",
      "input:focus-visible{outline:2px solid #34d399;outline-offset:1px}",
      ".chk{display:flex;gap:9px;align-items:center;font-weight:400;margin:16px 0 0;cursor:pointer}.chk input{width:17px;height:17px;accent-color:#34d399}",
      "button{width:100%;margin-top:20px;padding:13px;border:0;border-radius:11px;font:700 16px system-ui,sans-serif;background:linear-gradient(90deg,#34d399,#4f8cff);color:#06101f;cursor:pointer}",
      "button:focus-visible{outline:2px solid #fff;outline-offset:2px}",
      ".err{min-height:20px;margin:12px 0 0;color:#fbbf24;font-size:14px}",
      "</style>",
      "<div class=bg role=dialog aria-modal=true aria-labelledby=t><form novalidate>",
      "<h2 id=t>Willkommen zum KI-Kurs</h2><p>Bitte melde dich mit deinem Zugangscode an.</p>",
      "<label for=n>Vorname</label><input id=n type=text autocomplete=given-name maxlength=40>",
      "<label for=c>Zugangscode</label><input id=c type=password autocomplete=current-password>",
      "<label class=chk><input id=m type=checkbox> Zugang 30 Tage in diesem Browser speichern</label>",
      "<button type=submit>Kurs öffnen</button><div class=err role=alert></div>",
      "</form></div>"
    ].join("");
    var n = r.getElementById("n"), c = r.getElementById("c"), err = r.querySelector(".err");
    function sperrtasten(e) { e.stopImmediatePropagation(); }
    window.addEventListener("keydown", sperrtasten, true);
    document.body.inert = true;
    root.appendChild(h);
    n.focus();
    r.querySelector("form").onsubmit = async function (e) {
      e.preventDefault();
      var name = n.value.trim();
      if (!name || !c.value.trim()) { err.textContent = "Bitte Vorname und Zugangscode eingeben."; return; }
      if (!window.crypto || !crypto.subtle) { err.textContent = "Bitte öffne die Seite über https."; return; }
      var x = await hash(c.value);
      if (!CODES[x]) { err.textContent = "Der Zugangscode stimmt nicht."; c.select(); return; }
      var merken = r.getElementById("m").checked;
      var s = { h: x, rolle: CODES[x], name: name, bis: Date.now() + (merken ? TAGE : 1) * 864e5 };
      speichern(s, merken);
      window.removeEventListener("keydown", sperrtasten, true);
      document.body.inert = false;
      h.remove();
      root.classList.remove("kg-zu");
      marke(s);
    };
  }

  var s = lesen();
  if (s) bereit(function () { marke(s); });
  else { root.classList.add("kg-zu"); bereit(formular); }
})();
