/* DFW hub online booking: Step 1 tour request + Step 2 questionnaire, one submit.
   (Internal note: the questionnaire collects what Travis needs to prepare paperwork later. It is not a contract.)
   Posts to the same free Google Apps Script lead endpoint that already emails travispugh20@gmail.com
   for the Forney tour request chat/form. No new service. */
(function () {
  "use strict";
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbxeP-7CrDu70SMTFVlOrs3UQ6nZLcm88p_Wrx3d3RNq4V9sNmA1sf8B5QDsyREpGAZSKQ/exec";
  var SOURCE = "DFW hub booking";
  var form = document.getElementById("qform");
  if (!form) return;
  var CONSENT_WORDING = (document.getElementById("q5-wording") || {}).textContent || "";
  CONSENT_WORDING = CONSENT_WORDING.trim();
  var statusEl = document.getElementById("qstatus"), btn = document.getElementById("qsubmit");
  var step1 = document.getElementById("step1"), step2 = document.getElementById("step2");

  function val(n) { var f = form.elements[n]; return f ? String(f.value || "").trim() : ""; }
  function radio(n) { var r = form.querySelector('input[name="' + n + '"]:checked'); return r ? r.value : ""; }
  function checks(n) { return Array.prototype.map.call(form.querySelectorAll('input[name="' + n + '"]:checked'), function (c) { return c.value; }); }
  function digits(s) { var d = String(s).replace(/\D/g, ""); if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1); return d; }
  function validEmail(s) { return /^[a-z0-9._%+\-']+@[a-z0-9\-]+(\.[a-z0-9\-]+)*\.[a-z]{2,}$/i.test(s); }

  // min date = today (local)
  var dEl = document.getElementById("f-day");
  if (dEl) { var t = new Date(); dEl.min = t.getFullYear() + "-" + ("0" + (t.getMonth() + 1)).slice(-2) + "-" + ("0" + t.getDate()).slice(-2); }

  function setErr(id, msg) {
    var q = document.getElementById(id); if (!q) return;
    var e = q.querySelector(":scope > .qerr");
    if (msg) { q.classList.add("invalid"); if (!e) { e = document.createElement("p"); e.className = "qerr"; e.setAttribute("role", "alert"); q.appendChild(e); } e.textContent = msg; }
    else { q.classList.remove("invalid"); if (e) e.remove(); }
  }
  function Checker() { this.ok = true; this.first = null; }
  Checker.prototype.bad = function (id, msg) { setErr(id, msg); if (!this.first) this.first = id; this.ok = false; };
  Checker.prototype.clear = function (id) { setErr(id, ""); };
  Checker.prototype.finish = function () {
    if (this.first) { var el = document.getElementById(this.first); el.scrollIntoView({ block: "center", behavior: "instant" }); var i = el.querySelector("input,select,textarea"); if (i) i.focus(); }
    return this.ok;
  };

  function validateStep1() {
    var c = new Checker();
    ["t_community", "t_day", "t_time", "t_tour", "t_name", "t_phone", "t_email", "t_consent"].forEach(function (i) { c.clear(i); });
    if (!val("community")) c.bad("t_community", "Please choose a community.");
    if (!val("day")) c.bad("t_day", "Please pick a day.");
    else if (dEl && dEl.min && val("day") < dEl.min) c.bad("t_day", "Please pick today or a later day.");
    if (!val("time")) c.bad("t_time", "Please pick a time.");
    if (!radio("tour_type")) c.bad("t_tour", "Please choose how you want to tour.");
    if (!val("yourname")) c.bad("t_name", "Please add your name.");
    if (digits(val("mobile")).length !== 10) c.bad("t_phone", "Please add a 10-digit U.S. mobile number.");
    if (!validEmail(val("youremail"))) c.bad("t_email", "Please add a valid email address.");
    if (!form.elements.contact_ok.checked) c.bad("t_consent", "Please check the box so Travis can contact you about this inquiry.");
    return c.finish();
  }

  function validateStep2() {
    var c = new Checker(), i;
    for (i = 1; i <= 19; i++) c.clear("q" + i);
    var need = function (id, ok, msg) { if (!ok) c.bad(id, msg || "Please answer this question."); };
    need("q1", !!val("name"), "Please enter the full legal name of each buyer.");
    var pOk = digits(val("phone")).length === 10, eOk = validEmail(val("email"));
    need("q2", pOk && eOk, !pOk && !eOk ? "Please enter a 10-digit phone number and a valid email address." : (!pOk ? "Please enter a 10-digit phone number." : "Please enter a valid email address."));
    need("q3", !!val("address"));
    need("q4", !!radio("contact_pref"), "Please choose call, text, or email.");
    if (radio("contact_pref") === "Text" && !form.elements.text_ok.checked) c.bad("q5", "To be reached by text, please check the box below. Otherwise choose call or email above.");
    need("q6", !!val("heard"));
    need("q7", !!radio("signed_other")); need("q8", !!radio("toured"));
    need("q9", !!val("areas"), "Please answer this question. “Not sure” is fine.");
    need("q10", !!val("price"), "Please answer this question. “Not sure” is fine.");
    need("q11", checks("home_type").length > 0, "Please choose at least one.");
    need("q12", !!val("musthaves"), "Please answer this question. “None yet” is fine.");
    need("q13", !!val("move"), "Please answer this question. “Not sure” is fine.");
    need("q14", !!radio("rent_own") && (radio("rent_own") !== "Rent" || !!val("lease_end")), !radio("rent_own") ? "Please choose rent or own." : "Please add your lease end date, or “Not sure”.");
    need("q15", !!radio("sell_first")); need("q16", !!radio("cash_finance"));
    need("q17", !!radio("preapproved") && (radio("preapproved") !== "Yes" || !!val("lender")), !radio("preapproved") ? "Please choose yes or no." : "Please tell us which lender.");
    if (radio("preapproved") !== "Yes") need("q18", !!radio("preapp_help"), "Please choose yes, no, or not sure.");
    need("q19", !!val("down") || form.elements.down_unsure.checked, "Please answer this question, or check “Not sure”.");
    return c.finish();
  }

  // conditional bits
  function sync() {
    var rent = radio("rent_own") === "Rent";
    document.getElementById("lease_wrap").hidden = !rent;
    var yes = radio("preapproved") === "Yes";
    document.getElementById("q18_na").hidden = !yes;
    form.querySelectorAll('input[name="preapp_help"]').forEach(function (r) { r.disabled = yes; if (yes) r.checked = false; });
    document.getElementById("q18").classList.toggle("na", yes);
    var un = form.elements.down_unsure.checked; form.elements.down.disabled = un; if (un) form.elements.down.value = "";
  }
  form.addEventListener("change", sync); sync();

  function go(n) {
    step1.hidden = n !== 1; step2.hidden = n !== 2;
    document.getElementById("sp1").classList.toggle("on", n === 1); document.getElementById("sp2").classList.toggle("on", n === 2);
    document.getElementById("sp1").removeAttribute("aria-current"); document.getElementById("sp2").removeAttribute("aria-current");
    document.getElementById(n === 1 ? "sp1" : "sp2").setAttribute("aria-current", "step");
    if (n === 2) { // prefill phone/email from step 1 (editable); legal names are left for the buyer to enter
      if (!val("phone")) form.elements.phone.value = val("mobile");
      if (!val("email")) form.elements.email.value = val("youremail");
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    var h = document.getElementById(n === 1 ? "s1h" : "s2h"); h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true });
  }
  document.getElementById("qnext").addEventListener("click", function () { if (validateStep1()) go(2); });
  document.getElementById("qback").addEventListener("click", function () { go(1); });

  function line(l, v) { return l + " " + (v || "(not answered)"); }
  function build() {
    var textYes = form.elements.text_ok.checked;
    var qs = new URLSearchParams(location.search), now = new Date(), stamp;
    try { stamp = now.toLocaleString("en-US", { timeZone: "America/Chicago", hour12: false }) + " CT"; } catch (e) { stamp = now.toISOString(); }
    var tourLine = "Tour request: " + val("day") + " · " + val("time") + " · " + radio("tour_type") + " · " + val("community");
    var t = [];
    t.push("DFW HUB BOOKING: STEP 1 TOUR REQUEST + STEP 2 QUESTIONNAIRE");
    t.push("Submitted: " + stamp + " | from: " + (qs.get("src") || "direct") + (qs.get("community") ? " / " + qs.get("community") : ""));
    t.push("TEXT CONSENT (Q5): " + (textYes ? "YES. Box was checked by the visitor at " + stamp + " on " + location.origin + location.pathname + ". Wording shown: \"" + CONSENT_WORDING + "\"" : "NO (box not checked). Do not text."));
    t.push("");
    t.push("STEP 1: TOUR REQUEST");
    t.push(line("Community:", val("community")) + " | " + line("Day:", val("day")) + " | " + line("Time:", val("time")));
    t.push(line("How to tour:", radio("tour_type")));
    t.push(line("Your name:", val("yourname")) + " | " + line("Mobile:", val("mobile")) + " | " + line("Email:", val("youremail")));
    t.push(line("Questions:", val("msg")));
    t.push("Contact OK (phone or email, this inquiry): YES");
    t.push("");
    t.push("STEP 2: QUESTIONNAIRE");
    t.push("About you");
    t.push(line("1. Full legal name of each person buying:", val("name")));
    t.push(line("2. Phone:", val("phone")) + " | " + line("Email:", val("email")));
    t.push(line("3. Current mailing address:", val("address")));
    t.push(line("4. Best way to reach:", radio("contact_pref")));
    t.push("5. May we text: " + (textYes ? "YES (see consent line above)" : "NO"));
    t.push(line("6. How heard about us:", val("heard")));
    t.push("Working with an agent");
    t.push(line("7. Already signed with another agent:", radio("signed_other")));
    t.push(line("8. Toured homes with another agent:", radio("toured")));
    t.push("What you are looking for");
    t.push(line("9. Cities or areas:", val("areas")));
    t.push(line("10. Price range:", val("price")));
    t.push(line("11. Type of home:", checks("home_type").join(", ")));
    t.push(line("12. Must-haves:", val("musthaves")));
    t.push(line("13. Move timing:", val("move")));
    t.push(line("14. Rent or own:", radio("rent_own")) + (radio("rent_own") === "Rent" ? " | " + line("Lease ends:", val("lease_end")) : ""));
    t.push(line("15. Need to sell a home first:", radio("sell_first")));
    t.push("Financing");
    t.push(line("16. Cash or finance:", radio("cash_finance")));
    t.push(line("17. Pre-approved:", radio("preapproved")) + (radio("preapproved") === "Yes" ? " | " + line("Lender:", val("lender")) + " | Letter: not attached on this form (visitor asked to email it)." : ""));
    t.push("18. Help getting pre-approved: " + (radio("preapproved") === "Yes" ? "N/A (already pre-approved)" : radio("preapp_help")));
    t.push("19. Planned down payment: " + (form.elements.down_unsure.checked ? "Not sure" : val("down")));
    return {
      name: val("yourname"), phone: val("mobile"), email: val("youremail"),
      question: (val("msg") ? val("msg") + "\n" : "") + "Tour request with questionnaire. Text consent: " + (textYes ? "YES" : "NO") + ". Best way to reach: " + radio("contact_pref") + ". Full answers in the transcript below.",
      timeline: tourLine,
      property: val("community").slice(0, 150),
      tour_type: radio("tour_type") === "Tour on my own" ? "own" : "with",
      source: SOURCE, page: location.href,
      transcript: t.join("\n").slice(0, 3990),
      consent: true, company_fax: val("company_fax"),
      client_id: "dfwb-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8)
    };
  }

  function show(kind, h) { statusEl.className = "qstatus " + kind; statusEl.innerHTML = h; statusEl.scrollIntoView({ block: "center", behavior: "instant" }); }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault(); statusEl.className = "qstatus";
    // Gate: both steps must be complete before anything is sent.
    if (!validateStep1()) { go(1); validateStep1(); return; }
    if (!validateStep2()) return;
    var payload = build();
    btn.disabled = true; btn.textContent = "Sending...";
    var ctl = window.AbortController ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, 30000) : null;
    fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (timer) clearTimeout(timer);
        if (d && d.ok) {
          form.querySelectorAll("input,textarea,select,button").forEach(function (n) { n.disabled = true; });
          btn.textContent = "Sent";
          show("ok", "<strong>Thank you. Travis has your tour request and answers.</strong> He will call to confirm. Nothing is booked until he does. To talk sooner, call <a href=\"tel:+19454034434\">(945) 403-4434</a>.");
        } else {
          btn.disabled = false; btn.textContent = "Send to Travis";
          show("bad", "Sorry, that did not go through" + (d && d.error === "too_many" ? " (too many tries from this email)" : "") + ". Please try again, or call Travis at <a href=\"tel:+19454034434\">(945) 403-4434</a>.");
        }
      })
      .catch(function () {
        if (timer) clearTimeout(timer);
        btn.disabled = false; btn.textContent = "Send to Travis";
        show("bad", "Sorry, that did not go through. Please try again, or call Travis at <a href=\"tel:+19454034434\">(945) 403-4434</a>.");
      });
  });
})();
