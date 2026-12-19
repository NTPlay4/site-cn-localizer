// 一次性脚本：把采集到的 CSV 按“界面文案 / 噪声”分类，输出待译清单
const fs = require('fs');
const path = require('path');

const src = process.argv[2];
const raw = fs.readFileSync(src, 'utf8');
const lines = raw.split(/\r?\n/).slice(1).filter(Boolean);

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

const entries = lines.map(parseCsvLine).filter((p) => p[0] && p[0].trim()).map((p) => p[0].trim());

const noiseReasons = {
  file: /\.(png|jpe?g|gif|webp|mp4|webm|mov|txt|json)$/i,
  avatar: /'s Avatar$/i,
  username: /^[a-z0-9_.-]{2,24}$/,
  modelName: /(LoRA|Style|Checkpoint|Anima|Illustrious|Pony|SDXL|Krea|Flux|Qwen|Wan|Kolors|Mochi|SD ?[123]|v\d|[\d.]+B\b|\[[^\]]+\])/i,
  sampler: /^(euler|euler_ancestral|dpm_2|dpmpp_2m|er_sde|heun|sgm_uniform|simple|fast|normal|karras|exponential|ddim|unipc|lms|beta)$/i,
  brand: /^(Google|GitHub|Reddit|Discord|Instagram|TikTok|Twitch|YouTube|OpenAI|ChatGPT|Midjourney|Stable Diffusion|Adobe|Microsoft|Meta|Nvidia|Amazon|Apple|Canva|CapCut|Krita|Blender|Unity|Unreal|ComfyUI|Automatic|A1111|Fooocus|Invoke|Photopea|Picsart|Veed|Figma|Sketch|DaVinci|Hitfilm|Topaz|Wondershare|Bandcamp|Vimeo|SoundCloud|X|API|GGUF|SafeTensor|FP\d+|BF16|NF4|INT\d+|ONNX|Core ML|PickleTensor|Diffusers|JPEG|PNG|WEBP|MP4|LLM|AI|URL|ID|UTC|QTY|TF32|NVIDIA)$/i,
  prompt: /,|^\w+ \w+ \w+ \w+ /,
};

const ui = [], noise = {};
entries.forEach((e) => {
  let reason = null;
  if (noiseReasons.file.test(e)) reason = 'file';
  else if (noiseReasons.avatar.test(e)) reason = 'avatar';
  else if (noiseReasons.sampler.test(e)) reason = 'sampler';
  else if (noiseReasons.brand.test(e)) reason = 'brand';
  else if (noiseReasons.modelName.test(e)) reason = 'modelName';
  else if (noiseReasons.username.test(e)) reason = 'username';
  else if (noiseReasons.prompt.test(e)) reason = 'prompt';
  if (reason) { (noise[reason] = noise[reason] || []).push(e); }
  else ui.push(e);
});

const outDir = path.join(__dirname, '..', 'build');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
fs.writeFileSync(path.join(outDir, 'ui-candidates.txt'), ui.join('\n'));
const summary = Object.keys(noise).map((k) => k + '=' + noise[k].length).join(' ');
fs.writeFileSync(path.join(outDir, 'noise-summary.txt'), 'total=' + entries.length + ' ui=' + ui.length + ' ' + summary + '\n');
console.log('total=' + entries.length, 'ui=' + ui.length, summary);
