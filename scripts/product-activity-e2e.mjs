import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,stat} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';
import {SCIENCES_PO_FORMS} from '../src/renderer/sciences-po-papers.js';
const root=dirname(dirname(fileURLToPath(import.meta.url))),temporary=await mkdtemp(join(tmpdir(),'epsilon-product-e2e-')),results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
const checks=[],errors=[],requests=[];
const original=JSON.parse(await readFile(join(root,'tests/fixtures/web-export-synthetic.json'),'utf8'));
let app,page;
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function durable(predicate){for(let i=0;i<200;i++){const s=(await snapshot()).state;if(predicate(s))return s;await new Promise(r=>setTimeout(r,40));}throw Error('Native progress did not reach expected state');}
const idle=()=>page.waitForFunction(()=>!document.querySelector('#main')?.inert);
async function launch(){
 app=await electron.launch({...(executablePath?{executablePath}:{}),args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],env:{...process.env,EPSILON_PROFILE_DIR:join(temporary,'profile'),EPSILON_DISABLE_UPDATE_CHECK:'1'},timeout:45000});
 if(executablePath)assert.equal(await app.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
 page=await app.firstWindow();page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.waitForLoadState('domcontentloaded');await app.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
async function settings(id){
 await page.locator('[data-nav="settings"]').click();await idle();
 const section=page.locator('#'+id);await section.waitFor();
 if(!await section.evaluate(el=>el.open))await section.locator(':scope > summary').click();
 return section;
}
async function drop(text,name='epsilon-math-progress.json'){
 await page.locator('#web-progress-drop').evaluate((el,{text,name})=>{
  const data=new DataTransfer();data.items.add(new File([text],name,{type:'application/json'}));
  el.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:data}));
  el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data}));
 },{text,name});
}
try{
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
 await page.locator('[data-course="sciences-po"]').click();await page.locator('.skill-browser').waitFor();
 await page.locator('[data-action="topic-open"][data-topic="sequences"]').click();await page.locator('#exam-current').waitFor();await idle();
 const part=SCIENCES_PO_FORMS.A[0].parts[0],paper=SCIENCES_PO_FORMS.A[0];
 const field=page.locator('#exam-current math-field').first();await field.waitFor();
 await field.evaluate(el=>{el.setValue('n\\ge0');el.dispatchEvent(new Event('input',{bubbles:true}));});
 const saved=await durable(s=>JSON.stringify(s.previewTopicPractice?.records[paper.id]?.answers[0]??null).includes('ge'));
 const originalTopic=structuredClone(saved.previewTopicPractice);
 const section=await settings('web-migration');
 await drop(JSON.stringify(original));
 const migrated=await durable(s=>s.attempts===original.attempts&&typeof s.webMigration==='string');
 assert.equal(migrated.xp,original.xp);assert.equal(migrated.wins,original.wins);assert.deepEqual(migrated.records,original.records);assert.deepEqual(migrated.previewTopicPractice,originalTopic);
 await page.locator('#web-import-status').getByText('Progress imported.',{exact:true}).waitFor();
 await idle();const revision=(await snapshot()).revision;
 await drop(JSON.stringify(original));await page.locator('#web-import-status').getByText('Already imported.',{exact:true}).waitFor();
 assert.equal((await snapshot()).revision,revision);
 await drop('{"version":1,"records":{},"attempts":999,"xp":5,"independent":0}');
 await page.locator('#toast').getByText(/totals do not match/).waitFor();
 assert.deepEqual((await snapshot()).state,migrated);
 assert.equal((await page.evaluate(()=>window.epsilon.practiceHistory(0,50))).total,0);
 checks.push('Actual old web export fixture imported through a visible drop zone; exact algebra totals, records and rewards preserved. Existing desktop draft remains exact. Repeat import is idempotent and invalid totals leave the snapshot unchanged. No historical timing fabricated.');
 await settings('web-migration');await page.screenshot({path:join(results,'product-migration-'+kind+'.png'),fullPage:true});
 // Add a comment to an actual question; no grade or answer mutation.
 await page.locator('[data-nav="overview"]').click();await page.locator('[data-action="topic-open"][data-topic="sequences"]').click();await page.locator('#exam-current').waitFor();await idle();
 await page.locator('#exam-current .question-report').click();await page.locator('#question-report-dialog[open]').waitFor();
 const comment='Synthetic feedback <script>not executable</script>';
 await page.locator('#question-report-text').fill(comment);
 await page.locator('#question-report-dialog').screenshot({path:join(results,'product-feedback-dialog-'+kind+'.png')});
 await page.locator('#question-report-dialog [type=submit]').click();await page.locator('#question-report-dialog').waitFor({state:'hidden'});
 const reports=await page.evaluate(()=>window.epsilon.questionFeedback());
 assert.equal(reports.length,1);assert.equal(reports[0].questionId,part.id);assert.equal(reports[0].paperId,paper.id);assert.equal(reports[0].comment,comment);
 assert.deepEqual((await snapshot()).state.previewTopicPractice,originalTopic);
 // Actual foreground time is accumulated on the question then committed with
 // a real manual comparison. Test wait is measured, not supplied to history.
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].focus());
 await page.waitForFunction(()=>document.hasFocus());
 await page.waitForTimeout(1200);
 await page.locator('[data-exam-action="check-question"]').click();await page.locator('#exam-correction').waitFor();await idle();
 const after=await durable(s=>!!s.previewTopicPractice.records[paper.id].results[0]);
 const h=await page.evaluate(()=>window.epsilon.practiceHistory(0,50));
 assert.equal(h.total,1);assert.equal(h.items[0].questionId,part.id);assert.equal(h.items[0].grading,'manual');assert.ok(h.items[0].durationMs>=1000,JSON.stringify(h.items[0]));assert.deepEqual(h.items[0].raw,after.previewTopicPractice.records[paper.id].answers[0]);
 await page.locator('[data-exam-action="self-review"][data-choice="needs-practice"]').click();await durable(s=>s.previewTopicPractice.records[paper.id].selfReviews[part.id]==='needs-practice');
 const reviewed=await page.evaluate(()=>window.epsilon.practiceHistory(0,50));assert.equal(reviewed.total,1);assert.equal(reviewed.items[0].assessment.selfReview,'needs-practice');assert.equal(reviewed.items[0].durationMs,h.items[0].durationMs);
 checks.push('A real question comment saves locally without changing learning progress. Actual foreground time and submitted answer commit with manual assessment. Explicit self-review updates the same attempt, not a second grade.');
 await settings('practice-history');await page.locator('#practice-history-list .history-entry').waitFor();
 await page.screenshot({path:join(results,'product-history-'+kind+'.png'),fullPage:true});
 await settings('question-feedback');await page.locator('#question-feedback-list .feedback-comment').waitFor();assert.equal(await page.locator('.feedback-comment').textContent(),comment);assert.equal(await page.locator('#question-feedback-list script').count(),0);
 // Route the ordinary native save dialog to an isolated test file. No
 // external upload, no developer private key required on CI.
 const encrypted=join(temporary,'feedback.encrypted.json'),history=join(temporary,'history.json');
 await app.evaluate(({dialog},dest)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:dest});},encrypted);
 await page.locator('[data-action="export-feedback"]').click();await idle();
 const envelope=JSON.parse(await readFile(encrypted,'utf8'));assert.equal(envelope.format,'epsilon-math-feedback-encrypted-v1');assert.ok(envelope.wrappedKey&&envelope.tag&&envelope.ciphertext);assert.ok(!JSON.stringify(envelope).includes(comment));assert.ok(!JSON.stringify(envelope).includes(part.id));
 await settings('practice-history');await app.evaluate(({dialog},dest)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:dest});},history);
 await page.locator('[data-action="export-history"]').click();await idle();const exported=JSON.parse(await readFile(history,'utf8'));assert.equal(exported.attempts.length,1);assert.deepEqual(exported.attempts[0],reviewed.items[0]);assert.equal(exported.algebraAggregate.attempts,original.attempts);assert.ok(!JSON.stringify(exported).includes(comment));
 await app.close();app=null;await launch();await page.locator('.skill-browser').waitFor();
 assert.equal((await page.evaluate(()=>window.epsilon.questionFeedback()))[0].comment,comment);
 assert.deepEqual(await page.evaluate(()=>window.epsilon.practiceHistory(0,50)),reviewed);
 assert.deepEqual((await snapshot()).state.records,original.records);
 checks.push('History and comments survive process restart. Local native export produces only ciphertext for feedback; history export contains exact recorded attempts and algebra aggregates, not feedback. No report is sent to any remote service.');
 // Verify the actual native backup includes the journal, not just the snapshot.
 const backup=await page.evaluate(()=>window.epsilon.backup());
 const db=new DatabaseSync(backup,{readOnly:true});
 try{
  assert.equal(db.prepare('PRAGMA quick_check').get().quick_check,'ok');
  assert.equal(db.prepare('SELECT count(*) AS n FROM practice_history').get().n,1);
  assert.equal(db.prepare('SELECT count(*) AS n FROM question_feedback').get().n,1);
  assert.deepEqual(JSON.parse(db.prepare('SELECT snapshot FROM progress').get().snapshot).records,original.records);
 }finally{db.close();}
 // A selected export path may not replace an application-owned configuration.
 await settings('practice-history');
 const protectedFile=join((await snapshot()).directory,'..','config.json');
 const previousConfig=await readFile(protectedFile);
 await app.evaluate(({dialog},dest)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:dest});},protectedFile);
 await page.locator('[data-action="export-history"]').click();await idle();
 await page.locator('#toast').getByText(/outside the application data directory/).waitFor();
 assert.deepEqual(await readFile(protectedFile),previousConfig);
 // Restore an earlier learning snapshot by the real native import route.
 // The local journal and feedback are retained, and old self-review does not
 // overwrite the already recorded newer explicit self-review.
 const earlier=join(temporary,'earlier-progress.json');
 await writeFile(earlier,JSON.stringify(migrated));
 await app.evaluate(({dialog},dest)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[dest]});dialog.showMessageBox=async()=>({response:1,checkboxChecked:false});},earlier);
 await settings('settings-data');await page.locator('[data-action="import"]').click();
 await page.locator('.skill-browser').waitFor();await idle();
 assert.deepEqual((await snapshot()).state.previewTopicPractice,originalTopic);
 assert.deepEqual(await page.evaluate(()=>window.epsilon.practiceHistory(0,50)),reviewed);
 assert.deepEqual(await page.evaluate(()=>window.epsilon.questionFeedback()),reports);
 checks.push('Verified native SQLite backup contains exact progress, history and reports. Export over managed configuration is refused. Restoring an earlier progress JSON preserves later recorded history and comments without corrupting current learning records.');

 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};
 await writeFile(join(results,'product-activity-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){await page?.screenshot({path:join(results,'product-activity-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});await writeFile(join(results,'product-activity-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));throw error;}
finally{await app?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
