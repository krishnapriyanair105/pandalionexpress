/* =========================================================
   PANDALION — log in, sign up and game scores
   Accounts live in your own Supabase table pl_login. The website never
   reads that table: it only calls the locked-down functions in
   supabase/pl-login-auth.sql (pl_signup, pl_signin, pl_session_user,
   pl_signout, pl_record_game, pl_get_stats).
   Used on the home page, the Gaming Corner and every game page.

   window.PandalionAuth:
     .ready            Promise, resolves once we know who's logged in
     .user             the logged-in user (or null)
     .name()           their cub name
     .onChange(fn)     fn(user) now and whenever they log in / out
     .open("login" | "signup" | "account")
     .recordGame(game, won)  saves one finished game, returns the new row
     .getStats()       { number: {player_wins, computer_wins}, … }
   Any element with data-auth-open opens the popup.
   ========================================================= */
(function () {
  const cfg = window.PANDALION_CONFIG || {};
  const ROOT = new URL("../", document.currentScript ? document.currentScript.src : location.href).href;
  const sb = window.supabase && cfg.supabaseUrl
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;
  const TOKEN_KEY = "pandalion.session";
  const store = {
    get() { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } },
    set(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) {} }
  };

  // key = gamekey in your pl_games table (pl_gamescore.game stores this number)
  const GAMES = [
    { id: "number", key: 1, name: "Guess the Number", emoji: "🔢" },
    { id: "code",   key: 2, name: "Lion's Secret Code", emoji: "🔐" },
    { id: "word",   key: 3, name: "Guess the Word", emoji: "🔤" },
    { id: "hang",   key: 4, name: "Hangman", emoji: "🎈" }
  ];
  const byKey = (k) => GAMES.find((g) => g.key === Number(k));
  const byId = (id) => GAMES.find((g) => g.id === id);

  const listeners = [];
  const auth = { user: null, sb, GAMES };
  window.PandalionAuth = auth;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  auth.name = () => {
    const u = auth.user;
    if (!u) return "";
    return u.username || u.givenname || (u.email || "cub").split("@")[0];
  };
  auth.percent = (row) => {
    const w = (row && row.player_wins) || 0, l = (row && row.computer_wins) || 0;
    return w + l ? Math.round((w / (w + l)) * 100) + "%" : "–";
  };

  /* ---------- the popup ---------- */
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.id = "authOverlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "authTitle");
  overlay.innerHTML = `
  <div class="popup auth-popup">
    <button class="popup-close" type="button" aria-label="Close">✕</button>
    <div class="popup-split">
      <div class="popup-side">
        <span class="eyebrow">🌿 Pandalion Park</span>
        <h2 id="authTitle">Hello, BambooCub!</h2>
        <p id="authSideText">Log in to save your game wins and see your win %.</p>
        <img class="popup-panda" src="${ROOT}assets/img/panda-wave.webp" alt="" aria-hidden="true">
      </div>
      <div class="popup-main">
        <div class="auth-tabs" role="tablist" id="authTabs">
          <button type="button" role="tab" data-tab="login" class="on">Log in</button>
          <button type="button" role="tab" data-tab="signup">Sign up</button>
        </div>

        <form class="auth-pane" data-pane="login" id="authLogin" autocomplete="on" novalidate>
          <h3>🏡 Welcome back!</h3>
          <p class="sub">Your scores are waiting in your den.</p>
          <input class="input" name="login" type="text" placeholder="Username or email" autocomplete="username" autocapitalize="none" spellcheck="false" required>
          <input class="input" name="password" type="password" placeholder="Password" autocomplete="current-password" required>
          <button type="submit" class="btn">Enter the Park ✨</button>
          <p class="auth-switch">New here? <button type="button" class="link-btn" data-tab="signup">Make a free account</button></p>
        </form>

        <form class="auth-pane" data-pane="signup" id="authSignup" autocomplete="on" novalidate hidden>
          <h3>🐣 Join the village</h3>
          <p class="sub">Free, and it keeps your wins safe.</p>
          <input class="input" name="username" type="text" placeholder="Username (letters, numbers, _ . -)" minlength="3" maxlength="24" autocomplete="username" autocapitalize="none" spellcheck="false" required>
          <div class="auth-row">
            <input class="input" name="givenname" type="text" placeholder="Given name" maxlength="50" autocomplete="given-name">
            <input class="input" name="surname" type="text" placeholder="Surname" maxlength="50" autocomplete="family-name">
          </div>
          <input class="input" name="email" type="email" placeholder="Email" autocomplete="email" required>
          <input class="input" name="password" type="password" placeholder="Password (at least 6 characters)" minlength="6" autocomplete="new-password" required>
          <button type="submit" class="btn">Create my den 🌱</button>
          <p class="auth-switch">Already have one? <button type="button" class="link-btn" data-tab="login">Log in</button></p>
        </form>

        <div class="auth-pane" data-pane="account" id="authAccount" hidden>
          <h3 id="authHello">Hi!</h3>
          <p class="sub" id="authEmail"></p>
          <div class="stats-table-wrap"><table class="stats-table" id="authStats"></table></div>
          <div class="auth-actions">
            <a class="btn honey" href="${ROOT}pages/gaming-corner/index.html">🎮 Play a game</a>
            <button type="button" class="btn ghost" id="authLogout">Log out</button>
          </div>
        </div>

        <p class="form-status" id="authStatus" role="status" aria-live="polite"></p>
      </div>
    </div>
  </div>`;

  function mount() {
    if (!document.body.contains(overlay)) document.body.appendChild(overlay);
  }
  const $ = (s) => overlay.querySelector(s);
  const status = (msg, bad) => {
    const el = $("#authStatus");
    el.textContent = msg || "";
    el.classList.toggle("bad", !!bad);
  };

  function showPane(name) {
    overlay.querySelectorAll(".auth-pane").forEach((p) => (p.hidden = p.dataset.pane !== name));
    $("#authTabs").hidden = name === "account";
    overlay.querySelectorAll("#authTabs [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
    $("#authTitle").textContent = name === "account" ? "Your den 🏡" : name === "signup" ? "Hello, new cub!" : "Hello, BambooCub!";
    $("#authSideText").textContent = name === "account"
      ? "Every game you finish is counted here: your wins, the panda & lion's wins, and your win %."
      : "Log in to save your game wins and see your win %.";
    status("");
    if (name === "account") renderAccount();
  }

  auth.open = function (tab) {
    mount();
    showPane(auth.user ? "account" : tab === "signup" ? "signup" : "login");
    overlay.classList.add("open");
    document.body.style.overflow = "hidden";
    const first = overlay.querySelector(".auth-pane:not([hidden]) input");
    setTimeout(() => first && first.focus(), 250);
  };
  function close() {
    overlay.classList.remove("open");
    if (!document.querySelector(".overlay.open")) document.body.style.overflow = "";
  }
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay || e.target.closest(".popup-close")) close();
    const t = e.target.closest("[data-tab]");
    if (t) showPane(t.dataset.tab);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && overlay.classList.contains("open")) close(); });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-auth-open]");
    if (!b) return;
    e.preventDefault();
    auth.open(b.dataset.authOpen || "login");
  });

  const friendly = (err) => {
    const m = (err && (err.message || err.error_description || err)) + "";
    const codes = {
      BAD_LOGIN: "That username/email and password don't match. Try again? 🐾",
      USERNAME_TAKEN: "That username is taken. Try another one!",
      EMAIL_TAKEN: "That email already has a den. Try logging in instead.",
      WEAK_PASSWORD: "Please use at least 6 characters for your password.",
      BAD_USERNAME: "Usernames are 3–24 letters or numbers (you can also use _ . -), no spaces.",
      BAD_EMAIL: "That email doesn't look right.",
      NOT_LOGGED_IN: "Please log in again."
    };
    for (const c in codes) if (m.includes(c)) return codes[c];
    if (/could not find the function|PGRST202/i.test(m)) return "Log in isn't set up yet (the database functions are missing).";
    if (/failed to fetch|network/i.test(m)) return "Couldn't reach the village. Check your internet and try again.";
    return "Oops: " + m;
  };
  const busy = (form, on, label) => {
    const b = form.querySelector('button[type="submit"]');
    if (!b.dataset.label) b.dataset.label = b.textContent;
    b.disabled = on;
    b.textContent = on ? label : b.dataset.label;
  };

  async function call(fn, args) {
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw error;
    return data;
  }
  function startSession(res) {
    if (!res || !res.token || !res.user) throw new Error("No session came back");
    store.set(res.token);
    setUser(res.user);
  }

  $("#authLogin").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const login = f.login.value.trim(), password = f.password.value;
    if (!login || !password) return status("Please type your username (or email) and password.", true);
    if (!sb) return status("Log in isn't available right now. Please try again later.", true);
    busy(f, true, "Opening the gate…");
    try {
      startSession(await call("pl_signin", { p_login: login, p_password: password }));
      f.reset();
      showPane("account");
      status("Welcome back! 🎉");
    } catch (err) { status(friendly(err), true); }
    finally { busy(f, false); }
  });

  $("#authSignup").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const username = f.username.value.trim(), email = f.email.value.trim(), password = f.password.value;
    if (!/^[A-Za-z0-9_.-]{3,24}$/.test(username)) return status(friendly("BAD_USERNAME"), true);
    if (!/^\S+@\S+\.\S+$/.test(email)) return status(friendly("BAD_EMAIL"), true);
    if (password.length < 6) return status(friendly("WEAK_PASSWORD"), true);
    if (!sb) return status("Sign up isn't available right now. Please try again later.", true);
    busy(f, true, "Building your den…");
    try {
      startSession(await call("pl_signup", {
        p_username: username, p_email: email, p_password: password,
        p_givenname: f.givenname.value.trim() || null, p_surname: f.surname.value.trim() || null
      }));
      f.reset();
      showPane("account");
      status("Your den is ready! 🎉");
    } catch (err) { status(friendly(err), true); }
    finally { busy(f, false); }
  });

  $("#authLogout").addEventListener("click", async () => {
    const t = store.get();
    store.set(null);
    setUser(null);
    close();
    if (sb && t) { try { await call("pl_signout", { p_token: t }); } catch (e) {} }
  });

  /* ---------- scores ---------- */
  auth.getStats = async function () {
    const out = {};
    GAMES.forEach((g) => (out[g.id] = { player_wins: 0, computer_wins: 0 }));
    if (!sb || !auth.user) return out;
    let data;
    try { data = await call("pl_get_stats", { p_token: store.get() }); }
    catch (e) { if (/NOT_LOGGED_IN/.test(e.message)) { store.set(null); setUser(null); } throw e; }
    (data || []).forEach((r) => { const g = byKey(r.game); if (g) out[g.id] = r; });
    return out;
  };

  auth.recordGame = async function (game, won) {
    if (!sb || !auth.user) return null;
    try {
      const g = byId(game);
      if (!g) throw new Error("Unknown game " + game);
      const data = await call("pl_record_game", { p_token: store.get(), p_game: g.key, p_won: !!won });
      return Array.isArray(data) ? data[0] : data;
    } catch (e) {
      if (/NOT_LOGGED_IN/.test(e.message)) { store.set(null); setUser(null); }
      throw e;
    }
  };

  auth.statsTableHTML = function (stats) {
    let tw = 0, tl = 0;
    const rows = GAMES.map((g) => {
      const r = stats[g.id] || {};
      tw += r.player_wins || 0; tl += r.computer_wins || 0;
      return `<tr><th scope="row"><span aria-hidden="true">${g.emoji}</span> ${g.name}</th><td>${r.player_wins || 0}</td><td>${r.computer_wins || 0}</td><td><b>${auth.percent(r)}</b></td></tr>`;
    }).join("");
    return `<thead><tr><th scope="col">Game</th><th scope="col">You 🏆</th><th scope="col">🐼🦁</th><th scope="col">Win %</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th scope="row">All games</th><td>${tw}</td><td>${tl}</td><td><b>${auth.percent({ player_wins: tw, computer_wins: tl })}</b></td></tr></tfoot>`;
  };

  async function renderAccount() {
    $("#authHello").textContent = "Hi, " + ((auth.user && auth.user.givenname) || auth.name()) + "! 🐼";
    $("#authEmail").textContent = auth.user ? auth.user.email : "";
    const t = $("#authStats");
    t.innerHTML = `<tbody><tr><td>Counting your wins…</td></tr></tbody>`;
    try { t.innerHTML = auth.statsTableHTML(await auth.getStats()); }
    catch (e) { t.innerHTML = `<tbody><tr><td>Couldn't load your scores right now.</td></tr></tbody>`; console.warn("[Pandalion] stats", e); }
  }

  /* ---------- header buttons ---------- */
  function paintButtons() {
    document.querySelectorAll("[data-auth-open]").forEach((b) => {
      if (!b.classList.contains("park-btn")) return;
      if (!b.dataset.guestLabel) b.dataset.guestLabel = b.textContent;
      if (auth.user) {
        const n = auth.name();
        b.textContent = "🐼 " + (n.length > 12 ? n.slice(0, 11) + "…" : n);
        b.title = "Your den: scores and log out";
        b.classList.add("signed-in");
      } else {
        b.textContent = b.dataset.guestLabel;
        b.title = "Log in or sign up";
        b.classList.remove("signed-in");
      }
    });
  }

  auth.onChange = function (fn) {
    listeners.push(fn);
    auth.ready.then(() => fn(auth.user));
  };
  function setUser(u) {
    const changed = (auth.user && auth.user.loginkey) !== (u && u.loginkey);
    auth.user = u || null;
    paintButtons();
    if (overlay.classList.contains("open") && !overlay.querySelector('[data-pane="account"]').hidden && !u) showPane("login");
    if (changed) listeners.forEach((fn) => { try { fn(auth.user); } catch (e) { console.error(e); } });
  }

  auth.ready = (async () => {
    const t = store.get();
    if (!sb || !t) return null;
    try {
      const u = await call("pl_session_user", { p_token: t });
      if (u && u.loginkey) auth.user = u;
      else store.set(null);                       // old or logged-out token
    } catch (e) { console.warn("[Pandalion] session check failed", e); }
    return auth.user;
  })();
  auth.ready.then(paintButtons);

  // logged in or out in another tab? follow along
  window.addEventListener("storage", async (e) => {
    if (e.key !== TOKEN_KEY) return;
    if (!e.newValue) return setUser(null);
    try { setUser(await call("pl_session_user", { p_token: e.newValue })); } catch (err) {}
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { mount(); paintButtons(); });
  else { mount(); paintButtons(); }
})();
