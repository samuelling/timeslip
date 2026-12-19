// Settings live in chrome.storage.sync. The background worker watches them and keeps live mode's
// content script registered (or not) to match, so this page only reads and writes settings.
const DEFAULTS = {
  era: 'geocities', variety: 'match', follow: true, followAll: false, splash: true, music: true, sparkles: true, dialup: true, always: false,
  exclude: ['claude.ai', 'mail.google.com', 'calendar.google.com', 'docs.google.com', 'accounts.google.com', 'outlook.office.com', 'outlook.office365.com', 'outlook.live.com']
};
const ALL_SITES = { origins: ['http://*/*', 'https://*/*'] };

// Ids and labels must match the eras in wayback.js
const ERAS = [
  ['archive', '1934', 'Before computers'], ['teletype', '1969', 'The page by wire'], ['plato', '1973', 'PLATO'], ['bbs', '1985', 'Before the web'],
  ['mosaic', '1993', 'The first web'], ['netscape', '1996', 'The web goes public'], ['geocities', '1999', 'Personal home pages'], ['phone', '2000', 'The phone web'],
  ['portal', '2002', 'The dot-com web'], ['profile', '2006', 'Profiles and blogs'], ['web2', '2009', 'Web 2.0'], ['skeuo', '2011', 'Skeuomorphism'],
  ['flat', '2014', 'Flat design'], ['consent', '2020', 'The consent era'], ['now', 'NOW', 'The present'], ['answer', '2030', 'The answer page'],
  ['agent', '2040', 'The agent web'], ['after', '2126', 'After the page']
];
const VARIETY = [
  ['match', 'Match the site', 'A news site opens as a news portal, a code site as a terminal, and so on.'],
  ['random', 'Surprise me', 'Any style of the era, picked afresh on each site.']
];

const $ = (id) => document.getElementById(id);
const say = (t) => { $('status').textContent = t; if (t) setTimeout(() => { if ($('status').textContent === t) $('status').textContent = ''; }, 2600); };
const cleanHost = (h) => String(h || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
const okHost = (h) => /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(h) || h === 'localhost';

function paintEras(current) {
  const box = $('eras'); box.textContent = '';
  ERAS.forEach(([id, year, name]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-pressed', String(id === current));
    const y = document.createElement('b'); y.textContent = year;
    const n = document.createElement('span'); n.textContent = name;
    b.append(y, n);
    b.addEventListener('click', async () => { await chrome.storage.sync.set({ era: id }); paintEras(id); say('Saved. New pages start in ' + year + '.'); });
    box.appendChild(b);
  });
}
function paintVariety(current) {
  const box = $('variety'); box.textContent = '';
  VARIETY.forEach(([id, label, hint]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-pressed', String(id === current));
    const y = document.createElement('b'); y.textContent = label;
    const n = document.createElement('span'); n.textContent = hint;
    b.append(y, n);
    b.addEventListener('click', async () => { await chrome.storage.sync.set({ variety: id }); paintVariety(id); say('Saved.'); });
    box.appendChild(b);
  });
}
function paintSites(list) {
  const ul = $('sites'); ul.textContent = '';
  list.forEach((h) => {
    const li = document.createElement('li');
    const s = document.createElement('span'); s.textContent = h;
    const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Remove'; x.setAttribute('aria-label', 'Remove ' + h);
    x.addEventListener('click', async () => { const next = list.filter((e) => e !== h); await chrome.storage.sync.set({ exclude: next }); paintSites(next); say('Removed ' + h + '.'); });
    li.append(s, x); ul.appendChild(li);
  });
  if (!list.length) { const li = document.createElement('li'); li.textContent = 'No exceptions.'; ul.appendChild(li); }
}

async function init() {
  const s = Object.assign({}, DEFAULTS, await chrome.storage.sync.get(DEFAULTS));
  paintEras(s.era); paintVariety(s.variety); paintSites(s.exclude);
  ['splash', 'music', 'sparkles', 'dialup', 'follow'].forEach((k) => {
    $(k).checked = s[k];
    $(k).addEventListener('change', async () => { await chrome.storage.sync.set({ [k]: $(k).checked }); say('Saved.'); });
  });

  // Following onto other sites needs the same all-sites permission as live mode.
  const holds = await chrome.permissions.contains(ALL_SITES);
  $('followAll').checked = s.followAll && holds;
  if (s.followAll && !holds) await chrome.storage.sync.set({ followAll: false });
  $('followAll').addEventListener('change', async () => {
    if ($('followAll').checked) {
      const ok = await chrome.permissions.request(ALL_SITES);     // must run straight from the click
      if (!ok) { $('followAll').checked = false; say('Left off: permission was not granted.'); return; }
      await chrome.storage.sync.set({ followAll: true, follow: true }); $('follow').checked = true;
      say('On. Timeslip now follows you from site to site.');
    } else {
      await chrome.storage.sync.set({ followAll: false });
      if (!$('always').checked) await chrome.permissions.remove(ALL_SITES);
      say('Off.' + ($('always').checked ? '' : ' Permission handed back.'));
    }
  });

  // Live mode is only really on while Chrome still holds the permission.
  const granted = await chrome.permissions.contains(ALL_SITES);
  $('always').checked = s.always && granted;
  if (s.always && !granted) await chrome.storage.sync.set({ always: false });
  $('always').addEventListener('change', async () => {
    if ($('always').checked) {
      const ok = await chrome.permissions.request(ALL_SITES);     // must run straight from the click
      if (!ok) { $('always').checked = false; say('Left off: permission was not granted.'); return; }
      await chrome.storage.sync.set({ always: true });
      say('On. Every page you open from now on gets the treatment.');
    } else {
      await chrome.storage.sync.set({ always: false });
      if (!$('followAll').checked) await chrome.permissions.remove(ALL_SITES);
      say('Off.' + ($('followAll').checked ? '' : ' Permission handed back.'));
    }
  });

  $('addsite').addEventListener('submit', async (e) => {
    e.preventDefault();
    const h = cleanHost($('newsite').value);
    if (!okHost(h)) { say('That doesn\u2019t look like a site address. Try example.com.'); return; }
    const cur = Object.assign({}, DEFAULTS, await chrome.storage.sync.get(DEFAULTS)).exclude;
    const next = cur.indexOf(h) < 0 ? cur.concat([h]) : cur;
    await chrome.storage.sync.set({ exclude: next });
    $('newsite').value = ''; paintSites(next); say('Added ' + h + '.');
  });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'sync') return;
    if (ch.exclude) paintSites(ch.exclude.newValue || []);
    if (ch.era) paintEras(ch.era.newValue);
  });
}
init();
