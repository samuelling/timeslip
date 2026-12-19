# nytimes.com, 1996 to 2026: a study in how web pages changed

The era dial in Timeslip is tuned against one long-lived site. These are measurements taken from the
Internet Archive's captures of the nytimes.com front page, one per year where a capture loaded, on 18 Dec 2026.
Each row is a count over the archived HTML as served (before any script runs).

| Capture | HTML | `<table>` | `<font>` | `<div>` | `<img>` | `<script>` | Semantic tags | Notes |
|---|---|---|---|---|---|---|---|---|
| Nov 1996 | 2 KB | 0 | 0 | 0 | 2 | 0 | 0 | The whole front page is one clickable image about 575 px wide, plus 25 words of text and 6 links. Offers a "Low Graphics" version and asks you to widen your window to a ruler line. |
| 1997 | 2 KB | 0 | 0 | 0 | 4 | 1 | 0 | Same idea, 10 links. |
| Dec 1998 | 24 KB | 13 | 62 | 0 | 21 | 1 | 0 | First redesign (30 Nov 1998). Real HTML text in a 582 px table, a left column of section buttons, 20 image-map areas, Times body text, navy links. |
| 1999 | 26 KB | 12 | 87 | 0 | 21 | 1 | 0 | Same layout. |
| Nov 2000 | 58 KB | 19 | 173 | 1 | 59 | 2 | 0 | Widens to 764 px. Verdana and Arial arrive beside Times. 179 links. |
| Aug 2001 | 57 KB | 16 | 190 | 1 | 129 | 3 | 0 | Peak `<font>` use. 768 px. |
| Jun 2002 | 61 KB | 20 | 148 | 1 | 148 | 3 | 0 | Three columns: section list, headlines, boxed modules with header bars. 101 of the images are invisible spacer GIFs holding the layout together. Arial 11 px for navigation, Times 13 and 16 px for news. First doctype (HTML 4.0 Transitional). |
| 2003 | 74 KB | 25 | 149 | 1 | 205 | 2 | 0 | Peak tables and images. |
| 2004 | 62 KB | 24 | 88 | 1 | 133 | 5 | 0 | |
| Aug 2005 | 73 KB | 19 | 99 | 39 | 128 | 11 | 0 | Divs start to appear; 3 iframes. |
| Jun 2006 | 87 KB | 11 | 1 | 159 | 60 | 20 | 0 | The April 2006 redesign: layout moves from tables to CSS. `<font>` drops from 99 to 1 in a year; scripts double. |
| 2007 | 97 KB | 9 | 1 | 164 | 68 | 25 | 0 | |
| 2008 | 107 KB | 5 | 0 | 176 | 53 | 30 | 0 | |
| 2009 | 113 KB | 2 | 0 | 280 | 48 | 38 | 0 | Peak script tags of the pre-app era. |
| 2010 | 109 KB | 3 | 0 | 260 | 54 | 19 | 0 | |
| 2011 | 108 KB | 2 | 0 | 279 | 48 | 18 | 0 | Still HTML 4.01 Transitional. |
| Mar 2012 | 114 KB | 3 | 0 | 278 | 68 | 18 | 0 | |
| Aug 2013 | 171 KB | 2 | 0 | 267 | 65 | 23 | 2 | HTML5 doctype and a custom web font (nyt-franklin). |
| Jun 2014 | 311 KB | 2 | 0 | 282 | 63 | 27 | 2 | First media query in the page's own styles. |
| Jun 2016 | 173 KB | 0 | 0 | 285 | 55 | 20 | 202 | Tables gone. Semantic elements (article, section, nav) everywhere. |
| Jun 2018 | 247 KB | 0 | 0 | 344 | 64 | 29 | 208 | |
| Jun 2020 | 1,496 KB | 0 | 0 | 279 | 3 | 20 | 62 | Responsive: viewport tag and 168 media queries. The HTML is mostly application state for scripts; only 3 `<img>` tags are in the markup because pictures are added by script. |
| Jun 2022 | 2,461 KB | 10 | 0 | 856 | 85 | 37 | 136 | 231 media queries; 75 responsive image sets. |
| Jun 2024 | 798 KB | 0 | 0 | 1,366 | 117 | 28 | 138 | Dark-mode styles and inline video. |
| Jun 2026 | 136 KB | 0 | 0 | 16 | 0 | 14 | 6 | The capture is a near-empty shell with 22 links. Most likely the site served the archive's crawler a gate rather than the page, so treat this row as "what a machine was shown", not what readers saw. |

## What the numbers say

1. **A picture of a newspaper (1996 to 1997).** The first front page was not really a web page. It was an image you clicked on.
2. **Tables and `<font>` (1998 to 2005).** Layout was done with nested tables, invisible spacer images and a `<font>` tag around every run of text. Width grew from 582 px to 768 px as monitors did.
3. **The CSS switch (2006).** In one redesign `<font>` went from 99 to 1 and `<div>` from 39 to 159. The page looks similar to a reader; underneath it is a different technology.
4. **Scripts and semantics (2007 to 2018).** Script tags climb, tables disappear by 2016, and HTML5 elements arrive in bulk.
5. **The page becomes an app (2020 on).** The HTML balloons to megabytes of data for scripts to render, layout is driven by hundreds of media queries, and the markup no longer describes what you see.
6. **The page as something machines negotiate over (2026).** The archive's own crawler gets a shell. This is the trend the two future eras on the dial extrapolate.

## How the dial uses this

| Era on the dial | Borrowed from the study |
|---|---|
| 1996 Early commercial web | Narrow fixed width, a "text only" link, the widen-your-window ruler |
| 1999 GeoCities | Table borders, section-button sidebar |
| 2002 Portal | 768 px, three columns, Arial 11 px navigation, Times headlines, navy underlined links, boxed modules with header bars |
| 2009 Web 2.0 | CSS layout, sans-serif UI, "most popular" style modules |
| 2014 Flat | Web fonts, white space, hidden navigation |
| 2030 and 2040 | The 2020 to 2026 trend: pages written for software first |

## Method and limits

- Counts come from parsing each capture's original HTML in a browser. Elements that scripts add later are not counted, which is why image counts fall after 2018.
- One capture per year, taken near mid-June when available. The archive was rate-limiting during collection, so some years use a nearby date and three visual checks (1996, 1998, 2002) were done by eye; later looks rely on the counts and on published accounts.
- Redesign dates: launch 22 Jan 1996, first redesign 30 Nov 1998, third redesign 3 Apr 2006, responsive homepage 2018.

Sources: Internet Archive Wayback Machine captures of nytimes.com; Version Museum, "History of the New York Times Website"; Enwoven, "A History of NYTimes.com"; Wikipedia, "Online platforms of The New York Times".
