import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname,join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright';

const root=dirname(dirname(fileURLToPath(import.meta.url))), temporary=await mkdtemp(join(tmpdir(),'epsilon-course-e2e-')), results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
let application,page,legacy,checks=[],errors=[],requests=[];
const answers={
  'sp-sign-d1':'13','sp-dist-d1':'-12x+5','sp-quot-d1':'-25/(x-3)^2',
  'sp-dist-p1':'-12x-7','sp-dist-p2':'-6x+11','sp-dist-p3':'-13x-8',
  'sp-quot-p2':'-38/(x-5)^2','sp-quot-p3':'-23/(x-3)^2','sp-quot-p4':'-39/(x-4)^2',
  'sp-sign-r1':'ab','sp-sign-r2':'xy','sp-dist-r1':'-b-c','sp-dist-r2':'-x+y',
  'sp-quot-r1':'(xc-by)/c^2','sp-quot-r2':'(ay-xb)/y^2',
  'sp-quot-c1':'nonzero','sp-quot-c2':'nonzero','sp-dist-l1':'-19x-6','sp-quot-l1':'-34/(x-7)^2'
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
  application=await electron.launch({...(executablePath?{executablePath}:{}),args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],env:{...process.env,EPSILON_PROFILE_DIR:temporary},timeout:45000});
  if(executablePath)assert.equal(await application.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
  page=await application.firstWindow();page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.waitForLoadState('domcontentloaded');
  await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function course(){const {previewCourse,...rest}=(await snapshot()).state;assert.deepEqual(rest,legacy);return previewCourse;}
const click=a=>page.locator('[data-lesson="'+a+'"]').click();
async function home(){await page.locator('[data-nav="overview"]').click();await page.locator('.dashboard-grid').waitFor();}
async function choose(id){
  const button=page.locator('[data-course="'+id+'"]');
  if(await button.getAttribute('aria-pressed')!=='true')await button.click();
  await page.locator('[data-course="'+id+'"][aria-pressed="true"]').waitFor();
}
const skill=id=>page.locator('[data-cat="course-'+id+'"]');
async function openSkill(id){await chooseSkill(page,skill(id));await page.locator('[data-lesson-item]').waitFor();}
async function ready(id,phase='question'){
  const item=page.locator('[data-lesson-item="'+id+'"]');await item.waitFor();
  if(phase==='question'){
    await item.locator('#lesson-check').waitFor();
    if(!(await item.locator('.lesson-choices').count()))
      await page.waitForFunction(()=>document.querySelector('#lesson-answer')?.tagName==='MATH-FIELD');
  }else await item.locator('#lesson-feedback').waitFor();
}
async function setAnswer(value){
  if(await page.locator('.lesson-choices').count())await page.locator('input[name="lesson-choice"][value="'+value+'"]').check();
  else await page.locator('#lesson-answer').evaluate((f,v)=>{f.value=v;f.dispatchEvent(new Event('input',{bubbles:true}));},value);
}
async function check(id,value=answers[id]){
  assert.ok(value!==undefined,'Expected test answer for '+id);await ready(id);await setAnswer(value);
  await page.locator('#lesson-check').click();await ready(id,'feedback');
}
async function next(id){await click('continue');if(id)await ready(id);else await page.getByRole('heading',{name:'Session complete',exact:true}).waitFor();}
async function finish(){await click('exit');await page.locator('.course-setup').waitFor();}
async function end(){await page.locator('[data-action="course-end"]').click();await waitForNative(async()=>!(await window.epsilon.bootstrap()).state.previewCourse.session);await page.locator('.course-setup').waitFor();}
async function review(){
  await page.locator('[data-action="course-start"][data-kind="review"]').click();
  await page.locator('[data-lesson-item]').waitFor();
  const c=await course();assert.equal(c.session.kind,'review');return c.session.queue;
}
async function layouts(name){
  for(const theme of ['light','dark']){
    await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
    for(const width of [1180,800,640,360]){
      await page.setViewportSize({width,height:840});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' '+theme+' '+width);
    }
    await page.screenshot({path:join(results,'course-'+name+'-'+theme+'-'+kind+'.png'),fullPage:true});
  }
  await page.setViewportSize({width:1180,height:840});
}
try{
  await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
  await waitForNative(async()=>!!(await window.epsilon.bootstrap()).state);
  legacy=(await snapshot()).state;
  assert.equal(await page.locator('[data-course="algebra"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.category-grid .category-card').count(),12);
  await choose('sciences-po');
  assert.equal(await page.locator('.category-grid .category-card').count(),69);
  assert.equal(await page.locator('.course-skill').count(),62);
  assert.equal(await page.locator('.figure-preview-link').count(),0);
  assert.equal(await page.locator('[data-nav]').count(),4);
  assert.equal(await skill('F.sign').locator('.course-skill-evidence').textContent(),'Not checked yet');
  await layouts('home-new');
  await page.getByRole('button',{name:'Choose',exact:true}).click();
  await page.locator('.course-setup').waitFor();
  assert.equal(await page.locator('[data-kind="review"]').isDisabled(),true);
  await layouts('setup-new');
  await home();await page.locator('[data-action="course-start"][data-kind="recommended"]').click();
  await ready('sp-sign-d1');assert.equal(await page.locator('.lesson-help').count(),0);
  await page.locator('#lesson-check').click();assert.equal(await page.locator('#lesson-feedback').count(),0);
  await check('sp-sign-d1');await next('sp-dist-d1');await check('sp-dist-d1','0');await next('sp-quot-d1');
  assert.equal(await page.locator('.lesson-help').count(),0);
  await click('skip');await ready('sp-quot-d1','feedback');
  assert.equal(await page.locator('#lesson-feedback h3').textContent(),'Not assessed');
  assert.equal(await page.locator('#lesson-feedback .lesson-steps').count(),0);
  await next('s4-s-index-d1');await click('skip');await ready('s4-s-index-d1','feedback');await next('s4-s-arith-d1');await click('skip');await ready('s4-s-arith-d1','feedback');await next('s4-s-geom-d1');await click('skip');await ready('s4-s-geom-d1','feedback');await next();assert.equal((await course()).session.observations.at(-1).grading,'skip');
  await finish();await home();
  assert.equal(await skill('F.sign').locator('.course-skill-evidence').textContent(),'Starting check passed');
  assert.equal(await skill('F.dist').locator('.course-skill-evidence').textContent(),'Needs practice');
  assert.equal(await skill('D.quot').locator('.course-skill-evidence').textContent(),'Not checked yet');
  await layouts('home-diagnostic');
  checks.push('Course choice and original Skills shell; diagnostic passed, failed and skipped stay distinct, with no help, automatic solution disclosure on skip or false mastery.');
  await openSkill('D.quot');await ready('sp-quot-p1');assert.equal((await course()).session.maxSupport,2);
  await finish();await end(); // Explicitly end an unsubmitted question; it cannot reappear as fresh.
  assert.equal((await course()).history.at(-1).grading,'skip');
  await openSkill('F.dist');await ready('sp-dist-p1');assert.equal((await course()).session.maxSupport,2);
  await check('sp-dist-p1');await next('sp-dist-p2');assert.equal((await course()).session.maxSupport,1);
  await check('sp-dist-p2');await next('sp-dist-p3');assert.equal((await course()).session.maxSupport,0);
  assert.equal(await page.locator('.lesson-help').count(),0);await check('sp-dist-p3');
  const held=(await course()).session;
  await finish();await choose('algebra');assert.equal(await page.locator('.category-grid .category-card').count(),12);
  await choose('sciences-po');assert.deepEqual((await course()).session,held);
  await application.close();application=null;await launch();await page.locator('.dashboard-grid').waitFor();
  assert.equal(await page.locator('[data-course="sciences-po"]').getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Resume',exact:true}).click();await ready('sp-dist-p3','feedback');
  assert.deepEqual((await course()).session,held);
  await finish();await end();
  checks.push('Any skill is selectable without a prerequisite lock; support fades automatically on fresh variants. Switching courses and restarting preserves the exact saved feedback; ending is explicit and preserves history.');
  let queue=await review();
  assert.deepEqual(new Set(queue),new Set(['sp-sign-r1','sp-dist-r1']));
  for(let i=0;i<queue.length;i++){await ready(queue[i]);assert.equal(await page.locator('.lesson-help').count(),0);await check(queue[i]);await next(queue[i+1]);}
  await finish();assert.equal(await page.locator('[data-kind="review"]').isDisabled(),true);
  await openSkill('D.quot');await ready('sp-quot-p2');assert.equal((await course()).session.maxSupport,2);
  await check('sp-quot-p2');await next('sp-quot-p3');assert.equal((await course()).session.maxSupport,1);
  await check('sp-quot-p3');await next('sp-quot-p4');assert.equal((await course()).session.maxSupport,0);
  await check('sp-quot-p4');await finish();await end();
  queue=await review();
  assert.deepEqual(new Set(queue),new Set(['sp-quot-r1','sp-quot-c1']));
  for(let i=0;i<queue.length;i++){await ready(queue[i]);assert.equal(await page.locator('.lesson-help').count(),0);await check(queue[i]);await next(queue[i+1]);}
  await finish();
  checks.push('Atomic formula and condition recall use the shared practice card; both automatic math and choice grading are checked. Recall is not independent execution.');
  assert.equal(await page.locator('[data-kind="review"]').isDisabled(),true);
  const now=Date.now()+11*60000;await page.evaluate(t=>{Date.now=()=>t;},now);await home();await page.getByRole('button',{name:'Choose',exact:true}).click();
  queue=await review();assert.ok(queue.includes('sp-dist-l1')&&queue.includes('sp-quot-l1'));
  for(let i=0;i<queue.length;i++){
    const id=queue[i];await ready(id);assert.equal(await page.locator('.lesson-help').count(),0);
    if(id.endsWith('-l1'))assert.equal(await page.locator('.category-pill').textContent(),'Mixed review');
    await check(id);await next(queue[i+1]);
  }
  await finish();await home();const c=await course(),all=[...c.history,...c.session.observations];
  assert.equal(new Set(all.map(o=>o.itemId)).size,all.length);
  assert.equal(await skill('F.dist').locator('.course-skill-evidence').textContent(),'Solved again later');
  assert.equal(await skill('D.quot').locator('.course-skill-evidence').textContent(),'Solved again later');
  await layouts('home-rechecked');
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  checks.push('Due queue contains fresh recall and mixed execution variants only after simulated eligibility; distinct retention evidence, unique attempts, unchanged original progress, no network requests.');
  const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};
  await writeFile(join(results,'course-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){
  await page?.screenshot({path:join(results,'course-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
  await writeFile(join(results,'course-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));throw error;
}finally{await application?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
