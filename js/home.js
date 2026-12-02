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

  /* ---------- Suggest Box → Supabase table pl_suggestions ---------- */
  const form = document.getElementById("suggestionForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const status = document.getElementById("suggestionStatus");
    const button = document.getElementById("suggestionSend");
    const contact = document.getElementById("suggestionContact").value.replace(/\D/g, "");

    if (!sb) { status.textContent = "Couldn't reach the mailbox. Please try again later."; return; }

    button.disabled = true;
    button.textContent = "Folding your note… 💌";
    status.textContent = "";
    try {
      const { error } = await sb.from("pl_suggestions").insert({
        Contactname: document.getElementById("suggestionName").value.trim(),
        Contactemail: document.getElementById("suggestionEmail").value.trim(),
        Contactmobile: contact ? Number(contact) : null,
        Message: document.getElementById("suggestionMessage").value.trim()
      });
      if (error) throw error;
      status.textContent = "Your note is saved! Thank you 💛";
      form.reset();
      setTimeout(() => closePopup("suggestionOverlay"), 1800);
    } catch (err) {
      console.error("Suggestion save error:", err);
      status.textContent = "Couldn't save your note. Please try again.";
    } finally {
      button.disabled = false;
      button.textContent = "Send with love 💛";
    }
  });
})();
