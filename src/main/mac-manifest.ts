import { createPublicKey, verify } from 'node:crypto';

export interface MacChannel {
  publicKey: string;
  manifestURL: string;
  assetBaseURL: string;
  loopbackFixture: boolean;
}
export interface MacManifest {
  format: 1;
  version: string;
  platform: 'darwin';
  arch: 'arm64';
  bundleId: 'com.tomasdelon.epsilonmath';
  asset: string;
  bytes: number;
  sha256: string;
}
export const MAX_MAC_BYTES = 512 * 1024 * 1024;
export const MAX_MANIFEST_BYTES = 16384;
const versionPattern = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;
export function compareVersions(a: string, b: string): number {
  if (!versionPattern.test(a) || !versionPattern.test(b)) throw new Error('Unsupported release version.');
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i=0;i<3;i++) if (x[i]!==y[i]) return x[i]-y[i];
  return 0;
}
export function validateManifest(value: unknown): MacManifest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Mac update metadata.');
  const m=value as MacManifest;
  if (Object.keys(m).sort().join(',') !== 'arch,asset,bundleId,bytes,format,platform,sha256,version'
    || m.format!==1 || m.platform!=='darwin' || m.arch!=='arm64'
    || m.bundleId!=='com.tomasdelon.epsilonmath' || typeof m.version!=='string' || !versionPattern.test(m.version)
    || m.asset!==`epsilon-math-${m.version}-mac-arm64.dmg`
    || !Number.isSafeInteger(m.bytes) || m.bytes<=0 || m.bytes>MAX_MAC_BYTES
    || typeof m.sha256!=='string' || !/^[0-9a-f]{64}$/.test(m.sha256))
      throw new Error('Invalid Mac update metadata.');
  return m;
}
function decode64(s: unknown, maximum: number): Buffer {
  if (typeof s !== 'string' || s.length > maximum || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) throw new Error('Invalid update signature envelope.');
  const b=Buffer.from(s,'base64');
  if (b.toString('base64')!==s) throw new Error('Invalid update signature envelope.');
  return b;
}
export function verifyManifest(raw: string, publicKey: string): MacManifest {
  if (Buffer.byteLength(raw)>MAX_MANIFEST_BYTES) throw new Error('Update metadata is too large.');
  const env=JSON.parse(raw);
  if (!env || typeof env!=='object' || Object.keys(env).sort().join(',')!=='payload,signature') throw new Error('Invalid update signature envelope.');
  const payload=decode64(env.payload,12000);
  const signature=decode64(env.signature,128);
  if (signature.length!==64 || !verify(null,payload,createPublicKey({key:Buffer.from(publicKey,'base64'),format:'der',type:'spki'}),signature))
    throw new Error('The update publisher signature is invalid. No update was installed.');
  return validateManifest(JSON.parse(payload.toString('utf8')));
}
export function trustedURL(input: string | URL, channel: MacChannel): URL {
  const url=new URL(input);
  if(url.username||url.password||url.hash) throw new Error('Unsafe update URL.');
  if(channel.loopbackFixture && url.protocol==='http:' && url.hostname==='127.0.0.1' && url.origin===new URL(channel.manifestURL).origin) return url;
  if(url.protocol!=='https:' || url.port || !['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com','github-releases.githubusercontent.com'].includes(url.hostname))
    throw new Error('Unsafe update download location.');
  return url;
}
export function macAssetURL(m: MacManifest, channel: MacChannel): URL {
  return trustedURL(new URL(`v${m.version}/${m.asset}`,channel.assetBaseURL),channel);
}
