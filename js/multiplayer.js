/* =========================================================
   PANDALION — Play Together (online 2-player rooms)
   Uses Supabase Realtime "broadcast" + "presence" (no tables).

   Rules (from Alan):
   - Whoever creates the room plays SECOND (the friend who joins guesses first).
   - Each player hides a secret for the other. Turns alternate.
   - Number: room maker sets the range; "higher"/"lower" answers; no chance limit.
   - Code: 4 digits; green / yellow / red per digit.
   - Word: each turn, ask ONE letter (green = in the word, red = not) or guess the word.
   - Hangman: 6 balloons each; wrong letter pops one of YOUR balloons; both out = both lose.

   Fair play: your secret never leaves your device. The other player's guess is
   checked on YOUR side and only the answer is sent back. Secrets are revealed at the end.
   ========================================================= */
(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const GAMES = {
    number: { name: "Guess the Number", emoji: "🔢", what: "number" },
    code:   { name: "Lion's Secret Code", emoji: "🔐", what: "4-digit code" },
    word:   { name: "Guess the Word", emoji: "🔤", what: "word" },
    hang:   { name: "Hangman", emoji: "🎈", what: "word" }
  };
  const BALLOONS = 6;
  const WORD_MIN = 2, WORD_MAX = 12;
  const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const NICK_KEY = "pandalion.nick";

  const auth = window.PandalionAuth;
  const sb = auth && auth.sb;
  const myId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  let S = null; // the current room

  /* ---------- lobby ---------- */
  const nick = $("#nick");
  try { nick.value = localStorage.getItem(NICK_KEY) || ""; } catch (e) {}
  if (auth && auth.onChange) auth.onChange((u) => { if (u && !nick.value) nick.value = auth.name(); });

  const gameRadios = document.querySelectorAll('input[name="mpGame"]');
  const pickedGame = () => [...gameRadios].find((r) => r.checked).value;
  const syncRange = () => { $("#mpRange").hidden = pickedGame() !== "number"; };
  gameRadios.forEach((r) => r.addEventListener("change", syncRange));
  syncRange();

  const params = new URLSearchParams(location.search);
  if (params.get("room")) {
    $("#joinCode").value = params.get("room").toUpperCase().slice(0, 5);
    setTimeout(() => (nick.value ? $("#joinBtn") : nick).focus(), 300);
  }
  if (params.get("game") && GAMES[params.get("game")]) {
    const r = [...gameRadios].find((x) => x.value === params.get("game"));
    if (r) { r.checked = true; syncRange(); }
  }

  const lobbyMsg = (m) => { $("#lobbyMsg").textContent = m || ""; };
  function myName() {
    const n = nick.value.trim().replace(/\s+/g, " ").slice(0, 20);
    if (!n) { lobbyMsg("Please type your name first 🐾"); nick.focus(); return null; }
    try { localStorage.setItem(NICK_KEY, n); } catch (e) {}
    return n;
  }
  const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");

  $("#createBtn").addEventListener("click", () => {
    lobbyMsg("");
    const name = myName(); if (!name) return;
    const game = pickedGame();
    let range = null;
    if (game === "number") {
      const min = Number($("#rMin").value), max = Number($("#rMax").value);
      if (!Number.isInteger(min) || !Number.isInteger(max)) return lobbyMsg("The range must be whole numbers.");
      if (max - min < 1) return lobbyMsg("The 'To' number must be bigger than 'From'.");
      if (Math.abs(min) > 1e9 || Math.abs(max) > 1e9) return lobbyMsg("Please keep the range under a billion 🙂");
      range = { min, max };
    }
    openRoom({ code: newCode(), role: "host", name, game, range });
  });

  $("#joinBtn").addEventListener("click", () => {
    lobbyMsg("");
    const name = myName(); if (!name) return;
    const code = $("#joinCode").value.trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(code)) return lobbyMsg("Room codes have 5 letters/numbers, like K7Q2M.");
    openRoom({ code, role: "guest", name, game: null, range: null });
  });
  $("#joinCode").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#joinBtn").click(); });

  /* ---------- room ---------- */
  function freshRound() {
    return {
      phase: "secret", mySecret: null, myReady: false, oppReady: false, oppLen: null,
      turn: "guest", waiting: false, over: false, oppSecret: null, revealed: false,
      mine: [], theirs: [],
      myBalloons: BALLOONS, oppBalloons: BALLOONS,
      myBoard: [], theirTried: new Set(), myTried: new Set(),
      rematchMe: false, rematchOpp: false
    };
  }

  function openRoom(opts) {
    if (!sb || typeof sb.channel !== "function") return lobbyMsg("Online play isn't available right now. Please try again later.");
    S = Object.assign({ opp: null, phase: "wait", joinedAt: Date.now() }, opts);
    const url = new URL(location.href); url.search = "?room=" + S.code; history.replaceState(null, "", url);

    $("#lobby").hidden = true; $("#room").hidden = false;
    $("#roomCode").textContent = S.code; $("#bigCode").textContent = S.code;
    showOnly(null);
    setStatus(S.role === "host" ? "Room ready! Waiting for your friend to join…" : "Knocking on room " + S.code + "…");
    paintHeader();
    window.scrollTo({ top: 0, behavior: "smooth" });

    const ch = sb.channel("pl-room-" + S.code, { config: { broadcast: { self: false }, presence: { key: myId } } });
    S.ch = ch;
    ch.on("broadcast", { event: "msg" }, ({ payload }) => onMsg(payload))
      .on("presence", { event: "sync" }, onPresence)
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await ch.track({ id: myId, name: S.name, role: S.role, game: S.game, range: S.range, at: S.joinedAt });
          if (S.role === "host") { showOnly("waitBox"); paintInvite(); }
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setStatus("Couldn't connect to the room. Check your internet and try again.", true);
        }
      });

    if (S.role === "guest") {
      S.notFoundTimer = setTimeout(() => {
        if (S && !S.opp) { leaveRoom(); lobbyMsg("Couldn't find room " + opts.code + ". Check the code, or ask your friend to keep their page open."); }
      }, 9000);
    }
  }

  function send(payload) { if (S && S.ch) S.ch.send({ type: "broadcast", event: "msg", payload }); }

  function onPresence() {
    if (!S) return;
    const all = [];
    const state = S.ch.presenceState();
    Object.keys(state).forEach((k) => (state[k] || []).forEach((m) => all.push(m)));
    all.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    const others = all.filter((m) => m.id !== myId);

    // a third person? the newest one leaves
    if (all.length > 2 && all.findIndex((m) => m.id === myId) >= 2) {
      leaveRoom(); lobbyMsg("That room already has two players. Ask for a new code!"); return;
    }
    const opp = S.opp ? others.find((m) => m.id === S.opp.id) : others.find((m) => m.role !== S.role);

    if (!S.opp && opp) {
      S.opp = { id: opp.id, name: opp.name };
      clearTimeout(S.notFoundTimer);
      if (S.role === "guest") { S.game = opp.game; S.range = opp.range; }
      Object.assign(S, freshRound());
      paintHeader();
      startSecret();
    } else if (S.opp && !opp && !S.gone) {
      S.gone = true;
      setStatus(esc(S.opp.name) + " left the room. 👋", true);
      lockGuessing();
      $("#rematchBtn").disabled = true;
    } else if (!S.opp && !opp && S.role === "guest") {
      // still looking for the host
    }
  }

  function paintHeader() {
    const g = GAMES[S.game];
    $("#roomTitle").textContent = g ? g.emoji + " " + g.name : "👫 Play Together";
    const meTag = `<span class="mp-p me">🐼 ${esc(S.name)} <small>(you)</small></span>`;
    const oppTag = S.opp ? `<span class="mp-p">🦁 ${esc(S.opp.name)}</span>` : `<span class="mp-p wait">waiting…</span>`;
    const range = S.game === "number" && S.range ? `<span class="mp-p soft">Range ${S.range.min}–${S.range.max}</span>` : "";
    $("#players").innerHTML = (S.role === "host" ? oppTag + "<b>vs</b>" + meTag : meTag + "<b>vs</b>" + oppTag) + range;
  }

  function paintInvite() {
    const link = location.origin + location.pathname + "?room=" + S.code;
    const g = GAMES[S.game];
    const text = `Play ${g.name} with me on Pandalion! 🐼🦁 Room code: ${S.code}\n${link}`;
    $("#waLink").href = "https://wa.me/?text=" + encodeURIComponent(text);
    $("#copyLink").onclick = async () => {
      try { await navigator.clipboard.writeText(link); $("#copyLink").textContent = "✅ Link copied!"; }
      catch (e) { prompt("Copy this link:", link); }
      setTimeout(() => ($("#copyLink").textContent = "📋 Copy invite link"), 1800);
    };
  }

  const BOXES = ["waitBox", "secretBox", "playBox", "endBox"];
  function showOnly(id) {
    BOXES.forEach((b) => ($("#" + b).hidden = b !== id));
    $(".mp-leave").hidden = id === "endBox";
  }
  function setStatus(html, warn) {
    const el = $("#status");
    el.innerHTML = html;
    el.classList.toggle("warn", !!warn);
    el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
  }

  /* ---------- secrets ---------- */
  function startSecret() {
    S.phase = "secret";
    showOnly("secretBox");
    const o = esc(S.opp.name);
    const inp = $("#secretInput");
    inp.value = ""; $("#secretMsg").textContent = "";
    $("#secretBtn").disabled = false; inp.disabled = false;
    if (S.game === "number") {
      $("#secretTitle").innerHTML = `Pick a secret number for ${o}`;
      $("#secretHint").textContent = `Any whole number from ${S.range.min} to ${S.range.max}.`;
      inp.type = "number"; inp.inputMode = "numeric"; inp.removeAttribute("maxlength"); inp.placeholder = S.range.min + "–" + S.range.max;
    } else if (S.game === "code") {
      $("#secretTitle").innerHTML = `Pick a secret 4-digit code for ${o}`;
      $("#secretHint").textContent = "Any 4 digits, like 0427. Digits can repeat.";
      inp.type = "text"; inp.inputMode = "numeric"; inp.maxLength = 4; inp.placeholder = "0000";
    } else {
      $("#secretTitle").innerHTML = `Pick a secret word for ${o}`;
      $("#secretHint").textContent = `One word, ${WORD_MIN}–${WORD_MAX} letters (A–Z only).`;
      inp.type = "password"; inp.inputMode = "text"; inp.maxLength = WORD_MAX; inp.placeholder = "secret word";
    }
    setStatus(`${o} is here! 🎉 Pick your secret ${GAMES[S.game].what} for them. Don't let them see!`);
    setTimeout(() => inp.focus(), 200);
  }

  $("#secretBox").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!S || S.myReady) return;
    const raw = $("#secretInput").value.trim();
    let secret = null, err = "";
    if (S.game === "number") {
      const n = Number(raw);
      if (raw === "" || !Number.isInteger(n)) err = "Please type a whole number.";
      else if (n < S.range.min || n > S.range.max) err = `It must be between ${S.range.min} and ${S.range.max}.`;
      else secret = n;
    } else if (S.game === "code") {
      if (!/^\d{4}$/.test(raw)) err = "Exactly 4 digits, please (like 0427).";
      else secret = raw;
    } else {
      const w = raw.toLowerCase();
      if (!new RegExp(`^[a-z]{${WORD_MIN},${WORD_MAX}}$`).test(w)) err = `One word, ${WORD_MIN}–${WORD_MAX} letters, A–Z only.`;
      else secret = w;
    }
    if (err) { $("#secretMsg").textContent = err; return; }
    S.mySecret = secret; S.myReady = true;
    $("#secretBtn").disabled = true; $("#secretInput").disabled = true;
    send({ t: "ready", len: S.game === "hang" ? String(secret).length : null });
    if (S.oppReady) startPlay();
    else setStatus(`Locked in! 🔒 Waiting for ${esc(S.opp.name)} to pick theirs…`);
  });

  /* ---------- playing ---------- */
  function startPlay() {
    S.phase = "play";
    if (S.game === "hang") S.myBoard = Array(S.oppLen || 0).fill("");
    showOnly("playBox");
    const o = esc(S.opp.name), what = GAMES[S.game].what;
    $("#mineTitle").innerHTML = `Your guesses at ${o}'s ${what}`;
    $("#theirsTitle").innerHTML = `${o}'s guesses at your ${what} <small class="mp-yours">(${esc(S.game === "hang" || S.game === "word" ? S.mySecret.toUpperCase() : S.mySecret)})</small>`;
    $("#mineLog").innerHTML = ""; $("#theirsLog").innerHTML = "";
    buildGuessArea();
    paintSides();
    paintTurn();
  }

  const myTurn = () => S && S.phase === "play" && !S.over && S.turn === S.role && !S.waiting && !S.gone;

  function buildGuessArea() {
    const a = $("#guessArea");
    if (S.game === "number") {
      a.innerHTML = `<form class="mp-row" data-kind="num"><input class="input" name="v" type="number" inputmode="numeric" step="1" placeholder="${S.range.min}–${S.range.max}" required><button class="btn" type="submit">Guess</button></form>`;
    } else if (S.game === "code") {
      a.innerHTML = `<form class="mp-row" data-kind="code"><input class="input mono" name="v" inputmode="numeric" maxlength="4" placeholder="4 digits" required><button class="btn" type="submit">Guess</button></form>`;
    } else if (S.game === "word") {
      a.innerHTML = `<div class="mp-two">
        <form class="mp-col" data-kind="letter"><span>Ask a letter</span><div class="mp-row"><input class="input mono" name="v" maxlength="1" placeholder="A" required><button class="btn honey" type="submit">Ask</button></div></form>
        <form class="mp-col" data-kind="word"><span>Guess the word</span><div class="mp-row"><input class="input mono" name="v" maxlength="${WORD_MAX}" placeholder="word" required><button class="btn" type="submit">Guess</button></div></form>
      </div>`;
    } else {
      a.innerHTML = `<form class="mp-row" data-kind="hletter"><input class="input mono" name="v" maxlength="1" placeholder="A" required><button class="btn" type="submit">Guess letter</button></form>`;
    }
    a.querySelectorAll("form").forEach((f) => f.addEventListener("submit", onGuess));
    a.insertAdjacentHTML("beforeend", `<p class="hint bad mp-gmsg" role="status" aria-live="polite"></p>`);
  }

  function gmsg(m) { const el = $("#guessArea .mp-gmsg"); if (el) el.textContent = m || ""; }

  function onGuess(e) {
    e.preventDefault();
    if (!myTurn()) return;
    const f = e.currentTarget, kind = f.dataset.kind, raw = f.v.value.trim();
    let value = null, err = "";
    if (kind === "num") {
      const n = Number(raw);
      if (raw === "" || !Number.isInteger(n)) err = "Type a whole number.";
      else if (n < S.range.min || n > S.range.max) err = `Between ${S.range.min} and ${S.range.max}, please.`;
      else value = n;
    } else if (kind === "code") {
      if (!/^\d{4}$/.test(raw)) err = "Exactly 4 digits."; else value = raw;
    } else if (kind === "letter" || kind === "hletter") {
      const l = raw.toLowerCase();
      if (!/^[a-z]$/.test(l)) err = "One letter, A–Z.";
      else if (S.myTried.has(l)) err = `You already tried ${l.toUpperCase()}.`;
      else value = l;
    } else if (kind === "word") {
      const w = raw.toLowerCase();
      if (!/^[a-z]+$/.test(w)) err = "Letters only, one word.";
      else if (S.mine.some((g) => g.kind === "word" && g.value === w)) err = "You already guessed that word.";
      else value = w;
    }
    if (err) { gmsg(err); return; }
    gmsg("");
    f.v.value = "";
    if (kind === "letter" || kind === "hletter") S.myTried.add(value);
    S.waiting = true;
    send({ t: "guess", kind, value });
    paintTurn();
  }

  // the other player guessed at MY secret: check it here, send back only the answer
  function judge(kind, value) {
    const sec = S.mySecret;
    if (kind === "num") return value === sec ? { win: true } : { dir: value < sec ? "higher" : "lower" };
    if (kind === "code") { const c = scoreCode(String(value), sec); return { colors: c, win: c.every((x) => x === "g") }; }
    if (kind === "letter") return { hit: sec.includes(value) };
    if (kind === "word") return { win: value === sec };
    if (kind === "hletter") {
      S.theirTried.add(value);
      const pos = [];
      for (let i = 0; i < sec.length; i++) if (sec[i] === value) pos.push(i);
      const solved = [...sec].every((ch) => S.theirTried.has(ch));
      return { pos, win: solved };
    }
    return {};
  }

  function onMsg(p) {
    if (!S || !p) return;
    switch (p.t) {
      case "ready":
        S.oppReady = true; S.oppLen = p.len;
        if (S.myReady && S.phase === "secret") startPlay();
        else if (S.phase === "secret") setStatus(`${esc(S.opp.name)} has picked their secret. Your turn to pick one! ⏳`);
        break;
      case "guess": {
        if (S.phase !== "play" || S.over) return;
        const fb = judge(p.kind, p.value);
        const entry = { kind: p.kind, value: p.value, fb };
        send({ t: "result", kind: p.kind, value: p.value, fb });
        record("opp", entry);
        break;
      }
      case "result":
        if (S.phase !== "play" || S.over) return;
        S.waiting = false;
        record("me", { kind: p.kind, value: p.value, fb: p.fb });
        break;
      case "reveal":
        S.oppSecret = p.secret;
        paintReveal();
        break;
      case "rematch":
        S.rematchOpp = true;
        if (S.rematchMe) doRematch();
        else $("#rematchMsg").textContent = `${S.opp.name} wants a rematch! Press Rematch to play again.`;
        break;
      case "leave":
        if (!S.gone) { S.gone = true; setStatus(esc(S.opp.name) + " left the room. 👋", true); lockGuessing(); $("#rematchBtn").disabled = true; }
        break;
    }
  }

  // one guess finished (by "me" or "opp"): update both screens the same way, then pass the turn
  function record(who, e) {
    const mine = who === "me";
    (mine ? S.mine : S.theirs).push(e);
    if (S.game === "hang") {
      if (mine) e.fb.pos.forEach((i) => (S.myBoard[i] = e.value));
      if (!e.fb.pos.length) { if (mine) S.myBalloons--; else S.oppBalloons--; }
    }
    appendLog(mine ? "#mineLog" : "#theirsLog", e, mine);
    paintSides(who, e);

    if (e.fb.win) return finish(mine ? "me" : "opp");

    const guesserRole = mine ? S.role : other(S.role);
    let next = other(guesserRole);
    if (S.game === "hang") {
      const left = (role) => (role === S.role ? S.myBalloons : S.oppBalloons);
      if (left(S.role) <= 0 && left(other(S.role)) <= 0) return finish("none");
      if (left(next) <= 0) next = guesserRole;
    }
    S.turn = next;
    paintTurn(who, e);
  }
  const other = (r) => (r === "host" ? "guest" : "host");

  function paintTurn(who, e) {
    const o = esc(S.opp.name);
    const forms = document.querySelectorAll("#guessArea input, #guessArea button");
    const mine = myTurn();
    forms.forEach((el) => (el.disabled = !mine));
    $("#guessArea").classList.toggle("off", !mine);
    let lead = "";
    if (e) lead = describe(who, e) + " ";
    if (S.over) return;
    if (S.waiting) setStatus(lead + "Checking your guess…");
    else if (mine) {
      const outNote = S.game === "hang" && S.oppBalloons <= 0 ? ` (${o} is out of balloons, so you keep going!)` : "";
      setStatus(lead + "<b>Your turn!</b>" + outNote);
      const first = document.querySelector("#guessArea input"); if (first && !("ontouchstart" in window)) first.focus();
    } else {
      const outNote = S.game === "hang" && S.myBalloons <= 0 ? " You're out of balloons, so they keep going." : "";
      setStatus(lead + `Waiting for ${o}'s guess…` + outNote);
    }
  }

  function describe(who, e) {
    const n = who === "me" ? "You" : esc(S.opp.name);
    const v = esc(String(e.value).toUpperCase());
    if (e.kind === "num") return `${n} guessed ${v}: <b>${e.fb.dir === "higher" ? "higher ⬆️" : "lower ⬇️"}</b>.`;
    if (e.kind === "code") return `${n} tried ${v}.`;
    if (e.kind === "letter") return `${n} asked ${v}: ${e.fb.hit ? "<b class='ok'>it's in!</b> 🟢" : "<b class='no'>not there</b> 🔴"}.`;
    if (e.kind === "word") return `${n} guessed ${v}: <b class='no'>wrong</b> 🔴.`;
    if (e.kind === "hletter") return e.fb.pos.length ? `${n} found ${v}! 🟢` : `${n} tried ${v}: <b class='no'>pop!</b> 🎈💥`;
    return "";
  }

  function appendLog(sel, e, mine) {
    const li = document.createElement("li");
    const v = String(e.value);
    if (e.kind === "num") {
      li.innerHTML = e.fb.win ? `<b>${esc(v)}</b><span class="mp-tag ok">🎉 correct!</span>` : `<b>${esc(v)}</b><span class="mp-tag">${e.fb.dir === "higher" ? "⬆️ higher" : "⬇️ lower"}</span>`;
    } else if (e.kind === "code") {
      li.innerHTML = `<span class="mp-tiles">${[...v].map((d, i) => `<span class="mp-tile ${e.fb.colors[i]}">${esc(d)}</span>`).join("")}</span>`;
    } else if (e.kind === "letter") {
      li.className = "chip-li";
      li.innerHTML = `<span class="mp-chip ${e.fb.hit ? "g" : "r"}">${esc(v.toUpperCase())}</span>`;
    } else if (e.kind === "word") {
      li.innerHTML = `<span class="mp-word ${e.fb.win ? "g" : "r"}">${esc(v.toUpperCase())}</span>${e.fb.win ? '<span class="mp-tag ok">🎉 correct!</span>' : ""}`;
    } else if (e.kind === "hletter") {
      li.className = "chip-li";
      li.innerHTML = `<span class="mp-chip ${e.fb.pos.length ? "g" : "r"}">${esc(v.toUpperCase())}</span>`;
    }
    if (S.game === "word" || S.game === "hang") {
      // letters go in a chip row, words in a list
      const host = $(sel);
      if (li.className === "chip-li") {
        let row = host.querySelector(".mp-chips");
        if (!row) { row = document.createElement("li"); row.className = "mp-chips"; row.innerHTML = `<span class="mp-lbl">Letters</span><span class="mp-chipset"></span>`; host.prepend(row); }
        row.querySelector(".mp-chipset").insertAdjacentHTML("beforeend", li.innerHTML);
        return;
      }
    }
    $(sel).appendChild(li);
    li.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function balloonsHTML(n) {
    return `<div class="mp-balloons" aria-label="${n} of ${BALLOONS} balloons left">${Array.from({ length: BALLOONS }, (_, i) => `<span class="${i < n ? "" : "popped"}">${i < n ? "🎈" : "💥"}</span>`).join("")}</div>`;
  }

  function paintSides() {
    if (S.game === "hang") {
      const board = S.myBoard.map((c) => `<span class="mp-slot">${c ? esc(c.toUpperCase()) : ""}</span>`).join("");
      $("#mineExtra").innerHTML = balloonsHTML(S.myBalloons) + `<div class="mp-slots">${board}</div>`;
      const sec = S.mySecret || "";
      const theirs = [...sec].map((c) => `<span class="mp-slot ${S.theirTried.has(c) ? "" : "hid"}">${S.theirTried.has(c) ? esc(c.toUpperCase()) : ""}</span>`).join("");
      $("#theirsExtra").innerHTML = balloonsHTML(S.oppBalloons) + `<div class="mp-slots">${theirs}</div>`;
    } else if (S.game === "number") {
      const lo = Math.max(S.range.min, ...S.mine.filter((g) => g.fb.dir === "higher").map((g) => g.value + 1));
      const hi = Math.min(S.range.max, ...S.mine.filter((g) => g.fb.dir === "lower").map((g) => g.value - 1));
      $("#mineExtra").innerHTML = `<p class="mp-hintline">It's between <b>${lo}</b> and <b>${hi}</b></p>`;
      $("#theirsExtra").innerHTML = "";
    } else if (S.game === "code") {
      $("#mineExtra").innerHTML = `<p class="mp-legend"><span class="mp-tile g">1</span> right place <span class="mp-tile y">2</span> wrong place <span class="mp-tile r">3</span> not in code</p>`;
      $("#theirsExtra").innerHTML = "";
    } else {
      $("#mineExtra").innerHTML = `<p class="mp-legend"><span class="mp-chip g">A</span> in the word <span class="mp-chip r">B</span> not in the word</p>`;
      $("#theirsExtra").innerHTML = "";
    }
  }

  function lockGuessing() {
    document.querySelectorAll("#guessArea input, #guessArea button").forEach((el) => (el.disabled = true));
  }

  /* ---------- the end ---------- */
  function finish(winner) {
    S.over = true; S.phase = "over"; S.waiting = false;
    lockGuessing();
    const o = esc(S.opp.name);
    if (!S.revealed) { S.revealed = true; send({ t: "reveal", secret: S.mySecret }); }
    setTimeout(() => {
      showOnly("endBox");
      $("#rematchBtn").disabled = !!S.gone; $("#rematchMsg").textContent = "";
      S.rematchMe = false; S.rematchOpp = false;
      const box = $("#endBox");
      box.classList.toggle("lost", winner !== "me");
      if (winner === "me") {
        $("#endTitle").textContent = "🎉 You win!";
        $("#endText").innerHTML = `You cracked ${o}'s ${GAMES[S.game].what} first. Amazing!`;
        confetti(box.querySelector(".confetti-box"));
      } else if (winner === "opp") {
        $("#endTitle").textContent = `🏆 ${S.opp.name} wins!`;
        $("#endText").innerHTML = `${o} cracked your ${GAMES[S.game].what} first. Rematch?`;
      } else {
        $("#endTitle").textContent = "😢 Both lose!";
        $("#endText").innerHTML = "All the balloons are gone and nobody found the word. So close!";
      }
      paintReveal();
      setStatus(winner === "me" ? "Woohoo! 🎉" : winner === "opp" ? `Well played, ${o}! 🦁` : "Oh no, no balloons left! 🎈💥", winner !== "me");
    }, 900);
  }

  function paintReveal() {
    if (!S || S.phase !== "over") return;
    const show = (v) => (v == null ? "…" : esc(String(v).toUpperCase()));
    $("#reveal").innerHTML = `
      <div><span>${esc(S.opp.name)}'s secret for you</span><b>${show(S.oppSecret)}</b></div>
      <div><span>Your secret for ${esc(S.opp.name)}</span><b>${show(S.mySecret)}</b></div>`;
  }

  $("#rematchBtn").addEventListener("click", () => {
    if (!S || S.gone) return;
    S.rematchMe = true;
    send({ t: "rematch" });
    if (S.rematchOpp) doRematch();
    else $("#rematchMsg").textContent = `Waiting for ${S.opp.name} to press Rematch…`;
  });
  function doRematch() {
    Object.assign(S, freshRound());
    startSecret();
  }

  function leaveRoom() {
    if (!S) return;
    try { send({ t: "leave" }); } catch (e) {}
    clearTimeout(S.notFoundTimer);
    const ch = S.ch; S = null;
    if (ch) { try { ch.untrack && ch.untrack(); } catch (e) {} try { sb.removeChannel ? sb.removeChannel(ch) : ch.unsubscribe(); } catch (e) {} }
    const url = new URL(location.href); url.search = ""; history.replaceState(null, "", url);
    $("#room").hidden = true; $("#lobby").hidden = false;
  }
  $("#leaveBtn").addEventListener("click", leaveRoom);
  $("#leaveBtn2").addEventListener("click", leaveRoom);
  window.addEventListener("pagehide", () => { if (S) send({ t: "leave" }); });

  /* ---------- helpers ---------- */
  // Wordle-style colours: g = right digit right place, y = in the code elsewhere, r = not in the code
  function scoreCode(guess, secret) {
    const res = Array(4).fill("r"), left = {};
    for (let i = 0; i < 4; i++) {
      if (guess[i] === secret[i]) res[i] = "g";
      else left[secret[i]] = (left[secret[i]] || 0) + 1;
    }
    for (let i = 0; i < 4; i++) {
      if (res[i] !== "g" && left[guess[i]]) { res[i] = "y"; left[guess[i]]--; }
    }
    return res;
  }

  function confetti(box) {
    if (!box) return;
    box.innerHTML = "";
    const colors = ["#ffb5c8", "#f7c65c", "#7fb07d", "#a9dcff", "#e86f55"];
    for (let i = 0; i < 60; i++) {
      const s = document.createElement("span");
      s.style.left = Math.random() * 100 + "%";
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = Math.random() * 0.6 + "s";
      s.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(s);
    }
    setTimeout(() => (box.innerHTML = ""), 3500);
  }
})();
