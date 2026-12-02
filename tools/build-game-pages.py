"""
Builds the Gaming Corner pages from tools/gaming-template.html:
  pages/gaming-corner/index.html   (all games menu)
  games/<game>/index.html          (one page per game, so Google can list each game on its own)
Run:  python tools/build-game-pages.py
"""
import json, os, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://pandalion.in"
IMAGE = SITE + "/assets/img/email/header.png"
TEMPLATE = open(os.path.join(ROOT, "tools", "gaming-template.html"), encoding="utf-8").read()

GAMES = [
  {
    "key": "number", "slug": "guess-the-number", "name": "Guess the Number",
    "title": "Guess the Number Game: Free Online Number Guessing Game | Pandalion",
    "desc": "Play Guess the Number free online. Pick any range, find the panda's secret number and get higher or lower hints from the lion. A fun number game for kids and adults, no sign-up.",
    "genre": ["Puzzle", "Number game", "Educational"],
    "how": [
      "Choose a range, like 1 to 100 (whole numbers only).",
      "Press Start. The panda secretly picks a number in that range.",
      "Type your guess with the keypad. The lion says <b>Higher ⬆️</b> or <b>Lower ⬇️</b>.",
      "Find the number before your chances run out to win. Every guess is listed in the side note."
    ],
    "tip": "Always guess the middle of what's left. From 1 to 100 you can always win in 7 guesses!",
    "faq": [
      ("Is Guess the Number free?", "Yes. It's completely free, works in any browser on phone or computer, and needs no sign-up or download."),
      ("How many chances do I get?", "It depends on your range. Pandalion gives you enough chances to win with smart guessing, plus one spare. For 1 to 100 that's 8 chances."),
      ("Is it good for kids?", "Yes! It's a gentle way to practise numbers, comparing bigger and smaller, and simple strategy.")
    ]
  },
  {
    "key": "code", "slug": "guess-the-code", "name": "Lion's Secret Code",
    "title": "Guess the 4-Digit Number: Free Code Breaker Game | Pandalion",
    "desc": "Crack the lion's secret 4-digit code in this free number guessing game. Green means right spot, yellow means wrong spot, red means not in the code. Like Wordle with numbers.",
    "genre": ["Puzzle", "Number game", "Logic"],
    "how": [
      "The lion thinks of a secret 4-digit code from 0000 to 9999. Digits can repeat.",
      "Type a 4-digit guess and press Check.",
      "Each digit turns <b style='color:#3f8f43'>green</b> (right digit, right spot), <b style='color:#a77c00'>yellow</b> (in the code, wrong spot) or <b style='color:#c94f4f'>red</b> (not in the code).",
      "Use the clues to crack the code within 10 tries."
    ],
    "tip": "Start with 4 different digits, like 1234 and then 5678, to quickly find out which digits are in the code.",
    "faq": [
      ("Is this like Wordle?", "Yes, it's a number version of Wordle: the same green, yellow and red clues, but with a 4-digit code instead of a word."),
      ("Can the code have repeated digits?", "Yes. Codes like 4598 or 0090 are both possible, so think about repeats too."),
      ("Is it free to play?", "Yes, completely free, with no sign-up or download.")
    ]
  },
  {
    "key": "word", "slug": "guess-the-word", "name": "Guess the Word",
    "title": "Guess the Word Game: Free Online Word Guessing Game | Pandalion",
    "desc": "Play Guess the Word free online. The lion hides a secret word, and colour clues show which letters are right. Use a hint to see how many letters it has. A cosy word game for all ages.",
    "genre": ["Word game", "Puzzle", "Educational"],
    "how": [
      "The lion hides a secret word. Its length is a secret too.",
      "Type any word and press Enter.",
      "Letters turn <b style='color:#3f8f43'>green</b> (right spot), <b style='color:#a77c00'>yellow</b> (in the word, wrong spot) or <b style='color:#c94f4f'>red</b> (not in the word).",
      "Stuck? Press <b>💡 Hint</b> to see how many letters the word has. Find it within 12 tries."
    ],
    "tip": "Start with words full of common letters like A, E, R, S and T.",
    "faq": [
      ("What kind of words are there?", "Friendly everyday words: animals, food, nature and fun things, from 3 to 9 letters long."),
      ("Is it like Wordle?", "It uses Wordle-style colour clues, but the word can be any length, and you can ask for a hint."),
      ("Is Guess the Word free?", "Yes, it's free to play in any browser, with no sign-up.")
    ]
  },
  {
    "key": "hang", "slug": "hangman", "name": "Hangman",
    "title": "Hangman Game: Play Free Online Hangman for Kids | Pandalion",
    "desc": "Play Hangman free online, the kid-friendly way! Guess the word letter by letter. Every wrong letter pops one of the panda's balloons. Save the panda before they all pop.",
    "genre": ["Word game", "Puzzle", "Educational"],
    "how": [
      "The lion picks a secret word, shown as blanks.",
      "Guess one letter at a time with the keyboard.",
      "Right letters fill in the blanks. Every wrong letter pops one of the panda's 6 balloons 🎈.",
      "Find the whole word before all the balloons pop!"
    ],
    "tip": "Try the vowels first (A, E, I, O, U), then common letters like R, S, T and N.",
    "faq": [
      ("Is this Hangman game kid-friendly?", "Yes! Instead of a hanging figure, the panda floats with balloons, and he lands safely on the grass if you lose."),
      ("How many wrong guesses do I get?", "Six: one for each balloon."),
      ("Is it free?", "Yes, free to play on any phone or computer, with no sign-up or download.")
    ]
  },
]

def esc(s):
    return html.escape(s, quote=True)

def head(title, desc, url, ld):
    return f'''<link rel="canonical" href="{url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Pandalion">
  <meta property="og:title" content="{esc(title)}">
  <meta property="og:description" content="{esc(desc)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{IMAGE}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{esc(title)}">
  <meta name="twitter:description" content="{esc(desc)}">
  <meta name="twitter:image" content="{IMAGE}">
  <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>'''

def more_games(current):
    links = "".join(f'<a href="../../games/{g["slug"]}/index.html">{esc(g["name"])}</a>' for g in GAMES if g["key"] != current)
    return f'<p class="more-games">🎮 More free games: {links}</p>'

def game_body(g):
    steps = "".join(f"<li>{s}</li>" for s in g["how"])
    faq = "".join(f"<h3>{esc(q)}</h3><p>{esc(a)}</p>" for q, a in g["faq"])
    return f'''<section class="seo-info" aria-labelledby="howto">
    <h2 id="howto">How to play {esc(g["name"])}</h2>
    <ol>{steps}</ol>
    <p class="tip">💡 <b>Tip:</b> {esc(g["tip"])}</p>
    <h2>Questions</h2>
    {faq}
    {more_games(g["key"])}
  </section>'''

def hub_body():
    items = "".join(f'<li><a href="../../games/{g["slug"]}/index.html"><b>{esc(g["name"])}</b></a>: {esc(g["desc"].split(". ")[0])}.</li>' for g in GAMES)
    return f'''<section class="seo-info">
    <h2>Free online games from the Pandalion village</h2>
    <p>The Pandalion Gaming Corner has cosy little brain games for kids and grown-ups. They're free, they work on phones and computers, and there's nothing to download or sign up for.</p>
    <ul>{items}</ul>
  </section>'''

def build_page(path, title, desc, url, ld, body, game_key=None):
    s = TEMPLATE
    s = s.replace('''  <meta name="description" content="Play free online games at Pandalion: Guess the Number, a 4-digit code breaker, Guess the Word and Hangman. Cute, kid-friendly brain games with a panda and a lion. No sign-up.">
  <title>Free Online Games: Guess the Number, Hangman &amp; Word Games | Pandalion</title>''',
                  f'''  <meta name="description" content="{esc(desc)}">
  <title>{esc(title)}</title>''')
    s = s.replace("<!--SEO-HEAD-->", head(title, desc, url, ld))
    s = s.replace("  <!--SEO-BODY-->", "  " + body)
    if game_key:
        s = s.replace('<body class="game-page">', f'<body class="game-page" data-game="{game_key}">')
        # the nav link points back to the games menu
        s = s.replace('<a class="active" href="index.html">🎮 Gaming Corner</a>', '<a class="active" href="../../pages/gaming-corner/index.html">🎮 Gaming Corner</a>')
        s = s.replace('<a href="index.html">Gaming Corner</a>', '<a href="../../pages/gaming-corner/index.html">Gaming Corner</a>')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8").write(s)
    print("built", os.path.relpath(path, ROOT))

publisher = {"@type": "Organization", "name": "Pandalion", "url": SITE}
for g in GAMES:
    url = f"{SITE}/games/{g['slug']}/"
    ld = [{
        "@context": "https://schema.org", "@type": "VideoGame", "name": g["name"], "url": url,
        "description": g["desc"], "genre": g["genre"], "gamePlatform": "Web browser",
        "applicationCategory": "Game", "operatingSystem": "Any", "inLanguage": "en",
        "isAccessibleForFree": True, "image": IMAGE, "publisher": publisher,
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "INR"}
    }, {
        "@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Pandalion", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Gaming Corner", "item": SITE + "/pages/gaming-corner/"},
            {"@type": "ListItem", "position": 3, "name": g["name"], "item": url}]
    }]
    build_page(os.path.join(ROOT, "games", g["slug"], "index.html"), g["title"], g["desc"], url, ld, game_body(g), g["key"])

hub_url = SITE + "/pages/gaming-corner/"
hub_ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Pandalion Gaming Corner", "url": hub_url,
          "description": "Free online games: Guess the Number, a 4-digit code breaker, Guess the Word and Hangman.",
          "hasPart": [{"@type": "VideoGame", "name": g["name"], "url": f"{SITE}/games/{g['slug']}/"} for g in GAMES],
          "publisher": publisher}
build_page(os.path.join(ROOT, "pages", "gaming-corner", "index.html"),
           "Free Online Games: Guess the Number, Hangman & Word Games | Pandalion",
           "Play free online games at Pandalion: Guess the Number, a 4-digit code breaker, Guess the Word and Hangman. Cute, kid-friendly brain games with a panda and a lion. No sign-up.",
           hub_url, hub_ld, hub_body())
