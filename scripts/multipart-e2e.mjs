import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';
const root=dirname(dirname(fileURLToPath(import.meta.url))),temporary=await mkdtemp(join(tmpdir(),'epsilon-multipart-e2e-')),results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
let application,page,legacy,checks=[],errors=[],requests=[];
const answers={
 derivative:{linear:'3',reciprocal:'-48/x^2',constant:'0',derivative:'3-48/x^2'},
 signs:{factor:'3(x-4)(x+4)',zero:'4',left:'negative',at:'zero',right:'positive'},
 variation:{start:'35',first:'down',minimum:'29',second:'up',end:'45'},
 optimum:{quantity:'400',quantityUnit:'items',cost:'29',costUnit:'eur-per-item'},
 interpretation:{explanation:'Average cost decreases from 200 to 400 items and rises from 400 to 1,200 items, because the sign of the derivative changes. The model describes average, not total, cost.'}
};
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
 await page.waitForLoadState('domcontentloaded');await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function state(){const {previewMultipart,...rest}=(await snapshot()).state;assert.deepEqual(rest,legacy);return previewMultipart;}
const click=a=>page.locator('[data-mp-action="'+a+'"]').click();
const field=id=>page.locator('#mp-current [data-mp-field="'+id+'"]');
const current=id=>page.locator('[data-mp-part="'+id+'"]');
async function open(){await page.locator('[data-nav="overview"]').click();await chooseSkill(page,'[data-cat="test-function-study"]');}
async function ready(id,phase='question'){
 await current(id).waitFor();
 if(phase==='question'){
  await current(id).locator('#mp-check').waitFor();
  await page.waitForFunction(()=>!document.querySelector('#mp-current input.mp-math'));
 }else await current(id).locator('.mp-correction').waitFor();
 assert.equal(await page.locator('[data-mp-part]').count(),1);
}
async function set(id,value){
 const f=field(id);const tag=await f.evaluate(el=>el.tagName);
 if(await f.getAttribute('data-written-answer')!==null){
  const prose=f.locator('textarea.written-prose');
  if(!await prose.isVisible())await f.locator('[data-written-action="explanation"]').click();
  await prose.fill(value);
 }
 else if(tag==='SELECT')await f.selectOption(value);
 else if(tag==='TEXTAREA'||tag==='INPUT')await f.fill(value);
 else await f.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
}
async function fill(obj){for(const [id,value] of Object.entries(obj))await set(id,value);}
async function check(id,obj=answers[id]){await ready(id);await fill(obj);await page.locator('#mp-check').click();await ready(id,'feedback');}
async function next(id){await click('continue');if(id)await ready(id);else await page.locator('#mp-summary').waitFor();}
async function layouts(name){
 for(const theme of ['light','dark']){
  await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  for(const width of [1180,800,640,360]){
   await page.setViewportSize({width,height:840});
   const bounds=await page.evaluate(()=>{
    const p=document.querySelector('.multipart-practice');
    const bad=[...p.querySelectorAll('.mp-math-line,.mp-chart,.mp-solution')].filter(el=>el.getClientRects().length&&el.clientWidth>0&&(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2)).map(el=>({cls:el.className,text:el.textContent.slice(0,100),w:el.clientWidth,sw:el.scrollWidth,h:el.clientHeight,sh:el.scrollHeight}));
    return {page:document.documentElement.scrollWidth,inner:innerWidth,bad};
   });
   assert.ok(bounds.page<=bounds.inner+1,name+' '+theme+' '+width+' page overflow '+JSON.stringify(bounds));
   assert.deepEqual(bounds.bad,[],name+' '+theme+' '+width+' local math overflow');
  }
  await page.screenshot({path:join(results,'multipart-'+name+'-'+theme+'-'+kind+'.png'),fullPage:true});
 }
 await page.setViewportSize({width:1180,height:840});
}
try{
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
 await waitForNative(async()=>!!(await window.epsilon.bootstrap()).state);
 await page.locator('[data-course="sciences-po"]').click();await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();
 legacy=(await snapshot()).state;
 assert.equal(await page.locator('.topic-choice[data-action="topic-open"]').count(),6);
 assert.equal(await page.locator('[data-nav]').count(),4);
 await open();await ready('derivative');
 assert.equal(await page.locator('[data-mp-field]').count(),4);
 assert.equal(await page.locator('.mp-correction,.mp-facts,.math-figure').count(),0);
 await page.locator('[data-mp-disclosure="statement"] > summary').click();assert.equal(await page.locator('.mp-statement ol>li').count(),5);
 assert.equal(await page.locator('.mp-statement [data-mp-field]').count(),0);
 assert.equal(await page.locator('.mp-statement .mp-correction').count(),0);
 await page.locator('[data-mp-disclosure="statement"] > summary').click();
 await page.locator('#mp-check').click();assert.equal(await page.locator('.mp-correction').count(),0);
 await fill({derivative:answers.derivative.derivative});await page.locator('#mp-check').click();assert.equal((await state()).results.length,0);
 await layouts('derivative-input');
 // Real MathLive keyboard targets the selected field, not the first input in every case.
 await field('linear').click();await click('keyboard');await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible&&document.querySelector('#mp-keyboard')?.getAttribute('aria-expanded')==='true');
 await page.locator('.MLK__keycap[data-keycap-value="3"]').first().click();await page.waitForFunction(()=>document.querySelector('[data-mp-field="linear"]').getValue('latex')==='3');
 await page.evaluate(()=>window.mathVirtualKeyboard.hide());
 await page.waitForFunction(()=>!window.mathVirtualKeyboard?.visible&&document.querySelector('#mp-keyboard')?.getAttribute('aria-expanded')==='false');
 await field('reciprocal').click();await page.waitForFunction(()=>document.activeElement?.dataset.mpField==='reciprocal');await click('keyboard');await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible&&document.querySelector('#mp-keyboard')?.getAttribute('aria-expanded')==='true');
 await page.locator('.MLK__keycap[data-keycap-value="2"]').first().click();await page.waitForFunction(()=>document.querySelector('[data-mp-field="reciprocal"]').getValue('latex')==='2');
 await page.evaluate(()=>window.mathVirtualKeyboard.hide());
 await page.waitForFunction(()=>!window.mathVirtualKeyboard?.visible&&document.querySelector('#mp-keyboard')?.getAttribute('aria-expanded')==='false');
 assert.equal(await field('linear').evaluate(el=>el.getValue('latex')),'3');
 await set('reciprocal','48/x^2');await page.locator('[data-nav="overview"]').click();await page.locator('.dashboard-grid').waitFor();
 assert.equal((await state()).draft.linear,'3');
 await open();await ready('derivative');assert.equal(await field('linear').evaluate(el=>el.getValue('latex')),'3');
 // Graceful process close also saves unsubmitted draft.
 await set('constant','0');await application.close();application=null;await launch();await page.locator('.dashboard-grid').waitFor();await open();await ready('derivative');
 assert.equal(await field('constant').evaluate(el=>el.getValue('latex')),'0');
 await fill({...answers.derivative,reciprocal:'\\frac{48}{}'});await page.locator('#mp-check').click();assert.equal(await page.locator('.mp-correction').count(),0);
 await check('derivative',{...answers.derivative,reciprocal:'48/x^2'});
 let s=await state();assert.equal(s.index,0);assert.equal(s.results[0].outcome,'wrong');assert.equal(s.results[0].factSource,'correction');
 assert.equal(await page.locator('[data-mp-field]').count(),0);
 await layouts('derivative-correction');
 const held=s;await application.close();application=null;await launch();await page.locator('.dashboard-grid').waitFor();await open();await ready('derivative','feedback');assert.deepEqual(await state(),held);
 checks.push('One current question; intentional given derivative cannot bypass intermediate fields; actual MathLive keyboard targets separate fields; incomplete input stays editable; navigation and graceful restart preserve draft and correction.');
 await next('signs');assert.equal(await page.locator('.mp-history-part').count(),1);
 assert.equal(await page.locator('#mp-current [data-fact-source="correction"][data-fact-id="derivative"]').count(),1);
 assert.equal(await page.locator('#mp-current [data-mp-field]').count(),5);
 assert.equal(await field('zero').evaluate(el=>el.getValue('latex')),'');
 assert.equal(await page.locator('#mp-current .mp-sign-chart thead').textContent(),'x[2, r)r(r, 12]');
 await layouts('sign-input');
 await check('signs',{...answers.signs,zero:'5',left:'positive'});
 assert.equal((await state()).results[1].outcome,'wrong');
 assert.equal((await state()).results[1].fields.zero,false);
 await layouts('sign-correction');
 await next('variation');assert.equal(await page.locator('#mp-current [data-fact-source="correction"][data-fact-id="signs"]').count(),1);
 assert.equal(await page.locator('#mp-current .mp-variation-chart [data-mp-field]').count(),5);
 assert.equal(await field('minimum').evaluate(el=>el.getValue('latex')),'');
 await layouts('variation-input');
 await check('variation');s=await state();assert.equal(s.results[2].outcome,'correct');assert.equal(s.results[2].factSource,'assisted');
 await layouts('variation-correction');await next('optimum');
 assert.equal(await page.locator('#mp-current [data-fact-source="assisted"][data-fact-id="variation"]').count(),1);
 assert.equal(await page.locator('#mp-current [data-mp-field]').count(),4);
 await check('optimum',{...answers.optimum,costUnit:'eur-total'});
 s=await state();assert.equal(s.results[3].outcome,'wrong');assert.equal(s.results[3].fields.costUnit,false);
 await layouts('optimum-correction');await next('interpretation');
 assert.equal(await page.locator('#mp-current [data-fact-source="correction"][data-fact-id="optimum"]').count(),1);
 assert.equal(await page.locator('#mp-current [data-written-answer] textarea.written-prose').count(),1);
 assert.equal(await page.locator('#mp-current .mp-rubric').count(),0);
 await check('interpretation');s=await state();assert.equal(s.phase,'selfcheck');assert.equal(s.results.length,4);
 assert.equal(await page.locator('#mp-current [data-manual-check="true"]').count(),1);
 assert.equal(await page.locator('#mp-current .mp-rubric li').count(),3);
 await click('self-correct');await waitForNative(async()=>(await window.epsilon.bootstrap()).state.previewMultipart.phase==='feedback');
 s=await state();assert.equal(s.results[4].grading,'manual');assert.equal(s.results[4].outcome,'self-correct');
 await next();assert.equal(await page.locator('.mp-history-part').count(),5);assert.equal(await page.locator('[data-mp-field]').count(),0);
 s=await state();assert.equal(s.phase,'done');assert.equal(s.results.length,5);assert.equal(new Set(s.results.map(r=>r.partId)).size,5);
 assert.match(await page.locator('#mp-summary').textContent(),/Correct with help1/);
 await page.locator('[data-mp-disclosure="derivative"] > summary').click();assert.equal(await page.locator('[data-mp-disclosure="derivative"] .mp-correction').isVisible(),true);
 await page.locator('[data-mp-disclosure="signs"] > summary').click();
 await layouts('complete-history');
 await page.locator('[data-nav="overview"]').click();await page.locator('.dashboard-grid').waitFor();await open();await page.locator('#mp-summary').waitFor();assert.deepEqual(await state(),s);
 checks.push('Wrong derivative and signs do not cause cascading incorrect grades. Correct established facts carry explicit provenance; correct variation uses supplied context. Wrong cost unit rejected; written answer requires explicit self-assessment.');
 checks.push('Continue alone advances; completed prompts, submitted answers and detailed corrections remain expandable, with no future controls or disclosures. Exact result counts and unique part IDs; original progress unchanged. Two themes and four widths tested.');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};
 await writeFile(join(results,'multipart-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){
 await page?.screenshot({path:join(results,'multipart-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
 await writeFile(join(results,'multipart-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));throw error;
}finally{await application?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
