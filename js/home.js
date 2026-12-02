/* =========================================================
   PANDALION — home page forms
   ========================================================= */
(function () {
  const cfg = window.PANDALION_CONFIG || {};
  const sb = window.supabase && cfg.supabaseUrl
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey)
    : null;

  /* ---------- Login (Pandalion Park isn't built yet) ---------- */
  document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const status = document.getElementById("loginStatus");
    status.textContent = "🌱 The Park gates open soon! We'll save your spot.";
  });

  /* ---------- Suggest Box → Supabase table pl_suggestions + email ---------- */
  const form = document.getElementById("suggestionForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const status = document.getElementById("suggestionStatus");
    const button = document.getElementById("suggestionSend");
    const contact = document.getElementById("suggestionContact").value.replace(/\D/g, "");

    const note = {
      name: document.getElementById("suggestionName").value.trim(),
      email: document.getElementById("suggestionEmail").value.trim(),
      mobile: contact,
      message: document.getElementById("suggestionMessage").value.trim()
    };

    button.disabled = true;
    button.textContent = "Folding your note… 💌";
    status.textContent = "";

    // 1) save in Supabase (table pl_suggestions)
    const saveToSupabase = async () => {
      if (!sb) throw new Error("Supabase not set up");
      const { error } = await sb.from("pl_suggestions").insert({
        Contactname: note.name,
        Contactemail: note.email,
        Contactmobile: contact ? Number(contact) : null,
        Message: note.message
      });
      if (error) throw error;
    };
    // 2) email it to you.
    //    If suggestionMailUrl is set: your Google Apps Script sends it FROM hellopandalion@gmail.com.
    //    Otherwise: FormSubmit (free) sends it from its own address.
    const sendEmail = async () => {
      if (cfg.suggestionMailUrl) {
        const res = await fetch(cfg.suggestionMailUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },   // keeps Google happy (no pre-check request)
          body: JSON.stringify({ ...note, page: location.href, website: "" })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) throw new Error(data.error || "HTTP " + res.status);
        return;
      }
      const to = cfg.suggestionEmailTo;
      if (!to) throw new Error("no email set");
      const res = await fetch("https://formsubmit.co/ajax/" + encodeURIComponent(to), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          _subject: "💌 New Pandalion suggestion from " + (note.name || "someone"),
          _template: "table",
          _captcha: "false",
          _replyto: note.email,
          Name: note.name,
          Email: note.email,
          Mobile: note.mobile || "-",
          Message: note.message,
          Page: location.href
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || String(data.success) === "false") throw new Error(data.message || "HTTP " + res.status);
    };

    const [saved, mailed] = await Promise.allSettled([saveToSupabase(), sendEmail()]);
    if (saved.status === "rejected") console.error("Suggestion save error:", saved.reason);
    if (mailed.status === "rejected") console.warn("Suggestion email error:", mailed.reason);
    try {
      if (saved.status === "rejected" && mailed.status === "rejected") throw new Error("both failed");
      status.textContent = "Your note is on its way! Thank you 💛";
      form.reset();
      setTimeout(() => closePopup("suggestionOverlay"), 1800);
    } catch (err) {
      status.textContent = "Couldn't send your note. Please try again.";
    } finally {
      button.disabled = false;
      button.textContent = "Send with love 💛";
    }
  });
})();
