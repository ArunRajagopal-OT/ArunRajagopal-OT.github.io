(function () {
  "use strict";
  var API = (window.QR_API_BASE || "").replace(/\/$/, "");
  var loadedAt = Date.now();
  var params = new URLSearchParams(location.search);
  var rawEvent = (params.get("event") || "").toLowerCase().trim();
  var EVENT = /^[a-z0-9-]{1,32}$/.test(rawEvent) ? rawEvent : "direct";
  var $ = function (id) { return document.getElementById(id); };

  // Anonymous counting: no personal data, text/plain so cross-origin needs no preflight
  function track(type, target) {
    try {
      fetch(API + "/api/track", {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ type: type, target: target || "", event: EVENT })
      }).catch(function () {});
    } catch (e) {}
  }
  track("view", "page");
  document.querySelectorAll("[data-track]").forEach(function (el) {
    el.addEventListener("click", function () { track("click", el.getAttribute("data-track")); });
  });

  // Event variant (CRANE talk)
  if (EVENT === "crane") {
    $("leadTitle").textContent = "Get the slides from today's talk";
    $("leadSub").textContent = "We'll email them to you";
    $("leadIcon").setAttribute("href", "#slides");
    $("cta").textContent = "Email me the slides";
  }

  var lead = $("lead"), head = $("leadHead");
  head.addEventListener("click", function () {
    var open = lead.classList.toggle("open");
    head.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) setTimeout(function () { $("fName").focus({ preventScroll: true }); }, 260);
  });

  var EMAIL = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,24}$/i;
  var LINKEDIN = /^(https?:\/\/)?([a-z]{2,3}\.)?linkedin\.com\/(in|pub|company)\/[^\s<>]{1,150}$/i;
  function showErr(msg, field) {
    var e = $("err");
    e.textContent = msg; e.hidden = false;
    ["fName", "fContact"].forEach(function (id) { $(id).removeAttribute("aria-invalid"); });
    if (field) { $(field).setAttribute("aria-invalid", "true"); $(field).focus(); }
  }

  var leadId = null;
  $("leadForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var name = $("fName").value.trim();
    var contact = $("fContact").value.trim();
    if (!name) return showErr("Please add your name.", "fName");
    if (!contact) return showErr("Please add your work email or LinkedIn URL.", "fContact");
    if (!EMAIL.test(contact) && !LINKEDIN.test(contact)) return showErr("That doesn't look like an email or a LinkedIn URL.", "fContact");
    $("err").hidden = true;
    var btn = $("cta"), label = btn.textContent;
    btn.disabled = true; btn.textContent = "Sending...";
    fetch(API + "/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name,
        contact: contact,
        event: EVENT,
        interest: null,
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString(),
        website: $("fWebsite").value,
        elapsedMs: Date.now() - loadedAt
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok || !d.ok) throw new Error(d.error || "send failed");
        return d;
      });
    }).then(function (d) {
      leadId = d.id;
      $("leadForm").hidden = true;
      $("done").hidden = false;
      lead.classList.add("sent");
    }).catch(function (e) {
      btn.disabled = false; btn.textContent = label;
      showErr(e && e.message && e.message !== "send failed" && e.message !== "Failed to fetch" ? e.message : "Sorry, that didn't send. Please try again.");
    });
  });

  function finish(showNoted) {
    $("q").hidden = true;
    $("noted").hidden = !showNoted;
  }
  document.querySelectorAll(".chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      if (!leadId) return finish(false);
      chip.classList.add("on");
      fetch(API + "/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: leadId, interest: chip.getAttribute("data-interest") })
      }).catch(function () {});
      setTimeout(function () { finish(true); }, 250);
    });
  });
  $("skip").addEventListener("click", function () { finish(false); });
})();
