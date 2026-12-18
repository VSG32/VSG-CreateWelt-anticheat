import fs from 'node:fs';
import crypto from 'node:crypto';

const repo = 'VSG32/VSG-CreateWelt-anticheat';
const tag = process.env.GITHUB_REF_NAME || 'ac-v1.0.0';
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error('GITHUB_TOKEN is required');

const headers = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'User-Agent': 'VSG-CreateWelt-Bootstrap/1.0'
};

const releaseRes = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${tag}`, { headers });
if (!releaseRes.ok) throw new Error(`release ${tag}: HTTP ${releaseRes.status}`);
const release = await releaseRes.json();
const assets = new Map(release.assets.map((a) => [a.name, a]));

async function download(name) {
  const asset = assets.get(name);
  if (!asset) throw new Error(`missing asset ${name}`);
  const res = await fetch(asset.url, {
    headers: { ...headers, Accept: 'application/octet-stream' },
    redirect: 'follow'
  });
  if (!res.ok) throw new Error(`download ${name}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const pubRaw = Buffer.from(fs.readFileSync('keys/public.ed25519', 'utf8').trim(), 'base64');
const pub = crypto.createPublicKey({
  key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), pubRaw]),
  format: 'der',
  type: 'spki'
});
const verify = (buf, sigB64) => crypto.verify(null, buf, pub, Buffer.from(String(sigB64).trim(), 'base64'));

const exe = await download('VSG-Anticheat.exe');
const exeSig = (await download('VSG-Anticheat.exe.sig')).toString('utf8');
const manifest = JSON.parse((await download('anticheat.json')).toString('utf8'));
const blocklist = await download('blocklist.json');
const blocklistSig = (await download('blocklist.json.sig')).toString('utf8');
const latest = JSON.parse((await download('anticheat-latest.json')).toString('utf8'));

const checks = [
  ['exe sha256 matches manifest', sha256(exe) === manifest.sha256],
  ['exe Ed25519 signature valid', verify(exe, exeSig)],
  ['exe signature matches manifest', exeSig.trim() === manifest.signature],
  ['exe sha256 matches latest', latest.assets.exe.sha256 === manifest.sha256],
  ['blocklist sha256 matches latest', latest.assets.blocklist.sha256 === sha256(blocklist)],
  ['blocklist Ed25519 signature valid', verify(blocklist, blocklistSig)],
  ['blocklist signature matches latest', latest.assets.blocklist_sig.sha256 === sha256(Buffer.from(blocklistSig.trim(), 'utf8'))],
  ['version matches tag', manifest.version === tag.replace(/^ac-v/, '')]
];

let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? 'OK' : 'FAIL'} ${name}`);
  if (!ok) failed += 1;
}
if (failed) process.exit(1);
console.log(`[verify] anticheat ${tag} verified (${exe.length} bytes)`);
