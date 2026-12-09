import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,statSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const version=JSON.parse(readFileSync('package.json','utf8')).version;
const platform=process.platform,arch=process.arch;
assert.ok(platform==='linux'&&arch==='x64'||platform==='darwin'&&arch==='arm64');
assert.equal(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim(),'');
assert.equal(JSON.parse(readFileSync('dist/build-info.json','utf8')).channel,'stable');
const suites=['preview','adaptive','multipart','reasoning','compound','draft-recovery','sciences-po','product-activity'];
for(const name of suites){
 const report=JSON.parse(readFileSync('test-results/'+name+'-e2e-packaged.json','utf8'));
 assert.equal(report.ok,true,name);assert.deepEqual(report.rendererErrors,[]);assert.deepEqual(report.remotePracticeRequests,[]);
}
for(const name of ['e2e','production-migration-e2e'])assert.equal(JSON.parse(readFileSync('test-results/'+name+'.json','utf8')).ok,true,name);
const asset=platform==='linux'? 'epsilon-math-'+version+'-linux-x86_64.AppImage':'epsilon-math-'+version+'-mac-arm64.dmg';
const files=platform==='linux'?[asset,'latest-linux.yml']:readdirSync('release').filter(n=>n===asset||n.endsWith('.zip')||n.endsWith('.blockmap')||n==='latest-mac.yml');
assert.ok(files.includes(asset));
const artifacts=files.map(name=>({name,bytes:statSync(join('release',name)).size,sha256:createHash('sha256').update(readFileSync(join('release',name))).digest('hex')}));
const record={format:1,version,platform,arch,channel:'stable',sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),artifacts,previousProfileMigration:true,suitesPassed:suites.length,appleNotarized:false};
if(platform==='darwin'){
 const a=artifacts.find(a=>a.name===asset);
 writeFileSync('release/mac-release-record.json',JSON.stringify({format:1,version,platform,arch,bundleId:'com.tomasdelon.epsilonmath',asset,bytes:a.bytes,sha256:a.sha256},null,2)+'\n');
 record.gatekeeper=readFileSync('test-results/gatekeeper.txt','utf8');
}
writeFileSync('release/production-record-'+platform+'.json',JSON.stringify(record,null,2)+'\n');
console.log(JSON.stringify(record,null,2));
