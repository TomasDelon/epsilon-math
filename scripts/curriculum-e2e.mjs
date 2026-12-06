import {setEditorLatex,expressionEditorLatex} from '../src/renderer/math-entry.js';
import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';
import {STAGE4_ITEMS} from '../src/renderer/curriculum-stage4.js';
import {COURSE_ITEMS} from '../src/renderer/course-items.js';

const root=dirname(dirname(fileURLToPath(import.meta.url))),temporary=await mkdtemp(join(tmpdir(),'epsilon-curriculum-e2e-')),results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
let application,page,legacy,checks=[],errors=[],requests=[];
const answers={
 's4-q-roots-p1':'{3,0.5}','s4-q-roots-p2':'{-5}','s4-q-roots-p3':'empty',
 's4-q-roots-r1':'2','s4-q-roots-r2':'1','s4-q-roots-r3':'0','s4-q-roots-l1':'{-3,6}',
 's4-q-roots-r4':'2','s4-q-roots-r5':'1','s4-q-roots-r6':'0',
 's4-s-asum-p1':'140','s4-s-asum-p2':'44','s4-s-asum-p3':'126',
 's4-r-den-p1':'(-inf,2)U(2,7)U(7,inf)','s4-r-den-p2':'R\\{-4,-1}','s4-r-den-p3':'R\\{6}','s4-r-den-p4':'R\\{8}',
 's4-r-sqrt-p1':'[1.4,inf)','s4-r-sqrt-p2':'(-inf,6]','s4-r-sqrt-p3':'[-9/2,inf)',
 's4-r-equations-p1':'{3}','s4-r-equations-p2':'{5}','s4-r-equations-p3':'empty','s4-r-equations-p4':'(ln(8)-2)/3',
 's4-r-equations-p5':'(e^3+5)/2'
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
 await page.waitForLoadState('domcontentloaded');await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function state(){const {previewCourse,...rest}=(await snapshot()).state;assert.deepEqual(rest,legacy);return previewCourse;}
const click=a=>page.locator('[data-lesson="'+a+'"]').click();
const current=id=>page.locator('[data-lesson-item="'+id+'"]');
const item=id=>COURSE_ITEMS[id];
async function ready(id,phase='question'){
 await current(id).waitFor();
 if(phase==='question'){
  await current(id).locator('#lesson-check').waitFor();
  const q=item(id);assert.ok(q,'Known course item '+id);
  if(!q.options){
   const tag='MATH-FIELD';
   await page.waitForFunction(t=>document.querySelector('#lesson-answer')?.tagName===t,tag);
  }
 }else await current(id).locator('#lesson-feedback').waitFor();
}
async function setAnswer(value){
 if(await page.locator('.lesson-choices').count())await page.locator('input[name="lesson-choice"][value="'+value+'"]').check();
 else if(await page.locator('#lesson-answer').evaluate(e=>e.tagName)==='INPUT')await page.locator('#lesson-answer').fill(value);
 else {
  const id=await page.locator('[data-lesson-item]').getAttribute('data-lesson-item');
  const q=COURSE_ITEMS[id];
  const latex=q.inputType==='real-set'?setEditorLatex(value):q.inputType==='manual-expression'?expressionEditorLatex(value):value;
  await page.locator('#lesson-answer').evaluate((el,v)=>{el.setValue(v);el.dispatchEvent(new Event('input',{bubbles:true}));},latex);
 }
}
async function check(id,value=answers[id]){assert.ok(value!==undefined,id);await ready(id);await setAnswer(value);await page.locator('#lesson-check').click();await ready(id,'feedback');}
async function next(id){await click('continue');if(id)await ready(id);else await page.getByRole('heading',{name:'Session complete',exact:true}).waitFor();}
async function finish(){await click('exit');await page.locator('.course-setup').waitFor();}
async function end(){await page.locator('[data-action="course-end"]').click();await waitForNative(async()=>!(await window.epsilon.bootstrap()).state.previewCourse.session);await page.locator('.course-setup').waitFor();}
async function skill(id,first){await chooseSkill(page,'[data-cat="course-'+id+'"]');await ready(first);}
async function review(){
 await page.locator('[data-action="course-start"][data-kind="review"]').click();
 await page.locator('[data-lesson-item]').waitFor();
 const c=await state();assert.equal(c.session.kind,'review');return c.session.queue;
}
async function layouts(name){
 for(const theme of ['light','dark']){
  await page.evaluate(t=>{document.documentElement.dataset.theme=t;window.scrollTo(0,0);},theme);
  for(const width of [1180,800,640,360]){
   await page.setViewportSize({width,height:840});
   const layout=await page.evaluate(()=>{
    const visible=[...document.querySelectorAll('.adaptive-lesson .lesson-steps math,.adaptive-lesson .lesson-given math')].filter(e=>e.getClientRects().length);
    const bad=visible.filter(el=>{const r=el.getBoundingClientRect();return r.left<0||r.right>innerWidth+1;}).map(el=>el.textContent.slice(0,130));
    return {pageWidth:document.documentElement.scrollWidth,inner:innerWidth,bad};
   });
   assert.ok(layout.pageWidth<=layout.inner+1,name+' '+theme+' '+width+' '+JSON.stringify(layout));
   assert.deepEqual(layout.bad,[],name+' '+theme+' '+width+' math overflow');
  }
  await page.screenshot({path:join(results,'curriculum-'+name+'-'+theme+'-'+kind+'.png'),fullPage:true});
 }
 await page.setViewportSize({width:1180,height:840});
}
try{
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
 await waitForNative(async()=>!!(await window.epsilon.bootstrap()).state);
 const before=(await snapshot()).state;const {previewCourse,...rest}=before;legacy=rest;
 await page.locator('[data-course="sciences-po"]').click();await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();
 assert.equal(await page.locator('.course-skill').count(),62);
 assert.equal(await page.locator('.category-grid .category-card').count(),69);
 assert.equal(await page.locator('[data-nav]').count(),4);
 await layouts('course-home');
 // Render every authored display expression and correction using the real bundled KaTeX.
 const expressions=STAGE4_ITEMS.flatMap(q=>[q.given,...q.steps,...(q.rule?[q.rule.math,...q.rule.example]:[])].map(value=>({id:q.id,value})));
 const formulaFailures=await page.evaluate(entries=>entries.flatMap(({id,value})=>{try{window.katex.renderToString(value,{displayMode:true,throwOnError:true,trust:false,output:'mathml'});return [];}catch(e){return [{id,value,error:e.message}];}}),expressions);
 assert.deepEqual(formulaFailures,[],'Every authored math block must render');
 checks.push('All '+expressions.length+' stage-4 authored math blocks render with the bundled renderer; all62 Skills remain in the existing course shell.');
 await skill('Q.roots','s4-q-roots-p1');
 assert.equal(await page.locator('.lesson-help').count(),1);
 assert.equal(await page.locator('#lesson-answer').evaluate(el=>el.tagName),'MATH-FIELD');
 assert.equal(await page.locator('.lesson-notation').count(),1);
 assert.equal(await page.locator('.math-figure').count(),0);
 await setAnswer('{1/2,');await page.locator('#lesson-check').click();assert.equal(await page.locator('#lesson-feedback').count(),0);assert.equal((await state()).session.observations.length,0);
 await layouts('roots-input');
 await check('s4-q-roots-p1');assert.equal((await state()).session.observations.at(-1).outcome,'correct');
 await layouts('roots-correction');
 await next('s4-q-roots-p2');assert.equal((await state()).session.maxSupport,1);await check('s4-q-roots-p2');
 await next('s4-q-roots-p3');assert.equal((await state()).session.maxSupport,0);assert.equal(await page.locator('.lesson-help').count(),0);
 await check('s4-q-roots-p3');assert.equal((await state()).session.observations.at(-1).maxSupport,0);
 await finish();await end();
 let queue=await review();
 assert.deepEqual(new Set(queue),new Set(['s4-q-roots-r1','s4-q-roots-r2','s4-q-roots-r3']));
 for(let i=0;i<queue.length;i++){await ready(queue[i]);assert.equal(await page.locator('.lesson-help').count(),0);await check(queue[i]);await next(queue[i+1]);}
 await finish();
 assert.equal(await page.locator('[data-kind="review"]').isDisabled(),true);
 const future=Date.now()+11*60000;await page.evaluate(t=>{window.__curriculumRealNow=Date.now;Date.now=()=>t;},future);
 await page.locator('[data-nav="overview"]').click();await page.getByRole('button',{name:'Choose',exact:true}).click();
 queue=await review();assert.ok(queue.includes('s4-q-roots-l1'));
 for(let i=0;i<queue.length;i++){await ready(queue[i]);assert.equal(await page.locator('.lesson-help').count(),0);await check(queue[i]);await next(queue[i+1]);}
 await finish();await page.evaluate(()=>{Date.now=window.__curriculumRealNow;delete window.__curriculumRealNow;});
 checks.push('Rational roots, double root, empty set, incomplete-input handling, automatic support fading, three independent recall objectives and fresh due-time retention.');
 await skill('S.asum','s4-s-asum-p1');
 assert.equal(await page.locator('#lesson-answer').evaluate(el=>el.tagName),'MATH-FIELD');
 await check('s4-s-asum-p1');await next('s4-s-asum-p2');await check('s4-s-asum-p2');await next('s4-s-asum-p3');await check('s4-s-asum-p3');await layouts('arithmetic-sum-correction');
 await finish();await end();
 await skill('R.den','s4-r-den-p1');await check('s4-r-den-p1');await next('s4-r-den-p2');await check('s4-r-den-p2');await next('s4-r-den-p3');await check('s4-r-den-p3');await next('s4-r-den-p4');
 await check('s4-r-den-p4');assert.equal((await state()).session.observations.at(-1).outcome,'wrong');await layouts('rational-domain-correction');
 const held=(await state()).session;await application.close();application=null;await launch();await page.locator('.dashboard-grid').waitFor();
 await page.getByRole('button',{name:'Resume',exact:true}).click();await ready('s4-r-den-p4','feedback');assert.deepEqual((await state()).session,held);
 await finish();await end();
 await skill('R.sqrt','s4-r-sqrt-p1');await check('s4-r-sqrt-p1');await next('s4-r-sqrt-p2');await check('s4-r-sqrt-p2');await next('s4-r-sqrt-p3');await check('s4-r-sqrt-p3');assert.equal((await state()).session.observations.at(-1).outcome,'wrong');
 await finish();await end();
 checks.push('MathLive numeric entry, rational set-equivalence, original cancellation holes and strict square-root denominator boundary; saved wrong feedback survives restart.');
 await skill('R.equations','s4-r-equations-p1');await check('s4-r-equations-p1');await next('s4-r-equations-p2');await check('s4-r-equations-p2');await next('s4-r-equations-p3');await check('s4-r-equations-p3');await next('s4-r-equations-p4');
 await check('s4-r-equations-p4');let s=(await state()).session;assert.equal(s.phase,'selfcheck');assert.equal(s.observations.length,3);await layouts('manual-expression');
 await click('self-correct');await waitForNative(async()=>(await window.epsilon.bootstrap()).state.previewCourse.session.phase==='feedback');
 s=(await state()).session;assert.equal(s.observations.at(-1).grading,'manual');assert.equal(s.observations.at(-1).outcome,'self-correct');assert.equal(s.observations.at(-1).maxSupport,3);
 await next('s4-r-equations-p5');await check('s4-r-equations-p5');await click('self-practice');await waitForNative(async()=>(await window.epsilon.bootstrap()).state.previewCourse.session.phase==='feedback');
 assert.equal((await state()).session.observations.at(-1).outcome,'self-practice');await next('s5-r-equations-no-solution-p1');await check('s5-r-equations-no-solution-p1','empty');await next();await finish();
 await page.locator('[data-course="algebra"]').click();await page.locator('[data-course="algebra"][aria-pressed="true"]').waitFor();
 assert.equal(await page.locator('.category-grid .category-card').count(),12);await state();
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 checks.push('Exact transcendental expressions use explicit manual assessment, not an automatic grade. Original algebra and settings unchanged; offline.');
 const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};
 await writeFile(join(results,'curriculum-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){
 await page?.screenshot({path:join(results,'curriculum-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
 await writeFile(join(results,'curriculum-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));throw error;
}finally{await application?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
