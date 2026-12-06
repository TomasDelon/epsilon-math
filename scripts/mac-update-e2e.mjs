import assert from 'node:assert/strict';
import {createHash,sign} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {readFile,mkdir,mkdtemp,realpath,readdir,stat,rm} from 'node:fs/promises';
import {join,dirname,basename} from 'node:path';
import {homedir,tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {setTimeout as sleep} from 'node:timers/promises';
import {DatabaseSync} from 'node:sqlite';
import {_electron as electron} from 'playwright';

const [oldImage,newImage,keyPath,oldVersion,expectedVersion]=process.argv.slice(2);
const versionParts=value=>/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value??'')?value.split('.').map(Number):null;
const from=versionParts(oldVersion),to=versionParts(expectedVersion);
if(!from||!to||[...from,...to].some(n=>!Number.isSafeInteger(n))||!(to[0]>from[0]||(to[0]===from[0]&&(to[1]>from[1]||(to[1]===from[1]&&to[2]>from[2])))))throw Error('Provide explicit increasing stable fixture versions after the image and key paths.');
if(basename(oldImage??'')!==`epsilon-math-${oldVersion}-mac-arm64.dmg`||basename(newImage??'')!==`epsilon-math-${expectedVersion}-mac-arm64.dmg`)throw Error('Fixture image names must match the supplied versions.');
if(process.platform!=='darwin'||process.env.CI!=='true'||!keyPath)throw Error('Use only on an isolated macOS CI runner.');
const root=await realpath(await mkdtemp(join(tmpdir(),'epsilon-mac-upgrade-')));
const applications=join(root,'Applications');
const profile=join(homedir(),'Library','Application Support','epsilon-math');
const target=join(applications,'ε-math.app');
const executable=join(target,'Contents','MacOS','ε-math');
const checks=[], errors=[];
let application,page,successful=false,server;
const call=(command,args)=>execFileSync(command,args,{encoding:'utf8',timeout:120000}).trim();
const hash=async path=>{const h=createHash('sha256');for await(const b of createReadStream(path))h.update(b);return h.digest('hex');};
async function eventually(fn,description,timeout=90000){
 const deadline=Date.now()+timeout;
 while(Date.now()<deadline){const result=await fn();if(result)return result;await sleep(250);}
 throw Error('Timed out: '+description);
}
async function exists(path){try{await stat(path);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
async function writable(){
 await page.waitForFunction(()=>document.querySelector('#main')&&!document.querySelector('#main').inert);
}
async function snap(){return page.evaluate(()=>window.epsilon.bootstrap());}
async function click(action){await page.locator('[data-action="'+action+'"]').first().click();}
async function dbSnapshot(path){
 const db=new DatabaseSync(path,{readOnly:true});
 try {
  assert.equal(db.prepare('PRAGMA quick_check').get().quick_check,'ok');
  const r=db.prepare('SELECT revision,snapshot FROM progress WHERE id=1').get();
  return {revision:r.revision,state:JSON.parse(r.snapshot)};
 }finally{db.close();}
}
function running(){
 const lines=call('/bin/ps',['-axo','pid=,command=']).split('\n');
 return lines.flatMap(line=>{
  const match=line.match(/^\s*(\d+)\s+(.*)$/);if(!match)return [];
  const [_,pid,cmd]=match;
  return cmd.startsWith(executable)&&!cmd.includes('--type=')?[{pid:Number(pid),cmd}]:[];
 });
}
const key=await readFile(keyPath);
const manifest={format:1,version:expectedVersion,platform:'darwin',arch:'arm64',bundleId:'com.tomasdelon.epsilonmath',asset:basename(newImage),bytes:(await stat(newImage)).size,sha256:await hash(newImage)};
const payload=Buffer.from(JSON.stringify(manifest));
const signed={payload:payload.toString('base64'),signature:sign(null,payload,key).toString('base64')};
let mode='bad-signature',downloadRequests=0,manifestRequests=0;
try{
 assert.equal(await exists(profile),false,'The fixture must start with an unused default Mac profile.');
 await mkdir(applications,{recursive:true});
 const mount=join(root,'mount');
 await mkdir(mount);
 call('/usr/bin/hdiutil',['verify',oldImage]);
 call('/usr/bin/hdiutil',['attach',oldImage,'-nobrowse','-readonly','-mountpoint',mount]);
 try{call('/usr/bin/ditto',[join(mount,'ε-math.app'),target]);}finally{call('/usr/bin/hdiutil',['detach',mount]);}
 call('/usr/bin/codesign',['--verify','--deep','--strict',target]);
 assert.equal(call('/usr/libexec/PlistBuddy',['-c','Print CFBundleShortVersionString',join(target,'Contents','Info.plist')]),oldVersion);
 server=createServer((req,res)=>{
  if(req.url==='/manifest.json'){
   manifestRequests++;
   const envelope=mode==='bad-signature'?{...signed,signature:Buffer.alloc(64).toString('base64')}:signed;
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(envelope));return;
  }
  if(req.url===`/assets/v${expectedVersion}/${manifest.asset}`){
   downloadRequests++;
   if(mode==='bad-image'){res.writeHead(200,{'Content-Type':'application/octet-stream'});res.end('corrupted update');return;}
   res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':manifest.bytes});
   const stream=createReadStream(newImage);res.on('close',()=>stream.destroy());stream.pipe(res);return;
  }
  res.writeHead(404);res.end();
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(18765,'127.0.0.1',resolve);});
 const env={...process.env};
 delete env.EPSILON_PROFILE_DIR;
 delete env.EPSILON_DISABLE_UPDATE_CHECK;
 delete env.ELECTRON_RUN_AS_NODE;
 application=await electron.launch({executablePath:executable,env,timeout:60000});
 page=await application.firstWindow();page.setDefaultTimeout(60000);
 page.on('pageerror',err=>errors.push(err.message));
 await page.getByRole('heading',{name:'Your progress folder'}).waitFor();
 assert.equal((await snap()).version,oldVersion);
 await click('setup-directory');
 await eventually(async()=>{const s=await snap();return s.configured&&s.state?true:false;},'initial progress');
 await writable();
 await page.locator('[data-nav="train"]').click();
 await page.locator('[data-action="category"][data-cat="negative"]').click();
 await page.waitForFunction(()=>document.querySelector('#answer')?.tagName==='MATH-FIELD');
 await page.evaluate(async()=>{
  const {BANK}=await import('./content.js');const {toLatex}=await import('./math.js');
  const given=[...document.querySelectorAll('#given annotation')].map(n=>n.textContent);
  const prompt=document.querySelector('#prompt annotation').textContent;
  const q=BANK.find(item=>toLatex(item.prompt+'=')===prompt&&JSON.stringify(item.given.map(toLatex))===JSON.stringify(given));
  if(!q)throw Error('No matching exercise');
  const f=document.querySelector('#answer');f.value=toLatex(q.answer);f.dispatchEvent(new Event('input',{bubbles:true}));
 });
 await page.getByRole('button',{name:'Check answer',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('#feedback').hidden);
 await writable();
 await page.locator('[data-nav="settings"]').click();
 await page.locator('#sound-effects').uncheck();
 await eventually(async()=>!(await snap()).state.settings.sound,'saved sound setting');
 await writable();
 await page.locator('#pref-dailyGoal-10').check();
 await eventually(async()=>(await snap()).state.settings.dailyGoal===10,'saved goal');
 await writable();
 const before=await snap(), dbFile=join(before.directory,'progress.sqlite');
 assert.equal(before.state.wins,1);assert.equal(before.state.attempts,1);
 const snapshot={revision:before.revision,state:before.state};
 assert.deepEqual(await dbSnapshot(dbFile),snapshot);
 checks.push(`Actual ${oldVersion} app from a DMG saved a correct answer and preferences.`);
 // First check is automatic and must reject a forged publisher signature.
 await page.getByText('The update publisher signature is invalid. No update was installed.',{exact:true}).waitFor();
 assert.ok(manifestRequests>0);assert.equal(downloadRequests,0);
 assert.equal((await snap()).version,oldVersion);
 checks.push('Automatic check rejected a forged signature without downloading an image.');
 mode='bad-image';await click('check-updates');
 await page.locator('[data-action="download-update"]').waitFor();await click('download-update');
 await page.getByText('The update file does not match the signed checksum.',{exact:true}).waitFor();
 assert.equal((await snap()).version,oldVersion);
 assert.deepEqual(await dbSnapshot(dbFile),snapshot);
 assert.deepEqual((await readdir(applications)).filter(n=>n.startsWith('.epsilon-math-update-')),[]);
 checks.push('Corrupted DMG was rejected before extraction; original app and database were unchanged.');
 mode='valid';await click('check-updates');
 await page.locator('[data-action="download-update"]').waitFor();
 const oldPids=new Set(running().map(p=>p.pid));
 assert.ok(oldPids.size>0);
 const oldBackups=new Set(await readdir(join(before.directory,'backups')).catch(e=>{if(e.code==='ENOENT')return [];throw e;}));
 await page.screenshot({path:'test-results/mac-update-before.png'});
 await click('download-update').catch(e=>{if(!/closed|Target page/i.test(e.message))throw e;});
 const newProcess=await eventually(()=>running().find(p=>!oldPids.has(p.pid)&&p.cmd.includes('--epsilon-update-token=')),'automatic Mac relaunch',180000);
 application=undefined;
 await eventually(async()=>{
   if(running().some(p=>oldPids.has(p.pid)))return false;
   return (await readdir(applications)).every(n=>!n.startsWith('.epsilon-math-update-'));
 },'new application confirmed its learning screen and old bundle cleanup',90000);
 assert.equal(call('/usr/libexec/PlistBuddy',['-c','Print CFBundleShortVersionString',join(target,'Contents','Info.plist')]),expectedVersion);
 call('/usr/bin/codesign',['--verify','--deep','--strict',target]);
 assert.deepEqual(await dbSnapshot(dbFile),snapshot);
 const backups=(await readdir(join(before.directory,'backups'))).filter(n=>!oldBackups.has(n)&&n.startsWith('manual-'));
 assert.equal(backups.length,1);assert.deepEqual(await dbSnapshot(join(before.directory,'backups',backups[0])),snapshot);
 assert.equal(downloadRequests,2);
 assert.deepEqual(errors,[]);
 checks.push('One Update now click downloaded, verified, atomically replaced and automatically restarted the app.');
 checks.push('New native app confirmed startup; old bundle was cleaned after confirmation.');
 checks.push('Complete SQLite state, revision, sound and daily goal preserved; recovery backup integrity passed.');
 const report={ok:true,from:oldVersion,to:expectedVersion,manifestRequests,downloadRequests,restartedPid:newProcess.pid,checks,errors};
 await import('node:fs/promises').then(fs=>fs.writeFile('test-results/mac-update-e2e.json',JSON.stringify(report,null,2)));
 console.log(JSON.stringify(report,null,2));successful=true;
}catch(e){
 console.error(e);console.error('Retained fixture:',root);
 if(page&&!page.isClosed())await page.screenshot({path:'test-results/mac-update-failure.png'}).catch(()=>{});
 process.exitCode=1;
}finally{
 if(application)await Promise.race([application.close().catch(()=>{}),sleep(10000)]);
 for(const p of running()){try{process.kill(p.pid,'SIGTERM');}catch{}}
 if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
 if(successful){await sleep(1000);await rm(root,{recursive:true,force:true});await rm(profile,{recursive:true,force:true});}
}
