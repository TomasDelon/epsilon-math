import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const temporary=await mkdtemp(join(tmpdir(),'epsilon-reasoning-e2e-'));
const results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE;
const kind=executablePath?'packaged':'development';
let application,page,legacy;
const checks=[],errors=[],requests=[];
const editor='#mp-reasoning-editor';
const line=i=>page.locator(editor+' .editor-row math-field').nth(i);
const click=a=>page.locator('[data-mp-action="'+a+'"]').click();
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function state(){
  const {previewReasoning,...rest}=(await snapshot()).state;
  assert.deepEqual(rest,legacy,'Existing curriculum, guided draft, preferences and rewards are preserved.');
  return previewReasoning;
}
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
  application=await electron.launch({
    ...(executablePath?{executablePath}:{}),
    args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],
    env:{...process.env,EPSILON_PROFILE_DIR:temporary,EPSILON_DISABLE_UPDATE_CHECK:'1'},timeout:45000,
  });
  if(executablePath)assert.equal(await application.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
  page=await application.firstWindow();page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  page.on('dialog',d=>d.accept());
  await page.waitForLoadState('domcontentloaded');
  await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
async function open(){
  await page.locator('[data-nav="overview"]').click();
  await chooseSkill(page,'[data-cat="test-free-derivative"]');
  await page.locator('#mp-current').waitFor();
}
async function ready(){
  await page.locator(editor+' math-field').first().waitFor();
  await page.waitForFunction(()=>!document.querySelector('#main')?.inert);
}
async function focus(i){
  await line(i).evaluate(el=>el.focus());
  await page.waitForFunction(i=>document.activeElement===document.querySelectorAll('#mp-reasoning-editor .editor-row math-field')[i],i);
}
async function set(i,value){
  await line(i).evaluate((el,v)=>{el.setValue(v);el.dispatchEvent(new Event('input',{bubbles:true}));},value);
}
async function fill(values){
  await ready();
  await page.locator(editor+' [data-role="reset"]').click();
  for(let i=0;i<values.length;i++){
    if(i)await page.locator(editor+' [data-role="add-math"]').click();
    await set(i,values[i]);
  }
}
async function aligned(){
  await page.waitForFunction(()=>{
    const xs=[...document.querySelectorAll('#mp-reasoning-editor math-field')].map(field=>{
      const base=field.shadowRoot?.querySelector('.ML__base');
      return [...base?.children||[]].find(el=>el.textContent==='='&&!el.classList.contains('ML__text'))?.getBoundingClientRect().left;
    }).filter(Number.isFinite);
    return xs.length>=2&&Math.max(...xs)-Math.min(...xs)<1.5;
  });
}
async function checkPending(){
  const before=(await snapshot()).revision;
  await page.locator('#mp-check').click();
  await waitForNative(async revision=>(await window.epsilon.bootstrap()).revision>revision,before);
  await ready();
  assert.equal(await page.locator('.mp-correction').count(),0);
  assert.equal((await state()).phase,'question');
  assert.equal((await state()).results.length,0);
  assert.equal(await line(0).evaluate(el=>el.readOnly),false);
}
async function fresh(){
  // Test fixtures use a temporary SQLite profile. Reset only the new review
  // record through the normal guarded API, then bootstrap a fresh renderer.
  await page.locator('[data-nav="overview"]').click();
  await page.evaluate(async()=>{
    const current=await window.epsilon.bootstrap();
    delete current.state.previewReasoning;
    await window.epsilon.save({state:current.state,revision:current.revision});
  });
  await application.close();application=null;await launch();
  await page.locator('.skill-browser').waitFor();
  await open();await ready();
}
async function layouts(name){
  for(const theme of ['light','dark']){
    await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    for(const width of [1180,800,640,360]){
      await page.setViewportSize({width,height:840});
      const bounds=await page.evaluate(()=>{
        const surface=document.querySelector('.multipart-practice');
        const bad=[...surface.querySelectorAll('.mp-math-line,.mp-solution,.reasoning-summary,.reasoning-surface .workspace')]
          .filter(el=>el.getClientRects().length&&el.clientWidth>0&&
            (el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2))
          .map(el=>({cls:el.className,w:el.clientWidth,sw:el.scrollWidth,h:el.clientHeight,sh:el.scrollHeight}));
        return {page:document.documentElement.scrollWidth,inner:innerWidth,bad};
      });
      assert.ok(bounds.page<=bounds.inner+1,name+' '+theme+' '+width+' page overflow '+JSON.stringify(bounds));
      assert.deepEqual(bounds.bad,[],name+' '+theme+' '+width+' internal overflow');
    }
    await page.screenshot({path:join(results,'reasoning-'+name+'-'+theme+'-'+kind+'.png'),fullPage:true});
  }
  await page.setViewportSize({width:1180,height:840});
}
try{
  await launch();
  await page.locator('[data-action="setup-directory"]').click();
  await page.locator('.dashboard-grid').waitFor();
  await page.locator('[data-course="sciences-po"]').click();
  await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();
  assert.equal(await page.locator('[data-nav]').count(),4);
  assert.equal(await page.locator('.topic-choice[data-action="topic-open"]').count(),6);
  // Keep a genuine v1 guided draft in the same profile throughout all new work.
  await chooseSkill(page,'[data-cat="test-function-study"]');
  await page.locator('math-field[data-mp-field="linear"]').waitFor();
  await page.locator('math-field[data-mp-field="linear"]').evaluate(el=>{el.value='3';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.locator('[data-nav="overview"]').click();
  await page.locator('.skill-browser').waitFor();
  legacy=(await snapshot()).state;
  assert.equal(legacy.previewMultipart.version,1);
  assert.equal(legacy.previewMultipart.draft.linear,'3');
  await open();await ready();
  assert.equal(await page.locator('[data-mp-field]').count(),0,'No imposed term-by-term fields.');
  assert.equal(await page.locator('.mp-correction,.mp-facts,.math-figure').count(),0);
  assert.equal(await page.locator(editor+' math-field').count(),1);
  await page.locator('#mp-check').click();
  assert.equal((await state()).results.length,0);
  assert.equal(await page.locator('.mp-correction').count(),0);
  assert.equal(await page.locator('.line-no').count(),0);
  assert.equal(await line(0).evaluate(el=>getComputedStyle(el).borderTopWidth),'0px');
  await focus(0);
  await line(0).evaluate(el=>el.dataset.identity='kept');
  await page.keyboard.type('"Let "x');
  assert.equal(await line(0).evaluate(el=>el.getValue()),'\\text{Let }x');
  assert.equal(await line(0).evaluate(el=>el.mode),'math');
  assert.equal(await line(0).getAttribute('data-identity'),'kept');
  await line(0).evaluate(el=>el.insert('\\in',{insertionMode:'insertAfter',selectionMode:'after'}));
  await page.keyboard.type('[2,12].');
  const declaration=await line(0).evaluate(el=>el.getValue());
  assert.ok(!declaration.includes('"'));
  await page.keyboard.press('Enter');
  await set(1,"C'(x)=3-\\frac{48}{x^2}");
  await focus(1);await page.keyboard.press('Enter');
  assert.equal(await line(2).evaluate(el=>el.getValue()),'=');
  await focus(2);await page.keyboard.press('Enter');
  assert.equal(await line(2).evaluate(el=>el.getValue()),'');
  assert.equal(await page.locator(editor+' math-field').count(),3);
  await set(2,'=');await focus(2);await page.keyboard.press('Backspace');
  assert.equal(await line(2).evaluate(el=>el.getValue()),'');
  await set(2,'=\\frac{3x^2-48}{x^2}');await aligned();
  // Shared virtual keyboard has a context-appropriate New line action.
  await focus(2);await click('keyboard');
  await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible);
  await page.locator('[data-tooltip="New line"]').click();
  await page.waitForFunction(()=>document.querySelectorAll('#mp-reasoning-editor math-field').length===4);
  assert.equal(await line(3).evaluate(el=>el.getValue()),'=');
  await focus(3);await page.keyboard.press('Enter');await page.keyboard.press('Backspace');
  await page.waitForFunction(()=>document.querySelectorAll('#mp-reasoning-editor math-field').length===3);
  await page.evaluate(()=>window.mathVirtualKeyboard.hide());
  await layouts('input');
  const draftValues=await page.locator(editor+' math-field').evaluateAll(fields=>fields.map(el=>el.getValue()));
  await page.locator('[data-nav="overview"]').click();
  let s=await state();
  assert.deepEqual(s.draft.rows.map(row=>row.value),draftValues);
  await open();await ready();
  await set(2,'=3-48x^{-2}');
  const unsavedValue=await line(2).evaluate(el=>el.getValue());
  await application.close();application=null;
  await launch();await page.locator('.skill-browser').waitFor();await open();await ready();
  assert.equal(await line(2).evaluate(el=>el.getValue()),unsavedValue);
  checks.push('One whole public question, no prescribed intermediate inputs; physical invisible quotes preserve the MathLive node; real equality alignment and Enter/Backspace cancellation; shared virtual New line keyboard; v1 draft and new raw LaTeX survive navigation and graceful restart.');
  // Feedback on a mathematically correct intermediate form stays editable and
  // records assistance before any final success, including after restart.
  await fill(["C'(x)=3-\\frac{48}{x^2}"]);
  await checkPending();
  s=await state();assert.ok(s.maxSupport>=1);assert.equal(s.draftAssessment.final,'unfinished');
  await page.locator(editor+' [data-role="add-math"]').click();
  await set(1,'=\\frac{3x^2-48}{x^2}');
  const attempted=await page.locator(editor+' math-field').evaluateAll(fields=>fields.map(el=>el.getValue()));
  // Deliberately fail one native save in this isolated test, before SQLite
  // commit. The real retry path must retain the draft and record exactly once.
  await application.evaluate(({ipcMain})=>{
    const original=ipcMain._invokeHandlers.get('data:save');
    if(typeof original!=='function')throw Error('Missing native save handler.');
    ipcMain.removeHandler('data:save');
    let first=true;
    ipcMain.handle('data:save',(...args)=>{
      if(first){first=false;throw Error('Reasoning E2E intentional save failure');}
      return original(...args);
    });
  });
  await page.locator('#mp-check').click();
  await page.locator('[data-action="retry-save"]').waitFor();
  assert.equal(await page.locator('.mp-correction').count(),0);
  assert.equal((await state()).results.length,0);
  assert.deepEqual(await page.locator(editor+' math-field').evaluateAll(fields=>fields.map(el=>el.getValue())),attempted);
  await page.locator('[data-action="retry-save"]').click();
  await page.locator('#mp-current .mp-correction').waitFor();
  s=await state();assert.equal(s.results.length,1);assert.equal(s.results[0].outcome,'correct');
  assert.equal(s.results[0].factSource,'assisted');assert.ok(s.results[0].maxSupport>=1);
  assert.equal(s.results[0].assessment.final,'correct');
  assert.equal(s.results[0].assessment.methodCertified,false);
  assert.equal(await page.locator('[data-role="final-status"]').getAttribute('data-value'),'correct');
  assert.equal(await page.locator('[data-role="reasoning-status"]').getAttribute('data-value'),'verified');
  assert.ok(await page.locator('.row-status').count()>=2);
  const marker=page.locator('.row-status').first();
  await marker.focus();
  await page.locator('.row-tooltip').first().waitFor({state:'visible'});
  assert.equal(await marker.evaluate(el=>document.activeElement===el),true);
  await marker.press('Escape');
  await layouts('correction');
  const held=await state();
  await application.close();application=null;await launch();
  await page.locator('.skill-browser').waitFor();await open();
  await page.locator('#mp-current .mp-correction').waitFor();assert.deepEqual(await state(),held);
  await click('continue');await page.locator('#mp-summary').waitFor();
  s=await state();assert.equal(s.phase,'done');assert.equal(s.results.length,1);
  await page.locator('[data-mp-disclosure="derivative"] > summary').click();
  assert.equal(await page.locator('[data-mp-disclosure="derivative"] .mp-correction').isVisible(),true);
  checks.push('Nonterminal feedback persists sticky assistance; final result and bounded reasoning are separate; an intentional native save failure shows no premature correction and Retry commits exactly one assisted result; line tooltips, final feedback, history and Continue survive restart.');
  await fresh();
  await fill(["C'(x)=3+\\frac{48}{x^2}",'=\\frac{3x^2-48}{x^2}']);
  await page.locator('#mp-check').click();await page.locator('#mp-current .mp-correction').waitFor();
  s=await state();assert.equal(s.results[0].outcome,'wrong');
  assert.equal(s.results[0].assessment.final,'correct');assert.equal(s.results[0].assessment.reasoning,'invalid');
  assert.ok(await page.locator('.editor-row[data-status="invalid"]').count()>=1);
  await fresh();
  await fill(["C'(x)=\\frac{3x^2-48}{x^2}"]);await checkPending();
  s=await state();assert.equal(s.draftAssessment.reasoning,'result-only');
  await fill(['\\text{Let }x\\in[3,12].',"C'(x)=3-\\frac{48}{x^2}",'=\\frac{3x^2-48}{x^2}']);
  await checkPending();s=await state();assert.equal(s.draftAssessment.completion,'unverified');
  await click('selfcheck');await page.locator('[data-manual-check="true"]').waitFor();
  assert.equal((await state()).results.length,0);
  await click('self-correct');
  await waitForNative(async()=>(await window.epsilon.bootstrap()).state.previewReasoning.phase==='feedback');
  s=await state();assert.equal(s.results[0].grading,'manual');assert.equal(s.results[0].maxSupport,3);assert.equal(s.results[0].factSource,'correction');
  checks.push('A correct last expression cannot erase a false prior line; copying the final result does not complete the calculation; a narrowed declaration cannot change the domain; unsupported reasoning requires explicit self-review and retains manual provenance.');
  await fresh();
  await fill(['\\frac{3}{ }']);
  await page.locator('#mp-check').click();
  assert.equal(await page.locator('.mp-correction').count(),0);assert.equal((await state()).results.length,0);
  await fill(['\\sin(x)']);await checkPending();
  assert.equal((await state()).draftAssessment.completion,'unverified');
  await click('skip');await page.locator('#mp-current .mp-correction').waitFor();
  assert.equal((await state()).results[0].grading,'skip');
  await fresh();await click('reveal');await page.locator('#mp-current .mp-correction').waitFor();
  assert.equal((await state()).results[0].grading,'reveal');
  await page.locator('[data-nav="overview"]').click();
  await chooseSkill(page,'[data-cat="test-function-study"]');
  await page.locator('math-field[data-mp-field="linear"]').waitFor();
  assert.equal(await page.locator('math-field[data-mp-field="linear"]').evaluate(el=>el.getValue()),'3');
  await page.locator('math-field[data-mp-field="linear"]').click();
  await click('keyboard');await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible);
  assert.equal(await page.locator('[data-tooltip="Check answer"]').count(),1);
  await page.evaluate(()=>window.mathVirtualKeyboard.hide());
  await state();
  checks.push('Incomplete and unsupported notation do not auto-disclose; explicit Skip and Show solution are distinct. Legacy guided session and its ordinary Check keyboard remain available. Existing curriculum/rewards/progress unchanged. Two themes and four widths tested offline.');
  await page.locator('[data-nav="overview"]').click();
  const incompatible={version:99,problem:'future-reasoning-v99',phase:'question',draft:{note:'Preserve this future-format draft.'},results:[]};
  await page.evaluate(async record=>{
    const current=await window.epsilon.bootstrap();current.state.previewReasoning=record;
    await window.epsilon.save({state:current.state,revision:current.revision});
  },incompatible);
  await application.close();application=null;await launch();
  await chooseSkill(page,'[data-cat="test-free-derivative"]');
  await page.getByRole('heading',{name:'Exercise unavailable'}).waitFor();
  await click('exit');await page.locator('.skill-browser').waitFor();
  assert.deepEqual(await state(),incompatible);
  await chooseSkill(page,'[data-cat="test-free-derivative"]');
  await page.getByRole('heading',{name:'Exercise unavailable'}).waitFor();
  await page.locator('[data-nav="overview"]').click();
  assert.deepEqual(await state(),incompatible);
  await application.close();application=null;await launch();
  await page.locator('.skill-browser').waitFor();assert.deepEqual(await state(),incompatible);
  checks.push('An unsupported future-format record remains intact and cannot trap Finish, navigation or graceful close.');
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};
  await writeFile(join(results,'reasoning-e2e-'+kind+'.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}catch(error){
  await page?.screenshot({path:join(results,'reasoning-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
  await writeFile(join(results,'reasoning-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));
  throw error;
}finally{
  await application?.close().catch(()=>{});
  await rm(temporary,{recursive:true,force:true});
}
