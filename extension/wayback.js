/*!
 * Timeslip. Turn the era dial on any web page: 1985 BBS, 1993, 1996, 1999 GeoCities, 2002,
 * 2006, 2009, 2014, now, and two guesses at 2030 and 2040.
 * No servers, no AI, no dependencies. Runs as a Chrome extension or a bookmarklet.
 * Running it a second time on the same page undoes it. Source: src/ (this file is generated).
 */
(function () {
// ===== 00-core.js =====
// ---- Core: toggle, helpers, storage, and reading the page before touching it --------------------
// build.js wraps all src/NN-*.js files, in order, in one function. Everything here is local to it.

var KEY = '__waybackFilter';
var w = window, doc = document, root = doc.documentElement;

// Running the filter a second time turns it off.
if (w[KEY]) { w[KEY].off(); w[KEY] = null; return; }
if (!doc.body) return;

var O = w.__waybackOptions || {};
var cleanups = [];        // undone when the filter is switched off
var eraCleanups = [];     // undone every time the era changes

function el(tag, cls, html) {
  var e = doc.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; } return h; }
function clip(s, n) { s = String(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '\u2026' : s; }

// ---- Storage: the extension's own store when there is one, else this site's localStorage --------
var ext = null;
try { if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.storage) ext = chrome; } catch (e) {}
function sget(key, def, cb) {
  if (ext) {
    try { ext.storage.local.get([key], function (r) { cb(r && r[key] !== undefined ? r[key] : def); }); return; } catch (e) {}
  }
  try { var v = w.localStorage.getItem('wbf:' + key); cb(v == null ? def : JSON.parse(v)); } catch (e2) { cb(def); }
}
function sset(key, val) {
  if (ext) { try { var o = {}; o[key] = val; ext.storage.local.set(o); return; } catch (e) {} }
  try { w.localStorage.setItem('wbf:' + key, JSON.stringify(val)); } catch (e2) {}
}
function tell(msg) { if (ext) { try { ext.runtime.sendMessage(msg); } catch (e) {} } }

// ---- Reading the page --------------------------------------------------------------------------
// Modern pages keep a lot in the DOM that you never see: closed menus, dialogs, screen-reader text,
// off-canvas drawers. Every era flattens the layout, which would dig all of that up, so first note
// what is hidden right now (data-wbf-hide), what is laid out with flex/grid (data-wbf-flat), what
// is faded out waiting for a scroll animation (data-wbf-show) and which images are real pictures
// (data-wbf-pic). The marks are the same for every era, so switching eras never re-reads the page.
var seen = 0, picCount = 0;
var seenSet = new WeakSet(), noneList = [];                 // elements already read, kept off the DOM so pages don't notice
function mark(n, attr, val) {
  n.setAttribute(attr, val == null ? '1' : val);
  cleanups.push(function () { n.removeAttribute(attr); });
}
function frame(im) {
  if (im.hasAttribute('data-wbf-pic') || im.closest('.wbf-keep')) return;
  if (/\.gif(\?|$)/i.test(im.currentSrc || im.src || '')) return;                 // animated GIFs stay un-mangled
  if (Math.max(im.naturalWidth || 0, im.width || 0) >= 120) {
    mark(im, 'data-wbf-pic');
    im.style.setProperty('--wbf-i', String(Math.min(picCount++, 12)));           // staggers the dial-up reveal
  }
}
// `layout` is true when the page's own layout is in force (our stylesheet absent or switched off),
// so position and size still mean what the page intended.
function hiddenNow(n, cs, layout) {
  if (cs.visibility === 'hidden' || cs.visibility === 'collapse') return true;
  var out = cs.position === 'absolute' || cs.position === 'fixed';
  if (parseFloat(cs.opacity) === 0) {
    if (!layout || out) return true;
    var r0 = n.getBoundingClientRect();
    if (r0.height < 40) return true;
    mark(n, 'data-wbf-show');                                                     // scroll-reveal content: keep it
    return false;
  }
  if (!layout) return false;
  var r = n.getBoundingClientRect();
  var clips = cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
  if (clips && (r.width < 1 || r.height < 1)) return true;                        // collapsed panels
  if (out) {
    if (clips && (r.width < 3 || r.height < 3)) return true;                      // screen-reader-only text
    if (cs.clipPath && cs.clipPath !== 'none' && /inset\(\s*(50%|100%)/.test(cs.clipPath)) return true;
    if (cs.clip && /rect\(\s*0(px)?[, ]+0(px)?[, ]+0(px)?[, ]+0(px)?\s*\)/.test(cs.clip)) return true;
    var x = r.left + w.scrollX, y = r.top + w.scrollY;
    if (x + r.width <= 0 || y + r.height <= 0 || x >= root.scrollWidth) return true;   // parked off-screen
  }
  return false;
}
var bodyText = (doc.body.innerText || '').length || 1;
var AD_WORDS = /^(skip )?(advertisement|sponsored|sponsored content|paid post|ad)$/i;
var AD_NAME = /(^|[\s_-])(ad|ads|adslot|advert|advertisement|sponsor|sponsored|promo|banner-ad)([\s_-]|$)/i;
// Page furniture that only makes sense in the modern layout: overlays pinned to the window, empty
// ad slots and their labels, and buttons that are only an icon.
function clutter(n, cs, layout, tag) {
  if (layout && cs.position === 'fixed' && (n.innerText || '').length < bodyText * 0.3) return true;
  var text = (n.textContent || '').trim();
  if (text.length < 40) {
    if (AD_WORDS.test(text)) return true;
    var nm = (typeof n.className === 'string' ? n.className : '') + ' ' + (n.id || '');
    if (nm.length > 1 && AD_NAME.test(nm) && !n.querySelector('img,video,a[href]')) return true;
  }
  if (tag === 'A' && text.length < 40 && /^skip (to|navigation|nav|main|content)/i.test(text)) return true;     // keyboard skip links
  var role = n.getAttribute('role');
  // a button that opens a menu we have already put away is a button that does nothing
  if ((tag === 'BUTTON' || role === 'button') && text.length < 60 && /^(expand|collapse|toggle|show more|open menu)\b/i.test(text)) return true;
  if ((tag === 'BUTTON' || role === 'button') && n.getAttribute('aria-expanded') === 'false' && text.length < 60 && !n.querySelector('img')) return true;
  if ((tag === 'BUTTON' || role === 'button') && !text && !n.querySelector('img')) return true;
  if (text.length < 3 && (role === 'tablist' || role === 'tab' || role === 'progressbar' || role === 'slider' || role === 'scrollbar')) return true;   // carousel dots and the like
  return false;
}
function widget(n, layout) {
  var r = layout ? n.getBoundingClientRect() : null;
  if (r && r.height > root.scrollHeight * 0.5) return false;                      // that's the whole app, not a widget
  if (n.shadowRoot) return true;
  return !!r && r.height > 300 && (n.textContent || '').trim().length < 80;
}
// Many sites set their headlines in <p> or <span>. Without the page's type sizes those would sink
// into the body text, so note what looked like a heading: data-wbf-h="1|2|3" is styled as h1-h3.
function headingByLook(n, cs, tag) {
  var fs = parseFloat(cs.fontSize);
  if (/^H[1-6]$/.test(tag)) return;
  // Named as a headline by its own site, whatever size it is set in.
  var cls = typeof n.className === 'string' ? n.className : '';
  if (cls && /(^|[\s_-])(headline|hed|card[_-]*title|story[_-]*title|title[_-]*text|headline[_-]*text)([\s_-]|$)/i.test(cls) && !n.querySelector('div,p,ul,li,[class*="headline"]')) {
    var tl = (n.textContent || '').trim().length;
    if (tl >= 18 && tl <= 200 && !n.closest('h1,h2,h3,h4,h5,h6,[data-wbf-h],button,label,nav,footer')) { mark(n, 'data-wbf-h', fs >= 30 ? '1' : fs >= 22 ? '2' : '3'); return; }
  }
  if (!(fs >= 17.5)) return;
  var wt = parseInt(cs.fontWeight, 10) || 400;
  var lvl = fs >= 30 ? 1 : fs >= 22 ? 2 : wt >= 600 ? 3 : 0;
  if (!lvl) return;
  var own = 0;
  for (var c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 3) own += c.nodeValue.trim().length;
  if (own < 12 || own > 200 || n.closest('h1,h2,h3,h4,h5,h6,[data-wbf-h],button,label')) return;
  mark(n, 'data-wbf-h', String(lvl));
}
function scan(node, layout) {
  var kids = node.children || [];
  for (var i = 0; i < kids.length; i++) {
    var n = kids[i];
    if (seen > 25000) return;
    if (n.hasAttribute('data-wbf-hide') || (n.classList && n.classList.contains('wbf-keep'))) continue;
    var tag = n.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'TEMPLATE' || tag === 'NOSCRIPT' || tag === 'svg') continue;
    if (seenSet.has(n)) { scan(n, layout); continue; }
    seen++;
    var cs = w.getComputedStyle(n);
    if (cs.display === 'none') {
      // Hidden by the page right now. Era styles set display on lists, tables and flattened boxes,
      // which would otherwise drag these back out (shop sites hide whole menus this way). Noted, so it
      // stays hidden; a later re-read lets it out again if the page has since shown it.
      if (layout && !n.hasAttribute('data-wbf-none')) { mark(n, 'data-wbf-none'); noneList.push(n); }
      continue;
    }
    seenSet.add(n);
    if (hiddenNow(n, cs, layout) || clutter(n, cs, layout, tag)) { mark(n, 'data-wbf-hide'); continue; }
    // Players, frames and self-contained widgets can't be restyled from outside: box them, don't enter.
    if (tag === 'VIDEO' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED' || tag === 'CANVAS' || (tag.indexOf('-') > 0 && widget(n, layout))) {
      mark(n, 'data-wbf-embed');
      continue;
    }
    if (layout) headingByLook(n, cs, tag);
    var d = cs.display;
    if (d === 'flex' || d === 'grid' || d === 'inline-flex' || d === 'inline-grid') mark(n, 'data-wbf-flat');
    if (tag === 'IMG') frame(n);
    if (layout) strip(n, tag);
    scan(n, layout);
  }
}
// Rows of product tiles, carousels and picture grids. Flattened, each becomes a long column of large
// pictures; noted (data-wbf-strip) so they are laid out as a row of small tiles, and capped.
function strip(n, tag) {
  var k = n.children, len = k.length;
  if (len < 4 || len > 400 || !/^(UL|OL|DIV|SECTION|OL)$/.test(tag) || n.closest('[data-wbf-strip]')) return;
  var withPic = 0;
  for (var i = 0; i < len && i < 60; i++) {
    var c = k[i], im = c.tagName === 'IMG' ? c : c.querySelector('img');
    if (im && (c.textContent || '').trim().length < 300 && !c.querySelector('h1,h2,p')) withPic++;
  }
  if (withPic >= 4 && withPic >= Math.min(len, 60) * 0.75) mark(n, 'data-wbf-strip');
}
scan(doc.body, true);

// The site's own banner, which eras with a masthead of their own replace.
(function () {
  var heads = doc.querySelectorAll('header, [role=banner]');
  for (var i = 0; i < heads.length; i++) {
    var h = heads[i];
    if (h.closest('.wbf-keep') || h.closest('main, article, section, [data-wbf-hide]')) continue;
    if ((h.innerText || '').trim().length < 700) mark(h, 'data-wbf-head');       // visible text only: a banner, not an article header
    break;
  }
})();
// ---- What the page is, in a form every era can reuse ---------------------------------------------
function visibleText(a) { return clip(a.textContent || a.getAttribute('aria-label') || '', 60); }
var UTILITY = /^(sign ?(in|up|out)|log ?(in|out|off)|register|subscribe|my account|account|profile|settings|preferences|newsletters?|notifications?|download( the)? app|get( the)? app|cart|basket|bag|checkout|wish ?list|watch ?list|search|menu|close|skip|help( & contact)?|edition|topics you follow|purchase history|recently viewed|summary|saved( items)?|messages|more)$/i;
function gatherNav() {
  var out = [], seenText = {}, used = [];
  function take(scope, allowHidden) {
    var as = scope.querySelectorAll('a[href]');
    var got = 0;
    for (var i = 0; i < as.length && out.length < 16; i++) {
      var a = as[i], t = visibleText(a), href = a.getAttribute('href') || '';
      if (t.length < 2 || t.length > 26 || href === '#' || /^javascript:/i.test(href)) continue;
      if (UTILITY.test(t) || /\b(download|get)\b.*\bapp\b/i.test(t) || /^(watch|listen)( live)?$/i.test(t) || /^(my |saved |your )/i.test(t) || /^(bids\/offers|selling|payments|buy again|list an item)$/i.test(t)) continue;                          // account and housekeeping links are not sections
      if (!allowHidden && a.closest('[data-wbf-hide]')) continue;
      var k = t.toLowerCase();
      if (seenText[k]) continue;
      seenText[k] = 1; out.push({ t: t, h: a.href }); got++;
    }
    return got;
  }
  var navs = doc.querySelectorAll('nav, [role=navigation]');
  for (var pass = 0; pass < 2 && out.length < 6; pass++) {
    for (var i = 0; i < navs.length && out.length < 16; i++) {
      if (navs[i].closest('.wbf-keep') || navs[i].closest('footer')) continue;
      if (pass === 0 && navs[i].closest('[data-wbf-hide]')) continue;
      if (take(navs[i], pass === 1) && used.indexOf(navs[i]) < 0) used.push(navs[i]);
    }
  }
  if (out.length < 4) {
    var hd = doc.querySelector('header');
    if (hd && !hd.closest('.wbf-keep')) take(hd, false);
    used = [];                                              // don't hide a whole header: the logo lives there
  }
  if (out.length < 4) return [];
  used.forEach(function (n) { if (!n.closest('[data-wbf-hide]')) mark(n, 'data-wbf-nav'); });
  return out;
}
function gatherHeads() {
  var out = [], seenText = {};
  var hs = doc.querySelectorAll('h1, h2, h3, [data-wbf-h]');
  for (var i = 0; i < hs.length && out.length < 24; i++) {
    var h = hs[i];
    if (h.closest('.wbf-keep') || h.closest('[data-wbf-hide]') || h.closest('nav') || h.closest('footer') || h.closest('[data-wbf-head]')) continue;
    var t = clip(h.innerText || h.textContent || '', 110);
    if (t.length < 12 || seenText[t]) continue;
    seenText[t] = 1;
    var a = h.closest('a[href]') || h.querySelector('a[href]');
    var p = null, box = h.parentNode;
    for (var up = 0; up < 3 && box && !p; up++, box = box.parentNode) {
      var ps = box.querySelectorAll ? box.querySelectorAll('p') : [];
      for (var j = 0; j < ps.length; j++) { if ((ps[j].textContent || '').trim().length > 40 && !ps[j].contains(h) && !ps[j].closest('[data-wbf-hide]')) { p = ps[j]; break; } }
    }
    out.push({ t: t, h: a ? a.href : '', p: p ? clip(p.textContent, 170) : '' });
  }
  // A page with hardly any headings (a file listing, a feed, an app) still has things to say:
  // take its longer links as the items instead.
  if (out.length < 5) {
    var as = doc.querySelectorAll('a[href]');
    for (var k = 0; k < as.length && out.length < 16; k++) {
      var l = as[k];
      if (l.closest('.wbf-keep') || l.closest('[data-wbf-hide]') || l.closest('nav') || l.closest('footer') || l.closest('[data-wbf-head]') || l.closest('[data-wbf-nav]')) continue;
      var lt = clip(l.innerText || l.textContent || '', 110);
      if (lt.length < 24 || lt.split(' ').length < 4 || seenText[lt]) continue;
      seenText[lt] = 1;
      out.push({ t: lt, h: l.href, p: '' });
    }
  }
  return out;
}
function gatherActions() {
  var out = [], seenText = {};
  var want = /^(subscribe|sign ?in|log ?in|sign ?up|register|search|donate|buy|shop|cart|checkout|contact|download|get started|join|book|play|listen|watch|share|follow|apply)\b/i;
  var els = doc.querySelectorAll('a[href], button, input[type=submit]');
  for (var i = 0; i < els.length && out.length < 8; i++) {
    var e = els[i];
    if (e.closest('.wbf-keep')) continue;
    var t = clip(e.textContent || e.value || e.getAttribute('aria-label') || '', 24);
    if (!want.test(t)) continue;
    var k = t.toLowerCase();
    if (seenText[k]) continue;
    seenText[k] = 1; out.push({ t: t, h: e.href || '' });
  }
  if (doc.querySelector('input[type=search], form[role=search]') && !seenText.search) out.push({ t: 'Search', h: '' });
  return out;
}
// ---- What kind of site is this? ----------------------------------------------------------------
// Each era has several styles, and the one that opens is the one that suits the page: a news front
// page gets the 2002 news portal, a code host gets the 2002 message board. This is a rule of thumb
// built from the address, the page's own metadata and its shape. Nothing leaves the browser.
function metaOf(name) {
  var m = doc.querySelector('meta[property="' + name + '"], meta[name="' + name + '"]');
  return m ? (m.getAttribute('content') || '') : '';
}
function classify() {
  var sc = { news: 0, reference: 0, code: 0, shop: 0, social: 0, media: 0, personal: 0, corporate: 0, app: 0 };
  var h = host, og = metaOf('og:type').toLowerCase();
  var text = (doc.body.innerText || '').slice(0, 40000);
  var words = text.split(/\s+/).length, links = doc.links.length;
  function n(sel) { return doc.querySelectorAll(sel).length; }
  function hits(re) { var m = text.match(re); return m ? m.length : 0; }
  // 1. the address
  if (/(^|\.)(news|nytimes|washingtonpost|theguardian|bbc|cnn|reuters|apnews|npr|wsj|bloomberg|politico|axios|theatlantic|newyorker|latimes|aljazeera|economist|ft|usatoday|nbcnews|cbsnews|abcnews|foxnews|vox|slate|time)\./.test(h) || /(times|herald|tribune|gazette|post|journal|daily|chronicle|globe)\b/.test(h.split('.')[0])) sc.news += 5;
  if (/wikipedia|wiktionary|wiki|fandom|britannica|dictionary|arxiv|pubmed|ncbi|readthedocs|(^|\.)docs\.|(^|\.)developer\.|mdn|stackexchange|scholar|\.edu$|\.gov$/.test(h)) sc.reference += 5;
  if (/github|gitlab|bitbucket|npmjs|pypi|crates\.io|stackoverflow|codepen|sourceforge|rubygems|packagist|hex\.pm|pkg\.go\.dev|huggingface/.test(h)) sc.code += 6;
  if (/amazon|ebay|etsy|walmart|target|bestbuy|aliexpress|ikea|wayfair|shopify|(^|\.)shop\.|(^|\.)store\./.test(h)) sc.shop += 6;
  if (/reddit|twitter|(^|\.)x\.com|facebook|instagram|mastodon|bsky|threads|tumblr|linkedin|ycombinator|discourse|forum|community|quora|lemmy|discord/.test(h)) sc.social += 6;
  if (/youtube|vimeo|twitch|spotify|soundcloud|netflix|tiktok|bandcamp|imdb|flickr|dailymotion|letterboxd|podcasts?/.test(h)) sc.media += 6;
  if (/github\.io|substack|medium|wordpress|blogspot|neocities|bearblog|ghost\.io|(^|\.)blog\.|~/.test(h + w.location.pathname)) sc.personal += 4;
  // 2. what the page says it is
  if (og === 'article') { sc.news += 2; sc.personal += 1; }
  if (og.indexOf('product') === 0) sc.shop += 4;
  if (og.indexOf('video') === 0 || og.indexOf('music') === 0) sc.media += 4;
  if (og === 'profile') { sc.personal += 3; sc.social += 2; }
  var ld = '';
  Array.prototype.forEach.call(doc.querySelectorAll('script[type="application/ld+json"]'), function (x) { if (ld.length < 20000) ld += x.textContent; });
  if (/"NewsArticle"|"NewsMediaOrganization"|"ReportageNewsArticle"/.test(ld)) sc.news += 4;
  if (/"Product"|"Offer"/.test(ld)) sc.shop += 3;
  if (/"VideoObject"|"MusicRecording"|"Movie"|"PodcastEpisode"/.test(ld)) sc.media += 3;
  if (/"SoftwareSourceCode"|"SoftwareApplication"/.test(ld)) sc.code += 3;
  if (/"Person"|"BlogPosting"|"Blog"/.test(ld)) sc.personal += 2;
  if (/"ScholarlyArticle"|"TechArticle"|"FAQPage"|"HowTo"/.test(ld)) sc.reference += 3;
  // 3. its shape
  var heads = n('h1,h2,h3,[data-wbf-h]'), times = n('time'), code = n('pre,code'), inputs = n('input,select,textarea'), buttons = n('button,[role=button]');
  if (heads >= 10 && links > 120 && words / Math.max(1, links) < 12) sc.news += 3;
  if (times >= 6) { sc.news += 1; sc.social += 1; }
  if (code >= 6) sc.code += 3; else if (code >= 2) sc.code += 1;
  if (words > 2500 && links / words < 0.06) sc.reference += 2;
  if (n('sup.reference,.mw-parser-output,#toc,.toc,nav[aria-label*="ontents"]')) sc.reference += 3;
  var prices = hits(/[$\u20ac\u00a3]\s?\d[\d,]*(\.\d\d)?/g);
  if (prices >= 6) sc.shop += 3;
  if (/add to (cart|bag|basket)|buy now|checkout|free shipping/i.test(text)) sc.shop += 3;
  if (n('video,audio,[data-wbf-embed]') >= 2) sc.media += 2;
  if (hits(/\b(reply|replies|upvote|retweet|repost|followers|comments?)\b/gi) >= 8) sc.social += 3;
  if (/\b(about me|my (blog|photos|projects|cv|resume)|i am a|i'm a)\b/i.test(text)) sc.personal += 3;
  if (words < 900 && links < 90 && /\b(pricing|get started|request a demo|contact sales|our customers|solutions|start for free|free trial|book a demo)\b/i.test(text)) sc.corporate += 5;
  if (/\b(all rights reserved|careers|investors|press)\b/i.test(text) && words < 1500) sc.corporate += 1;
  if ((inputs >= 8 || buttons >= 30) && words < 700) sc.app += 4;
  if (n('[role=application],[role=grid],[contenteditable=true]')) sc.app += 2;
  var order = Object.keys(sc).sort(function (a, b) { return sc[b] - sc[a]; });
  return { kind: sc[order[0]] >= 3 ? order[0] : 'general', kind2: sc[order[1]] >= 2 ? order[1] : '', scores: sc };
}

// The site's own signature colour, so some styles can keep a thread of the original.
function rgbOf(str) { var m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(str || ''); return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]] : null; }
function lum(c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
function sat(c) { var mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return mx ? (mx - mn) / mx : 0; }
function hexOf(c) { return '#' + c.slice(0, 3).map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join(''); }
function hueOf(c) {
  var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, hh = 0;
  if (d) { hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; }
  return Math.round(((hh * 60) + 360) % 360);
}
function readColours() {
  var probe = el('span'); probe.style.color = metaOf('theme-color') || 'transparent';
  doc.body.appendChild(probe);
  var best = rgbOf(w.getComputedStyle(probe).color);
  doc.body.removeChild(probe);
  if (best && (best[3] === 0 || sat(best) < 0.3 || lum(best) > 0.9)) best = null;
  if (!best) {
    var cand = doc.querySelectorAll('a[href], button, [role=button]'), score = 0;
    for (var i = 0; i < cand.length && i < 80; i++) {
      var cs = w.getComputedStyle(cand[i]), list = [rgbOf(cs.backgroundColor), rgbOf(cs.color)];
      for (var j = 0; j < 2; j++) {
        var c = list[j];
        if (!c || c[3] < 0.5) continue;
        var v = sat(c) * (j === 0 ? 1.3 : 1) * (lum(c) > 0.08 && lum(c) < 0.85 ? 1 : 0.2);
        if (v > score) { score = v; best = c; }
      }
    }
    if (score < 0.35) best = null;
  }
  var bg = rgbOf(w.getComputedStyle(doc.body).backgroundColor);
  if (!bg || bg[3] < 0.5) bg = rgbOf(w.getComputedStyle(root).backgroundColor);
  if (!bg || bg[3] < 0.5) bg = [255, 255, 255, 1];
  return { accent: best ? hexOf(best) : '', hue: best ? hueOf(best) : hash(host) % 360, dark: lum(bg) < 0.35 };
}
// A stable made-up number for each headline (votes, views), so every style shows the same ones.
Array.prototype.forEach.call(doc.querySelectorAll('h1,h2,h3,[data-wbf-h]'), function (h) {
  if (h.closest('.wbf-keep') || h.closest('[data-wbf-hide]')) return;
  mark(h, 'data-wbf-n', String(12 + hash((h.textContent || '').trim()) % 2400));
});

var meta = doc.querySelector('meta[property="og:site_name"]');
var host = (w.location.hostname || 'localhost').replace(/^www\./, '');
var PAGE = {
  host: host,
  title: doc.title || host,
  site: clip((meta && meta.getAttribute('content')) || (doc.title || '').split(/\s[|\u2013\u2014\u00b7-]\s/).sort(function (a, b) { return a.length - b.length; })[0] || host, 40) || host,
  nav: gatherNav(),
  heads: gatherHeads(),
  actions: gatherActions(),
  words: (doc.body.innerText || '').split(/\s+/).length,
  links: doc.links.length,
  imgs: doc.images.length,
  forms: doc.forms.length
};
(function () { var k = classify(), c = readColours(); PAGE.kind = k.kind; PAGE.kind2 = k.kind2; PAGE.scores = k.scores; PAGE.accent = c.accent; PAGE.hue = c.hue; PAGE.dark = c.dark; })();
// Black or white, whichever reads on the given colour.
function inkOn(hex) { var c = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; return lum(c) > 0.55 ? '#000' : '#fff'; }

// ===== 10-sprites.js =====
// ---- Animated pixel art, drawn in code -----------------------------------------------------------
// The spinning @, the flames and friends are small canvases redrawn a few times a second and scaled
// up with hard pixels, so they look like period GIFs. Drawing them here instead of shipping image
// files means they work in the bookmarklet too, and on sites that refuse outside images.
var sprites = [], spriteTimer = null, spriteFrame = 0;
function sprite(wd, ht, scale, draw, title) {
  var c = el('canvas', 'wbf-sprite');
  c.width = wd; c.height = ht;
  c.style.cssText = 'width:' + (wd * scale) + 'px;height:' + (ht * scale) + 'px;image-rendering:pixelated;vertical-align:middle;display:inline-block';
  if (title) { c.title = title; c.setAttribute('role', 'img'); c.setAttribute('aria-label', title); }
  var s = { c: c, g: c.getContext('2d'), draw: draw, state: {} };
  s.g.imageSmoothingEnabled = false;
  sprites.push(s);
  try { draw(s.g, 0, wd, ht, s.state); } catch (e) {}
  if (!spriteTimer) {
    spriteTimer = setInterval(function () {
      spriteFrame++;
      for (var i = sprites.length - 1; i >= 0; i--) {
        var p = sprites[i];
        if (!p.c.isConnected) { if (spriteFrame > 4) sprites.splice(i, 1); continue; }
        try { p.draw(p.g, spriteFrame, p.c.width, p.c.height, p.state); } catch (e) {}
      }
    }, 110);
  }
  return c;
}
function stopSprites() { if (spriteTimer) clearInterval(spriteTimer); spriteTimer = null; sprites = []; }
cleanups.push(stopSprites);

var FIRE = (function () {           // black -> red -> orange -> yellow -> white
  var p = [];
  for (var i = 0; i < 37; i++) {
    var t = i / 36;
    p.push('rgb(' + Math.min(255, Math.round(t * 3 * 255)) + ',' + Math.max(0, Math.min(255, Math.round((t * 3 - 1) * 255))) + ',' + Math.max(0, Math.min(255, Math.round((t * 3 - 2) * 255))) + ')');
  }
  return p;
})();
var ART = {
  // The classic demo-scene fire: heat rises from the bottom row and cools as it goes.
  fire: function (g, f, W, H, st) {
    var x, y, rounds = 1;
    if (!st.b) { st.b = new Uint8Array(W * H); rounds = H + 6; }               // start already burning
    var b = st.b;
    while (rounds--) {
      for (x = 0; x < W; x++) b[(H - 1) * W + x] = 36;
      for (y = 1; y < H; y++) for (x = 0; x < W; x++) {
        var src = y * W + x, r = (Math.random() * 3) | 0, dst = src - W - r + 1;
        if (dst < 0) dst = 0;
        b[dst] = Math.max(0, b[src] - (r & 1) - ((Math.random() * 4.6) | 0));
      }
    }
    g.clearRect(0, 0, W, H);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var v = b[y * W + x]; if (v > 2) { g.fillStyle = FIRE[v]; g.fillRect(x, y, 1, 1); } }
  },
  // Yellow-and-black barrier with marching stripes and two blinking lamps.
  barrier: function (g, f, W, H) {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#222'; g.fillRect(6, H - 7, 3, 7); g.fillRect(W - 9, H - 7, 3, 7);
    g.fillStyle = '#fc0'; g.fillRect(0, 8, W, 10);
    g.fillStyle = '#111';
    for (var x = -20 + (f % 10); x < W + 10; x += 10) for (var k = 0; k < 10; k++) g.fillRect(x + k, 8 + k, 5, 1);
    g.fillStyle = '#111'; g.fillRect(0, 7, W, 1); g.fillRect(0, 18, W, 1);
    var on = (f >> 2) & 1;
    g.fillStyle = on ? '#f60' : '#630'; g.fillRect(5, 2, 5, 5);
    g.fillStyle = on ? '#630' : '#f60'; g.fillRect(W - 10, 2, 5, 5);
  },
  // Spinning @ sign.
  at: function (g, f, W, H) {
    g.clearRect(0, 0, W, H);
    var s = Math.cos(f * 0.45);
    g.save(); g.translate(W / 2, H / 2); g.scale(s || 0.05, 1);
    g.font = 'bold ' + (H - 2) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = s > 0 ? '#06c' : '#039'; g.fillText('@', 0, 1);
    g.restore();
  },
  // Envelope whose flap opens and shuts.
  mail: function (g, f, W, H) {
    g.clearRect(0, 0, W, H);
    var open = (f >> 2) & 1;
    g.fillStyle = '#fff'; g.fillRect(1, 6, W - 2, H - 8);
    g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(1.5, 6.5, W - 3, H - 9);
    g.beginPath();
    if (open) { g.moveTo(1.5, 6.5); g.lineTo(W / 2, 0.5); g.lineTo(W - 1.5, 6.5); g.fillStyle = '#ffd'; g.fill(); }
    else { g.moveTo(1.5, 6.5); g.lineTo(W / 2, H / 2 + 2); g.lineTo(W - 1.5, 6.5); }
    g.stroke();
    if (open) { g.fillStyle = '#c00'; g.fillRect(W / 2 - 3, 2, 6, 5); }
  },
  // Pulsing starburst with NEW! on it.
  burst: function (g, f, W, H) {
    g.clearRect(0, 0, W, H);
    var big = (f >> 1) & 1, cx = W / 2, cy = H / 2, R = big ? W / 2 - 1 : W / 2 - 3, r = R * 0.62;
    g.beginPath();
    for (var i = 0; i < 24; i++) { var a = i * Math.PI / 12 + f * 0.1, q = i % 2 ? r : R; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
    g.closePath(); g.fillStyle = big ? '#ff0' : '#f33'; g.fill(); g.strokeStyle = '#900'; g.stroke();
    g.font = 'bold 9px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = big ? '#c00' : '#ff0'; g.fillText('NEW!', cx, cy + 1);
  },
  // Rotating globe: longitude bands of "land" slide across a blue disc.
  globe: function (g, f, W, H) {
    g.clearRect(0, 0, W, H);
    var R = W / 2 - 1, cx = W / 2, cy = H / 2;
    for (var y = -R; y <= R; y++) for (var x = -R; x <= R; x++) {
      if (x * x + y * y > R * R) continue;
      var lat = Math.asin(y / R), lon = Math.asin(x / (R * Math.cos(lat) || 1)) + f * 0.12;
      var land = Math.sin(lon * 2.1) * Math.cos(lat * 3.3) + Math.sin(lon * 0.9 + lat * 2.4) * 0.6 > 0.35;
      var shade = x + y > R * 0.7;
      g.fillStyle = land ? (shade ? '#063' : '#0a4') : (shade ? '#027' : '#05c');
      g.fillRect(cx + x, cy + y, 1, 1);
    }
  },
  // Dot-com banner ad that cannot make up its mind.
  banner: function (g, f, W, H) {
    var ph = (f >> 3) % 3, flash = (f >> 1) & 1;
    g.fillStyle = ['#00c', '#c00', '#060'][ph]; g.fillRect(0, 0, W, H);
    g.fillStyle = flash ? '#ff0' : '#fff'; g.fillRect(0, 0, W, 2); g.fillRect(0, H - 2, W, 2); g.fillRect(0, 0, 2, H); g.fillRect(W - 2, 0, 2, H);
    g.font = 'bold 13px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = flash ? '#ff0' : '#fff';
    g.fillText(['YOU ARE VISITOR 1,000,000!', 'CLICK HERE TO CLAIM', 'FREE* INTERNET FOR LIFE'][ph], W / 2 - 22, H / 2 + 1);
    g.fillStyle = '#ccc'; g.fillRect(W - 50, 6, 42, H - 12); g.fillStyle = '#fff'; g.fillRect(W - 50, 6, 42, 1); g.fillRect(W - 50, 6, 1, H - 12);
    g.fillStyle = '#000'; g.font = 'bold 9px Arial, sans-serif'; g.fillText('OK', W - 29, H / 2 + 1);
  },
  // Twinkling glitter strip.
  glitter: function (g, f, W, H) {
    g.clearRect(0, 0, W, H);
    for (var i = 0; i < W * H / 9; i++) {
      var x = (Math.random() * W) | 0, y = (Math.random() * H) | 0;
      g.fillStyle = ['#fff', '#f9f', '#9ff', '#ff9', '#f6c'][(Math.random() * 5) | 0];
      g.fillRect(x, y, 1, 1);
      if (Math.random() < 0.25) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
    }
  },
  // Modem lights for the BBS status line.
  modem: function (g, f, W, H) {
    g.fillStyle = '#111'; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 6; i++) {
      var on = i === 0 || i === 3 || (i === 4 ? Math.random() < 0.6 : i === 5 ? Math.random() < 0.3 : (f >> 3) & 1);
      g.fillStyle = on ? '#f33' : '#400'; g.fillRect(3 + i * 7, 2, 4, 3);
    }
  }
};

// ===== 20-audio.js =====
// ---- Sound: a few original chiptune loops and a synthesized modem handshake ---------------------
// Browsers only allow sound after a click, so music starts from the splash screen or the bar's
// music button, never by itself.
var AC = w.AudioContext || w.webkitAudioContext;
var snd = { ctx: null, timer: null, on: false, tune: null, step: 0 };
var TUNES = {
  // the Teletype: no music, just the machine printing (see clack)
  teletype: { machine: true },
  // bouncy C-major arpeggios: the personal home page
  homepage: { ms: 190, wave: 'square', vol: 0.035, hat: false,
    lead: [72, 0, 76, 79, 84, 79, 76, 79, 77, 0, 81, 84, 89, 84, 81, 84, 79, 0, 83, 86, 91, 86, 83, 86, 84, 83, 79, 76, 72, 0, 0, 0],
    bass: [48, 48, 53, 53, 55, 55, 48, 48] },
  // A-minor and a little moody: the portal after hours
  midnight: { ms: 230, wave: 'triangle', vol: 0.06, hat: false,
    lead: [69, 72, 76, 72, 81, 0, 79, 76, 77, 76, 72, 69, 71, 0, 0, 0, 65, 69, 72, 69, 77, 0, 76, 72, 71, 68, 64, 68, 69, 0, 0, 0],
    bass: [45, 45, 41, 41, 38, 38, 40, 40] },
  // chugging power-pop: the profile song
  profile: { ms: 150, wave: 'sawtooth', vol: 0.03, hat: true,
    lead: [76, 76, 0, 76, 79, 0, 76, 0, 74, 74, 0, 74, 78, 0, 74, 0, 72, 72, 0, 72, 76, 0, 72, 0, 71, 0, 74, 0, 78, 0, 0, 0],
    bass: [40, 40, 38, 38, 36, 36, 35, 35] },
  // slow sine bells: everything after 2008
  ambient: { ms: 420, wave: 'sine', vol: 0.06, hat: false, long: true,
    lead: [60, 0, 0, 67, 0, 0, 72, 0, 0, 74, 0, 0, 67, 0, 0, 0, 57, 0, 0, 64, 0, 0, 69, 0, 0, 72, 0, 0, 64, 0, 0, 0],
    bass: [36, 36, 36, 36, 33, 33, 33, 33] }
};
function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function beep(freq, at, dur, type, vol) {
  var c = snd.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0004, at + dur);
  o.connect(g); g.connect(c.destination);
  o.start(at); o.stop(at + dur + 0.02);
}
function hiss(at, dur, vol, freq) {
  var c = snd.ctx, n = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  var s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 6000; f.Q.value = 0.8;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0004, at + dur);
  s.connect(f); f.connect(g); g.connect(c.destination); s.start(at);
}
function ensureAudio() {
  if (!AC) return false;
  if (!snd.ctx) { try { snd.ctx = new AC(); } catch (e) { return false; } }
  if (snd.ctx.state === 'suspended') { try { snd.ctx.resume(); } catch (e2) {} }
  return true;
}
function stopMusic() {
  snd.on = false;
  if (snd.timer) clearInterval(snd.timer);
  snd.timer = null;
}
function playMusic(id) {
  if (!ensureAudio()) return false;
  stopMusic();
  var T = TUNES[id] || TUNES.homepage;
  snd.tune = id; snd.on = true; snd.step = 0;
  if (T.machine) return true;                           // a machine, not a tune: it makes its noise as it works
  snd.timer = setInterval(function () {
    var c = snd.ctx, t = c.currentTime + 0.02, i = snd.step++, sec = T.ms / 1000;
    var m = T.lead[i % T.lead.length];
    if (m) beep(hz(m), t, sec * (T.long ? 5 : 1.1), T.wave, T.vol);
    if (i % 2 === 0) beep(hz(T.bass[(i >> 2) % T.bass.length]), t, sec * 1.8, T.long ? 'sine' : 'triangle', T.vol * 1.5);
    if (T.hat && i % 2 === 1) hiss(t, 0.04, T.vol * 0.9, 8000);
  }, T.ms);
  return true;
}
// One keystroke of a Teletype: the type bar striking, a thump from the carriage, and the bell.
function clack(ch) {
  if (!snd.on || snd.tune !== 'teletype' || !snd.ctx) return;
  var t = snd.ctx.currentTime + 0.005;
  if (ch === '\x07') { beep(1960, t, 1.2, 'sine', 0.05); beep(3920, t, 0.6, 'sine', 0.015); return; }
  if (ch === '\n') { hiss(t, 0.18, 0.05, 900); beep(70, t, 0.2, 'triangle', 0.08); return; }
  hiss(t, 0.03, ch === ' ' ? 0.02 : 0.07, 3500 + Math.random() * 1500);
  beep(110 + Math.random() * 30, t, 0.05, 'triangle', 0.05);
}
// Dial tone, seven touch-tones, answer tone, then the carrier negotiation screech. All synthesized.
function playModem() {
  if (!ensureAudio()) return 0;
  var c = snd.ctx, t = c.currentTime + 0.05, v = 0.035;
  beep(350, t, 0.7, 'sine', v); beep(440, t, 0.7, 'sine', v); t += 0.8;
  var rows = [697, 770, 852, 941], cols = [1209, 1336, 1477];
  for (var i = 0; i < 7; i++) { beep(rows[(i * 3 + 1) % 4], t, 0.08, 'sine', v); beep(cols[(i * 2) % 3], t, 0.08, 'sine', v); t += 0.12; }
  t += 0.5; beep(2100, t, 0.9, 'sine', v); t += 1.0;
  for (var k = 0; k < 10; k++) { beep(k % 2 ? 1270 : 1070, t, 0.07, 'square', v * 0.5); beep(k % 2 ? 2225 : 2025, t, 0.07, 'square', v * 0.4); t += 0.07; }
  hiss(t, 0.5, v * 1.6, 1800); beep(1800, t, 0.5, 'sawtooth', v * 0.4); t += 0.5;
  hiss(t, 1.1, v * 2, 3000); beep(980, t, 1.1, 'square', v * 0.3); beep(1650, t + 0.2, 0.9, 'square', v * 0.3); t += 1.1;
  return (t - c.currentTime) * 1000;
}
cleanups.push(function () { stopMusic(); if (snd.ctx) { try { snd.ctx.close(); } catch (e) {} } snd.ctx = null; });

// ===== 30-engine.js =====
// ---- Engine: the shared stylesheet, the era registry, and switching between eras ----------------
//
// How the styles win. Everything goes in three cascade layers, and every declaration is !important.
// For !important declarations, a layer beats anything outside layers, and an earlier layer beats a
// later one. So: wbftop (structure) > wbfera (the look) > wbfbase (the strip-down) > the page's own
// CSS, including its !important utility classes, whatever their specificity.

var calm = false;
try { calm = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

// Lets every h1-h3 rule also style the elements that only looked like headings (data-wbf-h).
function H(css) { return css.replace(/(^|[\s,{}>+~(])h([1-3])(?=[\s,{:.>+~)\[]|$)/g, '$1:is(h$2,[data-wbf-h="$2"])'); }
// Adds !important to every declaration in a CSS string (keyframes are kept out of these strings).
function I(css) { return css.replace(/([^;{}]+:[^;{}]+)(;|(?=}))/g, '$1 !important$2'); }

var KEEP = ':not([class*="wbf-"]):not(.wbf-keep *)';
var ALL = ':where(body *:not(svg):not(svg *)' + KEEP + ')';
var BOX = ':where(body :is(div,section,article,main,aside,nav,header,footer,form,figure,figcaption,ul,ol,li,dl,dd,dt,details,summary,fieldset,label,picture,span,a,p,h1,h2,h3,h4,h5,h6,blockquote)' + KEEP + ')';

var KEYFRAMES =
  '@keyframes wbfBlink{50%{opacity:0}}' +
  '@keyframes wbfRainbow{to{background-position:200% 0}}' +
  '@keyframes wbfScroll{to{transform:translateX(-100%)}}' +
  '@keyframes wbfLoad{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}' +
  '@keyframes wbfCursor{50%{background:transparent;color:inherit}}' +
  '@keyframes wbfPulse{50%{transform:scale(1.06)}}';

var BASE =
  'html{overflow-x:hidden}html,body{height:auto;min-height:0;max-width:none}' +
  'body{overflow:visible;position:relative;margin:0 auto;float:none;width:auto;min-width:0;transform:none;display:block;text-align:left;font-weight:normal;font-style:normal;letter-spacing:0;zoom:1;box-sizing:border-box}' +
  // 1. strip the modern styling off every element of the page (never off our own, marked wbf-*)
  ALL + '{background-image:none;background-color:transparent;color:inherit;box-shadow:none;text-shadow:none;border-radius:0;' +
    'font-family:inherit;font-size:inherit;line-height:inherit;font-weight:inherit;font-style:inherit;letter-spacing:0;word-spacing:0;text-transform:none;text-indent:0;white-space:normal;-webkit-line-clamp:none;text-overflow:clip;' +
    'transition:none;animation:none;backdrop-filter:none;filter:none;opacity:1;mask:none;clip-path:none;-webkit-text-fill-color:currentcolor;' +
    'position:static;float:none;transform:none;inset:auto;max-width:100%;text-align:inherit;outline:0;columns:auto}' +
  // 2. flatten boxes: no fixed sizes, no clipping, no borders, no spacing of their own
  BOX + '{margin:0;padding:0;min-height:0;height:auto;max-height:none;width:auto;min-width:0;overflow:visible;border:0;aspect-ratio:auto}' +
  ':where(body *' + KEEP + ')::before,:where(body *' + KEEP + ')::after{content:none}' +
  // 3. sensible document defaults that an era can restyle
  ':where(body) :is(b,strong,th,h1,h2,h3,h4,h5,h6){font-weight:bold}' +
  ':where(body) :is(i,em,cite,dfn){font-style:italic}' +
  ':where(body) :is(p,blockquote,figure){margin:.6em 0}' +
  ':where(body) :is(h1,h2,h3,h4,h5,h6){margin:.8em 0 .35em;line-height:1.15}' +
  ':where(body) :is(ul,ol){margin:.5em 0;padding-left:1.6em;list-style:disc outside}' +
  ':where(body) ol{list-style:decimal outside}' +
  ':where(body) li{display:list-item;margin:.15em 0}' +
  ':where(body) :is(pre,pre *,textarea){white-space:pre-wrap}' +
  ':where(body) :is(img,video,canvas,iframe,embed,object){max-width:100%}' +
  ':where(body) img[data-wbf-pic]{width:auto;height:auto;max-width:min(100%,340px);display:block;margin:8px auto;object-fit:contain}' +
  ':where(body) svg{max-width:min(100%,160px);max-height:160px;position:static;transform:none}' +
  ':where(body) :is(table){max-width:100%;width:auto;border-collapse:separate}' +
  ':where(body) :is(table,thead,tbody,tfoot,tr,td,th){height:auto;min-height:0;max-height:none}' +
  ':where(body) :is(td,th){white-space:normal;overflow-wrap:anywhere;padding:3px 5px;vertical-align:top}' +
  ':where(body) :is(button,input,select,textarea){position:static;transform:none;max-width:100%;box-shadow:none;border-radius:0;text-shadow:none;background-image:none;font-size:13px;height:auto;min-height:0;width:auto;margin:2px;letter-spacing:0;text-transform:none}' +
  ':where(body) a{cursor:pointer}' +
  '[data-wbf-flat],[data-wbf-h]{display:block}' +
  // a story card keeps its own picture inside it, wherever a style floats pictures
  ':where(body) :is(li,article,section,div):has(img[data-wbf-pic]):has(h1,h2,h3,[data-wbf-h],p){display:flow-root}' +
  '.wbf-side{position:absolute;left:8px;width:var(--wbf-side,150px);margin:0}' +
  '[data-wbf-embed]{display:block;max-width:min(100%,480px);max-height:300px;overflow:hidden;margin:8px auto;position:static}';

var TOPCSS =
  '[data-wbf-hide]{display:none}' +
  '[data-wbf-none]{display:none}' +
  // product rows and carousels: a wrap of small tiles, not a column of big pictures
  '[data-wbf-strip]{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start;overflow:visible;margin:8px 0;padding:0;list-style:none;transform:none}' +
  '[data-wbf-strip]>*{flex:0 0 140px;width:140px;max-width:140px;min-width:0;margin:0;float:none;position:static;transform:none;font-size:.85em;line-height:1.25;overflow:hidden;display:block}' +
  '[data-wbf-strip]>*::before{content:none}' +
  '[data-wbf-strip]>:nth-child(n+13){display:none}' +
  '[data-wbf-strip] img{max-width:130px;max-height:130px;width:auto;height:auto;float:none;margin:0 0 4px;display:block;transform:none}' +
  '[data-wbf-strip] :is(h1,h2,h3,[data-wbf-h]){font-size:1em;margin:2px 0;transform:none;background:none;padding:0;min-height:0}' +
  '[data-wbf-strip] :is(h1,h2,h3,[data-wbf-h])::before,[data-wbf-strip] :is(h1,h2,h3,[data-wbf-h])::after{content:none}' +
  'html[data-wbf-navhide] [data-wbf-nav],html[data-wbf-headhide] [data-wbf-head],html[data-wbf-noembed] [data-wbf-embed]{display:none}' +
  '.wbf-keep,.wbf-keep *{box-sizing:border-box}' +
  'html.wbf-has-side:not(.wbf-side-right) body{padding-left:calc(var(--wbf-side,150px) + 20px)}' +
  'html.wbf-has-side:not(.wbf-side-right):not(.wbf-framed) .wbf-top{margin-left:calc(-1 * (var(--wbf-side,150px) + 12px))}' +
  'html.wbf-side-right body{padding-right:calc(var(--wbf-side,150px) + 20px)}' +
  'html.wbf-side-right .wbf-top{margin-right:calc(-1 * (var(--wbf-side,150px) + 12px))}' +
  'html.wbf-side-right .wbf-side{left:auto;right:8px}' +
  '.wbf-layer{position:fixed;inset:0;margin:0}' +
  'html[data-wbf-pageoff]:not([data-wbf-human]) body>*:not(.wbf-keep){display:none}' +
  'html[data-wbf-dial] img[data-wbf-pic]{animation:wbfLoad 2.4s steps(12) both;animation-delay:calc(var(--wbf-i,0) * .35s)}' +
  'html[data-wbf-dither="websafe"] img[data-wbf-pic]{filter:url(#wbf-websafe);image-rendering:pixelated}' +
  'html[data-wbf-dither="ansi"] img[data-wbf-pic]{filter:url(#wbf-ansi);image-rendering:pixelated}' +
  'html[data-wbf-dither="gray"] img[data-wbf-pic]{filter:url(#wbf-gray);image-rendering:pixelated}' +
  'html[data-wbf-dither="plato"] img[data-wbf-pic]{filter:url(#wbf-plato);image-rendering:pixelated}' +
  '.wbf-blink{animation:wbfBlink 1s steps(1) infinite}' +
  'html.wbf-calm .wbf-blink,html.wbf-calm .wbf-marquee span,html.wbf-calm img[data-wbf-pic]{animation:none}' +
  '.wbf-marquee{overflow:hidden;white-space:nowrap}' +
  '.wbf-marquee span{display:inline-block;padding-left:100%;animation:wbfScroll 16s linear infinite}' +
  '.wbf-splash{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;padding:20px;margin:0}' +
  '.wbf-sparkle{position:fixed;pointer-events:none;z-index:2147483645;transition:transform .8s ease-in,opacity .8s ease-in}';

// Dithering filters: add a little noise, then snap each colour channel to a few levels. Six levels
// per channel is the 216-colour "web-safe" palette; two levels gives eight ANSI-ish colours.
function levels(n) { var a = []; for (var i = 0; i < n; i++) a.push((i / (n - 1)).toFixed(3)); return a.join(' '); }
function ditherFilter(id, n, amp, gray) {
  var t = levels(n);
  return '<filter id="' + id + '" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
    (gray ? '<feColorMatrix in="SourceGraphic" type="saturate" values="0" result="src"/>' : '<feOffset in="SourceGraphic" result="src"/>') +
    '<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="1" seed="7" result="n"/>' +
    '<feComposite in="src" in2="n" operator="arithmetic" k1="0" k2="1" k3="' + amp + '" k4="' + (-amp / 2) + '" result="d"/>' +
    '<feComponentTransfer in="d"><feFuncR type="discrete" tableValues="' + t + '"/><feFuncG type="discrete" tableValues="' + t + '"/><feFuncB type="discrete" tableValues="' + t + '"/><feFuncA type="discrete" tableValues="1 1"/></feComponentTransfer>' +
    '</filter>';
}
var defs = el('div', 'wbf-keep');
defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
defs.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true">' +
  ditherFilter('wbf-websafe', 6, 0.3, false) + ditherFilter('wbf-ansi', 2, 1.5, false) + ditherFilter('wbf-gray', 4, 0.45, true) +
  // a plasma panel: one colour, on or off
  '<filter id="wbf-plato" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0" result="g"/>' +
  '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="3" result="n"/><feComposite in="g" in2="n" operator="arithmetic" k1="0" k2="1" k3="0.9" k4="-0.45" result="d"/>' +
  '<feComponentTransfer in="d" result="b"><feFuncR type="discrete" tableValues="0 1"/><feFuncG type="discrete" tableValues="0 1"/><feFuncB type="discrete" tableValues="0 1"/></feComponentTransfer>' +
  '<feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0.55 0 0 0 0  0.1 0 0 0 0  0 0 0 0 1"/></filter>' + '</svg>';
root.appendChild(defs);
cleanups.push(function () { if (defs.parentNode) defs.parentNode.removeChild(defs); });

var style = el('style');
style.setAttribute('data-wbf', '1');
(doc.head || root).appendChild(style);
cleanups.push(function () { if (style.parentNode) style.parentNode.removeChild(style); });

// ---- Eras and their styles -------------------------------------------------------------------------
// An era is a stop on the dial. Each has one or more styles: different looks that were all around
// in that period. A style can set anything the era sets (css, build, splash, tune, side, ...), and
// lists the kinds of site it suits best in `fits`, most suitable first.
var ERAS = [], ERA = {};
function era(def) {
  def.styles.forEach(function (S) { S.fits = S.fits || []; });
  ERAS.push(def); ERA[def.id] = def;
}
var cur = null, curStyle = null;   // the era and style now showing
var eraToken = 0, sessionPick = {};
var TOP = null, SIDE = null, FOOT = null;
var origTitle = doc.title;
var narrow = w.innerWidth < 640;
function prop(name) { return curStyle && curStyle[name] !== undefined ? curStyle[name] : cur[name]; }
function styleOf(E, id) { for (var i = 0; i < E.styles.length; i++) if (E.styles[i].id === id) return E.styles[i]; return null; }
function styleScore(S, i) {
  // A site that gave no clue gets one of the era's all-purpose styles: the same one each visit,
  // but not the same one as the next site.
  if (PAGE.kind === 'general') return (S.fits.indexOf('general') >= 0 ? 1 : 0) + (i === 0 ? 0.05 : 0) + (hash(host + S.id) % 100) / 111;
  var a = S.fits.indexOf(PAGE.kind), b = PAGE.kind2 ? S.fits.indexOf(PAGE.kind2) : -1;
  return (a < 0 ? 0 : 3 - Math.min(a, 2)) + (b < 0 ? 0 : (3 - Math.min(b, 2)) * 0.4) + (i === 0 ? 0.5 : 0) + (hash(host + S.id) % 100) / 1000;
}
function bestStyle(E) {
  var best = E.styles[0], top = -1;
  E.styles.forEach(function (S, i) { var v = styleScore(S, i); if (v > top) { top = v; best = S; } });
  return best;
}

function clearEra() {
  eraCleanups.splice(0).forEach(function (f) { try { f(); } catch (e) {} });
  [TOP, SIDE, FOOT].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
  TOP = SIDE = FOOT = null;
  Array.prototype.forEach.call(doc.querySelectorAll('.wbf-splash,.wbf-sparkle,.wbf-layer'), function (n) { n.parentNode.removeChild(n); });
  root.classList.remove('wbf-has-side', 'wbf-side-right', 'wbf-framed');
  ['data-wbf-era', 'data-wbf-style', 'data-wbf-kind', 'data-wbf-navhide', 'data-wbf-headhide', 'data-wbf-noembed', 'data-wbf-dial', 'data-wbf-dither', 'data-wbf-human', 'data-wbf-pageoff'].forEach(function (a) { root.removeAttribute(a); });
  root.style.removeProperty('--wbf-side');
  doc.body.style.removeProperty('min-height');
  doc.title = origTitle;
  if (w.speechSynthesis) { try { w.speechSynthesis.cancel(); } catch (e) {} }
}

// Which style opens: the one you last chose for this site and era, else the best match for the
// kind of site (or a random one, if that's the setting).
function setEra(id, first, styleId) {
  var E = ERA[id] || ERA.geocities, token = ++eraToken;
  function go(S) { if (token === eraToken && w[KEY]) applyStyle(E, S, first); }
  if (styleId && styleOf(E, styleId)) { sessionPick[E.id] = styleOf(E, styleId); return go(sessionPick[E.id]); }
  if (E.styles.length === 1) return go(E.styles[0]);
  if (sessionPick[E.id]) return go(sessionPick[E.id]);
  sget('style:' + E.id + ':' + host, null, function (saved) {
    var S = styleOf(E, saved);
    if (!S && E.id === 'geocities' && O.theme) E.styles.forEach(function (x) { if (x.name === O.theme) S = x; });
    if (!S) S = O.variety === 'random' ? pick(E.styles) : bestStyle(E);
    sessionPick[E.id] = S;
    go(S);
  });
}
function nextStyle() {
  if (!cur || cur.styles.length < 2) return;
  var S = cur.styles[(cur.styles.indexOf(curStyle) + 1) % cur.styles.length];
  sessionPick[cur.id] = S;
  sset('style:' + cur.id + ':' + host, S.id);
  eraToken++;
  applyStyle(cur, S, false);
}

function applyStyle(E, S, first) {
  clearEra();
  cur = E; curStyle = S;
  tell({ type: 'wbf-shown', era: E.id });                 // for the toolbar badge
  root.setAttribute('data-wbf-era', E.id);
  root.setAttribute('data-wbf-style', S.id);
  root.setAttribute('data-wbf-kind', PAGE.kind);
  var wait = doc.getElementById('wbf-pending');          // live mode hides the page until now
  if (wait && wait.parentNode) wait.parentNode.removeChild(wait);
  if (E.id === 'now') {                                  // the present: the page exactly as it is
    style.textContent = '';
    if (bar) bar.update();
    return;
  }
  if (prop('raw')) {                                     // the page as it is, with things laid over it
    style.textContent = KEYFRAMES + '@layer wbftop{' + I(prop('css').call(S)) + '}';
    TOP = el('div', 'wbf-keep wbf-top'); SIDE = el('div', 'wbf-keep wbf-side'); FOOT = el('div', 'wbf-keep wbf-foot');
    try { prop('build').call(S, { top: TOP, side: SIDE, foot: FOOT }); } catch (e) { if (w.console) console.warn('Timeslip:', e); }
    var rt = prop('title'); doc.title = rt ? rt.call(S, origTitle) : origTitle;
    if (snd.on) { if (E.year < 1993) stopMusic(); else playMusic(prop('tune') || 'ambient'); }
    if (bar) bar.update();
    return;
  }
  style.textContent = KEYFRAMES + '@layer wbftop,wbfera,wbfbase;' +
    '@layer wbfbase{' + I(H(BASE)) + '}' +
    '@layer wbfera{' + I(H(prop('css').call(S))) + '}' +
    '@layer wbftop{' + I(TOPCSS) + '}';

  TOP = el('div', 'wbf-keep wbf-top');
  SIDE = el('div', 'wbf-keep wbf-side');
  FOOT = el('div', 'wbf-keep wbf-foot');
  doc.body.insertBefore(TOP, doc.body.firstChild);
  doc.body.appendChild(FOOT);
  if (calm) root.classList.add('wbf-calm');
  if (prop('navhide') && PAGE.nav.length) root.setAttribute('data-wbf-navhide', '1');
  if (prop('headhide')) root.setAttribute('data-wbf-headhide', '1');
  if (prop('noembed')) root.setAttribute('data-wbf-noembed', '1');
  if (prop('dialup') && O.dialup !== false && !calm) root.setAttribute('data-wbf-dial', '1');
  if (prop('dither')) root.setAttribute('data-wbf-dither', prop('dither'));
  if (prop('pageoff')) root.setAttribute('data-wbf-pageoff', '1');        // the page itself is shown only on request
  if (prop('side')) root.style.setProperty('--wbf-side', prop('side') + 'px');
  try { prop('build').call(S, { top: TOP, side: narrow ? TOP : SIDE, foot: FOOT }); } catch (e) { if (w.console) console.warn('Timeslip:', e); }
  if (!narrow && SIDE.childNodes.length) {
    doc.body.appendChild(SIDE);
    root.classList.add('wbf-has-side');
    if (prop('sideRight')) root.classList.add('wbf-side-right');
    if (prop('frame')) root.classList.add('wbf-framed');
    else SIDE.style.setProperty('top', (TOP.offsetHeight + 10) + 'px', 'important');
    doc.body.style.setProperty('min-height', (TOP.offsetHeight + SIDE.offsetHeight + 60) + 'px', 'important');
  }
  var title = prop('title');
  doc.title = title ? title.call(S, origTitle) : origTitle;
  if (prop('sparkles') && O.sparkles !== false && !calm) sparkleTrail();
  // Before 1993 pages made no sound: music playing in another era stops here (the music button
  // still works if you ask for it). From 1993 on it keeps playing, in this era's style.
  if (snd.on) { if (E.year < 1993) stopMusic(); else playMusic(prop('tune') || 'ambient'); }
  var splash = prop('splash');
  if (first && splash && O.splash !== false && !O.auto) splash.call(S);
  if (bar) bar.update();
  w.scrollTo(0, 0);
}

// ---- Things several eras share -------------------------------------------------------------------
function sparkleTrail() {
  var marks = ['\u2726', '\u2727', '\u2605', '\u2736', '\u272A'], colors = ['#ff0', '#0ff', '#f0f', '#fff', '#f90', '#6f6'], last = 0;
  function move(e) {
    var now = Date.now();
    if (now - last < 40) return;
    last = now;
    var s = el('span', 'wbf-keep wbf-sparkle', pick(marks));
    s.style.cssText = 'font-size:' + (10 + Math.random() * 12) + 'px;color:' + pick(colors) + ';left:' + (e.clientX + Math.random() * 10 - 5) + 'px;top:' + (e.clientY + Math.random() * 10 - 5) + 'px;opacity:1';
    doc.body.appendChild(s);
    w.requestAnimationFrame(function () { s.style.transform = 'translateY(24px) scale(.2)'; s.style.opacity = '0'; });
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 900);
  }
  doc.addEventListener('mousemove', move, true);
  eraCleanups.push(function () { doc.removeEventListener('mousemove', move, true); });
}

// A list of the page's own navigation links, for sidebars, tab bars and tag clouds.
function navList(cls, max, wrap) {
  if (!PAGE.nav.length) return null;
  var box = el(wrap || 'ul', cls);
  PAGE.nav.slice(0, max || 14).forEach(function (n) {
    var a = el('a'); a.href = n.h; a.textContent = n.t;
    if (wrap === 'div' || wrap === 'p') { box.appendChild(a); box.appendChild(doc.createTextNode(' ')); }
    else { var li = el('li'); li.appendChild(a); box.appendChild(li); }
  });
  return box;
}

// Visitor counter that really counts: one per site, kept in local storage, on top of a made-up
// head start so it never reads "3".
var visits = null, visitWaiters = [];
sget('count:' + host, 0, function (n) {
  n = (parseInt(n, 10) || 0) + 1;
  sset('count:' + host, n);
  visits = 1000 + (hash(host) % 90000) + n;
  visitWaiters.splice(0).forEach(function (f) { f(visits); });
});
function withVisits(f) { if (visits != null) f(visits); else visitWaiters.push(f); }
function counter(digitCss, width) {
  var box = el('span', 'wbf-counter');
  withVisits(function (v) {
    box.innerHTML = String(v).padStart(width || 6, '0').split('').map(function (d) { return '<span style="' + digitCss + '">' + d + '</span>'; }).join('');
  });
  return box;
}

// Guestbook: entries are saved on this computer only, per site.
function guestbook(o) {
  var box = el('div', 'wbf-gb');
  box.innerHTML = '<div class="wbf-gb-title">' + esc(o.title) + '</div><div class="wbf-gb-list"></div>' +
    '<form class="wbf-gb-form"><input type="text" maxlength="30" aria-label="Your name" placeholder="' + esc(o.name || 'Your name') + '"> ' +
    '<input type="text" maxlength="140" size="28" aria-label="Your message" placeholder="' + esc(o.msg || 'Your message') + '"> <button type="submit">' + esc(o.button || 'Sign!') + '</button></form>' +
    '<div class="wbf-gb-note">' + esc(o.note || 'Entries stay on this computer.') + '</div>';
  var list = box.querySelector('.wbf-gb-list'), form = box.querySelector('form'), ins = form.querySelectorAll('input');
  var mine = [];
  function draw() {
    list.textContent = '';
    (o.seeds || []).concat(mine).slice(-8).forEach(function (en) {
      var row = el('div', 'wbf-gb-row');
      var who = el('b'); who.textContent = en.n + (o.sep || ': ');
      var what = el('span'); what.textContent = en.m;
      row.appendChild(who); row.appendChild(what);
      list.appendChild(row);
    });
  }
  sget('gb:' + host, [], function (arr) { mine = Array.isArray(arr) ? arr : []; draw(); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var n = ins[0].value.trim() || 'Anonymous', m = ins[1].value.trim();
    if (!m) return;
    mine.push({ n: n.slice(0, 30), m: m.slice(0, 140), t: Date.now() });
    mine = mine.slice(-50);
    sset('gb:' + host, mine);
    ins[1].value = '';
    draw();
  });
  // keep typing here from setting off the page's keyboard shortcuts, or the era keys
  ['keydown', 'keyup', 'keypress'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); });
  return box;
}

// For styles that put the page away: a button that brings it back, and puts it away again.
function humanToggle(showLabel, hideLabel, cls) {
  var b = el('button', 'wbf-human' + (cls ? ' ' + cls : '')); b.type = 'button';
  function label() { b.textContent = root.hasAttribute('data-wbf-human') ? hideLabel : showLabel; }
  b.addEventListener('click', function () {
    if (root.hasAttribute('data-wbf-human')) root.removeAttribute('data-wbf-human'); else root.setAttribute('data-wbf-human', '1');
    label();
  });
  label();
  return b;
}
function quiet(box) { ['keydown', 'keyup', 'keypress'].forEach(function (t) { box.addEventListener(t, function (e) { e.stopPropagation(); }); }); return box; }
function tiled(inner, size) {
  var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '">' + inner + '</svg>';
  return 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")';
}
var RAINBOW = 'linear-gradient(90deg,#f00,#fa0,#ff0,#0c0,#09f,#60f,#f0f)';

// ===== 40-bar.js =====
// ---- The era dial: a small control bar that stays put while the page around it changes decade ---
// It lives in a shadow root, so neither the page's CSS nor an era's CSS can restyle it.
var bar = null;
function makeBar() {
  var hostEl = el('div', 'wbf-keep wbf-bar-host');
  var css = { position: 'fixed', left: '50%', bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))', transform: 'translateX(-50%)', 'z-index': '2147483647', margin: '0', padding: '0', border: '0', background: 'none', width: 'auto', height: 'auto', display: 'block', opacity: '1', visibility: 'visible', filter: 'none', 'max-width': 'calc(100vw - 16px)' };
  Object.keys(css).forEach(function (k) { hostEl.style.setProperty(k, css[k], 'important'); });
  var sh = hostEl.attachShadow({ mode: 'open' });
  sh.innerHTML =
    '<style>' +
    ':host{all:initial}' +
    '*{box-sizing:border-box}' +
    '.bar{display:flex;align-items:center;gap:4px;background:#15161a;color:#f1f1f4;border:1px solid #4a4b55;border-radius:999px;padding:5px 8px;' +
      'font:13px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.5);white-space:nowrap}' +
    'button,a{all:unset;box-sizing:border-box;cursor:pointer;padding:7px 10px;border-radius:999px;min-width:30px;min-height:30px;text-align:center;color:#f1f1f4;font:inherit;display:inline-flex;align-items:center;justify-content:center;gap:5px}' +
    'button:hover,a:hover{background:#2d2e37}' +
    'button:focus-visible,a:focus-visible{outline:2px solid #7fffd4;outline-offset:1px}' +
    'button[aria-pressed=true]{background:#1f5b4c}' +
    '.when{display:flex;flex-direction:column;align-items:center;width:150px;padding:0 4px;overflow:hidden}' +
    '.year{font:700 15px/1.1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#7fffd4;font-variant-numeric:tabular-nums}' +
    '.name{font-size:11px;color:#c9cad3;max-width:100%;overflow:hidden;text-overflow:ellipsis}' +
    '.ticks{display:flex;gap:4px;align-items:center;padding:0 6px}' +
    '.ticks button{min-width:0;min-height:0;width:9px;height:9px;padding:0;border-radius:50%;background:#555661}' +
    '.ticks button.on{background:#7fffd4}' +
    '.ticks button.future{border-radius:2px}' +
    '.sep{width:1px;height:20px;background:#4a4b55;margin:0 2px}' +
    '.style{border:1px solid #4a4b55;font-size:12px;padding:5px 10px;width:200px;justify-content:flex-start;overflow:hidden}.style b{color:#7fffd4;font-weight:600;flex:none}.sn{overflow:hidden;text-overflow:ellipsis}' +
    // every part keeps its slot, shown or not, so the dial is the same size in every era
    '.gone{visibility:hidden;pointer-events:none}' +
    '.real{color:#9ccfff;width:118px}' +
    // sizes follow the screen the dial is on (see place), not the page's layout width
    '.bar.mid .ticks{display:none}' +
    // phones: the essentials only, with the style button as just its arrow
    '.bar.small .name,.bar.small .real,.bar.small .never,.bar.small .sep,.bar.small .sn{display:none}.bar.small .when{width:56px}.bar.small .style{width:40px;padding:5px 0;justify-content:center}.bar.small{gap:2px}.bar.small button,.bar.small a{min-width:36px;min-height:36px}' +
    '</style>' +
    '<div class="bar" role="toolbar" aria-label="Timeslip era dial">' +
      '<button class="prev" title="Earlier era  [" aria-label="Earlier era">\u25C0</button>' +
      '<div class="when" aria-live="polite"><span class="year"></span><span class="name"></span></div>' +
      '<button class="next" title="Later era  ]" aria-label="Later era">\u25B6</button>' +
      '<div class="ticks"></div>' +
      '<button class="style" title="Another style from this era"></button>' +
      '<span class="sep"></span>' +
      '<button class="music" title="Music" aria-pressed="false">\u266A</button>' +
      '<a class="real" target="_blank" rel="noopener" title="Open the Internet Archive\u2019s real capture of this page"></a>' +
      '<button class="never" title="Never run Timeslip on this site">Never here</button>' +
      '<button class="quit" title="Back to the present (turn the filter off)" aria-label="Turn the filter off">\u2715</button>' +
    '</div>';
  var $ = function (q) { return sh.querySelector(q); };
  var ticks = $('.ticks');
  ERAS.forEach(function (E) {
    var b = el('button', E.future ? 'future' : '');
    b.title = E.label + ' \u00b7 ' + E.name; b.setAttribute('aria-label', E.label + ', ' + E.name);
    b.addEventListener('click', function () { choose(E.id); });
    ticks.appendChild(b);
  });
  function idx() { return ERAS.indexOf(cur); }
  function choose(id) { sset('era', id); tell({ type: 'wbf-era', era: id }); setEra(id, false); }
  function stepEra(d) { var i = Math.max(0, Math.min(ERAS.length - 1, idx() + d)); if (ERAS[i] !== cur) choose(ERAS[i].id); }
  $('.style').addEventListener('click', function () { nextStyle(); });
  $('.prev').addEventListener('click', function () { stepEra(-1); });
  $('.next').addEventListener('click', function () { stepEra(1); });
  $('.music').addEventListener('click', function () {
    if (snd.on) stopMusic(); else playMusic((cur && prop('tune')) || 'ambient');
    update();
  });
  $('.quit').addEventListener('click', function () { if (w[KEY]) { w[KEY].off(); w[KEY] = null; } tell({ type: 'wbf-off' }); });
  $('.never').addEventListener('click', function () {
    tell({ type: 'wbf-exclude', host: w.location.hostname });
    if (w[KEY]) { w[KEY].off(); w[KEY] = null; }
    tell({ type: 'wbf-off' });
  });
  if (!ext) $('.never').style.display = 'none';
  function key(e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (e.key === '[') stepEra(-1); else if (e.key === ']') stepEra(1); else if (e.key === '\\') nextStyle();
  }
  doc.addEventListener('keydown', key, true);
  cleanups.push(function () { doc.removeEventListener('keydown', key, true); });

  function update() {
    var i = idx(), E = cur;
    $('.year').textContent = E.label;
    $('.name').textContent = E.name;
    $('.prev').disabled = i <= 0; $('.next').disabled = i >= ERAS.length - 1;
    $('.prev').style.opacity = i <= 0 ? '.35' : '1'; $('.next').style.opacity = i >= ERAS.length - 1 ? '.35' : '1';
    Array.prototype.forEach.call(ticks.children, function (b, k) { b.className = (ERAS[k].future ? 'future ' : '') + (k === i ? 'on' : ''); });
    var sb = $('.style'), many = E.styles.length > 1 && curStyle;
    sb.classList.toggle('gone', !many);
    if (many) {
      var at = E.styles.indexOf(curStyle) + 1;
      sb.innerHTML = '<b>\u21BB</b><span class="sn"> ' + esc(curStyle.name) + '</span>';
      var why = PAGE.kind === 'general' ? '' : ' This looks like a ' + ({ news: 'news', reference: 'reference', code: 'code', shop: 'shopping', social: 'social', media: 'media', personal: 'personal', corporate: 'company', app: 'web app' }[PAGE.kind]) + ' site, which decides the style that opens first.';
      sb.title = 'Style ' + at + ' of ' + E.styles.length + ' for ' + E.label + '. Click for the next one.' + why;
      sb.setAttribute('aria-label', E.label + ' style: ' + curStyle.name + '. Click for the next style.');
    }
    $('.music').setAttribute('aria-pressed', snd.on ? 'true' : 'false');
    $('.music').title = snd.on ? 'Music is on. Click to stop it.' : 'Play this era\u2019s music';
    var real = $('.real');
    var here = w.location.origin + w.location.pathname;      // no query string or fragment: those can hold private tokens
    if (E.year >= 1996 && !E.future && E.id !== 'now' && /^https?:/.test(w.location.protocol)) {
      real.classList.remove('gone');
      real.textContent = 'Real ' + E.year + ' \u2197';
      real.href = 'https://web.archive.org/web/' + E.year + '0615000000/' + here;
    } else if (E.year >= 1985 && !E.future && E.id !== 'now' && /^https?:/.test(w.location.protocol)) {
      real.classList.remove('gone');
      real.textContent = 'Earliest \u2197';
      real.href = 'https://web.archive.org/web/19960101000000/' + here;
    } else {
      real.classList.add('gone'); real.removeAttribute('href');
    }
  }
  // Keep the dial the same size on the screen. On a phone a page wider than the screen is shown zoomed
  // out, and a pinch zooms in, and either would shrink or swell a fixed bar; so it is drawn at the
  // inverse of the zoom, at the bottom of what is actually visible.
  var barEl = $('.bar');
  function place() {
    var v = w.visualViewport, sw = v ? v.width * v.scale : w.innerWidth;
    barEl.classList.toggle('mid', sw < 900);
    barEl.classList.toggle('small', sw < 760);
    if (!v || Math.abs(v.scale - 1) < 0.01) {
      ['left', 'top', 'transform-origin'].forEach(function (k) { hostEl.style.removeProperty(k); });
      hostEl.style.setProperty('left', '50%', 'important');
      hostEl.style.setProperty('bottom', 'calc(14px + env(safe-area-inset-bottom, 0px))', 'important');
      hostEl.style.setProperty('transform', 'translateX(-50%)', 'important');
      hostEl.style.setProperty('max-width', 'calc(100vw - 16px)', 'important');
      return;
    }
    var k = 1 / v.scale;
    hostEl.style.setProperty('left', (v.offsetLeft + v.width / 2) + 'px', 'important');
    hostEl.style.setProperty('top', (v.offsetTop + v.height) + 'px', 'important');
    hostEl.style.setProperty('bottom', 'auto', 'important');
    hostEl.style.setProperty('transform-origin', '0 0', 'important');
    hostEl.style.setProperty('transform', 'scale(' + k + ') translate(-50%, calc(-100% - 14px - env(safe-area-inset-bottom, 0px)))', 'important');
    hostEl.style.setProperty('max-width', (sw - 16) + 'px', 'important');
  }
  if (w.visualViewport) {
    w.visualViewport.addEventListener('resize', place);
    w.visualViewport.addEventListener('scroll', place);
    cleanups.push(function () { w.visualViewport.removeEventListener('resize', place); w.visualViewport.removeEventListener('scroll', place); });
  }
  w.addEventListener('resize', place);
  cleanups.push(function () { w.removeEventListener('resize', place); });
  root.appendChild(hostEl);
  place();
  cleanups.push(function () { if (hostEl.parentNode) hostEl.parentNode.removeChild(hostEl); });
  return { update: update, el: hostEl };
}

// ===== 50-common.js =====
// ---- Shared by the eras ------------------------------------------------------------------------------
var NOWD = new Date();
var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function dateIn(year) { return DAYS[NOWD.getDay()] + ', ' + MONTHS[NOWD.getMonth()] + ' ' + NOWD.getDate() + ', ' + year; }
function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function two(n) { return (n < 10 ? '0' : '') + n; }
function splashScreen(cssText, html) {
  var s = el('div', 'wbf-keep wbf-splash', html);
  s.style.cssText = cssText;
  doc.body.appendChild(s);
  return s;
}
// A timer that stops when the era or style changes.
function every(ms, f) { var t = setInterval(f, ms); eraCleanups.push(function () { clearInterval(t); }); return t; }
function rule(n, ch) { return new Array(n + 1).join(ch); }

// ===== 51-era-1934.js =====
// ---- 1934 to 1945: the web before computers. ------------------------------------------------------
// Two attempts to link the world's knowledge with paper and film. In 1934 Paul Otlet's Mundaneum in
// Brussels kept a universal card index and answered questions by post. In 1945 Vannevar Bush
// imagined the Memex, a desk of microfilm in which a reader could tie documents together into trails.

// Universal Decimal Classification, the scheme Otlet's index used, roughly by kind of page.
var UDC = { news: '070', reference: '030', code: '004', shop: '658.8', social: '316', media: '791', personal: '929', corporate: '658', app: '004.4', general: '0' };
function udc() { return UDC[PAGE.kind] || '0'; }

era({
  id: 'archive', year: 1934, label: '1934', name: 'Before computers', tune: null, navhide: true, headhide: true, noembed: true,
  styles: [
    // The card index: every paragraph is a card, every heading a divider, the site a drawer.
    { id: 'cards', name: 'Card index (1934)', fits: ['reference', 'news', 'personal', 'general'], dither: 'gray',
      title: function () { return 'R\u00e9pertoire \u2014 ' + PAGE.site + ' \u2014 ' + udc(); },
      css: function () {
        var wood = 'repeating-linear-gradient(90deg,#6b4423 0 3px,#744a26 3px 9px,#6a4322 9px 11px,#7a4f29 11px 22px)';
        return 'html{background:#5a381c ' + wood + '}' +
          'body{background:transparent;color:#2b2620;font-family:"American Typewriter","Courier Prime","Courier New",Courier,monospace;font-size:15px;line-height:24px;max-width:700px;padding:0 20px 90px;counter-reset:wbfcard}' +
          ':is(p,blockquote,figure,table,pre,li:not(li li)):not([data-wbf-strip] *),h1,h2,h3{position:relative;background:#fbf6e4 repeating-linear-gradient(transparent 0 23px,#c7d6e6 23px 24px);background-position:0 6px;border:1px solid #d6caa8;' +
            'box-shadow:0 2px 3px rgba(0,0,0,.35);padding:34px 22px 16px;margin:12px 0;list-style:none;counter-increment:wbfcard}' +
          ':is(p,blockquote,figure,table,pre,li:not(li li)):not([data-wbf-strip] *)::before{content:"' + udc() + ' \\00B7  " counter(wbfcard);position:absolute;left:22px;top:7px;font-size:11px;color:#a23b2a;letter-spacing:1px}' +
          ':is(p,blockquote,figure,table,pre,li:not(li li)):not([data-wbf-strip] *)::after{content:"";position:absolute;left:50%;bottom:6px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:#5a381c;box-shadow:inset 0 1px 2px #000}' +
          ':is(p,blockquote,figure,table,pre,li:not(li li)):not([data-wbf-strip] *){border-top:4px solid #fbf6e4;box-shadow:0 2px 3px rgba(0,0,0,.35),inset 0 26px 0 -24px #d66}' +
          'h1,h2,h3{background:#e2cf98;border-color:#bfa86c;font-weight:bold;text-transform:uppercase;letter-spacing:2px;font-size:16px;line-height:24px;padding:16px 22px 12px;margin:30px 0 10px;border-radius:0 12px 0 0}' +
          'h1::before,h2::before,h3::before{content:"DIVIDER " counter(wbfcard);position:absolute;right:16px;top:-14px;background:#e2cf98;border:1px solid #bfa86c;border-bottom:0;border-radius:6px 6px 0 0;padding:0 10px;font-size:10px;letter-spacing:1px;line-height:14px}' +
          'h4,h5,h6{font-size:15px;text-decoration:underline}' +
          'a:link,a:visited,a:link *,a:visited *{color:#1b3a6b;text-decoration:underline;text-decoration-style:dotted}a:hover{background:#f2e49b}' +
          'img[data-wbf-pic]{max-width:min(100%,300px);border:10px solid #f4efe0;box-shadow:0 2px 4px rgba(0,0,0,.4);transform:rotate(-1.2deg);margin:16px auto;background:#f4efe0;filter:url(#wbf-gray) sepia(.55) contrast(1.1)}' +
          'img:not([data-wbf-pic]),svg,iframe,video{display:none}' +
          'button,input[type=submit],input[type=button]{background:#e2cf98;color:#2b2620;border:1px solid #8a7240;font:13px "Courier New",monospace;padding:2px 10px}' +
          'input,textarea,select{background:#fbf6e4;color:#2b2620;border:1px solid #8a7240;font:13px "Courier New",monospace}' +
          'td,th{border-bottom:1px solid #d6caa8}hr{border:0;height:0;margin:20px 0;background:none}' +
          '.wbf-top{padding:30px 0 6px}.wbf-drawer{background:#7a4f29 linear-gradient(#8a5a30,#6b4423);border:2px solid #4a2c14;border-radius:4px;padding:22px;text-align:center;box-shadow:inset 0 2px 0 rgba(255,255,255,.15),0 4px 10px rgba(0,0,0,.5)}' +
          '.wbf-plate{display:inline-block;background:linear-gradient(#e9cf7a,#b8932f);border:2px solid #7d6220;border-radius:3px;padding:6px 18px;box-shadow:inset 0 1px 0 #fff4c4,0 2px 3px rgba(0,0,0,.5);font:bold 13px Georgia,serif;letter-spacing:2px;color:#3a2a08;text-transform:uppercase}' +
          '.wbf-plate i{display:block;font:12px "Courier New",monospace;font-style:normal;letter-spacing:1px;margin-top:2px}' +
          '.wbf-pull{width:70px;height:16px;margin:14px auto 0;border-radius:0 0 30px 30px;background:linear-gradient(#e9cf7a,#8a6c22);box-shadow:0 3px 4px rgba(0,0,0,.5)}' +
          '.wbf-ask{background:#f6efd6;border:1px solid #bfa86c;margin:16px 0 0;padding:14px 18px;font-size:14px;box-shadow:0 2px 3px rgba(0,0,0,.35)}' +
          '.wbf-ask b{display:block;font:bold 12px Georgia,serif;letter-spacing:3px;text-transform:uppercase;margin-bottom:6px}.wbf-ask input[type=text]{width:60%}.wbf-ask p{all:unset;display:block;margin-top:8px;color:#8a3b2a}' +
          '.wbf-foot{color:#e9d9b8;font-size:12px;line-height:18px;margin-top:40px;text-align:center}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-drawer', '<div class="wbf-plate">' + esc(PAGE.site) + '<i>U.D.C. ' + esc(udc()) + ' \u00b7 ' + num(PAGE.words) + ' words on cards</i></div><div class="wbf-pull"></div>'));
        var ask = quiet(el('form', 'wbf-ask', '<b>Enquiries by post or telegram</b>Your question: <input type="text" aria-label="Your question"> <button type="submit">Send by telegram</button><p></p>'));
        ask.addEventListener('submit', function (e) {
          e.preventDefault();
          var q = ask.querySelector('input').value.trim(), out = ask.querySelector('p');
          if (!q) return;
          var hits = 0, low = q.toLowerCase();
          Array.prototype.forEach.call(doc.querySelectorAll('p,li,h1,h2,h3'), function (n) { if (!n.closest('.wbf-keep') && (n.textContent || '').toLowerCase().indexOf(low) >= 0) hits++; });
          out.textContent = 'TELEGRAM RECEIVED STOP ' + hits + ' CARDS FOUND STOP COPIES WILL BE POSTED TO YOU IN SIX TO EIGHT WEEKS STOP';
          if (hits && w.find) w.find(q);
        });
        T.top.appendChild(ask);
        T.foot.innerHTML = 'R\u00e9pertoire Bibliographique Universel \u00b7 Brussels \u00b7 ' + dateIn(1934) + '<br>Paul Otlet and Henri La Fontaine\u2019s card index answered questions by post. This drawer was filed from ' + esc(PAGE.host) + '.';
      } },

    // The Memex: the page on lit microfilm, a trail of what it links to, levers to move through it.
    { id: 'memex', name: 'Memex desk (1945)', fits: ['code', 'media', 'app', 'shop', 'social', 'corporate'], side: 210, sideRight: true, frame: true,
      title: function () { return 'MEMEX \u00b7 ' + PAGE.site; },
      css: function () {
        return 'html{background:#2a1d12 radial-gradient(120% 80% at 50% 0%,#5a4330,#2a1d12 70%);background-attachment:fixed}' +
          'body{background:#e9d39a radial-gradient(ellipse at 50% 40%,#fbedc2 0%,#e7cf93 55%,#bf9d5a 100%);color:#2e2010;font-family:"Times New Roman",Times,serif;font-size:16px;line-height:1.45;max-width:980px;padding:24px 34px 80px;margin:26px auto 90px;' +
            'border:18px solid #3a2a1a;border-radius:10px;box-shadow:inset 0 0 0 2px #8a6a3a,inset 0 0 80px rgba(80,40,0,.45),0 12px 40px rgba(0,0,0,.7);counter-reset:wbfframe}' +
          'body>*:not(.wbf-keep){filter:sepia(.55) contrast(1.08)}' +
          'h1,h2,h3{font-family:"Times New Roman",serif;color:#2e2010;counter-increment:wbfframe;border-top:1px solid rgba(46,32,16,.35);padding-top:8px}' +
          'h1::before,h2::before,h3::before{content:"FRAME " counter(wbfframe) "  \\00B7  ";font:11px "Courier New",monospace;letter-spacing:2px;color:#7a5a2a;vertical-align:middle}' +
          'h1{font-size:28px}h2{font-size:22px}h3{font-size:18px}' +
          'a:link,a:visited,a:link *,a:visited *{color:#5a2a08;text-decoration:underline}a:hover{background:rgba(90,42,8,.15)}' +
          'img[data-wbf-pic]{max-width:min(100%,360px);filter:grayscale(1) sepia(.8) contrast(1.15) brightness(.95);border:1px solid #7a5a2a;margin:12px auto}' +
          'svg,iframe,video{display:none}hr{border:0;border-top:1px dashed #7a5a2a;height:0;margin:16px 0;background:none}' +
          'button,input[type=submit],input[type=button]{background:#3a2a1a;color:#e9d39a;border:2px outset #6a5030;font:12px "Courier New",monospace;padding:3px 10px}' +
          'input,textarea,select{background:#fbedc2;color:#2e2010;border:1px solid #7a5a2a;font:13px "Times New Roman",serif}' +
          '.wbf-top{margin:-24px -34px 18px;padding:12px 34px;background:#3a2a1a;color:#d8b86a;display:flex;justify-content:space-between;align-items:center;font:11px "Courier New",monospace;letter-spacing:2px;text-transform:uppercase}' +
          '.wbf-top b{font:bold 15px Georgia,serif;letter-spacing:6px;color:#f0d48a}' +
          '.wbf-side{position:fixed;top:60px;right:16px;width:210px;max-height:calc(100vh - 140px);overflow:auto;background:#3a2a1a;color:#d8b86a;border:3px solid #5a4330;border-radius:6px;padding:12px;font:11px/1.5 "Courier New",monospace;box-shadow:0 6px 20px rgba(0,0,0,.6)}' +
          '.wbf-side h6{font:bold 12px Georgia,serif;letter-spacing:4px;color:#f0d48a;margin:0 0 8px}.wbf-side ol{margin:0;padding:0;list-style:none}' +
          '.wbf-side li{margin:0 0 7px;padding-left:10px;border-left:2px solid #8a6a3a}.wbf-side li b{color:#f0d48a;font-weight:normal}.wbf-side a:link,.wbf-side a:visited{color:#e9d39a;text-decoration:none}.wbf-side a:hover{text-decoration:underline}' +
          '.wbf-levers{display:flex;gap:8px;margin:10px 0 0}.wbf-levers button{flex:1}' +
          '.wbf-foot{margin:40px -34px -80px;padding:14px 34px;background:#3a2a1a;color:#d8b86a;font:11px/1.6 "Courier New",monospace}' +
          '@media (max-width:640px){body{border-width:8px;padding:16px 14px 70px;margin:8px auto 80px}.wbf-top{margin:-16px -14px 14px;padding:10px 14px;flex-wrap:wrap;gap:4px}.wbf-foot{margin:30px -14px -70px;padding:12px 14px}}';
      },
      build: function (T) {
        T.top.innerHTML = '<span>Projection position 1</span><b>MEMEX</b><span>Reel ' + (hash(host) % 900 + 100) + ' \u00b7 ' + esc(PAGE.host) + '</span>';
        var trail = el('div', '', '<h6>TRAIL</h6>'), ol = el('ol');
        var letters = (PAGE.site.replace(/[^A-Za-z]/g, '').toUpperCase() + 'XXX').slice(0, 3);
        (PAGE.heads.length ? PAGE.heads : PAGE.nav.map(function (n) { return { t: n.t, h: n.h }; })).slice(0, 14).forEach(function (h, i) {
          var li = el('li'), a = el(h.h ? 'a' : 'span'); if (h.h) a.href = h.h; a.textContent = clip(h.t, 70);
          li.appendChild(el('b', '', letters + '-' + (i + 1) + '  ')); li.appendChild(a); ol.appendChild(li);
        });
        trail.appendChild(ol); T.side.appendChild(trail);
        var lev = el('div', 'wbf-levers');
        [['\u25B2 Lever', -1], ['Lever \u25BC', 1]].forEach(function (b) {
          var x = el('button', '', b[0]); x.type = 'button';
          x.addEventListener('click', function () { w.scrollBy({ top: b[1] * w.innerHeight * 0.85, behavior: calm ? 'auto' : 'smooth' }); });
          lev.appendChild(x);
        });
        T.side.appendChild(lev);
        T.foot.innerHTML = 'After Vannevar Bush, \u201cAs We May Think\u201d (1945): a desk that stores a reader\u2019s books on microfilm, and lets him tie any two items together into a trail. This trail was made from the headings of ' + esc(PAGE.host) + '.';
      } }
  ]
});

// ===== 52-era-1969.js =====
// ---- 1969: the ARPANET. There is no screen; the page comes out of a printer. -------------------------
// On 29 October 1969 the first message between two ARPANET hosts was "LOGIN", and the receiving
// machine crashed after "LO". Terminals were Teletypes printing ten characters a second onto a roll of
// paper, in capitals only. Later in the decade big jobs came off line printers onto green-bar paper.

// The page's words in reading order: headings and paragraphs, as plain capitals.
function readingOrder(max) {
  var out = [], seenT = {};
  Array.prototype.forEach.call(doc.querySelectorAll('h1,h2,h3,[data-wbf-h],p,li'), function (n) {
    if (out.length >= max) return;
    if (n.closest('.wbf-keep,[data-wbf-hide],[data-wbf-none],nav,footer,[data-wbf-head],[data-wbf-nav],button,label')) return;
    if (/^LI$/.test(n.tagName) && n.querySelector('p,h1,h2,h3')) return;
    var head = /^H[1-3]$/.test(n.tagName) || n.hasAttribute('data-wbf-h');
    if (!head && n.parentNode && n.parentNode.closest && n.parentNode.closest('p,li')) return;
    var t = clip(n.innerText || n.textContent || '', head ? 140 : 600);
    if (t.length < (head ? 6 : 30) || seenT[t]) return;
    seenT[t] = 1;
    var a = head ? (n.closest('a[href]') || n.querySelector('a[href]')) : null;
    out.push({ t: t.toUpperCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/[^\x20-\x5f]/g, ''), head: head, h: a ? a.href : '' });
  });
  return out;
}
function wrapCols(t, cols) {
  var words = t.split(/\s+/), lines = [], line = '';
  words.forEach(function (wd) { if ((line + ' ' + wd).trim().length > cols && line) { lines.push(line); line = wd; } else line = (line + ' ' + wd).trim(); });
  if (line) lines.push(line);
  return lines;
}

era({
  id: 'teletype', year: 1969, label: '1969', name: 'The page by wire', tune: 'teletype', navhide: true, headhide: true, noembed: true,
  styles: [
    // The Teletype: the page types itself out, ten characters a second, onto a paper roll.
    { id: 'tty', name: 'Teletype printout', fits: ['news', 'reference', 'personal', 'social', 'general'], pageoff: true,
      title: function () { return 'TTY1: ' + PAGE.host.toUpperCase(); },
      css: function () {
        return 'html{background:#5d5a52 linear-gradient(#6b675e,#4a4740);background-attachment:fixed}' +
          'body{background:transparent;max-width:none;padding:0 0 120px}' +
          '.wbf-top{max-width:760px;margin:0 auto}' +
          '.wbf-roll{background:#f3edcf linear-gradient(90deg,rgba(0,0,0,.06),transparent 6%,transparent 94%,rgba(0,0,0,.06));min-height:70vh;padding:40px 46px 60px;box-shadow:0 0 18px rgba(0,0,0,.5);position:relative}' +
          '.wbf-roll::before{content:"";position:absolute;left:0;right:0;top:0;height:18px;background:repeating-linear-gradient(90deg,transparent 0 10px,rgba(0,0,0,.05) 10px 11px)}' +
          '.wbf-paper{margin:0;white-space:pre-wrap;font:16px/22px "Courier Prime","Courier New",Courier,monospace;color:#1d1b19;letter-spacing:.5px;text-shadow:0 0 1px rgba(0,0,0,.45);overflow-wrap:anywhere}' +
          '.wbf-paper a:link,.wbf-paper a:visited{color:#1d1b19;text-decoration:underline}.wbf-paper .wbf-dim{color:#6a645a}' +
          '.wbf-head{display:inline-block;width:10px;height:18px;background:#1d1b19;vertical-align:-3px;animation:wbfCursor .6s steps(1) infinite}' +
          '.wbf-ctl{position:sticky;top:0;z-index:3;display:flex;gap:8px;align-items:center;justify-content:center;background:#3b3934;color:#d9d3bd;padding:8px;font:12px "Courier New",monospace;letter-spacing:1px}' +
          '.wbf-ctl button{background:#d9d3bd;color:#1d1b19;border:0;border-radius:3px;padding:4px 10px;font:bold 12px "Courier New",monospace;cursor:pointer}.wbf-ctl button[aria-pressed=true]{background:#f2b84b}' +
          '.wbf-human{background:#d9d3bd;color:#1d1b19;border:0;border-radius:3px;padding:4px 10px;font:bold 12px "Courier New",monospace;cursor:pointer}' +
          'html[data-wbf-human] body{max-width:760px;padding:0 20px 120px;background:#f3edcf;font:15px/22px "Courier New",monospace;color:#1d1b19;text-transform:uppercase}' +
          '.wbf-foot{max-width:760px;margin:20px auto 0;color:#d9d3bd;font:12px/1.5 "Courier New",monospace;text-align:center}' +
          '@media (max-width:640px){.wbf-roll{padding:28px 18px 40px}.wbf-paper{font-size:13px;line-height:19px}.wbf-ctl{flex-wrap:wrap}}';
      },
      build: function (T) {
        var ctl = el('div', 'wbf-ctl', '<span>110 BAUD \u00b7 ASR-33</span>');
        var roll = el('div', 'wbf-roll'), paper = el('pre', 'wbf-paper'), headEl = el('span', 'wbf-head');
        roll.appendChild(paper); paper.appendChild(headEl);
        T.top.appendChild(ctl); T.top.appendChild(roll);
        // What gets printed: a log-in (the first one failed), then the page, then its links.
        var d = new Date(), hhmm = two(d.getHours()) + two(d.getMinutes());
        var job = [
          { t: 'LO' }, { t: '\n\n*** HOST NOT RESPONDING ***\n\n', dim: true, pause: 1800 },
          { t: 'LOGIN GUEST\n' }, { t: 'CONNECTED TO ' + PAGE.host.toUpperCase() + ' VIA IMP 4  ' + hhmm + '  ' + (d.getMonth() + 1) + '/' + d.getDate() + '/69\n', dim: true },
          { t: 'READY\n\n' }, { t: 'TYPE ' + PAGE.site.toUpperCase().replace(/[^A-Z0-9]+/g, '.').replace(/^\.|\.$/g, '').slice(0, 20) + '.TXT\n\n' }
        ];
        readingOrder(48).forEach(function (b) {
          var lines = wrapCols(b.t, 64);
          if (b.head) job.push({ t: '\x07' + lines.join('\n') + '\n', h: b.h, under: true });
          else job.push({ t: lines.join('\n') + '\n\n' });
        });
        var links = PAGE.nav.slice(0, 10);
        if (links.length) { job.push({ t: '\nSEE ALSO:\n', dim: true }); links.forEach(function (n, i) { job.push({ t: '  ' + (i + 1) + '. ' + n.t.toUpperCase().replace(/[^\x20-\x5f]/g, '') + '\n', h: n.h }); }); }
        job.push({ t: '\nEND OF FILE\n\x07READY\n' });
        // The printing.
        var at = 0, pos = 0, target = null, rate = calm ? 0 : 10, timer = null, waitUntil = 0;
        function nextTarget() {
          var b = job[at];
          if (b.h) { target = el('a'); target.href = b.h; }
          else target = el('span', b.dim ? 'wbf-dim' : '');
          paper.insertBefore(target, headEl);
        }
        function strike() {
          if (at >= job.length) { stop(); headEl.remove(); return false; }
          if (Date.now() < waitUntil) return true;
          if (!target) nextTarget();
          var b = job[at], ch = b.t.charAt(pos++);
          if (ch !== '\x07') target.appendChild(doc.createTextNode(ch));
          clack(ch);
          if (pos >= b.t.length) {
            at++; pos = 0; target = null;
            if (b.pause) waitUntil = Date.now() + (rate ? b.pause : 0);
          }
          return true;
        }
        function follow() { var r = headEl.getBoundingClientRect(); if (r.bottom > w.innerHeight - 140 && r.bottom < w.innerHeight + 200) w.scrollBy(0, r.bottom - w.innerHeight + 160); }
        function stop() { if (timer) clearInterval(timer); timer = null; }
        function go() {
          stop();
          if (!rate) { while (strike()) {} return; }
          var per = Math.max(1, Math.round(rate / 50));
          timer = setInterval(function () { for (var k = 0; k < per; k++) if (!strike()) return; follow(); }, 1000 / Math.min(rate, 50));
        }
        eraCleanups.push(stop);
        [['10 CPS', 10], ['100 CPS', 100], ['ALL AT ONCE', 0]].forEach(function (o) {
          var b = el('button', '', o[0]); b.type = 'button'; b.setAttribute('aria-pressed', String(o[1] === rate));
          b.addEventListener('click', function () { rate = o[1]; Array.prototype.forEach.call(ctl.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); }); go(); });
          ctl.appendChild(b);
        });
        ctl.appendChild(humanToggle('SHOW THE PAGE', 'BACK TO THE ROLL'));
        go();
        T.foot.innerHTML = 'Press \u266A on the dial to hear the machine. Ten characters a second was the real speed: a full news page took about a quarter of an hour.';
      } },

    // The line printer: the whole page at once, in capitals, on striped fanfold paper with a banner page.
    { id: 'greenbar', name: 'Line-printer listing', fits: ['code', 'app', 'shop', 'corporate', 'media'],
      title: function () { return PAGE.host.toUpperCase() + '.LST'; },
      css: function () {
        var holes = 'radial-gradient(circle at 15px 12px,#c9c6bd 5px,transparent 5.5px)';
        return 'html{background:#c9c6bd}' +
          'body{max-width:900px;padding:0 58px 60px;margin:20px auto 80px;color:#202020;font:13px/18px "Courier New",Courier,monospace;text-transform:uppercase;letter-spacing:.3px;' +
            'background:' + holes + ' left top/30px 24px repeat-y,' + holes + ' right top/30px 24px repeat-y,' +
            'linear-gradient(90deg,transparent 30px,#b9b6ac 30px 31px,transparent 31px calc(100% - 31px),#b9b6ac calc(100% - 31px) calc(100% - 30px),transparent calc(100% - 30px)),' +
            'repeating-linear-gradient(#fbfbf6 0 54px,#d8ecd3 54px 108px);box-shadow:0 3px 10px rgba(0,0,0,.3)}' +
          'h1,h2,h3,h4,h5,h6{font:inherit;font-weight:normal;text-shadow:.6px 0 0 #202020,1.2px 0 0 #202020;margin:18px 0}' +
          'h1::before,h2::before{content:"****  ";}h1::after,h2::after{content:"  ****"}' +
          'p,ul,ol,blockquote,table,figure{margin:18px 0}li{margin:0}ul{list-style:none;padding-left:4ch}li::before{content:"- "}' +
          'a:link,a:visited,a:link *,a:visited *{color:#202020;text-decoration:none}' +
          'img,svg,iframe,video,canvas:not(.wbf-sprite){display:none}' +
          'table{border:0}td,th{border:0;padding:0 2ch 0 0}hr{border:0;height:18px;margin:0;background:none}hr::before{content:"------------------------------------------------------------"}' +
          'button,input,select,textarea{background:transparent;color:#202020;border:1px solid #202020;font:inherit;text-transform:uppercase}' +
          'pre,code{font:inherit;background:none}' +
          '.wbf-banner{white-space:pre;font:7px/7px "Courier New",monospace;letter-spacing:0;margin:18px 0;overflow:hidden;text-shadow:none}' +
          '.wbf-job{white-space:pre-wrap;margin:18px 0}.wbf-foot{white-space:pre-wrap;margin-top:36px}' +
          '@media (max-width:640px){body{padding:0 40px 60px;margin:10px auto 80px;font-size:12px}}';
      },
      build: function (T) {
        // The banner page: the job's name in big letters made of letters.
        var word = PAGE.site.toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 12) || 'LISTING';
        var cv = doc.createElement('canvas'), g = cv.getContext('2d'), Wd = word.length * 9 + 4, Hd = 11;
        cv.width = Wd; cv.height = Hd;
        g.fillStyle = '#fff'; g.fillRect(0, 0, Wd, Hd); g.fillStyle = '#000'; g.font = 'bold 11px "Courier New",monospace'; g.textBaseline = 'top'; g.fillText(word, 2, 0);
        var px = g.getImageData(0, 0, Wd, Hd).data, art = '';
        for (var y = 0; y < Hd; y++) { var row = ''; for (var x = 0; x < Wd; x++) { var on = px[(y * Wd + x) * 4] < 128; row += on ? word.charAt(Math.floor((x - 2) / 9)) || 'X' : ' '; } art += row.replace(/\s+$/, '') + '\n'; }
        var b = el('div', 'wbf-banner'); b.textContent = art.replace(/^\n+|\n+$/g, ''); b.style.setProperty('font-size', Math.max(5, Math.min(12, 820 / Wd)) + 'px', 'important'); b.style.setProperty('line-height', Math.max(5, Math.min(12, 820 / Wd)) + 'px', 'important');
        T.top.appendChild(b);
        var d = new Date();
        var job = el('div', 'wbf-job'); job.textContent = 'JOB ' + (1000 + hash(host) % 9000) + '   USER GUEST   QUEUE PRINT   ' + PAGE.host.toUpperCase() + '\nSTARTED ' + two(d.getHours()) + ':' + two(d.getMinutes()) + '   ' + num(PAGE.words) + ' WORDS   ' + Math.max(1, Math.round(PAGE.words / 400)) + ' PAGES';
        T.top.appendChild(job);
        T.foot.textContent = '*** END OF LISTING ***   ' + num(PAGE.words) + ' WORDS   ' + num(PAGE.links) + ' REFERENCES\n*** PLEASE TEAR AT PERFORATION ***';
      } }
  ]
});

// ===== 53-era-1973.js =====
// ---- 1973: PLATO. A university teaching network whose users invented online community. -------------
// PLATO IV terminals had an orange plasma panel, 512 by 512 dots, with a touch screen divided into a
// 16 by 16 grid. Lessons were paged with NEXT and BACK keys; the Notes files were the first message
// boards and Talkomatic the first chat rooms. Everything glowed one colour, on black.

function platoCss() {
  var o = '#ff9a2e', grid = 'linear-gradient(rgba(255,140,30,.045) 1px,transparent 1px) 0 0/48px 48px,linear-gradient(90deg,rgba(255,140,30,.045) 1px,transparent 1px) 0 0/48px 48px';
  return 'html{background:#2b241c linear-gradient(#3a3026,#1e1913);background-attachment:fixed}' +
    'body{background:#050200;background-image:' + grid + ';color:' + o + ';font-family:"Lucida Console",Monaco,"Courier New",monospace;font-size:16px;line-height:24px;max-width:768px;min-height:100vh;padding:20px 32px 150px;margin:0 auto;' +
      'border-left:22px solid #b9aa8e;border-right:22px solid #b9aa8e;box-shadow:inset 0 0 90px rgba(255,110,0,.12),0 0 0 3px #7a6c55;text-shadow:0 0 5px rgba(255,130,20,.75),0 0 1px #ffb35c;cursor:crosshair}' +
    'h1,h2,h3{font-family:inherit;font-weight:normal;color:#ffc27a;text-align:center;letter-spacing:4px;margin:24px 0}h1{font-size:28px;line-height:36px}h2{font-size:22px;line-height:30px}h3{font-size:18px}h4,h5,h6{font-size:16px;text-decoration:underline}' +
    'a:link,a:visited,a:link *,a:visited *{color:' + o + ';text-decoration:underline;text-decoration-thickness:1px}a:hover,a:hover *{background:' + o + ';color:#050200;text-shadow:none}' +
    'b,strong{color:#ffc27a;font-weight:normal}i,em{font-style:normal;text-decoration:underline}' +
    'img[data-wbf-pic]{max-width:min(100%,320px);margin:16px auto;mix-blend-mode:screen}' +
    'img:not([data-wbf-pic]),svg,iframe,video{display:none}' +
    'ul,ol{list-style:none;padding-left:3ch}li::before{content:"\\25B8  "}' +
    'hr{border:0;border-top:1px solid ' + o + ';height:0;margin:24px 0;background:none;opacity:.6}' +
    'table{border:1px solid ' + o + '}td,th{border:1px solid rgba(255,140,30,.35)}' +
    'button,input[type=submit],input[type=button]{background:#050200;color:' + o + ';border:1px solid ' + o + ';font:14px "Lucida Console",Monaco,monospace;padding:2px 10px;text-shadow:inherit}' +
    'input,textarea,select{background:#050200;color:' + o + ';border:0;border-bottom:1px solid ' + o + ';font:16px "Lucida Console",Monaco,monospace}' +
    'pre,code{font:inherit;color:#ffc27a;background:none}' +
    '.wbf-top{margin:0 -32px 20px;padding:0 32px}.wbf-pbar{display:flex;justify-content:space-between;font-size:13px;border-bottom:1px solid rgba(255,140,30,.5);padding-bottom:6px;margin-bottom:18px}' +
    '.wbf-ptitle{text-align:center;font-size:30px;line-height:40px;letter-spacing:6px;color:#ffc27a;margin:20px 0 8px}' +
    '.wbf-psub{text-align:center;font-size:14px;margin-bottom:22px}' +
    '.wbf-index{columns:2;column-gap:40px;list-style:none;margin:0 0 16px;padding:0}.wbf-index li{break-inside:avoid;margin:0}.wbf-index li::before{content:none}.wbf-index kbd{color:#ffc27a;font:inherit}' +
    '.wbf-press{text-align:center;margin:20px 0 6px;animation:wbfBlink 1.6s steps(1) infinite}' +
    '.wbf-keys{position:fixed;left:50%;bottom:58px;transform:translateX(-50%);display:flex;gap:6px;z-index:5;background:#2b241c;padding:6px;border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.6)}' +
    '.wbf-keys button{background:#d9cfb8;color:#2b241c;border:0;border-bottom:3px solid #8a7d64;border-radius:3px;font:bold 11px "Helvetica Neue",Arial,sans-serif;letter-spacing:1px;padding:5px 9px;text-shadow:none;cursor:pointer}.wbf-keys button.wbf-k1{background:#e9a33f}' +
    '.wbf-msg{text-align:center;font-size:14px;min-height:24px;margin:8px 0}' +
    '.wbf-notes{list-style:none;margin:0 0 20px;padding:0;font-size:15px}.wbf-notes li{display:grid;grid-template-columns:5ch 1fr 9ch 8ch;gap:10px;margin:0;padding:2px 0;border-bottom:1px dotted rgba(255,140,30,.3)}.wbf-notes li::before{content:none}' +
    '.wbf-notes .wbf-h{color:#ffc27a}' +
    '.wbf-gb{border:1px solid ' + o + ';margin:30px 0 0;padding:10px 14px}.wbf-gb-title{color:#ffc27a;letter-spacing:3px}.wbf-gb-row{border-bottom:1px dotted rgba(255,140,30,.3);padding:4px 0}.wbf-gb-row b{font-weight:normal;color:#ffc27a}' +
    '.wbf-gb-form{margin:8px 0}.wbf-gb-note{font-size:12px;opacity:.7}' +
    '.wbf-foot{font-size:12px;line-height:18px;opacity:.75;text-align:center;margin-top:30px}' +
    '@media (max-width:640px){body{border-width:8px;padding:14px 14px 150px;font-size:14px;line-height:21px}.wbf-top{margin:0 -14px 16px;padding:0 14px}.wbf-ptitle{font-size:22px;letter-spacing:3px}.wbf-index{columns:1}' +
      '.wbf-notes li{grid-template-columns:3ch 1fr 4ch}.wbf-notes li>:nth-child(3){display:none}.wbf-keys{gap:3px;padding:4px}.wbf-keys button{padding:5px 6px;font-size:10px}}';
}
function platoKeys(T, msg) {
  var keys = el('div', 'wbf-keys');
  [['NEXT', 1, 'wbf-k1'], ['BACK', -1, ''], ['HELP', 0, ''], ['LAB', 2, ''], ['DATA', 3, ''], ['STOP', 4, '']].forEach(function (k) {
    var b = el('button', k[2], k[0]); b.type = 'button';
    b.addEventListener('click', function () {
      if (k[1] === 1 || k[1] === -1) w.scrollBy({ top: k[1] * (w.innerHeight - 120), behavior: calm ? 'auto' : 'smooth' });
      else if (k[1] === 0) msg.textContent = 'Press NEXT to go on, BACK to go back. Touch any underlined word to go there.';
      else if (k[1] === 2) msg.textContent = 'The lab is busy. ' + (3 + hash(host) % 40) + ' terminals signed on.';
      else if (k[1] === 3) msg.textContent = num(PAGE.words) + ' words \u00b7 ' + num(PAGE.links) + ' links \u00b7 ' + PAGE.heads.length + ' notes';
      else w.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    });
    keys.appendChild(b);
  });
  T.foot.appendChild(keys);
}
function platoBar(T, what) {
  var d = new Date();
  T.top.appendChild(el('div', 'wbf-pbar', '<span>' + what + ': ' + esc(PAGE.site.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 8) || 'lesson') + '</span><span>' + two(d.getMonth() + 1) + '/' + two(d.getDate()) + '/73 \u00b7 ' + two(d.getHours()) + '.' + two(d.getMinutes()) + '</span>'));
}

era({
  id: 'plato', year: 1973, label: '1973', name: 'PLATO', tune: null, navhide: true, headhide: true, noembed: true, dither: 'plato',
  styles: [
    // A lesson: a title page, an index of topics by key, and NEXT to go on.
    { id: 'lesson', name: 'PLATO lesson', fits: ['reference', 'code', 'app', 'shop', 'corporate', 'general'],
      title: function () { return 'PLATO \u00b7 ' + PAGE.site; },
      css: platoCss,
      build: function (T) {
        platoBar(T, 'lesson');
        T.top.appendChild(el('div', 'wbf-ptitle', esc(PAGE.site.toUpperCase())));
        T.top.appendChild(el('div', 'wbf-psub', esc(clip(PAGE.title, 70))));
        if (PAGE.nav.length) {
          T.top.appendChild(el('div', '', 'Choose a topic:'));
          var idx = el('ul', 'wbf-index');
          PAGE.nav.slice(0, 16).forEach(function (n, i) { var li = el('li'), a = el('a'); a.href = n.h; a.textContent = n.t; li.innerHTML = '<kbd>' + String.fromCharCode(97 + i) + '.</kbd> '; li.appendChild(a); idx.appendChild(li); });
          T.top.appendChild(idx);
        }
        var msg = el('div', 'wbf-msg');
        T.top.appendChild(el('div', 'wbf-press', 'Press NEXT to begin.'));
        T.top.appendChild(msg);
        T.foot.appendChild(guestbook({ title: '=pad= notes on this lesson', button: 'NEXT1', msg: 'Your note', sep: ':  ', note: 'Notes stay on this terminal.', seeds: [{ n: 'dan/uiuc', m: 'nice lesson. try the space game in lesson "empire".' }, { n: 'consultant', m: 'Remember to sign off when you leave the lab.' }] }));
        platoKeys(T, msg);
        T.foot.appendChild(el('div', '', 'PLATO IV \u00b7 University of Illinois \u00b7 512 \u00d7 512 orange plasma panel with a 16 \u00d7 16 touch grid.'));
      } },

    // A Notes file: the page's headlines as the first message board.
    { id: 'notes', name: 'Notes file', fits: ['news', 'social', 'media', 'personal'],
      title: function () { return 'notes: ' + PAGE.site; },
      css: platoCss,
      build: function (T) {
        platoBar(T, 'notesfile');
        T.top.appendChild(el('div', 'wbf-ptitle', esc(PAGE.site.toLowerCase()) + ' notes'));
        var d = new Date(), ul = el('ul', 'wbf-notes');
        ul.appendChild(el('li', 'wbf-h', '<span>note</span><span>title</span><span>date</span><span>resp</span>'));
        (PAGE.heads.length ? PAGE.heads : PAGE.nav.map(function (n) { return { t: n.t, h: n.h }; })).slice(0, 16).forEach(function (h, i) {
          var li = el('li'), a = el(h.h ? 'a' : 'span'); if (h.h) a.href = h.h; a.textContent = clip(h.t, 52);
          li.appendChild(el('span', '', String(i + 1))); li.appendChild(a);
          li.appendChild(el('span', '', two(d.getMonth() + 1) + '/' + two(Math.max(1, d.getDate() - (i % 4))) + '/73'));
          li.appendChild(el('span', '', String(hash(h.t) % 40)));
          ul.appendChild(li);
        });
        T.top.appendChild(ul);
        var msg = el('div', 'wbf-msg', 'Touch a note to read it. Press NEXT for the page itself.');
        T.top.appendChild(msg);
        T.foot.appendChild(guestbook({ title: 'write a response', button: 'NEXT1', msg: 'Your response', sep: ':  ', note: 'Responses stay on this terminal.', seeds: [{ n: 'kim/cerl', m: 'anyone up for talkomatic on channel 3 tonight?' }] }));
        platoKeys(T, msg);
        T.foot.appendChild(el('div', '', 'Notes files on PLATO were among the first online message boards, years before the BBS.'));
      } }
  ]
});

// ===== 54-era-1985.js =====
// ---- 1985: you are not on the web. You dialed a phone number and somebody's computer answered. -----
// Four things a screen full of text could be that year.

function termCss(c) {
  return 'html,body{background:' + c.bg + ';color:' + c.fg + '}' +
    'body{font-family:"Perfect DOS VGA 437","IBM Plex Mono","Cascadia Mono",Menlo,Consolas,"Courier New",monospace;font-size:min(16px,1.95vw);line-height:1.25;max-width:82ch;padding:1ch 1ch 9ch;margin:0 auto}' +
    'h1,h2,h3,h4,h5,h6{font-size:inherit;color:' + c.head + ';text-transform:uppercase;margin:1.25em 0 0;font-weight:normal}' +
    'p,blockquote,figure{margin:1.25em 0}' +
    'a:link,a:visited,a:link *,a:visited *{color:' + c.link + ';text-decoration:none}a:hover,a:hover *,a:focus{background:' + c.link + ';color:' + c.bg + '}' +
    'b,strong,th{color:' + c.bold + ';font-weight:normal}i,em{font-style:normal;color:' + c.em + '}' +
    'img:not([data-wbf-pic]),svg,iframe,video,canvas:not(.wbf-sprite){display:none}' +
    'img[data-wbf-pic]{max-width:min(100%,40ch);border:1px solid ' + c.dim + ';margin:1.25em 0;padding:0}' +
    'hr{border:0;border-top:1px dashed ' + c.dim + ';height:0;margin:1.25em 0;background:none}' +
    'ul,ol{list-style:none;padding-left:2ch}li::before{content:"\\25BA ";color:' + c.em + '}' +
    'button,input,select,textarea{background:' + c.bg + ';color:' + c.em + ';border:1px solid ' + c.em + ';font-family:inherit;font-size:inherit;padding:0 1ch}' +
    'table{border:1px solid ' + c.dim + '}td,th{border:1px dotted ' + c.dim + '}' +
    'pre,code,kbd{color:' + c.em + ';background:' + c.bg + ';font-family:inherit}blockquote{border-left:2px solid ' + c.dim + ';padding-left:2ch;margin-left:0}' +
    '.wbf-ansi{white-space:pre;line-height:1.15;overflow:hidden;color:' + c.box + ';margin:0}.wbf-ansi b{color:' + c.bold + '}.wbf-ansi i{color:' + c.head + '}' +
    '.wbf-menu{columns:2;column-gap:4ch;margin:1.25em 0;padding:0;list-style:none}.wbf-menu li{margin:0;break-inside:avoid}.wbf-menu li::before{content:none}.wbf-menu kbd{color:' + c.head + '}' +
    '.wbf-cursor{background:' + c.fg + ';color:' + c.bg + ';animation:wbfCursor 1s steps(1) infinite}' +
    '.wbf-foot{margin-top:2.5em;color:' + c.fg + '}.wbf-dim{color:' + c.dim + '}.wbf-hi{color:' + c.head + '}.wbf-b{color:' + c.bold + '}';
}
function termMenu(box, labelOf) {
  if (!PAGE.nav.length) return;
  var menu = el('ul', 'wbf-menu');
  PAGE.nav.slice(0, 16).forEach(function (n, i) {
    var li = el('li'), a = el('a');
    a.href = n.h; a.textContent = n.t;
    li.innerHTML = '<kbd>' + labelOf(i) + '</kbd> ';
    li.appendChild(a); menu.appendChild(li);
  });
  box.appendChild(menu);
}
function modemSplash(dialLabel, connectLine) {
  var s = splashScreen('background:#000;color:#aaa;font:16px/1.4 Menlo,Consolas,"Courier New",monospace;align-items:flex-start;justify-content:flex-start;text-align:left;cursor:pointer',
    '<pre style="margin:0;font:inherit;color:#aaa;white-space:pre-wrap" class="wbf-log">ATZ\nOK\n</pre><div class="wbf-go"><span style="color:#ff5">[ CLICK TO DIAL ' + esc(dialLabel) + ' ]</span> <span class="wbf-cursor" style="background:#aaa">&nbsp;</span></div>' +
    '<label style="margin-top:14px;font-size:13px;color:#777"><input type="checkbox" class="wbf-snd"> modem speaker on</label>');
  var log = s.querySelector('.wbf-log'), dialed = false;
  s.querySelector('label').addEventListener('click', function (e) { e.stopPropagation(); });
  s.addEventListener('click', function () {
    if (dialed) { s.remove(); return; }
    dialed = true;
    s.querySelector('.wbf-go').style.display = 'none';
    var sound = s.querySelector('.wbf-snd').checked ? playModem() : 0;
    [[0, 'ATDT 555-0199\n'], [900, 'RINGING\n'], [sound ? 2600 : 1500, 'CARRIER 2400\n'], [sound ? 4600 : 2100, 'CONNECT 2400/ARQ\n\n'], [sound ? 5200 : 2600, connectLine + '\n']]
      .forEach(function (st) { setTimeout(function () { log.textContent += st[1]; }, st[0]); });
    setTimeout(function () { if (s.parentNode) s.remove(); }, (sound ? 5200 : 2600) + 900);
  });
}
function modemLights(box) {
  var lights = el('div', '');
  lights.appendChild(sprite(46, 7, 3, ART.modem, 'Modem lights'));
  lights.appendChild(doc.createTextNode('  HS AA CD OH RD SD'));
  box.appendChild(lights);
}

era({
  id: 'bbs', year: 1985, label: '1985', name: 'Before the web', tune: null, navhide: true, headhide: true, noembed: true,
  styles: [
    // A hobbyist's bulletin board: sixteen colours and a lot of box-drawing characters.
    { id: 'ansi', name: 'ANSI bulletin board', fits: ['social', 'personal', 'media', 'general'], dither: 'ansi',
      title: function () { return PAGE.site + ' BBS \u00b7 Node 1'; },
      css: function () {
        return termCss({ bg: '#000', fg: '#aaa', head: '#ff5', link: '#5ff', bold: '#fff', em: '#5f5', dim: '#555', box: '#55f' }) +
          'h1::before,h2::before{content:"\\2550\\2550\\2561 ";color:#55f}h1::after,h2::after{content:" \\255E\\2550\\2550";color:#55f}h3::before,h4::before{content:"\\2500\\2500 ";color:#55f}';
      },
      build: function (T) {
        var W = 76, name = PAGE.site.toUpperCase().slice(0, 40);
        function row(a, b) { var gap = W - a.length - b.length; return '\u2551 ' + a + rule(Math.max(0, gap), ' ') + b + ' \u2551'; }
        var line = rule(W + 2, '\u2550');
        var title = '  ' + name + ' BBS', when = dateIn(1985) + '  ';
        var head = el('pre', 'wbf-ansi');
        head.innerHTML = '\u2554' + line + '\u2557\n' + row('', '') + '\n' +
          esc(row(title, 'Node 1 of 1  ')).replace(esc(title), '<b>' + esc(title) + '</b>') + '\n' +
          esc(row('  2400 baud \u00b7 8-N-1 \u00b7 ANSI \u00b7 SysOp: webmaster', when)).replace(esc(when), '<i>' + esc(when) + '</i>') + '\n' +
          row('', '') + '\n\u255A' + line + '\u255D';
        T.top.appendChild(head);
        var info = el('div', '');
        withVisits(function (v) { info.innerHTML = 'You are caller <span class="wbf-b">#' + v + '</span>. Time left today: <span class="wbf-b">42 min</span>. <span class="wbf-dim">' + PAGE.words + ' words waiting.</span>'; });
        T.top.appendChild(info);
        if (PAGE.nav.length) T.top.appendChild(el('div', '', '\u2500\u2500\u2500 <span class="wbf-hi">MAIN MENU</span> \u2500\u2500\u2500'));
        termMenu(T.top, function (i) { return '[' + String.fromCharCode(65 + i) + ']'; });
        T.top.appendChild(el('div', '', 'Command (?=help): <span class="wbf-cursor">&nbsp;</span>'));
        T.top.appendChild(el('div', 'wbf-dim', rule(W + 4, '\u2500')));
        T.foot.appendChild(el('div', 'wbf-dim', rule(W + 4, '\u2500')));
        T.foot.appendChild(el('div', '', '<span class="wbf-hi">[N]</span>ext message  <span class="wbf-hi">[R]</span>eply  <span class="wbf-hi">[P]</span>age SysOp  <span class="wbf-hi">[G]</span>oodbye'));
        modemLights(T.foot);
        T.foot.appendChild(el('div', 'wbf-dim', 'Thank you for calling. Please hang up so others can connect.'));
      },
      splash: function () { modemSplash(PAGE.site.toUpperCase() + ' BBS', 'Welcome to ' + PAGE.site + ' BBS'); } },

    // A university or office terminal: one colour of phosphor, everything in capitals.
    { id: 'phosphor', name: 'Phosphor terminal', fits: ['code', 'reference', 'app'],
      title: function () { return PAGE.host.toUpperCase() + ' - TTY01'; },
      css: function () {
        var amber = hash(host) % 2 === 1, on = amber ? '#ffb000' : '#33ff66', dim = amber ? '#7a5400' : '#0f7a2c', bg = amber ? '#140c00' : '#001505';
        return termCss({ bg: bg, fg: on, head: on, link: on, bold: on, em: on, dim: dim, box: on }) +
          'body,body *{text-transform:uppercase;text-shadow:0 0 5px ' + on + '}' +
          'body::after{content:"";position:fixed;inset:0;pointer-events:none;background:repeating-linear-gradient(transparent 0 2px,rgba(0,0,0,.28) 2px 3px);z-index:2147483000}' +
          'a:link,a:visited{text-decoration:underline}h1,h2,h3{text-decoration:none}h1::before,h2::before,h3::before{content:"*** "}h1::after,h2::after,h3::after{content:" ***"}' +
          'img[data-wbf-pic]{display:none}b,strong{text-decoration:underline}';
      },
      build: function (T) {
        T.top.innerHTML = '<pre class="wbf-ansi">' + esc(PAGE.host.toUpperCase()) + ' TIMESHARING SYSTEM  VERSION 4.2\nLOGIN: GUEST\nPASSWORD:\nLAST LOGIN ' + esc(dateIn(1985).toUpperCase()) + ' ON TTY01\n\nYOU HAVE NEW MAIL.\n</pre>';
        if (PAGE.nav.length) T.top.appendChild(el('div', '', 'AVAILABLE PROGRAMS:'));
        termMenu(T.top, function (i) { return two(i + 1) + '.'; });
        T.top.appendChild(el('div', '', 'READY.<br>] RUN ' + esc(PAGE.site.toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 14) || 'PAGE') + ' <span class="wbf-cursor">&nbsp;</span>'));
        T.top.appendChild(el('div', 'wbf-dim', rule(60, '-')));
        T.foot.innerHTML = rule(60, '-') + '<br>' + num(PAGE.words) + ' WORDS, ' + num(PAGE.links) + ' REFERENCES.<br>END OF FILE.<br>] <span class="wbf-cursor">&nbsp;</span>';
      },
      splash: function () { modemSplash(PAGE.host.toUpperCase(), PAGE.host.toUpperCase() + ' TIMESHARING SYSTEM'); } },

    // News on the television: forty columns, eight colours, page numbers on the remote.
    { id: 'teletext', name: 'Teletext', fits: ['news', 'reference', 'shop'], dither: 'ansi',
      title: function () { return PAGE.site + ' P100'; },
      css: function () {
        return 'html,body{background:#000;color:#fff}' +
          'body{font-family:"Bedstead","Mode Seven","IBM Plex Mono",Menlo,Consolas,"Courier New",monospace;font-size:min(22px,2.5vw);line-height:1.2;max-width:42ch;padding:.5ch 1ch 8ch;margin:0 auto;font-weight:bold}' +
          'h1,h2,h3,h4,h5,h6{font-size:inherit;margin:1.2em 0 0;color:#ff0}' +
          'h1,h2{background:#00f;color:#ff0;padding:0 1ch;transform:scaleY(1.9);transform-origin:top;margin:1.2em 0 1.5em;display:block}' +
          'h3{color:#0ff}p{margin:1.2em 0;color:#fff}p:nth-of-type(even){color:#0ff}li{color:#0f0}' +
          'a:link,a:visited,a:link *,a:visited *{color:#ff0;text-decoration:none}a:hover,a:hover *{background:#ff0;color:#000}' +
          'h1 a:link,h2 a:link,h1 a:visited,h2 a:visited{color:#ff0}' +
          'b,strong{color:#0f0}i,em{font-style:normal;color:#f0f}' +
          'img:not([data-wbf-pic]),svg,iframe,video,canvas:not(.wbf-sprite){display:none}' +
          'img[data-wbf-pic]{max-width:100%;margin:1.2em 0;padding:0;image-rendering:pixelated}' +
          'ul,ol{list-style:none;padding:0}hr{border:0;height:.6em;background:repeating-linear-gradient(90deg,#00f 0 1ch,#000 1ch 2ch);margin:1.2em 0}' +
          'button,input,select,textarea{background:#000;color:#0f0;border:2px solid #0f0;font-family:inherit;font-size:inherit;font-weight:bold}' +
          'table{border:0}td,th{border:0;padding:0 1ch 0 0}th{color:#0ff}pre,code{font-family:inherit;color:#0f0;background:#000}' +
          '.wbf-tthead{display:flex;justify-content:space-between;color:#fff;white-space:nowrap}.wbf-tthead b{color:#ff0}.wbf-tthead i{color:#0f0;font-style:normal}' +
          '.wbf-ttlogo{display:block;margin:.4em 0}' +
          '.wbf-ttidx{list-style:none;margin:1.2em 0;padding:0}.wbf-ttidx li{display:flex;color:#0ff;margin:0}.wbf-ttidx li span{flex:1;overflow:hidden;white-space:nowrap;color:#00f}.wbf-ttidx li b{color:#fff}' +
          '.wbf-fast{display:flex;gap:1ch;margin-top:2.4em;white-space:nowrap;overflow:hidden}.wbf-fast a:link,.wbf-fast a:visited{flex:1;overflow:hidden;text-overflow:clip}' +
          '.wbf-fast a:nth-child(1){color:#f00}.wbf-fast a:nth-child(2){color:#0f0}.wbf-fast a:nth-child(3){color:#ff0}.wbf-fast a:nth-child(4){color:#0ff}';
      },
      build: function (T) {
        var head = el('div', 'wbf-tthead');
        function tick() { var d = new Date(); head.innerHTML = '<span>P100</span><b>' + esc(PAGE.site.toUpperCase().slice(0, 14)) + '</b><span>100</span><i>' + DAYS[d.getDay()].slice(0, 3) + ' ' + two(d.getDate()) + ' ' + MONTHS[d.getMonth()].slice(0, 3) + '</i><span>' + two(d.getHours()) + ':' + two(d.getMinutes()) + '/' + two(d.getSeconds()) + '</span>'; }
        tick(); every(1000, tick);
        T.top.appendChild(head);
        // the masthead, in block graphics: the site's name set in chunky cells
        var word = PAGE.site.toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 9) || 'INDEX';
        var logo = sprite(Math.min(132, word.length * 18 + 10), 20, 3, function (g, f, W, H) {
          g.fillStyle = '#00f'; g.fillRect(0, 0, W, H);
          g.font = 'bold 20px "Arial Black",Arial,sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#ff0';
          g.fillText(word, 4, H / 2 + 1, W - 8);
          var im = g.getImageData(0, 0, W, H), d = im.data;                // snap to 2x3 cells, like mosaic characters
          for (var y = 0; y < H; y += 3) for (var x = 0; x < W; x += 2) {
            var i = (y * W + x) * 4, on = d[i] > 120;
            for (var yy = 0; yy < 3 && y + yy < H; yy++) for (var xx = 0; xx < 2 && x + xx < W; xx++) { var k = ((y + yy) * W + x + xx) * 4; d[k] = on ? 255 : 0; d[k + 1] = on ? 255 : 0; d[k + 2] = on ? 0 : 255; }
          }
          g.putImageData(im, 0, 0);
        }, PAGE.site);
        logo.className += ' wbf-ttlogo';
        T.top.appendChild(logo);
        if (PAGE.nav.length) {
          var idx = el('ul', 'wbf-ttidx');
          PAGE.nav.slice(0, 12).forEach(function (n, i) {
            var li = el('li'), a = el('a'); a.href = n.h; a.textContent = n.t.toUpperCase();
            li.appendChild(a); li.appendChild(el('span', '', ' ' + rule(40, '.'))); li.appendChild(el('b', '', String(101 + i * (i < 4 ? 1 : 10))));
            idx.appendChild(li);
          });
          T.top.appendChild(idx);
        }
        var fast = el('div', 'wbf-fast');
        PAGE.nav.slice(0, 4).forEach(function (n) { var a = el('a'); a.href = n.h; a.textContent = n.t; fast.appendChild(a); });
        T.foot.appendChild(fast);
      } },

    // A commercial online service, billed by the minute.
    { id: 'service', name: 'Online service', fits: ['shop', 'corporate', 'app', 'general'], dither: 'ansi',
      title: function () { return PAGE.site + ' Information Service'; },
      css: function () {
        return termCss({ bg: '#0000a8', fg: '#fff', head: '#ffff55', link: '#55ffff', bold: '#fff', em: '#ffff55', dim: '#8080ff', box: '#fff' }) +
          'body{max-width:80ch}h1,h2,h3{text-decoration:underline}' +
          '.wbf-svc{border:3px double #fff;padding:1ch 2ch;margin:1.25em 0}.wbf-svc .wbf-menu{columns:1}' +
          '.wbf-bill{display:flex;justify-content:space-between;background:#aaa;color:#0000a8;padding:0 1ch}';
      },
      build: function (T) {
        var bill = el('div', 'wbf-bill'), t0 = Date.now();
        function tick() { var s = Math.floor((Date.now() - t0) / 1000); bill.textContent = PAGE.site + ' Information Service     Connect time ' + Math.floor(s / 60) + ':' + two(s % 60) + '     $' + (s * 6 / 3600 + 0.1).toFixed(2) + ' so far at $6.00/hour'; }
        tick(); every(1000, tick);
        T.top.appendChild(bill);
        var box = el('div', 'wbf-svc', '<div class="wbf-hi">' + esc(PAGE.site.toUpperCase()) + '   TOP MENU' + rule(12, ' ') + 'Page ' + esc(PAGE.site.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'TOP') + '-1</div>');
        termMenu(box, function (i) { return (i + 1 < 10 ? ' ' : '') + (i + 1); });
        box.appendChild(el('div', '', 'Enter choice number, or H for help ! <span class="wbf-cursor">&nbsp;</span>'));
        T.top.appendChild(box);
        T.foot.innerHTML = '<span class="wbf-dim">' + rule(78, '\u2500') + '</span><br>Last page. Enter <span class="wbf-hi">T</span> for top menu, <span class="wbf-hi">M</span> for previous menu, <span class="wbf-hi">OFF</span> to disconnect.';
        modemLights(T.foot);
      },
      splash: function () { modemSplash(PAGE.site.toUpperCase(), 'Welcome to ' + PAGE.site + ' Information Service\nUser ID: 70000,0001'); } }
  ]
});

// ===== 55-era-1993.js =====
// ---- 1993: the web is a few thousand pages, and most people reaching them are not using a mouse. ---

era({
  id: 'mosaic', year: 1993, label: '1993', name: 'The first web', tune: null, navhide: true, headhide: true, noembed: true,
  styles: [
    // The graphical browser everyone remembers: grey, Times, blue links.
    { id: 'grey', name: 'Grey browser page', fits: ['personal', 'corporate', 'news', 'shop', 'media', 'social', 'general'], dither: 'websafe', dialup: true,
      title: function () { return PAGE.site + ' Home Page'; },
      css: function () {
        return 'html,body{background:#c0c0c0;color:#000}' +
          'body{font-family:"Times New Roman",Times,serif;font-size:16px;line-height:1.2;max-width:none;padding:8px;margin:0}' +
          'h1{font-size:32px}h2{font-size:24px}h3{font-size:19px}h4,h5,h6{font-size:16px}' +
          'a:link,a:link *{color:#0000ee;text-decoration:underline}a:visited,a:visited *{color:#551a8b;text-decoration:underline}a:active,a:active *{color:#ff0000}' +
          'a img,a img[data-wbf-pic]{border:2px solid #0000ee}' +
          'img[data-wbf-pic]{display:inline;margin:4px 8px 4px 0;max-width:min(100%,320px)}' +
          'table,thead,tbody,tr,td,th{display:block;border:0;padding:0}' +                     // tables arrive in 1995
          'hr{border:0;height:2px;border-top:1px solid #808080;border-bottom:1px solid #fff;margin:10px 0;background:none}' +
          'button,input[type=submit],input[type=button]{background:#c0c0c0;color:#000;border:2px outset #fff;padding:1px 8px;font-family:inherit}' +
          'input,textarea,select{background:#fff;color:#000;border:2px inset #808080;font-family:"Courier New",monospace}' +
          'pre,code,tt{font-family:"Courier New",Courier,monospace;font-size:13px}' +
          'blockquote{margin:16px 40px}iframe,video{display:none}svg{max-width:32px;max-height:32px}address{font-style:italic}';
      },
      build: function (T) {
        T.top.innerHTML = '<h1>' + esc(PAGE.site) + '</h1><p>Welcome to the <b>' + esc(PAGE.host) + '</b> World-Wide Web server. This is an experimental service. Comments are welcome.</p>';
        var nav = navList('', 14);
        if (nav) { T.top.appendChild(el('h2', '', 'Available information')); T.top.appendChild(nav); }
        T.top.appendChild(el('hr'));
        T.foot.innerHTML = '<hr><address>webmaster@' + esc(PAGE.host) + '<br>Last modified: ' + dateIn(1993) + '</address>' +
          '<p><i>This document is best viewed with a graphical browser. Inline images may take several minutes over a modem link.</i></p>';
      } },

    // Before the web won: the same information as numbered menus of files and folders.
    { id: 'gopher', name: 'Gopher menu', fits: ['reference', 'news', 'app', 'general'],
      title: function () { return 'Gopher: ' + PAGE.host; },
      css: function () {
        return 'html,body{background:#fff;color:#000}' +
          'body{font-family:"Courier New",Courier,monospace;font-size:14px;line-height:1.35;max-width:84ch;padding:12px;margin:0}' +
          'h1,h2,h3,h4,h5,h6{font-size:14px;font-weight:bold;margin:14px 0 0}h1::before,h2::before,h3::before{content:"[TXT] ";font-weight:normal;color:#666}' +
          'a:link,a:visited,a:link *,a:visited *{color:#000;text-decoration:underline}a:hover{background:#000;color:#fff}' +
          'p{margin:0 0 0 6ch}ul,ol{list-style:none;padding-left:6ch;margin:0}li::before{content:"[TXT] ";color:#666}' +
          'img,svg,iframe,video,canvas:not(.wbf-sprite){display:none}' +
          'table,thead,tbody,tr,td,th{display:block;border:0;padding:0}hr{border:0;border-top:1px dashed #000;height:0;margin:10px 0;background:none}' +
          'button,input,select,textarea{font-family:inherit;font-size:14px;background:#fff;color:#000;border:1px solid #000}pre,code{font-family:inherit}' +
          '.wbf-gtitle{text-align:center;font-weight:bold;margin:0 0 14px}.wbf-gmenu{list-style:none;padding:0;margin:0 0 14px}.wbf-gmenu li{margin:0}.wbf-gmenu li::before{content:none}' +
          '.wbf-gmenu b{font-weight:normal;color:#666}.wbf-gfoot{border-top:1px solid #000;margin-top:20px;padding-top:6px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-gtitle', 'Internet Gopher Information Client v1.12<br><br>' + esc(PAGE.site) + ' (' + esc(PAGE.host) + ')'));
        if (PAGE.nav.length) {
          var m = el('ul', 'wbf-gmenu');
          PAGE.nav.slice(0, 14).forEach(function (n, i) {
            var li = el('li'), a = el('a'); a.href = n.h; a.textContent = n.t + '/';
            li.innerHTML = (i === 0 ? ' --&gt; ' : '     ') + '<b>' + (i + 1 < 10 ? ' ' : '') + (i + 1) + '. [DIR]</b> ';
            li.appendChild(a); m.appendChild(li);
          });
          T.top.appendChild(m);
        }
        T.top.appendChild(el('div', '', rule(80, '-')));
        T.foot.innerHTML = '<div class="wbf-gfoot">Press <b>?</b> for Help, <b>q</b> to Quit, <b>u</b> to go up a menu' + rule(18, '&nbsp;') + 'Page: 1/1</div>';
      } },

    // The web without pictures, in a terminal window: every link gets a number.
    { id: 'textmode', name: 'Text-mode browser', fits: ['code', 'reference'],
      title: function (t) { return t; },
      css: function () {
        return 'html,body{background:#000;color:#c0c0c0}' +
          'body{font-family:Menlo,Consolas,"Courier New",monospace;font-size:14px;line-height:1.3;max-width:82ch;padding:0 1ch 60px;margin:0 auto;counter-reset:wbfl}' +
          'h1,h2,h3,h4,h5,h6{font-size:14px;margin:1.3em 0 0;color:#fff}h1,h2{text-align:center;text-transform:uppercase}' +
          'p{margin:1.3em 0 0 3ch}ul,ol{padding-left:5ch}li{list-style:none}li::before{content:"* "}' +
          'a:link,a:visited{color:#5c5cff;text-decoration:none;font-weight:bold;counter-increment:wbfl}a:link *,a:visited *{color:#5c5cff}' +
          'a:link::after,a:visited::after{content:"[" counter(wbfl) "]";color:#808080;font-weight:normal}' +
          'a:hover,a:focus{background:#c0c0c0;color:#000}' +
          'img,svg,iframe,video,canvas:not(.wbf-sprite){display:none}table,thead,tbody,tr,td,th{display:block;border:0;padding:0}' +
          'hr{border:0;border-top:1px solid #808080;height:0;margin:1.3em 0;background:none}b,strong{color:#fff}i,em{font-style:normal;text-decoration:underline}' +
          'button,input,select,textarea{font-family:inherit;font-size:14px;background:#000;color:#c0c0c0;border:0;border-bottom:1px solid #c0c0c0}pre,code{font-family:inherit;color:#0c0}' +
          '.wbf-tbar{display:flex;justify-content:space-between;background:#c0c0c0;color:#000;padding:0 1ch;margin:0 -1ch 1.3em}' +
          '.wbf-keys{position:fixed;left:0;right:0;bottom:0;background:#000;border-top:1px solid #808080;color:#c0c0c0;padding:2px 1ch;font-size:12px;z-index:5}.wbf-keys b{background:#c0c0c0;color:#000;padding:0 2px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-tbar', '<span>' + esc(clip(PAGE.title, 52)) + '</span><span>(p1 of ' + Math.max(1, Math.round(PAGE.words / 400)) + ')</span>'));
        T.foot.appendChild(el('div', 'wbf-keys', 'Arrow keys: Up and Down to move. Right to follow a link; Left to go back.<br><b>H</b>elp <b>O</b>ptions <b>P</b>rint <b>G</b>o <b>M</b>ain screen <b>Q</b>uit <b>/</b>=search'));
      } },
    // A dial-up service with pictures: chunky colour graphics, a command bar, and an ad across the bottom.
    { id: 'service', name: 'Dial-up service with pictures', fits: ['shop', 'media', 'social'], dither: 'websafe', dialup: true,
      title: function () { return 'HIGHLIGHTS: ' + PAGE.site; },
      css: function () {
        return 'html{background:#000}' +
          'body{background:#1d3f93;color:#fff;font-family:"Arial Rounded MT Bold","Arial Black",Verdana,Arial,sans-serif;font-size:15px;line-height:1.4;max-width:680px;padding:0 0 calc(20vh + 60px);margin:0 auto;min-height:100vh}' +
          'body>*:not(.wbf-keep){margin-left:18px;margin-right:18px}' +
          'h1,h2,h3{font-family:inherit;color:#1d3f93;background:#ffe14a;padding:4px 12px;margin:18px 0 8px;border-left:10px solid #e8352b}h1{font-size:22px}h2{font-size:18px}h3{font-size:16px}h4,h5,h6{color:#ffe14a;font-size:15px}' +
          'h1 a:link,h2 a:link,h3 a:link,h1 a:visited,h2 a:visited,h3 a:visited{color:#1d3f93}' +
          'a:link,a:visited,a:link *,a:visited *{color:#ffe14a;text-decoration:none;border-bottom:2px solid #ffe14a}a:hover{background:#ffe14a;color:#1d3f93}' +
          'p,li{color:#fff}b,strong{color:#9fe0ff}' +
          'img[data-wbf-pic]{max-width:min(100%,280px);border:4px solid #fff;margin:10px auto;image-rendering:pixelated}' +
          'ul{list-style:none;padding-left:1.2em}li::before{content:"\\25A0  ";color:#e8352b}' +
          'table{border:3px solid #ffe14a}td,th{border:1px solid #4c6cc0}hr{border:0;height:6px;background:repeating-linear-gradient(90deg,#e8352b 0 30px,#ffe14a 30px 60px,#2bb24c 60px 90px);margin:16px 0}' +
          'button,input[type=submit],input[type=button]{background:#e8352b;color:#fff;border:2px solid #fff;font:bold 13px Arial,sans-serif;padding:3px 10px}' +
          'input,textarea,select{background:#fff;color:#000;border:2px solid #ffe14a;font:bold 14px Arial,sans-serif}iframe,video{display:none}svg{max-width:20px;max-height:20px}' +
          '.wbf-top{margin:0 0 14px}' +
          '.wbf-pt{display:flex;align-items:stretch;height:74px;background:#fff}' +
          '.wbf-pt i{flex:1;background:#e8352b}.wbf-pt i:nth-child(2){background:#ffe14a}.wbf-pt i:nth-child(3){background:#2bb24c}.wbf-pt i:nth-child(4){background:#1d3f93}' +
          '.wbf-pt b{flex:6;display:flex;align-items:center;justify-content:center;font:900 30px "Arial Black",Arial,sans-serif;color:#1d3f93;letter-spacing:1px;text-transform:uppercase;background:#fff;padding:0 10px;text-align:center}' +
          '.wbf-pbar{display:flex;justify-content:space-between;background:#0b1f52;color:#9fe0ff;font:bold 12px Arial,sans-serif;padding:4px 12px}' +
          '.wbf-jump{display:flex;gap:6px;align-items:center;padding:8px 18px;background:#14307a;font:bold 13px Arial,sans-serif}.wbf-jump input{width:180px}' +
          '.wbf-cmd{position:fixed;left:50%;transform:translateX(-50%);bottom:20vh;width:min(680px,100vw);display:flex;background:#0b1f52;border-top:2px solid #ffe14a;z-index:4}' +
          '.wbf-cmd button{flex:1;background:#0b1f52;color:#ffe14a;border:0;border-right:1px solid #2a4aa0;font:bold 11px Arial,sans-serif;letter-spacing:1px;padding:6px 0;cursor:pointer}.wbf-cmd button:hover{background:#ffe14a;color:#0b1f52}' +
          '.wbf-ad{position:fixed;left:50%;transform:translateX(-50%);bottom:0;width:min(680px,100vw);height:20vh;background:#fff;color:#1d3f93;display:flex;align-items:center;gap:14px;padding:0 20px;z-index:4;border-top:4px solid #e8352b}' +
          '.wbf-ad b{font:900 clamp(16px,2.6vw,24px)/1.1 "Arial Black",Arial,sans-serif;color:#e8352b;flex:1}.wbf-ad span{font:bold 12px Arial,sans-serif;color:#1d3f93;border:2px solid #1d3f93;padding:4px 8px;white-space:nowrap}' +
          '.wbf-ad i{width:16vh;height:14vh;flex:none;background:conic-gradient(#e8352b 0 25%,#ffe14a 0 50%,#2bb24c 0 75%,#1d3f93 0)}' +
          '.wbf-foot{display:none}';
      },
      build: function (T) {
        var d = new Date();
        T.top.appendChild(el('div', 'wbf-pt', '<i></i><i></i><b>' + esc(PAGE.site) + '</b><i></i><i></i>'));
        T.top.appendChild(el('div', 'wbf-pbar', '<span>HIGHLIGHTS</span><span>' + DAYS[d.getDay()].toUpperCase().slice(0, 3) + ' ' + MONTHS[d.getMonth()].toUpperCase().slice(0, 3) + ' ' + d.getDate() + ' \u00b7 ' + (d.getHours() % 12 || 12) + ':' + two(d.getMinutes()) + (d.getHours() < 12 ? ' AM' : ' PM') + '</span>'));
        var j = quiet(el('form', 'wbf-jump', 'JUMP word: <input type="text" aria-label="Jump word"> <button type="submit">GO</button>'));
        j.addEventListener('submit', function (e) { e.preventDefault(); var q = j.querySelector('input').value.trim(); if (q && w.find) w.find(q); });
        T.top.appendChild(j);
        var cmd = el('div', 'wbf-cmd');
        [['NEXT', 1], ['BACK', -1], ['MENU', 0], ['PATH', 2], ['JUMP', 3], ['HELP', 4], ['EXIT', 5]].forEach(function (k) {
          var b = el('button', '', k[0]); b.type = 'button';
          b.addEventListener('click', function () {
            if (k[1] === 1 || k[1] === -1) w.scrollBy({ top: k[1] * w.innerHeight * 0.6, behavior: calm ? 'auto' : 'smooth' });
            else if (k[1] === 0 || k[1] === 2) w.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
            else if (k[1] === 3) j.querySelector('input').focus();
            else if (k[1] === 5 && w[KEY]) { w[KEY].off(); w[KEY] = null; tell({ type: 'wbf-off' }); }
          });
          cmd.appendChild(b);
        });
        T.foot.appendChild(cmd);
        var ads = [['Order flowers by modem. Delivered tomorrow.', 'JUMP: FLOWERS'], ['Stock quotes, updated every 15 minutes!', 'JUMP: QUOTES'], ['Book your flight without leaving your chair.', 'JUMP: TRAVEL'], ['Send a letter to anyone else on the service. Free!', 'JUMP: MAIL']];
        var ad = el('div', 'wbf-ad'), at = hash(host) % ads.length;
        function showAd() { ad.innerHTML = '<i></i><b>' + esc(ads[at][0]) + '</b><span>' + esc(ads[at][1]) + '</span>'; at = (at + 1) % ads.length; }
        showAd(); every(9000, showAd);
        T.foot.appendChild(ad);
      } }
  ]
});

// ===== 56-era-1996.js =====
// ---- 1996: companies arrive, and so does everybody else. --------------------------------------------

var OLD_FORMS = 'button,input[type=submit],input[type=button]{background:#c0c0c0;color:#000;border:2px outset #eee;padding:1px 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px}' +
  'input,textarea,select{background:#fff;color:#000;border:2px inset #999;font-family:"Courier New",monospace;font-size:12px}' +
  'pre,code,tt{font-family:"Courier New",Courier,monospace;font-size:12px}iframe,video{display:none}svg{max-width:24px;max-height:24px}';

era({
  id: 'netscape', year: 1996, label: '1996', name: 'The web goes public', tune: 'midnight', navhide: true, headhide: true, noembed: true, dither: 'websafe', dialup: true,
  styles: [
    // A company's first site: narrow, built from tables, with the sections as buttons down the side.
    { id: 'brochure', name: 'Company brochure', fits: ['news', 'corporate', 'shop', 'general'], side: 124,
      title: function () { return PAGE.site + ' on the Web'; },
      css: function () {
        return 'html{background:#fff}body{background:#fff;color:#000;font-family:"Times New Roman",Times,serif;font-size:15px;line-height:1.25;max-width:612px;padding:8px 6px 40px;margin:0}' +
          'h1{font-size:26px}h2{font-size:20px}h3{font-size:16px}h4,h5,h6{font-size:15px}' +
          'a:link,a:link *{color:#000066;text-decoration:underline}a:visited,a:visited *{color:#663366;text-decoration:underline}a:active,a:active *{color:#cc0000}' +
          'img[data-wbf-pic]{border:1px solid #000;max-width:min(100%,260px);margin:6px auto}' +
          'table{border:2px outset #999}td,th{border:1px inset #999}' +
          'hr{border:0;height:2px;border-top:1px solid #666;border-bottom:1px solid #ddd;margin:10px 0;background:none}' + OLD_FORMS +
          '.wbf-mast{border-bottom:3px double #000;padding:4px 0 6px;margin:0 0 4px}' +
          '.wbf-mast b{font:bold 30px/1.1 "Times New Roman",Times,serif}.wbf-mast em{font:italic 13px "Times New Roman",serif;letter-spacing:3px;display:block}' +
          '.wbf-date{font:11px Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:1px}.wbf-welcome{font-size:13px;margin:6px 0}' +
          '.wbf-ruler{font:9px Arial,Helvetica,sans-serif;letter-spacing:7.6px;white-space:nowrap;overflow:hidden;border-bottom:1px solid #000;margin:8px 0;color:#333}' +
          '.wbf-side h6{font:bold 10px Arial,Helvetica,sans-serif;color:#cc0000;letter-spacing:1px;margin:8px 0 2px;text-transform:uppercase}' +
          '.wbf-side ul{list-style:none;margin:0;padding:0}.wbf-side li{margin:0 0 1px}' +
          '.wbf-side li a:link,.wbf-side li a:visited{display:block;background:#000066;color:#fff;font:bold 10px Arial,Helvetica,sans-serif;text-transform:uppercase;letter-spacing:.5px;padding:3px 4px;text-decoration:none}' +
          '.wbf-side li:nth-child(n+7) a:link,.wbf-side li:nth-child(n+7) a:visited{background:#ffcc33;color:#000}.wbf-side li a:hover{background:#cc0000;color:#fff}' +
          '.wbf-foot{font:11px Arial,Helvetica,sans-serif;margin-top:24px;border-top:1px solid #000;padding-top:8px;text-align:center}' +
          '.wbf-nn{display:inline-block;border:2px outset #ccc;background:#003366;color:#fff;font:bold 10px Arial,sans-serif;padding:4px 8px;margin:6px}';
      },
      build: function (T) {
        T.top.innerHTML = '<div class="wbf-welcome">Welcome! <b>First-time</b> visitors can <u>take a quick tour</u> of the site. A <u>text-only version</u> is available for slower connections.</div>' +
          '<div class="wbf-mast"><b>' + esc(PAGE.site) + '</b><em>ON THE WEB</em></div><div class="wbf-date">' + dateIn(1996) + '</div>' +
          '<div class="wbf-ruler">PLEASE WIDEN YOUR WINDOW TO THE WIDTH OF THIS LINE</div>';
        var nav = navList('', 14);
        if (nav) { T.side.appendChild(el('h6', '', 'Sections')); T.side.appendChild(nav); }
        var f = T.foot;
        f.appendChild(sprite(22, 16, 2, ART.mail, 'Mail'));
        f.appendChild(el('span', '', ' <a href="mailto:webmaster@' + esc(PAGE.host) + '">E-mail the Webmaster</a><br>You are visitor '));
        f.appendChild(counter('display:inline-block;background:#000;color:#fff;font:bold 13px \'Courier New\',monospace;padding:1px 3px;border-right:1px solid #666'));
        f.appendChild(el('div', '', '<span class="wbf-nn">Netscape Now! 3.0</span><br>Best viewed at 640\u00d7480 in 256 colors. Copyright 1996 ' + esc(PAGE.site) + '.'));
      } },

    // Somebody's own home page: a textured background, everything centred, bevelled bars for rules.
    { id: 'textured', name: 'Textured home page', fits: ['personal', 'social', 'media', 'general'],
      title: function () { return 'Welcome to ' + PAGE.site + '!'; },
      css: function () {
        var linen = tiled('<rect width="24" height="24" fill="#efe6d0"/><path d="M0 6h24M0 18h24" stroke="#e2d6b8"/><path d="M6 0v24M18 0v24" stroke="#f7f0df"/><rect x="11" y="11" width="2" height="2" fill="#d9cba6"/>', 24);
        return 'html,body{background:#efe6d0 ' + linen + ' repeat;color:#000}' +
          'body{font-family:"Times New Roman",Times,serif;font-size:16px;line-height:1.3;max-width:640px;padding:10px 12px 50px}' +
          'h1,h2,h3{text-align:center;color:#800000}h1{font-size:30px}h2{font-size:23px}h3{font-size:18px}h4,h5,h6{font-size:16px}' +
          'a:link,a:link *{color:#0000ee;text-decoration:underline}a:visited,a:visited *{color:#551a8b}a:active,a:active *{color:#ff0000}' +
          'img[data-wbf-pic]{border:5px ridge #996;max-width:min(100%,300px)}' +
          'table{border:5px ridge #cc9;border-spacing:3px;background:#f7f0df}td,th{border:2px inset #cc9}' +
          'hr{border:0;height:8px;background:linear-gradient(#fff,#36c 30%,#024 70%,#000);margin:16px auto;width:80%}' +
          'ul{list-style:none;padding-left:1.6em}ul li::before{content:"\\25CF ";color:#c00;margin-left:-1.1em}ul li:nth-child(even)::before{color:#03c}' + OLD_FORMS +
          '.wbf-top,.wbf-foot{text-align:center}' +
          '.wbf-big{font:bold 34px "Times New Roman",Times,serif;color:#800000;text-shadow:2px 2px 0 #cc9;margin:6px 0}' +
          '.wbf-pipes{font-size:14px;margin:8px 0}.wbf-pipes a{white-space:nowrap}.wbf-new{color:#c00;font:bold 11px Arial,sans-serif;vertical-align:super}';
      },
      build: function (T) {
        T.top.innerHTML = '<div class="wbf-big">Welcome to ' + esc(PAGE.site) + '!</div><div><i>my home on the World Wide Web</i> <span class="wbf-new wbf-blink">NEW!</span></div>';
        if (PAGE.nav.length) {
          var p = el('div', 'wbf-pipes'); p.appendChild(doc.createTextNode('[ '));
          PAGE.nav.slice(0, 9).forEach(function (n, i) { var a = el('a'); a.href = n.h; a.textContent = n.t; if (i) p.appendChild(doc.createTextNode(' | ')); p.appendChild(a); });
          p.appendChild(doc.createTextNode(' ]')); T.top.appendChild(p);
        }
        T.top.appendChild(el('hr'));
        var f = T.foot;
        f.appendChild(el('hr'));
        f.appendChild(el('span', '', 'This page has been visited '));
        f.appendChild(counter('display:inline-block;background:#000;color:#0f0;font:bold 14px \'Courier New\',monospace;padding:1px 3px;border:1px inset #888'));
        f.appendChild(el('span', '', ' times since ' + MONTHS[NOWD.getMonth()] + ' 1996.<br>'));
        f.appendChild(sprite(22, 16, 2, ART.mail, 'Mail'));
        f.appendChild(el('span', '', ' <a href="mailto:webmaster@' + esc(PAGE.host) + '">Send me mail!</a><br><small>Made with a text editor. Best viewed with any browser. &copy; 1996</small>'));
      } },

    // Frames: the menu stays put in its own pane while the page scrolls in another.
    { id: 'frames', name: 'Frames site', fits: ['reference', 'code', 'app'], side: 150, frame: true,
      title: function () { return PAGE.site + ' [frames]'; },
      css: function () {
        return 'html{background:#fff}body{background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.35;max-width:none;padding:0 14px 40px;margin:0}' +
          'h1,h2,h3{font-family:Arial,Helvetica,sans-serif;color:#003366}h1{font-size:22px}h2{font-size:17px}h3{font-size:14px}h4,h5,h6{font-size:13px}' +
          'a:link,a:link *{color:#0033cc;text-decoration:underline}a:visited,a:visited *{color:#660099}' +
          'img[data-wbf-pic]{border:1px solid #000;max-width:min(100%,280px)}' +
          'table{border:1px solid #666;border-spacing:0}td,th{border:1px solid #999}th{background:#ccc}' +
          'hr{border:0;height:2px;border-top:1px solid #666;border-bottom:1px solid #ddd;margin:10px 0;background:none}' + OLD_FORMS +
          '.wbf-side{position:fixed;top:0;bottom:0;left:0;overflow:auto;background:#003366;color:#fff;border-right:6px ridge #c0c0c0;padding:10px 8px;width:calc(var(--wbf-side) + 16px)}' +
          '.wbf-side b{display:block;font:bold 16px "Times New Roman",serif;color:#ffcc00;margin:0 0 10px}' +
          '.wbf-side ul{list-style:none;margin:0;padding:0}.wbf-side li{margin:0 0 6px}.wbf-side li::before{content:"\\25B8 ";color:#ffcc00}' +
          '.wbf-side a:link,.wbf-side a:visited{color:#fff;font-size:12px}.wbf-side a:hover{color:#ffcc00}.wbf-side small{display:block;margin-top:14px;color:#9ab;font-size:10px}' +
          '.wbf-top{border-bottom:6px ridge #c0c0c0;background:#ccc;padding:6px 14px;margin-right:-14px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:baseline}' +
          '.wbf-top b{font:bold 20px Arial,sans-serif;color:#003366}.wbf-top span{font-size:10px}.wbf-foot{font-size:10px;color:#666;margin-top:24px}';
      },
      build: function (T) {
        T.top.innerHTML = '<b>' + esc(PAGE.site) + '</b><span>This site uses frames. <u>No-frames version</u> | <u>Site map</u></span>';
        var nav = navList('', 16);
        if (nav) { T.side.appendChild(el('b', '', 'Contents')); T.side.appendChild(nav); T.side.appendChild(el('small', '', 'Last updated<br>' + dateIn(1996))); }
        T.foot.innerHTML = 'Best viewed with a frames-capable browser at 800\u00d7600. Maintained by webmaster@' + esc(PAGE.host);
      } },

    // The webzine: loud colours, type that shouts, and an issue number.
    { id: 'webzine', name: 'Webzine', fits: ['media', 'news', 'social'],
      title: function () { return PAGE.site.toUpperCase() + ' // issue 1.03'; },
      css: function () {
        return 'html{background:#ff0066}body{background:#ffff33;color:#0000cc;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.35;max-width:600px;padding:0 16px 50px;border-left:14px solid #000;border-right:14px solid #000}' +
          'h1,h2,h3{font-family:Impact,"Arial Black",Arial,sans-serif;text-transform:uppercase;color:#000;letter-spacing:-.5px;line-height:.95;text-shadow:3px 3px 0 #ff0066}' +
          'h1{font-size:48px}h2{font-size:36px}h3{font-size:24px}h4,h5,h6{font-size:15px;color:#ff0066;text-transform:uppercase}' +
          'a:link,a:link *{color:#ff0000;text-decoration:underline}a:visited,a:visited *{color:#990099}a:hover,a:hover *{background:#000;color:#ffff33}' +
          'p:nth-of-type(3n){color:#006600}img[data-wbf-pic]{border:8px solid #000;max-width:min(100%,320px);transform:rotate(-2deg)}' +
          'table{border:4px solid #000;background:#fff}td,th{border:2px solid #000}hr{border:0;height:12px;background:repeating-linear-gradient(90deg,#000 0 12px,#ff0066 12px 24px);margin:18px 0}' + OLD_FORMS +
          '.wbf-top{margin:0 -16px 16px;background:#000;color:#ffff33;padding:10px 16px}' +
          '.wbf-zine{font:normal 54px/0.9 Impact,"Arial Black",sans-serif;text-transform:uppercase;color:#ffff33;text-shadow:4px 4px 0 #ff0066}' +
          '.wbf-issue{font:bold 11px Arial,sans-serif;letter-spacing:2px;color:#00ffff;margin-top:6px}' +
          '.wbf-blocks{margin:10px 0 0;line-height:2.1}.wbf-blocks a:link,.wbf-blocks a:visited{font:bold 12px Arial,sans-serif;text-transform:uppercase;text-decoration:none;padding:3px 7px;color:#000;white-space:nowrap}' +
          '.wbf-blocks a:nth-child(4n+1){background:#00ffff}.wbf-blocks a:nth-child(4n+2){background:#ff0066;color:#fff}.wbf-blocks a:nth-child(4n+3){background:#00ff00}.wbf-blocks a:nth-child(4n){background:#ffff33}' +
          '.wbf-foot{margin:30px -16px 0;background:#000;color:#00ffff;font:bold 11px Arial,sans-serif;letter-spacing:1px;padding:10px 16px;text-transform:uppercase}';
      },
      build: function (T) {
        T.top.innerHTML = '<div class="wbf-zine">' + esc(PAGE.site) + '</div><div class="wbf-issue">ISSUE 1.03 \u00b7 ' + esc(dateIn(1996).toUpperCase()) + ' \u00b7 THE WEB IS THE FUTURE</div>';
        var b = navList('wbf-blocks', 10, 'div');
        if (b) T.top.appendChild(b);
        T.foot.innerHTML = 'Talk back: webmaster@' + esc(PAGE.host) + ' \u00b7 Turn images on \u00b7 &copy; 1996 \u00b7 ';
        T.foot.appendChild(counter('color:#ffff33'));
        T.foot.appendChild(doc.createTextNode(' readers'));
      } },
    // The online service window: a grey window, a toolbar of big buttons, a keyword box and the mail.
    { id: 'window', name: 'Online service window', fits: ['social', 'personal', 'shop'], side: 150, tune: 'homepage',
      title: function () { return 'Welcome, Guest \u2014 ' + PAGE.site; },
      css: function () {
        return 'html{background:#008080}' +
          'body{background:#c0c0c0;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.35;max-width:820px;padding:0 10px 46px;margin:18px auto 80px;border:2px outset #fff;box-shadow:2px 2px 0 #000}' +
          'body>*:not(.wbf-keep){background:#fff;border-left:2px inset #808080;border-right:2px inset #808080;padding-left:12px;padding-right:12px}' +
          'h1,h2,h3{font-family:Arial,Helvetica,sans-serif;color:#000080}h1{font-size:20px}h2{font-size:16px}h3{font-size:14px}h4,h5,h6{font-size:13px}' +
          'a:link,a:link *{color:#0000ff;text-decoration:underline}a:visited,a:visited *{color:#800080}' +
          'img[data-wbf-pic]{max-width:min(100%,280px);border:2px inset #808080;margin:8px auto}' +
          'table{border:2px inset #808080}td,th{border:1px solid #c0c0c0}hr{border:0;border-top:1px solid #808080;border-bottom:1px solid #fff;height:0;margin:8px 0;background:none}' +
          'button,input[type=submit],input[type=button]{background:#c0c0c0;color:#000;border:2px outset #fff;font:12px Arial,sans-serif;padding:2px 10px}' +
          'input,textarea,select{background:#fff;color:#000;border:2px inset #808080;font:12px Arial,sans-serif}iframe,video{display:none}svg{max-width:18px;max-height:18px}' +
          '.wbf-top{margin:0 -10px 8px}' +
          '.wbf-tbar{display:flex;justify-content:space-between;align-items:center;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font:bold 12px Arial,sans-serif;padding:3px 4px 3px 8px}' +
          '.wbf-tbar span{display:flex;gap:2px}.wbf-tbar i{display:inline-block;width:16px;height:14px;background:#c0c0c0;border:1px outset #fff;color:#000;font:bold 10px/12px Arial;text-align:center;font-style:normal}' +
          '.wbf-tools{display:flex;flex-wrap:wrap;gap:2px;padding:4px;border-bottom:2px groove #fff}' +
          '.wbf-tools button{display:flex;flex-direction:column;align-items:center;gap:2px;width:62px;padding:3px 0;font-size:10px;background:#c0c0c0;border:1px solid transparent;cursor:pointer}' +
          '.wbf-tools button:hover{border:1px outset #fff}.wbf-tools b{display:block;width:24px;height:20px;border:1px solid #000;border-radius:3px}' +
          '.wbf-kw{display:flex;gap:6px;align-items:center;padding:5px 8px;font:bold 12px Arial,sans-serif}.wbf-kw input{width:220px}' +
          '.wbf-mail{display:flex;align-items:center;gap:10px;margin:6px 8px;padding:6px 10px;background:#ffffe1;border:1px solid #808080;font:bold 13px Arial,sans-serif;cursor:pointer}' +
          '.wbf-side h6{font:bold 11px Arial,sans-serif;margin:0 0 4px}.wbf-side ul{list-style:none;margin:0;padding:0}.wbf-side li{margin:0 0 3px}' +
          '.wbf-side a:link,.wbf-side a:visited{display:block;padding:5px 6px;border:2px outset #fff;color:#fff;font:bold 11px Arial,sans-serif;text-decoration:none;text-shadow:1px 1px 0 rgba(0,0,0,.5)}' +
          '.wbf-side li:nth-child(6n+1) a{background:#c0392b}.wbf-side li:nth-child(6n+2) a{background:#2b6cb0}.wbf-side li:nth-child(6n+3) a{background:#2f855a}.wbf-side li:nth-child(6n+4) a{background:#b7791f}.wbf-side li:nth-child(6n+5) a{background:#6b46c1}.wbf-side li:nth-child(6n) a{background:#319795}' +
          '.wbf-foot{position:fixed;left:50%;transform:translateX(-50%);bottom:58px;width:min(820px,100vw);background:#c0c0c0;border:2px outset #fff;display:flex;justify-content:space-between;padding:2px 8px;font:11px Arial,sans-serif;z-index:3}' +
          '.wbf-foot span{border:1px inset #808080;padding:0 8px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-tbar', '<span>Welcome, Guest</span><span><i>_</i><i>\u25A1</i><i>\u00d7</i></span>'));
        var tools = el('div', 'wbf-tools');
        [['Read', '#e8d36a'], ['Write', '#f3f3f3'], ['Print', '#9aa3b0'], ['My Files', '#d9a441'], ['Favorites', '#e05a4f'], ['Internet', '#4a8fd6'], ['Channels', '#56b36a'], ['People', '#c48ad8'], ['Weather', '#79c2e8']].forEach(function (t) {
          var b = el('button', '', '<b style="background:' + t[1] + '"></b>' + t[0]); b.type = 'button'; tools.appendChild(b);
        });
        T.top.appendChild(tools);
        var kw = quiet(el('form', 'wbf-kw', 'Keyword: <input type="text" aria-label="Keyword"> <button type="submit">Go</button>'));
        kw.addEventListener('submit', function (e) { e.preventDefault(); var q = kw.querySelector('input').value.trim(); if (q && w.find) w.find(q); });
        T.top.appendChild(kw);
        var mail = el('div', 'wbf-mail'); mail.appendChild(sprite(22, 16, 2, ART.mail, 'Mail'));
        mail.appendChild(el('span', '', 'New mail is waiting! Click to hear it.'));
        mail.addEventListener('click', function () {
          if (w.speechSynthesis && w.SpeechSynthesisUtterance) { try { w.speechSynthesis.cancel(); w.speechSynthesis.speak(new w.SpeechSynthesisUtterance('Welcome! You have new mail.')); } catch (e) {} }
          mail.lastChild.textContent = '1 new message: \u201cRe: re: fwd: funny!!\u201d';
        });
        T.top.appendChild(mail);
        var nav = navList('', 12);
        if (nav) { T.side.appendChild(el('h6', '', 'Channels')); T.side.appendChild(nav); }
        var t0 = Date.now(), st = el('span', '');
        function tick() { var s = Math.floor((Date.now() - t0) / 1000); st.textContent = 'Online time ' + Math.floor(s / 3600) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60); }
        tick(); every(1000, tick);
        T.foot.appendChild(el('span', '', 'Connected at 28,800 bps'));
        T.foot.appendChild(st);
      } }
  ]
});

// ===== 57-era-1999.js =====
// ---- 1999: everyone gets a home page, a visitor counter and a MIDI file. ----------------------------
// Six neighbourhoods of the same city. The furniture is shared; the wallpaper is not.

var GEO = [
  { id: 'space', name: 'Deep Space', fits: ['media', 'reference', 'general'], bg: '#000022', fg: '#ffff00', link: '#00ffff', vlink: '#ff66ff', alink: '#ff0000',
    tile: tiled('<rect width="64" height="64" fill="#000022"/><circle cx="8" cy="10" r="1.5" fill="#fff"/><circle cx="40" cy="30" r="1" fill="#9cf"/><circle cx="55" cy="6" r="1.2" fill="#fff"/><circle cx="22" cy="50" r="1.4" fill="#ff9"/><circle cx="58" cy="52" r="1" fill="#fff"/>', 64) },
  { id: 'parchment', name: 'Parchment', fits: ['news', 'reference', 'general'], bg: '#f4e4b0', fg: '#330000', link: '#0000ee', vlink: '#551a8b', alink: '#ff0000',
    tile: tiled('<rect width="40" height="40" fill="#f4e4b0"/><rect width="40" height="40" fill="none" stroke="#e6d08a" stroke-width="2"/><circle cx="12" cy="14" r="6" fill="#ecd998" opacity=".5"/><circle cx="30" cy="28" r="8" fill="#e9d38c" opacity=".4"/>', 40) },
  { id: 'argyle', name: 'Hot Pink Argyle', fits: ['social', 'shop', 'general'], bg: '#ff00aa', fg: '#ffffff', link: '#ffff00', vlink: '#00ff99', alink: '#00ffff',
    tile: tiled('<rect width="48" height="48" fill="#ff00aa"/><path d="M24 0 L48 24 L24 48 L0 24Z" fill="#aa0077"/><path d="M24 12 L36 24 L24 36 L12 24Z" fill="#ff66cc"/>', 48) },
  { id: 'matrix', name: 'Matrix Green', fits: ['code', 'app'], bg: '#001a00', fg: '#33ff33', link: '#ffffff', vlink: '#99ff99', alink: '#ffff00',
    tile: tiled('<rect width="32" height="32" fill="#001a00"/><path d="M0 0H32M0 0V32" stroke="#003300" stroke-width="1"/><rect x="14" y="14" width="3" height="3" fill="#00aa00"/>', 32) },
  { id: 'sky', name: 'Sky and Clouds', fits: ['personal', 'corporate', 'general'], bg: '#66ccff', fg: '#000066', link: '#cc0000', vlink: '#660066', alink: '#ff6600',
    tile: tiled('<rect width="96" height="96" fill="#66ccff"/><ellipse cx="30" cy="30" rx="22" ry="9" fill="#fff" opacity=".9"/><ellipse cx="44" cy="25" rx="14" ry="8" fill="#fff" opacity=".9"/><ellipse cx="72" cy="74" rx="18" ry="7" fill="#fff" opacity=".8"/>', 96) },
  { id: 'disco', name: 'Disco Checker', fits: ['media', 'social', 'general'], bg: '#220044', fg: '#ffffff', link: '#ffcc00', vlink: '#ff66ff', alink: '#33ff33',
    tile: tiled('<rect width="40" height="40" fill="#220044"/><rect width="20" height="20" fill="#5500aa"/><rect x="20" y="20" width="20" height="20" fill="#5500aa"/>', 40) }
];
function geoCss() {
  var T = this;
  return 'html,body{background:' + T.bg + ' ' + T.tile + ' repeat;color:' + T.fg + '}' +
    'body{font-family:"Comic Sans MS","Comic Sans","Chalkboard SE",cursive;font-size:16px;line-height:1.35;max-width:780px;padding:12px 10px 60px}' +
    'a:link,a:link *{color:' + T.link + ';text-decoration:underline}a:visited,a:visited *{color:' + T.vlink + '}a:hover,a:hover *,a:active,a:active *{color:' + T.alink + '}' +
    'h1,h2,h3,h4{text-align:center;text-shadow:2px 2px 0 #000}h1{font-size:34px}h2{font-size:26px;text-decoration:underline}h3{font-size:20px;font-style:italic}h4,h5,h6{font-size:16px}' +
    'h1{background:' + RAINBOW + ' 0 0/200% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;text-shadow:none;animation:wbfRainbow 2s linear infinite}' +
    'img[data-wbf-pic]{border:4px outset ' + T.link + ';padding:2px;background:#fff}' +
    'hr{height:10px;border:0;background:' + RAINBOW + ';margin:16px 0}' +
    'button,input[type=submit],input[type=button]{background:#c0c0c0;color:#000;border:3px outset #fff;padding:3px 10px;font-family:Arial,sans-serif}' +
    'input,textarea,select{background:#fff;color:#000;border:2px inset #888;font-family:"Courier New",monospace}' +
    'table{border:3px ridge ' + T.link + ';border-spacing:2px}td,th{border:1px solid ' + T.link + '}' +
    'pre,code{font-family:"Courier New",monospace;background:#000;color:#33ff33;padding:2px 4px}pre{border:2px inset #888;padding:8px;overflow:auto}' +
    'blockquote{border-left:8px double ' + T.link + ';margin:12px 16px;padding-left:10px;font-style:italic;background:rgba(0,0,0,.25)}' +
    'iframe{display:none}svg{max-width:28px;max-height:28px}' +
    ':is(main,article,[role=main]){border:6px ridge ' + T.link + ';padding:10px;background:rgba(0,0,0,.26);margin:12px 0}' +
    '.wbf-top,.wbf-foot{text-align:center}' +
    '.wbf-marquee{border:3px ridge ' + T.link + ';background:#000;padding:4px 0;margin:0 0 8px}.wbf-marquee span{color:#ff0;font-weight:bold}' +
    '.wbf-uc{font-weight:bold;color:#f00;text-shadow:1px 1px 0 #000;margin:6px 0}' +
    '.wbf-side{border:4px ridge ' + T.link + ';background:rgba(0,0,0,.35);padding:6px;text-align:center;font-size:14px}' +
    '.wbf-side ul{list-style:none;padding:0;margin:6px 0;text-align:left}.wbf-side li{margin:4px 0}.wbf-side li::before{content:"\\2605 ";color:#ff0}' +
    '.wbf-side h6{font-size:14px;margin:2px 0;text-decoration:underline}' +
    '.wbf-btn88{display:inline-block;width:88px;height:31px;text-align:center;font:bold 10px/27px Arial,sans-serif;border:2px outset #ddd;margin:3px;color:#fff;vertical-align:middle}' +
    '.wbf-ring{background:' + RAINBOW + ' 0 0/200% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:wbfRainbow 2s linear infinite;font-weight:bold}' +
    '.wbf-gb{border:4px ridge ' + T.link + ';background:rgba(0,0,0,.35);padding:8px;margin:16px auto;max-width:520px;text-align:left;font-size:14px}' +
    '.wbf-gb-title{text-align:center;font-weight:bold;font-size:18px;text-decoration:underline}.wbf-gb-row{margin:4px 0;border-bottom:1px dashed ' + T.link + '}' +
    '.wbf-gb-note{font-size:11px;opacity:.8;text-align:center}.wbf-gb-form{margin:8px 0 4px;text-align:center}';
}
function geoBuild(T) {
  T.top.innerHTML = '<div class="wbf-marquee"><span>~*~ Welcome to my homepage!!! ~*~ Thanks for visiting ~*~ Please sign my guestbook ~*~ This page is best viewed in Netscape Navigator 4.0 at 800x600 ~*~</span></div>';
  var uc = el('div', 'wbf-uc');
  uc.appendChild(sprite(64, 26, 2, ART.barrier, 'Under construction'));
  uc.appendChild(el('span', 'wbf-blink', ' UNDER CONSTRUCTION '));
  uc.appendChild(sprite(64, 26, 2, ART.barrier, 'Under construction'));
  T.top.appendChild(uc);
  T.top.appendChild(sprite(260, 18, 3, ART.fire, 'Flames'));
  var nav = navList('', 12);
  if (nav) {
    T.side.appendChild(sprite(30, 30, 2, ART.globe, 'Spinning globe'));
    T.side.appendChild(el('h6', '', 'My Links'));
    T.side.appendChild(nav);
    T.side.appendChild(sprite(34, 34, 2, ART.burst, 'New!'));
    var mail = el('div', '');
    mail.appendChild(sprite(20, 20, 2, ART.at, 'E-mail'));
    mail.appendChild(el('div', '', '<a href="mailto:webmaster@geocities.com">E-mail me!</a>'));
    T.side.appendChild(mail);
  }
  var f = T.foot;
  f.appendChild(sprite(260, 18, 3, ART.fire, 'Flames'));
  f.appendChild(el('p', '', 'You are visitor number'));
  f.appendChild(counter('display:inline-block;background:#000;color:#0f0;font:bold 18px \'Courier New\',monospace;padding:2px 5px;border:1px inset #888;margin:1px'));
  f.appendChild(guestbook({ title: 'Sign my Guestbook!', seeds: [{ n: 'xX_sk8r_Xx', m: 'kewl page!! check out mine 2' }, { n: 'Webmistress Luna', m: 'Love the background. Added you to my links ~*~' }] }));
  function badge(label, bg) { return '<span class="wbf-btn88" style="background:' + bg + '">' + label + '</span>'; }
  f.appendChild(el('p', '', badge('Netscape Now!', '#003399') + badge('IE 4.0', '#1166cc') + badge('Made on a Mac', '#666') + badge('Valid HTML 3.2', '#009933') + badge('Webring', '#990066') + badge('Y2K Ready', '#cc6600')));
  f.appendChild(el('p', '', '<span class="wbf-ring">[ &lt;&lt; Prev ]  [ Random ]  [ Next &gt;&gt; ]</span><br><small>This site is a proud member of the <b>Cool Pages Webring</b></small>'));
  f.appendChild(el('p', '', '<small>&copy; 1999 &mdash; Last updated ' + dateIn(1999) + '</small>'));
}
function geoSplash() {
  var T = this;
  var s = splashScreen('background:' + T.bg + ' ' + T.tile + ';color:' + T.fg + ';font-family:"Comic Sans MS","Chalkboard SE",cursive',
    '<div style="font-size:15px;margin-bottom:6px">~*~ ' + esc(T.name) + ' ~*~</div>' +
    '<div style="font-size:42px;font-weight:bold;margin:8px;background:' + RAINBOW + ' 0 0/200% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:wbfRainbow 2s linear infinite">WELCOME!!!</div>' +
    '<div style="margin:10px 0" class="wbf-blink">&#9888; This page is best viewed at 800x600 &#9888;</div>' +
    '<a href="#" class="wbf-enter" style="font-size:26px;color:' + T.link + ';text-decoration:underline">[ CLICK HERE TO ENTER ]</a>' +
    '<div style="margin-top:18px;font-size:13px"><label><input type="checkbox" class="wbf-music"' + (O.music !== false ? ' checked' : '') + '> turn on the MIDI music</label></div>');
  s.querySelector('.wbf-enter').addEventListener('click', function (e) {
    e.preventDefault();
    if (s.querySelector('.wbf-music').checked) { playMusic('homepage'); if (bar) bar.update(); }
    s.remove();
  });
}
era({
  id: 'geocities', year: 1999, label: '1999', name: 'Personal home pages', tune: 'homepage', navhide: true, noembed: true, side: 150, dither: 'websafe', dialup: true, sparkles: true,
  title: function (t) { return '~*~ ' + t + ' ~*~ (Under Construction)'; },
  css: geoCss, build: geoBuild, splash: geoSplash,
  styles: GEO
});

// ===== 58-era-2000.js =====
// ---- 2000: the web on a phone. A green screen 96 dots wide, numbered links and "Loading..." --------
// Phones of the time showed specially cut-down pages on tiny one-colour screens, a few short lines at a
// time, moved with arrow keys and two soft keys, over a connection that took seconds per page.

era({
  id: 'phone', year: 2000, label: '2000', name: 'The phone web', tune: 'ambient', navhide: true, headhide: true, noembed: true, pageoff: true,
  styles: [
    { id: 'mono', name: 'Mono phone', fits: [],
      title: function () { return PAGE.site + ' (mobile)'; },
      css: function () {
        return 'html{background:#cfd8dc radial-gradient(circle at 50% 30%,#eef2f3,#b0bcc2);background-attachment:fixed}' +
          'body{background:transparent;max-width:none;padding:0 0 120px}' +
          '.wbf-top{display:flex;flex-direction:column;align-items:center;padding:30px 0 0}' +
          '.wbf-phone{width:300px;background:linear-gradient(90deg,#2b3a44,#4a5b66 18%,#3b4a54 50%,#4a5b66 82%,#2b3a44);border-radius:60px 60px 80px 80px / 40px 40px 120px 120px;padding:34px 22px 40px;box-shadow:0 18px 40px rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.2)}' +
          '.wbf-ear{width:60px;height:8px;margin:0 auto 16px;border-radius:4px;background:#1b252c;box-shadow:inset 0 1px 2px #000}' +
          '.wbf-brand{text-align:center;font:bold 11px Arial,sans-serif;letter-spacing:4px;color:#9fb0ba;margin-bottom:8px}' +
          '.wbf-glass{background:#0c1216;border-radius:10px;padding:12px}.wbf-glass canvas{display:block;width:256px;height:174px;image-rendering:pixelated;border-radius:2px}' +
          '.wbf-soft{display:flex;justify-content:space-between;margin:16px 6px 10px}' +
          '.wbf-soft button,.wbf-pad button{background:linear-gradient(#e6ecef,#a9b6bd);color:#1b252c;border:0;border-radius:14px;font:bold 12px Arial,sans-serif;padding:6px 0;width:74px;box-shadow:0 2px 0 #1b252c;cursor:pointer}' +
          '.wbf-nav{display:flex;justify-content:center;gap:10px;margin:4px 0 12px}.wbf-nav button{width:52px;height:30px;border-radius:15px;background:linear-gradient(#c3ced3,#8797a0);border:0;box-shadow:0 2px 0 #1b252c;font:bold 14px Arial,sans-serif;color:#1b252c;cursor:pointer}' +
          '.wbf-nav button.wbf-ok{width:64px;background:linear-gradient(#9bd36a,#5a9a2e)}' +
          '.wbf-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 14px;padding:0 10px}.wbf-pad button{width:auto;border-radius:12px;padding:5px 0}.wbf-pad button small{display:block;font:9px Arial,sans-serif;color:#46555e}' +
          '.wbf-tip{font:13px/1.5 Arial,sans-serif;color:#33434c;text-align:center;margin:18px 0 6px;max-width:420px}' +
          '.wbf-human{background:#33434c;color:#fff;border:0;border-radius:14px;padding:6px 14px;font:13px Arial,sans-serif;cursor:pointer}' +
          'html[data-wbf-human] body{max-width:760px;padding:0 20px 120px;background:#fff;font:14px/1.4 Arial,sans-serif;color:#222}' +
          '.wbf-foot{text-align:center;font:12px Arial,sans-serif;color:#51626b;margin-top:20px}';
      },
      build: function (T) {
        var W = 96, H = 65;
        var phone = el('div', 'wbf-phone', '<div class="wbf-ear"></div><div class="wbf-brand">' + esc(PAGE.site.toUpperCase().slice(0, 14)) + '</div>');
        var glass = el('div', 'wbf-glass'), cv = doc.createElement('canvas'); cv.width = W; cv.height = H; glass.appendChild(cv); phone.appendChild(glass);
        var g = cv.getContext('2d');
        // Screens: the home deck (a numbered list), a loading bar, or a card of text.
        var items = PAGE.nav.slice(0, 9).map(function (n) { return { t: n.t, h: n.h, link: true }; })
          .concat(PAGE.heads.slice(0, 12).map(function (h) { return { t: h.t, h: h.h, p: h.p }; }));
        if (!items.length) items = [{ t: PAGE.title, p: 'This page has nothing small enough for a phone.' }];
        var mode = 'home', sel = 0, top = 0, card = [], cardTop = 0, loadT = 0, after = null, timer = null;
        function wrap(text, width) {
          g.font = '8px Arial'; var words = String(text).split(/\s+/), lines = [], line = '';
          words.forEach(function (wd) { var t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > width && line) { lines.push(line); line = wd; } else line = t; });
          if (line) lines.push(line); return lines;
        }
        function draw() {
          g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; g.textBaseline = 'top';
          g.font = '8px Arial';
          // status line: signal and battery
          for (var s = 0; s < 4; s++) g.fillRect(1 + s * 2, 6 - s * 1.5, 1, 1 + s * 1.5);
          g.fillRect(W - 9, 2, 7, 4); g.fillRect(W - 2, 3, 1, 2);
          var head = mode === 'card' ? clip(card.title, 16) : PAGE.site.slice(0, 16);
          g.fillText(head, 12, -1);
          g.fillRect(0, 8, W, 1);
          if (mode === 'home') {
            var rows = 5; if (sel < top) top = sel; if (sel >= top + rows) top = sel - rows + 1;
            for (var r = 0; r < rows && top + r < items.length; r++) {
              var i = top + r, y = 10 + r * 9, label = (i < 9 ? (i + 1) + ' ' : '') + items[i].t;
              if (i === sel) { g.fillRect(0, y, W - 3, 9); g.fillStyle = '#fff'; }
              g.fillText(clip(label, 22), 1, y);
              g.fillStyle = '#000';
            }
            var bh = Math.max(4, 45 * rows / Math.max(rows, items.length));
            g.fillRect(W - 2, 10 + (45 - bh) * (top / Math.max(1, items.length - rows)), 2, bh);
          } else if (mode === 'load') {
            g.fillText('Loading...', 22, 22);
            g.strokeStyle = '#000'; g.strokeRect(10.5, 36.5, 75, 7); g.fillRect(12, 38, Math.min(72, loadT * 72), 4);
            var dots = Math.floor(loadT * 12) % 4; g.fillText('\u00b7'.repeat(dots), 40, 46);
          } else {
            for (var c = 0; c < 6 && cardTop + c < card.lines.length; c++) g.fillText(card.lines[cardTop + c], 1, 10 + c * 9);
          }
          g.fillRect(0, H - 9, W, 1);
          g.fillText(mode === 'home' ? 'Select' : mode === 'load' ? 'Stop' : (card.h ? 'Go' : ''), 1, H - 9);
          var right = mode === 'home' ? 'Options' : 'Back'; g.fillText(right, W - g.measureText(right).width - 1, H - 9);
          // one bit per dot, in the colour of a backlit LCD
          var im = g.getImageData(0, 0, W, H), d = im.data;
          for (var k = 0; k < d.length; k += 4) { var on = d[k] < 150; d[k] = on ? 26 : 150; d[k + 1] = on ? 38 : 182; d[k + 2] = on ? 20 : 108; }
          g.putImageData(im, 0, 0);
        }
        function load(then) { mode = 'load'; loadT = 0; after = then; clearInterval(timer); timer = setInterval(function () { loadT += calm ? 1 : 0.06 + Math.random() * 0.05; if (loadT >= 1) { clearInterval(timer); after(); } draw(); }, 120); draw(); }
        function open(i) {
          var it = items[i];
          if (it.link) { load(function () { w.location.href = it.h; }); return; }
          load(function () { card = { title: it.t, h: it.h, lines: wrap(it.t, 92).concat(['']).concat(wrap(it.p || '(no more text)', 92)) }; cardTop = 0; mode = 'card'; draw(); });
        }
        function key(k) {
          if (mode === 'load') { if (k === 'back' || k === 'left') { clearInterval(timer); mode = card.lines ? 'card' : 'home'; draw(); } return; }
          if (mode === 'home') {
            if (k === 'up') sel = (sel - 1 + items.length) % items.length;
            else if (k === 'down') sel = (sel + 1) % items.length;
            else if (k === 'ok' || k === 'left') open(sel);
            else if (/^[1-9]$/.test(k) && +k <= items.length) { sel = +k - 1; open(sel); return; }
          } else {
            if (k === 'up') cardTop = Math.max(0, cardTop - 1);
            else if (k === 'down') cardTop = Math.min(Math.max(0, card.lines.length - 6), cardTop + 1);
            else if (k === 'back' || k === 'right') { mode = 'home'; card = {}; }
            else if ((k === 'ok' || k === 'left') && card.h) { var to = card.h; load(function () { w.location.href = to; }); return; }
          }
          draw();
        }
        var soft = el('div', 'wbf-soft'), nav = el('div', 'wbf-nav'), pad = el('div', 'wbf-pad');
        function btn(box, label, k, cls) { var b = el('button', cls || '', label); b.type = 'button'; b.addEventListener('click', function () { key(k); }); box.appendChild(b); }
        btn(soft, '\u2014', 'left'); btn(soft, '\u2014', 'right');
        btn(nav, '\u25B2', 'up'); btn(nav, 'OK', 'ok', 'wbf-ok'); btn(nav, '\u25BC', 'down');
        ['1', '2 <small>abc</small>', '3 <small>def</small>', '4 <small>ghi</small>', '5 <small>jkl</small>', '6 <small>mno</small>', '7 <small>pqrs</small>', '8 <small>tuv</small>', '9 <small>wxyz</small>'].forEach(function (l, i) { btn(pad, l, String(i + 1)); });
        phone.appendChild(soft); phone.appendChild(nav); phone.appendChild(pad);
        T.top.appendChild(phone);
        T.top.appendChild(el('div', 'wbf-tip', 'Arrow keys and Enter work too; Backspace goes back. Number keys jump straight to a link.'));
        T.top.appendChild(humanToggle('Show the full page', 'Back to the phone'));
        function onKey(e) {
          if (root.hasAttribute('data-wbf-human') || e.metaKey || e.ctrlKey || e.altKey) return;
          var t = e.target, tag = t && t.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
          var k = { ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', Backspace: 'back', ArrowLeft: 'back' }[e.key] || (/^[1-9]$/.test(e.key) ? e.key : '');
          if (!k) return; e.preventDefault(); key(k);
        }
        doc.addEventListener('keydown', onKey, true);
        eraCleanups.push(function () { doc.removeEventListener('keydown', onKey, true); clearInterval(timer); });
        draw();
        T.foot.innerHTML = 'Each link takes a few seconds to load, as it did. ' + num(PAGE.words) + ' words would have been about ' + Math.max(1, Math.round(PAGE.words / 60)) + ' screens.';
      } }
  ]
});

// ===== 59-era-2002.js =====
// ---- 2002: the dot-com years. Small type, many boxes, and a banner ad that wants a word with you. --

var Y2K_FORMS = 'button,input[type=submit],input[type=button]{background:#ddd;color:#000;border:2px outset #eee;padding:0 6px;font:11px Arial,sans-serif}' +
  'input,textarea,select{background:#fff;color:#000;border:1px solid #666;font:11px Arial,sans-serif;padding:1px}iframe{display:none}svg{max-width:20px;max-height:20px}';
function bannerAd(box) {
  var ad = el('div', 'wbf-ad');
  ad.appendChild(sprite(234, 30, 2, ART.banner, 'Banner advertisement'));
  ad.appendChild(el('small', '', 'ADVERTISEMENT'));
  box.appendChild(ad);
}
function findBox(html, sel) {
  var s = el('div', '', html);
  s.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var q = s.querySelector(sel || 'input').value; if (q && w.find) w.find(q); });
  return quiet(s);
}

era({
  id: 'portal', year: 2002, label: '2002', name: 'The dot-com web', tune: 'midnight', navhide: true, headhide: true, noembed: true, dialup: true,
  styles: [
    // The news portal: three columns, section list, navy headlines, boxed modules.
    { id: 'news', name: 'News portal', fits: ['news', 'general'], side: 150,
      title: function () { return PAGE.site + ' - Home'; },
      css: function () {
        return 'html{background:#fff}body{background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.3;max-width:770px;padding:6px 6px 40px}' +
          'h1,h2,h3{font-family:"Times New Roman",Times,serif;color:#000066}h1{font-size:22px}h2{font-size:17px}h3{font-size:15px}h4,h5,h6{font-size:12px;color:#cc0000;text-transform:uppercase}' +
          'h1 a:link,h2 a:link,h3 a:link{text-decoration:underline}p{font-family:"Times New Roman",Times,serif;font-size:14px}' +
          'a:link,a:link *{color:#000066;text-decoration:underline}a:visited,a:visited *{color:#666699}a:hover,a:hover *{color:#cc0000}' +
          'img[data-wbf-pic]{border:1px solid #000;max-width:min(100%,220px);float:right;margin:2px 0 6px 10px}' +
          'ul{padding-left:1.3em}li{font-size:11px}table{border:1px solid #999;border-spacing:0}td,th{border:1px solid #ccc;font-size:11px}th{background:#ccc}' +
          'hr{border:0;border-top:1px solid #999;height:0;margin:8px 0;background:none;clear:both}:is(article,section){clear:both}' + Y2K_FORMS +
          '.wbf-ad{text-align:center;margin:0 0 6px}.wbf-ad small{display:block;font-size:9px;color:#666}' +
          '.wbf-brand{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #000;padding:2px 0 4px}' +
          '.wbf-brand b{font:bold 28px "Times New Roman",Times,serif}.wbf-brand span{font-size:10px}' +
          '.wbf-tabs{background:#000066;padding:3px 4px 0;margin:0;font-size:11px;line-height:1.9;display:block}' +
          '.wbf-tabs a:link,.wbf-tabs a:visited{background:#99aacc;color:#000;font-weight:bold;text-decoration:none;padding:3px 7px;margin-right:2px;white-space:nowrap}.wbf-tabs a:first-child{background:#fff}' +
          '.wbf-sub{background:#ccd6e6;font-size:10px;padding:3px 6px;margin:0 0 8px;display:flex;justify-content:space-between}' +
          '.wbf-mod{border:1px solid #666;margin:0 0 8px;background:#fff}.wbf-mod h6{background:#666;color:#fff;font:bold 10px Arial,sans-serif;letter-spacing:1px;padding:2px 4px;margin:0;text-transform:uppercase}' +
          '.wbf-mod ul{list-style:none;margin:0;padding:3px 4px}.wbf-mod li{margin:1px 0;font-size:11px}.wbf-mod div{padding:4px;font-size:11px}' +
          '.wbf-pollbar{display:block;height:8px;background:#000066;margin:1px 0 4px}' +
          '.wbf-foot{clear:both;border-top:1px solid #000;margin-top:20px;padding-top:6px;font-size:10px;text-align:center;color:#333}';
      },
      build: function (T) {
        bannerAd(T.top);
        T.top.appendChild(el('div', 'wbf-brand', '<b>' + esc(PAGE.site) + '</b><span>UPDATED ' + dateIn(2002).toUpperCase() + ' &nbsp;|&nbsp; <u>Personalize Your Weather</u></span>'));
        var tabs = navList('wbf-tabs', 7, 'div');
        if (tabs && /^home$/i.test(PAGE.nav[0].t)) T.top.appendChild(tabs);
        else if (tabs) { var home = el('a'); home.href = w.location.origin + '/'; home.textContent = 'Home'; tabs.insertBefore(doc.createTextNode(' '), tabs.firstChild); tabs.insertBefore(home, tabs.firstChild); T.top.appendChild(tabs); }
        T.top.appendChild(el('div', 'wbf-sub', '<span><u>Make this your home page</u> | <u>Free E-mail</u> | <u>Site Map</u> | <u>Help</u></span><span>Welcome, Guest [<u>Sign In</u>]</span>'));
        var nav = navList('', 14);
        if (nav) { var m = el('div', 'wbf-mod', '<h6>Sections</h6>'); m.appendChild(nav); T.side.appendChild(m); }
        var s = findBox('<h6>Search</h6><div><form><input type="text" size="12" aria-label="Find on this page"> <input type="submit" value="Go"></form></div>'); s.className = 'wbf-mod';
        T.side.appendChild(s);
        var poll = el('div', 'wbf-mod', '<h6>Today\u2019s Poll</h6><div>Is the Internet a fad?<br><label><input type="radio" name="wbfpoll"> Yes</label><br><label><input type="radio" name="wbfpoll"> No</label><br><button type="button">Vote</button></div>');
        poll.querySelector('button').addEventListener('click', function () {
          poll.lastChild.innerHTML = 'Is the Internet a fad?<br>Yes 38%<span class="wbf-pollbar" style="width:38%"></span>No 62%<span class="wbf-pollbar" style="width:62%"></span><small>Not a scientific poll.</small>';
        });
        T.side.appendChild(poll);
        var v = el('div', 'wbf-mod', '<h6>Visitors</h6>'), vd = el('div', '');
        vd.appendChild(counter('font:bold 12px \'Courier New\',monospace', 7)); v.appendChild(vd); T.side.appendChild(v);
        T.foot.innerHTML = '<u>About Us</u> | <u>Advertise</u> | <u>Privacy Policy</u> | <u>Terms of Service</u> | <u>Jobs</u><br>Copyright &copy; 2002 ' + esc(PAGE.site) + '. All rights reserved. Optimized for Internet Explorer 6 at 800&times;600.';
      } },

    // The online store: tabs for the departments, a cart in the corner, and a button on everything.
    { id: 'store', name: 'Online store', fits: ['shop'], side: 150,
      title: function () { return PAGE.site + ': Shop Online'; },
      css: function () {
        var c = PAGE.accent || '#003399';
        return 'html{background:#fff}body{background:#fff;color:#000;font-family:Verdana,Arial,Helvetica,sans-serif;font-size:11px;line-height:1.4;max-width:780px;padding:6px 6px 40px}' +
          'h1,h2,h3{font-family:Verdana,Arial,sans-serif;color:#cc6600;font-weight:bold}h1{font-size:17px}h2{font-size:14px;border-bottom:1px dashed #ccc;padding-bottom:2px}h3{font-size:12px;color:#000}h4,h5,h6{font-size:11px;color:#990000}' +
          'a:link,a:link *{color:#003399;text-decoration:underline}a:visited,a:visited *{color:#996633}a:hover,a:hover *{color:#cc6600}' +
          'img[data-wbf-pic]{border:1px solid #ccc;padding:3px;background:#fff;max-width:min(100%,120px);float:left;margin:2px 10px 6px 0}' +
          'hr{border:0;border-top:1px dashed #999;height:0;margin:8px 0;background:none;clear:both}ul{padding-left:1.4em}table{border:0;border-spacing:0}td,th{border-bottom:1px solid #eee;font-size:11px}' +
          'button,input[type=submit],input[type=button]{background:#ffcc33 linear-gradient(#ffe680,#ffb300);color:#000;border:1px solid #996600;border-radius:10px;padding:1px 10px;font:bold 10px Verdana,sans-serif}' +
          'input,textarea,select{background:#fff;color:#000;border:1px solid #666;font:11px Verdana,sans-serif;padding:1px}iframe{display:none}svg{max-width:16px;max-height:16px}' +
          '.wbf-shead{display:flex;justify-content:space-between;align-items:flex-end;padding:2px 0 6px}.wbf-shead b{font:bold italic 30px Georgia,"Times New Roman",serif;color:' + c + ';letter-spacing:-1px}' +
          '.wbf-shead span{font-size:10px;text-align:right}.wbf-cart{display:inline-block;border:1px solid #996600;background:#ffffcc;padding:2px 8px;margin-bottom:3px;font-weight:bold}' +
          '.wbf-stabs{background:' + c + ';padding:4px 4px 0;font-size:10px;line-height:2;display:block;border-bottom:3px solid #ffcc33}' +
          '.wbf-stabs a:link,.wbf-stabs a:visited{background:#e8e8e8;color:#000;font-weight:bold;text-decoration:none;padding:3px 8px;margin-right:2px;border-radius:6px 6px 0 0;white-space:nowrap}.wbf-stabs a:first-child{background:#ffcc33}' +
          '.wbf-sfind{background:#eee;border-bottom:1px solid #ccc;padding:4px 6px;margin:0 0 8px;font-size:10px}.wbf-sfind form{display:inline}' +
          '.wbf-promo{border:2px solid #cc0000;background:#ffffcc;color:#cc0000;font-weight:bold;text-align:center;padding:4px;margin:0 0 8px}' +
          '.wbf-mod{border:1px solid ' + c + ';margin:0 0 8px}.wbf-mod h6{background:' + c + ';color:' + inkOn(c.length === 7 ? c : '#003399') + ';font:bold 10px Verdana,sans-serif;padding:2px 4px;margin:0}.wbf-mod ul{list-style:none;margin:0;padding:3px 4px}.wbf-mod li{margin:1px 0;font-size:10px}.wbf-mod li::before{content:"\\00BB ";color:#cc6600}.wbf-mod div{padding:4px;font-size:10px}' +
          '.wbf-foot{clear:both;border-top:1px solid #999;margin-top:20px;padding-top:6px;font-size:10px;text-align:center;color:#333}.wbf-safe{display:inline-block;border:1px solid #999;padding:2px 8px;margin:4px;color:#006600;font-weight:bold}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-shead', '<b>' + esc(PAGE.site) + '</b><span><span class="wbf-cart">\u25A3 Shopping Cart: 0 items</span><br><u>Your Account</u> | <u>Order Status</u> | <u>Wish List</u> | <u>Help</u></span>'));
        var tabs = navList('wbf-stabs', 7, 'div'); if (tabs) T.top.appendChild(tabs);
        var f = findBox('<form>Search: <select aria-label="Department"><option>All Products</option></select> <input type="text" size="26" aria-label="Find on this page"> <input type="submit" value="Go!"></form>'); f.className = 'wbf-sfind';
        T.top.appendChild(f);
        T.top.appendChild(el('div', 'wbf-promo', 'FREE shipping on orders over $25! <u>See details</u>'));
        var nav = navList('', 14);
        if (nav) { var m = el('div', 'wbf-mod', '<h6>Browse</h6>'); m.appendChild(nav); T.side.appendChild(m); }
        if (PAGE.heads.length) {
          var t = el('div', 'wbf-mod', '<h6>Top Sellers</h6>'), ol = el('ul');
          PAGE.heads.slice(0, 5).forEach(function (h) { var li = el('li'), a = el(h.h ? 'a' : 'span'); if (h.h) a.href = h.h; a.textContent = clip(h.t, 40); li.appendChild(a); ol.appendChild(li); });
          t.appendChild(ol); T.side.appendChild(t);
        }
        T.side.appendChild(el('div', 'wbf-mod', '<h6>New Customer?</h6><div>Start here. Checkout is safe and easy with our secure server.</div>'));
        T.foot.innerHTML = '<span class="wbf-safe">\u2713 Secure Shopping</span><span class="wbf-safe">\u2709 E-mail a Friend</span><br><u>About Us</u> | <u>Shipping Rates</u> | <u>Returns</u> | <u>Privacy Notice</u> | <u>Affiliates</u><br>&copy; 2002 ' + esc(PAGE.site) + '. All rights reserved.';
      } },

    // The directory: before search won, the web was a list of categories kept by hand.
    { id: 'directory', name: 'Web directory', fits: ['reference', 'personal', 'shop', 'general'],
      title: function () { return PAGE.site + '!'; },
      css: function () {
        return 'html{background:#fff}body{background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.3;max-width:700px;padding:8px 8px 40px}' +
          'h1,h2,h3{font-family:Arial,Helvetica,sans-serif;background:#eeeeee;border-top:1px solid #9c9c9c;padding:2px 5px;color:#000;font-size:14px}h4,h5,h6{font-size:13px}' +
          'a:link,a:link *{color:#0000cc;text-decoration:underline}a:visited,a:visited *{color:#551a8b}a:hover,a:hover *{color:#cc0000}' +
          'img[data-wbf-pic]{border:1px solid #999;max-width:min(100%,180px);float:right;margin:2px 0 6px 10px}:is(article,section){clear:both}' +
          'table{border:0;border-spacing:0}td,th{border-bottom:1px solid #ddd;font-size:12px}hr{border:0;border-top:1px solid #9c9c9c;height:0;margin:8px 0;background:none;clear:both}' + Y2K_FORMS +
          '.wbf-top{text-align:center}.wbf-logo{font:italic bold 46px/1 "Times New Roman",Times,serif;color:#cc0000;letter-spacing:-2px;margin:4px 0}.wbf-logo sup{font-size:20px}' +
          '.wbf-icons{font-size:11px;margin:4px 0}.wbf-icons u{margin:0 6px;color:#0000cc}' +
          '.wbf-search{background:#eeeeee;border:1px solid #9c9c9c;padding:8px;margin:8px auto}.wbf-search input[type=text]{width:60%;font-size:13px}' +
          '.wbf-dir{columns:2;column-gap:24px;text-align:left;margin:10px 0;padding:0;list-style:none}.wbf-dir li{break-inside:avoid;margin:0 0 8px;list-style:none}' +
          '.wbf-dir li>a:link,.wbf-dir li>a:visited{font-weight:bold;font-size:15px}.wbf-dir small{display:block;font-size:11px;color:#0000cc}' +
          '.wbf-innews{text-align:left;border:1px solid #9c9c9c;margin:10px 0}.wbf-innews b{display:block;background:#ffffcc;border-bottom:1px solid #9c9c9c;padding:2px 5px}.wbf-innews ul{margin:4px 0;padding-left:1.6em}.wbf-innews li{font-size:12px}' +
          '.wbf-foot{clear:both;text-align:center;font-size:11px;border-top:1px solid #9c9c9c;margin-top:20px;padding-top:6px}';
      },
      build: function (T) {
        T.top.innerHTML = '<div class="wbf-logo">' + esc(PAGE.site) + '<sup>!</sup></div><div class="wbf-icons"><u>Mail</u><u>My Page</u><u>Chat</u><u>Auctions</u><u>Weather</u><u>Help</u></div>';
        var s = findBox('<form><input type="text" aria-label="Find on this page"> <input type="submit" value="Search"> <small><u>advanced search</u></small></form>'); s.className = 'wbf-search';
        T.top.appendChild(s);
        if (PAGE.nav.length) {
          var dir = el('ul', 'wbf-dir'), subs = ['Guides', 'Directories', 'Events', 'People', 'Reviews', 'Photos', 'Local', 'Humor', 'History', 'FAQs'];
          PAGE.nav.slice(0, 12).forEach(function (n, i) {
            var li = el('li'), a = el('a'); a.href = n.h; a.textContent = n.t;
            li.appendChild(a); li.appendChild(el('small', '', subs[i % 10] + ', ' + subs[(i * 3 + 1) % 10] + ', ' + subs[(i * 7 + 4) % 10] + '...'));
            dir.appendChild(li);
          });
          T.top.appendChild(dir);
        }
        if (PAGE.heads.length) {
          var box = el('div', 'wbf-innews', '<b>In the News</b>'), ul = el('ul');
          PAGE.heads.slice(0, 5).forEach(function (h) { var li = el('li'), a = el(h.h ? 'a' : 'span'); if (h.h) a.href = h.h; a.textContent = h.t; li.appendChild(a); ul.appendChild(li); });
          box.appendChild(ul); T.top.appendChild(box);
        }
        T.foot.innerHTML = '<u>How to Suggest a Site</u> - <u>Company Info</u> - <u>Privacy Policy</u> - <u>Terms of Service</u> - <u>Jobs</u> - <u>Advertise With Us</u><br>Copyright &copy; 2002 ' + esc(PAGE.site) + '. All rights reserved.';
      } },

    // The agency-built company site: an intro you must skip, tiny capitals, and one accent colour.
    { id: 'intro', name: 'Skip-intro company site', fits: ['corporate', 'shop', 'media', 'app'],
      title: function () { return ':: ' + PAGE.site.toLowerCase() + ' ::'; },
      css: function () {
        return 'html{background:#27323f linear-gradient(#1b2530,#3a4a5c);background-attachment:fixed}' +
          'body{background:#f3f3f3;color:#444;font-family:Verdana,Geneva,Arial,sans-serif;font-size:10px;line-height:1.6;max-width:740px;padding:0 20px 30px;margin:24px auto 60px;border:1px solid #000}' +
          'h1,h2,h3{font-family:"Trebuchet MS",Verdana,sans-serif;color:#ff6600;text-transform:lowercase;font-weight:normal;letter-spacing:1px}h1{font-size:22px}h2{font-size:17px}h3{font-size:13px}h4,h5,h6{font-size:10px;text-transform:uppercase;letter-spacing:2px;color:#27323f}' +
          'h1::before,h2::before{content:":: ";color:#27323f}' +
          'a:link,a:link *{color:#27323f;text-decoration:none;border-bottom:1px dotted #ff6600}a:visited,a:visited *{color:#777}a:hover,a:hover *{color:#ff6600}' +
          'img[data-wbf-pic]{border:1px solid #27323f;padding:3px;background:#fff;max-width:min(100%,240px);float:left;margin:2px 12px 8px 0}:is(article,section){clear:both}' +
          'table{border:0;border-spacing:1px;background:#27323f}td,th{background:#f3f3f3;font-size:10px}th{background:#ff6600;color:#fff;text-transform:uppercase}' +
          'hr{border:0;border-top:1px dotted #27323f;height:0;margin:12px 0;background:none;clear:both}' +
          'button,input[type=submit],input[type=button]{background:#ff6600 linear-gradient(#ffa040,#ff6600);color:#fff;border:1px solid #c04000;border-radius:9px;padding:1px 10px;font:bold 9px Verdana,sans-serif;text-transform:uppercase}' +
          'input,textarea,select{background:#fff;color:#27323f;border:1px solid #27323f;font:10px Verdana,sans-serif}iframe{display:none}svg{max-width:16px;max-height:16px}' +
          '.wbf-top{margin:0 -20px 14px}.wbf-stage{background:#27323f linear-gradient(90deg,#27323f,#52677f);color:#fff;padding:22px 20px 16px;border-bottom:3px solid #ff6600}' +
          '.wbf-stage b{font:normal 26px "Trebuchet MS",sans-serif;letter-spacing:6px;text-transform:lowercase}.wbf-stage i{display:block;font:9px Verdana,sans-serif;letter-spacing:3px;text-transform:uppercase;color:#ffb070;font-style:normal;margin-top:4px}' +
          '.wbf-pix{background:#000;padding:5px 20px;font-size:9px;letter-spacing:1px;text-transform:uppercase;display:block}.wbf-pix a:link,.wbf-pix a:visited{color:#fff;border:0;margin-right:4px}.wbf-pix a::before{content:"\\00BB ";color:#ff6600}.wbf-pix a:hover{color:#ff6600}' +
          '.wbf-foot{clear:both;margin-top:24px;border-top:1px solid #27323f;padding-top:6px;font-size:9px;letter-spacing:1px;text-transform:uppercase;color:#777;display:flex;justify-content:space-between}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-stage', '<b>' + esc(PAGE.site) + '</b><i>solutions for the new economy</i>'));
        var nav = navList('wbf-pix', 8, 'div'); if (nav) T.top.appendChild(nav);
        T.foot.innerHTML = '<span>&copy; 2002 ' + esc(PAGE.site) + ' :: all rights reserved</span><span>best viewed with flash player 6 at 1024\u00d7768</span>';
      },
      splash: function () {
        var s = splashScreen('background:#1b2530;color:#fff;font:10px Verdana,sans-serif;letter-spacing:3px;text-transform:uppercase;cursor:pointer',
          '<div style="font:normal 34px \'Trebuchet MS\',sans-serif;letter-spacing:10px;text-transform:lowercase;margin-bottom:18px">' + esc(PAGE.site) + '</div>' +
          '<div style="width:220px;height:6px;border:1px solid #ff6600;padding:1px"><div class="wbf-load" style="height:100%;width:0;background:#ff6600"></div></div>' +
          '<div class="wbf-pct" style="margin:8px 0 26px;color:#ffb070">loading 0%</div><div style="color:#9ab">skip intro \u00bb</div>');
        var p = 0, barEl = s.querySelector('.wbf-load'), pct = s.querySelector('.wbf-pct');
        var t = setInterval(function () { p = Math.min(100, p + 4 + Math.random() * 9); barEl.style.width = p + '%'; pct.textContent = 'loading ' + Math.round(p) + '%'; if (p >= 100) { clearInterval(t); setTimeout(function () { if (s.parentNode) s.remove(); }, 350); } }, 120);
        s.addEventListener('click', function () { clearInterval(t); s.remove(); });
        eraCleanups.push(function () { clearInterval(t); });
      } },

    // The message board: every page is a thread, and somebody is always online.
    { id: 'board', name: 'Message board', fits: ['social', 'code', 'personal'],
      title: function (t) { return PAGE.site + ' :: View topic - ' + clip(t, 40); },
      css: function () {
        return 'html{background:#e5e5e5}body{background:#fff;color:#000;font-family:Verdana,Arial,Helvetica,sans-serif;font-size:11px;line-height:1.45;max-width:880px;padding:10px 10px 30px;margin:10px auto 60px;border:1px solid #98aab1}' +
          'h1,h2,h3{font-family:"Trebuchet MS",Verdana,sans-serif;background:#006699 linear-gradient(#1c86b8,#006699);color:#ffa34f;font-size:12px;padding:5px 8px;margin:10px 0 0;border:1px solid #fff;outline:1px solid #006699}' +
          'h1 a:link,h2 a:link,h3 a:link,h1 a:visited,h2 a:visited,h3 a:visited{color:#ffa34f}h4,h5,h6{font-size:11px;color:#006699}' +
          'p{background:#efefef;margin:0;padding:6px 8px;border-bottom:1px solid #fff}p:nth-of-type(even){background:#dee3e7}' +
          'a:link,a:link *{color:#006699;text-decoration:none}a:visited,a:visited *{color:#5493b4}a:hover,a:hover *{color:#dd6900;text-decoration:underline}' +
          'img[data-wbf-pic]{border:1px solid #006699;max-width:min(100%,300px);margin:6px 8px}ul,ol{background:#efefef;margin:0;padding:6px 8px 6px 2.4em}' +
          'table{border:1px solid #006699;border-spacing:1px;background:#fff}td,th{background:#efefef;font-size:11px}th{background:#006699;color:#ffa34f}' +
          'blockquote{background:#fafafa;border:1px solid #d1d7dc;margin:6px 20px;padding:5px;font-size:10px}hr{border:0;border-top:1px solid #d1d7dc;height:0;margin:8px 0;background:none}' +
          'pre,code{font-family:Courier,"Courier New",monospace;color:#006600;background:#fafafa;border:1px solid #d1d7dc}' +
          'button,input[type=submit],input[type=button]{background:#efefef;color:#000;border:1px solid #98aab1;font:11px Verdana,sans-serif;padding:1px 8px}' +
          'input,textarea,select{background:#fff;color:#000;border:1px solid #98aab1;font:11px Verdana,sans-serif}iframe{display:none}svg{max-width:16px;max-height:16px}' +
          '.wbf-bhead{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:6px}.wbf-bhead b{font:bold 24px "Trebuchet MS",sans-serif;color:#006699}' +
          '.wbf-crumb{font-size:10px;margin:4px 0}.wbf-bbtn span{display:inline-block;border:1px solid #98aab1;background:#dee3e7;border-radius:3px;padding:2px 8px;margin:4px 4px 4px 0;font-weight:bold;color:#006699}' +
          '.wbf-who{border:1px solid #006699;margin-top:14px}.wbf-who b{display:block;background:#006699;color:#ffa34f;padding:4px 8px}.wbf-who div{background:#efefef;padding:6px 8px}' +
          '.wbf-gb{border:1px solid #006699;margin-top:14px}.wbf-gb-title{background:#006699;color:#ffa34f;font-weight:bold;padding:4px 8px}.wbf-gb-row{background:#efefef;padding:5px 8px;border-bottom:1px solid #fff}' +
          '.wbf-gb-form{padding:6px 8px;background:#dee3e7}.wbf-gb-note{font-size:9px;padding:2px 8px;color:#666}.wbf-foot{text-align:center;font-size:9px;color:#666}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-bhead', '<b>' + esc(PAGE.site) + '</b><span><u>FAQ</u> \u00b7 <u>Search</u> \u00b7 <u>Memberlist</u> \u00b7 <u>Usergroups</u> \u00b7 <u>Register</u> \u00b7 <u>Log in</u></span>'));
        var crumb = el('div', 'wbf-crumb'); crumb.appendChild(doc.createTextNode(PAGE.site + ' Forum Index'));
        PAGE.nav.slice(0, 5).forEach(function (n) { var a = el('a'); a.href = n.h; a.textContent = n.t; crumb.appendChild(doc.createTextNode(' \u00bb ')); crumb.appendChild(a); });
        T.top.appendChild(crumb);
        T.top.appendChild(el('div', 'wbf-bbtn', '<span>new topic</span><span>post reply</span> &nbsp; Moderators: webmaster &nbsp;\u00b7&nbsp; Goto page 1'));
        T.foot.appendChild(guestbook({ title: 'Quick Reply', button: 'Submit', msg: 'Message body', sep: ' wrote: ', seeds: [{ n: 'lurker_no_more', m: 'first post! long time reader.' }, { n: 'Moderator', m: 'Please use the search function before posting. Thread stays open for now.' }] }));
        var who = el('div', 'wbf-who', '<b>Who is Online</b>'), wd = el('div', '');
        withVisits(function (v) { wd.innerHTML = 'Our users have posted a total of <b style="display:inline;background:none;color:#000;padding:0">' + num(v) + '</b> articles. In total there are <b style="display:inline;background:none;color:#000;padding:0">' + (3 + v % 40) + '</b> users online :: 2 Registered, 0 Hidden and ' + (1 + v % 40) + ' Guests<br>Most users ever online was 214 on ' + dateIn(2002); });
        who.appendChild(wd); T.foot.appendChild(who);
        T.foot.appendChild(el('p', '', 'Powered by bulletin board software &copy; 2001, 2002 \u00b7 All times are GMT - 5 Hours'));
      } }
  ]
});

// ===== 60-era-2006.js =====
// ---- 2006: the page is about a person now, and people fill it in themselves. -------------------------

function profileCss(c) {
  return 'body{font-family:Verdana,Arial,Helvetica,sans-serif;font-size:12px;line-height:1.4;max-width:820px;padding:8px 8px 70px}' +
    'h1,h2,h3{font-family:Verdana,Arial,sans-serif;background:' + c.bar + ';color:' + c.barInk + ';padding:3px 6px;font-size:13px;margin:14px 0 6px}h1{font-size:15px}' +
    'h4,h5,h6{font-size:12px;color:' + c.link + '}' +
    'a:link,a:link *{color:' + c.link + ';text-decoration:none;font-weight:bold}a:visited,a:visited *{color:' + c.vlink + '}a:hover,a:hover *{color:' + c.hover + ';text-decoration:underline}' +
    'h1 a:link,h2 a:link,h3 a:link,h1 a:visited,h2 a:visited,h3 a:visited{color:' + c.barInk + '}' +
    'img[data-wbf-pic]{border:' + c.edge + ';max-width:min(100%,300px);background:' + c.panel + ';padding:2px}' +
    'table{border:' + c.edge + ';background:' + c.panel + '}td,th{border:1px solid ' + c.rule + '}' +
    'hr{border:0;height:2px;background:' + c.bar + ';margin:10px 0}' +
    'button,input[type=submit],input[type=button]{background:' + c.bar + ';color:' + c.barInk + ';border:1px solid ' + c.hover + ';font:bold 11px Verdana,sans-serif;padding:2px 8px}' +
    'input,textarea,select{background:' + c.field + ';color:' + c.hover + ';border:1px solid ' + c.bar + ';font:11px Verdana,sans-serif}' +
    'blockquote{border:1px dashed ' + c.link + ';padding:6px;margin:8px 0}svg{max-width:18px;max-height:18px}' +
    ':is(main,article,[role=main]){background:' + c.panel + ';border:1px solid ' + c.bar + ';padding:8px;margin:8px 0}' +
    '.wbf-net{border:' + c.edge + ';background:' + c.panel + ';padding:8px;margin:0 0 8px;font-size:13px;font-weight:bold;color:' + c.hover + '}' +
    '.wbf-side{font-size:11px}' +
    '.wbf-card{border:' + c.edge + ';background:' + c.panel + ';margin:0 0 8px}.wbf-card h6{background:' + c.bar + ';color:' + c.barInk + ';margin:0;padding:3px 6px;font-size:11px}.wbf-card>div{padding:6px}' +
    '.wbf-name{font-size:17px;font-weight:bold;color:' + c.hover + ';margin:0 0 4px}' +
    '.wbf-photo{width:150px;height:150px;border:' + c.edge + ';background:' + c.field + ' center/cover no-repeat;display:flex;align-items:center;justify-content:center;font:bold 64px Verdana,sans-serif;color:' + c.bar + ';margin:0 0 6px}' +
    '.wbf-on{color:' + c.on + ';font-weight:bold}' +
    '.wbf-contact{display:grid;grid-template-columns:1fr 1fr;gap:3px}.wbf-contact span{border:1px solid ' + c.link + ';padding:2px 3px;color:' + c.link + ';white-space:nowrap;overflow:hidden}' +
    '.wbf-top8{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;text-align:center}' +
    '.wbf-top8 a:link,.wbf-top8 a:visited{display:block;font-weight:normal;font-size:10px;overflow:hidden;color:' + c.link + '}' +
    '.wbf-top8 i{display:block;aspect-ratio:1;font:bold 20px/2.1 Verdana,sans-serif;color:#000;font-style:normal;margin:0 0 2px}' +
    '.wbf-song button{margin:4px 0 0}' +
    '.wbf-gb{border:' + c.edge + ';background:' + c.panel + ';margin:16px 0;padding:0 0 6px}.wbf-gb-title{background:' + c.bar + ';color:' + c.barInk + ';font-weight:bold;padding:3px 6px}' +
    '.wbf-gb-row{border-bottom:1px solid ' + c.rule + ';padding:6px}.wbf-gb-form{padding:6px}.wbf-gb-note{font-size:10px;color:' + c.vlink + ';padding:0 6px}' +
    '.wbf-foot{text-align:center;font-size:10px;margin-top:20px}';
}
function profileBuild(T) {
  var glitter = this.id === 'glitter';
  if (glitter) T.top.appendChild(sprite(270, 8, 3, ART.glitter, 'Glitter'));
  T.top.appendChild(el('div', 'wbf-net', esc(PAGE.site) + ' is in your extended network'));
  var first = doc.querySelector('img[data-wbf-pic]');
  var c = el('div', 'wbf-card', '<h6>' + esc(PAGE.site) + '</h6>');
  var body = el('div', '');
  var photo = el('div', 'wbf-photo', first ? '' : esc(PAGE.site.charAt(0).toUpperCase()));
  if (first && (first.currentSrc || first.src)) photo.style.setProperty('background-image', 'url("' + (first.currentSrc || first.src).replace(/"/g, '%22') + '")', 'important');
  body.appendChild(photo);
  body.appendChild(el('div', 'wbf-name', esc(PAGE.site)));
  body.appendChild(el('div', '', '\u201c' + esc(clip(PAGE.title, 60)) + '\u201d<br><span class="wbf-on' + (glitter ? ' wbf-blink' : '') + '">\u25CF Online Now!</span><br>Mood: nostalgic<br>Last Login: ' + (NOWD.getMonth() + 1) + '/' + NOWD.getDate() + '/2006'));
  c.appendChild(body); T.side.appendChild(c);
  T.side.appendChild(el('div', 'wbf-card', '<h6>Contacting ' + esc(PAGE.site) + '</h6><div class="wbf-contact"><span>\u2709 Send Message</span><span>\u2795 Add to Friends</span><span>\u260E Instant Message</span><span>\u2605 Add to Favorites</span><span>\u21AA Forward</span><span>\u2716 Block User</span></div>'));
  var song = el('div', 'wbf-card wbf-song', '<h6>Profile Song</h6><div>\u266B Untitled Demo (2006)<br><button type="button">\u25B6 Play</button></div>');
  var sb = song.querySelector('button');
  function label() { sb.textContent = snd.on ? '\u25A0 Stop' : '\u25B6 Play'; }
  sb.addEventListener('click', function () { if (snd.on) stopMusic(); else playMusic('profile'); label(); if (bar) bar.update(); });
  label(); T.side.appendChild(song);
  if (PAGE.nav.length) {
    var top8 = el('div', 'wbf-card', '<h6>' + esc(PAGE.site) + '\u2019s Top 8</h6>'), grid = el('div', 'wbf-top8');
    var cols = ['#ff3399', '#66ffff', '#ffff66', '#99ff66', '#cc99ff', '#ff9933', '#ff6666', '#66ccff'];
    PAGE.nav.slice(0, 8).forEach(function (n, i) {
      var a = el('a'); a.href = n.h;
      var av = el('i'); av.textContent = n.t.charAt(0).toUpperCase(); av.style.background = cols[i % 8];
      a.appendChild(av); a.appendChild(doc.createTextNode(clip(n.t, 12)));
      grid.appendChild(a);
    });
    top8.appendChild(grid); T.side.appendChild(top8);
  }
  T.foot.appendChild(guestbook({ title: PAGE.site + '\u2019s Friends Comments', button: 'Post a Comment', msg: 'Leave a comment', sep: ' says: ',
    seeds: glitter ? [{ n: 'your first friend', m: 'Thanks for the add!' }, { n: 'xo_jess_xo', m: 'omg love ur layout!! where did u get the glitter' }]
                   : [{ n: 'your first friend', m: 'Thanks for the add!' }, { n: 'Dave', m: 'hey, good to see you on here. call me sometime' }] }));
  if (glitter) T.foot.appendChild(sprite(270, 8, 3, ART.glitter, 'Glitter'));
  T.foot.appendChild(el('div', '', '&copy; 2006 \u00b7 About \u00b7 FAQ \u00b7 Terms \u00b7 Privacy \u00b7 Safety Tips' + (glitter ? ' \u00b7 Layout by a friend of a friend' : '')));
}

era({
  id: 'profile', year: 2006, label: '2006', name: 'Profiles and blogs', tune: 'profile', navhide: true, headhide: true,
  styles: [
    // The decorated profile: black, hot pink, glitter, and a song that starts by itself.
    { id: 'glitter', name: 'Decorated profile', fits: ['social', 'media', 'shop', 'general'], side: 210, sparkles: true,
      title: function () { return PAGE.site + '\u2019s Profile'; },
      css: function () {
        var stars = tiled('<rect width="60" height="60" fill="#000"/><path d="M12 8l2 5 5 0-4 3 2 5-5-3-5 3 2-5-4-3 5 0z" fill="#ff3399"/><circle cx="44" cy="40" r="2" fill="#66ffff"/><circle cx="30" cy="52" r="1" fill="#fff"/><circle cx="52" cy="12" r="1" fill="#fff"/>', 60);
        return 'html,body{background:#000 ' + stars + ' repeat fixed;color:#ffb3dd}' +
          profileCss({ bar: '#ff3399', barInk: '#000', link: '#66ffff', vlink: '#cc99ff', hover: '#fff', edge: '2px solid #ff3399', panel: 'rgba(0,0,0,.78)', rule: '#661444', field: '#111', on: '#66ff66' });
      },
      build: profileBuild },

    // The same profile before anyone pasted a layout into it.
    { id: 'plain', name: 'Default profile', fits: ['corporate', 'app', 'personal', 'general'], side: 210,
      title: function () { return PAGE.site + '\u2019s Profile'; },
      css: function () {
        return 'html{background:#e5e5e5}body{background:#fff;color:#000}' +
          profileCss({ bar: '#6699cc', barInk: '#fff', link: '#003399', vlink: '#663399', hover: '#cc0000', edge: '1px solid #6699cc', panel: '#fff', rule: '#d5e0ee', field: '#fff', on: '#009900' }) +
          'h1,h2,h3{background:#ffcc99;color:#ff6600}h1 a:link,h2 a:link,h3 a:link,h1 a:visited,h2 a:visited,h3 a:visited{color:#ff6600}.wbf-net{color:#000}.wbf-name{color:#000}input,textarea,select{color:#000}';
      },
      build: profileBuild },

    // The weblog: a header picture, posts newest first, and a sidebar of archives and friends.
    { id: 'blog', name: 'Weblog', fits: ['news', 'personal', 'reference', 'code', 'general'], side: 190, sideRight: true, tune: 'ambient',
      title: function (t) { return PAGE.site + ' \u00bb ' + clip(t, 50); },
      css: function () {
        return 'html{background:#d5d6d7}body{background:#fff;color:#333;font-family:"Lucida Grande",Verdana,Arial,sans-serif;font-size:13px;line-height:1.55;max-width:760px;padding:0 20px 30px;margin:20px auto 70px;border:1px solid #959596}' +
          'h1,h2,h3{font-family:"Trebuchet MS","Lucida Grande",Verdana,sans-serif;color:#333}h1{font-size:23px}h2{font-size:20px}h3{font-size:16px}h4,h5,h6{font-size:13px}' +
          'h1::after,h2::after{content:"Posted by admin in Uncategorized  |  " attr(data-wbf-n) " Comments \\00BB";display:block;font:normal 11px "Lucida Grande",Verdana,sans-serif;color:#777;margin:3px 0 0}' +
          'a:link,a:link *{color:#0066cc;text-decoration:none}a:visited,a:visited *{color:#4d7fb3}a:hover,a:hover *{color:#114477;text-decoration:underline}' +
          'h1 a:link,h2 a:link,h3 a:link,h1 a:visited,h2 a:visited,h3 a:visited{color:#333}' +
          'img[data-wbf-pic]{padding:4px;border:1px solid #ccc;background:#fff;max-width:min(100%,360px);margin:10px auto}' +
          'blockquote{border-left:5px solid #ddd;margin:12px 20px;padding-left:14px;color:#666}hr{border:0;border-top:1px dotted #999;height:0;margin:16px 0;background:none}' +
          'pre,code{font:12px "Courier New",Courier,monospace;background:#f4f4f4}table{border:1px solid #ccc;border-spacing:0}td,th{border-bottom:1px solid #eee}' +
          'button,input[type=submit],input[type=button]{background:#eee;color:#333;border:1px solid #999;font:12px "Lucida Grande",Verdana,sans-serif;padding:2px 8px}' +
          'input,textarea,select{background:#fff;color:#333;border:1px solid #aaa;font:12px "Lucida Grande",Verdana,sans-serif}svg{max-width:16px;max-height:16px}' +
          '.wbf-top{margin-left:-20px;margin-bottom:18px}.wbf-bhead{background:#4180b6 linear-gradient(#6aa0cf,#2f6ea4);color:#fff;text-align:center;padding:52px 20px 46px;border:8px solid #fff;border-radius:16px}' +
          '.wbf-bhead b{display:block;font:bold 36px "Trebuchet MS","Lucida Grande",sans-serif}.wbf-bhead span{font-size:13px}' +
          '.wbf-side{font-size:11px;color:#555;top:190px}.wbf-side h6{font:bold 13px "Lucida Grande",Verdana,sans-serif;color:#333;margin:14px 0 4px}.wbf-side ul{list-style:none;margin:0;padding:0}' +
          '.wbf-side li{margin:2px 0}.wbf-side li::before{content:"\\00BB ";color:#999}.wbf-cal{border-collapse:collapse;font-size:10px;border:0}.wbf-cal td{border:0;padding:1px 4px;text-align:right}.wbf-cal .wbf-today{background:#4180b6;color:#fff}' +
          '.wbf-feed{display:inline-block;background:#f60;color:#fff;font:bold 9px Verdana,sans-serif;padding:1px 4px;border:1px solid #c40;margin-top:10px}' +
          '.wbf-gb{margin-top:26px;border-top:1px solid #ccc;padding-top:8px}.wbf-gb-title{font:bold 16px "Trebuchet MS",sans-serif}.wbf-gb-row{background:#f4f4f4;border:1px solid #e4e4e4;margin:6px 0;padding:6px 8px}.wbf-gb-row:nth-child(even){background:#fff}' +
          '.wbf-gb-form{margin:8px 0}.wbf-gb-note{font-size:10px;color:#999}.wbf-foot p{text-align:center;font-size:11px;color:#777;margin-top:24px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-bhead', '<b>' + esc(PAGE.site) + '</b><span>Just another weblog</span>'));
        var d = NOWD.getDate(), cal = '<table class="wbf-cal"><tr>';
        for (var i = 1; i <= 28; i++) { cal += '<td' + (i === Math.min(d, 28) ? ' class="wbf-today"' : '') + '>' + i + '</td>' + (i % 7 === 0 && i < 28 ? '</tr><tr>' : ''); }
        T.side.appendChild(el('div', '', '<h6>' + MONTHS[NOWD.getMonth()] + ' 2006</h6>' + cal + '</tr></table>'));
        var nav = navList('', 10);
        if (nav) { T.side.appendChild(el('h6', '', 'Categories')); T.side.appendChild(nav); }
        var arch = '<h6>Archives</h6><ul>';
        for (var m = 0; m < 5; m++) { var mm = (NOWD.getMonth() - m + 12) % 12; arch += '<li>' + MONTHS[mm] + ' ' + (NOWD.getMonth() - m < 0 ? 2005 : 2006) + '</li>'; }
        T.side.appendChild(el('div', '', arch + '</ul><h6>Blogroll</h6><ul><li>A friend\u2019s blog</li><li>Another friend\u2019s blog</li><li>Somebody famous</li></ul><h6>Meta</h6><ul><li>Log in</li><li>Valid XHTML</li></ul><span class="wbf-feed">RSS 2.0</span>'));
        T.foot.appendChild(guestbook({ title: 'Leave a Reply', button: 'Submit Comment', msg: 'Your comment', sep: ' Says: ', seeds: [{ n: 'first!', m: 'Great post. Subscribed to your feed.' }, { n: 'Pingback', m: 'links for ' + (NOWD.getMonth() + 1) + '-' + NOWD.getDate() + '-2006' }] }));
        T.foot.appendChild(el('p', '', esc(PAGE.site) + ' is proudly powered by blog software \u00b7 Entries (RSS) and Comments (RSS)'));
      } },

    // The video-sharing site: one small player, star ratings, and view counts.
    { id: 'tube', name: 'Video-sharing site', fits: ['media'], side: 220, sideRight: true, tune: 'ambient',
      title: function (t) { return PAGE.site + ' - ' + clip(t, 50); },
      css: function () {
        return 'html{background:#fff}body{background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.35;max-width:800px;padding:6px 8px 60px}' +
          'h1,h2,h3{font-family:Arial,Helvetica,sans-serif;color:#000}h1{font-size:18px}h2{font-size:15px}h3{font-size:13px}h4,h5,h6{font-size:12px;color:#666}' +
          'h1::after,h2::after,h3::after{content:"\\2605\\2605\\2605\\2605\\2606   " attr(data-wbf-n) " ratings   Views: " attr(data-wbf-n) "7";display:block;font:normal 11px Arial,sans-serif;color:#cc0000;margin:2px 0 0;white-space:pre}' +
          'a:link,a:link *{color:#0033cc;text-decoration:underline}a:visited,a:visited *{color:#800080}a:hover,a:hover *{color:#cc0000}' +
          'img[data-wbf-pic]{border:1px solid #999;padding:0;max-width:min(100%,130px);float:left;margin:2px 8px 6px 0}:is(article,section,li){clear:left}' +
          'hr{border:0;border-top:1px dashed #999;height:0;margin:8px 0;background:none;clear:both}table{border:1px solid #ccc;border-spacing:0}td,th{border-bottom:1px solid #eee;font-size:11px}' +
          'button,input[type=submit],input[type=button]{background:#f0f0f0;color:#000;border:1px solid #999;font:11px Arial,sans-serif;padding:1px 8px}' +
          'input,textarea,select{background:#fff;color:#000;border:1px solid #999;font:11px Arial,sans-serif}svg{max-width:16px;max-height:16px}' +
          '.wbf-tlogo{display:flex;justify-content:space-between;align-items:center}.wbf-tlogo b{font:bold 26px Arial,sans-serif;letter-spacing:-1px}.wbf-tlogo b span{background:#cc0000;color:#fff;border-radius:6px;padding:0 6px;margin-left:2px}.wbf-tlogo i{font:italic 11px Arial,sans-serif;color:#666}' +
          '.wbf-ttabs{border-bottom:3px solid #cc0000;margin:8px 0 10px;padding:0 4px;display:flex;gap:3px}.wbf-ttabs span{background:#e8e8e8;border:1px solid #bbb;border-bottom:0;padding:4px 14px;font-weight:bold;color:#0033cc}.wbf-ttabs span:first-child{background:#cc0000;color:#fff;border-color:#cc0000}' +
          '.wbf-player{background:#000;aspect-ratio:4/3;max-width:425px;position:relative;margin:0 0 4px;background-position:center;background-size:cover}' +
          '.wbf-player::after{content:"\\25B6";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:44px;color:#fff;background:rgba(0,0,0,.55);border-radius:10px;padding:4px 22px;border:2px solid #fff}' +
          '.wbf-ctl{max-width:425px;background:#d8d8d8 linear-gradient(#f4f4f4,#c4c4c4);border:1px solid #999;padding:3px 6px;font-size:10px;display:flex;gap:8px;align-items:center}.wbf-ctl i{flex:1;height:5px;background:#fff;border:1px solid #999}.wbf-ctl i::before{content:"";display:block;height:100%;width:31%;background:#cc0000}' +
          '.wbf-side{font-size:11px;top:96px}.wbf-box{border:1px solid #ccc;background:#eee;padding:6px;margin:0 0 8px}.wbf-box b{display:block;margin-bottom:4px}.wbf-box ul{list-style:none;margin:0;padding:0}.wbf-box li{margin:0 0 6px;padding-left:44px;position:relative;min-height:30px}' +
          '.wbf-box li::before{content:"\\25B6";position:absolute;left:0;top:0;width:38px;height:28px;background:#333;color:#999;text-align:center;line-height:28px;font-size:10px}.wbf-box small{display:block;color:#666}' +
          '.wbf-gb{clear:both;margin-top:20px}.wbf-gb-title{font-weight:bold;border-bottom:1px solid #ccc;padding-bottom:2px}.wbf-gb-row{padding:5px 0;border-bottom:1px dotted #ccc}.wbf-gb-note{font-size:10px;color:#666}.wbf-gb-form{margin:6px 0}' +
          '.wbf-foot p{text-align:center;font-size:10px;color:#666;border-top:1px solid #ccc;padding-top:6px;margin-top:16px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-tlogo', '<b>' + esc(PAGE.site.replace(/\s+/g, '')) + '<span>Clips</span></b><i>Upload, tag and share your videos worldwide!</i>'));
        T.top.appendChild(el('div', 'wbf-ttabs', '<span>Home</span><span>Videos</span><span>Channels</span><span>Groups</span><span>Upload</span>'));
        var first = doc.querySelector('img[data-wbf-pic]'), player = el('div', 'wbf-player');
        if (first && (first.currentSrc || first.src)) player.style.setProperty('background-image', 'url("' + (first.currentSrc || first.src).replace(/"/g, '%22') + '")', 'important');
        T.top.appendChild(player);
        T.top.appendChild(el('div', 'wbf-ctl', '<span>\u25B6</span><i></i><span>0:57 / 3:04</span><span>\u266A</span>'));
        var box = el('div', 'wbf-box', '<b>Related Videos</b>'), ul = el('ul');
        (PAGE.heads.length ? PAGE.heads : PAGE.nav).slice(0, 7).forEach(function (h, i) {
          var li = el('li'), a = el(h.h ? 'a' : 'span'); if (h.h) a.href = h.h; a.textContent = clip(h.t, 60);
          li.appendChild(a); li.appendChild(el('small', '', '0' + (1 + hash(h.t) % 9) + ':' + two(hash(h.t + 'x') % 60) + ' \u00b7 Views: ' + num(300 + hash(h.t) % 90000)));
          ul.appendChild(li);
        });
        box.appendChild(ul); T.side.appendChild(box);
        var tags = navList('', 10, 'div');
        if (tags) { var tb = el('div', 'wbf-box', '<b>Tags</b>'); tb.appendChild(tags); T.side.appendChild(tb); }
        T.foot.appendChild(guestbook({ title: 'Comments & Responses', button: 'Post Comment', msg: 'Comment on this video', sep: ' (1 minute ago): ', seeds: [{ n: 'sk8erdude91', m: 'lol first' }, { n: 'musicfan', m: 'what is the song at 0:57??' }] }));
        T.foot.appendChild(el('p', '', 'About \u00b7 Help \u00b7 Terms of Use \u00b7 Privacy Policy \u00b7 Copyright &copy; 2006 ' + esc(PAGE.site)));
      } }
  ]
});

// ===== 61-era-2009.js =====
// ---- 2009: "Web 2.0". Gloss, rounded corners, and the audience writes the content. -------------------

era({
  id: 'web2', year: 2009, label: '2009', name: 'Web 2.0', tune: 'ambient', navhide: true, headhide: true,
  styles: [
    // The start-up: a glossy header, a BETA badge, a tag cloud.
    { id: 'glossy', name: 'Glossy start-up', fits: ['corporate', 'app', 'shop', 'personal', 'general'],
      title: function () { return PAGE.site.toLowerCase() + ' (beta)'; },
      css: function () {
        return 'html{background:#bfe3ff linear-gradient(#8fd0ff,#e9f6ff 420px,#e9f6ff) no-repeat;background-color:#e9f6ff}' +
          'body{background:#fff;color:#333;font-family:"Lucida Grande","Lucida Sans Unicode","Helvetica Neue",Arial,sans-serif;font-size:14px;line-height:1.55;max-width:900px;margin:18px auto 80px;padding:0 26px 26px;border:1px solid #9cc7e6;border-radius:12px;box-shadow:0 4px 18px rgba(0,60,120,.25)}' +
          'h1,h2,h3{font-family:"Trebuchet MS","Lucida Grande",Arial,sans-serif;letter-spacing:-.5px}h1{font-size:30px;color:#ff7a00}h2{font-size:23px;color:#3a9c00}h3{font-size:18px;color:#0a7bc4}h4,h5,h6{font-size:14px;color:#666}' +
          'a:link,a:link *{color:#0a7bc4;text-decoration:none}a:visited,a:visited *{color:#6a5acd}a:hover,a:hover *{text-decoration:underline;color:#ff7a00}' +
          'img[data-wbf-pic]{max-width:min(100%,380px);padding:6px 6px 22px;background:#fff;border:1px solid #ccc;box-shadow:2px 3px 8px rgba(0,0,0,.3);transform:rotate(-1.5deg);margin:14px auto}' +
          'table{border:1px solid #cde;border-radius:6px;border-spacing:0}td,th{border-bottom:1px solid #e3eef7;padding:6px 10px}th{background:linear-gradient(#f6fbff,#dcecf9)}' +
          'hr{border:0;height:1px;background:#d6e6f2;margin:18px 0}' +
          'button,input[type=submit],input[type=button]{background:#6cc417 linear-gradient(#a6e34b,#5bb30e);color:#fff;border:1px solid #4a9a08;border-radius:16px;padding:6px 16px;font:bold 13px "Lucida Grande",Arial,sans-serif;text-shadow:0 -1px 0 rgba(0,0,0,.3);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 1px 2px rgba(0,0,0,.2)}' +
          'input,textarea,select{background:#fff;color:#333;border:1px solid #b9d3e6;border-radius:6px;padding:5px 8px;font:13px "Lucida Grande",Arial,sans-serif;box-shadow:inset 0 1px 3px rgba(0,0,0,.12)}' +
          'blockquote{background:#fffbd6;border:1px solid #f0e39a;border-radius:8px;padding:10px 14px;margin:12px 0}' +
          'pre,code{background:#f4f8fb;border:1px solid #dbe7f0;border-radius:4px;font-family:Monaco,Consolas,monospace;font-size:12px;padding:1px 4px}svg{max-width:22px;max-height:22px}' +
          '.wbf-top{margin:0 -26px 18px}' +
          '.wbf-gloss{position:relative;background:#1f8fe0 linear-gradient(#5cb8ff 0%,#2a93e6 50%,#1479c9 51%,#2d9cf0 100%);border-radius:11px 11px 0 0;padding:22px 26px 18px;color:#fff;text-shadow:0 -1px 0 rgba(0,0,0,.35)}' +
          '.wbf-logo{font:bold 34px "Trebuchet MS",Arial,sans-serif;letter-spacing:-1.5px;text-transform:lowercase}.wbf-logo sup{font-size:11px;letter-spacing:0;background:#ff7a00;border-radius:4px;padding:1px 5px;margin-left:6px;text-shadow:none}' +
          '.wbf-tag{font-size:13px;opacity:.92}.wbf-beta{position:absolute;right:26px;top:10px;animation:wbfPulse 2s ease-in-out infinite}' +
          '.wbf-pills{background:#e9f4fc linear-gradient(#f7fbff,#dbeaf6);border-bottom:1px solid #b9d3e6;padding:8px 22px;font-size:13px;line-height:2.2;display:block}' +
          '.wbf-pills a:link,.wbf-pills a:visited{background:#fff linear-gradient(#fff,#e6f0f8);border:1px solid #b9d3e6;border-radius:14px;padding:4px 12px;margin-right:4px;color:#0a7bc4;white-space:nowrap}' +
          '.wbf-pills a:hover{background:#ff7a00;color:#fff;border-color:#d66500;text-decoration:none}' +
          '.wbf-cloud{background:#f6fbff;border:1px solid #cfe3f2;border-radius:10px;padding:12px 16px;margin:26px 0 10px;line-height:2;text-align:center}.wbf-cloud b{display:block;color:#666;font-size:12px;text-transform:uppercase;letter-spacing:1px}' +
          '.wbf-foot{text-align:center;color:#789;font-size:12px;margin-top:24px}.wbf-share span{display:inline-block;background:#f1f7fb;border:1px solid #cfe3f2;border-radius:6px;padding:3px 9px;margin:3px;color:#0a7bc4}';
      },
      build: function (T) {
        var g = el('div', 'wbf-gloss', '<div class="wbf-logo">' + esc(PAGE.site.replace(/\s+/g, '')) + '<sup>BETA</sup></div><div class="wbf-tag">' + esc(clip(PAGE.title, 80)) + '</div>');
        var beta = el('div', 'wbf-beta'); beta.appendChild(sprite(34, 34, 2, ART.burst, 'New!')); g.appendChild(beta);
        T.top.appendChild(g);
        var pills = navList('wbf-pills', 9, 'div');
        if (pills) T.top.appendChild(pills);
        if (PAGE.nav.length) {
          var cloud = el('div', 'wbf-cloud', '<b>Popular tags</b>');
          PAGE.nav.slice(0, 16).forEach(function (n) {
            var a = el('a'); a.href = n.h; a.textContent = n.t.toLowerCase();
            a.style.fontSize = (11 + (hash(n.t) % 14)) + 'px';
            cloud.appendChild(a); cloud.appendChild(doc.createTextNode('  '));
          });
          T.foot.appendChild(cloud);
        }
        T.foot.appendChild(el('div', 'wbf-share', '<span>\u2605 favorite</span><span>\u2709 e-mail this</span><span>\u21BB share</span><span>\u25C9 subscribe to feed</span><span>+ add a tag</span>'));
        T.foot.appendChild(el('p', '', '&copy; 2009 ' + esc(PAGE.site) + ' \u00b7 About \u00b7 Blog \u00b7 API \u00b7 Jobs \u00b7 Made with \u2665 and AJAX'));
      } },

    // Social news: the front page is whatever the crowd voted up.
    { id: 'votes', name: 'Social news', fits: ['news', 'social'],
      title: function () { return PAGE.site + ' / All News, Videos, & Images'; },
      css: function () {
        return 'html{background:#fff}body{background:#fff;color:#333;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45;max-width:780px;padding:0 14px 70px}' +
          'h1,h2,h3{font-family:Arial,Helvetica,sans-serif;font-size:17px;color:#105cb6;position:relative;padding-left:68px;min-height:54px;margin:18px 0 2px}h4,h5,h6{font-size:12px;color:#93883f}' +
          'h1 a:link,h2 a:link,h3 a:link{color:#105cb6;font-weight:bold}h1 a:visited,h2 a:visited,h3 a:visited{color:#7d98c4}' +
          'h1::before,h2::before,h3::before{content:attr(data-wbf-n) "\\A votes";white-space:pre;position:absolute;left:0;top:0;width:54px;height:46px;background:#fff39e linear-gradient(#fffbd6,#ffe76b);border:1px solid #e3c94a;border-radius:6px;text-align:center;font:bold 17px/1.05 Arial,sans-serif;color:#93883f;padding-top:6px;box-sizing:border-box;letter-spacing:-.5px}' +
          'h1::after,h2::after,h3::after{content:"\\25B2 vote up    " attr(data-wbf-n) " Comments    Share    Bury";display:block;font:normal 11px Arial,sans-serif;color:#7d98c4;margin:3px 0 0;white-space:pre}' +
          'p{padding-left:68px;color:#555}a:link,a:link *{color:#105cb6;text-decoration:none}a:visited,a:visited *{color:#7d98c4}a:hover,a:hover *{text-decoration:underline}' +
          'img[data-wbf-pic]{max-width:min(100%,110px);float:right;border:1px solid #ccc;padding:2px;margin:0 0 6px 10px}:is(article,section,li){clear:right}' +
          'hr{border:0;border-top:1px solid #e0e6ef;height:0;margin:10px 0;background:none;clear:both}ul,ol{list-style:none;padding:0}' +
          'button,input[type=submit],input[type=button]{background:#4a82c4 linear-gradient(#6fa0d9,#3a6fb0);color:#fff;border:1px solid #2c5c98;border-radius:4px;font:bold 12px Arial,sans-serif;padding:3px 10px}' +
          'input,textarea,select{background:#fff;color:#333;border:1px solid #aabbd0;border-radius:3px;font:12px Arial,sans-serif;padding:3px}svg{max-width:16px;max-height:16px}' +
          '.wbf-top{margin:0 -14px 12px}.wbf-vhead{background:#1b5790 linear-gradient(#2a6fb0,#144878);color:#fff;padding:10px 14px;display:flex;justify-content:space-between;align-items:center}' +
          '.wbf-vhead b{font:bold 28px Arial,sans-serif;letter-spacing:-1.5px;text-transform:lowercase}.wbf-vhead span{font-size:11px}' +
          '.wbf-vtabs{background:#dbe8f6;border-bottom:1px solid #b2c6dd;padding:6px 14px;font-size:12px;line-height:2;display:block}.wbf-vtabs a:link,.wbf-vtabs a:visited{margin-right:12px;font-weight:bold;white-space:nowrap}' +
          '.wbf-vsort{padding:6px 14px;font-size:11px;color:#666;border-bottom:1px solid #e0e6ef}.wbf-vsort b{background:#105cb6;color:#fff;border-radius:3px;padding:1px 6px}' +
          '.wbf-foot{clear:both;text-align:center;font-size:11px;color:#888;margin-top:30px;border-top:1px solid #e0e6ef;padding-top:8px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-vhead', '<b>' + esc(PAGE.site.replace(/\s+/g, '')) + '</b><span>Join ' + esc(PAGE.site) + ' \u00b7 About \u00b7 Login</span>'));
        var tabs = navList('wbf-vtabs', 9, 'div'); if (tabs) T.top.appendChild(tabs);
        T.top.appendChild(el('div', 'wbf-vsort', '<b>Popular</b> &nbsp; Upcoming &nbsp;\u00b7&nbsp; Most Recent &nbsp;\u00b7&nbsp; Top in 24 Hr &nbsp;\u00b7&nbsp; 7 Days &nbsp;\u00b7&nbsp; 30 Days &nbsp;\u00b7&nbsp; 365 Days'));
        T.foot.innerHTML = '&copy; ' + esc(PAGE.site) + ' 2009 \u2014 Content posted by users is dedicated to the public domain \u00b7 Tools \u00b7 API \u00b7 Blog';
      } },

    // Microblogging: everything is a short update, and a counter watches you type.
    { id: 'micro', name: 'Microblog', fits: ['social', 'personal', 'media'], side: 190, sideRight: true,
      title: function () { return PAGE.site + ' (' + PAGE.site.replace(/\W+/g, '').toLowerCase() + ') on the timeline'; },
      css: function () {
        var clouds = tiled('<rect width="200" height="120" fill="#c0deed"/><ellipse cx="50" cy="40" rx="40" ry="14" fill="#e3f2f9"/><ellipse cx="78" cy="32" rx="26" ry="13" fill="#e3f2f9"/><ellipse cx="150" cy="90" rx="34" ry="11" fill="#d5ebf5"/>', 200);
        return 'html{background:#c0deed ' + clouds + ' repeat-x;background-color:#c0deed}' +
          'body{background:#fff;color:#333;font-family:"Lucida Grande","Helvetica Neue",Arial,sans-serif;font-size:14px;line-height:1.45;max-width:560px;margin:14px auto 80px;padding:0 14px 20px;border-radius:8px}' +
          'h1,h2,h3{font-family:Georgia,"Times New Roman",serif;font-weight:normal;font-size:20px;color:#333;border-top:1px dashed #d2dada;padding-top:10px;margin:10px 0 2px}h4,h5,h6{font-size:12px;color:#999}' +
          'p{margin:2px 0 10px}p::after{content:"about 2 hours ago from web";display:block;font-size:11px;color:#999;font-style:italic;font-family:Georgia,serif}' +
          'a:link,a:link *{color:#0084b4;text-decoration:none}a:visited,a:visited *{color:#0084b4}a:hover,a:hover *{text-decoration:underline}' +
          'img[data-wbf-pic]{max-width:min(100%,300px);border:1px solid #ccc;padding:3px;margin:6px 0}hr{border:0;border-top:1px dashed #d2dada;height:0;margin:10px 0;background:none}ul,ol{list-style:none;padding:0}' +
          'button,input[type=submit],input[type=button]{background:#ddd linear-gradient(#fff,#ddd);color:#333;border:1px solid #bbb;border-radius:4px;font:13px "Lucida Grande",Arial,sans-serif;padding:3px 10px}' +
          'input,textarea,select{background:#fff;color:#333;border:1px solid #aaa;font:13px "Lucida Grande",Arial,sans-serif;padding:3px}svg{max-width:16px;max-height:16px}' +
          '.wbf-top{margin:0 -14px 6px;padding:12px 14px 0}.wbf-mlogo{font:bold 30px "Trebuchet MS",Arial,sans-serif;color:#33ccff;letter-spacing:-1px;text-transform:lowercase;text-shadow:1px 1px 0 #fff;position:absolute;top:-52px;left:0}' +
          'body{margin-top:66px}.wbf-what{font:normal 20px "Helvetica Neue",Arial,sans-serif;color:#333;display:flex;justify-content:space-between;align-items:baseline}.wbf-what b{font:normal 24px Georgia,serif;color:#ccc}.wbf-what b.wbf-over{color:#d40d12}' +
          '.wbf-box textarea{display:block;width:100%;height:56px;border:1px solid #aaa;font:15px "Lucida Grande",Arial,sans-serif;margin:4px 0;box-sizing:border-box}.wbf-box{text-align:right}.wbf-latest{text-align:left;font-size:11px;color:#666;background:#f9f9f9;padding:4px 6px;margin-top:4px}' +
          '.wbf-side{background:#ddffcc;border-left:1px solid #bddcad;font-size:12px;padding:10px;border-radius:0 8px 8px 0}.wbf-stats{display:flex;gap:10px;margin:0 0 10px}.wbf-stats span{font-size:10px;color:#666}.wbf-stats b{display:block;font:normal 16px Georgia,serif;color:#0084b4}' +
          '.wbf-side h6{font-size:12px;margin:10px 0 4px;color:#333}.wbf-side ul{list-style:none;margin:0;padding:0}.wbf-side li{margin:2px 0}.wbf-side li a::before{content:"#"}' +
          '.wbf-foot{text-align:center;font-size:11px;color:#999;margin-top:20px;border-top:1px dashed #d2dada;padding-top:8px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-mlogo', esc(PAGE.site.replace(/\W+/g, '').slice(0, 16))));
        var box = quiet(el('div', 'wbf-box', '<div class="wbf-what"><span>What are you doing?</span><b>140</b></div><textarea aria-label="What are you doing?"></textarea><button type="button">update</button><div class="wbf-latest"><b>Latest:</b> reading ' + esc(clip(PAGE.title, 70)) + ' <i>less than a minute ago</i></div>'));
        var ta = box.querySelector('textarea'), cnt = box.querySelector('.wbf-what b'), latest = box.querySelector('.wbf-latest');
        ta.addEventListener('input', function () { var left = 140 - ta.value.length; cnt.textContent = left; cnt.className = left < 0 ? 'wbf-over' : ''; });
        box.querySelector('button').addEventListener('click', function () { var v = ta.value.trim(); if (!v || v.length > 140) return; latest.textContent = 'Latest: ' + v + ' \u2014 less than 5 seconds ago'; ta.value = ''; cnt.textContent = '140'; });
        T.top.appendChild(box);
        var stats = el('div', 'wbf-stats');
        withVisits(function (v) { stats.innerHTML = '<span><b>' + num(PAGE.links) + '</b>following</span><span><b>' + num(v) + '</b>followers</span><span><b>' + num(PAGE.words) + '</b>updates</span>'; });
        T.side.appendChild(stats);
        var nav = navList('', 10);
        if (nav) { T.side.appendChild(el('h6', '', 'Trending Topics')); T.side.appendChild(nav); }
        T.foot.innerHTML = '&copy; 2009 ' + esc(PAGE.site) + ' \u00b7 About Us \u00b7 Contact \u00b7 Blog \u00b7 Status \u00b7 API \u00b7 Help';
      } },

    // The wiki: anyone can edit, every claim wants a citation.
    { id: 'wiki', name: 'Wiki article', fits: ['reference', 'code'], side: 150, frame: true,
      title: function (t) { return clip(t, 60) + ' - ' + PAGE.site + ', the free reference'; },
      css: function () {
        return 'html{background:#f6f6f6}body{background:#fff;color:#000;font-family:sans-serif;font-size:13px;line-height:1.5;max-width:none;padding:0 18px 40px;margin:38px 0 60px 0;border:1px solid #aaa;border-right:0}' +
          'h1,h2{font-family:sans-serif;font-weight:normal;color:#000;border-bottom:1px solid #aaa;margin:16px 0 8px;padding-bottom:2px}h1{font-size:24px}h2{font-size:19px}h3{font-size:15px;font-weight:bold}h4,h5,h6{font-size:13px}' +
          'h2::after{content:"  [edit]";font-size:11px;color:#002bb8}' +
          'a:link,a:link *{color:#002bb8;text-decoration:none}a:visited,a:visited *{color:#5a3696}a:hover,a:hover *{text-decoration:underline}' +
          'img[data-wbf-pic]{float:right;clear:right;border:1px solid #ccc;background:#f9f9f9;padding:3px;max-width:min(100%,220px);margin:4px 0 10px 14px}' +
          'table{border:1px solid #aaa;border-collapse:collapse;background:#f9f9f9}td,th{border:1px solid #aaa}th{background:#f2f2f2}' +
          'pre,code{background:#f9f9f9;border:1px dashed #2f6fab;font-family:monospace;padding:1px 4px}blockquote{margin:8px 30px}hr{border:0;border-top:1px solid #aaa;height:0;margin:12px 0;background:none}' +
          'button,input[type=submit],input[type=button]{background:#f0f0f0;color:#000;border:1px solid #aaa;font:12px sans-serif;padding:1px 8px}input,textarea,select{background:#fff;color:#000;border:1px solid #aaa;font:12px sans-serif}svg{max-width:16px;max-height:16px}' +
          '.wbf-wtabs{position:absolute;top:-25px;left:10px;display:flex;gap:4px;font-size:12px}.wbf-wtabs span{background:#fff;border:1px solid #aaa;border-bottom:0;padding:3px 10px;color:#002bb8;height:24px;box-sizing:border-box}.wbf-wtabs span:first-child{font-weight:bold;color:#000}.wbf-wtabs span:nth-child(2){color:#ba0000}' +
          '.wbf-top{position:relative}.wbf-wtitle{font:normal 26px sans-serif;border-bottom:1px solid #aaa;padding:10px 0 2px;margin:0 0 2px}.wbf-wsub{font-size:11px;margin:0 0 10px}' +
          '.wbf-wbox{border:1px solid #aaa;background:#fbfbfb;padding:6px 10px;margin:10px 10% 14px;font-size:12px;border-left:10px solid #f28500}' +
          '.wbf-toc{display:inline-block;border:1px solid #aaa;background:#f9f9f9;padding:7px 12px;font-size:12px;margin:0 0 10px}.wbf-toc b{display:block;text-align:center}.wbf-toc ol{margin:4px 0 0;padding-left:1.8em}' +
          '.wbf-side{font-size:11px;top:38px}.wbf-wlogo{width:110px;height:110px;border-radius:50%;border:1px solid #aaa;background:#fff radial-gradient(circle at 35% 30%,#fff,#ddd);margin:0 auto 12px;display:flex;align-items:center;justify-content:center;font:normal 54px "Times New Roman",serif;color:#555}' +
          '.wbf-side h6{font:normal 11px sans-serif;color:#000;margin:8px 0 0;text-transform:lowercase}.wbf-side ul{list-style:square;margin:0 0 6px;padding:5px 5px 5px 20px;border:1px solid #aaa;background:#fff}.wbf-side li{margin:1px 0;color:#002bb8}' +
          '.wbf-foot{clear:both;font-size:11px;color:#333;margin-top:30px;border-top:1px solid #aaa;padding-top:8px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-wtabs', '<span>article</span><span>discussion</span><span>edit this page</span><span>history</span>'));
        var title = el('div', 'wbf-wtitle'); title.textContent = clip(PAGE.title, 80); T.top.appendChild(title);
        T.top.appendChild(el('div', 'wbf-wsub', 'From ' + esc(PAGE.site) + ', the free reference that anyone can edit'));
        T.top.appendChild(el('div', 'wbf-wbox', '<b>This article needs additional citations for verification.</b> Please help improve it by adding reliable references. Unsourced material may be challenged and removed. <i>(' + MONTHS[NOWD.getMonth()] + ' 2009)</i>'));
        if (PAGE.heads.length > 2) {
          var toc = el('div', 'wbf-toc', '<b>Contents</b>'), ol = el('ol');
          PAGE.heads.slice(0, 12).forEach(function (h) { var li = el('li'), a = el(h.h ? 'a' : 'span'); if (h.h) a.href = h.h; a.textContent = clip(h.t, 70); li.appendChild(a); ol.appendChild(li); });
          toc.appendChild(ol); T.top.appendChild(toc);
        }
        T.side.appendChild(el('div', 'wbf-wlogo', esc(PAGE.site.charAt(0).toUpperCase())));
        var nav = navList('', 12);
        if (nav) { T.side.appendChild(el('h6', '', 'navigation')); T.side.appendChild(nav); }
        T.side.appendChild(el('div', '', '<h6>toolbox</h6><ul><li>What links here</li><li>Related changes</li><li>Printable version</li><li>Permanent link</li><li>Cite this page</li></ul>'));
        withVisits(function (v) { T.foot.innerHTML = 'This page was last modified on ' + NOWD.getDate() + ' ' + MONTHS[NOWD.getMonth()] + ' 2009. This page has been accessed ' + num(v) + ' times.<br>Text is available under a free documentation license. Privacy policy \u00b7 About ' + esc(PAGE.site) + ' \u00b7 Disclaimers'; });
      } },

    // The other 2009: black gloss, reflections, a carousel of covers.
    { id: 'showroom', name: 'Dark showroom', fits: ['media', 'shop', 'app', 'general'],
      title: function () { return PAGE.site; },
      css: function () {
        return 'html{background:#000 linear-gradient(#3a3a3a,#000 360px,#000);background-color:#000}' +
          'body{background:transparent;color:#c8c8c8;font-family:"Lucida Grande","Helvetica Neue",Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;max-width:820px;padding:0 20px 90px}' +
          'h1,h2,h3{font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;font-weight:bold;letter-spacing:-.5px;text-align:center;background:linear-gradient(#fff 30%,#8a8a8a);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#fff}' +
          'h1{font-size:38px}h2{font-size:28px}h3{font-size:20px}h4,h5,h6{font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;text-align:center}' +
          'h1 *,h2 *,h3 *{-webkit-text-fill-color:transparent}p{text-align:center}' +
          'a:link,a:visited,a:link *,a:visited *{color:#4ea5ff;text-decoration:none}a:hover,a:hover *{color:#fff;text-decoration:underline}' +
          'img[data-wbf-pic]{max-width:min(100%,420px);margin:24px auto 90px;border:1px solid #333;-webkit-box-reflect:below 2px linear-gradient(transparent 62%,rgba(255,255,255,.28));box-shadow:0 0 40px rgba(120,170,255,.15)}' +
          'hr{border:0;height:1px;background:linear-gradient(90deg,transparent,#555,transparent);margin:28px 0}ul,ol{list-style:none;padding:0;text-align:center}' +
          'table{border:1px solid #333;border-spacing:0;margin:0 auto;background:#111}td,th{border-bottom:1px solid #2a2a2a;padding:6px 12px}th{color:#fff}' +
          'button,input[type=submit],input[type=button]{background:#1a6fd6 linear-gradient(#5aa7ff 0%,#2a7fe6 50%,#0f62c9 51%,#2a86f0 100%);color:#fff;border:1px solid #0a4aa0;border-radius:14px;padding:5px 18px;font:bold 12px "Lucida Grande",Arial,sans-serif;text-shadow:0 -1px 0 rgba(0,0,0,.5)}' +
          'input,textarea,select{background:#1a1a1a;color:#fff;border:1px solid #555;border-radius:12px;padding:4px 10px;font:12px "Lucida Grande",Arial,sans-serif}svg{max-width:22px;max-height:22px}' +
          'pre,code{background:#161616;border:1px solid #333;color:#9fd0ff;font-family:Monaco,Consolas,monospace;font-size:12px}' +
          '.wbf-top{margin:0 -20px 30px}.wbf-chrome{background:#666 linear-gradient(#8e8e8e 0%,#5c5c5c 50%,#444 51%,#5a5a5a 100%);border-radius:0 0 8px 8px;display:flex;justify-content:center;font-size:12px;box-shadow:0 2px 6px #000;margin:0 20px}' +
          '.wbf-chrome a:link,.wbf-chrome a:visited{color:#fff;text-shadow:0 -1px 0 #222;padding:9px 16px;border-right:1px solid #3a3a3a;border-left:1px solid #7a7a7a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px}.wbf-chrome a:hover{background:rgba(0,0,0,.25);text-decoration:none}' +
          '.wbf-stage{text-align:center;padding:50px 20px 10px}.wbf-stage b{display:block;font:bold 56px "Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:-2px;background:linear-gradient(#fff 35%,#777);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;-webkit-box-reflect:below -14px linear-gradient(transparent 55%,rgba(255,255,255,.22))}' +
          '.wbf-stage span{display:block;margin-top:34px;font-size:16px;color:#999}' +
          '.wbf-foot{text-align:center;font-size:11px;color:#666;margin-top:40px;border-top:1px solid #333;padding-top:12px}';
      },
      build: function (T) {
        var nav = navList('wbf-chrome', 6, 'div'); if (nav) T.top.appendChild(nav);
        var stage = el('div', 'wbf-stage'), b = el('b'), s = el('span');
        b.textContent = PAGE.site; s.textContent = clip(PAGE.title, 90) + '. Now available.';
        stage.appendChild(b); stage.appendChild(s); T.top.appendChild(stage);
        T.foot.innerHTML = 'Copyright &copy; 2009 ' + esc(PAGE.site) + '. All rights reserved. \u00b7 Terms of Use \u00b7 Privacy Policy \u00b7 Requires a broadband connection';
      } }
  ]
});

// ===== 62-era-2011.js =====
// ---- 2011: skeuomorphism. Software dressed as the things it replaced. ------------------------------
// After the phone arrived, apps and then web pages borrowed real materials: linen, stitched leather,
// yellow legal pads with torn tops, wooden shelves. Two or three years later flat design swept it away.

var NOISE = tiled('<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .09 0"/></filter><rect width="140" height="140" filter="url(#n)"/>', 140);
var LINEN = tiled('<rect width="8" height="8" fill="#d9d5cd"/><path d="M0 1.5h8M0 5.5h8" stroke="#cfcac1" stroke-width="1"/><path d="M1.5 0v8M5.5 0v8" stroke="#e3dfd8" stroke-width="1"/>', 8);
var GLOSS_BTN = 'background:#3b82d6 linear-gradient(#6ea8ef,#3b82d6 50%,#2a6fc4 51%,#3e86dc);color:#fff;border:1px solid #1f5aa8;border-radius:6px;font:bold 13px "Helvetica Neue",Helvetica,Arial,sans-serif;padding:6px 14px;text-shadow:0 -1px 0 rgba(0,0,0,.35);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 1px 1px rgba(0,0,0,.25)';

era({
  id: 'skeuo', year: 2011, label: '2011', name: 'Skeuomorphism', tune: 'ambient', navhide: true, headhide: true,
  styles: [
    // Linen behind, a stitched leather bar on top, a sheet of paper for the page.
    { id: 'leather', name: 'Linen and leather', fits: ['app', 'corporate', 'social', 'shop', 'general'],
      title: function () { return PAGE.site; },
      css: function () {
        return 'html{background:#d9d5cd ' + LINEN + '}' +
          'body{background:#fbfaf7 ' + NOISE + ';color:#3c3f45;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;max-width:780px;padding:0 34px 40px;margin:0 auto 90px;border-radius:0 0 8px 8px;box-shadow:0 3px 10px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.08)}' +
          'h1,h2,h3{font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;font-weight:bold;color:#4c566c;text-shadow:0 1px 0 #fff;letter-spacing:-.3px}h1{font-size:26px}h2{font-size:21px}h3{font-size:17px}h4,h5,h6{font-size:13px;color:#6d7891;text-transform:uppercase;letter-spacing:1px}' +
          'a:link,a:visited,a:link *,a:visited *{color:#2a5db0;text-decoration:none}a:hover,a:hover *{text-decoration:underline}' +
          'img[data-wbf-pic]{max-width:min(100%,420px);border:6px solid #fff;border-radius:3px;box-shadow:0 2px 6px rgba(0,0,0,.35);margin:16px auto}' +
          'blockquote{background:#f1efe8;border:1px solid #dcd8cd;border-radius:8px;box-shadow:inset 0 1px 3px rgba(0,0,0,.12);padding:12px 16px;margin:14px 0}' +
          'table{background:#fff;border:1px solid #c8cdd6;border-radius:8px;border-spacing:0;overflow:hidden}td,th{border-bottom:1px solid #e1e4ea;padding:8px 12px}th{background:linear-gradient(#f7f8fa,#e4e8ee);text-shadow:0 1px 0 #fff}' +
          'hr{border:0;height:2px;background:none;border-top:1px solid #d6d2c8;border-bottom:1px solid #fff;margin:20px 0}' +
          'button,input[type=submit],input[type=button]{' + GLOSS_BTN + '}' +
          'input,textarea,select{background:#fff;color:#333;border:1px solid #b9bfc9;border-radius:14px;padding:5px 12px;font:14px "Helvetica Neue",Arial,sans-serif;box-shadow:inset 0 1px 3px rgba(0,0,0,.18)}' +
          'pre,code{background:#f1efe8;border:1px solid #dcd8cd;border-radius:4px;font-family:Menlo,Monaco,monospace;font-size:13px}svg{max-width:22px;max-height:22px}' +
          '.wbf-top{margin:0 -34px 24px}' +
          '.wbf-leather{position:relative;background:' + NOISE + ',radial-gradient(circle at 30% 0%,#8a6446,#5c3d27);background-color:#6b4a32;padding:18px 30px 16px;text-align:center;border-bottom:1px solid #3a2516;box-shadow:inset 0 -1px 0 rgba(255,255,255,.15)}' +
          '.wbf-leather::after{content:"";position:absolute;inset:6px 8px;border:2px dashed rgba(240,220,190,.55);border-radius:4px;pointer-events:none}' +
          '.wbf-leather b{font:bold 24px "Helvetica Neue",Helvetica,Arial,sans-serif;color:#f6e6cf;text-shadow:0 -1px 0 rgba(0,0,0,.6),0 1px 0 rgba(255,255,255,.12);letter-spacing:.5px}' +
          '.wbf-seg{display:flex;justify-content:center;flex-wrap:wrap;margin:14px 30px 0;padding:0}' +
          '.wbf-seg a:link,.wbf-seg a:visited{background:linear-gradient(#fdfdfd,#d9dde3);border:1px solid #9aa3b1;border-left-width:0;color:#4c566c;font:bold 12px "Helvetica Neue",Arial,sans-serif;padding:6px 12px;text-shadow:0 1px 0 #fff;white-space:nowrap}' +
          '.wbf-seg a:first-child{border-left-width:1px;border-radius:6px 0 0 6px;background:linear-gradient(#6c92c9,#3f6fb4);color:#fff;text-shadow:0 -1px 0 rgba(0,0,0,.3)}.wbf-seg a:last-child{border-radius:0 6px 6px 0}.wbf-seg a:hover{text-decoration:none}' +
          '.wbf-foot{text-align:center;color:#8a8f98;font-size:12px;text-shadow:0 1px 0 #fff;margin-top:28px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-leather', '<b>' + esc(PAGE.site) + '</b>'));
        var seg = navList('wbf-seg', 6, 'div'); if (seg) T.top.appendChild(seg);
        T.foot.innerHTML = '&copy; 2011 ' + esc(PAGE.site) + ' \u00b7 Designed to feel like something you could hold';
      } },

    // A yellow legal pad under a leather binding, written in marker.
    { id: 'notepad', name: 'Yellow notepad', fits: ['personal', 'reference', 'news', 'code'],
      title: function () { return 'Notes \u2014 ' + PAGE.site; },
      css: function () {
        var ruled = 'linear-gradient(90deg,transparent 58px,#e8a3a3 58px 59px,transparent 59px 62px,#e8a3a3 62px 63px,transparent 63px),repeating-linear-gradient(#fdf6a8 0 27px,#9cc3e6 27px 28px)';
        return 'html{background:' + NOISE + ',linear-gradient(#6d5640,#4d3a28);background-color:#5b4632}' +
          'body{background:' + ruled + ';color:#2e3a5a;font-family:"Marker Felt","Chalkboard SE","Comic Neue","Comic Sans MS",cursive;font-size:18px;line-height:28px;max-width:740px;padding:0 34px 56px 80px;margin:0 auto 90px;box-shadow:0 6px 18px rgba(0,0,0,.5)}' +
          'h1,h2,h3,h4,h5,h6{font:inherit;line-height:28px;margin:28px 0 0;color:#1b2440;text-decoration:underline;text-decoration-color:#c0392b;text-underline-offset:4px}h1{font-size:26px}h2{font-size:23px}' +
          'p,ul,ol,blockquote,figure,table{margin:28px 0 0}li{margin:0}ul{list-style:none;padding-left:24px}li::before{content:"\\2013  "}' +
          'a:link,a:visited,a:link *,a:visited *{color:#1f4fa8;text-decoration:underline}' +
          'img[data-wbf-pic]{max-width:min(100%,280px);background:#fff;padding:8px 8px 30px;box-shadow:0 3px 8px rgba(0,0,0,.3);transform:rotate(-2deg);margin:28px auto 0}' +
          'blockquote{border-left:3px solid #c0392b;padding-left:14px}hr{border:0;height:28px;margin:0;background:none}' +
          'button,input[type=submit],input[type=button]{' + GLOSS_BTN + '}' +
          'input,textarea,select{background:transparent;color:#2e3a5a;border:0;border-bottom:1px solid #2e3a5a;font:inherit}pre,code{font-family:Menlo,monospace;font-size:14px;background:rgba(255,255,255,.5)}' +
          'svg{max-width:22px;max-height:22px}table{border:0}td,th{border-bottom:1px solid #9cc3e6}' +
          '.wbf-top{margin:0 -34px 0 -80px;position:relative}' +
          '.wbf-bind{background:' + NOISE + ',linear-gradient(#93302a,#5e1612);background-color:#7a1f1f;height:62px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 4px rgba(0,0,0,.4)}' +
          '.wbf-bind b{font:bold 20px "Helvetica Neue",Arial,sans-serif;color:#f1d9c9;text-shadow:0 -1px 0 rgba(0,0,0,.6);letter-spacing:.5px}' +
          '.wbf-torn{height:12px;background:#fdf6a8;clip-path:polygon(0 0,3% 100%,6% 20%,9% 90%,12% 10%,15% 100%,18% 30%,21% 90%,24% 0,27% 80%,30% 20%,33% 100%,36% 10%,39% 90%,42% 30%,45% 100%,48% 0,51% 80%,54% 20%,57% 100%,60% 10%,63% 90%,66% 30%,69% 100%,72% 0,75% 80%,78% 20%,81% 100%,84% 10%,87% 90%,90% 30%,93% 100%,96% 0,100% 70%,100% 100%,0 100%)}' +
          '.wbf-date{text-align:right;margin:14px 0 0;color:#6a7591}' +
          '.wbf-foot{margin-top:28px;color:#6a7591;font-size:15px}';
      },
      build: function (T) {
        T.top.appendChild(el('div', 'wbf-bind', '<b>' + esc(PAGE.site) + '</b>'));
        T.top.appendChild(el('div', 'wbf-torn'));
        T.top.appendChild(el('div', 'wbf-date', MONTHS[NOWD.getMonth()] + ' ' + NOWD.getDate() + ', 2011'));
        T.foot.innerHTML = 'Synced with your other devices \u00b7 ' + num(PAGE.words) + ' words';
      } },

    // Wooden shelves: covers and pictures stand on planks, like a newsstand app.
    { id: 'shelf', name: 'Wooden shelves', fits: ['media', 'shop'],
      title: function () { return PAGE.site + ' Newsstand'; },
      css: function () {
        var plank = 'linear-gradient(#a36b3c,#7c4a24 70%,#5a3214)';
        var wood = 'repeating-linear-gradient(90deg,#b07a48 0 3px,#a8713f 3px 11px,#b88452 11px 14px,#a26c3b 14px 30px)';
        return 'html{background:#8a5a30 ' + wood + '}' +
          'body{background:transparent;color:#2b1d10;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;max-width:860px;padding:0 24px 90px}' +
          'h1,h2,h3{font-family:Georgia,serif;color:#fff4e0;text-shadow:0 2px 3px rgba(0,0,0,.6);margin:28px 0 8px}h1{font-size:30px}h2{font-size:23px}h3{font-size:18px}' +
          'h1 a:link,h2 a:link,h3 a:link,h1 a:visited,h2 a:visited,h3 a:visited{color:#fff4e0}' +
          'p,li,blockquote,table{background:rgba(255,250,240,.93);border-radius:3px;padding:10px 14px;box-shadow:0 2px 4px rgba(0,0,0,.35)}ul,ol{padding-left:0;list-style:none}li{margin:6px 0}' +
          'a:link,a:visited,a:link *,a:visited *{color:#7a3b0e;text-decoration:none}a:hover{text-decoration:underline}' +
          'img[data-wbf-pic]{max-width:min(100%,220px);box-shadow:4px 6px 8px rgba(0,0,0,.55);margin:20px auto 0;border-radius:2px 6px 6px 2px}' +
          'img[data-wbf-pic]{border-bottom:0}figure,picture{display:block}' +
          '[data-wbf-strip]{background:none;padding:16px 10px 0;border-bottom:22px solid #7c4a24;border-image:' + plank + ' 1;box-shadow:0 14px 12px -8px rgba(0,0,0,.6)}' +
          '[data-wbf-strip]>*{background:transparent;box-shadow:none;color:#fff4e0}[data-wbf-strip] a:link,[data-wbf-strip] a:visited{color:#fff4e0}' +
          '[data-wbf-strip] img{box-shadow:3px 5px 6px rgba(0,0,0,.6)}' +
          'button,input[type=submit],input[type=button]{' + GLOSS_BTN + '}input,textarea,select{background:#fff;border:1px solid #7a5a3a;border-radius:12px;padding:4px 10px}svg{max-width:22px;max-height:22px}' +
          'hr{border:0;height:22px;background:' + plank + ';margin:24px -24px;box-shadow:0 8px 10px -6px rgba(0,0,0,.6)}' +
          '.wbf-top{margin:0 -24px 10px;padding:22px 24px 26px;background:linear-gradient(#dfe3e6,#b9bfc4);border-bottom:22px solid #7c4a24;border-image:' + plank + ' 1;text-align:center;box-shadow:0 14px 12px -8px rgba(0,0,0,.6)}' +
          '.wbf-top b{font:bold 30px Georgia,serif;color:#3a4048;text-shadow:0 1px 0 #fff}.wbf-top span{display:block;font-size:13px;color:#59616b;text-shadow:0 1px 0 #fff}' +
          '.wbf-foot{text-align:center;color:#fff4e0;text-shadow:0 1px 2px #000;font-size:12px;margin-top:30px}';
      },
      build: function (T) {
        T.top.innerHTML = '<b>' + esc(PAGE.site) + '</b><span>New issue on your shelf</span>';
        T.foot.innerHTML = '&copy; 2011 ' + esc(PAGE.site) + ' \u00b7 Subscriptions renew automatically';
      } }
  ]
});

// ===== 63-era-2014.js =====
// ---- 2014: the phone has won. Flat colour, big type, and one design for every screen. ---------------

// One colour to hang a 2014 style on: the site's own, if it has one that works.
function brandColour(fallback) { return PAGE.accent || fallback; }
var FLAT_FORMS = 'pre,code{background:#eceff1;border-radius:3px;font-family:Menlo,Consolas,monospace;font-size:.85em;padding:2px 6px}svg{max-width:28px;max-height:28px}';

era({
  id: 'flat', year: 2014, label: '2014', name: 'Flat design', tune: 'ambient', navhide: true, headhide: true,
  styles: [
    // The landing page: a full-screen block of colour, a thin headline, a ghost button, a hamburger.
    { id: 'hero', name: 'Landing page', fits: ['corporate', 'personal', 'shop', 'general'],
      title: function () { return PAGE.site + ' \u2014 Simple. Beautiful.'; },
      css: function () {
        var c = brandColour('#1abc9c'), ink = inkOn(c);
        return 'html{background:#fff}body{background:#fff;color:#5b6770;font-family:"Helvetica Neue","Open Sans","Segoe UI",Helvetica,Arial,sans-serif;font-weight:300;font-size:18px;line-height:1.75;max-width:720px;padding:0 24px 0}' +
          'h1,h2,h3{font-weight:200;color:#2c3e50;letter-spacing:-.5px;text-align:center}h1{font-size:44px}h2{font-size:34px}h3{font-size:25px}h4,h5,h6{font-size:13px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:' + c + ';text-align:center}' +
          'b,strong{font-weight:500;color:#2c3e50}a:link,a:visited,a:link *,a:visited *{color:' + c + ';text-decoration:none}a:hover,a:hover *{text-decoration:underline}' +
          'img[data-wbf-pic]{max-width:100%;margin:36px auto}table{border:0;border-spacing:0;margin:24px auto}td,th{border-bottom:1px solid #ecf0f1;padding:12px 18px}th{font-weight:500;color:#2c3e50;text-transform:uppercase;font-size:12px;letter-spacing:2px}' +
          'hr{border:0;height:1px;background:#ecf0f1;margin:56px auto;width:80px}' +
          'button,input[type=submit],input[type=button]{background:' + c + ';color:' + ink + ';border:0;border-radius:3px;padding:12px 28px;font:600 12px "Helvetica Neue",Arial,sans-serif;letter-spacing:2px;text-transform:uppercase}' +
          'input,textarea,select{background:#fff;color:#2c3e50;border:2px solid #dfe6e9;border-radius:3px;padding:10px 12px;font:300 15px "Helvetica Neue",Arial,sans-serif}' +
          'blockquote{border-left:4px solid ' + c + ';padding-left:22px;font-size:22px;font-weight:200;color:#2c3e50;margin:32px 0}' + FLAT_FORMS + ':is(section,article){margin:48px 0}' +
          '.wbf-top{margin:0 calc(50% - 50vw) 64px}.wbf-hero{background:' + c + ';color:' + ink + ';text-align:center;padding:26px 24px 84px;min-height:78vh;display:flex;flex-direction:column}' +
          '.wbf-hbar{display:flex;justify-content:space-between;align-items:center;font-size:13px;letter-spacing:3px;text-transform:uppercase;font-weight:500}' +
          '.wbf-burger{background:none;border:0;color:' + ink + ';font-size:26px;line-height:1;padding:4px 8px;cursor:pointer;letter-spacing:0}' +
          '.wbf-hmid{margin:auto 0}.wbf-hmid b{display:block;font-weight:100;font-size:min(72px,11vw);line-height:1.05;color:' + ink + ';letter-spacing:-2px}' +
          '.wbf-hmid span{display:block;font-size:20px;font-weight:300;margin:18px auto 34px;max-width:560px;opacity:.95}' +
          '.wbf-ghost:link,.wbf-ghost:visited{display:inline-block;border:2px solid ' + ink + ';border-radius:3px;color:' + ink + ';padding:13px 34px;font-size:12px;font-weight:600;letter-spacing:3px;text-transform:uppercase}' +
          '.wbf-ghost:hover{background:' + ink + ';color:' + c + ';text-decoration:none}' +
          '.wbf-drawer{background:#2c3e50;text-align:center;padding:26px;display:none;font-size:14px;letter-spacing:2px;text-transform:uppercase;line-height:2.6}.wbf-drawer.wbf-open{display:block}' +
          '.wbf-drawer a:link,.wbf-drawer a:visited{color:#ecf0f1;margin:0 14px;white-space:nowrap}' +
          '.wbf-foot{margin:96px calc(50% - 50vw) 0;background:#2c3e50;color:#95a5a6;text-align:center;padding:56px 24px 110px;font-size:13px;letter-spacing:2px;text-transform:uppercase}' +
          '.wbf-dots span{display:inline-block;width:44px;height:44px;line-height:44px;border-radius:50%;background:#34495e;color:#ecf0f1;margin:0 6px 22px;letter-spacing:0;box-shadow:3px 3px 0 #1f2d3a}';
      },
      build: function (T) {
        var hero = el('div', 'wbf-hero', '<div class="wbf-hbar"><button type="button" class="wbf-burger" aria-label="Menu" aria-expanded="false">\u2630</button><span>' + esc(PAGE.site) + '</span><span>&nbsp;</span></div>' +
          '<div class="wbf-hmid"><b>' + esc(PAGE.site) + '</b><span>' + esc(clip(PAGE.title, 90)) + '</span><a class="wbf-ghost" href="#wbf-start">Learn more</a></div>');
        var drawer = navList('wbf-drawer', 12, 'div');
        T.top.appendChild(hero);
        if (drawer) T.top.appendChild(drawer);
        var anchor = el('div', ''); anchor.id = 'wbf-start'; T.top.appendChild(anchor);
        var burger = hero.querySelector('.wbf-burger');
        burger.addEventListener('click', function () { if (!drawer) return; burger.setAttribute('aria-expanded', drawer.classList.toggle('wbf-open') ? 'true' : 'false'); });
        hero.querySelector('.wbf-ghost').addEventListener('click', function (e) { e.preventDefault(); anchor.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); });
        T.foot.innerHTML = '<div class="wbf-dots"><span>\u2665</span><span>\u2197</span><span>\u2709</span><span>\u2302</span></div>&copy; 2014 ' + esc(PAGE.site) + '<br>Made with love in a co-working space';
      } },

    // Paper and ink: an app bar, cards with shadows, and a round button floating in the corner.
    { id: 'cards', name: 'Paper cards', fits: ['app', 'code', 'social', 'general'],
      title: function () { return PAGE.site; },
      css: function () {
        var c = brandColour('#3f51b5'), ink = inkOn(c);
        return 'html{background:#eceff1}body{background:#eceff1;color:rgba(0,0,0,.74);font-family:Roboto,"Noto Sans","Helvetica Neue",Arial,sans-serif;font-size:14px;line-height:1.5;max-width:640px;padding:0 16px 110px}' +
          'h1,h2,h3{font-family:Roboto,"Helvetica Neue",Arial,sans-serif;font-weight:400;color:rgba(0,0,0,.87)}h1{font-size:24px}h2{font-size:20px;font-weight:500}h3{font-size:16px;font-weight:500}h4,h5,h6{font-size:14px;font-weight:500;color:rgba(0,0,0,.54)}' +
          ':is(article,section,main>div,li:has(h2,h3,[data-wbf-h])){background:#fff;border-radius:2px;box-shadow:0 1px 3px rgba(0,0,0,.24),0 1px 2px rgba(0,0,0,.16);padding:16px;margin:8px 0}:is(article,section) :is(article,section){box-shadow:none;padding:0}' +
          'a:link,a:visited,a:link *,a:visited *{color:' + c + ';text-decoration:none}a:hover,a:hover *{text-decoration:underline}' +
          'img[data-wbf-pic]{max-width:100%;margin:8px 0}hr{border:0;height:1px;background:rgba(0,0,0,.12);margin:16px 0}table{border:0;border-spacing:0;background:#fff}td,th{border-bottom:1px solid rgba(0,0,0,.12);padding:12px 16px}th{font-weight:500;color:rgba(0,0,0,.54);font-size:12px}' +
          'button,input[type=submit],input[type=button]{background:transparent;color:' + c + ';border:0;border-radius:2px;padding:8px 14px;font:500 14px Roboto,Arial,sans-serif;text-transform:uppercase;letter-spacing:.5px}' +
          'input,textarea,select{background:transparent;color:rgba(0,0,0,.87);border:0;border-bottom:1px solid rgba(0,0,0,.42);padding:6px 0;font:16px Roboto,Arial,sans-serif}blockquote{border-left:3px solid ' + c + ';padding-left:14px;color:rgba(0,0,0,.6)}' + FLAT_FORMS +
          '.wbf-top{margin:0 calc(50% - 50vw) 16px}.wbf-appbar{background:' + c + ';color:' + ink + ';box-shadow:0 2px 5px rgba(0,0,0,.26);padding:0 16px;height:56px;display:flex;align-items:center;gap:24px;font:500 20px Roboto,"Helvetica Neue",Arial,sans-serif;position:sticky;top:0}' +
          '.wbf-appbar button{background:none;border:0;color:' + ink + ';font-size:22px;padding:4px;cursor:pointer}.wbf-appbar span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
          '.wbf-tabs{background:' + c + ';display:flex;overflow:hidden;padding:0 8px;box-shadow:0 2px 5px rgba(0,0,0,.26)}.wbf-tabs a:link,.wbf-tabs a:visited{color:' + ink + ';opacity:.75;font:500 14px Roboto,Arial,sans-serif;text-transform:uppercase;padding:14px 14px 12px;white-space:nowrap;border-bottom:2px solid transparent}' +
          '.wbf-tabs a:first-child{opacity:1;border-bottom-color:' + ink + '}.wbf-tabs a:hover{opacity:1;text-decoration:none}' +
          '.wbf-fab{position:fixed;right:24px;bottom:76px;width:56px;height:56px;border-radius:50%;background:#ff4081;color:#fff;font:300 30px/56px Roboto,Arial,sans-serif;text-align:center;box-shadow:0 6px 10px rgba(0,0,0,.3);border:0;cursor:pointer;z-index:10;padding:0}' +
          '.wbf-snack{position:fixed;left:24px;bottom:76px;background:#323232;color:#fff;border-radius:2px;padding:14px 24px;font:14px Roboto,Arial,sans-serif;box-shadow:0 3px 5px rgba(0,0,0,.3);z-index:10}.wbf-snack b{color:#ff4081;margin-left:24px;text-transform:uppercase;font-weight:500}' +
          '.wbf-foot{text-align:center;color:rgba(0,0,0,.38);font-size:12px;margin-top:32px}';
      },
      build: function (T) {
        var barEl = el('div', 'wbf-appbar', '<button type="button" aria-label="Menu">\u2630</button><span>' + esc(PAGE.site) + '</span><button type="button" aria-label="Search">\u2315</button><button type="button" aria-label="More">\u22EE</button>');
        T.top.appendChild(barEl);
        var tabs = navList('wbf-tabs', 6, 'div'); if (tabs) T.top.appendChild(tabs);
        var fab = el('button', 'wbf-fab', '+'); fab.type = 'button'; fab.setAttribute('aria-label', 'Add');
        fab.addEventListener('click', function () {
          var old = T.foot.querySelector('.wbf-snack'); if (old) old.remove();
          var s = el('div', 'wbf-snack', 'Added to your reading list <b>Undo</b>'); T.foot.appendChild(s);
          setTimeout(function () { if (s.parentNode) s.remove(); }, 3000);
        });
        T.foot.appendChild(fab);
        T.foot.appendChild(el('div', '', '&copy; 2014 ' + esc(PAGE.site) + ' \u00b7 Also available as an app for your phone'));
      } },

    // The long read: one narrow column of big serif type, a full-width title, minutes to read.
    { id: 'longread', name: 'Long read', fits: ['news', 'reference', 'media', 'general'],
      title: function (t) { return clip(t, 70) + ' \u2014 ' + PAGE.site; },
      css: function () {
        return 'html{background:#fff}body{background:#fff;color:rgba(0,0,0,.8);font-family:Georgia,Cambria,"Times New Roman",Times,serif;font-size:21px;line-height:1.58;max-width:700px;padding:0 20px 120px;letter-spacing:-.003em}' +
          'h1,h2,h3{font-family:"Helvetica Neue","Lucida Grande",Helvetica,Arial,sans-serif;font-weight:700;color:rgba(0,0,0,.84);letter-spacing:-.022em;line-height:1.15}h1{font-size:40px;margin-top:56px}h2{font-size:32px;margin-top:56px}h3{font-size:24px;margin-top:38px}' +
          'h4,h5,h6{font:400 15px "Helvetica Neue",Arial,sans-serif;color:rgba(0,0,0,.44)}p{margin:29px 0 0}' +
          'a:link,a:visited{color:inherit;text-decoration:underline;text-decoration-color:rgba(0,0,0,.4);text-underline-offset:2px}h1 a:link,h2 a:link,h3 a:link,h1 a:visited,h2 a:visited,h3 a:visited{text-decoration:none}' +
          'img[data-wbf-pic]{max-width:none;width:min(1000px,96vw);margin:44px 0 10px 50%;transform:translateX(-50%)}figcaption{font:14px "Helvetica Neue",Arial,sans-serif;color:rgba(0,0,0,.5);text-align:center}' +
          'blockquote{font-style:italic;font-size:30px;line-height:1.48;color:rgba(0,0,0,.44);padding-left:50px;margin:44px 0;border:0}hr{border:0;height:auto;margin:52px 0;text-align:center;background:none}hr::before{content:"\\00B7  \\00B7  \\00B7";font-size:28px;letter-spacing:.6em;color:rgba(0,0,0,.68)}' +
          'ul,ol{padding-left:30px}li{margin:14px 0}table{border:0;border-spacing:0;font:15px "Helvetica Neue",Arial,sans-serif}td,th{border-bottom:1px solid rgba(0,0,0,.1);padding:10px 14px}' +
          'button,input[type=submit],input[type=button]{background:#fff;color:#02b875;border:1px solid #02b875;border-radius:999px;padding:8px 18px;font:15px "Helvetica Neue",Arial,sans-serif}' +
          'input,textarea,select{background:#fff;color:rgba(0,0,0,.8);border:0;border-bottom:1px solid rgba(0,0,0,.2);font:16px "Helvetica Neue",Arial,sans-serif;padding:6px 0}' + FLAT_FORMS +
          '.wbf-top{margin:0 calc(50% - 50vw) 20px;font-family:"Helvetica Neue","Lucida Grande",Arial,sans-serif;letter-spacing:0}.wbf-lbar{display:flex;justify-content:space-between;align-items:center;padding:14px 24px;font-size:15px;color:rgba(0,0,0,.6);border-bottom:1px solid rgba(0,0,0,.08);position:sticky;top:0;background:rgba(255,255,255,.97)}' +
          '.wbf-lbar b{font:700 22px Georgia,serif;color:#000;letter-spacing:-.5px}.wbf-lbar span b{font:15px "Helvetica Neue",Arial,sans-serif;color:#02b875;border:1px solid #02b875;border-radius:999px;padding:5px 14px;margin-left:14px;letter-spacing:0}' +
          '.wbf-prog{position:absolute;left:0;bottom:-2px;height:2px;background:#02b875;width:0}' +
          '.wbf-cover{min-height:62vh;display:flex;flex-direction:column;justify-content:flex-end;padding:40px max(20px,calc(50vw - 350px)) 44px;background:#222 center/cover no-repeat;color:#fff;position:relative}.wbf-cover::before{content:"";position:absolute;inset:0;background:linear-gradient(transparent 20%,rgba(0,0,0,.72))}' +
          '.wbf-cover>*{position:relative}.wbf-cover b{font:700 min(60px,9vw)/1.05 "Helvetica Neue","Lucida Grande",Arial,sans-serif;letter-spacing:-.03em}.wbf-cover span{font-size:16px;margin-top:18px;opacity:.9}' +
          '.wbf-by{display:flex;align-items:center;gap:12px;font:15px "Helvetica Neue",Arial,sans-serif;color:rgba(0,0,0,.5);margin:28px auto 0;max-width:700px;padding:0 20px}.wbf-by i{width:44px;height:44px;border-radius:50%;background:#ddd;font:700 20px/44px "Helvetica Neue",Arial,sans-serif;color:#fff;text-align:center;font-style:normal}.wbf-by b{color:rgba(0,0,0,.8);font-weight:500}' +
          '.wbf-foot{font:15px "Helvetica Neue",Arial,sans-serif;letter-spacing:0;color:rgba(0,0,0,.5);margin-top:70px;border-top:1px solid rgba(0,0,0,.1);padding-top:22px}.wbf-rec{display:inline-block;border:1px solid #02b875;color:#02b875;border-radius:999px;padding:7px 18px;margin-right:10px;cursor:pointer;background:#fff;font:15px "Helvetica Neue",Arial,sans-serif}.wbf-rec.wbf-done{background:#02b875;color:#fff}' +
          '.wbf-ltags{margin-top:18px;line-height:2.4;display:block}.wbf-ltags a:link,.wbf-ltags a:visited{background:rgba(0,0,0,.05);border-radius:3px;padding:5px 10px;margin-right:6px;font-size:14px;text-decoration:none;white-space:nowrap}';
      },
      build: function (T) {
        var mins = Math.max(1, Math.round(PAGE.words / 265));
        var lb = el('div', 'wbf-lbar', '<b>' + esc(PAGE.site.charAt(0).toUpperCase()) + '</b><span>' + esc(PAGE.site) + '<b>Follow</b></span><i class="wbf-prog"></i>');
        T.top.appendChild(lb);
        var cover = el('div', 'wbf-cover'), first = doc.querySelector('img[data-wbf-pic]'), b = el('b'), s = el('span');
        if (first && (first.currentSrc || first.src)) cover.style.setProperty('background-image', 'url("' + (first.currentSrc || first.src).replace(/"/g, '%22') + '")', 'important');
        else cover.style.setProperty('background', 'linear-gradient(135deg,hsl(' + PAGE.hue + ',45%,32%),hsl(' + ((PAGE.hue + 50) % 360) + ',50%,18%))', 'important');
        b.textContent = clip(PAGE.title, 90); s.textContent = 'Scroll down \u2193';
        cover.appendChild(b); cover.appendChild(s); T.top.appendChild(cover);
        T.top.appendChild(el('div', 'wbf-by', '<i style="background:hsl(' + PAGE.hue + ',45%,45%)">' + esc(PAGE.site.charAt(0).toUpperCase()) + '</i><span><b>' + esc(PAGE.site) + '</b><br>' + MONTHS[NOWD.getMonth()].slice(0, 3) + ' ' + NOWD.getDate() + ', 2014 \u00b7 ' + mins + ' min read</span>'));
        var prog = lb.querySelector('.wbf-prog');
        function onScroll() { var max = doc.documentElement.scrollHeight - w.innerHeight; prog.style.setProperty('width', (max > 0 ? Math.min(100, w.scrollY / max * 100) : 0) + '%', 'important'); }
        w.addEventListener('scroll', onScroll, { passive: true }); eraCleanups.push(function () { w.removeEventListener('scroll', onScroll); });
        var rec = el('button', 'wbf-rec', '\u2661 Recommend'); rec.type = 'button';
        var n = 40 + hash(PAGE.title) % 900;
        rec.addEventListener('click', function () { var on = rec.classList.toggle('wbf-done'); rec.textContent = (on ? '\u2665 ' : '\u2661 ') + 'Recommend' + (on ? 'ed \u00b7 ' + (n + 1) : ''); });
        T.foot.appendChild(rec); T.foot.appendChild(doc.createTextNode(n + ' people recommended this'));
        var tags = navList('wbf-ltags', 8, 'div'); if (tags) T.foot.appendChild(tags);
      } },

    // The start screen: flat tiles in bright colours, thin white type, everything a square.
    { id: 'tiles', name: 'Start-screen tiles', fits: ['media', 'social', 'shop'],
      title: function () { return PAGE.site; },
      css: function () {
        var bg = 'hsl(' + PAGE.hue + ',55%,16%)';
        return 'html{background:' + bg + '}body{background:' + bg + ';color:#fff;font-family:"Segoe UI","Segoe WP","Helvetica Neue",Arial,sans-serif;font-weight:300;font-size:15px;line-height:1.5;max-width:900px;padding:0 28px 120px}' +
          'h1,h2,h3{font-family:"Segoe UI Light","Segoe UI","Helvetica Neue",Arial,sans-serif;font-weight:200;color:#fff;letter-spacing:-.5px}h1{font-size:42px}h2{font-size:30px}h3{font-size:22px}h4,h5,h6{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px;color:rgba(255,255,255,.7)}' +
          'a:link,a:visited,a:link *,a:visited *{color:#fff;text-decoration:none}a:hover,a:hover *{text-decoration:underline}p{color:rgba(255,255,255,.82)}' +
          'img[data-wbf-pic]{max-width:min(100%,420px);margin:12px 0;border:0}hr{border:0;height:1px;background:rgba(255,255,255,.25);margin:24px 0}ul,ol{list-style:none;padding:0}' +
          'table{border:0;border-spacing:0}td,th{border-bottom:1px solid rgba(255,255,255,.2);padding:8px 14px}' +
          'button,input[type=submit],input[type=button]{background:transparent;color:#fff;border:2px solid #fff;border-radius:0;padding:6px 18px;font:600 13px "Segoe UI",Arial,sans-serif}' +
          'input,textarea,select{background:#fff;color:#000;border:2px solid #fff;font:15px "Segoe UI",Arial,sans-serif;padding:5px 8px}pre,code{background:rgba(0,0,0,.3);font-family:Consolas,Menlo,monospace;font-size:13px;padding:2px 6px}svg{max-width:28px;max-height:28px}' +
          '.wbf-top{padding:46px 0 10px}.wbf-start{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:28px}.wbf-start b{font:200 54px/1 "Segoe UI Light","Segoe UI","Helvetica Neue",Arial,sans-serif}.wbf-start span{text-align:right;font-size:20px;font-weight:300}.wbf-start small{display:block;font-size:12px;opacity:.7}' +
          '.wbf-tiles{display:grid;grid-template-columns:repeat(auto-fill,120px);grid-auto-rows:120px;grid-auto-flow:dense;gap:8px;margin-bottom:40px}' +
          '.wbf-tiles a:link,.wbf-tiles a:visited{position:relative;padding:10px;font-size:13px;font-weight:400;overflow:hidden;display:flex;align-items:flex-end;line-height:1.2;transition:transform .1s}.wbf-tiles a:hover{text-decoration:none;outline:3px solid rgba(255,255,255,.5)}.wbf-tiles a:active{transform:scale(.96)}' +
          '.wbf-tiles a.wbf-wide{grid-column:span 2}.wbf-tiles a.wbf-big{grid-column:span 2;grid-row:span 2;font-size:19px;font-weight:300;background-size:cover;background-position:center}' +
          '.wbf-tiles a i{position:absolute;left:10px;top:6px;font:200 44px/1 "Segoe UI Light","Segoe UI",Arial,sans-serif;font-style:normal;opacity:.95}.wbf-tiles a.wbf-big span{background:rgba(0,0,0,.45);margin:-10px;padding:10px;width:calc(100% + 20px)}' +
          '.wbf-grp{font:300 20px "Segoe UI",Arial,sans-serif;margin:0 0 10px;opacity:.9}.wbf-foot{font-size:12px;color:rgba(255,255,255,.55);margin-top:40px}';
      },
      build: function (T) {
        var d = new Date();
        T.top.appendChild(el('div', 'wbf-start', '<b>Start</b><span>' + esc(PAGE.site) + '<small>' + DAYS[d.getDay()] + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + '</small></span>'));
        var cols = ['#00aba9', '#2d89ef', '#9f00a7', '#da532c', '#00a300', '#e3a21a', '#b91d47', '#603cba', '#1e7145', '#ee1111'];
        var tiles = el('div', 'wbf-tiles'), first = doc.querySelector('img[data-wbf-pic]');
        PAGE.heads.slice(0, 3).forEach(function (h, i) {
          var a = el(h.h ? 'a' : 'a', i === 0 ? 'wbf-big' : 'wbf-wide'); if (h.h) a.href = h.h; else a.href = '#';
          a.style.background = cols[(hash(h.t) + i) % 10];
          if (i === 0 && first && (first.currentSrc || first.src)) a.style.setProperty('background-image', 'url("' + (first.currentSrc || first.src).replace(/"/g, '%22') + '")', 'important');
          var s = el('span'); s.textContent = clip(h.t, i === 0 ? 90 : 60); a.appendChild(s); tiles.appendChild(a);
        });
        PAGE.nav.slice(0, 12).forEach(function (n, i) {
          var a = el('a', hash(n.t) % 5 === 0 ? 'wbf-wide' : ''); a.href = n.h; a.style.background = cols[(hash(n.t) + i) % 10];
          var ic = el('i'); ic.textContent = n.t.charAt(0).toUpperCase(); a.appendChild(ic);
          var s = el('span'); s.textContent = clip(n.t, 26); a.appendChild(s); tiles.appendChild(a);
        });
        T.top.appendChild(tiles);
        T.top.appendChild(el('div', 'wbf-grp', 'Everything on this page \u2193'));
        T.foot.innerHTML = '&copy; 2014 ' + esc(PAGE.site) + ' \u00b7 Pin this site to your start screen';
      } }
  ]
});

// ===== 64-era-2020.js =====
// ---- 2020: the consent era. The page is the page as it is; the year is everything laid on top. -----
// By 2020 the heaviest thing on many pages was what stood between the reader and the words: a cookie
// banner (with "accept" one click away and "reject" many), an app prompt, a newsletter pop-up, a
// notifications request, a paywall, a chat bubble and a video that follows you down the page.
// Everything here is local and does nothing: no address is sent anywhere, nothing is stored.

var C20 = 'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.45;color:#1f2328;text-align:left;letter-spacing:0;text-transform:none;font-weight:normal;font-style:normal';

era({
  id: 'consent', year: 2020, label: '2020', name: 'The consent era', tune: 'ambient', raw: true,
  styles: [
    { id: 'wall', name: 'Everything at once', fits: [],
      title: function (t) { return '(4) ' + t; },
      css: function () {
        var c = PAGE.accent || '#1a73e8', ink = inkOn(c.length === 7 ? c : '#1a73e8');
        return '.wbf-c20{position:fixed;inset:0;z-index:2147483600;pointer-events:none;margin:0;padding:0;background:none;' + C20 + '}' +
          '.wbf-c20 *{box-sizing:border-box;' + C20 + '}' +
          '.wbf-c20 button{pointer-events:auto;cursor:pointer;border-radius:6px;padding:9px 16px;font-weight:600;border:1px solid transparent;margin:0}' +
          '.wbf-c20 .wbf-go{background:' + c + ';color:' + ink + ';border-color:' + c + '}' +
          '.wbf-c20 .wbf-meh{background:transparent;color:#6b7280;border:0;padding:4px 2px;font-weight:normal;font-size:12px;text-decoration:underline}' +
          '.wbf-c20 .wbf-x{position:absolute;right:8px;top:6px;background:transparent;color:#6b7280;border:0;font-size:20px;line-height:1;padding:4px 8px}' +
          '.wbf-c20 .wbf-box{position:absolute;pointer-events:auto;background:#fff;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.28);padding:18px 20px}' +
          '.wbf-c20 h4{font-size:17px;font-weight:700;margin:0 0 6px;color:#111}' +
          '.wbf-c20 p{margin:0 0 12px;color:#374151}' +
          '.wbf-c20 .wbf-app{left:0;right:0;top:0;border-radius:0;padding:10px 46px 10px 14px;display:flex;align-items:center;gap:12px;box-shadow:0 2px 10px rgba(0,0,0,.2)}' +
          '.wbf-c20 .wbf-icon{width:40px;height:40px;border-radius:10px;background:' + c + ';color:' + ink + ';display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;flex:none}' +
          '.wbf-c20 .wbf-app span{flex:1}.wbf-c20 .wbf-app small{display:block;color:#6b7280;font-size:12px}' +
          '.wbf-c20 .wbf-cookie{left:16px;right:16px;bottom:72px;max-width:980px;margin:0 auto;display:flex;gap:18px;align-items:flex-end}' +
          '.wbf-c20 .wbf-cookie div{flex:1}.wbf-c20 .wbf-cookie nav{display:flex;flex-direction:column;gap:6px;align-items:stretch;min-width:180px}' +
          '.wbf-c20 .wbf-shade{position:absolute;inset:0;background:rgba(17,24,39,.55);pointer-events:auto}' +
          '.wbf-c20 .wbf-modal{left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,calc(100vw - 32px));max-height:calc(100vh - 140px);overflow:auto}' +
          '.wbf-c20 .wbf-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #e5e7eb;font-size:13px}' +
          '.wbf-c20 .wbf-row b{font-weight:600}.wbf-c20 .wbf-row small{display:block;color:#6b7280;font-size:11px}' +
          '.wbf-c20 .wbf-sw{pointer-events:auto;width:38px;height:22px;border-radius:11px;background:' + c + ';position:relative;flex:none;cursor:pointer;border:0;padding:0}' +
          '.wbf-c20 .wbf-sw::after{content:"";position:absolute;right:2px;top:2px;width:18px;height:18px;border-radius:50%;background:#fff}' +
          '.wbf-c20 .wbf-sw[aria-checked=false]{background:#cbd5e1}.wbf-c20 .wbf-sw[aria-checked=false]::after{right:auto;left:2px}' +
          '.wbf-c20 .wbf-news input{width:100%;border:1px solid #d1d5db;border-radius:6px;padding:10px 12px;margin:0 0 10px;pointer-events:auto;background:#fff}' +
          '.wbf-c20 .wbf-bell{left:16px;top:76px;width:340px;display:flex;gap:12px}' +
          '.wbf-c20 .wbf-chat{right:20px;bottom:76px;width:290px}.wbf-c20 .wbf-bub{position:absolute;right:20px;bottom:76px;width:56px;height:56px;border-radius:50%;background:' + c + ';color:' + ink + ';display:flex;align-items:center;justify-content:center;font-size:26px;box-shadow:0 6px 20px rgba(0,0,0,.3);pointer-events:auto;cursor:pointer}' +
          '.wbf-c20 .wbf-dot{position:absolute;right:-2px;top:-2px;background:#e11d48;color:#fff;border-radius:10px;font-size:11px;font-weight:700;padding:1px 6px}' +
          '.wbf-c20 .wbf-vid{left:20px;bottom:76px;width:300px;padding:0;overflow:hidden}' +
          '.wbf-c20 .wbf-screen{height:168px;background:linear-gradient(120deg,#0f172a,' + c + ',#0f172a);background-size:300% 100%;animation:wbfRainbow 6s linear infinite;display:flex;align-items:flex-end;justify-content:space-between;padding:8px 10px;color:#fff;font-size:12px}' +
          '.wbf-c20 .wbf-vid p{padding:8px 12px;margin:0;font-size:12px}' +
          '.wbf-c20 .wbf-pay{left:0;right:0;bottom:0;border-radius:16px 16px 0 0;padding:26px 24px 80px;text-align:center}' +
          '.wbf-c20 .wbf-fade{position:absolute;left:0;right:0;bottom:0;height:70vh;background:linear-gradient(transparent,#fff 60%);pointer-events:auto}' +
          '.wbf-c20 .wbf-tally{right:14px;top:70px;padding:6px 12px;border-radius:20px;background:#111827;color:#fff;font-size:12px;box-shadow:0 4px 14px rgba(0,0,0,.3)}' +
          '.wbf-c20 .wbf-tally *{color:#fff}' +
          '';
      },
      build: function (T) {
        var L = el('div', 'wbf-keep wbf-layer wbf-c20'); doc.body.appendChild(L);
        var partners = num(600 + hash(host) % 1200), done = 0, TOTAL = 7, timers = [];
        function later(f, ms) { var t = setTimeout(f, calm ? Math.min(ms, 300) : ms); timers.push(t); }
        eraCleanups.push(function () { timers.forEach(clearTimeout); w.removeEventListener('scroll', onScroll); });
        var tally = el('div', 'wbf-box wbf-tally'); L.appendChild(tally);
        function count() { done++; tally.textContent = 'Interruptions dismissed: ' + done + ' of ' + TOTAL + (done >= TOTAL ? ' \u2014 you may now read' : ''); }
        tally.textContent = 'Interruptions dismissed: 0 of ' + TOTAL;
        function box(cls, html) { var b = el('div', 'wbf-box ' + cls, html); L.appendChild(b); return quiet(b); }
        function gone(b) { if (b.parentNode) { b.parentNode.removeChild(b); count(); } }
        function x(b, then) { var k = el('button', 'wbf-x', '\u00d7'); k.type = 'button'; k.setAttribute('aria-label', 'Close'); k.addEventListener('click', function () { gone(b); if (then) then(); }); b.appendChild(k); }
        var letter = esc(PAGE.site.charAt(0).toUpperCase());

        // 1. open in the app
        var app = box('wbf-app', '<div class="wbf-icon">' + letter + '</div><span><b>' + esc(PAGE.site) + '</b><small>Open in the app for a better experience</small></span>');
        var open = el('button', 'wbf-go', 'OPEN'); open.type = 'button'; open.addEventListener('click', function () { open.textContent = 'Not installed'; }); app.appendChild(open); x(app);

        // 2. cookies: accepting takes one click; refusing takes a dialog and every switch
        var ck = box('wbf-cookie', '<div><h4>We value your privacy</h4><p>We and our ' + partners + ' partners store and access information on your device, such as cookies, and process personal data, such as unique identifiers, for personalised ads and content, ad and content measurement, audience research and services development. With your permission we and our partners may use precise geolocation data.</p></div><nav></nav>');
        var acc = el('button', 'wbf-go', 'Accept all'); acc.type = 'button';
        var man = el('button', 'wbf-meh', 'Manage options'); man.type = 'button';
        ck.querySelector('nav').appendChild(acc); ck.querySelector('nav').appendChild(man);
        acc.addEventListener('click', function () { gone(ck); });
        man.addEventListener('click', function () {
          var shade = el('div', 'wbf-shade'); L.appendChild(shade);
          var purposes = ['Store and/or access information on a device', 'Use limited data to select advertising', 'Create profiles for personalised advertising', 'Use profiles to select personalised advertising', 'Create profiles to personalise content', 'Use profiles to select personalised content', 'Measure advertising performance', 'Measure content performance', 'Understand audiences through statistics', 'Develop and improve services', 'Use limited data to select content', 'Ensure security, prevent and detect fraud', 'Deliver and present advertising and content', 'Match and combine data from other sources', 'Link different devices', 'Identify devices based on information transmitted automatically'];
          var m = box('wbf-modal', '<h4>Privacy preferences</h4><p>Your choices apply to ' + partners + ' vendors. Some vendors process your data on the basis of <b>legitimate interest</b>, which you can object to below. Scroll to the end to confirm.</p>');
          purposes.forEach(function (pp, i) {
            var r = el('div', 'wbf-row', '<span><b></b><small>' + (i % 3 === 2 ? 'Legitimate interest' : 'Consent') + ' \u00b7 ' + (40 + hash(pp) % 700) + ' vendors</small></span>');
            r.querySelector('b').textContent = pp;
            var sw = el('button', 'wbf-sw'); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', 'true'); sw.setAttribute('aria-label', pp);
            sw.addEventListener('click', function () { sw.setAttribute('aria-checked', sw.getAttribute('aria-checked') === 'true' ? 'false' : 'true'); });
            r.appendChild(sw); m.appendChild(r);
          });
          var row = el('p', '', ''); row.style.cssText = 'margin-top:14px;display:flex;gap:8px;justify-content:space-between';
          var conf = el('button', 'wbf-go', 'Confirm my choices'); conf.type = 'button';
          var all = el('button', 'wbf-meh', 'Object to all'); all.type = 'button';
          all.addEventListener('click', function () { Array.prototype.forEach.call(m.querySelectorAll('.wbf-sw'), function (s2) { s2.setAttribute('aria-checked', 'false'); }); });
          conf.addEventListener('click', function () { m.parentNode.removeChild(m); shade.parentNode.removeChild(shade); gone(ck); });
          row.appendChild(all); row.appendChild(conf); m.appendChild(row);
        });

        // 3. the newsletter, a few seconds in
        later(function () {
          var shade = el('div', 'wbf-shade'); L.appendChild(shade);
          var nl = box('wbf-modal wbf-news', '<h4>Don\u2019t miss a thing</h4><p>Get the best of ' + esc(PAGE.site) + ' in your inbox, every day. Plus partner offers we think you\u2019ll love.</p><form><input type="email" placeholder="Your email address" aria-label="Email address"><button class="wbf-go" type="submit" style="width:100%">Sign me up</button></form>');
          var no = el('button', 'wbf-meh', 'No thanks, I prefer not to be informed'); no.type = 'button'; nl.appendChild(no);
          function close() { if (shade.parentNode) shade.parentNode.removeChild(shade); gone(nl); later(bell, 1500); }
          nl.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); nl.querySelector('p').textContent = 'Nothing was sent. This is 2020 as a museum piece.'; later(close, 1400); });
          no.addEventListener('click', close); x(nl, function () { if (shade.parentNode) shade.parentNode.removeChild(shade); later(bell, 1500); });
        }, 5000);

        // 4. notifications, asked for by the page itself
        function bell() {
          var b = box('wbf-bell', '<div class="wbf-icon">\uD83D\uDD14</div><div><h4>Stay in the loop?</h4><p>' + esc(PAGE.site) + ' would like to send you breaking updates.</p></div>');
          var row = el('div', ''); row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:4px';
          var l8 = el('button', 'wbf-meh', 'Maybe later'); l8.type = 'button'; var ok = el('button', 'wbf-go', 'Yes, notify me'); ok.type = 'button';
          l8.addEventListener('click', function () { gone(b); }); ok.addEventListener('click', function () { b.querySelector('p').textContent = 'Nothing will arrive: this is only a picture of 2020.'; later(function () { gone(b); }, 1400); });
          row.appendChild(l8); row.appendChild(ok); b.lastChild.appendChild(row);
        }

        // 5. the chat bubble
        later(function () {
          var bub = el('div', 'wbf-bub', '\uD83D\uDCAC<span class="wbf-dot">1</span>'); L.appendChild(bub);
          var chat = box('wbf-chat', '<h4>\uD83D\uDC4B Hi there!</h4><p>Have any questions? I\u2019m here to help.</p>'); chat.style.setProperty('bottom', '144px', 'important');
          x(chat);
          bub.addEventListener('click', function () {
            if (chat.parentNode) chat.querySelector('p').textContent = 'Thanks! An agent will be with you in 3\u20135 business days.';
            else if (bub.parentNode) bub.parentNode.removeChild(bub);
          });
        }, 9000);

        // 6 and 7. once you start reading: a video that follows you, then the paywall
        var vidShown = false, payShown = false;
        function onScroll() {
          var y = w.scrollY;
          if (!vidShown && y > 300) {
            vidShown = true;
            var v = box('wbf-vid', '<div class="wbf-screen"><span>\uD83D\uDD07 Sponsored</span><span class="wbf-t">0:15</span></div><p>Up next: you won\u2019t believe what happens</p>');
            var s = 15, t2 = setInterval(function () { s = s > 0 ? s - 1 : 15; var tt = v.querySelector('.wbf-t'); if (tt) tt.textContent = '0:' + two(s); }, 1000);
            eraCleanups.push(function () { clearInterval(t2); });
            x(v, function () { clearInterval(t2); });
          }
          if (!payShown && y > w.innerHeight * 1.2) {
            payShown = true;
            var fade = el('div', 'wbf-fade'); L.appendChild(fade);
            var pay = box('wbf-pay', '<h4>You\u2019ve read 3 of 3 free articles this month</h4><p>Subscribe for just $1 a week.* Cancel anytime.<br><small style="font-size:11px;color:#6b7280">*Billed as $4 every 4 weeks for the first year, then $25 every 4 weeks. Cancellation by phone, weekdays.</small></p>');
            var sub = el('button', 'wbf-go', 'Subscribe now'); sub.type = 'button'; sub.addEventListener('click', function () { pay.querySelector('p').textContent = 'No payment here. This is a museum piece.'; });
            var nn = el('button', 'wbf-meh', 'Not now'); nn.type = 'button';
            nn.addEventListener('click', function () { if (fade.parentNode) fade.parentNode.removeChild(fade); gone(pay); });
            pay.appendChild(sub); pay.appendChild(doc.createElement('br')); pay.appendChild(nn);
          }
        }
        w.addEventListener('scroll', onScroll, { passive: true });
      } }
  ]
});

// ===== 65-now.js =====
// ---- The present ------------------------------------------------------------------------------------
// Now: the page as its authors shipped it. The dial stays so you can leave again.
era({
  id: 'now', year: NOWD.getFullYear(), label: 'NOW', name: 'The present',
  styles: [{ id: 'asis', name: 'As shipped', css: function () { return ''; }, build: function () {} }]
});

// ===== 66-era-2030.js =====
// ---- 2030: a guess. You no longer read the page; something reads it and tells you. ------------------
// Everything here is built by rule from the page's own headings, links and buttons. No AI is used.
// The four styles are four ways that one idea could go, extrapolated from where pages have been
// heading since 2020.

var SOFT = 'Inter,"SF Pro Text",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';
function mist() {
  return 'html{background:#f3efff radial-gradient(1200px 700px at 15% -10%,hsl(' + ((PAGE.hue + 20) % 360) + ',95%,89%) 0%,transparent 60%),radial-gradient(1000px 700px at 95% 0%,hsl(' + ((PAGE.hue + 200) % 360) + ',100%,89%) 0%,transparent 55%),radial-gradient(900px 800px at 50% 110%,#e3d4ff 0%,transparent 60%);background-attachment:fixed;background-color:#f3efff}';
}
// How the original page looks when it is shown at all: small, quiet, a footnote.
var LEGACY30 =
  'body{background:transparent;color:#55506a;font-family:' + SOFT + ';font-size:13px;line-height:1.5;max-width:760px;padding:0 20px 120px}' +
  'h1,h2,h3,h4,h5,h6{font-size:14px;color:#3d3852;font-weight:600;margin:14px 0 2px}' +
  'a:link,a:visited,a:link *,a:visited *{color:#5b46d6;text-decoration:none}a:hover,a:hover *{text-decoration:underline}' +
  'img[data-wbf-pic]{max-width:min(100%,200px);border-radius:14px;margin:8px 0;opacity:.85}img:not([data-wbf-pic]),svg,iframe,video{display:none}' +
  'button,input[type=submit],input[type=button]{background:#fff;color:#3d3852;border:1px solid #d9d2f0;border-radius:999px;padding:4px 12px;font:500 12px ' + SOFT + '}' +
  'input,textarea,select{background:rgba(255,255,255,.7);color:#3d3852;border:1px solid #d9d2f0;border-radius:10px;padding:4px 8px;font:13px ' + SOFT + '}' +
  'table{border:0}td,th{border-bottom:1px solid #e4def5}hr{border:0;height:1px;background:#e4def5;margin:14px 0}' +
  '.wbf-legacy{margin:56px 0 10px;padding:10px 0;border-top:1px dashed #c9c0e8;font:600 11px ' + SOFT + ';letter-spacing:2px;text-transform:uppercase;color:#8a84a3}' +
  'html[data-wbf-pageoff]:not([data-wbf-human]) .wbf-legacy{display:none}' +
  '.wbf-foot{margin-top:40px;font-size:12px;color:#8a84a3;text-align:center}' +
  '.wbf-pill{background:rgba(255,255,255,.75);color:#3d3852;border:1px solid #e0d8f7;border-radius:999px;padding:7px 16px;font:500 13px ' + SOFT + ';cursor:pointer}';
function items30() {
  return PAGE.heads.length ? PAGE.heads : [{ t: PAGE.title, h: '', p: 'This page has no headings to work from. The original is still there if you ask for it.' }];
}
var NOTE30 = 'A guess at 2030, built by rule from this page\u2019s own headings. No AI was used.';

era({
  id: 'answer', year: 2030, label: '2030', name: 'The answer page', tune: 'ambient', noembed: true, future: true,
  styles: [
    // The briefing: a question box, and the page turned into cards. The page itself is a footnote.
    { id: 'brief', name: 'Briefing', fits: ['news', 'corporate', 'shop', 'general'],
      title: function () { return 'Ask ' + PAGE.site; },
      css: function () {
        return mist() + LEGACY30 +
          '.wbf-top{padding:64px 0 0;color:#2b2640}' +
          '.wbf-ask{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.78);backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.9);border-radius:999px;padding:8px 10px 8px 22px;box-shadow:0 10px 40px rgba(80,60,160,.18)}' +
          '.wbf-ask input{flex:1;border:0;background:transparent;font:400 19px ' + SOFT + ';color:#2b2640;padding:8px 0;outline:0;min-width:0;width:auto;margin:0}' +
          '.wbf-orb{width:38px;height:38px;border-radius:50%;background:radial-gradient(circle at 30% 30%,#fff,#a78bfa 45%,#5b46d6);animation:wbfPulse 2.4s ease-in-out infinite;flex:none}' +
          '.wbf-hello{font:600 34px/1.15 ' + SOFT + ';letter-spacing:-1px;margin:0 0 20px;color:#2b2640}.wbf-meta{font-size:12px;color:#8a84a3;margin:14px 4px 22px}' +
          '.wbf-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}' +
          '.wbf-brief{background:rgba(255,255,255,.72);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.9);border-radius:20px;padding:16px 18px;box-shadow:0 6px 24px rgba(80,60,160,.10);font-size:14px;color:#55506a}' +
          '.wbf-brief b{display:block;font:600 16px/1.25 ' + SOFT + ';color:#2b2640;margin:0 0 6px}.wbf-brief a:link,.wbf-brief a:visited{display:inline-block;margin-top:8px;font-size:12px;font-weight:600}' +
          '.wbf-none{grid-column:1/-1;color:#8a84a3;font-size:14px;padding:8px 4px}' +
          '.wbf-chips{margin:18px 0 0;line-height:2.4}.wbf-chips a:link,.wbf-chips a:visited{background:rgba(255,255,255,.7);border:1px solid #e0d8f7;border-radius:999px;padding:6px 14px;margin-right:6px;font-size:13px;font-weight:500;white-space:nowrap}';
      },
      build: function (T) {
        T.top.innerHTML = '<div class="wbf-hello">What would you like from ' + esc(PAGE.site) + '?</div>' +
          '<form class="wbf-ask"><input type="text" aria-label="Ask this page" placeholder="Ask, or type to narrow the briefing\u2026" autocomplete="off"><span class="wbf-orb" aria-hidden="true"></span></form>' +
          '<div class="wbf-meta">Briefing composed from ' + num(PAGE.words) + ' words, ' + num(PAGE.links) + ' links and ' + num(PAGE.imgs) + ' images on this page. You were shown none of them.</div><div class="wbf-cards"></div>';
        var cards = T.top.querySelector('.wbf-cards'), input = T.top.querySelector('input'), form = T.top.querySelector('form'), items = items30();
        function draw(q) {
          cards.textContent = '';
          var shown = 0;
          items.forEach(function (it) {
            if (q && (it.t + ' ' + it.p).toLowerCase().indexOf(q) < 0) return;
            var c = el('div', 'wbf-brief'), b = el('b'); b.textContent = it.t; c.appendChild(b);
            if (it.p) c.appendChild(doc.createTextNode(it.p));
            if (it.h) { var a = el('a'); a.href = it.h; a.textContent = 'Source \u2197'; c.appendChild(doc.createElement('br')); c.appendChild(a); }
            cards.appendChild(c); shown++;
          });
          if (!shown) cards.appendChild(el('div', 'wbf-none', 'Nothing in the briefing matches. Press Enter to search the original page below.'));
        }
        draw('');
        input.addEventListener('input', function () { draw(input.value.trim().toLowerCase()); });
        form.addEventListener('submit', function (e) { e.preventDefault(); var q = input.value.trim(); if (q && w.find) { input.blur(); w.find(q); } });
        quiet(form);
        var chips = navList('wbf-chips', 8, 'div');
        if (chips) { chips.insertBefore(doc.createTextNode('Go deeper: '), chips.firstChild); T.top.appendChild(chips); }
        T.top.appendChild(el('div', 'wbf-legacy', 'Original page \u00b7 legacy view'));
        T.foot.innerHTML = NOTE30;
      } },

    // The conversation: the page never appears. You talk to it and it answers from its own text.
    { id: 'thread', name: 'Conversation', fits: ['reference', 'code', 'personal', 'app', 'general'], pageoff: true,
      title: function () { return PAGE.site + ' \u00b7 conversation'; },
      css: function () {
        return mist() + LEGACY30 +
          '.wbf-top{padding:40px 0 0;max-width:640px;margin:0 auto}.wbf-chat{display:flex;flex-direction:column;gap:12px}' +
          '.wbf-msg{max-width:86%;padding:12px 16px;border-radius:20px;font:15px/1.5 ' + SOFT + ';color:#2b2640;background:rgba(255,255,255,.8);border:1px solid rgba(255,255,255,.95);box-shadow:0 4px 18px rgba(80,60,160,.08);border-bottom-left-radius:6px;align-self:flex-start}' +
          '.wbf-msg.wbf-me{align-self:flex-end;background:#5b46d6;color:#fff;border-color:#5b46d6;border-radius:20px;border-bottom-right-radius:6px}' +
          '.wbf-msg b{display:block;font-weight:600;margin-bottom:2px}.wbf-msg ol{margin:6px 0 0;padding-left:20px}.wbf-msg li{margin:3px 0}.wbf-msg a:link,.wbf-msg a:visited{font-weight:600;font-size:12px}' +
          '.wbf-who{font:600 11px ' + SOFT + ';letter-spacing:1px;text-transform:uppercase;color:#8a84a3;margin:0 0 -6px 6px}' +
          '.wbf-sugg{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0}.wbf-sugg button{text-align:left}' +
          '.wbf-say{display:flex;gap:8px;margin:18px 0 0;background:rgba(255,255,255,.8);border:1px solid rgba(255,255,255,.95);border-radius:999px;padding:6px 6px 6px 18px;box-shadow:0 10px 40px rgba(80,60,160,.16)}' +
          '.wbf-say input{flex:1;border:0;background:transparent;font:16px ' + SOFT + ';outline:0;min-width:0;margin:0;padding:6px 0}.wbf-say button{background:#5b46d6;color:#fff;border:0;border-radius:999px;padding:8px 18px;font:600 13px ' + SOFT + '}' +
          '.wbf-tools{margin:22px 0 0;text-align:center}';
      },
      build: function (T) {
        var items = items30(), chat = el('div', 'wbf-chat'), sugg = el('div', 'wbf-sugg');
        function say(html, me) { var m = el('div', 'wbf-msg' + (me ? ' wbf-me' : ''), html); chat.appendChild(m); if (me || chat.childNodes.length > 3) m.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); return m; }
        function answer(it) {
          var m = say('<b></b><span></span>'); m.querySelector('b').textContent = it.t;
          m.querySelector('span').textContent = it.p || 'The page says nothing more than that under this heading.';
          if (it.h) { var a = el('a'); a.href = it.h; a.textContent = 'Open the source \u2197'; m.appendChild(doc.createElement('br')); m.appendChild(a); }
        }
        function reply(q) {
          var words = q.toLowerCase().split(/\W+/).filter(function (x) { return x.length > 2; }), best = null, top = 0;
          items.forEach(function (it) { var hay = (it.t + ' ' + (it.p || '')).toLowerCase(), s = 0; words.forEach(function (x) { if (hay.indexOf(x) >= 0) s++; }); if (s > top) { top = s; best = it; } });
          if (best) answer(best); else say('Nothing on this page matches that. I can only tell you what ' + esc(PAGE.site) + ' wrote here. Try one of the topics above, or ask to see the page itself.');
        }
        T.top.appendChild(el('div', 'wbf-who', esc(PAGE.site)));
        var open = say('<b>Here is what ' + esc(PAGE.site) + ' has for you.</b><ol></ol>'), ol = open.querySelector('ol');
        items.slice(0, 6).forEach(function (it) { var li = el('li'); li.textContent = clip(it.t, 90); ol.appendChild(li); });
        T.top.appendChild(chat);
        items.slice(0, 5).forEach(function (it) {
          var b = el('button', 'wbf-pill'); b.type = 'button'; b.textContent = 'Tell me about \u201c' + clip(it.t, 44) + '\u201d';
          b.addEventListener('click', function () { say(esc(b.textContent), true); answer(it); b.remove(); });
          sugg.appendChild(b);
        });
        T.top.appendChild(sugg);
        var form = quiet(el('form', 'wbf-say', '<input type="text" aria-label="Ask about this page" placeholder="Ask about this page\u2026" autocomplete="off"><button type="submit">Ask</button>'));
        form.addEventListener('submit', function (e) { e.preventDefault(); var i = form.querySelector('input'), q = i.value.trim(); if (!q) return; say(esc(q), true); i.value = ''; reply(q); });
        T.top.appendChild(form);
        var tools = el('div', 'wbf-tools'); tools.appendChild(humanToggle('Show me the page itself', 'Put the page away', 'wbf-pill')); T.top.appendChild(tools);
        T.top.appendChild(el('div', 'wbf-legacy', 'Original page \u00b7 legacy view'));
        T.foot.innerHTML = 'Replies are looked up in the page by matching your words to its headings. ' + NOTE30;
      } },

    // Voice: there is nothing to look at. The page is read to you, one item at a time.
    { id: 'voice', name: 'Voice', fits: ['media', 'social', 'personal'], pageoff: true,
      title: function () { return PAGE.site + ' \u00b7 listening'; },
      css: function () {
        return 'html{background:#0d0b1a radial-gradient(900px 700px at 50% 38%,hsl(' + PAGE.hue + ',60%,22%) 0%,transparent 65%);background-attachment:fixed;background-color:#0d0b1a}' + LEGACY30 +
          'body{color:#b9b3d6}h1,h2,h3,h4,h5,h6{color:#e9e5ff}a:link,a:visited,a:link *,a:visited *{color:#b7a8ff}' +
          '.wbf-top{min-height:calc(100vh - 150px);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:30px 0}' +
          '.wbf-vorb{width:170px;height:170px;border-radius:50%;border:0;cursor:pointer;background:radial-gradient(circle at 32% 30%,#fff,hsl(' + PAGE.hue + ',90%,78%) 30%,hsl(' + ((PAGE.hue + 40) % 360) + ',70%,45%) 70%,#1a1440);box-shadow:0 0 90px hsl(' + PAGE.hue + ',90%,60%),inset 0 0 30px rgba(255,255,255,.4);animation:wbfPulse 3.2s ease-in-out infinite;padding:0}' +
          '.wbf-vorb.wbf-talk{animation-duration:.7s}.wbf-vstate{font:600 11px ' + SOFT + ';letter-spacing:3px;text-transform:uppercase;color:#8f88b8;margin:34px 0 14px}' +
          '.wbf-cap{font:500 min(30px,5.4vw)/1.3 ' + SOFT + ';color:#f4f1ff;max-width:680px;min-height:2.6em;letter-spacing:-.4px;transition:opacity .4s}.wbf-cap2{font:15px/1.5 ' + SOFT + ';color:#a39cc8;max-width:560px;min-height:3em;margin-top:10px}' +
          '.wbf-vrow{display:flex;gap:10px;margin-top:26px;flex-wrap:wrap;justify-content:center}.wbf-pill{background:rgba(255,255,255,.08);color:#e9e5ff;border-color:rgba(255,255,255,.2)}' +
          '.wbf-legacy{color:#8f88b8;border-top-color:#3a3360}.wbf-foot{color:#6f688f}';
      },
      build: function (T) {
        var items = items30(), i = -1, speaking = false, timer = null;
        var orb = el('button', 'wbf-vorb'); orb.type = 'button'; orb.setAttribute('aria-label', 'Read this page aloud');
        var state = el('div', 'wbf-vstate', 'Tap the light to listen'), cap = el('div', 'wbf-cap'), cap2 = el('div', 'wbf-cap2');
        cap.textContent = PAGE.site + ' has ' + items.length + (items.length === 1 ? ' thing' : ' things') + ' to tell you.';
        function show(k) { i = (k + items.length) % items.length; cap.textContent = items[i].t; cap2.textContent = clip(items[i].p || '', 220); state.textContent = (i + 1) + ' of ' + items.length + (speaking ? ' \u00b7 speaking' : ''); }
        function stop() { speaking = false; clearTimeout(timer); orb.classList.remove('wbf-talk'); if (w.speechSynthesis) { try { w.speechSynthesis.cancel(); } catch (e) {} } if (i >= 0) state.textContent = (i + 1) + ' of ' + items.length + ' \u00b7 paused'; }
        function speak(k) {
          speaking = true; orb.classList.add('wbf-talk'); show(k);
          var text = items[i].t + '. ' + clip(items[i].p || '', 220), done = function () { if (speaking) { if (i + 1 < items.length) speak(i + 1); else { stop(); state.textContent = 'That is everything'; } } };
          if (w.speechSynthesis && w.SpeechSynthesisUtterance && O.music !== false) {      // the browser's own voice; nothing leaves the computer
            try { var u = new w.SpeechSynthesisUtterance(text); u.rate = 1.02; u.onend = done; u.onerror = function () { timer = setTimeout(done, 3500); }; w.speechSynthesis.cancel(); w.speechSynthesis.speak(u); return; } catch (e) {}
          }
          timer = setTimeout(done, 1800 + text.length * 45);
        }
        orb.addEventListener('click', function () { if (speaking) stop(); else speak(i < 0 || i + 1 >= items.length ? 0 : i); });
        eraCleanups.push(stop);
        var row = el('div', 'wbf-vrow');
        [['\u2039 Back', function () { var s = speaking; stop(); if (s) speak(i - 1); else show(i - 1); }], ['Next \u203A', function () { var s = speaking; stop(); if (s) speak(i + 1); else show(i + 1); }],
         ['Open this one \u2197', function () { if (i >= 0 && items[i].h) w.location.href = items[i].h; }]].forEach(function (b) { var x = el('button', 'wbf-pill'); x.type = 'button'; x.textContent = b[0]; x.addEventListener('click', b[1]); row.appendChild(x); });
        row.appendChild(humanToggle('Show me the page', 'Put the page away', 'wbf-pill'));
        [orb, state, cap, cap2, row].forEach(function (n) { T.top.appendChild(n); });
        T.top.appendChild(el('div', 'wbf-legacy', 'Original page \u00b7 legacy view'));
        T.foot.innerHTML = 'Spoken by your browser\u2019s built-in voice, if it has one. ' + NOTE30;
      } },

    // Spatial: no page, no scroll. The contents hang in the room as panes of glass.
    { id: 'spatial', name: 'Spatial panes', fits: ['shop', 'app', 'media'], pageoff: true,
      title: function () { return PAGE.site + ' \u00b7 room'; },
      css: function () {
        return 'html{background:#b9c4d4 linear-gradient(#dfe7f1 0%,#c2ccdb 46%,#8e98aa 46.2%,#b4bccb 100%);background-attachment:fixed;background-color:#b9c4d4}' + LEGACY30 +
          'body{max-width:none;padding:0 20px 120px}html[data-wbf-human] body{max-width:760px;background:rgba(255,255,255,.55);border-radius:28px;padding:20px 28px 120px;margin-top:20px}' +
          '.wbf-top{perspective:1400px;padding:34px 0 0}.wbf-room{display:flex;justify-content:center;align-items:center;gap:22px;min-height:66vh;transform-style:preserve-3d;transition:transform .25s ease-out}' +
          '.wbf-pane{flex:0 1 270px;min-width:0;background:rgba(255,255,255,.42);backdrop-filter:blur(26px) saturate(1.4);border:1px solid rgba(255,255,255,.75);border-radius:30px;padding:22px 22px 18px;box-shadow:0 40px 60px -20px rgba(30,40,70,.45),inset 0 1px 0 rgba(255,255,255,.9);font:15px/1.5 ' + SOFT + ';color:#2a3040;transition:transform .35s,opacity .35s;cursor:pointer}' +
          '.wbf-pane b{display:block;font:600 19px/1.22 ' + SOFT + ';letter-spacing:-.3px;margin-bottom:8px;color:#161b28}.wbf-pane small{display:block;font:600 10px ' + SOFT + ';letter-spacing:2px;text-transform:uppercase;color:#5d667a;margin-bottom:10px}' +
          '.wbf-pane a:link,.wbf-pane a:visited{display:inline-block;margin-top:12px;font:600 12px ' + SOFT + ';color:#1d4ed8}' +
          '.wbf-pane.wbf-l{transform:rotateY(32deg) translateZ(-120px);opacity:.86}.wbf-pane.wbf-r{transform:rotateY(-32deg) translateZ(-120px);opacity:.86}.wbf-pane.wbf-c{transform:translateZ(40px);flex-basis:330px}' +
          '.wbf-dock{display:flex;justify-content:center;gap:10px;margin:8px auto 0;background:rgba(255,255,255,.38);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.7);border-radius:999px;padding:8px;width:max-content;max-width:100%;flex-wrap:wrap}' +
          '.wbf-dock .wbf-pill{background:rgba(255,255,255,.6);border-color:rgba(255,255,255,.9);color:#161b28}.wbf-eye{width:9px;height:9px;border-radius:50%;background:#161b28;opacity:.5;margin:18px auto 0}' +
          '.wbf-foot{color:#4d566a}.wbf-legacy{color:#4d566a;border-top-color:#8d97aa}';
      },
      build: function (T) {
        var items = items30(), at = 0, room = el('div', 'wbf-room');
        function pane(it, cls, label) {
          var p = el('div', 'wbf-pane ' + cls), s = el('small'), b = el('b'), t = el('span');
          s.textContent = label; b.textContent = clip(it.t, 80); t.textContent = clip(it.p || '', cls === 'wbf-c' ? 260 : 110);
          p.appendChild(s); p.appendChild(b); p.appendChild(t);
          if (it.h && cls === 'wbf-c') { var a = el('a'); a.href = it.h; a.textContent = 'Step in \u2197'; p.appendChild(doc.createElement('br')); p.appendChild(a); }
          return p;
        }
        function draw() {
          room.textContent = '';
          var n = items.length, L = items[(at - 1 + n) % n], C = items[at], R = items[(at + 1) % n];
          if (n > 2 && !narrow) { var l = pane(L, 'wbf-l', 'To your left'); l.addEventListener('click', function () { at = (at - 1 + n) % n; draw(); }); room.appendChild(l); }
          room.appendChild(pane(C, 'wbf-c', PAGE.site + ' \u00b7 ' + (at + 1) + ' of ' + n));
          if (n > 1 && !narrow) { var r = pane(R, 'wbf-r', 'To your right'); r.addEventListener('click', function () { at = (at + 1) % n; draw(); }); room.appendChild(r); }
        }
        draw();
        function look(e) { if (calm) return; var x = (e.clientX / w.innerWidth - 0.5), y = (e.clientY / w.innerHeight - 0.5); room.style.setProperty('transform', 'rotateY(' + (x * 7).toFixed(2) + 'deg) rotateX(' + (-y * 5).toFixed(2) + 'deg)', 'important'); }
        doc.addEventListener('mousemove', look); eraCleanups.push(function () { doc.removeEventListener('mousemove', look); });
        T.top.appendChild(room);
        var dock = el('div', 'wbf-dock');
        [['\u2039 Turn left', -1], ['Turn right \u203A', 1]].forEach(function (b) { var x = el('button', 'wbf-pill'); x.type = 'button'; x.textContent = b[0]; x.addEventListener('click', function () { at = (at + b[1] + items.length) % items.length; draw(); }); dock.appendChild(x); });
        dock.appendChild(humanToggle('Flatten into a page', 'Back to the room', 'wbf-pill'));
        T.top.appendChild(dock);
        T.top.appendChild(el('div', 'wbf-eye'));
        T.top.appendChild(el('div', 'wbf-legacy', 'Original page \u00b7 flat view'));
        T.foot.innerHTML = 'Move the pointer to look around. ' + NOTE30;
      } }
  ]
});

// ===== 67-era-2040.js =====
// ---- 2040: a guess. Pages are written for software; people are told what happened. -------------------
// Four ways of being told. All of them put the page away; each will show it to you if you ask.

var MONO = '"IBM Plex Mono","JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
var PLAIN = '"IBM Plex Sans",Inter,-apple-system,"Segoe UI",sans-serif';
// The page, when a person insists on seeing it: plain text, like 1985, for a different reason.
function legacy40(bg, ink, dim, rule) {
  return 'html{background:' + bg + '}body{background:' + bg + ';color:' + ink + ';font-family:' + MONO + ';font-size:12px;line-height:1.55;max-width:720px;padding:56px 20px 130px}' +
    'h1,h2,h3,h4,h5,h6{font-size:12px;font-weight:700;margin:14px 0 0}h1::before,h2::before,h3::before{content:"# ";color:' + dim + '}' +
    'a:link,a:visited,a:link *,a:visited *{color:' + ink + ';text-decoration:underline;text-decoration-color:' + dim + ';text-underline-offset:3px}' +
    'img,svg,iframe,video,canvas:not(.wbf-sprite){display:none}' +
    'button,input,select,textarea{background:' + bg + ';color:' + ink + ';border:1px solid ' + ink + ';font:inherit;padding:2px 8px}' +
    'table{border:0}td,th{border-bottom:1px solid ' + rule + '}hr{border:0;border-top:1px solid ' + rule + ';height:0;margin:14px 0}ul,ol{list-style:none;padding-left:2ch}li::before{content:"- ";color:' + dim + '}' +
    '.wbf-legacy{margin:34px 0 6px;color:' + dim + ';letter-spacing:1px;text-transform:uppercase;font-size:11px}html:not([data-wbf-human]) .wbf-legacy{display:none}' +
    '.wbf-foot{margin-top:40px;color:' + dim + ';font-size:11px;border-top:1px solid ' + rule + ';padding-top:12px}';
}
function kindWords() { return PAGE.links > 150 ? 'index page (many links, little prose)' : PAGE.words > 1500 ? 'long document' : PAGE.forms > 1 ? 'form or application' : 'short page'; }
function date2040() { return NOWD.toISOString().slice(0, 10).replace(/^\d{4}/, '2040'); }
var NOTE40 = 'A guess, built by rule from this page\u2019s own headings, links and buttons. No AI was used.';

era({
  id: 'agent', year: 2040, label: '2040', name: 'The agent web', tune: 'ambient', noembed: true, future: true, pageoff: true,
  styles: [
    // The receipt: your agent went, did the reading, and hands you a slip.
    { id: 'receipt', name: 'Agent receipt', fits: ['shop', 'corporate', 'app', 'general'],
      title: function () { return PAGE.host + ' \u00b7 read by your agent'; },
      css: function () {
        return legacy40('#f7f6f1', '#3b3a36', '#a8a59a', '#dcd9cd') +
          '.wbf-receipt{font-family:' + PLAIN + ';background:#fff;border:1px solid #1d1c1a;padding:26px 28px;box-shadow:6px 6px 0 #1d1c1a;color:#1d1c1a}' +
          '.wbf-receipt h6{font:600 11px ' + MONO + ';letter-spacing:2px;text-transform:uppercase;color:#8a877c;margin:0 0 10px}' +
          '.wbf-receipt p{font-size:22px;line-height:1.3;font-weight:500;margin:0 0 14px;letter-spacing:-.3px}' +
          '.wbf-receipt ul{list-style:none;margin:0 0 16px;padding:0;font-size:14px;color:#4c4a44}.wbf-receipt li{margin:4px 0}.wbf-receipt li::before{content:"\\2713  ";color:#1d1c1a}' +
          '.wbf-acts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}' +
          '.wbf-acts a:link,.wbf-acts a:visited,.wbf-acts button{background:#1d1c1a;color:#f7f6f1;text-decoration:none;border:1px solid #1d1c1a;padding:8px 14px;font:500 13px ' + PLAIN + ';cursor:pointer}.wbf-acts .wbf-alt{background:#fff;color:#1d1c1a}' +
          '.wbf-man{margin:34px 0 0;border-collapse:collapse;width:100%;border:0}.wbf-man td{border:0;border-bottom:1px solid #dcd9cd;padding:5px 0;vertical-align:top}.wbf-man td:first-child{color:#8a877c;width:13ch;white-space:nowrap}' +
          '.wbf-man ol{margin:0;padding:0;list-style:none}.wbf-man li::before{content:none}';
      },
      build: function (T) {
        var r = el('div', 'wbf-receipt', '<h6>Agent receipt \u00b7 ' + esc(PAGE.host) + '</h6><p>Your agent visited ' + esc(PAGE.site) + ' so you didn\u2019t have to.</p>' +
          '<ul><li>Read ' + num(PAGE.words) + ' words and followed none of ' + num(PAGE.links) + ' links</li><li>Skipped ' + num(PAGE.imgs) + ' images, every animation and the layout</li>' +
          '<li>Found ' + (PAGE.actions.length || 'no') + ' thing' + (PAGE.actions.length === 1 ? '' : 's') + ' you can do here</li></ul><div class="wbf-acts"></div>');
        var acts = r.querySelector('.wbf-acts');
        PAGE.actions.forEach(function (a) { var b = el(a.h ? 'a' : 'button'); if (a.h) b.href = a.h; else b.type = 'button'; b.textContent = a.t; acts.appendChild(b); });
        acts.appendChild(humanToggle('Show me the page myself', 'Hide the human view', 'wbf-alt'));
        T.top.appendChild(r);
        var man = el('table', 'wbf-man');
        function rowOf(k, v) { var tr = el('tr'), a = el('td'), b = el('td'); a.textContent = k; if (typeof v === 'string') b.textContent = v; else b.appendChild(v); tr.appendChild(a); tr.appendChild(b); man.appendChild(tr); }
        rowOf('site', PAGE.host); rowOf('title', clip(PAGE.title, 90)); rowOf('kind', kindWords()); rowOf('retrieved', date2040());
        rowOf('content', num(PAGE.words) + ' words \u00b7 ' + num(PAGE.links) + ' links \u00b7 ' + num(PAGE.imgs) + ' images \u00b7 ' + PAGE.forms + ' forms');
        if (PAGE.heads.length) {
          var ol = el('ol');
          PAGE.heads.forEach(function (h, i) { var li = el('li'), a = el(h.h ? 'a' : 'span'); if (h.h) a.href = h.h; a.textContent = h.t; li.appendChild(doc.createTextNode(two(i + 1) + '  ')); li.appendChild(a); ol.appendChild(li); });
          rowOf('headings', ol);
        }
        if (PAGE.nav.length) rowOf('sections', PAGE.nav.map(function (n) { return n.t; }).join(' \u00b7 '));
        rowOf('actions', PAGE.actions.length ? PAGE.actions.map(function (a) { return a.t.toLowerCase(); }).join(' \u00b7 ') : 'none found');
        rowOf('for humans', 'on request');
        T.top.appendChild(man);
        T.top.appendChild(el('div', 'wbf-legacy', 'Human view \u00b7 rendered on request'));
        T.foot.innerHTML = 'In 1985 the page was plain text because the wire was slow. In 2040 it is plain text because the reader is a machine.<br>' + NOTE40;
      } },

    // The log: your agent and the site's agent settled it between themselves. Here is the transcript.
    { id: 'log', name: 'Agent-to-agent log', fits: ['news', 'social', 'media', 'general'],
      title: function () { return 'session ' + (hash(PAGE.host) % 0xffff).toString(16) + ' \u00b7 ' + PAGE.host; },
      css: function () {
        return legacy40('#0e1512', '#b6c9bf', '#5c7468', '#22302a') +
          '.wbf-log2{font:13px/1.7 ' + MONO + ';color:#b6c9bf}.wbf-ln{display:grid;grid-template-columns:8ch 7ch 1fr;gap:1ch;opacity:0;transition:opacity .3s}.wbf-ln.wbf-in{opacity:1}' +
          '.wbf-ln time{color:#5c7468}.wbf-ln i{font-style:normal;color:#7fd6a8}.wbf-ln.wbf-them i{color:#e0b46a}.wbf-ln.wbf-sys i{color:#5c7468}.wbf-ln.wbf-sys span{color:#5c7468}' +
          '.wbf-ln b{color:#eaf5ee;font-weight:600}.wbf-ln s{color:#c9766a;text-decoration:line-through}.wbf-ln a:link,.wbf-ln a:visited{color:#eaf5ee}' +
          '.wbf-out{margin:26px 0 0;border:1px solid #7fd6a8;padding:16px 18px;font:15px/1.5 ' + PLAIN + ';color:#eaf5ee;opacity:0;transition:opacity .5s}.wbf-out.wbf-in{opacity:1}.wbf-out small{display:block;font:11px ' + MONO + ';letter-spacing:2px;text-transform:uppercase;color:#7fd6a8;margin-bottom:6px}' +
          '.wbf-out button{margin-top:12px;background:transparent;color:#7fd6a8;border:1px solid #7fd6a8;font:12px ' + MONO + ';padding:5px 12px;cursor:pointer}';
      },
      build: function (T) {
        var log = el('div', 'wbf-log2'), t = 0, lines = [], heads = PAGE.heads.slice(0, 7);
        function ln(who, cls, html, dt) { t += dt == null ? 40 + hash(html) % 200 : dt; lines.push({ who: who, cls: cls, html: html, t: t }); }
        var you = 'yours', them = PAGE.host.split('.')[0].slice(0, 6) || 'site';
        ln('\u2014', 'wbf-sys', 'session opened \u00b7 ' + date2040() + ' \u00b7 no human present on either side', 0);
        ln(you, '', 'HELLO ' + esc(PAGE.host) + '. I act for one reader. I want what is new, without the furniture.');
        ln(them, 'wbf-them', 'HELLO. I act for <b>' + esc(PAGE.site) + '</b>. I hold ' + num(PAGE.words) + ' words, ' + num(PAGE.links) + ' links, ' + num(PAGE.imgs) + ' images.');
        ln(them, 'wbf-them', 'OFFER layout, images, ' + (PAGE.forms ? PAGE.forms + ' sign-up form' + (PAGE.forms === 1 ? '' : 's') + ', ' : '') + 'recommendations.');
        ln(you, '', 'DECLINE <s>layout</s> <s>images</s> <s>recommendations</s>' + (PAGE.forms ? ' <s>forms</s>' : '') + '. REQUEST headings with one sentence each.');
        heads.forEach(function (h, i) {
          ln(them, 'wbf-them', 'ITEM ' + two(i + 1) + ' <b>' + esc(clip(h.t, 90)) + '</b>');
          if (i % 3 === 1) ln(you, '', 'SKIP ' + two(i + 1) + ' \u00b7 my reader has seen this elsewhere');
          else if (h.h) ln(you, '', 'KEEP ' + two(i + 1) + ' \u00b7 <a href="' + esc(h.h) + '">source</a>');
          else ln(you, '', 'KEEP ' + two(i + 1));
        });
        if (PAGE.actions.length) { ln(them, 'wbf-them', 'ACTIONS ' + esc(PAGE.actions.map(function (a) { return a.t.toLowerCase(); }).slice(0, 5).join(' \u00b7 '))); ln(you, '', 'NOTED. I do not act without asking my reader.'); }
        ln(them, 'wbf-them', 'TERMS attribution required. ACCEPT?');
        ln(you, '', 'ACCEPT.');
        ln('\u2014', 'wbf-sys', 'session closed \u00b7 ' + (t / 1000).toFixed(2) + ' s \u00b7 a person would have needed about ' + Math.max(1, Math.round(PAGE.words / 240)) + ' min');
        lines.forEach(function (l, i) {
          var row = el('div', 'wbf-ln ' + l.cls, '<time>+' + (l.t / 1000).toFixed(3) + '</time><i>' + esc(l.who) + '</i><span>' + l.html + '</span>');
          log.appendChild(row);
          if (calm) row.classList.add('wbf-in'); else { var tm = setTimeout(function () { row.classList.add('wbf-in'); }, 120 + i * 130); eraCleanups.push(function () { clearTimeout(tm); }); }
        });
        T.top.appendChild(log);
        var kept = heads.filter(function (h, i) { return i % 3 !== 1; });
        var out = el('div', 'wbf-out', '<small>Passed to you</small>' + (kept.length ? esc(kept.length + ' of ' + heads.length + ' items were worth your time. The first: \u201c' + clip(kept[0].t, 100) + '\u201d') : 'Nothing here needed you.'));
        out.appendChild(doc.createElement('br')); out.appendChild(humanToggle('Read the page yourself', 'Leave it to the agents'));
        var tm2 = setTimeout(function () { out.classList.add('wbf-in'); }, calm ? 0 : 300 + lines.length * 130); eraCleanups.push(function () { clearTimeout(tm2); });
        T.top.appendChild(out);
        T.top.appendChild(el('div', 'wbf-legacy', 'Human view \u00b7 rendered on request'));
        T.foot.innerHTML = 'The transcript is made up; the counts and headings are this page\u2019s own. ' + NOTE40;
      } },

    // The manifest: the page is published as data. This is all of it, and it was never meant for eyes.
    { id: 'manifest', name: 'Machine-readable page', fits: ['code', 'reference'],
      title: function () { return PAGE.host + '/index.agent.json'; },
      css: function () {
        return legacy40('#fbfbfa', '#33312c', '#9a978c', '#e4e2da') +
          '.wbf-jbar{display:flex;justify-content:space-between;align-items:center;font:12px ' + MONO + ';color:#9a978c;border-bottom:1px solid #e4e2da;padding-bottom:8px;margin-bottom:12px}' +
          '.wbf-jbar button{background:#33312c;color:#fbfbfa;border:0;font:12px ' + MONO + ';padding:5px 12px;cursor:pointer}' +
          '.wbf-json{font:13px/1.6 ' + MONO + ';color:#33312c;white-space:pre-wrap;overflow-wrap:anywhere;margin:0;counter-reset:wbfj}' +
          '.wbf-json .wbf-k{color:#8a3ffc}.wbf-json .wbf-s{color:#0f6e3d}.wbf-json .wbf-n{color:#b3541e}.wbf-json .wbf-c{color:#9a978c;font-style:italic}.wbf-json a:link,.wbf-json a:visited{color:#0f6e3d}';
      },
      build: function (T) {
        var bar2 = el('div', 'wbf-jbar', '<span>GET /index.agent.json \u00b7 200 \u00b7 schema web/2040 \u00b7 ' + num(PAGE.words * 6) + ' bytes of prose not sent</span>');
        bar2.appendChild(humanToggle('Render for a person', 'Back to the data'));
        T.top.appendChild(bar2);
        function s(v) { return '<span class="wbf-s">"' + esc(String(v)).replace(/\\/g, '\\\\') + '"</span>'; }
        function k(v) { return '<span class="wbf-k">"' + v + '"</span>'; }
        function n(v) { return '<span class="wbf-n">' + v + '</span>'; }
        var L = [];
        L.push('{');
        L.push('  ' + k('publisher') + ': ' + s(PAGE.site) + ',');
        L.push('  ' + k('origin') + ': ' + s(PAGE.host) + ',');
        L.push('  ' + k('title') + ': ' + s(clip(PAGE.title, 100)) + ',');
        L.push('  ' + k('kind') + ': ' + s(PAGE.kind) + ',   <span class="wbf-c">// ' + esc(kindWords()) + '</span>');
        L.push('  ' + k('retrieved') + ': ' + s(date2040()) + ',');
        L.push('  ' + k('audience') + ': ' + s('agents') + ',   <span class="wbf-c">// people: on request</span>');
        L.push('  ' + k('weight') + ': { ' + k('words') + ': ' + n(PAGE.words) + ', ' + k('links') + ': ' + n(PAGE.links) + ', ' + k('images') + ': ' + n(PAGE.imgs) + ', ' + k('forms') + ': ' + n(PAGE.forms) + ' },');
        L.push('  ' + k('claims') + ': [');
        PAGE.heads.slice(0, 12).forEach(function (h, i, a) {
          L.push('    { ' + k('id') + ': ' + n(i + 1) + ', ' + k('text') + ': ' + s(clip(h.t, 110)) + (h.h ? ', ' + k('src') + ': <a href="' + esc(h.h) + '">' + s(clip(h.h.replace(/^https?:\/\//, ''), 48)) + '</a>' : '') + ' }' + (i < a.length - 1 ? ',' : ''));
        });
        L.push('  ],');
        L.push('  ' + k('sections') + ': [' + PAGE.nav.slice(0, 10).map(function (x) { return s(x.t); }).join(', ') + '],');
        L.push('  ' + k('actions') + ': [' + PAGE.actions.slice(0, 6).map(function (x) { return s(x.t.toLowerCase()); }).join(', ') + '],');
        L.push('  ' + k('presentation') + ': <span class="wbf-n">null</span>   <span class="wbf-c">// colours, type and layout were not published</span>');
        L.push('}');
        T.top.appendChild(el('pre', 'wbf-json', L.join('\n')));
        T.top.appendChild(el('div', 'wbf-legacy', 'Human view \u00b7 rendered on request'));
        T.foot.innerHTML = 'View-source used to be how you learned how a page was made. Here the source is the page. ' + NOTE40;
      } },

    // The quiet one: almost nothing reaches you at all. One line, if it matters.
    { id: 'quiet', name: 'One-line notice', fits: ['personal', 'general'],
      title: function () { return '\u00b7'; },
      css: function () {
        return legacy40('#eceae4', '#3b3a36', '#a09d92', '#d9d6cc') +
          'html:not([data-wbf-human]) body{padding-top:0}.wbf-still{min-height:calc(100vh - 140px);display:flex;flex-direction:column;justify-content:center;align-items:flex-start;max-width:520px;margin:0 auto}html[data-wbf-human] .wbf-still{min-height:0;margin:0 0 20px}' +
          '.wbf-note{background:#fff;border-radius:18px;padding:16px 20px;box-shadow:0 12px 40px rgba(60,55,40,.14);font:15px/1.45 ' + PLAIN + ';color:#1d1c1a;animation:wbfPulse 6s ease-in-out infinite}' +
          '.wbf-note small{display:flex;justify-content:space-between;gap:30px;font:11px ' + MONO + ';color:#a09d92;margin-bottom:6px}.wbf-note a:link,.wbf-note a:visited{color:#1d1c1a;text-decoration:none;font-weight:600}' +
          '.wbf-rest{font:13px/1.6 ' + PLAIN + ';color:#8a877c;margin:18px 4px 0}.wbf-rest button{background:none;border:0;border-bottom:1px solid #a09d92;color:#8a877c;font:13px ' + PLAIN + ';padding:0;cursor:pointer;margin-left:4px}';
      },
      build: function (T) {
        var top = PAGE.heads[0] || { t: PAGE.title, h: '' }, still = el('div', 'wbf-still'), d = new Date();
        var note = el('div', 'wbf-note', '<small><span>' + esc(PAGE.site) + '</span><span>' + two(d.getHours()) + ':' + two(d.getMinutes()) + '</span></small>');
        var a = el(top.h ? 'a' : 'span'); if (top.h) a.href = top.h; a.textContent = clip(top.t, 120); note.appendChild(a);
        still.appendChild(note);
        var rest = el('div', 'wbf-rest', 'Your agent read the other ' + num(Math.max(0, PAGE.heads.length - 1)) + ' item' + (PAGE.heads.length === 2 ? '' : 's') + ' and ' + num(PAGE.words) + ' words here and decided none of it needed you today.');
        rest.appendChild(humanToggle('Look anyway', 'Stop looking'));
        still.appendChild(rest); T.top.appendChild(still);
        T.top.appendChild(el('div', 'wbf-legacy', 'Human view \u00b7 rendered on request'));
        T.foot.innerHTML = 'Which item is \u201cthe one that matters\u201d is simply the first heading on the page. ' + NOTE40;
      } }
  ]
});

// ===== 68-era-2126.js =====
// ---- 2126: a guess a century out. There is no page, no site, and probably no screen. -----------------
// What a publisher has to say reaches you some other way: as something overhead, something you find
// you already know, the weather of a place, or a single mark. A 2026 screen can only draw a picture
// of that, so each form here is a picture, made by rule from this page's own headings. No AI is used.
// The page itself is put away; "as words" brings it back.

function seeded(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function wrapLines(g, text, maxW) {
  var words = String(text).split(/\s+/), lines = [], line = '';
  words.forEach(function (wd) { var test = line ? line + ' ' + wd : wd; if (g.measureText(test).width > maxW && line) { lines.push(line); line = wd; } else line = test; });
  if (line) lines.push(line);
  return lines;
}
function afterCss(bg, ink, dim) {
  return 'html,body{background:' + bg + ';color:' + ink + '}' +
    'body{font-family:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;font-size:18px;line-height:1.6;max-width:640px;padding:70px 24px 140px}' +
    'h1,h2,h3{font-weight:normal;font-size:24px;margin:1.4em 0 .3em}h4,h5,h6{font-size:18px;font-weight:normal;font-style:italic}' +
    'a:link,a:visited,a:link *,a:visited *{color:' + ink + ';text-decoration:underline;text-decoration-color:' + dim + ';text-underline-offset:3px}' +
    'img,svg,iframe,video,canvas:not(.wbf-sprite):not(.wbf-scene){display:none}button,input,select,textarea{background:transparent;color:' + ink + ';border:1px solid ' + dim + ';font:inherit;font-size:15px;padding:2px 10px}' +
    'table{border:0}td,th{border-bottom:1px solid ' + dim + '}hr{border:0;border-top:1px solid ' + dim + ';height:0;margin:1.4em 0}' +
    'html[data-wbf-human] .wbf-layer canvas,html[data-wbf-human] .wbf-tip,html[data-wbf-human] .wbf-said{display:none}html[data-wbf-human] .wbf-layer{pointer-events:none;position:fixed}' +
    '.wbf-layer{z-index:5;overflow:hidden;background:' + bg + '}html[data-wbf-human] .wbf-layer{background:transparent}.wbf-layer canvas{display:block;width:100%;height:100%;cursor:crosshair}' +
    '.wbf-said{position:absolute;left:28px;bottom:78px;max-width:min(520px,calc(100% - 56px));font:italic 17px/1.5 "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;color:' + ink + ';pointer-events:none;text-shadow:0 0 12px ' + bg + ',0 0 4px ' + bg + '}' +
    '.wbf-said small{display:block;font:11px/1.5 ui-monospace,Menlo,Consolas,monospace;font-style:normal;letter-spacing:2px;text-transform:uppercase;color:' + dim + ';margin-bottom:8px}' +
    '.wbf-words{position:absolute;right:28px;top:24px;pointer-events:auto;background:transparent;color:' + dim + ';border:1px solid ' + dim + ';border-radius:999px;font:11px ui-monospace,Menlo,Consolas,monospace;letter-spacing:2px;text-transform:uppercase;padding:7px 16px;cursor:pointer}.wbf-words:hover{color:' + ink + ';border-color:' + ink + '}' +
    '.wbf-tip{position:absolute;max-width:300px;font:15px/1.4 "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;color:' + ink + ';pointer-events:none;opacity:0;transition:opacity .25s;text-shadow:0 0 10px ' + bg + ',0 0 3px ' + bg + '}.wbf-tip.wbf-in{opacity:1}.wbf-tip small{display:block;font-size:12px;color:' + dim + ';margin-top:3px}' +
    '.wbf-foot{font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;color:' + dim + ';margin-top:60px}';
}
// Sets up the full-window drawing: canvas, the line of explanation, the hover label, the way back
// to words. `scene(g, W, H, t, mouse, items)` draws one frame and returns the item under the pointer.
function afterScene(said, scene, onClick) {
  var items = (PAGE.heads.length ? PAGE.heads : [{ t: PAGE.title, h: '', p: '' }]).slice(0, 36);
  var layer = el('div', 'wbf-keep wbf-layer'), cv = el('canvas', 'wbf-scene'), g = cv.getContext('2d');
  var tip = el('div', 'wbf-tip'), cap = el('div', 'wbf-said', '<small>2126 \u00b7 ' + esc(PAGE.site) + '</small>');
  cap.appendChild(doc.createTextNode(said));
  layer.appendChild(cv); layer.appendChild(tip); layer.appendChild(cap);
  layer.appendChild(humanToggle('As words', 'Put the words away', 'wbf-words'));
  doc.body.appendChild(layer);
  var W = 0, H = 0, dpr = Math.min(2, w.devicePixelRatio || 1), mouse = { x: -999, y: -999 }, hover = null, raf = 0, t0 = Date.now(), stopped = false;
  function size() { W = layer.clientWidth || w.innerWidth; H = layer.clientHeight || w.innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function frame() {
    if (stopped) return;
    if (!root.hasAttribute('data-wbf-human')) {
      hover = scene(g, W, H, calm ? 20000 : Date.now() - t0, mouse, items) || null;
      if (hover && hover.item) {
        tip.textContent = clip(hover.item.t, 140);
        if (hover.item.p) tip.appendChild(el('small', '', esc(clip(hover.item.p, 150))));
        tip.style.left = Math.max(12, Math.min(W - 312, hover.x + 16)) + 'px'; tip.style.top = Math.max(12, Math.min(H - 150, hover.y + 12)) + 'px';
        tip.classList.add('wbf-in'); cv.style.cursor = hover.item.h ? 'pointer' : 'crosshair';
      } else { tip.classList.remove('wbf-in'); cv.style.cursor = 'crosshair'; }
    }
    raf = calm ? 0 : w.requestAnimationFrame(frame);
  }
  function move(e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; if (calm) frame(); }
  function click() { if (onClick && onClick(hover, items) === true) return; if (hover && hover.item && hover.item.h) w.location.href = hover.item.h; }
  cv.addEventListener('mousemove', move); cv.addEventListener('mouseleave', function () { mouse.x = mouse.y = -999; if (calm) frame(); }); cv.addEventListener('click', click);
  w.addEventListener('resize', size);
  eraCleanups.push(function () { stopped = true; if (raf) w.cancelAnimationFrame(raf); w.removeEventListener('resize', size); });
  size(); frame();
  return { items: items, layer: layer };
}
var NOTE2126 = 'A guess at 2126, drawn by rule from this page\u2019s own headings. No AI was used.';

era({
  id: 'after', year: 2126, label: '2126', name: 'After the page', tune: 'ambient', noembed: true, future: true, pageoff: true,
  title: function () { return PAGE.site; },
  styles: [
    // Overhead. Each thing the page says is a star; the order it says them in is the line between.
    { id: 'sky', name: 'Overhead', fits: ['news', 'reference', 'code', 'general'],
      css: function () { return afterCss('#05060f', '#e8e6ff', '#6f6c96'); },
      build: function (T) {
        var rnd = seeded(hash(host + 'sky')), dust = [], pts = null;
        for (var i = 0; i < 420; i++) dust.push([rnd(), rnd(), 0.3 + rnd() * 1.1, rnd() * 6.28, 0.4 + rnd()]);
        afterScene('There is nothing to open. What ' + PAGE.site + ' knows is overhead tonight, in the order it was said. Look toward a point and you have it.', function (g, W, H, t, m, items) {
          if (!pts) { var r2 = seeded(hash(host + 'stars')); pts = items.map(function (it, k) { var a = k / items.length * 6.28 * 1.6 + r2() * 0.9, d = 0.16 + 0.3 * Math.sqrt((k + 1) / items.length) + r2() * 0.1; return { a: a, d: d, r: 1.6 + Math.min(3.4, (it.p || '').length / 60) + r2() }; }); }
          var bg = g.createRadialGradient(W * 0.5, H * 1.1, 0, W * 0.5, H * 1.1, H * 1.3);
          bg.addColorStop(0, 'hsl(' + PAGE.hue + ',55%,16%)'); bg.addColorStop(0.5, '#0a0b1e'); bg.addColorStop(1, '#05060f');
          g.fillStyle = bg; g.fillRect(0, 0, W, H);
          var rot = t * 0.000012, cx = W * 0.5, cy = H * 0.52, S = Math.min(W, H * 1.25);
          dust.forEach(function (d) {
            var a = Math.atan2(d[1] - 0.5, d[0] - 0.5) + rot * d[4], rr = Math.hypot(d[0] - 0.5, d[1] - 0.5) * Math.max(W, H) * 1.3;
            g.globalAlpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.001 * d[4] + d[3])); g.fillStyle = '#cfd4ff';
            g.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, d[2], d[2]);
          });
          var P = pts.map(function (p) { return { x: cx + Math.cos(p.a + rot) * p.d * S, y: cy + Math.sin(p.a + rot) * p.d * S * 0.8, r: p.r }; });
          g.globalAlpha = 0.22; g.strokeStyle = '#aab0ff'; g.lineWidth = 0.7; g.beginPath();
          P.forEach(function (p, k) { if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }); g.stroke();
          var hit = null, best = 30;
          P.forEach(function (p, k) { var d = Math.hypot(p.x - m.x, p.y - m.y); if (d < best) { best = d; hit = k; } });
          P.forEach(function (p, k) {
            var tw = 0.75 + 0.25 * Math.sin(t * 0.002 + k * 1.7), on = k === hit;
            var halo = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * (on ? 9 : 5));
            halo.addColorStop(0, 'rgba(235,236,255,' + (on ? 0.95 : 0.55 * tw) + ')'); halo.addColorStop(0.25, 'hsla(' + ((PAGE.hue + 200) % 360) + ',90%,80%,' + (on ? 0.45 : 0.18) + ')'); halo.addColorStop(1, 'rgba(0,0,0,0)');
            g.globalAlpha = 1; g.fillStyle = halo; g.beginPath(); g.arc(p.x, p.y, p.r * (on ? 9 : 5), 0, 6.29); g.fill();
            g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, p.r * 0.55, 0, 6.29); g.fill();
            if (k === 0) { g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = 0.6; g.beginPath(); g.arc(p.x, p.y, p.r * 3.2, 0, 6.29); g.stroke(); }
          });
          g.globalAlpha = 1;
          return hit == null ? null : { item: items[hit], x: P[hit].x, y: P[hit].y };
        });
        T.foot.innerHTML = 'The ringed point is where the page began. ' + NOTE2126;
      } },

    // Remembered. Nobody sends you anything. One at a time, you find you already know it.
    { id: 'recall', name: 'Remembered', fits: ['personal', 'social', 'media', 'general'],
      css: function () { return afterCss('#120d0a', '#f3e6d4', '#8c7560'); },
      build: function (T) {
        var at = 0, since = 0, last = 0, seen = 0, HOLD = 5200;
        afterScene('Nothing arrives. Nobody published this to you and you did not go looking. You find, one thing at a time, that you already know it.', function (g, W, H, t, m, items) {
          if (!last) last = t;
          since += t - last; last = t;
          if (since > HOLD) { since = 0; at = (at + 1) % items.length; seen++; }
          var breath = 0.5 + 0.5 * Math.sin(t * 0.0006);
          g.fillStyle = '#120d0a'; g.fillRect(0, 0, W, H);
          var glow = g.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.max(W, H) * 0.6);
          glow.addColorStop(0, 'hsla(' + ((PAGE.hue % 60) + 15) + ',60%,' + (20 + breath * 6) + '%,1)'); glow.addColorStop(1, 'rgba(18,13,10,0)');
          g.fillStyle = glow; g.fillRect(0, 0, W, H);
          g.textAlign = 'center'; g.textBaseline = 'middle';
          var serif = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
          for (var back = 3; back >= 1; back--) {                      // what you remembered a moment ago, going
            var it = items[(at - back + items.length * 4) % items.length];
            if (items.length <= back || seen < back) continue;
            var drift = back + since / HOLD, y = H * 0.2 - (drift - 1) * H * 0.07;
            g.globalAlpha = Math.max(0, 0.3 - drift * 0.085); g.fillStyle = '#f3e6d4'; g.font = 'italic ' + Math.max(12, 20 - drift * 3) + 'px ' + serif;
            g.fillText(clip(it.t, 70), W / 2, y);
          }
          var p = since / HOLD, a = calm ? 1 : Math.min(1, p * 4, (1 - p) * 5);
          var size = Math.max(22, Math.min(46, W / 22));
          g.font = size + 'px ' + serif;
          var lines = wrapLines(g, items[at].t, Math.min(W - 80, 760)).slice(0, 4), y0 = H * 0.46 - (lines.length - 1) * size * 0.62;
          g.globalAlpha = a * 0.6; g.fillStyle = '#8c7560'; g.font = '11px ui-monospace,Menlo,Consolas,monospace';
          g.fillText('Y O U   R E M E M B E R', W / 2, y0 - size * 1.3);
          g.globalAlpha = a; g.fillStyle = '#f3e6d4'; g.font = size + 'px ' + serif;
          lines.forEach(function (ln, k) { g.fillText(ln, W / 2, y0 + k * size * 1.24); });
          if (items[at].p) {
            g.globalAlpha = a * 0.62; g.font = 'italic ' + Math.max(14, size * 0.42) + 'px ' + serif;
            wrapLines(g, clip(items[at].p, 180), Math.min(W - 100, 620)).slice(0, 3).forEach(function (ln, k) { g.fillText(ln, W / 2, y0 + lines.length * size * 1.24 + 14 + k * size * 0.62); });
          }
          g.globalAlpha = 0.35; g.fillStyle = '#8c7560';
          items.forEach(function (x, k) { g.beginPath(); g.arc(W / 2 + (k - (items.length - 1) / 2) * 10, H * 0.46 + Math.min(H * 0.3, 240), k === at ? 2.4 : 1.2, 0, 6.29); g.fill(); });
          g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
          return null;
        }, function () { since = HOLD + 1; return true; });
        T.foot.innerHTML = 'Click anywhere for the next memory. ' + NOTE2126;
      } },

    // Weather. The publisher is a place, and what it has to say today is the weather there.
    { id: 'weather', name: 'Weather', fits: ['shop', 'corporate', 'app', 'general'],
      css: function () { return afterCss('#0e1a24', '#eef4f2', '#7f98a3'); },
      build: function (T) {
        var rainy = Math.min(1, PAGE.links / Math.max(60, PAGE.words) * 3), drops = [], rnd = seeded(hash(host + 'rain'));
        for (var i = 0; i < Math.round(rainy * 260); i++) drops.push([rnd(), rnd(), 0.5 + rnd() * 0.8]);
        var hr = new Date().getHours(), night = hr < 6 || hr >= 20, ridges = null;
        var n = PAGE.heads.length, forecast = PAGE.site + ' today: ' + (n > 14 ? 'a crowded horizon' : n > 5 ? n + ' ridges in view' : 'open country') + ', ' +
          (rainy > 0.66 ? 'steady rain of links' : rainy > 0.3 ? 'light rain of links' : 'dry') + ', ' + (PAGE.words > 2500 ? 'a long day ahead' : PAGE.words > 700 ? 'an ordinary day' : 'over by noon') + '.';
        afterScene(forecast + ' You do not read it. You step outside.', function (g, W, H, t, m, items) {
          if (!ridges) ridges = items.slice(0, 8).map(function (it, k, arr) { var r = seeded(hash(it.t)); return { it: it, base: 0.42 + (k + 1) / (arr.length + 1) * 0.5, amp: 0.05 + r() * 0.07, f1: 1.2 + r() * 2.4, f2: 3 + r() * 5, ph: r() * 6.28, sp: (0.4 + r()) * (k % 2 ? 1 : -1) }; });
          var hue = PAGE.hue, sky = g.createLinearGradient(0, 0, 0, H);
          if (night) { sky.addColorStop(0, '#070b16'); sky.addColorStop(0.7, 'hsl(' + hue + ',35%,16%)'); sky.addColorStop(1, 'hsl(' + ((hue + 30) % 360) + ',40%,24%)'); }
          else { sky.addColorStop(0, 'hsl(' + ((hue + 190) % 360) + ',' + (50 - rainy * 30) + '%,' + (58 - rainy * 18) + '%)'); sky.addColorStop(0.75, 'hsl(' + ((hue + 20) % 360) + ',' + (70 - rainy * 40) + '%,' + (80 - rainy * 14) + '%)'); sky.addColorStop(1, 'hsl(' + hue + ',50%,80%)'); }
          g.fillStyle = sky; g.fillRect(0, 0, W, H);
          var sunR = 22 + Math.min(60, Math.log(PAGE.words + 10) * 6), sx = W * (0.22 + 0.5 * ((hr % 12) / 12)), sy = H * 0.26;
          var sg = g.createRadialGradient(sx, sy, 0, sx, sy, sunR * 4);
          sg.addColorStop(0, night ? 'rgba(240,244,255,.95)' : 'rgba(255,250,225,' + (1 - rainy * 0.5) + ')'); sg.addColorStop(0.25, night ? 'rgba(200,210,255,.18)' : 'rgba(255,235,170,.35)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = sg; g.fillRect(sx - sunR * 4, sy - sunR * 4, sunR * 8, sunR * 8);
          function yOf(r, x) { var u = x / W; return H * (r.base - r.amp * (Math.sin(u * r.f1 * 6.28 + r.ph + t * 0.00004 * r.sp) * 0.65 + Math.sin(u * r.f2 * 6.28 + r.ph * 2.3) * 0.35) - r.amp * 0.3); }
          var hit = null;
          for (var k = ridges.length - 1; k >= 0; k--) { if (m.y >= yOf(ridges[k], m.x) && m.x >= 0) { hit = k; break; } }
          ridges.forEach(function (r, k) {
            var depth = (k + 1) / ridges.length, L = night ? 10 + (1 - depth) * 16 : 62 - depth * 44;
            g.fillStyle = 'hsl(' + ((hue + 150 + k * 8) % 360) + ',' + (18 + depth * 22) + '%,' + (k === hit ? L + 9 : L) + '%)';
            g.beginPath(); g.moveTo(0, H);
            for (var x = 0; x <= W + 8; x += 8) g.lineTo(x, yOf(r, x));
            g.lineTo(W, H); g.closePath(); g.fill();
          });
          g.strokeStyle = night ? 'rgba(190,210,255,.4)' : 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath();
          drops.forEach(function (d) { var x = ((d[0] * W + t * 0.02 * d[2]) % W), y = ((d[1] * H + t * 0.5 * d[2]) % H); g.moveTo(x, y); g.lineTo(x - 2, y + 11 * d[2]); });
          g.stroke();
          return hit == null ? null : { item: ridges[hit].it, x: m.x, y: m.y };
        });
        T.foot.innerHTML = 'Each ridge is one heading; the rain is the page\u2019s links per word; the sun is as large as the page is long. ' + NOTE2126;
      } },

    // The mark. Everything the page says, folded into one sign and handed over whole.
    { id: 'mark', name: 'One mark', fits: ['code', 'app', 'reference', 'general'],
      css: function () { return afterCss('#0b0b0d', '#efe9d8', '#7d776a'); },
      build: function (T) {
        afterScene('The whole of ' + PAGE.site + ' is one mark. It is not read from left to right. Whoever is handed it has all of it at once.', function (g, W, H, t, m, items) {
          var rings = items.slice(0, 11), cx = W / 2, cy = H * 0.47, R0 = Math.min(W, H) * 0.075, step = Math.min((Math.min(W, H) * 0.42 - R0) / rings.length, 34);
          g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, W, H);
          var d = Math.hypot(m.x - cx, m.y - cy), hit = d > R0 && d < R0 + step * rings.length ? Math.floor((d - R0) / step) : null;
          var gold = 'hsl(' + ((PAGE.hue % 50) + 28) + ',55%,68%)';
          g.lineCap = 'round';
          rings.forEach(function (it, k) {
            var r = R0 + step * (k + 0.5), txt = it.t.slice(0, 64), nCh = txt.length, rot = t * 0.00006 * (k % 2 ? 1 : -1) * (1 + 3 / (k + 2)) + k;
            g.globalAlpha = k === hit ? 1 : 0.72; g.strokeStyle = k === hit ? '#fff' : (k % 3 === 0 ? gold : '#efe9d8'); g.fillStyle = g.strokeStyle;
            g.lineWidth = 0.6; g.globalAlpha *= 0.35; g.beginPath(); g.arc(cx, cy, r - step * 0.42, 0, 6.29); g.stroke(); g.globalAlpha = k === hit ? 1 : 0.8;
            for (var c = 0; c < nCh; c++) {
              var code = txt.charCodeAt(c), a = rot + c / nCh * 6.28318, ca = Math.cos(a), sa = Math.sin(a);
              if (code === 32) continue;                                    // a space is a gap in the ring
              var kind = code % 5, len = step * (0.18 + (code % 7) / 7 * 0.5), r1 = r - step * 0.3;
              g.lineWidth = 1 + (code % 3) * 0.6;
              if (kind === 0) { g.beginPath(); g.arc(cx + ca * r, cy + sa * r, 1.6 + (code % 3), 0, 6.29); g.fill(); }
              else if (kind === 1) { g.beginPath(); g.arc(cx, cy, r + step * 0.1, a, a + 5.2 / nCh); g.stroke(); }
              else if (kind === 2) { g.beginPath(); g.moveTo(cx + ca * r1, cy + sa * r1); g.lineTo(cx + ca * (r1 + len), cy + sa * (r1 + len)); g.stroke(); g.beginPath(); g.arc(cx + ca * (r1 + len), cy + sa * (r1 + len), 1.4, 0, 6.29); g.fill(); }
              else { g.beginPath(); g.moveTo(cx + ca * r1, cy + sa * r1); g.lineTo(cx + ca * (r1 + len), cy + sa * (r1 + len)); g.stroke(); }
            }
          });
          g.globalAlpha = 1; g.strokeStyle = gold; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R0 * 0.82, 0, 6.29); g.stroke();
          g.fillStyle = '#efe9d8'; g.font = R0 * 0.95 + 'px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(PAGE.site.charAt(0).toUpperCase(), cx, cy + R0 * 0.04); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
          return hit == null ? null : { item: rings[hit], x: m.x, y: m.y };
        });
        T.foot.innerHTML = 'Each ring is one heading, innermost first; each stroke is one of its letters. ' + NOTE2126;
      } }
  ]
});

// ===== 90-main.js =====
// ---- Start-up, keeping up with the page, and switching off ----------------------------------------
bar = makeBar();

// Pages keep adding content after they load. Re-read new parts with the page's own layout in force:
// our stylesheet is switched off and on again inside one task, so nothing is painted in between.
var rescans = 0, pending = null;
function rescan() {
  pending = null;
  if (rescans++ > 150) return;                          // pages that keep loading as you scroll
  var was = style.disabled;
  style.disabled = true;
  try {
    // let out anything the page has shown since it was noted as hidden
    for (var i = noneList.length - 1; i >= 0; i--) {
      var n = noneList[i];
      n.removeAttribute('data-wbf-none');
      if (!n.isConnected || w.getComputedStyle(n).display === 'none') { if (n.isConnected) n.setAttribute('data-wbf-none', '1'); else noneList.splice(i, 1); }
      else { noneList.splice(i, 1); seenSet.delete(n); }
    }
    scan(doc.body, true);
  } catch (e) {}
  style.disabled = was;
}
if (w.MutationObserver) {
  var mo = new MutationObserver(function (muts) {
    if (pending) return;
    for (var i = 0; i < muts.length; i++) {
      var added = muts[i].addedNodes;
      for (var j = 0; added && j < added.length; j++) {
        var n = added[j];
        if (n.nodeType !== 1 || (n.classList && n.classList.contains('wbf-keep')) || (n.closest && n.closest('.wbf-keep'))) continue;
        pending = setTimeout(rescan, 700);
        return;
      }
    }
  });
  mo.observe(doc.body, { childList: true, subtree: true });
  cleanups.push(function () { mo.disconnect(); if (pending) clearTimeout(pending); });
}
// Late-loading images only know their size once they arrive.
function onLoad(e) { if (e.target && e.target.tagName === 'IMG') frame(e.target); }
doc.addEventListener('load', onLoad, true);
cleanups.push(function () { doc.removeEventListener('load', onLoad, true); });

w[KEY] = {
  eras: ERAS.map(function (E) { return E.id; }),
  era: function () { return (cur && cur.id) || 'starting'; },
  style: function () { return curStyle && curStyle.id; },
  styles: function (id) { return (ERA[id || (cur && cur.id)] || { styles: [] }).styles.map(function (S) { return S.id; }); },
  kind: function () { return PAGE.kind; },
  page: function () { return { kind: PAGE.kind, kind2: PAGE.kind2, scores: PAGE.scores, accent: PAGE.accent, hue: PAGE.hue, dark: PAGE.dark, site: PAGE.site, words: PAGE.words, links: PAGE.links,
    nav: PAGE.nav.map(function (n) { return n.t; }), heads: PAGE.heads.map(function (h) { return h.t; }), actions: PAGE.actions.map(function (a) { return a.t; }) }; },
  setEra: function (id, styleId) { if (ERA[id]) setEra(id, false, styleId); },
  nextStyle: nextStyle,
  off: function () {
    clearEra();
    root.classList.remove('wbf-calm');
    cleanups.forEach(function (f) { try { f(); } catch (e) {} });
    Array.prototype.forEach.call(doc.querySelectorAll('.wbf-keep'), function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
  }
};

function begin(id) {
  if (!w[KEY]) return;                                   // switched off before storage answered
  setEra(ERA[id] ? id : 'geocities', true);
}
if (O.era && ERA[O.era]) begin(O.era);
else if (ext) begin('geocities');
else sget('era', 'geocities', begin);

})();
