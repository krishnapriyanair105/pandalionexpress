/* =========================================================
   PANDALION CONFIG — the only file you need to edit.
   ========================================================= */
window.PANDALION_CONFIG = {
  // Your Supabase project (already used by the Suggest Box).
  supabaseUrl: "https://oeriuexkhrwzblfkozss.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9lcml1ZXhraHJ3emJsZmtvenNzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQyNjAwNjQsImV4cCI6MjA3OTgzNjA2NH0.850b53ovl1lk9iXSmgV9PJmprzsCLipIqrw03kQ2cOc",

  // ---------------- Suggest Box ----------------
  // Every note is saved in Supabase (pl_suggestions) AND emailed to pandalionindia@gmail.com.
  // To send the emails FROM hellopandalion@gmail.com: set up google-apps-script/suggestion-mailer.gs
  // (steps in README.md) and paste its Web app URL here, like "https://script.google.com/macros/s/…/exec".
  suggestionMailUrl: "https://script.google.com/macros/s/AKfycbyBhydW5sGF6tmJTqK91vZ4WBwdrR3q5Xi_Rh6ZcALVTlPVI6sVa8OEUt0t5CPWHUY2zw/exec",
  // Backup while suggestionMailUrl is empty: FormSubmit sends from its own address to this inbox.
  // (The first note sends an "Activate Form" email there: click Activate once.)
  suggestionEmailTo: "pandalionindia@gmail.com",

  // ---------------- Pandalion AI (chat) ----------------
  // RECOMMENDED (free). Leave "" to use the keyless free tier (text only, 1 message / 30 s, pictures may be refused).
  // With a free key you get: faster chat, photo understanding on the Free cloud engine,
  // and reliable 🎨 pictures (also the first frame of free videos), with no "403 Forbidden".
  //   1. sign in free at https://enter.pollinations.ai
  //   2. create a PUBLISHABLE key (starts with "pk_"), never paste an "sk_" secret key here
  //   3. paste it below
  pollinationsKey: "",
  // Model used when a key is set (must support images for photo questions).
  pollinationsModel: "openai",

  // ---------------- Pandalion AI: what's shown on the page ----------------
  // The features below stay in the code; these switches only show or hide them.
  aiShowModeRow: false,                         // true = show the Chat / Image / Video / Search / Think buttons
  aiHiddenStarters: ["roast", "video", "rate"], // cards to hide: "news", "roast", "video", "think", "draw", "rate"
  aiPlaceholder: "Ask Pandalion anything… 🐼🦁",  // text inside the empty message box

  // ---------------- Pandalion AI: Grok-style extras ----------------
  // 🌐 Search: true = real live web search through Puter (Perplexity Sonar, each visitor's free Puter account).
  //           false = only the free no-sign-in sources (Wikipedia, DuckDuckGo, GDELT news).
  searchWithPuter: true,
  searchModel: "perplexity/sonar",

  // 🎬 Video: real AI video through Puter (each visitor's free Puter credit, never your money).
  //   Default is PixVerse V5. Other ids: "pixverse/pixverse-v6", "pixverse/pixverse-v5.6", "google/veo-3.1-lite", "openai/sora-2", "wan-ai/wan2.7-t2v"…
  videoModel: "pixverse/pixverse-v5",
  imageToVideoModel: "pixverse/pixverse-v5",   // used when the video starts from a photo
  videoSeconds: 5,
  // Skip PixVerse (no Puter "Low Balance" popup) when the visitor has less Puter credit than this, in US dollars.
  minVideoCreditUSD: 0.5,
  // 🆓 Free AI video: Hugging Face "Spaces" running Wan 2.2 image-to-video (tried in order).
  freeVideoSpaces: ["zerogpu-aoti/wan2-2-fp8da-aoti-faster", "r3gm/wan2-2-fp8da-aoti-preview2", "dream2589632147/Dream-wan2-2-faster-Pro", "zerogpu-aoti/wan2-2-fp8da-aoti"],
  // Backup picture painter if Pollinations is busy (Hugging Face FLUX, free).
  freeImageSpaces: ["black-forest-labs/FLUX.1-schnell"],
  // Free photo editor (change outfits, styles, backgrounds) on Hugging Face.
  freeEditSpaces: ["black-forest-labs/FLUX.1-Kontext-Dev"],
  // true = Puter returns a free sample clip (for testing the page without using credit)
  videoTestMode: false
};
