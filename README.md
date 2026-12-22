# Timeslip

(Formerly called Delorean.)

Put an era dial on any web page and turn it. The page keeps its own words, links and pictures; everything else changes decade. It runs live in your browser with no server, no AI and no dependencies.

It is free, and comes as a **[Safari extension for iPhone and iPad](https://apps.apple.com/app/timeslip-web-time-machine/id6849721629)** on the App Store, a **[Chrome extension](https://chromewebstore.google.com/detail/mbbfknnbkpfamiineiebiigggeboenfa)** (one toolbar button, works everywhere) and a **bookmarklet**. All run the same script.

| Stop | Era | Styles (the first is the all-purpose one) |
|---|---|---|
| 1934 | Before computers | Card index (the Mundaneum, 1934) · Memex desk (after Vannevar Bush, 1945) |
| 1969 | The page by wire | Teletype printout · Line-printer listing |
| 1973 | PLATO | PLATO lesson · Notes file |
| 1985 | Before the web | ANSI bulletin board · Phosphor terminal · Teletext · Online service |
| 1993 | The first web | Grey browser page · Gopher menu · Text-mode browser · Dial-up service with pictures |
| 1996 | The web goes public | Company brochure · Textured home page · Frames site · Webzine · Online service window |
| 1999 | Personal home pages | Deep Space · Parchment · Hot Pink Argyle · Matrix Green · Sky and Clouds · Disco Checker |
| 2000 | The phone web | Mono phone |
| 2002 | The dot-com web | News portal · Online store · Web directory · Skip-intro company site · Message board |
| 2006 | Profiles and blogs | Decorated profile · Default profile · Weblog · Video-sharing site |
| 2009 | Web 2.0 | Glossy start-up · Social news · Microblog · Wiki article · Dark showroom |
| 2011 | Skeuomorphism | Linen and leather · Yellow notepad · Wooden shelves |
| 2014 | Flat design | Landing page · Paper cards · Long read · Start-screen tiles |
| 2020 | The consent era | Everything at once: the page as it is, under a cookie banner, an app prompt, a newsletter, a notifications request, a chat bubble, a following video and a paywall |
| NOW | The present | The page as shipped |
| 2030 | The answer page | Briefing · Conversation · Voice · Spatial panes |
| 2040 | The agent web | Agent receipt · Agent-to-agent log · Machine-readable page · One-line notice |
| 2126 | After the page | Overhead · Remembered · Weather · One mark |

The stops from 1996 on were tuned against a study of one long-lived site: [nytimes.com from 1996 to 2026](docs/nytimes-study.md).

### Styles, and matching them to the site

No year had one look. Each stop has several styles, and the one a site opens with depends on what kind of site it seems to be. The page is sorted into one of nine kinds (news, reference, code, shopping, social, media, personal, company, web app) from its address, what its metadata says it is, and its shape: how many headings, links, prices, code blocks, form fields. A news site lands on teletext in 1985 and a news portal in 2002; a code repository gets a green terminal, a frames site and a wiki. A site that gives no clue gets one of the all-purpose styles, the same one each visit. Some styles also borrow the site's own accent colour.

Press **↻** on the dial (or `\`) for the next style. The choice is remembered for that site and era. The options page can switch matching off in favour of a random style.

### The three guesses

The future stops are extrapolations, built by rule from the page's own headings, links and buttons. No AI is involved.

- **2030**: you stop reading the page. Something reads it and briefs you, as cards, a conversation, a voice, or panes hung in a room. The page is a footnote.
- **2040**: pages are written for software. Your agent goes instead of you, and what reaches you is a receipt, a transcript, the raw data, or a single line. The page is shown to a person only on request.
- **2126**: there is no page, no site, and probably no screen. What a publisher has to say reaches you as something overhead, as something you find you already know, as the weather of a place, or as one mark handed over whole. A 2026 screen can only draw a picture of that, so each form is a drawing made from the page's headings. **As words** brings the page back.

## Using it

Press the toolbar button (or `Alt+Shift+G`). A small dial appears at the bottom of the page:

- **◀ ▶**, or the `[` and `]` keys: one era earlier or later. The dots jump straight to an era.
- **↻ style name**, or the `\` key: the next style for this era.
- **♪**: play or stop that era's music. Nothing plays until you ask.
- **Real 1999 ↗**: opens the Internet Archive's actual capture of this page for that year.
- **Never here**: exempt this site from live mode (extension only).
- **✕**: back to the present. Pressing the toolbar button again does the same.

The page is restored exactly as it was.

## Chrome extension

Free on the [Chrome Web Store](https://chromewebstore.google.com/detail/mbbfknnbkpfamiineiebiigggeboenfa). To load it by hand instead: the extension lives in `extension/`; `dist/timeslip-extension.zip` is the same folder zipped.

1. Open `chrome://extensions` and switch on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder (or the unzipped download).
3. Pin **Timeslip**, open any site, and click the orange **T**.

Right-click the button and choose **Options** for the starting era, how styles are chosen, the extras, and **live mode**, which applies the filter to every page as you browse.

- A click grants the extension access to that one tab (`activeTab`). It asks for nothing else up front.
- Once it is on in a tab, the pages you click through to are dressed too, until you switch it off. Chrome only allows that within the site where you clicked the button; **On other sites too** in the options asks for access to every site so it can follow you across sites.
- Live mode needs access to every site, so Chrome asks when you switch it on, and the extension hands the permission back when you switch it off.
- Live mode skips sign-in pages (any page with a password field) and the sites on the exceptions list, which starts with mail, calendar, documents and claude.ai.
- In live mode the page is held blank until the filter is on, so the modern version never flashes up. If anything goes wrong it is shown after four seconds regardless.
- The visitor counter and the guestbook are real but local: they are stored on your computer, per site.
- Chrome's own pages (`chrome://`, the Web Store) cannot be changed; the button shows `n/a` there.

## Safari (Mac, iPhone, iPad)

Free on the [App Store](https://apps.apple.com/app/timeslip-web-time-machine/id6849721629) for iPhone and iPad (iOS 17 or later). The Mac version is awaiting App Review.

The same extension runs in Safari through Apple's converter. See [safari/README.md](safari/README.md).

## Bookmarklet

Open `index.html`, drag the **Timeslip** button to your bookmarks bar, then click it on any site. Sites with a strict Content Security Policy (GitHub, some banks) block bookmarklets; use the extension there.

## How it works

`src/` holds the script in numbered parts, which `build.js` joins into one file.

1. **Read the page first** (`00-core.js`). Before any restyling, note what the page is hiding (closed menus, dialogs, off-screen drawers), which elements use flex or grid, which images are real pictures, and what its navigation, headings and buttons are. Overlays pinned to the window, empty ad slots and icon-only buttons are set aside.
2. **Strip and flatten** (`30-engine.js`). One shared stylesheet removes modern styling and stacks the layout. The styles sit in cascade layers and are all `!important`, which makes them beat the page's own CSS, including its `!important` utility classes, whatever their specificity.
3. **Dress for the era** (`51-era-1985.js` to `61-era-2126.js`). Each era holds several styles. A style is a block of CSS plus a function that builds its furniture (masthead, sidebar, footer) from the page's own navigation, and a list of the kinds of site it suits. The engine scores the styles against the kind of page and opens the best one.
4. **Keep up** (`90-main.js`). When the page adds content later, the new parts are read with the page's own layout briefly back in force.

The far-future scenes are drawn on one full-window canvas. The animated pixel art (`10-sprites.js`) is drawn on small canvases, and the music and modem sounds (`20-audio.js`) are synthesized, so there are no image or sound files to load. Pictures get their 216-color look from an SVG dithering filter.

## Build and test

```
npm install                       # only needed for terser (minifier)
node build.js                     # wayback.js, dist/, index.html, extension/wayback.js
pip install playwright pillow     # then: playwright install chromium
python3 tools/test/run.py "$PWD" /tmp/shots                       # the extension, end to end
python3 tools/test/styles.py "$PWD" /tmp/shots "$PWD/tools/test/news.html" # a screenshot of every style of every era
python3 tools/test/styles.py "$PWD" /tmp/shots https://example.com flat,after # or of some eras, on a live site
```

`tools/test/news.html` is a stand-in for a modern news front page, built from the things that trip a restyler. The end-to-end test loads the extension into Chromium; its copy of the manifest holds site permission up front, because a script cannot perform the toolbar click that grants `activeTab`.

## Known limits

- Self-contained widgets (shadow DOM) keep their modern look.
- Flattening is blunt. Carousels become lists, and page-level app interfaces (mail, maps, editors) are not worth trying.
- The dithering filter costs some scrolling speed on pages with many large pictures.

## Ideas

- A page with its own address bar that shows any site through the dial, for phones
- More stops and styles: a 2004 photo-sharing site, a 1997 push channel, Talkomatic chat for 1973
