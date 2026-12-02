/* =========================================================
   PANDALION AI — free AI assistant
   Engines (all free for you, the site owner):
     free   → Pollinations text API (no key, ~1 request / 15 s)
     puter  → Puter.js "user-pays" (each visitor signs in to Puter, free starter credit)
     device → WebLLM, runs a small model inside the visitor's browser (WebGPU)
   Pictures → Pollinations image API (no key)
   ========================================================= */
(function () {
  const $ = (s) => document.querySelector(s);

  /* ---------- personality ---------- */
  const BASE = `You are Pandalion AI, the friendly AI assistant of Pandalion (pandalion.in), a cute website village run by two best friends: a calm, cuddly panda and a brave, sunny lion.
- Answer in the same language the user writes in. If they write Manglish (Malayalam in English letters), reply in friendly Manglish.
- Use Markdown: short paragraphs, bullet lists, **bold** for key points, and code blocks for code.
- Keep answers focused. Give longer, structured answers only when the question needs it.
- If you don't know something or it may have changed recently, say so honestly. Never invent facts, numbers or links.
- About Pandalion: it has the Render Room (turns HTML into images), the Parcel House (track a Pandalion Express parcel with its Order ID at pages/parcel-house/index.html), the Gaming Corner (free games, each with its own page: games/guess-the-number/, games/guess-the-code/ (Lion's Secret Code), games/guess-the-word/ and games/hangman/ (balloon Hangman)), an Announcements board, and Tiny Lab (coming soon), a Suggest Box, and you, Pandalion AI.
  In this chat users can switch on 🌐 Search (live web), 🧠 Think (step-by-step reasoning), 🎨 Image (paint a picture) and 🎬 Video (make a short video), and pick a personality at the top.
- Users can attach photos, videos (you receive a few still frames from the video, in order) and files (you receive their text).
  Look carefully at images and refer to specific details. If asked to rate something (a photo, video, outfit, drawing, design, food, selfie…),
  give a clear score out of 10, say what works well, and give 2-3 specific tips to make it even better. Be honest but kind.
  For a video, comment on what happens across the frames: story, framing, lighting, pacing and how to make it better.
  For files, answer using their content (summarise, explain, find mistakes, answer questions).`;

  // Grok-style personalities (top-right picker)
  const PERSONAS = {
    normal: { label: "🐼 Normal", text: "Personality: warm, cheerful, encouraging and genuinely helpful. Use an emoji now and then (🐼🦁✨🌿), but stay clear and useful." },
    fun: { label: "😂 Fun", text: `Personality: FUN MODE. You are witty, cheeky and playfully sarcastic, like a clever friend with great comic timing.
Throw in jokes, funny comparisons, light teasing and pop-culture or Kerala-style humour, but still give a genuinely correct, useful answer.
Keep the jokes kind: no insults about anyone's looks, body, religion, caste, gender or other personal traits, and no mean-spirited content.` },
    roast: { label: "🔥 Roast", text: `Personality: ROAST MODE. The user wants to be playfully roasted, like a comedy roast between friends.
Roast their question, choices, photo, outfit, code or writing with clever, over-the-top jokes, then finish with genuinely helpful advice and a warm compliment.
Stay playful, never cruel: never mock body, weight, skin colour, disabilities, religion, caste, gender or anything the person can't change. Roast choices, not people.` },
    teacher: { label: "📚 Teacher", text: "Personality: a patient, brilliant teacher. Explain step by step with simple words, small examples and analogies. End with a one-line summary, and offer a quick practice question when it fits." },
    story: { label: "📖 Storyteller", text: "Personality: a magical storyteller from the Pandalion village. Answer with vivid, imaginative storytelling, still making sure the real answer or information is clear and correct." }
  };

  const THINK_RULE = `THINK MODE IS ON: before answering, reason step by step inside <think> and </think> tags.
Inside the tags, work the problem out carefully: understand the question, consider approaches, check calculations and catch mistakes.
Keep it under 250 words. After </think>, write the final answer for the user (do not repeat all of the reasoning there).`;

  function systemPrompt(opts = {}) {
    const now = new Date();
    const date = now.toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    const time = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    let s = BASE + "\n\n" + (PERSONAS[persona] || PERSONAS.normal).text + `\n\nToday is ${date}, local time ${time}.`;
    if (opts.search) s += "\n\nLIVE SEARCH IS ON: when live web results are given to you, base your answer on them, mention dates when they matter, and cite them with their numbers like [1] or [2]. If the results don't answer the question, say so honestly.";
    if (opts.think) s += "\n\n" + THINK_RULE;
    return s;
  }
  const SYSTEM = BASE + "\n\n" + PERSONAS.normal.text;   // used by the simple fallback endpoint

  const STARTERS = [
    { key: "news", t: "🌐 Today's news", s: "live web search with sources", search: true, p: "What are the top news headlines in India today?" },
    { key: "roast", t: "🔥 Roast my photo", s: "upload a pic and get roasted", persona: "roast", pick: "image", p: "Roast this photo, then rate it out of 10 and tell me how to make it better 😄" },
    { key: "video", t: "🎬 Make a video", s: "a panda and lion dancing in the rain", mode: "video", p: "a cute panda and a lion dancing together in the rain, cinematic, warm street lights" },
    { key: "think", t: "🧠 Think hard", s: "solve a tricky puzzle step by step", think: true, p: "A bat and a ball cost ₹110 in total. The bat costs ₹100 more than the ball. How much does the ball cost?" },
    { key: "draw", t: "🎨 Draw a picture", s: "a panda and a lion having tea", mode: "image", p: "a cute panda and a lion having tea in a cosy bamboo cafe, soft watercolor" },
    { key: "rate", t: "⭐ Rate my video", s: "get a score and tips", pick: "video", p: "Rate this video out of 10 and tell me how to make it better." }
  ];

  const ENGINE_NOTES = {
    free: "Free, no sign-in. Small pause between messages (about 30 s). Photos are answered by the 🦁 Smart engine.",
    puter: "Smarter answers. Each visitor signs in to a free Puter account once.",
    device: "Private: downloads a small AI (~0.9 GB) into your browser once. Needs Chrome or Edge on a computer with WebGPU."
  };

  /* ---------- storage ---------- */
  const KEY = "pandalion_ai_chats";
  const PREF = "pandalion_ai_engine";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (_) { return []; } };
  const save = () => {
    // full-size pictures and file text are only needed while chatting; keep history light
    const slim = chats.slice(0, 40).map((c, ci) => ({ ...c, messages: c.messages.map((m) => !m.attachments ? m : {
      ...m, attachments: m.attachments.map((a) => ({ ...a, full: ci === 0 ? a.full : undefined, frames: ci === 0 ? a.frames : undefined, text: a.text ? a.text.slice(0, ci === 0 ? MAX_TEXT_SAVE : 2000) : a.text }))
    }) }));
    for (let tries = 0; tries < 4; tries++) {
      try { localStorage.setItem(KEY, JSON.stringify(slim)); return; }
      catch (_) {
        // storage full: drop pictures from the oldest chats first
        for (let i = slim.length - 1; i >= 0; i--) slim[i].messages.forEach((m) => m.attachments && m.attachments.forEach((a) => { a.full = a.frames = undefined; if (tries > 0) a.thumb = undefined; }));
        if (tries >= 2) slim.splice(Math.ceil(slim.length / 2));
      }
    }
  };
  const MAX_TEXT_SAVE = 15000;
  let chats = load();
  let current = null;
  let engine = (() => { try { return localStorage.getItem(PREF) || "free"; } catch (_) { return "free"; } })();
  let mode = "chat";
  const pref = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } };
  const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  let persona = pref("pandalion_ai_persona", "normal");
  if (!PERSONAS[persona]) persona = "normal";
  const toggles = { search: pref("pandalion_ai_search", "0") === "1", think: pref("pandalion_ai_think", "0") === "1" };
  let busy = false;
  let stopFlag = false;
  let abortCtl = null;

  /* ---------- elements ---------- */
  const thread = $("#thread");
  const input = $("#input");
  const sendBtn = $("#sendBtn");
  const stopBtn = $("#stopBtn");

  /* ---------- helpers ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const scrollDown = () => { thread.scrollTop = thread.scrollHeight; };
  function setStatus(text, state = "") { $("#statusText").textContent = text; $("#statusDot").className = "dot " + state; }

  /* ---------- tiny, safe Markdown renderer ---------- */
  function md(src) {
    const blocks = [];
    let s = String(src || "").replace(/\r/g, "");
    // fenced code
    s = s.replace(/```([\w+-]*)\n?([\s\S]*?)(```|$)/g, (_, lang, code) => {
      blocks.push(`<div class="code-wrap"><div class="code-head"><span>${esc(lang || "code")}</span><button type="button" data-copy>Copy</button></div><pre><code>${esc(code.replace(/\n$/, ""))}</code></pre></div>`);
      return `\u0000${blocks.length - 1}\u0000`;
    });
    s = esc(s);
    const inline = (t) => t
      .replace(/`([^`\n]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[\s(])\*(?!\s)([^*\n]+?)\*(?=[\s).,!?:;]|$)/g, (m0, a, b) => (/\s$/.test(b) ? m0 : `${a}<em>${b}</em>`))
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');

    const lines = s.split("\n");
    let html = "", list = null, para = [];
    const flushPara = () => { if (para.length) { html += `<p>${inline(para.join("<br>"))}</p>`; para = []; } };
    const flushList = () => { if (list) { html += `<${list.type}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.type}>`; list = null; } };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let m;
      if (/^\u0000\d+\u0000$/.test(line.trim())) { flushPara(); flushList(); html += line.trim(); continue; }
      if (!line.trim()) { flushPara(); flushList(); continue; }
      if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flushPara(); flushList(); const n = Math.min(3, m[1].length + 1); html += `<h${n}>${inline(m[2])}</h${n}>`; continue; }
      if ((m = line.match(/^\s*[-*•]\s+(.*)/))) { flushPara(); if (!list || list.type !== "ul") { flushList(); list = { type: "ul", items: [] }; } list.items.push(m[1]); continue; }
      if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) { flushPara(); if (!list || list.type !== "ol") { flushList(); list = { type: "ol", items: [] }; } list.items.push(m[1]); continue; }
      if ((m = line.match(/^&gt;\s?(.*)/))) { flushPara(); flushList(); html += `<blockquote>${inline(m[1])}</blockquote>`; continue; }
      if (/^\|.*\|\s*$/.test(line) && lines[i + 1] && /^\|?\s*:?-{2,}/.test(lines[i + 1])) {
        flushPara(); flushList();
        const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));
        let t = `<table><thead><tr>${cells(line).map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>`;
        i += 2;
        while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) { t += `<tr>${cells(lines[i]).map((c) => `<td>${c}</td>`).join("")}</tr>`; i++; }
        i--; html += t + "</tbody></table>"; continue;
      }
      if (list && /^\s{2,}\S/.test(line)) { list.items[list.items.length - 1] += " " + line.trim(); continue; }
      flushList(); para.push(line);
    }
    flushPara(); flushList();
    return html.replace(/\u0000(\d+)\u0000/g, (_, n) => blocks[Number(n)]);
  }

  /* ---------- chats ---------- */
  function newChat() {
    current = { id: uid(), title: "New chat", messages: [], updated: Date.now() };
    render();
    input.focus();
  }
  function openChat(id) {
    const c = chats.find((x) => x.id === id);
    if (!c) return;
    current = c;
    render();
    closeSide();
  }
  function persist() {
    if (!current.messages.length) return;
    current.updated = Date.now();
    chats = [current, ...chats.filter((c) => c.id !== current.id)];
    save();
    renderList();
  }
  function deleteChat(id) {
    chats = chats.filter((c) => c.id !== id);
    save();
    if (current && current.id === id) newChat(); else renderList();
  }

  function renderList() {
    const box = $("#chatList");
    box.innerHTML = "";
    if (!chats.length) { box.innerHTML = `<p class="chat-empty">Your chats will appear here 🌱</p>`; return; }
    chats.forEach((c) => {
      const b = document.createElement("div");
      b.className = "chat-item" + (current && c.id === current.id ? " on" : "");
      b.setAttribute("role", "button"); b.tabIndex = 0;
      b.innerHTML = `<span></span><button type="button" class="del" aria-label="Delete chat" title="Delete">🗑️</button>`;
      b.querySelector("span").textContent = c.title;
      b.addEventListener("click", (e) => { if (e.target.closest(".del")) { deleteChat(c.id); } else openChat(c.id); });
      b.addEventListener("keydown", (e) => { if (e.key === "Enter") openChat(c.id); });
      box.appendChild(b);
    });
  }

  function render() {
    thread.querySelectorAll(".row").forEach((r) => r.remove());
    $("#welcome").hidden = current.messages.length > 0;
    $("#chatTitle").textContent = current.messages.length ? current.title : "Pandalion AI";
    current.messages.forEach((m) => addRow(m));
    markLast();
    renderList();
    scrollDown();
  }

  /* ---------- rows ---------- */
  function addRow(m) {
    const row = document.createElement("div");
    row.className = "row " + (m.role === "user" ? "user" : "bot");
    if (m.role === "user") {
      row.innerHTML = `<div class="bubble"></div>`;
      const b = row.querySelector(".bubble");
      if (m.attachments && m.attachments.length) {
        b.classList.add("has-att");
        const grid = document.createElement("div");
        grid.className = "att-grid";
        const visuals = m.attachments.filter((a) => a.kind !== "file");
        m.attachments.forEach((a) => {
          if (a.kind === "file") {
            const f = document.createElement("div");
            f.className = "att-file"; f.innerHTML = `${fileIcon(a.name)} <span></span>`;
            f.querySelector("span").textContent = a.name;
            grid.appendChild(f);
          } else {
            const wrap = document.createElement("span");
            if (a.kind === "video") wrap.className = "att-vid";
            const img = document.createElement("img");
            img.src = a.thumb || ""; img.alt = a.kind === "video" ? "Video: " + a.name : "Your picture";
            if (visuals.length === 1) img.className = "one";
            img.addEventListener("click", () => zoom(a.full || a.thumb));
            wrap.appendChild(img); grid.appendChild(wrap);
          }
        });
        b.appendChild(grid);
        const t = document.createElement("div"); t.className = "txt"; t.textContent = m.content; b.appendChild(t);
      } else {
        b.textContent = m.content;
      }
    } else {
      row.innerHTML = `<div class="avatar"><img src="../../assets/img/logo.svg" alt=""></div><div class="bubble"></div>`;
      fillBot(row, m);
    }
    thread.appendChild(row);
    return row;
  }

  function fillBot(row, m) {
    const b = row.querySelector(".bubble");
    if (m.type === "image") {
      b.innerHTML = `<img class="ai-image" alt="" loading="lazy"><p class="img-caption"></p>`;
      const img = b.querySelector("img");
      img.alt = "AI picture: " + m.prompt;
      img.src = m.url;
      if (m.aspect === "9:16") img.classList.add("tall");
      img.addEventListener("click", () => zoom(m.url));
      img.onerror = () => { b.innerHTML = `<div class="err">The picture painter is busy right now 🎨 Please try again in a moment.</div>`; };
      b.querySelector(".img-caption").textContent = (m.edited ? "🪄 Edited photo: " : "🎨 ") + m.prompt;
      tools(row, m, "image");
    } else if (m.type === "video") {
      const alive = !String(m.url).startsWith("blob:") || liveBlobs.has(m.url);
      b.innerHTML = alive
        ? `<video class="ai-video" controls playsinline loop preload="metadata"></video><p class="img-caption"></p>`
        : `<div class="video-gone"><img alt=""><span>🎬 This animation was made on an earlier visit. Tap 🔁 to make it again.</span></div><p class="img-caption"></p>`;
      if (alive) {
        const v = b.querySelector("video");
        if (m.poster) v.poster = m.poster;
        if (m.aspect === "9:16") v.classList.add("tall");
        v.addEventListener("loadedmetadata", () => { if (thread.scrollHeight - thread.scrollTop - thread.clientHeight < 700) scrollDown(); }, { once: true });
        v.src = m.url;
        v.onerror = () => { const n = document.createElement("div"); n.className = "err"; n.textContent = "This video link has expired. Tap 🔁 to make it again."; v.replaceWith(n); };
      } else if (m.poster) b.querySelector(".video-gone img").src = m.poster;
      else b.querySelector(".video-gone img").remove();
      b.querySelector(".img-caption").textContent = (m.kind === "ai" ? `🎬 ${/pixverse/i.test(m.model || "pixverse") ? "PixVerse" : (m.model || "AI")} video${m.style && m.style !== "auto" ? " · " + STYLES[m.style].label : ""}: ` : m.kind === "hf" ? `🎬 Free AI video (Wan 2.2)${m.style && m.style !== "auto" ? " · " + STYLES[m.style].label : ""}: ` : "✨ Animated picture (camera move only): ") + m.prompt;
      if (m.note) { const n = document.createElement("p"); n.className = "video-note"; n.textContent = m.note; b.appendChild(n); }
      tools(row, m, "video");
    } else if (m.type === "error") {
      b.innerHTML = `<div class="err"></div>`;
      b.querySelector(".err").textContent = m.content;
    } else {
      b.innerHTML = thoughtsHtml(m.thoughts, false, m.thinkSecs) + md(m.content) + sourcesHtml(m.sources);
      tools(row, m, "text");
    }
  }

  // 🧠 "Thought for 6s" box (Think mode)
  function thoughtsHtml(thoughts, live, secs) {
    if (!thoughts && !live) return "";
    const head = live ? `<span class="spin"></span> Thinking…` : `🧠 Thought for ${Math.max(1, secs || 1)}s`;
    return `<details class="thoughts"${live ? " open" : ""}><summary>${head}</summary><div class="thoughts-body">${md(thoughts || "…")}</div></details>`;
  }

  // 🌐 source chips (Search mode)
  function sourcesHtml(sources) {
    if (!sources || !sources.length) return "";
    const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (_) { return u; } };
    return `<div class="sources"><span class="sources-label">🌐 Sources</span>${sources.slice(0, 10).map((x, i) =>
      `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(x.title || x.url)}"><b>${i + 1}</b><span>${esc(x.title || host(x.url))}</span><small>${esc(host(x.url))}</small></a>`).join("")}</div>`;
  }

  function tools(row, m, kind) {
    const t = document.createElement("div");
    t.className = "msg-tools";
    t.innerHTML = kind === "image"
      ? `<button type="button" data-act="open">🔍 Open</button><button type="button" data-act="dl">⬇️ Download</button><button type="button" data-act="animate">🎬 Animate</button><button type="button" data-act="again">🔁 Another one</button>`
      : kind === "video"
      ? `<button type="button" data-act="dlv">⬇️ Download</button><button type="button" data-act="again">🔁 Make again</button>`
      : `<button type="button" data-act="copy">📋 Copy</button><button type="button" data-act="speak">🔊 Read</button><button type="button" data-act="again">🔁 Retry</button>`;
    row.querySelector(".bubble").appendChild(t);
    t.addEventListener("click", async (e) => {
      const act = e.target.closest("button")?.dataset.act;
      if (act === "copy") { try { await navigator.clipboard.writeText(m.content); toast("Copied! 📋"); } catch (_) { toast("Couldn't copy 🙈"); } }
      if (act === "speak") speak(m.content);
      if (act === "open") window.open(m.url, "_blank", "noopener");
      if (act === "dl") downloadImage(m);
      if (act === "dlv") downloadVideo(m);
      if (act === "animate") animateFromChat(m);
      if (act === "again") regenerate(row);
    });
  }

  function markLast() {
    thread.querySelectorAll(".row.bot").forEach((r) => r.classList.remove("last"));
    const bots = thread.querySelectorAll(".row.bot");
    if (bots.length) bots[bots.length - 1].classList.add("last");
  }

  // copy buttons inside code blocks
  thread.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn) return;
    const code = btn.closest(".code-wrap").querySelector("code").textContent;
    try { await navigator.clipboard.writeText(code); btn.textContent = "Copied!"; setTimeout(() => (btn.textContent = "Copy"), 1500); } catch (_) {}
  });

  /* ---------- sending ---------- */
  $("#composer").addEventListener("submit", (e) => { e.preventDefault(); send(input.value); });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(input.value); } });
  input.addEventListener("input", grow);
  function grow() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 200) + "px"; }

  async function send(raw) {
    let text = String(raw || "").trim();
    if (busy) return;
    if (pending.some((a) => a.loading)) { toast("Still reading your files… one moment ⏳"); return; }
    const atts = pending.slice();
    if (!text && !atts.length) return;
    if (!text) text = atts.every((a) => a.kind === "image") ? (atts.length > 1 ? "What do you think of these pictures?" : "What do you think of this picture?")
      : atts.some((a) => a.kind === "video") ? "What happens in this video?" : "Please look at this file and tell me what it's about.";
    input.value = ""; grow();
    pending = []; renderTray();

    const wantsVideo = mode === "video" || /^(\/video|make a video|video)\b[:\s]/i.test(text + " ");
    const wantsImage = !wantsVideo && !atts.length && (mode === "image" || /^(\/imagine|\/draw|draw|paint|sketch)\b[:\s]/i.test(text + " "));
    const userMsg = { role: "user", content: text };
    if (atts.length) userMsg.attachments = atts.map(({ loading, ...a }) => a);
    current.messages.push(userMsg);
    if (current.messages.length === 1) current.title = text.slice(0, 42) + (text.length > 42 ? "…" : "");
    $("#welcome").hidden = true;
    $("#chatTitle").textContent = current.title;
    addRow(userMsg);
    persist();
    scrollDown();

    const wantsEdit = !wantsVideo && mode === "image" && atts.some((a) => a.kind === "image");
    if (wantsEdit) {
      const pic = atts.find((a) => a.kind === "image");
      await makeEdit(text, pic.full || pic.thumb);
      return;
    }
    if (wantsVideo) {
      const startPic = atts.find((a) => a.kind === "image") || recentPhoto(text);
      if (atts.some((a) => a.kind !== "image")) toast("For videos I can only start from a photo, so files and videos are skipped 🎬");
      const vPrompt = text.replace(/^(\/video|video)\b[:\s]*/i, "").replace(/^(please\s+)?(can you\s+)?(create|make|generate|show|give)( me)?\s+(a\s+|an\s+)?((\d+\s*(s|sec|secs|seconds?|min|minutes?)|short|small|cute|animated|cartoon|ai|quick|little|nice|cinematic)[\s-]+)*(video|clip|animation|reel)\s*(of|showing|where|with|about)?\s*/i, "").trim();
      await makeVideo(vPrompt || text, startPic ? (startPic.full || startPic.thumb) : null);
    }
    else if (mode === "image" && !atts.length && recentPhoto(text)) { const rp = recentPhoto(text); await makeEdit(text, rp.full || rp.thumb); }
    else if (wantsImage) await makeImage(text.replace(/^(\/imagine|\/draw|draw|paint|sketch)\b[:\s]*/i, "") || text);
    else await reply();
  }

  async function regenerate(row) {
    if (busy) return;
    const rows = [...thread.querySelectorAll(".row")];
    const idx = rows.indexOf(row);
    if (idx < 0) return;
    const m = current.messages[idx];
    current.messages.splice(idx);           // drop this answer (and anything after)
    rows.slice(idx).forEach((r) => r.remove());
    persist();
    if (m && m.type === "image" && m.edited) {
      const u = current.messages[idx - 1];
      const pic = u && (u.attachments || []).find((a) => a.kind === "image");
      const rp = pic || recentPhoto("her");
      if (rp) await makeEdit(m.prompt, rp.full || rp.thumb); else await makeImage(m.prompt);
    }
    else if (m && m.type === "image") await makeImage(m.prompt);
    else if (m && m.type === "video") {
      const u = current.messages[idx - 1];
      const pic = u && (u.attachments || []).find((a) => a.kind === "image");
      await makeVideo(m.prompt, m.from || (pic && (pic.full || pic.thumb)) || null);
    }
    else await reply();
  }

  /* ---------- AI reply (chat, 🌐 Search, 🧠 Think) ---------- */
  const setThinkText = (row, t) => { const el = row.querySelector(".think-text"); if (el) el.textContent = t; };

  // pulls a <think>…</think> block (Think mode, or models that think on their own) out of the answer
  function splitThink(raw) {
    const s = String(raw || "").replace(/^\s+/, "");
    if (s && "<think>".startsWith(s.toLowerCase())) return { thoughts: "", answer: "", open: true };
    const o = s.match(/^<think(?:ing)?>/i);
    const closeRe = /<\/think(?:ing)?>/i;
    if (!o) {
      const ci = s.search(closeRe);
      if (ci >= 0) return { thoughts: s.slice(0, ci).trim(), answer: s.slice(ci).replace(closeRe, "").trim(), open: false };
      return { thoughts: "", answer: s, open: false };
    }
    const rest = s.slice(o[0].length);
    const ci = rest.search(closeRe);
    if (ci < 0) return { thoughts: rest.trim(), answer: "", open: true };
    return { thoughts: rest.slice(0, ci).trim(), answer: rest.slice(ci).replace(closeRe, "").trim(), open: false };
  }

  // turns [1] [2] into little links to the sources
  const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  function linkCites(text, sources) {
    if (!sources || !sources.length) return text;
    return text.replace(/\[(\d{1,2})\](?!\()/g, (m0, n) => {
      const src = sources[Number(n) - 1];
      return src ? `[${String(n).replace(/\d/g, (d) => SUP[d])}](${src.url})` : m0;
    });
  }

  async function reply() {
    busy = true; stopFlag = false;
    toggleSend(true);
    const opts = { search: toggles.search, think: toggles.think };
    const row = document.createElement("div");
    row.className = "row bot";
    row.innerHTML = `<div class="avatar"><img src="../../assets/img/logo.svg" alt=""></div><div class="bubble"><span class="thinking"><span class="dots"><i></i><i></i><i></i></span><span class="think-text">${opts.search ? "Searching the web… 🌐" : "Thinking…"}</span></span></div>`;
    thread.appendChild(row);
    scrollDown();
    const bubble = row.querySelector(".bubble");
    setStatus(opts.search ? "Searching…" : "Thinking…", "busy");

    const { messages, hasImages, lastText } = buildMessages(opts);
    let useEngine = engine;
    // The keyless free tier is text-only, so pictures go to an engine that can see them.
    if (hasImages && (engine === "device" || (engine === "free" && !POLLI_KEY))) {
      if (POLLI_KEY) {
        useEngine = "free";
        toast("The on-device AI can't see pictures, so the free cloud AI is looking at this one 👀");
      } else {
        useEngine = "puter";
        toast("Pictures need the 🦁 Smart engine, so it's looking at this one 👀 (sign in to Puter if asked)");
      }
    }

    let out = "";
    let sources = [];
    let preset = null;               // a finished answer (from the live-search AI)
    const t0 = Date.now();
    let thinkSecs = 0;
    const paint = (final) => {
      const p = splitThink(out);
      if (p.thoughts && !p.open && !thinkSecs) thinkSecs = Math.round((Date.now() - t0) / 1000);
      bubble.innerHTML = thoughtsHtml(p.thoughts, p.open, thinkSecs) + (md(p.answer) || "");
      if (!final) bubble.classList.add("cursor"); else bubble.classList.remove("cursor");
      const near = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 160;
      if (near) scrollDown();
    };

    try {
      /* 🌐 live search first */
      if (opts.search) {
        const r = await liveSearch(lastText, messages, row, hasImages);
        sources = r.sources || [];
        if (r.answer) preset = r.answer;
        else if (r.context) addContext(messages, r.context);
        if (stopFlag) throw new Error("stopped");
        setThinkText(row, opts.think ? "Thinking it through… 🧠" : "Writing the answer…");
        setStatus("Thinking…", "busy");
      } else if (opts.think) setThinkText(row, "Thinking it through… 🧠");

      if (preset) {
        await typewrite(preset, (txt) => { out = txt; paint(false); });
      } else if (useEngine === "puter") {
        for await (const chunk of puterChat(messages, row)) { if (stopFlag) break; out += chunk; paint(false); }
      } else if (useEngine === "device") {
        for await (const chunk of deviceChat(messages, row)) { if (stopFlag) break; out += chunk; paint(false); }
      } else {
        let full;
        try { full = await freeChat(messages, row); }
        catch (e) {
          if (stopFlag || location.protocol === "file:") throw e;
          console.warn("Free cloud failed, trying the Smart engine:", e);
          toast("Free cloud is busy, so the 🦁 Smart engine is answering 🦁");
          full = "";
          for await (const chunk of puterChat(messages, row)) { if (stopFlag) break; full += chunk; }
        }
        await typewrite(full, (txt) => { out = txt; paint(false); });
      }
      out = out.trim();
      if (!out) throw new Error("empty");
      let { thoughts, answer } = splitThink(out);
      if (!answer && thoughts) { answer = thoughts; thoughts = ""; }
      if (thoughts && !thinkSecs) thinkSecs = Math.round((Date.now() - t0) / 1000);
      const m = { role: "assistant", content: linkCites(answer, sources) };
      if (thoughts) { m.thoughts = thoughts; m.thinkSecs = thinkSecs; }
      if (sources.length) m.sources = sources;
      current.messages.push(m);
      bubble.innerHTML = "";
      bubble.classList.remove("cursor");
      fillBot(row, m);
      setStatus("Ready to help");
    } catch (err) {
      console.warn("Pandalion AI error:", err);
      if (stopFlag && out) {
        const p = splitThink(out);
        const m = { role: "assistant", content: (p.answer || p.thoughts).trim() + " …" };
        current.messages.push(m); bubble.innerHTML = ""; fillBot(row, m); setStatus("Stopped");
      } else {
        row.remove();
        const msg = stopFlag ? "Stopped. Ask me again any time 🐾" : friendlyError(err);
        const m = { role: "assistant", type: "error", content: msg };
        current.messages.push(m);
        const r = addRow(m);
        const retry = document.createElement("button");
        retry.type = "button"; retry.className = "btn honey"; retry.textContent = "🔁 Try again";
        retry.style.cssText = "padding:8px 16px;font-size:14px;display:flex;margin-top:10px";
        retry.addEventListener("click", () => regenerate(r));
        r.querySelector(".err").appendChild(retry);
        setStatus(stopFlag ? "Stopped" : "Something went wrong", stopFlag ? "" : "off");
      }
    } finally {
      persist(); markLast();
      busy = false; toggleSend(false);
      bubble.classList.remove("cursor");
    }
  }

  // gentle typewriter so finished answers still feel alive
  async function typewrite(full, onText) {
    const words = String(full || "").split(/(\s+)/);
    let txt = "";
    const step = words.length > 900 ? 9 : 3;
    for (let i = 0; i < words.length; i++) {
      if (stopFlag) { txt += " …"; break; }
      txt += words[i];
      if (i % step === 0) { onText(txt); await sleep(14); }
    }
    onText(txt);
  }

  // adds live web results to the user's latest message
  function addContext(messages, context) {
    const last = messages[messages.length - 1];
    const note = `\n\n[LIVE WEB RESULTS, fetched just now. Use them to answer and cite them as [1], [2]…]\n${context}`;
    if (Array.isArray(last.content)) { const t = last.content.find((p) => p.type === "text"); if (t) t.text += note; }
    else last.content += note;
  }

  function friendlyError(err) {
    const m = String(err && err.message || err);
    if (/fileorigin/i.test(m)) return "The 🦁 Smart engine (needed for photos) only works when the site is opened from a web address (like http://localhost:8000 or pandalion.in), not by double-clicking the file. Text chat on 🌿 Free cloud still works here.";
    if (/webgpu/i.test(m)) return "Your browser can't run the on-device AI (it needs WebGPU: try Chrome or Edge on a computer). Switch the AI engine to 🌿 Free cloud in the menu.";
    if (/sign.?in|auth|cancel|popup/i.test(m)) return "Puter sign-in was closed, so the 🦁 Smart engine can't answer yet. Sign in when asked, or switch to 🌿 Free cloud in the menu.";
    if (/insufficient|funds|credit|quota|usage.?limit|balance/i.test(m)) return "The visitor's free Puter AI allowance has run out for now 🦁 Switch the AI engine to 🌿 Free cloud in the menu, or try again later.";
    if (/429|402|rate|busy|too many/i.test(m)) return "Lots of friends are chatting right now and the free AI is busy 🐼 Please wait a few seconds and try again.";
    if (/Failed to fetch|network|load/i.test(m)) return "I couldn't reach the AI. Please check your internet connection and try again 🌿";
    return "Oops, my brain hiccupped 🙈 Please try again, or switch the AI engine in the menu.";
  }


  /* =========================================================
     ATTACHMENTS: photos, videos, files
     ========================================================= */
  let pending = [];                     // attachments waiting to be sent
  const MAX_ATT = 6;
  const MAX_TEXT = 15000;               // characters of file text sent to the AI
  const pickers = { image: $("#pickImage"), camera: $("#pickCamera"), video: $("#pickVideo"), file: $("#pickFile") };

  const attachBtn = $("#attachBtn"), attachMenu = $("#attachMenu");
  function menu(open) { attachMenu.hidden = !open; attachBtn.setAttribute("aria-expanded", String(open)); }
  attachBtn.addEventListener("click", (e) => { e.stopPropagation(); menu(attachMenu.hidden); });
  document.addEventListener("click", (e) => { if (!e.target.closest(".attach-wrap")) menu(false); });
  attachMenu.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => { menu(false); pickers[b.dataset.pick].click(); }));
  Object.values(pickers).forEach((inp) => inp.addEventListener("change", () => { addFiles([...inp.files]); inp.value = ""; }));

  // paste screenshots / images
  input.addEventListener("paste", (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); addFiles(files); }
  });

  // drag & drop anywhere
  const overlay = $("#dropOverlay");
  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => { if ([...(e.dataTransfer?.types || [])].includes("Files")) { dragDepth++; overlay.classList.add("show"); } });
  window.addEventListener("dragleave", () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) overlay.classList.remove("show"); });
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => { e.preventDefault(); dragDepth = 0; overlay.classList.remove("show"); addFiles([...(e.dataTransfer?.files || [])]); });

  const fileIcon = (name = "") => {
    const ext = name.split(".").pop().toLowerCase();
    return { pdf: "📕", docx: "📘", doc: "📘", xlsx: "📗", xls: "📗", csv: "📊", json: "🧩", md: "📝", txt: "📄", html: "🌐", htm: "🌐", js: "💻", ts: "💻", py: "🐍", cs: "💻", java: "☕", sql: "🗃️", zul: "💻" }[ext] || "📄";
  };
  const prettySize = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");

  async function addFiles(files) {
    for (const f of files) {
      if (pending.length >= MAX_ATT) { toast(`Up to ${MAX_ATT} attachments per message 🐾`); break; }
      const kind = f.type.startsWith("image/") ? "image" : f.type.startsWith("video/") ? "video" : "file";
      if (kind === "video" && f.size > 300 * 1048576) { toast("That video is too big (max 300 MB) 🎬"); continue; }
      if (kind === "file" && f.size > 25 * 1048576) { toast("That file is too big (max 25 MB) 📄"); continue; }
      const att = { id: uid(), kind, name: f.name || (kind === "image" ? "pasted-image.png" : "file"), size: f.size, loading: true };
      pending.push(att); renderTray();
      try {
        if (kind === "image") await readImage(f, att);
        else if (kind === "video") await readVideo(f, att);
        else await readDoc(f, att);
        att.loading = false;
      } catch (err) {
        console.warn("attachment failed", err);
        pending = pending.filter((a) => a !== att);
        toast(`Couldn't read “${att.name}” 🙈 ${err && err.message ? "(" + err.message + ")" : ""}`);
      }
      renderTray();
    }
    input.focus();
  }

  function renderTray() {
    const tray = $("#attachTray");
    tray.hidden = !pending.length;
    tray.innerHTML = "";
    pending.forEach((a) => {
      const c = document.createElement("div");
      c.className = "chip-att" + (a.loading ? " loading" : "") + (a.kind === "image" && !a.loading ? " img-only" : "");
      if (a.kind === "image" && a.thumb) c.innerHTML = `<img alt="">`;
      else if (a.kind === "video" && a.thumb) c.innerHTML = `<img alt=""><span class="vid-badge">🎬</span><span class="f-meta"><b></b><span></span></span>`;
      else c.innerHTML = `<span class="f-icon">${a.kind === "video" ? "🎬" : a.kind === "image" ? "🖼️" : fileIcon(a.name)}</span><span class="f-meta"><b></b><span></span></span>`;
      const img = c.querySelector("img"); if (img) img.src = a.thumb;
      const b = c.querySelector(".f-meta b"); if (b) b.textContent = a.name;
      const sm = c.querySelector(".f-meta span");
      if (sm) sm.textContent = a.loading ? "Reading…" : a.kind === "video" ? `${a.frames.length} frames · ${a.duration}s` : a.note || prettySize(a.size);
      const x = document.createElement("button");
      x.type = "button"; x.className = "x"; x.textContent = "✕"; x.setAttribute("aria-label", "Remove " + a.name);
      x.addEventListener("click", () => { pending = pending.filter((p) => p !== a); renderTray(); });
      c.appendChild(x);
      tray.appendChild(c);
    });
  }

  // shrink an image source to a JPEG data URL
  function toJpeg(source, w, h, max, quality) {
    const scale = Math.min(1, max / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(source, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", quality);
  }

  function readImage(file, att) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        att.full = toJpeg(img, img.naturalWidth, img.naturalHeight, 1280, 0.86);   // sent to the AI
        att.thumb = toJpeg(img, img.naturalWidth, img.naturalHeight, 420, 0.75);   // shown + saved in history
        att.note = `${img.naturalWidth}×${img.naturalHeight}`;
        URL.revokeObjectURL(url); resolve();
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unsupported image")); };
      img.src = url;
    });
  }

  function readVideo(file, att) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
      const fail = (msg) => { URL.revokeObjectURL(url); reject(new Error(msg)); };
      const timer = setTimeout(() => fail("video took too long"), 45000);
      v.onerror = () => { clearTimeout(timer); fail("this video format isn't supported by the browser"); };
      v.onloadedmetadata = async () => {
        try {
          const d = isFinite(v.duration) ? v.duration : 0;
          att.duration = Math.round(d);
          const count = d > 40 ? 6 : d > 12 ? 5 : 4;
          const times = Array.from({ length: count }, (_, i) => Math.min(d - 0.05, (d * (i + 0.5)) / count));
          att.frames = [];
          for (const t of times) {
            await new Promise((res, rej) => { v.onseeked = res; v.onerror = rej; v.currentTime = Math.max(0, t); });
            att.frames.push(toJpeg(v, v.videoWidth, v.videoHeight, 640, 0.75));
          }
          att.thumb = att.frames[0];
          att.note = `${att.frames.length} frames · ${att.duration}s`;
          clearTimeout(timer); URL.revokeObjectURL(url); resolve();
        } catch (e) { clearTimeout(timer); fail("couldn't read frames"); }
      };
    });
  }

  // load a script from a CDN once
  const scripts = {};
  function loadScript(src) {
    if (!scripts[src]) scripts[src] = new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = src; s.onload = res;
      s.onerror = () => { delete scripts[src]; rej(new Error("couldn't load the file reader, check your internet")); };
      document.head.appendChild(s);
    });
    return scripts[src];
  }

  async function readDoc(file, att) {
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    let text = "";
    if (ext === "pdf") {
      const pdfjs = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
      const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      const pages = Math.min(pdf.numPages, 40);
      for (let i = 1; i <= pages; i++) {
        const page = await pdf.getPage(i);
        const tc = await page.getTextContent();
        text += `\n--- Page ${i} ---\n` + tc.items.map((it) => it.str).join(" ");
        if (text.length > MAX_TEXT * 1.5) break;
      }
      att.note = `${pdf.numPages} page${pdf.numPages > 1 ? "s" : ""} · PDF`;
      if (!text.replace(/--- Page \d+ ---/g, "").trim()) text = "(This PDF has no selectable text. It may be a scanned image.)";
    } else if (ext === "docx") {
      await loadScript("https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js");
      const r = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      text = r.value; att.note = "Word document";
    } else if (ext === "xlsx" || ext === "xls") {
      await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
      const wb = window.XLSX.read(await file.arrayBuffer(), { type: "array" });
      wb.SheetNames.slice(0, 5).forEach((n) => { text += `\n--- Sheet: ${n} ---\n` + window.XLSX.utils.sheet_to_csv(wb.Sheets[n]); });
      att.note = `${wb.SheetNames.length} sheet${wb.SheetNames.length > 1 ? "s" : ""} · Excel`;
    } else if (ext === "doc") {
      throw new Error("old .doc files aren't supported. Please save as .docx or PDF");
    } else {
      text = await file.text();
      if (/[\u0000-\u0008]/.test(text.slice(0, 2000))) throw new Error("this file type can't be read as text");
      att.note = prettySize(file.size);
    }
    text = text.replace(/\n{3,}/g, "\n\n").trim();
    att.truncated = text.length > MAX_TEXT;
    att.text = text.slice(0, MAX_TEXT);
    if (att.truncated) att.note += " · long, first part used";
  }

  function zoom(src) {
    if (!src) return;
    const z = document.createElement("div");
    z.className = "zoom"; z.innerHTML = `<img alt="">`;
    z.querySelector("img").src = src;
    z.addEventListener("click", () => z.remove());
    document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { z.remove(); document.removeEventListener("keydown", k); } });
    document.body.appendChild(z);
  }

  /* build the conversation for the AI (pictures only for the latest message, to keep it light) */
  function buildMessages(opts = {}) {
    const msgs = current.messages.filter((m) => m.type !== "error" && m.type !== "image" && m.type !== "video").slice(-20);
    let lastUser = -1;
    let lastVisual = -1;
    msgs.forEach((m, i) => {
      if (m.role !== "user") return;
      lastUser = i;
      if ((m.attachments || []).some((a) => a.kind !== "file" && (a.full || a.thumb || (a.frames || []).length))) lastVisual = i;
    });
    let hasImages = false;
    const out = msgs.map((m, i) => {
      if (m.role !== "user" || !m.attachments || !m.attachments.length) return { role: m.role, content: m.content };
      let text = m.content;
      const files = m.attachments.filter((a) => a.kind === "file");
      files.forEach((f) => {
        const limit = i === lastUser ? MAX_TEXT : 3000;
        text += `\n\n[Attached file: ${f.name}${f.truncated || (f.text || "").length > limit ? " (only the first part is shown)" : ""}]\n"""\n${(f.text || "").slice(0, limit)}\n"""`;
      });
      const visuals = m.attachments.filter((a) => a.kind !== "file");
      if (!visuals.length) return { role: "user", content: text };
      if (i !== lastVisual) {
        return { role: "user", content: text + `\n\n[Earlier I shared ${visuals.length} picture/video${visuals.length > 1 ? "s" : ""} here.]` };
      }
      const parts = [];
      visuals.forEach((a) => {
        if (a.kind === "image") parts.push({ type: "image_url", image_url: { url: a.full || a.thumb } });
        else {
          text += `\n\n[Attached video “${a.name}”, ${a.duration}s long. Below are ${a.frames.length} still frames taken evenly from start to end, in order.]`;
          (a.frames || []).forEach((fr) => parts.push({ type: "image_url", image_url: { url: fr } }));
        }
      });
      hasImages = parts.length > 0;
      return { role: "user", content: [{ type: "text", text }, ...parts] };
    });
    const lastMsg = msgs.filter((m) => m.role === "user").pop();
    return { messages: [{ role: "system", content: systemPrompt(opts) }, ...out], hasImages, lastText: lastMsg ? lastMsg.content : "" };
  }

  /* ----- engine 1: Pollinations (free) ----- */
  // Keyless tier: text only, one request every ~30 s per visitor (over the limit → HTTP 402).
  // With a publishable key (config.js → pollinationsKey) it uses gen.pollinations.ai, no 30 s wait, and can see pictures.
  const CFG = window.PANDALION_CONFIG || {};
  const POLLI_KEY = (CFG.pollinationsKey || "").trim();
  const POLLI_MODEL = CFG.pollinationsModel || "openai";
  let lastFreeCall = 0;
  let FREE_GAP = POLLI_KEY ? 1500 : 31000;
  async function waitTurn(row) {
    let wait = lastFreeCall + FREE_GAP - Date.now();
    const cd = $("#cooldown");
    while (wait > 0 && !stopFlag) {
      const s = Math.ceil(wait / 1000);
      const t = row && row.querySelector(".think-text");
      if (t) t.textContent = `Catching my breath… ${s}s 🍃`;
      cd.hidden = false; cd.textContent = `Free AI ready in ${s}s`;
      await sleep(Math.min(1000, wait));
      wait = lastFreeCall + FREE_GAP - Date.now();
    }
    cd.hidden = true;
    const t = row && row.querySelector(".think-text");
    if (t) t.textContent = "Thinking…";
    if (stopFlag) throw new Error("stopped");
  }

  const flatText = (c) => (Array.isArray(c) ? c.filter((p) => p.type === "text").map((p) => p.text).join("\n") : c);

  async function freeChat(messages, row) {
    const hasPics = messages.some((m) => Array.isArray(m.content));
    // keyless tier can't read pictures: send text only
    const body = POLLI_KEY
      ? { model: POLLI_MODEL, messages }
      : { messages: messages.map((m) => ({ role: m.role, content: flatText(m.content) })) };
    const endpoints = POLLI_KEY
      ? ["https://gen.pollinations.ai/v1/chat/completions"]
      : ["https://text.pollinations.ai/openai"];
    const headers = { "Content-Type": "application/json" };
    if (POLLI_KEY) headers.Authorization = "Bearer " + POLLI_KEY;

    let lastErr = new Error("429 busy");
    for (let attempt = 0; attempt < 3; attempt++) {
      await waitTurn(row);
      lastFreeCall = Date.now();
      abortCtl = new AbortController();
      try {
        const res = await fetch(endpoints[0], {
          method: "POST", headers,
          body: JSON.stringify({ ...body, private: true, referrer: "pandalion.in" }),
          signal: abortCtl.signal
        });
        if (res.status === 429 || res.status === 402) {
          // rate limited: respect Retry-After if the server sends it
          const ra = parseInt(res.headers.get("Retry-After") || "", 10);
          lastFreeCall = Date.now() - FREE_GAP + (isFinite(ra) ? ra * 1000 + 500 : FREE_GAP);
          lastErr = new Error("HTTP " + res.status + " busy");
          continue;
        }
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content;
        if (text) return text;
        throw new Error("empty");
      } catch (err) {
        if (stopFlag) throw err;
        lastErr = err;
        // fallback: simple GET endpoint (keyless, text only)
        if (attempt === 1 && !(POLLI_KEY && hasPics)) {
          try {
            await waitTurn(row);
            lastFreeCall = Date.now();
            const convo = messages.filter((m) => m.role !== "system").slice(-6).map((m) => `${m.role === "user" ? "User" : "Pandalion AI"}: ${flatText(m.content)}`).join("\n");
            const url = `https://text.pollinations.ai/${encodeURIComponent(convo.slice(-3000))}?private=true&referrer=pandalion.in&system=${encodeURIComponent(flatText(messages[0].content).slice(0, 2500))}`;
            const r = await fetch(url, { signal: abortCtl.signal });
            if (r.ok) { const t = (await r.text()).trim(); if (t) return t.replace(/^Pandalion AI:\s*/i, ""); }
          } catch (_) { /* try again */ }
        }
      }
    }
    throw lastErr;
  }

  /* ----- engine 2: Puter.js (user-pays, free for you) ----- */
  let puterReady = null;
  function loadPuter() {
    if (window.puter) return Promise.resolve();
    if (!puterReady) {
      puterReady = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://js.puter.com/v2/";
        s.onload = () => resolve();
        s.onerror = () => { puterReady = null; reject(new Error("Couldn't load Puter")); };
        document.head.appendChild(s);
      });
    }
    return puterReady;
  }
  async function* puterChat(messages, row) {
    if (location.protocol === "file:") throw new Error("fileorigin");
    const t = row.querySelector(".think-text");
    if (t) t.textContent = "Waking up the smart lion… 🦁";
    await loadPuter();
    let res;
    try {
      res = await window.puter.ai.chat(messages, { stream: true });
    } catch (err) {
      // fallback for pictures: question + first picture
      const withPic = [...messages].reverse().find((m) => Array.isArray(m.content));
      if (!withPic) throw err;
      const lastMsg = messages[messages.length - 1];
      const q = (withPic === lastMsg ? "" : "About this picture: ") + (Array.isArray(lastMsg.content) ? lastMsg.content.filter((p) => p.type === "text").map((p) => p.text).join("\n") : lastMsg.content);
      const img = withPic.content.find((p) => p.type === "image_url");
      res = await window.puter.ai.chat(q, img.image_url.url, { stream: true });
    }
    if (t) t.textContent = "Thinking…";
    if (res && typeof res[Symbol.asyncIterator] === "function") {
      for await (const part of res) { const txt = part?.text ?? part?.message?.content ?? ""; if (txt) yield txt; }
    } else {
      yield typeof res === "string" ? res : (res?.message?.content || res?.text || String(res || ""));
    }
  }

  /* ----- engine 3: WebLLM, on the visitor's device ----- */
  const DEVICE_MODEL = "Llama-3.2-1B-Instruct-q4f16_1-MLC";
  let deviceEngine = null;
  async function* deviceChat(messages, row) {
    if (!("gpu" in navigator)) throw new Error("WebGPU not available");
    if (!deviceEngine) {
      const b = row.querySelector(".bubble");
      b.innerHTML = `<span class="thinking"><span class="dots"><i></i><i></i><i></i></span><span class="think-text">Moving the AI into your browser… (first time only)</span></span><div class="progress-line"><span></span></div>`;
      const bar = b.querySelector(".progress-line span");
      const webllm = await import("https://esm.run/@mlc-ai/web-llm");
      deviceEngine = await webllm.CreateMLCEngine(DEVICE_MODEL, {
        initProgressCallback: (p) => {
          if (bar) bar.style.width = Math.round((p.progress || 0) * 100) + "%";
          const t = b.querySelector(".think-text");
          if (t) t.textContent = `Moving the AI into your browser… ${Math.round((p.progress || 0) * 100)}%`;
          setStatus("Downloading AI " + Math.round((p.progress || 0) * 100) + "%", "busy");
        }
      });
      setStatus("Thinking…", "busy");
    }
    const stream = await deviceEngine.chat.completions.create({ messages, stream: true, temperature: 0.7 });
    for await (const chunk of stream) {
      if (stopFlag) { try { deviceEngine.interruptGenerate(); } catch (_) {} break; }
      const txt = chunk?.choices?.[0]?.delta?.content || "";
      if (txt) yield txt;
    }
  }

  /* ---------- pictures (Pollinations, no key) ---------- */
  async function makeImage(prompt) {
    busy = true; toggleSend(true);
    setStatus("Painting…", "busy");
    const aspect = $("#aspectSelect").value || "1:1";
    const row = document.createElement("div");
    row.className = "row bot";
    row.innerHTML = `<div class="avatar"><img src="../../assets/img/logo.svg" alt=""></div><div class="bubble"><span class="thinking"><span class="dots"><i></i><i></i><i></i></span><span class="think-text">Painting your picture… 🎨 (about 10–30 s)</span></span></div>`;
    thread.appendChild(row); scrollDown();
    const m = { role: "assistant", type: "image", prompt, aspect, content: "[picture] " + prompt };
    try {
      stopFlag = false;
      const st = currentStyle();
      if (st.key !== "auto") m.style = st.key;
      m.url = await withStop(paintImage(styledPrompt(prompt, st), aspect, row, ""));
      current.messages.push(m);
      row.querySelector(".bubble").innerHTML = "";
      fillBot(row, m);
      setStatus("Ready to help");
    } catch (err) {
      console.warn("picture failed", err);
      row.remove();
      const e = { role: "assistant", type: "error", content: stopFlag ? "Stopped 🎨" : "Both free picture painters are busy right now 🎨 Please try again in a few minutes." };
      current.messages.push(e); addRow(e);
      setStatus("Painter is busy", "off");
    } finally {
      persist(); markLast(); scrollDown();
      busy = false; toggleSend(false);
    }
  }

  async function downloadImage(m) {
    try {
      const blob = await (await fetch(m.url)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "pandalion-" + m.prompt.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) + ".jpg";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    } catch (_) { window.open(m.url, "_blank", "noopener"); }
  }

  /* =========================================================
     🌐 LIVE SEARCH
     1) Puter + Perplexity Sonar: real live web search with sources (each visitor's free Puter account, free for you)
     2) Free fallback, no sign-in: Wikipedia + DuckDuckGo instant answers + GDELT world news
     ========================================================= */
  const SEARCH_MODEL = CFG.searchModel || "perplexity/sonar";

  function withStop(promise) {
    return new Promise((resolve, reject) => {
      const iv = setInterval(() => { if (stopFlag) { clearInterval(iv); reject(new Error("stopped")); } }, 250);
      promise.then((v) => { clearInterval(iv); resolve(v); }, (e) => { clearInterval(iv); reject(e); });
    });
  }

  async function liveSearch(query, messages, row) {
    const q = String(query || "").replace(/\s+/g, " ").trim().slice(0, 220);
    if (location.protocol !== "file:" && CFG.searchWithPuter !== false) {
      try {
        setThinkText(row, "Searching the live web… 🌐 (sign in to Puter if asked)");
        const r = await withStop(sonarSearch(messages));
        if (r && r.answer) return r;
      } catch (e) {
        if (stopFlag) throw e;
        console.warn("Live search (Sonar) failed, using free sources:", e);
        toast("Full live search needs a free Puter sign-in, so I'm using free sources 🌿");
      }
    }
    setThinkText(row, "Reading Wikipedia and the news… 📰");
    const sources = await withStop(freeSources(q));
    if (!sources.length) return { sources: [], context: "(No live results were found. Tell the user you couldn't find live results, then answer from what you know and say it may be out of date.)" };
    const context = sources.map((x, i) => `[${i + 1}] ${x.title}${x.date ? ` (${x.date})` : ""}\n${x.url}\n${(x.text || "").slice(0, 1200)}`).join("\n\n");
    return { sources, context };
  }

  async function sonarSearch(messages) {
    await loadPuter();
    // Perplexity wants user/assistant turns to alternate, so merge neighbours with the same role
    const msgs = [];
    messages.forEach((m) => {
      const c = flatText(m.content);
      const prev = msgs[msgs.length - 1];
      if (prev && prev.role === m.role && m.role !== "system") prev.content += "\n\n" + c;
      else msgs.push({ role: m.role, content: c });
    });
    while (msgs[1] && msgs[1].role === "assistant") msgs.splice(1, 1);
    const res = await window.puter.ai.chat(msgs, { model: SEARCH_MODEL });
    let text = res?.message?.content ?? res?.text ?? (typeof res === "string" ? res : "");
    if (Array.isArray(text)) text = text.map((p) => p.text || "").join("");
    return { answer: String(text || "").trim(), sources: collectCitations(res) };
  }

  function collectCitations(res) {
    const out = [], seen = new Set();
    const add = (u, t) => { if (typeof u !== "string" || !/^https?:\/\//.test(u) || seen.has(u)) return; seen.add(u); out.push({ url: u, title: t || "" }); };
    const take = (arr) => (Array.isArray(arr) ? arr : []).forEach((c) => (typeof c === "string" ? add(c) : c && add(c.url || c.link || c.url_citation?.url, c.title || c.url_citation?.title)));
    [res?.citations, res?.message?.citations, res?.search_results, res?.message?.search_results,
     res?.message?.annotations, res?.annotations, res?.raw?.citations].forEach(take);
    return out;
  }

  // ----- free sources -----
  const STOP = new Set("what whats what's who whom whose which when where why how is are was were be been am do does did can could should would will shall the a an of in on at to for from by with about into and or but not no yes me my i you your we our us it its this that these those there here please tell show give explain find search look up know latest current currently today todays today's now right recent recently new news headline headlines update updates any some much many more most top best".split(" "));
  const keywords = (q) => q.toLowerCase().replace(/[^\p{L}\p{N}\s.+#-]/gu, " ").split(/\s+/).filter((w) => w && !STOP.has(w)).slice(0, 6).join(" ");
  const enc = encodeURIComponent;

  async function fetchJSON(url, ms = 8000) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
  function jsonp(url, ms = 7000) {
    return new Promise((resolve, reject) => {
      const cb = "pl_cb_" + uid();
      const s = document.createElement("script");
      const done = (v, e) => { clearTimeout(timer); delete window[cb]; s.remove(); e ? reject(e) : resolve(v); };
      const timer = setTimeout(() => done(null, new Error("timeout")), ms);
      window[cb] = (d) => done(d);
      s.onerror = () => done(null, new Error("jsonp failed"));
      s.src = url + (url.includes("?") ? "&" : "?") + "callback=" + cb;
      document.head.appendChild(s);
    });
  }

  async function freeSources(q) {
    const kw = keywords(q) || q;
    const newsy = /\b(news|today|latest|now|current|headline|score|match|price|rate|weather|election|update|this week|yesterday)\b/i.test(q);
    const [ddg, news, wiki] = await Promise.all([
      ddgAnswer(q, kw).catch(() => []),
      newsSearch(kw, newsy).catch(() => []),
      wikiSearch(q, kw).catch(() => [])
    ]);
    const list = newsy ? [...news.slice(0, 6), ...ddg, ...wiki] : [...ddg, ...wiki, ...news.slice(0, 4)];
    const seen = new Set();
    return list.filter((x) => x.url && !seen.has(x.url) && seen.add(x.url)).slice(0, 8);
  }

  async function wikiSearch(q, kw) {
    const lang = /[ഀ-ൿ]/.test(q) ? "ml" : "en";
    const base = `https://${lang}.wikipedia.org/w/api.php`;
    const sr = await fetchJSON(`${base}?action=query&list=search&srsearch=${enc(kw)}&srlimit=3&format=json&origin=*`);
    const titles = (sr?.query?.search || []).map((x) => x.title);
    if (!titles.length) return [];
    const ex = await fetchJSON(`${base}?action=query&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exchars=1200&titles=${enc(titles.join("|"))}&format=json&origin=*`);
    const pages = Object.values(ex?.query?.pages || {}).filter((p) => p.extract);
    pages.sort((a, b) => titles.indexOf(a.title) - titles.indexOf(b.title));
    return pages.map((p) => ({ title: p.title + " · Wikipedia", url: p.fullurl || `https://${lang}.wikipedia.org/wiki/${enc(p.title.replace(/ /g, "_"))}`, text: p.extract }));
  }

  async function ddgAnswer(q, kw) {
    const d = await jsonp(`https://api.duckduckgo.com/?q=${enc(kw || q)}&format=json&no_html=1&skip_disambig=1&t=pandalion`);
    if (!d) return [];
    const out = [];
    if (d.Answer) out.push({ title: "DuckDuckGo instant answer", url: d.AbstractURL || `https://duckduckgo.com/?q=${enc(q)}`, text: String(d.Answer) });
    if (d.AbstractText) out.push({ title: (d.Heading || kw) + (d.AbstractSource ? " · " + d.AbstractSource : ""), url: d.AbstractURL, text: d.AbstractText });
    if (d.Definition) out.push({ title: "Definition · " + (d.DefinitionSource || "DuckDuckGo"), url: d.DefinitionURL, text: d.Definition });
    (d.RelatedTopics || []).filter((t) => t.FirstURL && t.Text).slice(0, 2).forEach((t) => out.push({ title: t.Text.slice(0, 80), url: t.FirstURL, text: t.Text }));
    return out;
  }

  async function newsSearch(kw, newsy) {
    let terms = kw.split(" ").filter((w) => w.length >= 3).slice(0, 4).join(" ");
    if (!terms) { if (!newsy) return []; terms = "India"; }
    const d = await fetchJSON(`https://api.gdeltproject.org/api/v2/doc/doc?query=${enc(terms + " sourcelang:english")}&mode=artlist&format=json&maxrecords=12&sort=datedesc&timespan=4d`, 9000);
    const seenT = new Set();
    return (d?.articles || []).filter((a) => a.url && a.title && !seenT.has(a.title.toLowerCase()) && seenT.add(a.title.toLowerCase())).map((a) => {
      const sd = String(a.seendate || "");
      const date = sd.length >= 8 ? `${sd.slice(0, 4)}-${sd.slice(4, 6)}-${sd.slice(6, 8)}` : "";
      return { title: a.title, url: a.url, date, text: `News from ${a.domain || "the web"}${date ? ", " + date : ""}: ${a.title}` };
    });
  }

  /* =========================================================
     🎨 STYLES (PixVerse-style looks for pictures and videos)
     ========================================================= */
  const STYLES = {
    auto:       { label: "✨ Any style", add: "" },
    real:       { label: "🎥 Real life", add: "photorealistic, real life footage, natural lighting, shot on a cinema camera, 4k, realistic textures and skin" },
    ghibli:     { label: "🌿 Ghibli-style", add: "Studio Ghibli inspired hand-drawn anime style, soft watercolor backgrounds, gentle pastel colors, whimsical and warm, 2D cel animation" },
    anime:      { label: "🎌 Anime", add: "modern Japanese anime style, vibrant colors, clean line art, dynamic cel-shaded animation" },
    cartoon3d:  { label: "🧸 3D cartoon", add: "3D animated movie style like a family animation film, cute expressive characters, soft global illumination, smooth rendering" },
    watercolor: { label: "🎨 Watercolor", add: "living watercolor painting style, paper texture, soft bleeding colors, gentle brush strokes" },
    clay:       { label: "🧱 Clay", add: "claymation stop-motion style, handmade plasticine characters and sets, tactile textures" },
    cyberpunk:  { label: "🌃 Cyberpunk", add: "cyberpunk style, neon lights, rainy night city, futuristic, cinematic contrast" },
    comic:      { label: "💥 Comic", add: "comic book style, bold ink outlines, halftone shading, punchy colors" },
    retro:      { label: "📼 Retro film", add: "vintage 1980s film look, film grain, warm faded colors, VHS nostalgia" }
  };
  function currentStyle() { const k = ($("#styleSelect") && $("#styleSelect").value) || "auto"; return { key: STYLES[k] ? k : "auto", ...(STYLES[k] || STYLES.auto) }; }
  const styledPrompt = (p, st) => (st && st.add ? `${p}. Style: ${st.add}` : p);
  const styledEdit = (p, st) => (st && st.add ? `${p}. Redraw the whole picture in this style: ${st.add}` : p);

  /* =========================================================
     🪄 PHOTO EDITING (FLUX.1 Kontext on Hugging Face, free)
     ========================================================= */
  // follow-ups like "make her wear a gown" reuse the latest photo in this chat
  const REFERS = /\b(her|him|she|he|them|me|same|photo|picture|pic|selfie)\b/i;
  function recentPhoto(text) {
    if (!REFERS.test(text || "")) return null;
    const msgs = current.messages;
    for (let i = msgs.length - 2, seen = 0; i >= 0 && seen < 8; i--, seen++) {
      const m = msgs[i];
      if (m.role === "assistant" && m.type === "image" && m.edited && m.url) return { full: m.url, thumb: m.url };
      const a = m.role === "user" && (m.attachments || []).find((x) => x.kind === "image" && (x.full || x.thumb));
      if (a) return a;
    }
    return null;
  }
  const WANTS_CHANGE = /\b(wear|wearing|dress|dressed|gown|saree|sari|outfit|costume|clothes|tiara|crown|hat|glasses|hair|princess|prince|queen|king|superhero|cartoon|anime|ghibli|pixar|look like|looks like|turn (her|him|them|me|it|this) into|make (her|him|them|me|it|this) (a|an|look)|change|replace|add|background|as an? )\b/i;

  const HF_EDIT_SPACES = CFG.freeEditSpaces || ["black-forest-labs/FLUX.1-Kontext-Dev"];
  async function editPhoto(src, instruction, row) {
    const { handle_file } = await loadGradio();
    let image;
    try { const blob = await (await fetch(src)).blob(); image = handle_file ? handle_file(blob) : blob; }
    catch (e) { if (!/^https?:/.test(src) || !handle_file) throw e; image = handle_file(src); }
    const prompt = cleanPrompt(instruction).replace(/^(no|now|also|and|then|but)[,\s]+/i, "") + ". Keep the same person, face and identity.";
    let lastErr = new Error("the photo editor didn't answer");
    for (const space of HF_EDIT_SPACES) {
      if (stopFlag) throw new Error("stopped");
      try {
        if (row) setThinkText(row, "Restyling the photo… 🪄 (about 30–60 s)");
        return await runSpace(space, "/infer", { input_image: image, prompt, randomize_seed: true, guidance_scale: 2.5, steps: 24 }, row,
          "Waiting in line at the free photo editor… number {n} 🐼", "Restyling the photo… 🪄");
      } catch (e) {
        if (stopFlag) throw e;
        console.warn("photo edit failed:", space, e); lastErr = e;
        if (/quota|exceeded|gpu limit/i.test(String(e && e.message || e))) break;
      }
    }
    throw lastErr;
  }

  async function makeEdit(instruction, src) {
    busy = true; stopFlag = false; toggleSend(true);
    setStatus("Editing…", "busy");
    const row = videoBotRow("Restyling the photo… 🪄");
    try {
      const url = await withStop(editPhoto(src, styledEdit(instruction, currentStyle()), row));
      const m = { role: "assistant", type: "image", edited: true, prompt: instruction, url, aspect: "1:1", content: "[edited photo] " + instruction };
      current.messages.push(m);
      row.querySelector(".bubble").innerHTML = "";
      fillBot(row, m);
      setStatus("Ready to help");
    } catch (e) {
      row.remove();
      const msg = String(e && e.message || e);
      const er = { role: "assistant", type: "error", content: stopFlag ? "Stopped 🪄" : /quota|exceeded|gpu limit|empty reply/i.test(msg)
        ? "The free photo editor time for today is used up 🪄 (Hugging Face gives each visitor a small free amount per day). It refills in about a day."
        : "The free photo editor is busy or asleep right now 🪄 Please try again in a few minutes." };
      current.messages.push(er); addRow(er);
      setStatus(stopFlag ? "Stopped" : "Edit failed", stopFlag ? "" : "off");
    } finally { persist(); markLast(); scrollDown(); busy = false; toggleSend(false); }
  }

  /* =========================================================
     🎬 VIDEO
     1) Real AI video: Puter txt2vid (Wan 2.7 by default). Uses each visitor's free Puter credit, free for you.
     2) Free animated picture: an AI picture (or your photo) brought to life in the browser and recorded as a video
     ========================================================= */
  const liveBlobs = new Set();                       // animations made in this visit (blob links die on reload)
  const IMG_SIZE = { "1:1": [1024, 1024], "9:16": [768, 1344], "16:9": [1344, 768] };
  const VIDEO_SIZE = { "1:1": "540x540", "9:16": "540x960", "16:9": "1280x720" };
  const PIXVERSE = "pixverse/pixverse-v5";
  const videoModelName = (fromImage) => (fromImage ? (CFG.imageToVideoModel || CFG.videoModel || PIXVERSE) : (CFG.videoModel || PIXVERSE));
  const ANIM_SIZE = { "1:1": [720, 720], "9:16": [540, 960], "16:9": [960, 540] };

  const polliImageUrl = (prompt, aspect, seed) => {
    const [w, h] = IMG_SIZE[aspect] || IMG_SIZE["1:1"];
    if (POLLI_KEY) return `https://gen.pollinations.ai/image/${enc(prompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true&key=${enc(POLLI_KEY)}`;
    const ref = /^(localhost|127\.|\[::1\])/.test(location.hostname) || location.protocol === "file:" ? "" : "&referrer=" + enc(location.hostname);
    return `https://image.pollinations.ai/prompt/${enc(prompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true${ref}`;
  };
  function loadImg(url, ms = 90000, cors = true) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (cors) img.crossOrigin = "anonymous";
      const timer = setTimeout(() => reject(new Error("timeout")), ms);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); reject(new Error("image failed")); };
      img.src = url;
    });
  }
  // The free picture service allows about 1 picture per 15 s per visitor, so pictures wait their turn and retry.
  const IMG_GAP = (window.PANDALION_CONFIG || {}).pollinationsKey ? 3000 : 16000;
  let lastImageCall = 0;
  const cleanPrompt = (p) => String(p || "").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "").replace(/\s+/g, " ").trim().slice(0, 380);
  async function paintImage(prompt, aspect, row, extra = ", cinematic still, rich detail", needCors = false) {
    const base = cleanPrompt(prompt) || "a cute panda and a lion";
    const tries = [{ model: "flux" }, { model: "turbo" }];
    for (let i = 0; i < tries.length; i++) {
      if (stopFlag) throw new Error("stopped");
      let wait = lastImageCall + IMG_GAP - Date.now();
      while (wait > 0 && !stopFlag) {
        if (row) setThinkText(row, `The picture painter needs a short break… ${Math.ceil(wait / 1000)}s 🍃`);
        await sleep(Math.min(1000, wait));
        wait = lastImageCall + IMG_GAP - Date.now();
      }
      if (stopFlag) throw new Error("stopped");
      if (row) setThinkText(row, i === 0 ? "Painting the picture… 🎨 (10–30 s)" : "Painting again with a faster model… 🎨");
      lastImageCall = Date.now();
      const url = polliImageUrl(base + extra, aspect, Math.floor(Math.random() * 1e9)) + "&model=" + tries[i].model;
      try { await loadImg(url, 75000); lastImageCall = Date.now(); return url; }
      catch (e) {
        console.warn("Pollinations picture failed (with CORS)", i + 1, e);
        // maybe only the cross-site permission is missing: the picture can still be shown and sent by link
        if (!needCors) try { await loadImg(url, 20000, false); lastImageCall = Date.now(); console.warn("…but it loads without CORS, using the link"); return url; }
        catch (_) { /* really failed */ }
      }
    }
    // backup painter: FLUX.1 schnell on Hugging Face (free)
    if (row) setThinkText(row, "Main painter is busy, asking the backup painter (FLUX)… 🎨");
    const url = await hfImage(base + extra, aspect, row);
    if (url) return url;
    throw new Error("both free picture painters are busy, please try again in a few minutes");
  }

  const HF_IMAGE_SPACES = CFG.freeImageSpaces || ["black-forest-labs/FLUX.1-schnell"];
  async function hfImage(prompt, aspect, row) {
    const [w, h] = IMG_SIZE[aspect] || IMG_SIZE["1:1"];
    try { await loadGradio(); } catch (e) { console.warn("Couldn't load the Hugging Face helper:", e); return ""; }
    for (const space of HF_IMAGE_SPACES) {
      try {
        return await runSpace(space, "/infer", { prompt, randomize_seed: true, width: w, height: h, num_inference_steps: 4 }, row,
          "Waiting in line at the backup painter… number {n} 🎨", "The backup painter is painting… 🎨");
      } catch (e) { console.warn("HF picture space failed:", space, e); if (/quota|exceeded|gpu limit/i.test(String(e && e.message || e))) break; }
    }
    return "";
  }

  function videoBotRow(text) {
    const row = document.createElement("div");
    row.className = "row bot";
    row.innerHTML = `<div class="avatar"><img src="../../assets/img/logo.svg" alt=""></div><div class="bubble"><span class="thinking"><span class="dots"><i></i><i></i><i></i></span><span class="think-text"></span><span class="timer"></span></span></div>`;
    setThinkText(row, text);
    thread.appendChild(row); scrollDown();
    return row;
  }

  function videoFallbackNote(e) {
    const m = String(e && e.message || e);
    if (/fileorigin/i.test(m)) return "ℹ️ Real AI video works when the site is opened from a web address (like pandalion.in), so here's a free animated picture instead.";
    if (/insufficient|funds|credit|quota|usage.?limit|balance/i.test(m)) return "ℹ️ Real AI video uses the visitor's own free Puter credit, and there wasn't enough left, so here's a free animated picture instead.";
    if (/sign.?in|auth|cancel|popup/i.test(m)) return "ℹ️ Real AI video needs a free Puter sign-in, so here's a free animated picture instead.";
    return "ℹ️ The AI video studio was busy, so here's a free animated picture instead.";
  }

  async function makeVideo(prompt, fromImage, aspectOverride) {
    busy = true; stopFlag = false; toggleSend(true);
    const aspect = aspectOverride || $("#aspectSelect").value || "16:9";
    const kind = $("#videoKind").value;
    const row = videoBotRow("Getting the cameras ready… 🎬");
    setStatus("Making a video…", "busy");
    const t0 = Date.now();
    const tick = setInterval(() => { const el = row.querySelector(".timer"); if (el) el.textContent = ` · ${Math.round((Date.now() - t0) / 1000)}s`; }, 1000);
    let made = null;
    const notes = [];                                   // every reason we had to fall back, shown under the video
    const style = currentStyle();
    const sp = styledPrompt(prompt, style);             // prompt + chosen look (Ghibli, anime, real…)
    try {
      let firstFrame = fromImage;
      if (fromImage && kind !== "anim" && (WANTS_CHANGE.test(prompt) || style.key !== "auto")) {
        try { firstFrame = await withStop(editPhoto(fromImage, styledEdit(prompt, style), row)); }
        catch (e) {
          if (stopFlag) throw e;
          console.warn("restyle failed, using the original photo:", e);
          notes.push(/quota|exceeded|gpu limit|empty reply/i.test(String(e && e.message || e))
            ? "ℹ️ The free photo editor time for today is used up, so the photo wasn't restyled first."
            : "ℹ️ The free photo editor was busy, so the photo wasn't restyled first.");
        }
      }
      if (kind === "ai") {
        try {
          setThinkText(row, `Filming with PixVerse… usually 1–3 minutes 🎬 (sign in to Puter if asked)`);
          made = { kind: "ai", url: await withStop(aiVideo(sp, firstFrame, aspect)), model: videoModelName(firstFrame) };
        } catch (e) {
          if (stopFlag) throw e;
          console.warn("Puter video failed, trying the free Hugging Face video:", e);
          notes.push(videoFallbackNote(e).replace("so here's a free animated picture instead", "so I tried the free studio instead"));
        }
      }
      if (!made && (kind === "ai" || kind === "hf")) {
        try {
          if (!firstFrame) firstFrame = await withStop(paintImage(sp, aspect, row, style.key === "auto" ? ", cinematic still, rich detail" : ""));
          made = { kind: "hf", url: await withStop(hfVideo(sp, firstFrame, row)) };
        } catch (e) {
          if (stopFlag) throw e;
          console.warn("Free Hugging Face video failed, making an animated picture:", e);
          notes.push(hfFallbackNote(e));
        }
      }
      if (!made) {
        let src = firstFrame, r;
        if (!src) src = await withStop(paintImage(sp, aspect, row));
        setThinkText(row, "Bringing it to life… ✨");
        try { r = await withStop(animatePicture(src, aspect)); }
        catch (e) {
          if (stopFlag || fromImage) throw e;
          // the picture wasn't allowed inside the animator: paint a fresh one that is
          console.warn("Animation couldn't use the picture, painting a new one:", e);
          src = await withStop(paintImage(sp, aspect, row, ", cinematic still, rich detail", true));
          setThinkText(row, "Bringing it to life… ✨");
          r = await withStop(animatePicture(src, aspect));
        }
        liveBlobs.add(r.url);
        made = { kind: "anim", url: r.url, poster: r.poster, mime: r.mime };
      }
      const m = { role: "assistant", type: "video", prompt, aspect, style: style.key, ...made, content: "[video] " + prompt };
      const keep = made.kind === "ai" ? notes.filter((n) => /restyled/.test(n)) : notes;
      if (keep.length) m.note = keep.join(" ");
      const askedSecs = parseInt((prompt.match(/(\d+)\s*(?:s|sec|secs|second|seconds)\b/i) || [])[1] || (/\b(\d+)\s*(?:min|minute)/i.test(prompt) ? 60 : 0), 10);
      if (askedSecs > 6) m.note = (m.note ? m.note + " " : "") + `ℹ️ You asked for about ${askedSecs >= 60 ? "a minute" : askedSecs + " seconds"}, but AI clips are short (about 4–8 seconds), so this is one short scene of your idea.`;
      if (fromImage && /^https?:/.test(fromImage)) m.from = fromImage;
      current.messages.push(m);
      row.querySelector(".bubble").innerHTML = "";
      fillBot(row, m);
      setStatus("Ready to help");
    } catch (e) {
      console.warn("video failed", e);
      row.remove();
      const why = notes.length ? notes.map((n) => n.replace(/^ℹ️\s*/, "").replace(/,? so here's an animated picture instead\.?/i, ".")).join(" ") + " " : "";
      const er = { role: "assistant", type: "error", content: stopFlag ? "Video stopped 🎬" : `I couldn't make that video right now 🎬 ${why}The backup animation failed too${e && e.message ? " (" + e.message + ")" : ""}. Please try again in a few minutes.` };
      current.messages.push(er); addRow(er);
      setStatus(stopFlag ? "Stopped" : "Video failed", stopFlag ? "" : "off");
    } finally {
      clearInterval(tick);
      persist(); markLast(); scrollDown();
      busy = false; toggleSend(false);
    }
  }

  async function aiVideo(prompt, fromImage, aspect) {
    if (location.protocol === "file:") throw new Error("fileorigin");
    await loadPuter();
    const opts = { prompt, size: VIDEO_SIZE[aspect] || "1280x720" };
    opts.model = videoModelName(fromImage);
    opts.seconds = CFG.videoSeconds || 5;
    // check the visitor's Puter credit first, so they don't get Puter's "Low Balance / Upgrade" popup
    if (!CFG.videoTestMode) {
      try {
        const u = await window.puter.auth.getMonthlyUsage();
        const left = u && u.allowanceInfo && Number(u.allowanceInfo.remaining);
        const need = (CFG.minVideoCreditUSD ?? 0.5) * 1e8;          // Puter counts in microcents ($0.01 = 1,000,000)
        if (isFinite(left) && left < need) throw new Error("insufficient_funds (only $" + (Math.max(0, left) / 1e8).toFixed(2) + " Puter credit left)");
      } catch (e) {
        if (/insufficient/i.test(e && e.message)) throw e;
        console.warn("Couldn't check Puter credit, trying anyway:", e);
      }
    }
    if (fromImage) opts.input_reference = fromImage.startsWith("data:") ? await (await fetch(fromImage)).blob() : fromImage;
    if (CFG.videoTestMode) opts.test_mode = true;
    const v = await window.puter.ai.txt2vid(opts);
    const url = v && (v.src || v.getAttribute?.("src") || String(v));
    if (!url || /^\[object/.test(url)) throw new Error("no video came back");
    return url;
  }

  /* ----- free real AI video: Wan 2.2 image-to-video on Hugging Face (free ZeroGPU, no key) -----
     We paint the first frame, then the AI makes it move. Each visitor uses their own small free daily GPU time. */
  const HF_SPACES = CFG.freeVideoSpaces || ["zerogpu-aoti/wan2-2-fp8da-aoti-faster", "r3gm/wan2-2-fp8da-aoti-preview2", "dream2589632147/Dream-wan2-2-faster-Pro", "zerogpu-aoti/wan2-2-fp8da-aoti"];
  let gradioMod = null;
  // finds a file link in any Gradio reply format: "https://…", "/gradio_api/file=…", {url}, {path}, {video:{…}}, [..]
  function findUrl(x, base = "") {
    if (!x) return "";
    if (typeof x === "string") {
      if (/^(https?:|blob:|data:(image|video)\/)/.test(x)) return x;
      if (base && /^\/(gradio_api|file=)/.test(x)) return base + x;
      if (base && (/^\/?tmp\//.test(x) || /\.(mp4|webm|png|jpe?g|webp)$/i.test(x))) return `${base}/gradio_api/file=${x}`;
      return "";
    }
    if (Array.isArray(x)) { for (const y of x) { const u = findUrl(y, base); if (u) return u; } return ""; }
    if (typeof x === "object") return findUrl(x.url, base) || findUrl(x.video, base) || findUrl(x.image, base) || findUrl(x.value, base) || findUrl(x.path, base) || findUrl(x.name, base);
    return "";
  }
  const spaceBase = (client, space) => String((client && client.config && client.config.root) || `https://${space.replace(/[\/._]/g, "-").toLowerCase()}.hf.space`).replace(/\/$/, "");
  const loadGradio = async () => { if (!gradioMod) gradioMod = await import("https://cdn.jsdelivr.net/npm/@gradio/client/+esm"); return gradioMod; };

  // runs one Hugging Face Space job and returns the file link it makes
  async function runSpace(space, endpoint, payload, row, waitText, workText) {
    const client = await gradioMod.Client.connect(space);
    const base = spaceBase(client, space);
    const job = client.submit(endpoint, payload);
    let last = null, said = "";
    for await (const msg of job) {
      if (stopFlag) { try { job.cancel && job.cancel(); } catch (_) {} throw new Error("stopped"); }
      if ((msg.type === "status" || msg.type === "log") && (msg.message || msg.log || msg.title)) said = String(msg.message || msg.log || msg.title);
      if (msg.type === "status") {
        if (msg.stage === "error") throw new Error(said || "the studio had an error");
        if (row && msg.position > 0) setThinkText(row, waitText.replace("{n}", msg.position));
        else if (row && (msg.stage === "pending" || msg.stage === "generating") && workText) setThinkText(row, workText);
        if (msg.stage === "complete" && last) break;
      }
      if (msg.type === "data") {
        last = msg.data;
        const url = findUrl(msg.data, base);
        if (url) return url;
      }
    }
    console.warn("Studio reply had no file link:", space, JSON.stringify(last).slice(0, 400), said);
    throw new Error(said ? "studio said: " + said : "empty reply from the studio (usually the free daily GPU time is used up)");
  }

  async function hfVideo(prompt, firstFrame, row) {
    const { handle_file } = await loadGradio();
    let image;
    try { const blob = await (await fetch(firstFrame)).blob(); image = handle_file ? handle_file(blob) : blob; }
    catch (e) { if (!/^https?:/.test(firstFrame) || !handle_file) throw e; image = handle_file(firstFrame); }
    const motion = prompt + ". Natural smooth motion, the subjects move and act as described, cinematic, stable camera.";
    let lastErr = new Error("no free video studio answered");
    for (const space of HF_SPACES) {
      if (stopFlag) throw new Error("stopped");
      try {
        setThinkText(row, "Waking up the free AI film studio… 🎬");
        return await runSpace(space, "/generate_video", { input_image: image, prompt: motion, duration_seconds: 3.5, randomize_seed: true }, row,
          "Waiting in line at the free AI studio… you're number {n} 🐼", "The AI is filming your scene… about 1–2 minutes 🎬");
      } catch (e) {
        if (stopFlag) throw e;
        console.warn("Hugging Face space failed:", space, e);
        lastErr = e;
        if (/quota|exceeded|gpu limit/i.test(String(e && e.message || e))) break;   // same limit on every space
      }
    }
    throw lastErr;
  }
  function hfFallbackNote(e) {
    const m = String(e && e.message || e);
    if (/quota|exceeded|gpu limit|empty reply|logged in|sign.?up/i.test(m)) return "ℹ️ The free AI video time for today is used up (Hugging Face gives each visitor a small free amount per day, usually 1–2 clips), so here's an animated picture instead. It refills in about a day.";
    return "ℹ️ The free AI film studio was busy or asleep, so here's an animated picture instead. Try again in a few minutes for real movement.";
  }

  // loads a picture so the canvas is allowed to record it
  async function loadForCanvas(src) {
    try { return await loadImg(src, 60000); }
    catch (_) {
      const blob = await (await fetch(src)).blob();
      return loadImg(URL.createObjectURL(blob), 30000);
    }
  }

  async function animatePicture(src, aspect) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error("this browser can't record video, please try Chrome or Edge");
    const img = await loadForCanvas(src);
    const [W, H] = ANIM_SIZE[aspect] || ANIM_SIZE["1:1"];
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    const mime = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
    const DUR = 6000;
    const zoomIn = Math.random() < 0.65;
    const s0 = zoomIn ? 1.03 : 1.22, s1 = zoomIn ? 1.22 : 1.03;
    const ang = Math.random() * Math.PI * 2, panX = Math.cos(ang), panY = Math.sin(ang);
    const motes = Array.from({ length: 28 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.8, sp: 10 + Math.random() * 26, ph: Math.random() * 6.28 }));
    const cover = Math.max(W / img.width, H / img.height);
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

    function draw(t) {
      const e = ease(t), sec = t * DUR / 1000;
      const sc = cover * (s0 + (s1 - s0) * e);
      const dw = img.width * sc, dh = img.height * sc;
      const mx = (dw - W) / 2, my = (dh - H) / 2;
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(img, (W - dw) / 2 + panX * mx * (2 * e - 1) * 0.85, (H - dh) / 2 + panY * my * (2 * e - 1) * 0.85, dw, dh);
      // soft light sweep
      const gx = -W * 0.6 + t * W * 2.2;
      const g = ctx.createLinearGradient(gx - W * 0.35, 0, gx + W * 0.35, H);
      g.addColorStop(0, "rgba(255,236,200,0)"); g.addColorStop(0.5, "rgba(255,236,200,0.13)"); g.addColorStop(1, "rgba(255,236,200,0)");
      ctx.globalCompositeOperation = "screen"; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // floating sparkles
      motes.forEach((p) => {
        const y = (p.y - p.sp * sec * 2 + H) % H, x = p.x + Math.sin(sec * 1.3 + p.ph) * 8;
        const a = 0.35 + 0.35 * Math.sin(sec * 3 + p.ph);
        ctx.fillStyle = `rgba(255,248,225,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.283); ctx.fill();
      });
      ctx.globalCompositeOperation = "source-over";
      // vignette
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      // little watermark
      ctx.font = `700 ${Math.round(Math.min(W, H) * 0.035)}px Fredoka, Nunito, sans-serif`;
      ctx.textAlign = "right"; ctx.textBaseline = "bottom";
      ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 6;
      ctx.fillStyle = "rgba(255,255,255,.82)"; ctx.fillText("🐼🦁 pandalion.in", W - 14, H - 12);
      ctx.shadowBlur = 0;
      // fade in and out
      const fade = Math.min(1, (t * DUR) / 450, ((1 - t) * DUR) / 550);
      if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${(1 - Math.max(0, fade)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    }

    // small poster picture for the chat history
    draw(0.4);
    const pc = document.createElement("canvas");
    const ps = 320 / Math.max(W, H); pc.width = Math.round(W * ps); pc.height = Math.round(H * ps);
    pc.getContext("2d").drawImage(c, 0, 0, pc.width, pc.height);
    const poster = pc.toDataURL("image/jpeg", 0.7);

    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 5000000 } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    return new Promise((resolve, reject) => {
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (stopFlag) { reject(new Error("stopped")); return; }
        const type = (mime || "video/webm").split(";")[0];
        resolve({ url: URL.createObjectURL(new Blob(chunks, { type })), poster, mime: type });
      };
      rec.onerror = (e) => reject(e.error || new Error("recording failed"));
      rec.start(250);
      const start = performance.now();
      const loop = () => {
        if (stopFlag) { rec.stop(); return; }
        const t = (performance.now() - start) / DUR;
        if (t >= 1) { draw(1); setTimeout(() => rec.stop(), 150); return; }
        draw(t);
        setTimeout(loop, 1000 / 30);
      };
      loop();
    });
  }

  async function downloadVideo(m) {
    const ext = /mp4/.test(m.mime || m.url) || m.kind === "ai" || m.kind === "hf" ? "mp4" : "webm";
    const name = "pandalion-" + m.prompt.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40) + "." + ext;
    try {
      const blob = await (await fetch(m.url)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    } catch (_) { window.open(m.url, "_blank", "noopener"); }
  }

  // "🎬 Animate" under an AI picture
  async function animateFromChat(m) {
    if (busy) return;
    const u = { role: "user", content: "🎬 Animate this picture: " + m.prompt };
    current.messages.push(u); addRow(u); persist(); scrollDown();
    await makeVideo(m.prompt, m.url, m.aspect || "1:1");
  }

  /* ---------- stop / send toggle ---------- */
  function toggleSend(isBusy) {
    sendBtn.hidden = isBusy;
    stopBtn.hidden = !isBusy;
    if (!isBusy) input.focus();
  }
  stopBtn.addEventListener("click", () => {
    stopFlag = true;
    try { abortCtl && abortCtl.abort(); } catch (_) {}
  });

  /* ---------- read aloud ---------- */
  function speak(text) {
    if (!("speechSynthesis" in window)) { toast("Reading aloud isn't supported in this browser"); return; }
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
    const plain = text.replace(/```[\s\S]*?```/g, " (code) ").replace(/[*#>`_|]/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    const u = new SpeechSynthesisUtterance(plain);
    u.rate = 1.02; u.pitch = 1.1;
    speechSynthesis.speak(u);
  }

  /* ---------- voice input ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = $("#micBtn");
  if (!SR) mic.hidden = true;
  else {
    let rec = null;
    mic.addEventListener("click", () => {
      if (rec) { rec.stop(); return; }
      rec = new SR();
      rec.lang = navigator.language || "en-IN";
      rec.interimResults = true;
      const before = input.value ? input.value + " " : "";
      rec.onresult = (e) => { input.value = before + [...e.results].map((r) => r[0].transcript).join(""); grow(); };
      rec.onend = () => { mic.classList.remove("listening"); rec = null; input.focus(); };
      rec.onerror = () => { toast("Couldn't hear you 🎤 Check microphone permission."); };
      mic.classList.add("listening");
      rec.start();
    });
  }

  /* ---------- modes, toggles, personality, theme ---------- */
  // What's shown on the page. Change these in js/config.js (aiShowModeRow, aiHiddenStarters, aiPlaceholder).
  const UI = {
    showModeRow: CFG.aiShowModeRow === true,
    hiddenStarters: Array.isArray(CFG.aiHiddenStarters) ? CFG.aiHiddenStarters : ["roast", "video", "rate"],
    placeholder: CFG.aiPlaceholder || "Ask Pandalion anything… 🐼🦁"
  };
  const PLACEHOLDER = {
    chat: () => toggles.search ? "Ask about anything happening now… 🌐" : (UI.placeholder || "Message Pandalion AI…"),
    image: () => "Describe a picture… or add a photo with ＋ and say how to change it 🪄",
    video: () => "Describe a video… or add a photo with ＋ to bring it to life 🎬"
  };
  function setMode(m) {
    mode = m;
    document.querySelectorAll(".mode-chip").forEach((x) => x.classList.toggle("on", x.dataset.mode === m));
    document.querySelectorAll(".tog-chip, .mode-sep").forEach((x) => (x.hidden = m !== "chat"));
    $("#aspectSelect").hidden = m === "chat";
    $("#videoKind").hidden = m !== "video";
    $("#styleSelect").hidden = m === "chat";
    if (m === "video" && !aspectTouched) $("#aspectSelect").value = "16:9";
    if (m === "image" && !aspectTouched) $("#aspectSelect").value = "1:1";
    input.placeholder = PLACEHOLDER[m]();
  }
  let aspectTouched = false;
  $("#aspectSelect").addEventListener("change", () => { aspectTouched = true; });
  $("#videoKind").value = pref("pandalion_ai_videoengine", "ai");
  if (!$("#videoKind").value) $("#videoKind").value = "ai";
  const styleSel = $("#styleSelect");
  Object.entries(STYLES).forEach(([k, v]) => { const o = document.createElement("option"); o.value = k; o.textContent = v.label; styleSel.appendChild(o); });
  styleSel.value = pref("pandalion_ai_style", "auto");
  if (!styleSel.value) styleSel.value = "auto";
  styleSel.addEventListener("change", () => { setPref("pandalion_ai_style", styleSel.value); toast(STYLES[styleSel.value].label + " look on 🎨"); });
  $("#videoKind").addEventListener("change", (e) => {
    setPref("pandalion_ai_videoengine", e.target.value);
    toast({ ai: "🌟 PixVerse: best quality, uses the visitor's free Puter credit", hf: "🆓 Free AI video: real movement, no sign-in, small free amount per day", anim: "✨ Animated picture: always works, but only the camera moves" }[e.target.value]);
  });
  document.querySelectorAll(".mode-chip").forEach((c) => c.addEventListener("click", () => { setMode(c.dataset.mode); input.focus(); }));

  function setToggle(name, on) {
    toggles[name] = on;
    setPref("pandalion_ai_" + name, on ? "1" : "0");
    const b = document.querySelector(`.tog-chip[data-toggle="${name}"]`);
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on));
    if (mode === "chat") input.placeholder = PLACEHOLDER.chat();
  }
  document.querySelectorAll(".tog-chip").forEach((b) => b.addEventListener("click", () => {
    const name = b.dataset.toggle, on = !toggles[name];
    setToggle(name, on);
    if (on) toast(name === "search" ? "🌐 Live search on: I'll check the web and show sources" : "🧠 Think mode on: I'll reason step by step first");
    input.focus();
  }));
  if (!UI.showModeRow) { toggles.search = false; toggles.think = false; }
  setToggle("search", toggles.search); setToggle("think", toggles.think);

  const personaSel = $("#personaSelect");
  Object.entries(PERSONAS).forEach(([k, v]) => { const o = document.createElement("option"); o.value = k; o.textContent = v.label; personaSel.appendChild(o); });
  function setPersona(k) {
    persona = PERSONAS[k] ? k : "normal";
    personaSel.value = persona;
    setPref("pandalion_ai_persona", persona);
    document.body.dataset.persona = persona;
  }
  personaSel.addEventListener("change", () => {
    setPersona(personaSel.value);
    toast({ normal: "🐼 Normal mode", fun: "😂 Fun mode on! Expect jokes", roast: "🔥 Roast mode! Playful burns incoming", teacher: "📚 Teacher mode", story: "📖 Storyteller mode" }[persona]);
  });
  setPersona(persona);

  const themeBtn = $("#themeBtn");
  function paintTheme() {
    const dark = document.body.classList.contains("dark");
    themeBtn.textContent = dark ? "☀️" : "🌙";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? "#0d0d0f" : "#fffaf0";
  }
  themeBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    setPref("pandalion_ai_theme", document.body.classList.contains("dark") ? "dark" : "light");
    paintTheme();
  });
  paintTheme();

  const sel = $("#engineSelect");
  sel.value = engine;
  $("#engineNote").textContent = ENGINE_NOTES[engine];
  sel.addEventListener("change", () => {
    engine = sel.value;
    try { localStorage.setItem(PREF, engine); } catch (_) {}
    $("#engineNote").textContent = ENGINE_NOTES[engine];
    if (engine === "device" && !("gpu" in navigator)) toast("This browser doesn't support on-device AI. Try Chrome or Edge 🐼");
    if (engine === "puter") loadPuter().catch(() => toast("Couldn't load Puter. Check your internet 🌿"));
    toast({ free: "🌿 Free cloud AI selected", puter: "🦁 Smart AI selected", device: "🐼 On-device AI selected" }[engine]);
  });

  /* ---------- sidebar (mobile) ---------- */
  const side = $("#side"), scrim = $("#sideScrim");
  function openSide() { side.classList.add("open"); scrim.classList.add("open"); }
  function closeSide() { side.classList.remove("open"); scrim.classList.remove("open"); }
  $("#sideOpen").addEventListener("click", openSide);
  $("#sideClose").addEventListener("click", closeSide);
  scrim.addEventListener("click", closeSide);
  $("#newChat").addEventListener("click", () => { newChat(); closeSide(); });
  $("#clearChat").addEventListener("click", () => {
    if (!current.messages.length) return;
    if (confirm("Delete this chat?")) deleteChat(current.id);
  });

  /* ---------- starters ---------- */
  const st = $("#starters");
  STARTERS.filter((x) => !UI.hiddenStarters.includes(x.key)).forEach((x) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "starter";
    b.innerHTML = `<b></b><span></span>`;
    b.querySelector("b").textContent = x.t;
    b.querySelector("span").textContent = x.s;
    b.addEventListener("click", () => {
      if (x.persona) setPersona(x.persona);
      setMode(x.mode || "chat");
      if (x.search) setToggle("search", true);
      if (x.think) setToggle("think", true);
      if (x.pick) { input.value = x.p; grow(); pickers[x.pick].click(); }
      else if (!UI.showModeRow && (x.search || x.think)) {
        send(x.p).finally(() => { setToggle("search", false); setToggle("think", false); });
      }
      else send(x.p);
    });
    st.appendChild(b);
  });
  setMode("chat");
  if (!UI.showModeRow) document.querySelector(".mode-row").hidden = true;

  /* ---------- go ---------- */
  // open with ?q=... (used by the home page box)
  const q = new URLSearchParams(location.search).get("q");
  newChat();
  if (q) { history.replaceState(null, "", location.pathname); send(q); }
})();
