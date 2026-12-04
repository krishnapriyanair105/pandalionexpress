/* =========================================================
   PANDALION — Gaming Corner
   1. Guess the Number   (Panda picks, Lion gives hints)
   2. Lion's Secret Code (4 digits, green / yellow / red clues)
   ========================================================= */
(function () {
  const $ = (s) => document.querySelector(s);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CODE_TRIES = 10;          // chances in Lion's Secret Code
  const MAX_SPAN = 1000000;       // biggest range allowed in Guess the Number

  /* ---------- little helpers ---------- */
  const say = (el, text, mood) => {
    el.textContent = text;
    el.classList.remove("pop", "good", "warn");
    void el.offsetWidth;                      // restart the pop animation
    el.classList.add("pop");
    if (mood) el.classList.add(mood);
  };
  const shake = (el) => { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); };

  function confetti(box) {
    box.innerHTML = "";
    if (reduceMotion) return;
    const bits = ["🎉", "✨", "💛", "🌸", "⭐", "🎊", "🐾"];
    for (let i = 0; i < 28; i++) {
      const s = document.createElement("span");
      s.textContent = bits[i % bits.length];
      s.style.left = Math.random() * 100 + "%";
      s.style.animationDelay = Math.random() * 1.2 + "s";
      s.style.animationDuration = 2.4 + Math.random() * 1.8 + "s";
      s.style.fontSize = 14 + Math.random() * 16 + "px";
      box.appendChild(s);
    }
  }

  function buildPad(el, keys, onKey) {
    el.innerHTML = "";
    keys.forEach((k) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "key" + (k.cls ? " " + k.cls : "");
      b.textContent = k.label;
      b.dataset.key = k.key;
      if (k.aria) b.setAttribute("aria-label", k.aria);
      b.addEventListener("click", () => onKey(k.key));
      el.appendChild(b);
    });
  }

  /* =========================================================
     1. GUESS THE NUMBER
     ========================================================= */
  const N = { min: 1, max: 100, secret: 0, chances: 0, left: 0, typed: "", guesses: [], over: false };

  const isInt = (s) => /^-?\d+$/.test(String(s).trim());

  $("#nSetup").addEventListener("submit", (e) => {
    e.preventDefault();
    const a = $("#nMin").value.trim(), b = $("#nMax").value.trim();
    const hint = $("#nSetupHint");
    if (!isInt(a) || !isInt(b)) { hint.textContent = "🙈 Whole numbers only please, no letters or decimals."; hint.classList.add("bad"); shake($("#nSetup")); return; }
    const min = parseInt(a, 10), max = parseInt(b, 10);
    if (min >= max) { hint.textContent = "🙈 The second number must be bigger than the first."; hint.classList.add("bad"); shake($("#nSetup")); return; }
    if (max - min + 1 > MAX_SPAN) { hint.textContent = "🙈 That's a huge range! Keep it within one million numbers."; hint.classList.add("bad"); shake($("#nSetup")); return; }
    hint.classList.remove("bad");
    hint.textContent = "Whole numbers only (like 1, 50 or -10).";
    startNumber(min, max);
  });
  // range boxes: allow only digits and one leading minus
  ["#nMin", "#nMax"].forEach((id) => $(id).addEventListener("input", (e) => {
    const v = e.target.value.replace(/[^\d-]/g, "").replace(/(?!^)-/g, "");
    if (v !== e.target.value) e.target.value = v;
  }));

  function startNumber(min, max) {
    Object.assign(N, { min, max, typed: "", guesses: [], over: false });
    N.secret = min + Math.floor(Math.random() * (max - min + 1));
    const span = max - min + 1;
    N.chances = Math.min(span, Math.max(3, Math.ceil(Math.log2(span)) + 1));
    N.left = N.chances;
    $("#nSetup").hidden = true; $("#nResult").hidden = true; $("#nPlay").hidden = false;
    say($("#nPandaSays"), `I've picked a number between ${min} and ${max}! 🤫`);
    say($("#nLionSays"), "Make your first guess! I'll tell you higher or lower. 🦁");
    $("#nRange").textContent = `${min} – ${max}`;
    buildPad($("#nPad"), [
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({ key: String(d), label: String(d) })),
      { key: "neg", label: "±", cls: "fn", aria: "Plus or minus" },
      { key: "0", label: "0" },
      { key: "back", label: "⌫", cls: "fn", aria: "Delete" },
      { key: "enter", label: "Guess! ✓", cls: "go wide" }
    ], numberKey);
    $("#nPad").querySelector('[data-key="neg"]').disabled = min >= 0;
    drawNumberNotes(); drawNumberDisplay(); drawChances();
  }

  function drawChances() {
    $("#nChances").textContent = `❤️ ${N.left} of ${N.chances} chances left`;
    $("#nChances").classList.toggle("low", N.left <= 2);
  }
  function drawNumberDisplay() {
    const d = $("#nDisplay");
    d.innerHTML = N.typed ? "" : '<span class="ph">Your guess</span>';
    if (N.typed) d.textContent = N.typed;
  }
  function drawNumberNotes() {
    const ol = $("#nNotes");
    ol.innerHTML = "";
    if (!N.guesses.length) { ol.innerHTML = '<li class="empty">No guesses yet.</li>'; return; }
    N.guesses.forEach((g, i) => {
      const li = document.createElement("li");
      li.className = "note-row " + g.dir;
      const arrow = g.dir === "lower" ? "⬇️" : g.dir === "higher" ? "⬆️" : "✅";
      const word = g.dir === "lower" ? "Lower" : g.dir === "higher" ? "Higher" : "Got it!";
      li.innerHTML = `<span class="nl"><small>Chance ${i + 1}</small><b></b></span><span class="nr" title="${word}"><span class="arrow">${arrow}</span><small>${word}</small></span>`;
      li.querySelector("b").textContent = g.n;
      ol.appendChild(li);
    });
    ol.lastElementChild.classList.add("fresh");
    ol.scrollTop = ol.scrollHeight;
  }

  function numberKey(k) {
    if (N.over || $("#nPlay").hidden) return;
    if (k === "back") N.typed = N.typed.slice(0, -1);
    else if (k === "neg") { if (N.min < 0) N.typed = N.typed.startsWith("-") ? N.typed.slice(1) : "-" + N.typed; }
    else if (k === "enter") return submitNumber();
    else if (/^\d$/.test(k)) {
      const digits = N.typed.replace("-", "");
      if (digits.length >= String(Math.max(Math.abs(N.min), Math.abs(N.max))).length) return;
      N.typed = (N.typed === "0" ? "" : N.typed === "-0" ? "-" : N.typed) + k;
    }
    drawNumberDisplay();
  }

  function submitNumber() {
    const lion = $("#nLionSays");
    if (!isInt(N.typed)) { say(lion, "Type a number first! 🙂", "warn"); shake($("#nDisplay")); return; }
    const g = parseInt(N.typed, 10);
    if (g < N.min || g > N.max) { say(lion, `Pick a number between ${N.min} and ${N.max}! 🙂`, "warn"); shake($("#nDisplay")); return; }
    if (N.guesses.some((x) => x.n === g)) { say(lion, `You already tried ${g}! Try another one. 😉`, "warn"); shake($("#nDisplay")); return; }
    N.left--;
    const dir = g === N.secret ? "right" : N.secret < g ? "lower" : "higher";
    N.guesses.push({ n: g, dir });
    N.typed = "";
    drawNumberNotes(); drawNumberDisplay(); drawChances();
    if (dir === "right") return finishNumber(true);
    if (N.left <= 0) return finishNumber(false);
    say(lion, dir === "lower" ? `Lower! ⬇️ It's smaller than ${g}.` : `Higher! ⬆️ It's bigger than ${g}.`, dir === "lower" ? "down" : "up");
    lion.classList.add(dir === "lower" ? "down" : "up");
  }

  function finishNumber(userWon) {
    N.over = true;
    const tries = N.guesses.length;
    showResult("n", userWon, userWon
      ? { title: "🎉 You win!", text: `You found ${N.secret} in ${tries} ${tries === 1 ? "try" : "tries"}! The lion is dancing for you!`, btn: "Play again 🔁" }
      : { title: "🐼 Panda wins!", text: `The number was ${N.secret}. The lion is cheering for the panda! Better luck next time.`, btn: "Try again 🔁" });
  }

  $("#nAgain").addEventListener("click", () => startNumber(N.min, N.max));
  $("#nNewRange").addEventListener("click", () => {
    $("#nResult").hidden = true; $("#nPlay").hidden = true; $("#nSetup").hidden = false;
    N.guesses = []; drawNumberNotes();
    $("#nMin").focus();
  });

  /* =========================================================
     2. LION'S SECRET CODE
     ========================================================= */
  const C = { secret: "", typed: "", tries: [], over: false, keyState: {} };
  const RANK = { r: 1, y: 2, g: 3 };

  function startCode() {
    C.secret = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    Object.assign(C, { typed: "", tries: [], over: false, keyState: {} });
    $("#cResult").hidden = true; $("#cPlay").hidden = false;
    say($("#cLionSays"), `I'm thinking of a secret 4-digit code (0000 to 9999). Digits can repeat! Crack it in ${CODE_TRIES} tries. 🦁`);
    buildPad($("#cPad"), [
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({ key: String(d), label: String(d) })),
      { key: "back", label: "⌫", cls: "fn", aria: "Delete" },
      { key: "0", label: "0" },
      { key: "enter", label: "Check ✓", cls: "go" }
    ], codeKey);
    drawSlots(); drawCodeNotes(); drawCodeChances();
  }

  function drawCodeChances() {
    const left = CODE_TRIES - C.tries.length;
    $("#cChances").textContent = `❤️ ${left} of ${CODE_TRIES} tries left`;
    $("#cChances").classList.toggle("low", left <= 2);
  }
  function drawSlots() {
    const box = $("#cSlots");
    box.innerHTML = "";
    for (let i = 0; i < 4; i++) {
      const s = document.createElement("span");
      s.className = "slot" + (C.typed[i] !== undefined ? " filled" : "") + (i === C.typed.length ? " now" : "");
      s.textContent = C.typed[i] !== undefined ? C.typed[i] : "";
      box.appendChild(s);
    }
  }
  function drawCodeNotes() {
    const ol = $("#cNotes");
    ol.innerHTML = "";
    if (!C.tries.length) { ol.innerHTML = '<li class="empty">No tries yet.</li>'; return; }
    C.tries.forEach((t, i) => {
      const li = document.createElement("li");
      li.className = "code-row";
      li.innerHTML = `<small>Try ${i + 1}</small><span class="tiles"></span>`;
      const tiles = li.querySelector(".tiles");
      t.guess.split("").forEach((d, j) => {
        const tile = document.createElement("span");
        tile.className = "t " + t.marks[j];
        tile.textContent = d;
        tile.title = { g: "Right spot", y: "In the code, wrong spot", r: "Not in the code" }[t.marks[j]];
        tile.style.animationDelay = j * 0.12 + "s";
        tiles.appendChild(tile);
      });
      ol.appendChild(li);
    });
    ol.lastElementChild.classList.add("fresh");
    ol.scrollTop = ol.scrollHeight;            // newest try in view, without moving the page
  }
  function paintCodeKeys() {
    $("#cPad").querySelectorAll(".key").forEach((b) => {
      b.classList.remove("g", "y", "r");
      const st = C.keyState[b.dataset.key];
      if (st) b.classList.add(st);
    });
  }

  // green first, then yellow only as many times as the digit is still unused in the code
  function score(guess, secret) {
    const marks = ["r", "r", "r", "r"];
    const left = {};
    for (let i = 0; i < 4; i++) {
      if (guess[i] === secret[i]) marks[i] = "g";
      else left[secret[i]] = (left[secret[i]] || 0) + 1;
    }
    for (let i = 0; i < 4; i++) {
      if (marks[i] === "g") continue;
      if (left[guess[i]] > 0) { marks[i] = "y"; left[guess[i]]--; }
    }
    return marks;
  }

  function codeKey(k) {
    if (C.over || $("#cPlay").hidden) return;
    if (k === "back") C.typed = C.typed.slice(0, -1);
    else if (k === "enter") return submitCode();
    else if (/^\d$/.test(k) && C.typed.length < 4) C.typed += k;
    drawSlots();
  }

  function submitCode() {
    const lion = $("#cLionSays");
    if (C.typed.length < 4) { say(lion, "The code has 4 digits! Fill all 4 boxes. 🙂", "warn"); shake($("#cSlots")); return; }
    const marks = score(C.typed, C.secret);
    C.tries.push({ guess: C.typed, marks });
    C.typed.split("").forEach((d, i) => { if (!C.keyState[d] || RANK[marks[i]] > RANK[C.keyState[d]]) C.keyState[d] = marks[i]; });
    C.typed = "";
    drawSlots(); drawCodeNotes(); drawCodeChances(); paintCodeKeys();
    const greens = marks.filter((m) => m === "g").length, yellows = marks.filter((m) => m === "y").length;
    if (greens === 4) return finishCode(true);
    if (C.tries.length >= CODE_TRIES) return finishCode(false);
    say(lion, greens || yellows
      ? `${greens} in the right spot, ${yellows} in the wrong spot. Keep going! 🦁`
      : "None of those digits are in my code! 😼");
  }

  function finishCode(userWon) {
    C.over = true;
    const n = C.tries.length;
    const rev = $("#cReveal");
    rev.innerHTML = "";
    C.secret.split("").forEach((d) => { const t = document.createElement("span"); t.className = "t g"; t.textContent = d; rev.appendChild(t); });
    showResult("c", userWon, userWon
      ? { title: "🎉 You cracked it!", text: `You broke the lion's code in ${n} ${n === 1 ? "try" : "tries"}! The lion is celebrating your win!`, btn: "Play again 🔁", winner: "you" }
      : { title: "🦁 Lion wins!", text: "That was the secret code. The lion is doing a victory dance! Want another go?", btn: "Try again 🔁", winner: "lion" });
  }
  $("#cAgain").addEventListener("click", startCode);

  /* =========================================================
     3. GUESS THE WORD
     The lion hides a word. Its length is secret until you use the hint.
     Guesses can be any length; letters get green / yellow / red like the code game.
     ========================================================= */
  const WORD_TRIES = 12;
  const MAX_LETTERS = 12;
  const WORDS = (
    "cat dog cow owl bee fox sun sky tea jam pie egg ice map hat cup key box toy bus " +
    "frog duck fish bear lion goat milk cake rice star moon rain snow leaf tree park book kite ship road gift song " +
    "panda tiger zebra horse sheep mango apple grape lemon bread honey candy pizza cloud storm beach river " +
    "plant grass flower music dance smile happy sunny party train plane clock chair table pencil paper " +
    "rabbit monkey turtle parrot donkey banana cherry orange coffee cookie butter garden forest island bridge " +
    "castle rocket window pillow candle basket bamboo puzzle summer winter spring laptop camera guitar " +
    "dolphin penguin giraffe kitchen blanket rainbow sunrise balloon chicken pancake noodles holiday library " +
    "picnic monsoon coconut jackfruit elephant butterfly sandwich mountain treasure umbrella birthday football " +
    "pineapple chocolate starlight adventure fireworks lighthouse"
  ).split(" ").filter((w) => w.length >= 3 && w.length <= 9);

  const W = { secret: "", typed: "", tries: [], over: false, hint: false, keyState: {} };

  // greens where letters line up, then yellows for letters still left in the word, the rest red
  function scoreWord(guess, secret) {
    const marks = guess.split("").map(() => "r");
    const left = {};
    for (let i = 0; i < secret.length; i++) {
      if (guess[i] === secret[i]) marks[i] = "g";
      else left[secret[i]] = (left[secret[i]] || 0) + 1;
    }
    for (let i = 0; i < guess.length; i++) {
      if (marks[i] === "g") continue;
      if (left[guess[i]] > 0) { marks[i] = "y"; left[guess[i]]--; }
    }
    return marks;
  }

  function startWord() {
    let next;
    do { next = WORDS[Math.floor(Math.random() * WORDS.length)]; } while (next === W.secret && WORDS.length > 1);
    Object.assign(W, { secret: next, typed: "", tries: [], over: false, hint: false, keyState: {} });
    $("#wResult").hidden = true; $("#wPlay").hidden = false;
    $("#wHint").disabled = false;
    $("#wHint").textContent = "💡 Hint: how many letters?";
    say($("#wLionSays"), `I'm thinking of a secret word! I won't say how long it is… unless you ask for a hint. You get ${WORD_TRIES} tries. 🦁`);
    const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
    const pad = $("#wPad");
    pad.innerHTML = "";
    rows.forEach((r, i) => {
      const row = document.createElement("div");
      row.className = "qrow";
      const keys = r.split("").map((c) => ({ key: c, label: c.toUpperCase() }));
      if (i === 2) { keys.unshift({ key: "enter", label: "Enter", cls: "go wide-key" }); keys.push({ key: "back", label: "⌫", cls: "fn wide-key", aria: "Delete" }); }
      buildPad(row, keys, wordKey);
      pad.appendChild(row);
    });
    drawWordInput(); drawWordNotes(); drawWordChances();
  }

  function drawWordChances() {
    const left = WORD_TRIES - W.tries.length;
    $("#wChances").textContent = `❤️ ${left} of ${WORD_TRIES} tries left`;
    $("#wChances").classList.toggle("low", left <= 2);
  }
  function drawWordInput() {
    const box = $("#wInput");
    box.innerHTML = "";
    box.classList.toggle("fixed", W.hint);
    const n = W.hint ? W.secret.length : Math.max(W.typed.length + 1, 3);
    for (let i = 0; i < Math.min(n, MAX_LETTERS); i++) {
      const s = document.createElement("span");
      const has = W.typed[i] !== undefined;
      s.className = "slot wslot" + (has ? " filled" : "") + (i === W.typed.length ? " now" : "") + (!W.hint && !has && i > W.typed.length ? " ghost" : "");
      s.textContent = has ? W.typed[i].toUpperCase() : "";
      box.appendChild(s);
    }
  }
  function drawWordNotes() {
    const ol = $("#wNotes");
    ol.innerHTML = "";
    if (!W.tries.length) { ol.innerHTML = '<li class="empty">No guesses yet.</li>'; return; }
    W.tries.forEach((t, i) => {
      const li = document.createElement("li");
      li.className = "code-row word-row";
      li.innerHTML = `<small>Try ${i + 1}</small><span class="tiles"></span>`;
      const tiles = li.querySelector(".tiles");
      t.guess.split("").forEach((c, j) => {
        const tile = document.createElement("span");
        tile.className = "t " + t.marks[j];
        tile.textContent = c.toUpperCase();
        tile.title = { g: "Right spot", y: "In the word, wrong spot", r: "Not in the word" }[t.marks[j]];
        tile.style.animationDelay = j * 0.08 + "s";
        tiles.appendChild(tile);
      });
      ol.appendChild(li);
    });
    ol.lastElementChild.classList.add("fresh");
    ol.scrollTop = ol.scrollHeight;
  }
  function paintWordKeys() {
    $("#wPad").querySelectorAll(".key").forEach((b) => {
      b.classList.remove("g", "y", "r");
      const st = W.keyState[b.dataset.key];
      if (st) b.classList.add(st);
    });
  }

  function wordKey(k) {
    if (W.over || $("#wPlay").hidden) return;
    const max = W.hint ? W.secret.length : MAX_LETTERS;
    if (k === "back") W.typed = W.typed.slice(0, -1);
    else if (k === "enter") return submitWord();
    else if (/^[a-z]$/.test(k) && W.typed.length < max) W.typed += k;
    drawWordInput();
  }

  function submitWord() {
    const lion = $("#wLionSays");
    if (W.typed.length < 2) { say(lion, "Type a word first! At least 2 letters. 🙂", "warn"); shake($("#wInput")); return; }
    if (W.tries.some((t) => t.guess === W.typed)) { say(lion, `You already tried "${W.typed.toUpperCase()}"! 😉`, "warn"); shake($("#wInput")); return; }
    const marks = scoreWord(W.typed, W.secret);
    W.tries.push({ guess: W.typed, marks });
    W.typed.split("").forEach((c, i) => { if (!W.keyState[c] || RANK[marks[i]] > RANK[W.keyState[c]]) W.keyState[c] = marks[i]; });
    const won = W.typed === W.secret;
    W.typed = "";
    drawWordInput(); drawWordNotes(); drawWordChances(); paintWordKeys();
    if (won) return finishWord(true);
    if (W.tries.length >= WORD_TRIES) return finishWord(false);
    const greens = marks.filter((m) => m === "g").length, yellows = marks.filter((m) => m === "y").length;
    say(lion, greens || yellows
      ? `${greens} in the right spot, ${yellows} in the wrong spot. You're getting there! 🦁`
      : "None of those letters are in my word! 😼");
  }

  $("#wHint").addEventListener("click", () => {
    if (W.hint || W.over) return;
    W.hint = true;
    W.typed = W.typed.slice(0, W.secret.length);
    $("#wHint").disabled = true;
    $("#wHint").textContent = `💡 ${W.secret.length} letters`;
    say($("#wLionSays"), `Okay, here's a hint: my word has ${W.secret.length} letters! 🤫`, "good");
    drawWordInput();
  });

  function finishWord(userWon) {
    W.over = true;
    const n = W.tries.length;
    const hintNote = W.hint ? " with a little hint." : " without any hint! 🌟";
    const rev = $("#wReveal");
    rev.innerHTML = "";
    W.secret.split("").forEach((c) => { const t = document.createElement("span"); t.className = "t g"; t.textContent = c.toUpperCase(); rev.appendChild(t); });
    showResult("w", userWon, userWon
      ? { title: "🎉 You found it!", text: `You guessed the lion's word in ${n} ${n === 1 ? "try" : "tries"}${hintNote} The lion is celebrating your win!`, btn: "Play again 🔁" }
      : { title: "🦁 Lion wins!", text: "That was the secret word. The lion is doing a victory dance! Want another go?", btn: "Try again 🔁", winner: "lion" });
  }
  $("#wAgain").addEventListener("click", startWord);

  /* =========================================================
     4. HANGMAN (balloon edition)
     Guess one letter at a time. Each wrong letter pops one of the panda's balloons.
     ========================================================= */
  const BALLOONS = 6;
  const BALLOON_COLORS = ["#ff8fab", "#ffd166", "#7cc4ff", "#9ee493", "#c9b6ff", "#ffad7a"];
  const H = { secret: "", tried: [], wrong: 0, over: false };

  function startHang() {
    let next;
    do { next = WORDS[Math.floor(Math.random() * WORDS.length)]; } while (next === H.secret && WORDS.length > 1);
    Object.assign(H, { secret: next, tried: [], wrong: 0, over: false });
    $("#hResult").hidden = true; $("#hPlay").hidden = false;
    say($("#hLionSays"), `Guess my word one letter at a time! Every wrong letter pops one of the panda's balloons. Don't let all ${BALLOONS} pop! 🎈`);
    const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
    const pad = $("#hPad");
    pad.innerHTML = "";
    rows.forEach((r) => {
      const row = document.createElement("div");
      row.className = "qrow";
      buildPad(row, r.split("").map((c) => ({ key: c, label: c.toUpperCase() })), hangKey);
      pad.appendChild(row);
    });
    const bb = $("#hBalloons");
    bb.innerHTML = "";
    for (let i = 0; i < BALLOONS; i++) {
      const b = document.createElement("span");
      b.className = "balloon";
      b.style.setProperty("--c", BALLOON_COLORS[i % BALLOON_COLORS.length]);
      b.style.setProperty("--tilt", (i - (BALLOONS - 1) / 2) * 9 + "deg");
      b.style.animationDelay = i * 0.25 + "s";
      bb.appendChild(b);
    }
    drawHang(); drawHangNotes();
  }

  function drawHang() {
    const box = $("#hWord");
    box.innerHTML = "";
    H.secret.split("").forEach((c) => {
      const s = document.createElement("span");
      const shown = H.tried.includes(c) || H.over;
      s.className = "blank" + (shown ? " shown" : "") + (H.over && !H.tried.includes(c) ? " missed" : "");
      s.textContent = shown ? c.toUpperCase() : "";
      box.appendChild(s);
    });
    const left = BALLOONS - H.wrong;
    $("#hLives").textContent = `🎈 ${left} of ${BALLOONS} balloons left`;
    $("#hLives").classList.toggle("low", left <= 2);
    $("#hLen").textContent = `${H.secret.length} letters`;
    // pop balloons and let the panda sink a little with each one
    $("#hBalloons").querySelectorAll(".balloon").forEach((b, i) => b.classList.toggle("popped", i >= left));
    $("#hFloater").style.setProperty("--sink", H.wrong / BALLOONS);
  }

  function drawHangNotes() {
    const ol = $("#hNotes");
    ol.innerHTML = "";
    if (!H.tried.length) { ol.innerHTML = '<li class="empty">No letters yet.</li>'; return; }
    const li = document.createElement("li");
    li.className = "hang-row";
    H.tried.forEach((c) => {
      const t = document.createElement("span");
      const ok = H.secret.includes(c);
      t.className = "t " + (ok ? "g" : "r");
      t.textContent = c.toUpperCase();
      t.title = ok ? "In the word" : "Not in the word";
      li.appendChild(t);
    });
    ol.appendChild(li);
    const right = H.tried.filter((c) => H.secret.includes(c)).length;
    const sum = document.createElement("li");
    sum.className = "hang-sum";
    sum.innerHTML = `<span><i class="t g"></i>${right} right</span><span><i class="t r"></i>${H.wrong} wrong</span>`;
    ol.appendChild(sum);
  }

  function hangKey(k) {
    if (H.over || $("#hPlay").hidden || !/^[a-z]$/.test(k)) return;
    const lion = $("#hLionSays");
    if (H.tried.includes(k)) { say(lion, `You already tried ${k.toUpperCase()}! 😉`, "warn"); return; }
    H.tried.push(k);
    const key = $("#hPad").querySelector(`[data-key="${k}"]`);
    const hit = H.secret.includes(k);
    if (key) { key.classList.add(hit ? "g" : "r"); key.disabled = true; }
    if (hit) {
      const n = H.secret.split("").filter((c) => c === k).length;
      say(lion, n > 1 ? `Yes! There are ${n} ${k.toUpperCase()}s! 🎉` : `Yes! ${k.toUpperCase()} is in my word! ✨`, "good");
    } else {
      H.wrong++;
      const left = BALLOONS - H.wrong;
      say(lion, left ? `Pop! 💥 No ${k.toUpperCase()}. ${left} ${left === 1 ? "balloon" : "balloons"} left!` : "Pop! 💥 That was the last balloon!", "warn");
      shake($("#hScene"));
    }
    drawHang(); drawHangNotes();
    if (H.secret.split("").every((c) => H.tried.includes(c))) return finishHang(true);
    if (H.wrong >= BALLOONS) return finishHang(false);
  }

  function finishHang(userWon) {
    H.over = true;
    drawHang();
    const rev = $("#hReveal");
    rev.innerHTML = "";
    H.secret.split("").forEach((c) => { const t = document.createElement("span"); t.className = "t g"; t.textContent = c.toUpperCase(); rev.appendChild(t); });
    const left = BALLOONS - H.wrong;
    setTimeout(() => showResult("h", userWon, userWon
      ? { title: "🎉 You saved the panda!", text: `You found the word with ${left} ${left === 1 ? "balloon" : "balloons"} still floating! The lion is celebrating your win!`, btn: "Play again 🔁" }
      : { title: "🦁 Lion wins!", text: "All the balloons popped and the panda drifted down safely. That was the word! Want another go?", btn: "Try again 🔁", winner: "lion" }), 700);
  }
  $("#hAgain").addEventListener("click", startHang);

  /* ---------- shared result screen: the lion celebrates the winner ---------- */
  function showResult(p, userWon, r) {
    $(`#${p}Play`).hidden = true;
    const box = $(`#${p}Result`);
    box.hidden = false;
    box.classList.toggle("lost", !userWon);
    $(`#${p}ResultTitle`).textContent = r.title;
    $(`#${p}ResultText`).textContent = r.text;
    $(`#${p}Again`).textContent = r.btn;
    // who's on the podium: you (trophy), the panda (crown) or the lion himself (crown)
    const fig = $(`#${p}WinnerFig`);
    fig.hidden = r.winner === "lion";
    fig.classList.toggle("you", userWon);
    box.querySelector(".lion-party").classList.toggle("crowned", r.winner === "lion");
    confetti(box.querySelector(".confetti-box"));
    saveScore(p, userWon, box);
    box.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  }

  /* ---------- scores for logged-in players (js/auth.js + Supabase) ---------- */
  const GAME_OF = { n: "number", c: "code", w: "word", h: "hang" };
  const AUTH = () => window.PandalionAuth;
  function scoreLine(box) {
    let line = box.querySelector(".score-line");
    if (!line) {
      line = document.createElement("p");
      line.className = "score-line";
      line.setAttribute("aria-live", "polite");
      const after = box.querySelector("[id$='ResultText']");
      after.insertAdjacentElement("afterend", line);
    }
    return line;
  }
  const recordHTML = (r) => {
    const a = AUTH();
    return `<b>Your record:</b> 🏆 You ${r.player_wins} · 🐼🦁 ${r.computer_wins} · <b>${a.percent(r)}</b> win rate`;
  };
  async function saveScore(p, userWon, box) {
    const line = scoreLine(box);
    const a = AUTH();
    if (!a || !a.sb) { line.hidden = true; return; }
    line.hidden = false;
    await a.ready;
    if (!a.user) {
      line.innerHTML = `🐾 <button type="button" class="link-btn" data-auth-open="login">Log in</button> or <button type="button" class="link-btn" data-auth-open="signup">sign up</button> to save your wins and see your win %.`;
      return;
    }
    line.textContent = "Saving your score…";
    try {
      const row = await a.recordGame(GAME_OF[p], userWon);
      line.innerHTML = recordHTML(row);
      paintScoreboard();
    } catch (e) {
      console.warn("[Pandalion] score not saved", e);
      line.textContent = "Couldn't save this score right now. 🙈";
    }
  }

  // Gaming Corner menu: a little scoreboard above the game cards
  const board = (() => {
    const menu = document.getElementById("menu");
    if (!menu || !AUTH() || !AUTH().sb) return null;
    const el = document.createElement("div");
    el.className = "scoreboard";
    el.id = "scoreboard";
    const cards = menu.querySelector(".game-cards");
    menu.insertBefore(el, cards);
    return el;
  })();
  async function paintScoreboard() {
    if (!board) return;
    const a = AUTH();
    if (!a.user) {
      board.innerHTML = `<div class="sb-guest"><span class="sb-emoji" aria-hidden="true">🏆</span><div><b>Keep score!</b><span>Log in to save how many times you beat the panda and the lion, and your win %.</span></div>
        <div class="sb-btns"><button type="button" class="btn honey" data-auth-open="login">Log in</button><button type="button" class="btn ghost" data-auth-open="signup">Sign up</button></div></div>`;
      return;
    }
    board.innerHTML = `<h2>🏆 ${a.name().replace(/[&<>"']/g, "")}'s scoreboard</h2><div class="stats-table-wrap"><table class="stats-table"><tbody><tr><td>Counting your wins…</td></tr></tbody></table></div>`;
    try { board.querySelector("table").innerHTML = a.statsTableHTML(await a.getStats()); }
    catch (e) { board.querySelector("table").innerHTML = "<tbody><tr><td>Couldn't load your scores right now.</td></tr></tbody>"; }
  }
  if (AUTH() && AUTH().onChange) AUTH().onChange((user) => {
    paintScoreboard();
    // logged in from a result screen? update its "log in to save" line
    if (user) document.querySelectorAll(".score-line").forEach((l) => {
      if (l.querySelector("[data-auth-open]")) l.textContent = "🎉 You're logged in! Your next games will be saved.";
    });
  });

  /* ---------- physical keyboard ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
    const view = location.hash.slice(1);
    if (view === "hang") {
      if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); hangKey(e.key.toLowerCase()); flashKey("#hPad", e.key.toLowerCase()); }
      return;
    }
    if (view === "word") {
      const wk = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.key === "Backspace" ? "back" : e.key === "Enter" ? "enter" : null;
      if (wk) { e.preventDefault(); wordKey(wk); flashKey("#wPad", wk); }
      return;
    }
    const k = /^\d$/.test(e.key) ? e.key : e.key === "Backspace" ? "back" : e.key === "Enter" ? "enter" : e.key === "-" ? "neg" : null;
    if (!k) return;
    if (view === "number") { e.preventDefault(); numberKey(k); flashKey("#nPad", k); }
    if (view === "code") { e.preventDefault(); codeKey(k); flashKey("#cPad", k); }
  });
  function flashKey(pad, k) {
    const b = $(pad).querySelector(`[data-key="${k}"]`);
    if (!b) return;
    b.classList.add("pressed"); setTimeout(() => b.classList.remove("pressed"), 120);
  }

  /* ---------- views (#menu, #number, #code) ---------- */
  function route() {
    // game pages (games/…/index.html) say which game to open in <body data-game="…">
    const games = ["number", "code", "word", "hang"];
    const fromHash = location.hash.slice(1);
    const v = games.includes(fromHash) ? fromHash : games.includes(document.body.dataset.game) ? document.body.dataset.game : "menu";
    document.querySelectorAll(".view").forEach((s) => (s.hidden = s.id !== v));
    if (v === "code" && !C.secret) startCode();
    if (v === "word" && !W.secret) startWord();
    if (v === "hang" && !H.secret) startHang();
    // keep each page's own search title; only change it when a game is opened with #… on the menu page
    if (!document.body.dataset.game) {
      if (!document.body.dataset.title) document.body.dataset.title = document.title;
      document.title = fromHash && v !== "menu" ? ({ number: "Guess the Number", code: "Lion's Secret Code", word: "Guess the Word", hang: "Hangman" }[v] + " · Pandalion") : document.body.dataset.title;
    }
    if (fromHash) window.scrollTo({ top: 0, behavior: "auto" });
  }
  window.addEventListener("hashchange", route);
  route();
})();
