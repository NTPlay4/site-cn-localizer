// 提取 CSV(2) 中尚未收录的界面文案候选
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');

const sandbox = { window: {}, chrome: {}, URL: URL, console: console };
vm.createContext(sandbox);
['src/core/namespace.js', 'src/locales/shared.js', 'src/locales/civitai.js', 'src/locales/civitai-ui.js', 'src/core/matcher.js', 'src/core/dictionary.js'].forEach((f) => {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
});
const S = sandbox.window.SiteCN;
const dict = S.buildDictionary(S.match('https://civitai.red/'), {}, []);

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

const NOISE = [
  /\.(png|jpe?g|gif|webp|mp4|webm|mov|txt|json|svg|zip|safetensors|ckpt|pt|bin)$/i,
  /^(euler|euler_ancestral|dpm_2|dpmpp_2m|er_sde|heun|sgm_uniform|simple|ddim|unipc|karras|exponential|normal|beta|lms)$/i,
  /^(google|github|reddit|discord|instagram|tiktok|twitch|youtube|openai|chatgpt|midjourney|adobe|microsoft|meta|nvidia|amazon|apple|canva|capcut|krita|blender|unity|unreal|comfyui|fooocus|invoke|photopea|picsart|veed|figma|sketch|davinci|hitfilm|topaz|wondershare|bandcamp|vimeo|soundcloud|flux|pony|sdxl|illustrious|anima|krea|qwen|wan|kolors|mochi|sora|veo|hidream|lumina|reve|dreamina|ideogram|minimax|stable diffusion|black forest labs|tencent|alibaba|baidu)$/i,
  /[\[\]]/, /\b(v?\d+\.\d+|\d+b\b|fp\d|int\d)\b/i,
  /\b(style|lora|checkpoint|workflows?|turbo|illustrious|anima|krea2?|flux|pony|sdxl|qwen|wan|mochi|kolors|niji|realism|dramatic|lighting|slider)\b/i,
];

function isUi(t) {
  if (!t || t.length > 60 || !/[A-Za-z]/.test(t)) return false;
  if (/[\u3400-\u9fff]/.test(t)) return false;
  if (/^[\d\W_]+$/.test(t)) return false;
  if (/^(https?:\/\/|\/)/.test(t)) return false;
  if (/[{};=]/.test(t) || /var\(--|@media/.test(t)) return false;
  if (/[,，]/.test(t) && t.length > 40) return false;
  if (/^\d/.test(t)) return false;
  for (const r of NOISE) if (r.test(t)) return false;
  if (/'s\s+(avatar|remix)\b/i.test(t)) return false;
  if (t.indexOf(' ') === -1) {
    if (/[_\d]/.test(t)) return false;
    if (/[a-z][A-Z]/.test(t)) return false;
    if (/^[A-Z][a-z]+[A-Z][a-z]+$/.test(t)) return false;
    if (t.length < 3) return false;
  }
  return true;
}

const src = process.argv[2];
const lines = fs.readFileSync(src, 'utf8').split(/\r?\n/).slice(1).filter(Boolean);
const newUi = [];
const seen = {};
lines.forEach((line) => {
  const en = parseCsvLine(line)[0].trim();
  if (!en || seen[en.toLowerCase()]) return;
  seen[en.toLowerCase()] = 1;
  const key = en.replace(/\s+/g, ' ').toLowerCase();
  if (dict.attributes[en] || dict.map[en] || dict.map[key]) return; // 已收录
  if (isUi(en)) newUi.push(en);
});
fs.writeFileSync(path.join(root, 'build', 'new-ui.txt'), newUi.join('\n'));
console.log('new UI candidates:', newUi.length);
