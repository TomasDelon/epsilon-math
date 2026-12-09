import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';
const root=dirname(dirname(fileURLToPath(import.meta.url))),temporary=await mkdtemp(join(tmpdir(),'epsilon-draft-recovery-e2e-')),results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
let application,page,legacy;
const checks=[],errors=[],requests=[],abruptTerminations=[];
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function durable(predicate,label='Expected a committed native snapshot.'){const deadline=Date.now()+15000;do{const saved=await snapshot();if(predicate(saved.state))return saved;await new Promise(resolve=>setTimeout(resolve,30));}while(Date.now()<deadline);assert.fail(label);}
const line=i=>page.locator('#mp-reasoning-editor .editor-row math-field').nth(i);
async function isolated(){const current=(await snapshot()).state;const {previewReasoning,previewCompound,previewExam,previewAdaptive,...rest}=current;assert.deepEqual(rest,legacy);return current;}
async function launch(){
 application=await electron.launch({...(executablePath?{executablePath}:{}),args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],env:{...process.env,EPSILON_PROFILE_DIR:temporary,EPSILON_DISABLE_UPDATE_CHECK:'1'},timeout:45000});
 if(executablePath)assert.equal(await application.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
 page=await application.firstWindow();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});page.on('dialog',d=>d.accept());
 await page.waitForLoadState('domcontentloaded');await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
async function open(category){await page.locator('[data-nav="overview"]').click();await chooseSkill(page,'[data-cat="'+category+'"]');await page.locator('#mp-current').waitFor();await page.waitForFunction(()=>!document.querySelector('#main')?.inert);}
async function setMath(field,value){await field.waitFor();await field.evaluate((el,v)=>{el.setValue(v);el.dispatchEvent(new Event('input',{bubbles:true}));},value);}
async function durableReasoning(values){await durable(s=>JSON.stringify(s.previewReasoning.draft.rows.map(r=>r.value))===JSON.stringify(values));}
async function abrupt(){
 // AppImage's extraction launcher can be a different process from Electron.
 // Kill the actual SQLite-owning main process, then let the launcher finish
 // extraction cleanup and release its streams before opening the same profile.
 const launcher=application.process(),native=await application.evaluate(({app})=>({pid:process.pid,profile:app.getPath('userData')}));
 assert.equal(await realpath(native.profile),await realpath(process.env.EPSILON_TEST_CHANNEL==='stable'?temporary:join(temporary,'preview')));
 assert.ok(Number.isSafeInteger(native.pid)&&native.pid>0&&native.pid!==process.pid);
 const closed=launcher.exitCode===null&&launcher.signalCode===null?new Promise(resolve=>launcher.once('close',resolve)):Promise.resolve();
 let deadline;
 try{
  process.kill(native.pid,'SIGKILL');
  await Promise.race([closed,new Promise((resolve,reject)=>{deadline=setTimeout(()=>reject(Error('AppImage launcher did not finish crash cleanup within 30 seconds.')),30000);})]);
 }finally{clearTimeout(deadline);}
 assert.throws(()=>process.kill(native.pid,0),error=>error.code==='ESRCH','The actual Electron main process must be gone.');
 abruptTerminations.push({mainPid:native.pid,launcherPid:launcher.pid,signal:'SIGKILL',isolatedProfile:true,launcherClosed:true});
 application=null;
 await launch();await page.locator('.dashboard-grid').waitFor();
}
async function installGate(){
 await application.evaluate(({ipcMain})=>{const original=ipcMain._invokeHandlers.get('data:save');ipcMain.removeHandler('data:save');let first=true;globalThis.__draftGateStarted=false;globalThis.__draftGateRelease=null;
 ipcMain.handle('data:save',async(...args)=>{if(first){first=false;globalThis.__draftGateStarted=true;await new Promise(resolve=>globalThis.__draftGateRelease=resolve);}return original(...args);});});
}
async function gateStarted(){for(let i=0;i<80;i++){if(await application.evaluate(()=>globalThis.__draftGateStarted))return;await new Promise(resolve=>setTimeout(resolve,25));}throw Error('Background save did not reach native gate.');}
async function releaseGate(){await application.evaluate(()=>{globalThis.__draftGateRelease();globalThis.__draftGateRelease=null;});}
try{
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();await page.locator('[data-course="sciences-po"]').click();await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();legacy=(await snapshot()).state;
 await open('test-free-derivative');await line(0).waitFor();await line(0).evaluate(el=>{el.dataset.testIdentity='same-live-field';el.focus();});
 await page.waitForFunction(()=>document.activeElement===document.querySelector('#mp-reasoning-editor math-field'));
 // Check an actual text atom after typing. An empty quote switch need not yet
 // expose a text-mode caret in MathLive's public mode getter.
 await page.keyboard.type('"unfinished text');
 assert.equal(await line(0).evaluate(el=>el.mode),'text');
 assert.equal(await line(0).evaluate(el=>el.getValue()),'\\text{unfinished text}');
 await page.locator('[data-mp-action="keyboard"]').click();await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible);
 const live=await line(0).evaluate(el=>({value:el.getValue(),selection:el.selection,mode:el.mode}));await durableReasoning([live.value]);
 assert.equal(await line(0).getAttribute('data-test-identity'),'same-live-field');assert.equal(await line(0).evaluate(el=>el.mode),live.mode);
 assert.deepEqual(await line(0).evaluate(el=>el.selection),live.selection);assert.equal(await line(0).evaluate(el=>document.activeElement===el),true);
 assert.equal(await page.evaluate(()=>window.mathVirtualKeyboard.visible),true);assert.equal(await page.locator('#main').evaluate(el=>el.inert),false);
 // A real cursor movement establishes an explicit undo group. Background save
 // must preserve it; it must not be required to split a single typing burst.
 await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowRight');
 assert.equal(await line(0).evaluate(el=>el.getValue()),live.value);
 await page.keyboard.type('!');const withBang=await line(0).evaluate(el=>el.getValue());assert.notEqual(withBang,live.value);await durableReasoning([withBang]);assert.equal(await line(0).getAttribute('data-test-identity'),'same-live-field');
 await page.keyboard.press(process.platform==='darwin'?'Meta+z':'Control+z');await page.waitForFunction(expected=>document.querySelector('#mp-reasoning-editor math-field').getValue()===expected,live.value);await durableReasoning([live.value]);
 await abrupt();await open('test-free-derivative');assert.equal(await line(0).evaluate(el=>el.getValue()),live.value);assert.equal((await isolated()).previewReasoning.results.length,0);
 checks.push('Confirmed SQLite idle save survives SIGKILL and restart. Native field identity, caret/selection, text mode, visible shared keyboard, continued typing and undo remain intact across background saves; no result or mastery is recorded.');
 await line(0).evaluate(el=>el.dataset.testIdentity='preference-race-field');await installGate();await setMath(line(0),'x+1');await gateStarted();
 assert.equal(await page.locator('#main').evaluate(el=>el.inert),false);await setMath(line(0),'x+2');
 const theme=await page.evaluate(()=>document.documentElement.dataset.theme==='dark'?'light':'dark');await page.locator('[data-action="theme-toggle"]').click();
 assert.equal(await page.locator('#main').evaluate(el=>el.inert),true);await releaseGate();
 await durable(s=>s.settings.theme===theme&&s.previewReasoning.draft.rows[0].value==='x+2');
 legacy.settings.theme=theme;await page.waitForFunction(()=>!document.querySelector('#main')?.inert);assert.equal(await line(0).getAttribute('data-test-identity'),'preference-race-field');assert.equal(await line(0).evaluate(el=>el.getValue()),'x+2');await isolated();
 // Undo can return to the saved value while a different draft is still writing.
 await installGate();await setMath(line(0),'x+9');await gateStarted();await setMath(line(0),'x+2');
 await page.locator('[data-nav="overview"]').click();assert.equal(await page.locator('#main').evaluate(el=>el.inert),true);await releaseGate();await page.locator('.skill-browser').waitFor();
 assert.equal((await isolated()).previewReasoning.draft.rows[0].value,'x+2');await open('test-free-derivative');assert.equal(await line(0).evaluate(el=>el.getValue()),'x+2');
 await installGate();await setMath(line(0),"C'(x)=3-\\frac{48}{x^2}");await gateStarted();
 await page.locator('#mp-reasoning-editor [data-role="add-math"]').click();await setMath(line(1),'=\\frac{3x^2-48}{x^2}');const submitted=await page.locator('#mp-reasoning-editor math-field').evaluateAll(fields=>fields.map(el=>el.getValue()));
 await page.locator('#mp-check').click();assert.equal(await page.locator('.mp-correction').count(),0);await releaseGate();await page.locator('#mp-current .mp-correction').waitFor();
 let s=(await isolated()).previewReasoning;assert.equal(s.results.length,1);assert.equal(s.results[0].outcome,'correct');assert.deepEqual(s.results[0].raw.rows.map(r=>r.value),submitted);
 await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,800)));s=(await isolated()).previewReasoning;assert.equal(s.phase,'feedback');assert.equal(s.results.length,1);assert.deepEqual(s.draft.rows.map(r=>r.value),submitted);
 checks.push('A delayed native background write cannot overwrite newer typing plus a simultaneous theme change or answer submission. Foreground operations wait, rebase unrelated fields and commit exactly one final result; the idle save does not later roll it back.');
 await open('test-free-study');await page.locator('[data-mp-action="reveal"]').click();await page.locator('.mp-correction').waitFor();await page.locator('[data-mp-action="continue"]').click();await page.locator('#mp-current[data-mp-part="signs"]').waitFor();
 await application.evaluate(({ipcMain})=>{const original=ipcMain._invokeHandlers.get('data:save');ipcMain.removeHandler('data:save');let first=true;ipcMain.handle('data:save',(...args)=>{if(first){first=false;throw Error('Draft E2E intentional background failure');}return original(...args);});});
 await page.locator('#mp-table-editor [data-action="add-point"]').click();await setMath(page.locator('#mp-table-editor [data-path="points.1"] math-field'),'4');
 await page.locator('[data-action="retry-save"]').waitFor();assert.equal(await page.locator('#main').evaluate(el=>el.inert),false);assert.equal(await page.locator('#mp-current .mp-correction').count(),0);
 const tableField=page.locator('#mp-table-editor [data-path="points.1"] math-field');await tableField.evaluate(el=>el.dataset.testIdentity='retained-table-field');
 await page.locator('#mp-table-editor [data-path="pointSigns.0"] select').selectOption('-');await page.locator('#mp-table-editor [data-path="intervalSigns.0"] select').selectOption('-');
 await page.locator('[data-action="retry-save"]').click();await durable(s=>{const d=s.previewCompound.draft;return d.points[1]==='4'&&d.pointSigns[0]==='-'&&d.intervalSigns[0]==='-';});
 assert.equal(await tableField.getAttribute('data-test-identity'),'retained-table-field');assert.equal(await page.locator('#save-status').isVisible(),false);assert.equal((await isolated()).previewCompound.results.length,1);
 await page.locator('[data-nav="overview"]').click();await page.getByRole('button',{name:'Choose',exact:true}).click();await page.locator('[data-action="exam-open"]').click();
 await page.locator('#exam-paper').selectOption('sp-exam-c-v1');await page.locator('#exam-start-form button[type="submit"]').click();await page.locator('.exam-navigator > summary').click();await page.locator('[data-exam-action="question"][data-question="17"]').click();await page.locator('#exam-reasoning math-field').waitFor();
 await setMath(page.locator('#exam-reasoning math-field').first(),"f'(x)=18x^2-10x+1");const examRaw=await page.locator('#exam-reasoning math-field').first().evaluate(el=>el.getValue());
 await durable(s=>s.previewExam.answers[17].rows[0].value===examRaw);
 await abrupt();assert.equal((await snapshot()).state.previewExam.answers[17].rows[0].value,examRaw,'SQLite exam raw after SIGKILL');await open('test-free-study');assert.equal(await page.locator('#mp-table-editor [data-path="points.1"] math-field').evaluate(el=>el.getValue()),'4');assert.equal(await page.locator('#mp-table-editor [data-path="pointSigns.0"] select').inputValue(),'-');
 await page.locator('[data-nav="overview"]').click();await page.getByRole('button',{name:'Choose',exact:true}).click();await page.locator('[data-action="exam-open"]').click();await page.locator('#exam-reasoning math-field').waitFor();assert.equal((await snapshot()).state.previewExam.answers[17].rows[0].value,examRaw,'SQLite exam raw after navigation');await page.waitForFunction(raw=>document.querySelector('#exam-reasoning math-field').getValue()===raw,examRaw);assert.equal(await page.locator('#exam-reasoning math-field').first().evaluate(el=>el.getValue()),examRaw);
 assert.equal((await isolated()).previewExam.results.length,0);assert.equal(await page.locator('#exam-correction').count(),0);
 checks.push('A failed idle table save leaves the editor live, shows Retry and retains later edits. Retry preserves actual field nodes. Confirmed partial table and unsubmitted exam drafts both survive abrupt termination; neither causes automatic correction or progress credit.');
 await page.locator('[data-nav="overview"]').click();await chooseSkill(page,'[data-cat="test-distribution-derivative"]');await page.locator('#lesson-answer').waitFor();await page.waitForFunction(()=>!document.querySelector('#main')?.inert);
 await setMath(page.locator('#lesson-answer'),'x+2');await durable(s=>s.previewAdaptive.draft==='x+2');
 await installGate();await setMath(page.locator('#lesson-answer'),'x+9');await gateStarted();await setMath(page.locator('#lesson-answer'),'x+2');
 await page.locator('[data-lesson="exit"]').click();assert.equal(await page.locator('#main').evaluate(el=>el.inert),true);await releaseGate();await page.locator('.course-setup').waitFor();
 assert.equal((await isolated()).previewAdaptive.draft,'x+2');
 checks.push('Adaptive Finish retains the live adapter through a delayed save: undoing back to the previously saved value is captured after the older write settles, before navigation disposes the editor.');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);const report={ok:true,platform:process.platform,kind,checks,abruptTerminations,rendererErrors:errors,remotePracticeRequests:requests};await writeFile(join(results,'draft-recovery-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){
 await page?.screenshot({path:join(results,'draft-recovery-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});await writeFile(join(results,'draft-recovery-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,abruptTerminations,errors,requests},null,2));throw error;
}finally{await application?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
