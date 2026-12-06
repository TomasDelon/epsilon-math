import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';
const root=dirname(dirname(fileURLToPath(import.meta.url))),temporary=await mkdtemp(join(tmpdir(),'epsilon-exam-e2e-')),results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
let application,page,legacy,acceptDialog=true;
const checks=[],errors=[],requests=[],dialogs=[];
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function durable(predicate){const deadline=Date.now()+15000;do{const saved=await snapshot();if(predicate(saved.state))return saved;await new Promise(resolve=>setTimeout(resolve,30));}while(Date.now()<deadline);assert.fail('Expected a committed native snapshot.');}
const click=(action,extra='')=>page.locator('[data-exam-action="'+action+'"]'+extra).click();
const line=i=>page.locator('#exam-reasoning .editor-row math-field').nth(i);
async function state(){const {previewExam,...rest}=(await snapshot()).state;assert.deepEqual(rest,legacy,'Exam work must preserve original progress, course and preferences.');return previewExam;}
async function launch(){
 application=await electron.launch({...(executablePath?{executablePath}:{}),args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],env:{...process.env,EPSILON_PROFILE_DIR:temporary},timeout:45000});
 if(executablePath)assert.equal(await application.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
 page=await application.firstWindow();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 page.on('dialog',async d=>{dialogs.push(d.message());if(acceptDialog)await d.accept();else await d.dismiss();});
 await page.waitForLoadState('domcontentloaded');await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
async function ready(id){await page.locator('#exam-current[data-exam-part="'+id+'"]').waitFor();await page.waitForFunction(()=>!document.querySelector('#main')?.inert);}
async function open(){
 await page.locator('[data-nav="overview"]').click();
 if(!(await page.locator('[data-action="exam-open"]').count()))await page.getByRole('button',{name:'Choose',exact:true}).click();
 await page.locator('[data-action="exam-open"]').click();
}
async function start(id,duration='0'){
 await page.locator('#exam-start-form').waitFor();await page.locator('#exam-paper').selectOption(id);await page.locator('#exam-duration').selectOption(duration);
 await page.locator('#exam-start-form button[type="submit"]').click();await page.locator('#exam-current').waitFor();await page.waitForFunction(()=>!document.querySelector('#main')?.inert);
}
async function navigate(index,id){await click('question','[data-question="'+index+'"]');await ready(id);}
async function setMath(locator,value){await locator.waitFor();await locator.evaluate((field,text)=>{field.setValue(text);field.dispatchEvent(new Event('input',{bubbles:true}));},value);}
async function reasoning(values){
 await page.locator('#exam-reasoning math-field').first().waitFor();await page.locator('#exam-reasoning [data-role="reset"]').click();
 for(let i=0;i<values.length;i++){if(i)await page.locator('#exam-reasoning [data-role="add-math"]').click();await setMath(line(i),values[i]);}
}
async function point(index,value){await setMath(page.locator('#exam-table [data-path="points.'+index+'"] math-field'),value);}
async function tableChoice(path,value){await page.locator('#exam-table [data-path="'+path+'"] select').selectOption(value);}
async function noDisclosure(){
 assert.equal(await page.locator('#exam-correction,.mp-facts,.mp-solution').count(),0);assert.equal((await state()).results.length,0);assert.equal((await state()).phase,'answering');
 assert.equal(await page.locator('[data-mp-action="reveal"]:visible,[data-role="check"]:visible,[data-table-issue]').count(),0);
}
async function layouts(name){
 for(const theme of ['light','dark']){
  await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  for(const width of [1180,800,640,360]){
   await page.setViewportSize({width,height:840});
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const overflow=await page.evaluate(()=>({page:document.documentElement.scrollWidth,inner:innerWidth,bad:[...document.querySelectorAll('.exam-question-nav,.mp-math-line,.reasoning-surface .workspace')].filter(el=>el.clientWidth>0&&(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2)).map(el=>el.className)}));
   assert.ok(overflow.page<=overflow.inner+1,name+' '+theme+' '+width+' '+JSON.stringify(overflow));assert.deepEqual(overflow.bad,[],name+' '+theme+' '+width);
  }
  await page.screenshot({path:join(results,'exam-'+name+'-'+theme+'-'+kind+'.png'),fullPage:true});
 }
 await page.setViewportSize({width:1180,height:840});
}
async function finalSubmit(){await click('submit');await page.locator('#exam-summary').waitFor();await page.waitForFunction(()=>!document.querySelector('#main')?.inert);}
try{
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
 await page.locator('[data-course="sciences-po"]').click();await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();
 legacy=(await snapshot()).state;assert.equal(await page.locator('[data-nav]').count(),4);
 await open();await page.locator('#exam-start-form').waitFor();assert.equal(await page.locator('#exam-paper option').count(),4);await layouts('setup');
 await start('exam-functions-b-v1','30');await ready('derivative');await noDisclosure();
 assert.equal(await page.locator('[data-mp-field]').count(),0,'The derivative is one whole free-response question.');
 await reasoning(["C'(x)=2+\\frac{50}{x^2}"]);await navigate(1,'signs');await noDisclosure();
 assert.equal(await page.locator('#exam-table [data-path^="points."] math-field').count(),2);
 await page.locator('#exam-table [data-action="add-point"]').click();await point(1,'5');await tableChoice('pointSigns.0','-');
 await application.close();application=null;await launch();await page.locator('.dashboard-grid').waitFor();await open();await ready('signs');
 let s=await state();assert.equal(s.answers[1].points[1],'5');assert.equal(s.answers[1].pointSigns[0],'-');assert.equal(s.results.length,0);
 await tableChoice('pointSigns.1','0');await tableChoice('pointSigns.2','+');await tableChoice('intervalSigns.0','-');await tableChoice('intervalSigns.1','+');await layouts('table');
 await navigate(2,'variation');await page.locator('#exam-table [data-action="add-point"]').click();await point(1,'5');
 for(const [i,v] of ['56','24','29'].entries())await setMath(page.locator('#exam-table [data-path="values.'+i+'"] math-field'),v);
 await tableChoice('directions.0','decreasing');await tableChoice('directions.1','increasing');await noDisclosure();
 await navigate(3,'optimum');await setMath(page.locator('[data-mp-field="quantity"]'),'500');await page.locator('[data-mp-field="quantityUnit"]').selectOption('items');
 await setMath(page.locator('[data-mp-field="cost"]'),'24');await page.locator('[data-mp-field="costUnit"]').selectOption('eur-per-item');
 await navigate(4,'interpretation');await page.locator('[data-mp-field="explanation"] textarea.written-prose').fill('Average cost decreases from 100 to 500 items and increases from 500 to 1000 items. The minimum is EUR24 per item. This relationship does not establish an economic cause.');
 await navigate(0,'derivative');await reasoning(["C'(x)=2-\\frac{50}{x^2}",'=\\frac{2x^2-50}{x^2}']);
 await navigate(4,'interpretation');await noDisclosure();
 await page.evaluate(async()=>{window.__examTestClock=Date.now;const s=(await window.epsilon.bootstrap()).state.previewExam;Date.now=()=>s.startedAt+31*60000;});
 await page.getByText('Time target reached. Your answers remain editable.',{exact:true}).waitFor();assert.equal((await state()).phase,'answering');
 await page.evaluate(()=>{Date.now=window.__examTestClock;delete window.__examTestClock;});
 acceptDialog=false;await click('submit');assert.equal(await page.locator('#exam-correction').count(),0);assert.equal((await state()).phase,'answering');acceptDialog=true;
 const before=(await state()).answers;
 await application.evaluate(({ipcMain})=>{const original=ipcMain._invokeHandlers.get('data:save');if(typeof original!=='function')throw Error('Missing native save handler.');ipcMain.removeHandler('data:save');let first=true;ipcMain.handle('data:save',(...args)=>{if(first){first=false;throw Error('Exam E2E intentional save failure');}return original(...args);});});
 await click('submit');await page.locator('[data-action="retry-save"]').waitFor();assert.equal(await page.locator('#exam-correction').count(),0);assert.equal((await state()).phase,'answering');
 await page.locator('[data-action="retry-save"]').click();await page.locator('#exam-summary').waitFor();s=await state();assert.equal(s.results.length,5);assert.deepEqual(s.results.map(r=>r.status),['correct','correct','correct','correct','manual']);assert.deepEqual(s.answers,before);
 assert.equal(await page.locator('[data-exam-action="submit"]').count(),0);assert.equal(await page.locator('[data-mp-field]').count(),0);
 await click('self-review','[data-choice="not-sure"]');await durable(s=>s.previewExam.selfReviews.interpretation==='not-sure');
 await navigate(0,'derivative');assert.equal(await line(0).evaluate(el=>el.readOnly),true);assert.ok(await page.locator('.row-status').count()>=2);await layouts('feedback');
 const held=await state();await application.close();application=null;await launch();await page.locator('.dashboard-grid').waitFor();await open();await ready('derivative');assert.deepEqual(await state(),held);
 checks.push('A fresh whole-question paper stores raw answers, navigates freely and survives graceful restart. No correction, hint, supplied fact or grade appears before final submission. Timer expiry is advisory; cancel retains editing. An intentional native save failure discloses nothing, and Retry commits one immutable paper with separate manual review.');
 await click('new');await start('exam-foundations-a-v1');await ready('arithmetic-sum');assert.equal((await state()).history.length,1);
 await reasoning(['S_{18}=18(7+75)/2','=738']);await navigate(1,'expansion');await reasoning(['-6x+15+2x+8','=-4x+23']);
 await navigate(2,'quadratic-equation');await reasoning(['(x-3)(x-4)=0','S=\\{3,4\\}']);await noDisclosure();
 await navigate(3,'rational-equation');await reasoning(['x+3=0','S=\\{-3\\}']);
 await navigate(4,'tangent');await reasoning(["f'(x)=2x",'f(2)=5','y=4(x-2)+5']);
 await navigate(5,'partial-derivative');await reasoning(['F_x=2(3x+y)']);
 await navigate(6,'sign-explanation');await page.locator('[data-mp-field="explanation"] textarea.written-prose').fill('The two linear factors have the same sign outside the roots and opposite signs between them. The product is zero at each root.');
 await finalSubmit();s=await state();assert.deepEqual(s.results.map(r=>r.status),['unverified','correct','correct','correct','unverified','unverified','manual']);
 assert.equal(s.results[2].assessment.scope,'finite-rational-solution-sets');assert.equal(s.results[3].assessment.scope,'finite-rational-solution-sets');assert.ok(s.results.every(r=>r.methodCertified===false));
 await click('self-review','[data-choice="matches"]');await durable(s=>s.previewExam.selfReviews['sign-explanation']==='matches');
 const current=await state();await page.locator('.exam-history summary').click();await click('archive','[data-archive="0"]');await ready('derivative');
 assert.match(await page.locator('.mp-statement h1').textContent(),/function study B/);assert.equal(await line(0).evaluate(el=>el.readOnly),true);assert.deepEqual(await state(),current);
 await navigate(1,'signs');assert.equal(await page.locator('#exam-table select:not(:disabled)').count(),0);
 await click('current');await ready('sign-explanation');assert.deepEqual(await state(),current);
 const beforeFollowUp=(await snapshot()).state;
 await click('practice','[data-practice-skill="S.asum"]');await page.locator('.adaptive-lesson').waitFor();await page.waitForFunction(()=>!document.querySelector('#main')?.inert);
 const followUp=(await snapshot()).state;assert.deepEqual(followUp.previewExam,beforeFollowUp.previewExam);assert.equal(followUp.previewCourse.session.skill,'S.asum');assert.equal(followUp.previewCourse.session.observations.length,0);assert.deepEqual(followUp.previewCourse.history,beforeFollowUp.previewCourse.history);
 const {previewCourse:changedCourse,...heldRest}=followUp,{previewCourse:oldCourse,...beforeRest}=beforeFollowUp;assert.deepEqual(heldRest,beforeRest);legacy.previewCourse=changedCourse;
 await page.locator('[data-lesson="exit"]').click();await page.locator('.course-setup').waitFor();await open();await ready('sign-explanation');assert.deepEqual(await state(),current);
 checks.push('Follow-up practice opens the mapped existing arithmetic-sum skill with fresh questions and zero new observations. The submitted exam, manual review, original progress and earlier course history remain unchanged until the learner actually practises.');
 await click('new');await start('exam-functions-c-v1','60');await ready('derivative');s=await state();assert.equal(s.history.length,2);assert.equal(s.results.length,0);assert.equal(s.answers[0].rows[0].value,'');
 assert.equal(s.history[0].selfReviews.interpretation,'not-sure');assert.equal(s.history[1].selfReviews['sign-explanation'],'matches');await noDisclosure();
 checks.push('The mixed paper exercises arithmetic sums, free expansion, complete quadratic/rational solution sets, free tangent and partial-derivative calculations with exact final-expression checks. Their methods and written justification remain explicitly manual. Submitted papers and self-review remain accessible as read-only history when a fresh distinct paper starts.');
 await finalSubmit();
 for(let i=0;i<6;i++){await click('new');await start('exam-functions-c-v1');await finalSubmit();}
 const fullHistory=(await snapshot()).state;assert.equal(fullHistory.previewExam.history.length,8);
 await click('new');await page.locator('#exam-paper').selectOption('exam-foundations-a-v1');await page.locator('#exam-duration').selectOption('30');
 await page.locator('#exam-start-form button[type="submit"]').click();await page.getByText('The saved paper history is full. Export your progress before starting another paper.',{exact:true}).waitFor();
 assert.deepEqual((await snapshot()).state,fullHistory);
 const exportedFile=join(temporary,'all-progress-before-new-history.json');
 await application.evaluate(({ipcMain,dialog},file)=>{
  const original=ipcMain._invokeHandlers.get('data:export');ipcMain.removeHandler('data:export');globalThis.__examExportMode='cancel';globalThis.__examExportCalls=0;
  dialog.showSaveDialog=async()=>globalThis.__examExportMode==='cancel'?{canceled:true}:{canceled:false,filePath:file};
  ipcMain.handle('data:export',(...args)=>{globalThis.__examExportCalls++;if(globalThis.__examExportMode==='fail')throw Error('Exam E2E intentional export failure');return original(...args);});
 },exportedFile);
 acceptDialog=false;await click('export-start');assert.equal(await application.evaluate(()=>globalThis.__examExportCalls),0);assert.deepEqual((await snapshot()).state,fullHistory);acceptDialog=true;
 await click('export-start');await page.getByText('No new paper started. Your exam history is unchanged.',{exact:true}).waitFor();assert.equal(await application.evaluate(()=>globalThis.__examExportCalls),1);assert.deepEqual((await snapshot()).state,fullHistory);
 await application.evaluate(()=>globalThis.__examExportMode='fail');await click('export-start');await page.waitForFunction(()=>!document.querySelector('#main')?.inert);assert.equal(await application.evaluate(()=>globalThis.__examExportCalls),2);assert.deepEqual((await snapshot()).state,fullHistory);
 await application.evaluate(({ipcMain})=>{globalThis.__examExportMode='save';const original=ipcMain._invokeHandlers.get('data:save');ipcMain.removeHandler('data:save');let first=true;ipcMain.handle('data:save',(...args)=>{if(first){first=false;throw Error('Exam E2E intentional post-export save failure');}return original(...args);});});
 await click('export-start');await page.locator('[data-action="retry-save"]').waitFor();assert.deepEqual((await snapshot()).state,fullHistory);assert.deepEqual(JSON.parse(await readFile(exportedFile,'utf8')),fullHistory);
 await page.locator('[data-action="retry-save"]').click();await ready('arithmetic-sum');s=await state();
 assert.equal(s.phase,'answering');assert.equal(s.timerMinutes,30);assert.equal(s.history.length,1);assert.deepEqual(s.history[0],{...fullHistory.previewExam,history:[]});assert.equal(await application.evaluate(()=>globalThis.__examExportCalls),3);await noDisclosure();
 const archive=JSON.parse(await readFile(exportedFile,'utf8'));assert.equal(archive.previewExam.history.length,8);assert.equal(archive.previewExam.history[0].selfReviews.interpretation,'not-sure');assert.equal(archive.previewExam.history[1].selfReviews['sign-explanation'],'matches');
 checks.push('A full nine-paper archive has a concrete continuation path. Cancelling the confirmation or native export and an export failure leave all state intact. Actual native JSON export preserves the complete exact progress snapshot; a later save failure retains the old archive until Retry succeeds exactly once. The new paper keeps the latest submitted paper in-app and older complete records remain in the exported file.');
 await click('exit');await page.locator('.course-setup').waitFor();
 const incompatible={version:99,paperId:'future-exam',phase:'answering',answers:[{note:'Preserve future answer'}],history:[]};
 await page.evaluate(async record=>{const b=await window.epsilon.bootstrap();b.state.previewExam=record;await window.epsilon.save({state:b.state,revision:b.revision});},incompatible);
 await application.close();application=null;await launch();await page.locator('.dashboard-grid').waitFor();await open();await page.getByRole('heading',{name:'Exam record unavailable'}).waitFor();
 await click('exit');assert.deepEqual(await state(),incompatible);
 checks.push('Unsupported future records remain preserved and do not trap navigation. All new interactions preserve prior course/progress/preferences, retain four navigation tabs, and work offline in both themes and four window widths.');
 assert.ok(dialogs.some(message=>message.startsWith('Submit this paper')));assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};await writeFile(join(results,'exam-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){
 await page?.screenshot({path:join(results,'exam-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});await writeFile(join(results,'exam-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));throw error;
}finally{await application?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
