import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const temporary=await mkdtemp(join(tmpdir(),'epsilon-compound-e2e-'));
const results=join(root,'test-results');await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
let application,page,legacy,dialogDecision='accept';
const checks=[],errors=[],requests=[],dialogs=[];
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
const editor='#mp-reasoning-editor',table='#mp-table-editor';
const math=i=>page.locator(editor+' .editor-row math-field').nth(i);
const cell=(path,scope=table)=>page.locator(scope+' [data-path="'+path+'"]');
const action=(a,scope='#mp-current')=>page.locator(scope+' [data-mp-action="'+a+'"]').click();
const currentPart=()=>page.locator('#mp-current').getAttribute('data-mp-part');
async function state(){const {previewCompound,...rest}=(await snapshot()).state;assert.deepEqual(rest,legacy,'Older activity records, curriculum, preferences and rewards stay intact.');return previewCompound;}
async function ready(){await page.waitForFunction(()=>!document.querySelector('#main')?.inert);}
// Await the IPC result before deciding whether native state is ready. An async
// waitForFunction predicate is itself truthy before its Promise has resolved.
async function waitForNative(predicate,argument){
  const deadline=Date.now()+15000;
  do{
    const result=await page.evaluate(predicate,argument);
    if(result)return result;
    await new Promise(resolve=>setTimeout(resolve,40));
  }while(Date.now()<deadline);
  throw Error('Timed out waiting for committed native state: '+predicate.toString());
}
async function launch(){
 application=await electron.launch({...(executablePath?{executablePath}:{}),args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],env:{...process.env,EPSILON_PROFILE_DIR:temporary,EPSILON_DISABLE_UPDATE_CHECK:'1'},timeout:45000});
 if(executablePath)assert.equal(await application.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
 page=await application.firstWindow();page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 page.on('dialog',async d=>{dialogs.push({type:d.type(),message:d.message(),decision:dialogDecision});await d[dialogDecision]();});
 await page.waitForLoadState('domcontentloaded');
 await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
async function open(){await page.locator('[data-nav="overview"]').click();await chooseSkill(page,'[data-cat="test-free-study"]');await page.locator('.multipart-practice').waitFor();await ready();}
async function restart(){await application.close();application=null;await launch();await page.locator('.skill-browser').waitFor();await open();}
async function setMath(locator,value){await locator.waitFor();await locator.evaluate((el,v)=>{el.setValue(v);el.dispatchEvent(new Event('input',{bubbles:true}));},value);}
async function fillReasoning(){
 await math(0).waitFor();await setMath(math(0),"C'(x)=3-\\frac{48}{x^2}");
 await page.locator(editor+' [data-role="add-math"]').click();await setMath(math(1),'=\\frac{3x^2-48}{x^2}');
}
async function checkFeedback(){await ready();await page.locator('#mp-check').click();await page.locator('#mp-current .mp-correction').waitFor();await ready();assert.equal((await state()).phase,'feedback');}
async function next(part){await action('continue');await page.locator('#mp-current[data-mp-part="'+part+'"]').waitFor();await ready();assert.equal((await state()).phase,'question');}
async function addPoint(value){await page.locator(table+' [data-action="add-point"]').click();const field=cell('points.1').locator('math-field');await setMath(field,value);return field;}
async function choose(path,value){await cell(path).locator('select').selectOption(value);}
async function readTable(scope=table){
 return page.locator(scope+' .semantic-table-editor').evaluate(host=>{
  const kind=host.dataset.tableKind,raw={kind,points:[]};raw[kind==='sign'?'pointSigns':'values']=[];raw[kind==='sign'?'intervalSigns':'directions']=[];
  for(const item of host.querySelectorAll('[data-path]')){const [key,index]=item.dataset.path.split('.');const control=item.querySelector('math-field,select');if(control&&raw[key])raw[key][Number(index)]=control.getValue?.()??control.value;}
  return raw;
 });
}
async function assertReadOnlyTable(scope){
 assert.ok(await page.locator(scope+' .semantic-table-editor').count());
 assert.equal(await page.locator(scope+' math-field').evaluateAll(fields=>fields.every(field=>field.readOnly)),true);
 assert.equal(await page.locator(scope+' select').evaluateAll(fields=>fields.every(field=>field.disabled)),true);
 assert.equal(await page.locator(scope+' [data-action="add-point"]').isVisible(),false);
}
async function layouts(name){
 for(const theme of ['light','dark']){
  await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  for(const width of [1180,800,640,360]){
   await page.setViewportSize({width,height:840});
   await page.waitForFunction(()=>[...document.querySelectorAll('.semantic-table-editor')].every(host=>{
    const width=host.getBoundingClientRect().width;if(width<=0||host.closest('details:not([open])'))return true;
    const count=host.querySelectorAll('[data-path^="points."]').length;
    return host.dataset.layout===(width<70+count*72+(count-1)*52?'compact':'horizontal');
   }));
   const bounds=await page.evaluate(()=>{
    const surface=document.querySelector('.multipart-practice');
    const bad=[...surface.querySelectorAll('.mp-math-line,.mp-solution,.reasoning-summary,.reasoning-surface .workspace,.semantic-table-editor,.table-matrix')]
     .filter(el=>!el.closest('details:not([open])')&&el.getClientRects().length&&el.clientWidth>0&&(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2))
     .map(el=>({cls:el.className,w:el.clientWidth,sw:el.scrollWidth,h:el.clientHeight,sh:el.scrollHeight}));
    return {page:document.documentElement.scrollWidth,inner:innerWidth,bad};
   });
   assert.ok(bounds.page<=bounds.inner+1,name+' '+theme+' '+width+' page overflow '+JSON.stringify(bounds));
   assert.deepEqual(bounds.bad,[],name+' '+theme+' '+width+' internal overflow');
  }
  await page.screenshot({path:join(results,'compound-'+name+'-'+theme+'-'+kind+'.png'),fullPage:true});
 }
 await page.setViewportSize({width:1180,height:840});
}
try{
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
 await page.locator('[data-course="sciences-po"]').click();await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();
 assert.equal(await page.locator('[data-nav]').count(),4);
 // Both earlier record formats coexist with the new complete exercise.
 await chooseSkill(page,'[data-cat="test-function-study"]');await setMath(page.locator('math-field[data-mp-field="linear"]'),'3');
 await page.locator('[data-nav="overview"]').click();await chooseSkill(page,'[data-cat="test-free-derivative"]');
 await setMath(math(0),"C'(x)=3-\\frac{48}{x^2}");await page.locator('[data-nav="overview"]').click();await page.locator('.skill-browser').waitFor();
 legacy=(await snapshot()).state;assert.equal(legacy.previewMultipart.version,1);assert.equal(legacy.previewReasoning.version,2);
 await open();await math(0).waitFor();
 assert.equal((await state()).version,3);assert.equal((await state()).problem,'workshop-free-study-v1');
 assert.equal(await page.locator('#mp-current [data-mp-field]').count(),0);
 assert.equal(await page.locator('#mp-current .mp-correction,#mp-current .mp-facts,#mp-table-editor').count(),0);
 await page.locator('#mp-check').click();assert.equal((await state()).results.length,0);assert.equal((await state()).maxSupport,0);
 await fillReasoning();await checkFeedback();let s=await state();
 assert.equal(s.results[0].outcome,'correct');assert.equal(s.results[0].factSource,'learner');assert.equal(s.results[0].assessment.methodCertified,false);
 await next('signs');await page.locator(table+' math-field').first().waitFor();
 assert.deepEqual(await readTable(),{kind:'sign',points:['2','12'],pointSigns:['',''],intervalSigns:['']});
 assert.equal(await page.locator('#mp-current .mp-correction').count(),0);
 assert.equal(await page.locator('#mp-current [data-fact-id="derivative"]').count(),1);
 assert.equal(await page.locator('#mp-current [data-fact-id="signs"],#mp-current [data-fact-id="variation"]').count(),0);
 await page.locator('#mp-check').click();await ready();s=await state();assert.equal(s.results.length,1);assert.equal(s.maxSupport,0);assert.equal(s.phase,'question');
 const point=await addPoint('');await point.evaluate(el=>el.focus());
 await page.waitForFunction(()=>document.activeElement===document.querySelector('#mp-table-editor [data-path="points.1"] math-field'));
 await action('keyboard');await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible&&document.querySelector('#mp-keyboard')?.getAttribute('aria-expanded')==='true');
 await page.locator('.MLK__keycap[data-keycap-value="4"]').first().click();
 await page.waitForFunction(()=>document.querySelector('#mp-table-editor [data-path="points.1"] math-field').getValue()==='4');
 await page.locator('[data-tooltip="Next cell"]').click();
 await page.waitForFunction(()=>document.activeElement?.closest('[data-path]')?.dataset.path==='pointSigns.0');
 assert.equal((await state()).phase,'question');assert.equal((await state()).results.length,1);
 await page.evaluate(()=>window.mathVirtualKeyboard.hide());
 await cell('points.1').locator('math-field').evaluate(el=>el.focus());
 await page.waitForFunction(()=>document.activeElement===document.querySelector('#mp-table-editor [data-path="points.1"] math-field'));
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.activeElement?.closest('[data-path]')?.dataset.path==='pointSigns.0');
 await setMath(cell('points.1').locator('math-field'),'\\frac{8}{2}');await choose('pointSigns.0','-');
 const savedSign=await readTable();await page.locator('[data-nav="overview"]').click();assert.deepEqual((await state()).draft,savedSign);
 await open();assert.deepEqual(await readTable(),savedSign);await restart();assert.deepEqual(await readTable(),savedSign);
 // With no editor focus after restart, the shared keyboard must ignore readonly history.
 await action('keyboard');await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible);
 assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('#mp-table-editor [data-path="points.1"] math-field')),true);
 await page.evaluate(()=>window.mathVirtualKeyboard.hide());

 await choose('pointSigns.1','0');await choose('pointSigns.2','+');await choose('intervalSigns.0','+');await choose('intervalSigns.1','+');
 const wrongSign=await readTable();await layouts('sign-input');await checkFeedback();s=await state();
 assert.equal(s.results[1].outcome,'wrong');assert.deepEqual(s.results[1].raw,wrongSign);
 const signReview='#mp-current [data-mp-table-review="signs"]';await assertReadOnlyTable(signReview);assert.deepEqual(await readTable(signReview),wrongSign);
 const signIssue=cell('intervalSigns.0',signReview);assert.equal(await signIssue.getAttribute('data-table-issue'),'incorrect');
 const marker=signIssue.locator('.table-feedback-button');await marker.focus();await signIssue.locator('.table-feedback-tooltip').waitFor({state:'visible'});await marker.press('Escape');
 await layouts('sign-feedback');
 checks.push('One whole derivative followed by an initially blank dynamic sign table; only authored endpoints are present. Shared MathLive keyboard targets the learner point. Raw fractional point and partial signs survive navigation/restart; an incorrect sign is preserved in a read-only table with focused per-cell feedback. Empty checks do not count as help.');
 const signAttempts=s.revisions.length;await action('revise');await page.locator(table).waitFor();s=await state();
 assert.equal(s.revisions.length,signAttempts+1);assert.equal(s.revisions.at(-1).snapshot.results[1].outcome,'wrong');assert.deepEqual(await readTable(),wrongSign);assert.equal(s.maxSupport,3);
 await choose('intervalSigns.0','-');await checkFeedback();s=await state();assert.equal(s.results[1].outcome,'correct');assert.equal(s.results[1].factSource,'assisted');
 await next('variation');await page.locator(table+' math-field').first().waitFor();
 assert.deepEqual(await readTable(),{kind:'variation',points:['2','12'],values:['',''],directions:['']});
 assert.equal(await page.locator('#mp-current [data-fact-id="signs"]').getAttribute('data-fact-source'),'assisted');
 await addPoint('4');await setMath(cell('values.0').locator('math-field'),'35');await setMath(cell('values.2').locator('math-field'),'45');
 await cell('values.1').locator('math-field').evaluate(el=>el.focus());
 await page.waitForFunction(()=>document.activeElement===document.querySelector('#mp-table-editor [data-path="values.1"] math-field'));await action('keyboard');await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible);
 await page.locator('.MLK__keycap[data-keycap-value="2"]').first().click();await page.locator('.MLK__keycap[data-keycap-value="9"]').first().click();
 await page.waitForFunction(()=>document.querySelector('#mp-table-editor [data-path="values.1"] math-field').getValue()==='29');
 assert.equal(await cell('values.0').locator('math-field').evaluate(el=>el.getValue()),'35');await page.evaluate(()=>window.mathVirtualKeyboard.hide());
 await choose('directions.0','decreasing');await choose('directions.1','increasing');
 const goodVariation=await readTable();await layouts('variation-input');await restart();assert.deepEqual(await readTable(),goodVariation);
 await checkFeedback();s=await state();assert.equal(s.results[2].outcome,'correct');assert.equal(s.results[2].factSource,'assisted');assert.deepEqual(s.results[2].raw,goodVariation);
 const variationReview='#mp-current [data-mp-table-review="variation"]';await assertReadOnlyTable(variationReview);assert.deepEqual(await readTable(variationReview),goodVariation);await layouts('variation-feedback');
 checks.push('A revised sign answer retains its original attempt and feedback provenance. The variation table starts without function values or arrows; real keyboard input reaches the selected value, and exact original values/directions survive restart and correction. Supplied facts remain separate from independent evidence.');
 await next('optimum');await setMath(page.locator('math-field[data-mp-field="quantity"]'),'4');await page.locator('select[data-mp-field="quantityUnit"]').selectOption('items');
 await setMath(page.locator('math-field[data-mp-field="cost"]'),'29');await page.locator('select[data-mp-field="costUnit"]').selectOption('eur-per-item');
 await checkFeedback();s=await state();assert.equal(s.results[3].outcome,'wrong');assert.equal(s.results[3].raw.quantity,'4');assert.equal(s.results[3].raw.quantityUnit,'items');
 await action('revise');await page.locator('math-field[data-mp-field="quantity"]').waitFor();await page.locator('select[data-mp-field="quantityUnit"]').selectOption('hundreds');
 await setMath(page.locator('math-field[data-mp-field="cost"]'),'2900');await page.locator('select[data-mp-field="costUnit"]').selectOption('cent-per-item');
 await checkFeedback();s=await state();assert.equal(s.results[3].outcome,'correct');assert.equal(s.results[3].factSource,'assisted');assert.equal(s.results[3].raw.cost,'2900');assert.equal(s.results[3].raw.costUnit,'cent-per-item');
 await next('interpretation');const written='Average cost decreases until production reaches 400 items, then increases. At that production the minimum average cost is EUR 29 per item, not the total cost.';
 await page.locator('[data-mp-field="explanation"] textarea.written-prose').fill(written);await page.locator('#mp-check').click();await page.locator('[data-manual-check="true"]').waitFor();
 assert.equal((await state()).phase,'selfcheck');assert.equal((await state()).results.length,4);assert.ok((await page.locator('#mp-current .mp-submitted').innerText()).includes(written));
 await action('self-correct');await waitForNative(async()=>(await window.epsilon.bootstrap()).state.previewCompound.phase==='feedback');
 s=await state();assert.equal(s.results[4].grading,'manual');assert.equal(s.results[4].factSource,'correction');assert.equal(s.results[4].raw.explanation,written);
 await action('continue');await page.locator('#mp-summary').waitFor();s=await state();assert.equal(s.phase,'done');assert.equal(s.results.length,5);
 const done=s;await restart();await page.locator('#mp-summary').waitFor();assert.deepEqual(await state(),done);
 for(const details of await page.locator('.mp-history-part').all())if(await details.getAttribute('open')===null)await details.locator(':scope > summary').click();
 await layouts('completed');
 checks.push('The complete original five-question flow remains Continue-controlled. Quantity and currency units are checked, compatible scaled units accepted, and the written interpretation stays explicitly manual. All original answers, outcomes, history and completion survive an actual application restart without XP or old-record changes.');
 // Correct completed work has no remedial navigation. A later explicit manual
 // needs-practice result can suggest an existing skill without granting credit.
 assert.equal(await page.locator('#mp-summary [data-mp-action="practice"]').count(),0);
 await page.locator('[data-mp-disclosure="interpretation"] [data-mp-action="revise"]').click();
 await page.locator('[data-mp-field="explanation"] textarea.written-prose').waitFor();
 assert.equal(await page.locator('[data-mp-field="explanation"] textarea.written-prose').inputValue(),written);
 await page.locator('#mp-check').click();await page.locator('[data-manual-check="true"]').waitFor();
 await action('self-practice');await waitForNative(async()=>(await window.epsilon.bootstrap()).state.previewCompound.phase==='feedback');
 s=await state();assert.equal(s.results[4].grading,'manual');assert.equal(s.results[4].outcome,'self-practice');assert.equal(s.results[4].raw.explanation,written);
 await action('continue');await page.locator('#mp-summary').waitFor();await ready();
 const beforeFollowUp=(await snapshot()).state,completedForPractice=beforeFollowUp.previewCompound;
 assert.equal(completedForPractice.phase,'done');
 const practice=page.locator('#mp-summary [data-mp-action="practice"][data-practice-skill="O.cost"]');
 await practice.waitFor({state:'visible'});await practice.click();
 await page.locator('[data-lesson-item]').waitFor();await ready();
 await waitForNative(async()=>(await window.epsilon.bootstrap()).state.previewCourse?.session?.skill==='O.cost');
 const afterFollowUp=(await snapshot()).state;
 const {previewCourse:priorCourse,...beforeOther}=beforeFollowUp;
 const {previewCourse:practiceCourse,...afterOther}=afterFollowUp;
 assert.deepEqual(afterOther,beforeOther,'Opening a follow-up must retain the exact compound record, adaptive evidence, settings and rewards.');
 assert.deepEqual(practiceCourse.history,priorCourse?.history??[],'Opening practice creates no course observation.');
 assert.equal(practiceCourse.session.kind,'skill');assert.equal(practiceCourse.session.skill,'O.cost');assert.equal(practiceCourse.session.phase,'question');
 assert.deepEqual(practiceCourse.session.observations,[]);assert.equal(practiceCourse.session.index,0);
 // The only permitted new state is the fresh unanswered existing course session.
 legacy={...legacy,previewCourse:practiceCourse};
 await open();await page.locator('#mp-summary').waitFor();assert.deepEqual(await state(),completedForPractice);
 assert.deepEqual((await snapshot()).state.previewCourse,practiceCourse,'Returning to the completed compound exercise awards no credit.');
 for(const details of await page.locator('.mp-history-part').all())if(await details.getAttribute('open')===null)await details.locator(':scope > summary').click();
 checks.push('A completed manual needs-practice result offers the existing O.cost skill. Clicking it opens an unanswered course session, retains the exact compound record and earlier adaptive evidence, and awards no observation, mastery or reward simply for opening or returning.');
 const beforeReset=await state(),oldDialogCount=dialogs.length;dialogDecision='dismiss';
 await page.locator('[data-mp-disclosure="derivative"] [data-mp-action="revise"]').click();
 assert.equal(dialogs.length,oldDialogCount+1);assert.deepEqual(await state(),beforeReset,'Declining a dependent reset must preserve all results.');
 dialogDecision='accept';await page.locator('[data-mp-disclosure="derivative"] [data-mp-action="revise"]').click();await math(0).waitFor();
 s=await state();assert.equal(s.index,0);assert.equal(s.results.length,0);assert.equal(s.revisions.length,beforeReset.revisions.length+1);
 assert.deepEqual(s.revisions.at(-1).snapshot.results,beforeReset.results);assert.deepEqual(s.draft,beforeReset.results[0].raw);assert.equal(s.maxSupport,3);
 const archiveIndex=s.revisions.length-1,archive=page.locator('[data-mp-revision-index="'+archiveIndex+'"]');
 assert.equal(await archive.locator('[data-mp-table-review]').count(),0,'Archived MathLive controls mount only on disclosure.');
 await archive.locator(':scope > summary').click();
 const archivedSign='[data-mp-revision-index="'+archiveIndex+'"] [data-mp-table-review="signs"]';
 await page.locator(archivedSign+' .semantic-table-editor').waitFor({state:'attached'});
 assert.deepEqual(await readTable(archivedSign),beforeReset.results[1].raw);await assertReadOnlyTable(archivedSign);
 assert.ok((await archive.innerText()).includes(written));
 assert.equal(await archive.locator('[data-mp-action="revise"]').count(),0);
 await archive.locator(':scope > summary').click();

 await checkFeedback();s=await state();assert.equal(s.results[0].factSource,'assisted');await next('signs');
 assert.deepEqual(await readTable(),{kind:'sign',points:['2','12'],pointSigns:['',''],intervalSigns:['']});
 assert.deepEqual((await state()).revisions.at(-1).snapshot.results,beforeReset.results);
 await page.locator('[data-nav="overview"]').click();await state();
 checks.push('Editing completed work explicitly asks before resetting downstream answers. Declining preserves everything; accepting archives original submitted answers and restores the selected raw answer. Resubmission stays assisted, dependent questions restart blank, and prior archives remain intact.');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};
 await writeFile(join(results,'compound-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){
 console.log('Failure state',await page?.evaluate(()=>({active:{tag:document.activeElement?.tagName,id:document.activeElement?.id,classes:document.activeElement?.className},keyboard:window.mathVirtualKeyboard?.visible,expanded:document.querySelector('#mp-keyboard')?.getAttribute('aria-expanded'),tables:[...document.querySelectorAll('.semantic-table-editor')].map(host=>({width:host.getBoundingClientRect().width,points:host.querySelectorAll('[data-path^="points."]').length,layout:host.dataset.layout,hidden:!!host.closest('details:not([open])')})),fields:[...document.querySelectorAll('#mp-table-editor math-field')].map(f=>({value:f.getValue(),readonly:f.readOnly,shadow:!!f.shadowRoot,connected:f.isConnected,classes:f.className}))})).catch(()=>null));
 await page?.screenshot({path:join(results,'compound-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
 await writeFile(join(results,'compound-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));throw error;
}finally{await application?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
