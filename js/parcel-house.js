/* =========================================================
   PANDALION — Parcel House (Pandalion Express tracking)
   Reads the Supabase table "pl_orderstatus":
     orderid  (text)    the Order ID people type in
     status   (number)  1 to 6, see STEPS below
   Optional columns, shown only if your table has them:
     message / note / textmessage               → the bamboo scroll note
     eta / expected_arrival / expected / arrival → "Expected arrival"
   ========================================================= */
(function () {
  const cfg = window.PANDALION_CONFIG || {};
  const $ = (s) => document.querySelector(s);

  const STEPS = [
    { icon: "📝", title: "Order Received", sub: "Your order is safe with us" },
    { icon: "🎁", title: "Preparing Your Surprise", sub: "Little paws at work" },
    { icon: "💝", title: "Packed with Love", sub: "Wrapped up nice and snug" },
    { icon: "🚲", title: "On the Bamboo Bicycle", sub: "Pedalling your way" },
    { icon: "🏡", title: "Almost There", sub: "Just around the corner" },
    { icon: "🐼", title: "Delivered with a Smile", sub: "Enjoy your parcel!" }
  ];

  const pick = (row, keys) => {
    for (const k of keys) if (row && row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== "") return String(row[k]).trim();
    return "";
  };

  /* ---------- read the Order ID from the link ---------- */
  function orderFromUrl() {
    const p = new URLSearchParams(location.search);
    const id = p.get("orderid") || p.get("order") || p.get("id");
    if (id) return id.trim();
    const last = decodeURIComponent(location.pathname.split("/").pop() || "");   // old style: …/orderid=1234
    if (last.startsWith("orderid=")) return last.slice(8).trim();
    return "";
  }

  /* ---------- Supabase ---------- */
  async function fetchOrder(id) {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) throw new Error("Supabase isn't set up in js/config.js");
    const url = `${cfg.supabaseUrl}/rest/v1/pl_orderstatus?orderid=eq.${encodeURIComponent(id)}&select=*&limit=1`;
    const res = await fetch(url, { headers: { apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${cfg.supabaseAnonKey}` } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const rows = await res.json();
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }

  /* ---------- screens ---------- */
  const show = (which) => {
    $("#stateLoading").hidden = which !== "loading";
    $("#stateMissing").hidden = which !== "missing";
    $("#result").hidden = which !== "result";
  };

  function drawSteps(status) {
    const ol = $("#steps");
    ol.innerHTML = "";
    STEPS.forEach((st, i) => {
      const n = i + 1;
      const li = document.createElement("li");
      li.className = "step " + (n < status ? "done" : n === status ? "current" : "todo");
      if (n === status) li.setAttribute("aria-current", "step");
      li.innerHTML = `<span class="step-dot"><span class="step-icon"></span><span class="step-tick" aria-hidden="true">✓</span></span>
        <span class="step-text"><b></b><small></small></span>`;
      li.querySelector(".step-icon").textContent = st.icon;
      li.querySelector("b").textContent = st.title;
      li.querySelector("small").textContent = n <= status ? st.sub : "Coming up";
      ol.appendChild(li);
    });
    // road: 0% at step 1 … 100% at step 6
    const pct = status <= 1 ? 0 : ((status - 1) / (STEPS.length - 1)) * 100;
    const journey = $("#journey");
    journey.style.setProperty("--p", "0");
    setTimeout(() => journey.style.setProperty("--p", String(pct / 100)), 60);
    $("#roadBike").textContent = status >= 6 ? "🎉" : "🦁";
  }

  function confetti() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bits = ["🎉", "💛", "🌸", "✨", "🐼", "🦁", "🎁"];
    for (let i = 0; i < 26; i++) {
      const c = document.createElement("span");
      c.className = "confetti";
      c.textContent = bits[i % bits.length];
      c.style.left = Math.random() * 100 + "vw";
      c.style.animationDelay = Math.random() * 0.8 + "s";
      c.style.fontSize = 16 + Math.random() * 18 + "px";
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 4200);
    }
  }

  async function track(id) {
    id = String(id || "").trim();
    if (!id) return;
    $("#orderInput").value = id;
    // keep the Order ID in the address bar so the link can be shared
    const u = new URL(location.href);
    u.searchParams.set("orderid", id);
    history.replaceState(null, "", u.pathname + u.search);
    document.title = `Order #${id} · Parcel House`;

    show("loading");
    let row;
    try { row = await fetchOrder(id); }
    catch (e) {
      console.warn("Tracking failed:", e);
      $("#missingId").textContent = "#" + id;
      $("#missingText").textContent = "The parcel shelves are a bit busy right now. Please try again in a moment.";
      show("missing");
      return;
    }
    const status = row ? Math.max(0, Math.min(6, parseInt(row.status, 10) || 0)) : 0;
    if (!row || !status) {
      $("#missingId").textContent = "#" + id;
      $("#missingText").textContent = row
        ? "This order is registered, but it hasn't started its journey yet. Check back soon! 🌱"
        : "Please check the Order ID and try again. It's on your order message.";
      show("missing");
      return;
    }

    $("#orderNo").textContent = "#" + id;
    $("#nowStatus").textContent = STEPS[status - 1].icon + " " + STEPS[status - 1].title;
    const eta = pick(row, ["eta", "expected_arrival", "expected", "arrival"]);
    $("#etaRow").hidden = !eta || status >= 6;
    $("#eta").textContent = eta;

    const msg = pick(row, ["message", "note", "textmessage"]);
    $("#noteCard").hidden = !msg;
    $("#noteText").textContent = msg;

    show("result");
    drawSteps(status);
    if (status >= 6) setTimeout(confetti, 500);
  }

  $("#trackForm").addEventListener("submit", (e) => {
    e.preventDefault();
    track($("#orderInput").value);
  });

  const first = orderFromUrl();
  if (first) track(first);
  else $("#orderInput").focus();
})();
