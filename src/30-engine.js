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
