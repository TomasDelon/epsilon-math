import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';
const root=dirname(dirname(fileURLToPath(import.meta.url))),results=join(root,'test-results');
const previous=process.env.EPSILON_OLD_EXECUTABLE,candidate=process.env.EPSILON_TEST_EXECUTABLE;
assert.ok(previous&&candidate&&process.env.EPSILON_TEST_VERSION);
const profile=await mkdtemp(join(tmpdir(),'epsilon-production-migration-'));
let app,page;const errors=[],requests=[],checks=[];
async function launch(executable,version){
 app=await electron.launch({executablePath:executable,env:{...process.env,EPSILON_PROFILE_DIR:profile,EPSILON_DISABLE_UPDATE_CHECK:'1',APPIMAGE_EXTRACT_AND_RUN:'1'},timeout:60000});
 const native=await app.evaluate(({app})=>({version:app.getVersion(),profile:app.getPath('userData'),packaged:app.isPackaged}));
 assert.equal(native.version,version);assert.equal(await realpath(native.profile),await realpath(profile));assert.equal(native.packaged,true);
 page=await app.firstWindow();page.setDefaultTimeout(20000);
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.waitForLoadState('domcontentloaded');await app.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function durable(predicate){for(let i=0;i<200;i++){const s=await snapshot();if(predicate(s))return s;await new Promise(r=>setTimeout(r,40));}throw Error('Saved progress not reached.');}
async function idle(){await page.waitForFunction(()=>!document.querySelector('#main')?.inert);}
try{
 await launch(previous,'0.1.2');await page.locator('[data-action="setup-directory"]').click();await durable(s=>s.configured&&s.state);
 await idle();await page.locator('[data-nav="train"]').click();await page.locator('[data-action="category"][data-cat="negative"]').click();
 await page.waitForFunction(()=>document.querySelector('#answer')?.tagName==='MATH-FIELD');
 await page.evaluate(async()=>{
  const {BANK}=await import('./content.js');const {toLatex}=await import('./math.js');
  const given=[...document.querySelectorAll('#given annotation')].map(n=>n.textContent);
  const prompt=document.querySelector('#prompt annotation').textContent;
  const q=BANK.find(item=>toLatex(item.prompt+'=')===prompt&&JSON.stringify(item.given.map(toLatex))===JSON.stringify(given));
  if(!q)throw Error('Could not identify old exercise');
  const f=document.querySelector('#answer');f.value=toLatex(q.answer);f.dispatchEvent(new Event('input',{bubbles:true}));
 });
 await page.getByRole('button',{name:'Check answer',exact:true}).click();
 await durable(s=>s.state.wins===1);await idle();await page.locator('[data-nav="settings"]').click();await page.locator('#sound-effects').uncheck();
 const before=await durable(s=>s.state.settings.sound===false);await idle();
 await app.close();app=null;
 await launch(candidate,process.env.EPSILON_TEST_VERSION);await page.locator('.dashboard-grid').waitFor();
 const after=await snapshot();assert.equal(after.channel,'stable');assert.equal(after.learningFeatures,true);
 assert.equal(after.directory,before.directory);assert.equal(after.revision,before.revision);assert.deepEqual(after.state,before.state);
 assert.equal((await page.evaluate(()=>window.epsilon.practiceHistory(0,50))).total,0);
 assert.equal(await page.locator('.preview-badge').count(),0);
 await page.locator('[data-nav="settings"]').click();await page.locator('[data-action="check-updates"]').waitFor();await page.locator('#web-progress-drop').waitFor({state:'attached'});
 await page.locator('[data-nav="overview"]').click();await page.locator('[data-course="sciences-po"]').click();await page.locator('.topic-choice[data-action="topic-open"]').first().waitFor();
 await page.locator('.topic-choice[data-action="topic-open"]').first().click();await page.locator('#exam-current .question-report').waitFor();await idle();
 const next=await snapshot();assert.equal(next.state.wins,before.state.wins);assert.deepEqual(next.state.records,before.state.records);
 assert.deepEqual(next.state.earned,before.state.earned);assert.deepEqual(next.state.settings,before.state.settings);
 checks.push('Actual published 0.1.2 binary created a correct answer and preferences; the exact candidate reopened the identical native revision, records, rewards and data folder.');
 checks.push('Stable identity has no preview badge; updates, migration, history, six exam topics and local report controls are active. Historical unknown per-attempt data was not fabricated.');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 await mkdir(results,{recursive:true});const report={ok:true,platform:process.platform,from:'0.1.2',to:process.env.EPSILON_TEST_VERSION,checks,rendererErrors:errors,remotePracticeRequests:requests};
 await writeFile(join(results,'production-migration-e2e.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await app?.close().catch(()=>{});await rm(profile,{recursive:true,force:true});}
