import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright';
const root=dirname(dirname(fileURLToPath(import.meta.url))), temporary=await mkdtemp(join(tmpdir(),'epsilon-adaptive-e2e-')), results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE, kind=executablePath?'packaged':'development';
let application,page,baseline,checks=[],errors=[],requests=[];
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
  page=await application.firstWindow();page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.waitForLoadState('domcontentloaded');
  await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
const click=a=>page.locator('[data-lesson="'+a+'"]').click();
async function selectSciencesPo(){const b=page.locator('[data-course="sciences-po"]');if(await b.getAttribute('aria-pressed')!=='true')await b.click();await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();}
async function open(){await page.locator('[data-nav="overview"]').click();await selectSciencesPo();await chooseSkill(page,'[data-action="category"][data-cat="test-distribution-derivative"]');}
async function ready(id,phase='question'){
  await page.locator('[data-lesson-item="'+id+'"]').waitFor();
  if(phase==='question'&&id!=='quot-method')await page.waitForFunction(()=>document.querySelector('#lesson-answer')?.tagName==='MATH-FIELD');
  if(phase!=='question')await page.locator('#lesson-feedback').waitFor();
}
async function setAnswer(value){await page.locator('#lesson-answer').evaluate((f,v)=>{f.value=v;f.dispatchEvent(new Event('input',{bubbles:true}));},value);}
async function check(id,value){await setAnswer(value);await page.locator('#lesson-check').click();await ready(id,'feedback');}
async function next(id){await click('continue');await ready(id);}
async function unchanged(){const current=(await snapshot()).state;const {previewAdaptive,...legacy}=current;assert.deepEqual(legacy,baseline);return previewAdaptive;}
async function fits(){
  const m=await page.locator('#lesson-feedback .lesson-steps').evaluate(el=>({x:getComputedStyle(el).overflowX,y:getComputedStyle(el).overflowY,h:el.clientHeight,sh:el.scrollHeight,w:el.clientWidth,sw:el.scrollWidth,steps:[...el.querySelectorAll('math')].map(e=>{const b=e.getBoundingClientRect();return {top:b.top,bottom:b.bottom,left:b.left,right:b.right};}),left:el.getBoundingClientRect().left,right:el.getBoundingClientRect().right}));
  assert.equal(m.x,'visible');assert.equal(m.y,'visible');assert.ok(m.sh<=m.h+1);assert.ok(m.sw<=m.w+1);
  assert.ok(m.steps.every(s=>s.left>=m.left-1&&s.right<=m.right+1));
  for(let i=1;i<m.steps.length;i++)assert.ok(m.steps[i].top-m.steps[i-1].bottom>=15);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
}
try{
  await launch();
  await page.locator('[data-action="setup-directory"]').click();
  await page.locator('.dashboard-grid').waitFor();
  assert.equal(await page.locator('.category-grid .category-card').count(),12);
  await waitForNative(async()=>!!(await window.epsilon.bootstrap()).state);
  await selectSciencesPo();
  assert.equal(await page.locator('.topic-choice[data-action="topic-open"]').count(),6);
  assert.equal(await page.locator('.figure-preview-link, [data-action="adaptive-lesson"], [data-action="figure-preview"]').count(),0);
  assert.equal(await page.locator('.category-grid [data-cat^="test-"]').count(),0);
  await waitForNative(async()=>!!(await window.epsilon.bootstrap()).state);
  baseline=(await snapshot()).state;
  await open();await ready('dist-guided');
  assert.equal(await page.locator('.lesson-help').isVisible(),true);assert.equal(await page.locator('#lesson-feedback').count(),0);
  assert.equal(await page.locator('.lesson-support-controls,[data-lesson="rule"],[data-lesson="example"],[data-lesson="hide"],[data-lesson="guided"],[data-lesson="independent"]').count(),0);
  assert.equal((await unchanged()).maxSupport,2);
  assert.equal(await page.locator('.lesson-help .lesson-steps').count(),2);
  assert.equal(await page.locator('.lesson-help .lesson-steps').last().locator('math').count(),1);
  assert.match(await page.locator('.lesson-help .lesson-steps').last().locator('math annotation').textContent(),/^-\(2x-7\)=-2x\+7$/);
  for(const theme of ['light','dark']){
    await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    for(const width of [1180,800,640,360]){
      await page.setViewportSize({width,height:840});
      assert.ok(await page.locator('.lesson-help').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await page.screenshot({path:join(results,'adaptive-help-'+theme+'-'+kind+'.png'),fullPage:true});
  }
  await page.setViewportSize({width:1180,height:840});
  await page.locator('#lesson-check').click();assert.equal(await page.locator('#lesson-feedback').count(),0);
  await setAnswer('\\frac{2}{}');await page.locator('#lesson-check').click();assert.equal(await page.locator('#lesson-feedback').count(),0);
  await setAnswer('');await page.locator('#lesson-keyboard').click();
  await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible&&document.querySelector('#lesson-keyboard')?.getAttribute('aria-expanded')==='true');
  await page.locator('.MLK__keycap[data-keycap-value="2"]').first().click();
  await page.waitForFunction(()=>document.querySelector('#lesson-answer').getValue('latex')==='2');
  await page.evaluate(()=>window.mathVirtualKeyboard.hide());
  await check('dist-guided','-3x-4');assert.match(await page.locator('#lesson-feedback h3').textContent(),/with help/);
  assert.equal((await unchanged()).observations[0].maxSupport,2);
  checks.push('Normal Skills grid with no debug panels or help-selection controls; compact one-line worked example; real MathLive keyboard; incomplete input reveals nothing.');
  await next('dist-rule');assert.equal((await unchanged()).visible,1);assert.equal(await page.locator('.lesson-help .lesson-example-title').count(),0);
  await check('dist-rule','-5x+2');await next('dist-independent');assert.equal(await page.locator('.lesson-help').count(),0);
  await check('dist-independent','7x-6');await next('probe-sign');await check('probe-sign','8');await next('repair-dist');assert.equal(await page.locator('.lesson-help').count(),0);
  await check('repair-dist','6x-8');await next('dist-extra-1');assert.equal((await unchanged()).visible,1);assert.equal(await page.locator('.lesson-help .lesson-example-title').count(),0);
  await check('dist-extra-1','4x-11');await next('dist-extra-2');assert.equal((await unchanged()).visible,1);
  await check('dist-extra-2','9x-2');await next('dist-extra-3');assert.equal((await unchanged()).visible,2);assert.equal(await page.locator('.lesson-help .lesson-example-title').count(),1);
  await check('dist-extra-3','-5x+12');await next('dist-extra-4');assert.equal((await unchanged()).visible,1);
  await check('dist-extra-4','-7x+13');await next('dist-extra-5');assert.equal(await page.locator('.lesson-help').count(),0);
  await check('dist-extra-5','-11x-4');assert.match(await page.locator('#lesson-feedback h3').textContent(),/independently/);
  checks.push('Actual question flow fades 2→1→0, restores 0→1→2 after repeated errors in that skill, then fades 2→1→0 on fresh variants.');
  await next('dist-recall');await click('reveal');await ready('dist-recall','feedback');
  assert.equal((await unchanged()).observations.at(-1).grading,'reveal');
  await next('quot-method');await page.locator('input[value="quotient"]').check();await page.locator('#lesson-check').click();await ready('quot-method','feedback');
  await next('quot-recall');await setAnswer('(xb-ay)/b^2');await click('selfcheck');await ready('quot-recall','selfcheck');await click('self-correct');
  await waitForNative(async()=>(await window.epsilon.bootstrap()).state.previewAdaptive.phase==='feedback');
  assert.equal((await unchanged()).observations.at(-1).grading,'manual');
  checks.push('Rule-only to fresh independent practice, recall, method choice and explicit self-check.');
  await next('quot-guided');assert.equal((await unchanged()).visible,2);await check('quot-guided','-14/(x-4)^2');await next('quot-rule');assert.equal((await unchanged()).visible,1);await check('quot-rule','-23/(x-5)^2');await next('quot-independent');assert.equal(await page.locator('.lesson-help').count(),0);
  await setAnswer('-13(x-1)/((x-2)^2*(x-1))');await page.locator('#lesson-check').click();
  assert.match(await page.locator('#lesson-notice').textContent(),/domain restrictions/);
  assert.equal(await page.locator('#lesson-feedback').count(),0);
  await check('quot-independent','13/(x-2)^2');
  for(const theme of ['light','dark']){
    await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    for(const width of [1180,800,640,360]){await page.setViewportSize({width,height:840});await fits();}
    await page.screenshot({path:join(results,'adaptive-correction-'+theme+'-'+kind+'.png'),fullPage:true});
  }
  await page.setViewportSize({width:1180,height:840});
  await application.close();application=null;await launch();await open();await ready('quot-independent','feedback');
  assert.equal((await unchanged()).observations.at(-1).outcome,'wrong');
  await next('probe-dist');assert.equal(await page.locator('.lesson-help').count(),0);await check('probe-dist','-4x-9');await next('dist-repair-b');assert.equal((await unchanged()).visible,1);await check('dist-repair-b','-8x+3');await next('quot-return');assert.equal(await page.locator('.lesson-help').count(),0);await check('quot-return','-19/(x-3)^2');
  await click('continue');await page.getByRole('heading',{name:'Practice complete for now'}).waitFor();
  let s=await unchanged();assert.equal(s.phase,'waiting');assert.equal(await page.locator('[data-lesson="delayed"]').isDisabled(),true);
  checks.push('Domain holes rejected without a wrong grade; detailed correction fits four widths and two themes; restart resumes exact feedback; bounded prerequisite probes and fresh parent exercise.');
  await application.close();application=null;await launch();await open();await page.getByRole('heading',{name:'Practice complete for now'}).waitFor();
  s=await unchanged();await page.evaluate(due=>{Date.now=()=>due+1;},s.dueAt);
  await page.locator('[data-lesson="delayed"]').click();await ready('dist-delay');await check('dist-delay','-9x+4');await next('quot-delay');await check('quot-delay','-29/(x-4)^2');await click('continue');
  await page.getByRole('heading',{name:'Delayed review complete'}).waitFor();
  s=await unchanged();assert.equal(s.phase,'done');assert.equal(s.observations.filter(o=>o.delayed&&o.outcome==='correct'&&o.maxSupport===0).length,2);
  assert.equal(new Set(s.observations.map(o=>o.itemId)).size,s.observations.length);
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  checks.push('Delayed review uses two unseen variants after simulated due time; no XP, original mastery, rewards or other legacy snapshot changes; offline.');
  const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};
  await writeFile(join(results,'adaptive-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){
  await page?.screenshot({path:join(results,'adaptive-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
  await writeFile(join(results,'adaptive-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));throw error;
}finally{await application?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
