import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {test} from 'node:test';
import {compareVersions,verifyManifest,validateManifest,macAssetURL,trustedURL,MAX_MAC_BYTES} from '../src/main/mac-manifest.ts';
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const key=publicKey.export({format:'der',type:'spki'}).toString('base64');
const good={format:1,version:'0.1.3',platform:'darwin',arch:'arm64',bundleId:'com.tomasdelon.epsilonmath',asset:'epsilon-math-0.1.3-mac-arm64.dmg',bytes:122000000,sha256:'a'.repeat(64)};
const channel={publicKey:key,manifestURL:'https://github.com/TomasDelon/epsilon-math/releases/latest/download/epsilon-mac-update.json',assetBaseURL:'https://github.com/TomasDelon/epsilon-math/releases/download/',loopbackFixture:false};
const envelope=(data:unknown)=>{
 const payload=Buffer.from(JSON.stringify(data));
 return JSON.stringify({payload:payload.toString('base64'),signature:sign(null,payload,privateKey).toString('base64')});
};
test('Mac releases require a valid pinned Ed25519 publisher signature',()=>{
 assert.deepEqual(verifyManifest(envelope(good),key),good);
 const tampered=JSON.parse(envelope(good));
 tampered.payload=Buffer.from(JSON.stringify({...good,sha256:'b'.repeat(64)})).toString('base64');
 assert.throws(()=>verifyManifest(JSON.stringify(tampered),key),/signature is invalid/);
 const foreign=generateKeyPairSync('ed25519').publicKey.export({format:'der',type:'spki'}).toString('base64');
 assert.throws(()=>verifyManifest(envelope(good),foreign),/signature is invalid/);
 assert.throws(()=>verifyManifest(JSON.stringify({payload:'x'.repeat(20000),signature:'AA=='}),key),/too large/);
});
test('Mac release metadata is strict and rejects unsafe paths, wrong architectures and unbounded sizes',()=>{
 for(const invalid of [{asset:'../evil.dmg'},{version:'0.1.3-beta'},{arch:'x64'},{bytes:MAX_MAC_BYTES+1},{bytes:-1},{bytes:0.5},{sha256:'x'.repeat(64)},{bundleId:'another.app'},{format:2},{url:'https://evil.example'}]){
  assert.throws(()=>verifyManifest(envelope({...good,...invalid}),key),/Invalid Mac update metadata/);
 }
 assert.throws(()=>validateManifest(null));
 assert.throws(()=>validateManifest([]));
});
test('Only stable, strictly newer numeric versions qualify',()=>{
 assert.ok(compareVersions('0.1.10','0.1.9')>0);
 assert.ok(compareVersions('0.2.0','0.1.99')>0);
 assert.equal(compareVersions('0.1.2','0.1.2'),0);
 assert.ok(compareVersions('0.1.1','0.1.2')<0);
 assert.throws(()=>compareVersions('0.1.3-rc','0.1.2'));
 assert.throws(()=>compareVersions('0.01.3','0.1.2'));
});
test('Production Mac downloads cannot be redirected to arbitrary URLs or loopback',()=>{
 assert.equal(macAssetURL(validateManifest(good),channel).href,'https://github.com/TomasDelon/epsilon-math/releases/download/v0.1.3/epsilon-math-0.1.3-mac-arm64.dmg');
 for(const url of ['http://github.com/path','http://127.0.0.1:18765/test','https://github.com.evil.example/a','https://evil.example','https://user@github.com','https://github.com:444/asset','file:///tmp/x']){
  assert.throws(()=>trustedURL(url,channel),/Unsafe/);
 }
 assert.equal(trustedURL('https://release-assets.githubusercontent.com/download?sig=foo',channel).hostname,'release-assets.githubusercontent.com');
});
