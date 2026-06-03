# Claude Hebrew BiDi Fix

> תוסף כרום מינימלי שמתקן את תצוגת הטקסט המעורב עברית-אנגלית ב-claude.ai.
> A minimal Chrome extension that fixes mixed Hebrew-English text rendering on claude.ai.

---

## לפני / אחרי — Before / After

| לפני (Before) | אחרי (After) |
|:---:|:---:|
| ![Before — broken mixed text](docs/screenshots/before.png) | ![After — fixed mixed text](docs/screenshots/after.png) |
| מונחים אנגליים קופצים למקום הלא נכון, נתיבים וסוגריים מתבלגנים | טקסט מעורב נקרא נכון, נתיבים ומונחים במקום ההגיוני |

---

## עברית 🇮🇱

### הבעיה

ב-claude.ai, כשמערבבים עברית ואנגלית באותה שורה — למשל "אני משתמש ב-Python ו-FastAPI" — סדר התווים נשבר ויוצא ג'יבריש לא קריא. הסיבה היא ש-CSS של האפליקציה כופה כיוון אחד על כל הפסקה, במקום לתת לדפדפן לזהות כיוון לפי התו ה"חזק" הראשון.

### הפתרון

זריקת CSS אחד שמפעיל `unicode-bidi: plaintext` על פסקאות הודעות, תשובות, ושדה הקלט. הדפדפן קובע כיוון לכל פסקה בנפרד, לפי התו הראשון. בלוקי קוד נשארים LTR לחלוטין.

### התקנה

#### אפשרות א' — מחנות כרום (מומלץ, כשיעלה)

> _בקרוב — עדיין לא פורסם._

#### אפשרות ב' — התקנה ידנית (כרגע)

1. הורד את הריפו כ-ZIP או clone:
   ```
   git clone https://github.com/Phillipei/claude-hebrew-bidi.git
   ```
2. פתח את כרום בכתובת:
   ```
   chrome://extensions
   ```
3. הפעל **Developer mode** בפינה הימנית העליונה.
4. לחץ **Load unpacked** ובחר את התיקייה של הפרויקט.
5. פתח את claude.ai — צריך לעבוד מיד.

### איך לבדוק שזה עובד

תכתוב לקלוד הודעה כמו:

```
אני עובד עם Python ו-FastAPI על Linux
```

לפני התיקון: הסדר נשבר ליד `Python` ו-`FastAPI`.
אחרי התיקון: הכל נקרא משמאל-לימין כצפוי.

### מה לא נתמך עדיין

- אתרים אחרים (ChatGPT, Gemini) — מתוכנן לגרסה עתידית אם תהיה דרישה.
- אפליקציית הדסקטופ של קלוד (Electron) — מתוכנן לגרסה עתידית.
- הגדרות / כיבוי לפי דומיין.
- שורות עם תווי BiDi מוטמעים (LRM/RLM) שהמודל מחזיר בעצמו — זו בעיית תוכן, לא תצוגה.
- סימנים ניטרליים כמו חיצים (`→`) בתוך טקסט מעורב עלולים להופיע בכיוון הפוך — מקרה קצה ידוע של אלגוריתם ה-BiDi.

### תרומה

PR-ים מתקבלים בברכה. במיוחד:
- selectors עדכניים אם claude.ai משנה את ה-DOM.
- בדיקה על דומיינים נוספים.
- אייקון יותר יפה.

### רישיון

MIT. ראה `LICENSE`.

---

## English 🇬🇧

### The problem

On claude.ai, mixed Hebrew-English lines (like "אני משתמש ב-Python ו-FastAPI") render in broken character order. The app's CSS forces a single paragraph direction instead of letting the browser detect direction per paragraph from the first strong character.

### The fix

A single CSS injection that applies `unicode-bidi: plaintext` to message paragraphs, assistant responses, and the composer input. The browser resolves direction per paragraph. Code blocks stay strict LTR.

### Install

#### Option A — Chrome Web Store (recommended, once published)

> _Coming soon — not yet published._

#### Option B — Manual install (current)

1. Clone or download the repo:
   ```
   git clone https://github.com/Phillipei/claude-hebrew-bidi.git
   ```
2. In Chrome, go to `chrome://extensions`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the project folder.
5. Open claude.ai — should work immediately.

### Test it

Send Claude this message:

```
אני עובד עם Python ו-FastAPI על Linux
```

Before: order breaks around `Python` and `FastAPI`.
After: reads correctly.

### Not supported yet

- Other LLM sites (ChatGPT, Gemini) — planned for a future version if there's demand.
- Claude desktop app (Electron) — planned for a future version.
- Per-domain toggle or settings UI.
- Lines with embedded BiDi control characters returned by the model — that's a content issue, not a display issue.
- Neutral characters such as arrows (`→`) inside mixed text may appear reversed — a known BiDi-algorithm edge case.

### Contributing

PRs welcome. Especially:
- Updated selectors if claude.ai changes its DOM.
- Coverage for other sites.
- A nicer icon.

### License

MIT. See `LICENSE`.
