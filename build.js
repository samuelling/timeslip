// Build: src/NN-*.js -> wayback.js (readable, one file), dist/wayback.min.js, dist/bookmarklet.txt,
// extension/wayback.js, dist/timeslip-extension.zip, and index.html from index.template.html.
const fs = require('fs');
const path = require('path');
const at = (...p) => path.join(__dirname, ...p);

const banner = `/*!
 * Timeslip. Turn the era dial on any web page: 1985 BBS, 1993, 1996, 1999 GeoCities, 2002,
 * 2006, 2009, 2014, now, and two guesses at 2030 and 2040.
 * No servers, no AI, no dependencies. Runs as a Chrome extension or a bookmarklet.
 * Running it a second time on the same page undoes it. Source: src/ (this file is generated).
 */`;
const parts = fs.readdirSync(at('src')).filter(f => /^\d\d-.*\.js$/.test(f)).sort();
const body = parts.map(f => `// ===== ${f} =====\n` + fs.readFileSync(at('src', f), 'utf8')).join('\n');
const src = `${banner}\n(function () {\n${body}\n})();\n`;
fs.mkdirSync(at('dist'), { recursive: true });

async function minify(code) {
  try {
    const { minify } = require('terser');
    const r = await minify(code, { compress: true, mangle: true, format: { comments: false } });
    if (r.code) return r.code;
  } catch (e) { console.log('terser unavailable, using a plain strip:', e.message.split('\n')[0]); }
  return code.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !/^\s*\/\//.test(l)).map(l => l.trim()).join('\n');
}

(async () => {
  new Function(src);                                         // fail the build on a syntax error
  const min = await minify(src);
  fs.writeFileSync(at('wayback.js'), src);
  fs.writeFileSync(at('extension/wayback.js'), src);         // readable copy, as store review prefers
  fs.writeFileSync(at('dist/wayback.min.js'), min);
  const bookmarklet = 'javascript:' + encodeURIComponent(min);
  fs.writeFileSync(at('dist/bookmarklet.txt'), bookmarklet);

  if (fs.existsSync(at('index.template.html'))) {
    const html = fs.readFileSync(at('index.template.html'), 'utf8').replace('{{BOOKMARKLET}}', () => bookmarklet.replace(/&/g, '&amp;').replace(/"/g, '&quot;'));
    fs.writeFileSync(at('index.html'), html);
  }
  try {
    const zip = at('dist/timeslip-extension.zip');
    if (fs.existsSync(zip)) fs.unlinkSync(zip);
    require('child_process').execSync('zip -qr ../dist/timeslip-extension.zip . -x ".*"', { cwd: at('extension') });
  } catch (e) { console.log('zip skipped:', e.message.split('\n')[0]); }
  console.log(`${parts.length} source files -> wayback.js ${Math.round(src.length / 1024)} KB, min ${Math.round(min.length / 1024)} KB, bookmarklet ${Math.round(bookmarklet.length / 1024)} KB`);
})();
