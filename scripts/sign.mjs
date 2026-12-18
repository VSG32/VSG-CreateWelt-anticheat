import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const exePath = process.argv[2] || 'out/VSG-Anticheat.exe';
const blocklistPath = process.argv[3] || 'blocklist.json';
const outDir = process.argv[4] || 'release';

const privatePem = (process.env.ED25519_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
if (!privatePem) {
  console.error('ED25519_PRIVATE_KEY is not set');
  process.exit(1);
}
if (!fs.existsSync(exePath)) {
  console.error(`Missing ${exePath}`);
  process.exit(1);
}
if (!fs.existsSync(blocklistPath)) {
  console.error(`Missing ${blocklistPath}`);
  process.exit(1);
}

const tag = process.env.GITHUB_REF_NAME || 'ac-v1.0.0';
const version = tag.replace(/^ac-v/, '') || '1.0.0';
const keyId = crypto
  .createHash('sha256')
  .update(Buffer.from(fs.readFileSync('keys/public.ed25519', 'utf8').trim(), 'base64'))
  .digest('hex')
  .slice(0, 16);

const privateKey = crypto.createPrivateKey(privatePem);

function signBytes(bytes) {
  return crypto.sign(null, bytes, privateKey).toString('base64');
}

function copyAsset(src, name) {
  const dest = path.join(outDir, name);
  fs.copyFileSync(src, dest);
  return dest;
}

fs.mkdirSync(outDir, { recursive: true });

const exeBytes = fs.readFileSync(exePath);
const exeSha256 = crypto.createHash('sha256').update(exeBytes).digest('hex');
const exeSig = signBytes(exeBytes);
const exeOut = copyAsset(exePath, 'VSG-Anticheat.exe');
fs.writeFileSync(path.join(outDir, 'VSG-Anticheat.exe.sig'), exeSig, 'utf8');

const blocklistBytes = fs.readFileSync(blocklistPath);
const blocklistSha256 = crypto.createHash('sha256').update(blocklistBytes).digest('hex');
const blocklistSig = signBytes(blocklistBytes);
const blocklistOut = copyAsset(blocklistPath, 'blocklist.json');
fs.writeFileSync(path.join(outDir, 'blocklist.json.sig'), blocklistSig, 'utf8');

const base = 'https://github.com/VSG32/VSG-CreateWelt-anticheat/releases/latest/download';
const manifest = {
  name: 'VSG-Anticheat',
  version,
  sha256: exeSha256,
  signature: exeSig,
  url: `${base}/VSG-Anticheat.exe`,
  signedAt: new Date().toISOString(),
  keyId
};
fs.writeFileSync(path.join(outDir, 'anticheat.json'), JSON.stringify(manifest, null, 2), 'utf8');

function assetInfo(file, name) {
  const bytes = fs.readFileSync(file);
  return {
    url: `${base}/${name}`,
    sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
    size: bytes.length
  };
}

const latest = {
  version,
  tag,
  published_at: new Date().toISOString(),
  assets: {
    exe: assetInfo(exeOut, 'VSG-Anticheat.exe'),
    sig: assetInfo(path.join(outDir, 'VSG-Anticheat.exe.sig'), 'VSG-Anticheat.exe.sig'),
    blocklist: assetInfo(blocklistOut, 'blocklist.json'),
    blocklist_sig: assetInfo(path.join(outDir, 'blocklist.json.sig'), 'blocklist.json.sig')
  }
};
fs.writeFileSync(path.join(outDir, 'anticheat-latest.json'), JSON.stringify(latest, null, 2), 'utf8');

console.log(`[sign] version ${version}, exe ${exeSha256.slice(0, 16)}, blocklist ${blocklistSha256.slice(0, 16)}, key ${keyId}`);
