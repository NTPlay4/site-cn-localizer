const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const releaseDir = path.join(root, 'release');
const keyPath = path.join(__dirname, 'pack-key.pem');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const baseName = 'site-cn-localizer-' + manifest.version;

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function collect(dir, prefix, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    const name = prefix ? prefix + '/' + entry.name : entry.name;
    if (name === 'release' || name === 'scripts' || name === 'tests' || name === '.git' || name === '.gitignore') return;
    if (entry.isDirectory()) {
      collect(full, name, out);
    } else if (entry.isFile()) {
      out.push({ name: name, data: fs.readFileSync(full) });
    }
  });
}

function makeZip(entries) {
  const locals = [];
  const centrals = [];
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

  entries.forEach(function (entry) {
    const name = Buffer.from(entry.name, 'utf8');
    const raw = entry.data;
    const packed = zlib.deflateRawSync(raw, { level: 9 });
    const crc = crc32(raw);
    const offset = locals.reduce(function (sum, buf) { return sum + buf.length; }, 0);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, packed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
  });

  const centralSize = centrals.reduce(function (sum, buf) { return sum + buf.length; }, 0);
  const localSize = locals.reduce(function (sum, buf) { return sum + buf.length; }, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(localSize, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...locals, ...centrals, eocd]);
}

function varint(value) {
  const bytes = [];
  let v = value;
  while (v > 127) {
    bytes.push((v & 127) | 128);
    v = Math.floor(v / 128);
  }
  bytes.push(v);
  return Buffer.from(bytes);
}

function protoField(number, value) {
  return Buffer.concat([varint((number << 3) | 2), varint(value.length), value]);
}

function getPrivateKey() {
  if (fs.existsSync(keyPath)) return fs.readFileSync(keyPath, 'utf8');
  const pair = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  fs.writeFileSync(keyPath, pair.privateKey, { mode: 0o600 });
  console.log('generated signing key:', keyPath);
  return pair.privateKey;
}

function makeCrx(zip) {
  const privateKey = crypto.createPrivateKey(getPrivateKey());
  const publicDer = crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'der' });
  const crxId = crypto.createHash('sha256').update(publicDer).digest().subarray(0, 16);
  const signedData = protoField(1, crxId);
  const signedSize = Buffer.alloc(4);
  signedSize.writeUInt32LE(signedData.length, 0);
  const toSign = Buffer.concat([
    Buffer.from('CRX3 SignedData\0', 'utf8'),
    signedSize,
    signedData,
    zip,
  ]);
  const signature = crypto.sign('sha256', toSign, privateKey);
  const proof = Buffer.concat([protoField(1, publicDer), protoField(2, signature)]);
  const header = Buffer.concat([
    protoField(2, proof),
    protoField(10000, signedData),
  ]);

  if (!crypto.verify('sha256', toSign, crypto.createPublicKey(privateKey), signature)) {
    throw new Error('CRX3 signature self-check failed');
  }

  const prefix = Buffer.alloc(12);
  prefix.write('Cr24', 0, 'ascii');
  prefix.writeUInt32LE(3, 4);
  prefix.writeUInt32LE(header.length, 8);
  return { data: Buffer.concat([prefix, header, zip]), crxId: crxId.toString('hex') };
}

fs.mkdirSync(releaseDir, { recursive: true });

const entries = [];
collect(root, '', entries);
entries.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
if (!entries.some(function (entry) { return entry.name === 'manifest.json'; })) {
  throw new Error('manifest.json missing from package');
}

const zip = makeZip(entries);
const zipPath = path.join(releaseDir, baseName + '.zip');
fs.writeFileSync(zipPath, zip);

const crx = makeCrx(zip);
const crxPath = path.join(releaseDir, baseName + '.crx');
fs.writeFileSync(crxPath, crx.data);

console.log('files packaged:', entries.length);
console.log('ZIP:', zipPath, zip.length, 'bytes');
console.log('CRX3:', crxPath, crx.data.length, 'bytes');
console.log('extension id:', crx.crxId.replace(/[0-9a-f]/g, function (c) {
  return 'abcdefghijklmnop'[parseInt(c, 16)];
}));
