# 🐼 Pandalion: cute website + Pandalion AI

## Open it
Unzip the folder and double-click `index.html`. Keep all the folders together.

**Testing on your laptop (recommended):** double-click **`Start Pandalion.bat`**. It starts a tiny local server with
Windows' built-in PowerShell (nothing to install) and opens Pandalion AI at `http://localhost:8000`. Keep the black
window open while testing and close it to stop. This is needed for Puter features (🦁 Smart engine, full 🌐 Search,
🎬 Best AI video), which don't work when a file is opened by double-clicking.

```
index.html                  Home page (redesigned)
book-ticket.html            Krishna ticket page (unchanged, new image path)
css/pandalion.css           Shared look: colours, buttons, header, popups, footer
css/home.css                Home page only
js/config.js                ⭐ The only file you normally edit
js/main.js                  Menu, popups, scroll animations, falling leaves, paw prints
js/home.js                  Suggest Box (Supabase), login, Parcel House popup
js/parcel-house.js          Parcel House tracking page
css/parcel-house.css        Parcel House styles
pages/parcel-house/         Parcel House tracking page
tracking.html               Forwards old tracking links to the Parcel House
pages/gaming-corner/        Gaming Corner (js/gaming-corner.js, css/gaming-corner.css)
js/pandalion-ai.js          Pandalion AI (chat, search, think, pictures, hidden video features)
css/pandalion-ai.css        Pandalion AI page styles
pages/pandalion-ai/         Pandalion AI page
pages/render-room/          Your HTML → Image tool
assets/img/                 Images as WebP with transparent backgrounds (~1 MB total, was ~17 MB)
serve.ps1 + Start Pandalion.bat   Local test server for Windows
```

## 🤖 Pandalion AI (free AI chat assistant): works right away
Open `pages/pandalion-ai/index.html`. No keys, no server and no cost to you.

| Engine (menu → AI engine) | What it is | Cost to you | Notes |
|---|---|---|---|
| 🌿 Free cloud (default) | Pollinations.ai text API | Free | No sign-in. Limited to about 1 message every 15 s, and the page counts down automatically |
| 🦁 Smart | Puter.js "user-pays" | Free | Each visitor signs in to a free Puter account once and uses their own free credit |
| 🐼 On my device | WebLLM (Llama 3.2 1B) running inside the browser | Free | Fully private. ~0.9 GB download the first time. Needs Chrome or Edge with WebGPU |

**Attachments (＋ button, paste, or drag & drop):**
- 📸 Photos and 📷 camera: the AI looks at them and can rate, describe or compare them (up to 6 per message).
- 🎬 Video: the browser takes 4–6 still frames spread through the video, and the AI describes what happens. It can't hear the sound.
- 📄 Files: PDF, Word (.docx), Excel (.xlsx/.xls), CSV, text, Markdown, JSON, HTML and code. Their text is read in the browser (about 15,000 characters per file) so the AI can summarise or answer questions.
- Pictures need the 🌿 Free cloud or 🦁 Smart engine. The on-device AI can't see images, so those messages go to the free cloud automatically.
- Files are read inside the visitor's browser. Only the text and the shrunken pictures are sent to the AI service.

**Grok-style extras (new):**
| Button | What it does | Cost to you |
|---|---|---|
| 😂 Personality (top right) | Normal, Fun (witty and cheeky), Roast (playful burns, then real help), Teacher, Storyteller | Free |
| 🌐 Search | Live web answers with clickable sources. Uses Perplexity Sonar through Puter (visitor signs in once). Without sign-in it uses free Wikipedia, DuckDuckGo and GDELT news | Free |
| 🧠 Think | The AI reasons step by step first. Shown in a "🧠 Thought for 6s" box you can open | Free |
| 🎬 Video | **PixVerse-style studio.** Pick an engine: **🌟 PixVerse (best)** uses the real PixVerse V5 model through Puter (each visitor's own Puter credit, so free for you), **🆓 Free AI video** (Wan 2.2 on Hugging Face, small free amount per day), or **✨ Animated picture** (always works, camera move only). Pick a **style**: Real life, Ghibli-style, Anime, 3D cartoon, Watercolor, Clay, Cyberpunk, Comic, Retro film. Works from text or from a photo. If one engine fails it tries the next and explains why under the video | Free |
| 🎨 Image | Square / Tall / Wide shapes, and an 🎬 Animate button under every picture. **Add a photo** and say how to change it ("put her in a purple gown and tiara") to edit it with FLUX Kontext on Hugging Face | Free |
| 🪄 Photo → video | In Video mode, add a photo and ask for a change ("make her a princess walking in the palace"): the photo is restyled first, then animated. Follow-ups like "no, make her wear…" reuse the last photo in the chat | Free (uses the daily free Hugging Face time twice) |
| ☀️/🌙 | Sleek dark Grok-style look (default) or the cute light look | Free |

Honest notes: real AI video and Perplexity search use each visitor's own free Puter allowance. Video is expensive, so a free account
may only manage a few clips before running out. The free Hugging Face studio can queue or sleep at busy times, and its free daily
GPU time is small; the animated picture always works. The free animation is recorded live,
so keep the tab open while it's made. Change models in `js/config.js`.

Features: chat history saved in the browser, Markdown answers (code with a Copy button, tables, lists), 🎨 picture drawing
(Pollinations image API, free), 🎤 voice typing, 🔊 read aloud, stop and retry, answers in English or Manglish,
plus the home page "Ask Pandalion AI" box and floating button.
To change its personality, edit `SYSTEM` at the top of `js/pandalion-ai.js`.

Note: these free services are run by other companies. They can be slow at busy times, and they could change their
free rules in the future. If one stops working, switch engines in the menu.

## 📦 Parcel House (tracking)
- Page: `pages/parcel-house/index.html?orderid=1234`. Clicking the Parcel House tile on the home page opens it (same tab).
- Old links like `tracking.html?orderid=1234` still work: `tracking.html` forwards them to the new page.
- Data comes from your Supabase table **`pl_orderstatus`**: `orderid` (text) and `status` (1 to 6):
  1 Order Received · 2 Preparing Your Surprise · 3 Packed with Love · 4 On the Bamboo Bicycle · 5 Almost There · 6 Delivered with a Smile
- Optional columns, shown only if you add them: `message` (shown on a bamboo scroll) and `eta` (e.g. "Today, 2–4 PM").
- Steps and their emojis can be changed in `STEPS` at the top of `js/parcel-house.js`.

## 🎮 Gaming Corner
- Page: `pages/gaming-corner/index.html` (the home tile opens it in the same tab). Games: `#number`, `#code`, `#word` and `#hang`.
- **Guess the Number:** pick a range (whole numbers, negatives allowed, up to 1 million numbers). The panda picks a number,
  the lion says higher or lower, and the side note lists each chance with ⬆️ / ⬇️. Chances = enough for a smart player plus one
  (1–100 → 8). Run out and the panda wins.
- **Lion's Secret Code:** a 4-digit code from 0000 to 9999 (digits can repeat). 🟩 right spot, 🟨 in the code but wrong spot,
  🟥 not in the code. The keypad keys take the colours too. 10 tries (change `CODE_TRIES` in `js/gaming-corner.js`).
- Both games work with the on-screen keypad or the computer keyboard (numbers, Backspace, Enter).
- **Guess the Word:** the lion hides a word (3–9 letters, from the `WORDS` list in `js/gaming-corner.js`; add your own there).
  Its length is secret until you press **💡 Hint**. Guesses can be any length (2–12 letters) and get the same 🟩 🟨 🟥 colours.
  12 tries (`WORD_TRIES`). Type with the on-screen A–Z keyboard or your computer keyboard.
- **Hangman (balloon edition):** guess the lion's word one letter at a time (same `WORDS` list). The panda floats with
  6 balloons; every wrong letter pops one and the panda drifts lower (`BALLOONS` in `js/gaming-corner.js`). Find the word
  before they all pop. The side note shows every letter tried in green (in the word) or red (not in the word).

## Home page tiles
- **📣 Announcements** opens the ticket popup. Its picture's sign now says ANNOUNCEMENTS.
- The old AI Video Studio (fal.ai) was removed. Video making still exists inside Pandalion AI, hidden for now (see `aiShowModeRow` in `js/config.js`).

## Other notes
- **Enter the Park** (login) and **Parcel House** tracking had no working code before. They now show friendly "coming soon" messages instead of errors. When your tracking is ready, define a `checkOrderId(id)` function and the Parcel form will call it.
- **Suggest Box** saves every note to your Supabase table `pl_suggestions` **and** emails it to pandalionindia@gmail.com
  (see the next section to send it from hellopandalion@gmail.com).
- The duplicate login HTML and unused CSS files were removed.
- Animations switch off automatically for people who've set "reduce motion" on their device.

## 💌 Suggest Box emails from hellopandalion@gmail.com
Until this is set up, notes are emailed by FormSubmit (from FormSubmit's address). To send them from your own Gmail:
1. Sign in to Google as **hellopandalion@gmail.com** and open **https://script.google.com** → **New project**.
2. Delete what's in `Code.gs` and paste everything from `google-apps-script/suggestion-mailer.gs`. Click 💾 Save.
3. At the top, choose **testMail** and click **Run**. Google asks for permission: **Review permissions** → choose
   hellopandalion@gmail.com → **Advanced** → **Go to (project) (unsafe)** → **Allow**. (It's "unsafe" only because it's
   your own unpublished script.) A test email should arrive at pandalionindia@gmail.com.
4. Click **Deploy** → **New deployment** → ⚙️ **Web app**. Set **Execute as: Me (hellopandalion@gmail.com)** and
   **Who has access: Anyone**. Click **Deploy** and copy the **Web app URL** (ends with `/exec`).
5. Paste that URL into `suggestionMailUrl` in `js/config.js` and upload the site.

The email uses the banner picture `assets/img/email/header.png` from your live site (`SITE` in the script), so push the site
to see the picture. Run **testCuteMail** in the editor to send yourself a sample of the design.
To change where notes arrive, edit `SEND_TO` in the script and deploy again (Deploy → Manage deployments → ✏️ → Version: New → Deploy).
Gmail lets a free account send about 100 of these emails a day.

## 🔍 Search engines (SEO)
- Each game has its own page so Google can list it: `games/guess-the-number/`, `games/guess-the-code/`, `games/guess-the-word/`, `games/hangman/`.
  Each has its own search title, description, "How to play" text and hidden game info (schema.org).
- These pages and `pages/gaming-corner/index.html` are **built** from `tools/gaming-template.html` by `tools/build-game-pages.py`.
  If you change the Gaming Corner page, edit the template and run `python tools/build-game-pages.py` (or ask Claude to).
  The titles, descriptions and How-to-play texts live at the top of that script.
- Every main page (home, Pandalion AI, Parcel House, Render Room, Gaming Corner and the 4 games) has its own search title,
  description, canonical address, share preview (Pandalion banner) and schema.org info. `assets/img/logo-512.png` is the logo Google uses.
- `sitemap.xml` lists every page and `robots.txt` points Google to it. Add new pages to the sitemap when you make them.
- After uploading: add pandalion.in to **Google Search Console** and submit `https://pandalion.in/sitemap.xml`.


## Log in, sign up & game scores (your pl_login table)

Files: `js/auth.js` (popup + `window.PandalionAuth`), `supabase/pl-login-auth.sql`, score code at the end of `js/gaming-corner.js`.

- Accounts are rows in your Supabase table **pl_login**. The website can NOT read that table (it's locked); it only calls these functions: `pl_signup`, `pl_signin` (username or email), `pl_session_user`, `pl_signout`, `pl_record_game`, `pl_get_stats`.
- Passwords are stored scrambled (bcrypt). Old plain-text passwords keep working and are scrambled automatically at that person's next log in.
- Tables: **pl_login** (logins only, nothing added), **pl_games** (gamekey, label: 1 Guess the Number, 2 Lion's Secret Code, 3 Guess the Word, 4 Hangman) and **pl_gamescore** (gamescorekey, loginkey → pl_login, game → pl_games.gamekey, player_wins, computer_wins, updated_at; one row per player per game). The SQL creates pl_games / pl_gamescore if missing and keeps them if you made them.
- The game numbers are also in `js/auth.js` (GAMES list). If you change a gamekey in pl_games, change it there too.
- Who's logged in: a signed ticket (loginkey + expiry + signature made from their scrambled password), kept in the browser's localStorage as `pandalion.session`, valid 60 days. Changing a user's password logs them out everywhere.
- Scores show on the result screen, the Gaming Corner scoreboard and in "Your den".
- Sign up asks for: username, given name, surname, email, password. New rows get revision 1, created and lastupdated = now.
- One-time setup: Supabase → SQL Editor → New query → paste `supabase/pl-login-auth.sql` → Run. (It also removes any old read policies on pl_login, so nothing else can read it with the public key.)
- Any element with `data-auth-open="login"` or `"signup"` opens the popup. Pages using it load supabase-js, then `js/auth.js`.

## Play Together (online 2-player rooms)

Files: `pages/play-together/index.html`, `js/multiplayer.js`, `css/multiplayer.css`. Linked from the Gaming Corner menu card, the header nav on game pages, "Play online with a friend" on each game, and the home footer.

- Make a room (pick a game; Guess the Number also picks the range) → share the 5-character code or the `?room=CODE` link → the friend joins. **The room maker plays second.**
- Each player hides a secret for the other, then turns alternate. Rules: Number = higher/lower, no chance limit. Code = 4 digits, green/yellow/red. Word = ask one letter (green/red) or guess the word (wrong words red). Hangman = 6 balloons each, wrong letter pops yours, both out = both lose (if one is out, the other keeps going).
- Runs on **Supabase Realtime** broadcast + presence, channel `pl-room-<CODE>`. No tables, no SQL. Secrets never leave the owner's device: guesses are checked on the owner's side and only the answer is sent back; both secrets are shown at the end.
- Only 2 players per room (a third is told it's full). If someone leaves or refreshes, the other sees "left the room".
- Multiplayer games do NOT count in the scoreboard.
- Supabase setting: Realtime must allow public channels (Project Settings → Realtime → leave "Allow public access" / public channels ON, which is the default).
