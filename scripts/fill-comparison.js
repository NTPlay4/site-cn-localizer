// 一次性脚本：把采集到的对照表 CSV 按内置词典填入中文，并标注用户内容（跳过）
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const src = process.argv[2];
const out = process.argv[3];
if (!src || !out) { console.error('usage: node fill-comparison.js <input.csv> <output.csv>'); process.exit(1); }

const root = path.join(__dirname, '..');
const sandbox = { window: {}, chrome: {}, URL: URL, console: console };
vm.createContext(sandbox);
['src/core/namespace.js', 'src/locales/shared.js', 'src/locales/civitai.js', 'src/locales/civitai-ui.js', 'src/locales/civitai-ui2.js', 'src/locales/civitai-ui3.js', 'src/locales/bindings.js', 'src/core/matcher.js', 'src/core/dictionary.js'].forEach((f) => {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
});
const S = sandbox.window.SiteCN;
const ctx = S.match('https://civitai.red/');
const dict = S.buildDictionary(ctx, {}, []);

function parseCsvLine(line) {
  let out = [], cur = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line.charAt(i);
    if (c === '"') { quoted = !quoted; continue; }
    if (c === ',' && !quoted) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}

const raw = fs.readFileSync(src, 'utf8');
const lines = raw.split(/\r?\n/);
const header = lines[0];
const rows = lines.slice(1).filter(Boolean);

let translated = 0, skipped = 0;
const outLines = [header.replace(/^\s*English,中文\s*$/, 'English,中文,状态')];

rows.forEach((line) => {
  const cols = parseCsvLine(line);
  const en = (cols[0] || '').trim();
  if (!en) return;
  const key = en.replace(/\s+/g, ' ').toLowerCase();
  const zh = dict.attributes[en] || dict.attributes[key] || dict.map[en] || dict.map[key] || '';
  const status = zh ? '已汉化' : '用户内容/未收录';
  if (zh) translated++; else skipped++;
  const q = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  outLines.push(q(en) + ',' + q(zh) + ',' + q(status));
});

fs.writeFileSync(out, outLines.join('\n'));
console.log('rows=' + rows.length, 'translated=' + translated, 'skipped=' + skipped);
