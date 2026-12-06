import {setEditorLatex,expressionEditorLatex} from '../src/renderer/math-entry.js';
import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {_electron as electron} from 'playwright';
import {STAGE5_SKILLS,STAGE5_ITEMS} from '../src/renderer/curriculum-stage5.js';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const temporary=await mkdtemp(join(tmpdir(),'epsilon-curriculum-complete-')),results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
const items=Object.fromEntries(STAGE5_ITEMS.map(q=>[q.id,q]));
let application,page,legacy,checks=[],errors=[],requests=[],draftTrace=[];

async function launch(){
 application=await electron.launch({...(executablePath?{executablePath}:{}),args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],env:{...process.env,EPSILON_PROFILE_DIR:temporary},timeout:45000});
 if(executablePath)assert.equal(await application.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
 page=await application.firstWindow();page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 await page.waitForLoadState('domcontentloaded');
 await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function waitState(predicate,label){
 const deadline=Date.now()+15000;
 while(Date.now()<deadline){const value=(await snapshot()).state;if(predicate(value)===true)return value;await delay(50);}
 throw Error('Timed out waiting for '+label);
}
async function state(){
 const {previewCourse,...rest}=(await snapshot()).state;
 assert.deepEqual(rest,legacy,'Course work must preserve original progress, rewards, settings and other preview records');
 return previewCourse;
}
const current=id=>page.locator('[data-lesson-item="'+id+'"]');
const click=a=>page.locator('[data-lesson="'+a+'"]').click();
async function ready(id,phase='question'){
 await current(id).waitFor();
 if(phase!=='question'){await current(id).locator('#lesson-feedback').waitFor();return;}
 await current(id).locator('#lesson-check').waitFor();
 const q=items[id];assert.ok(q,id);
 if(!q.options&&q.inputType!=='manual-sketch'){
  if(q.inputType==='manual-written')await page.locator('#lesson-answer[data-written-answer] textarea.written-prose').waitFor({state:'attached'});
  else{
   const tag='MATH-FIELD';
   await page.waitForFunction(t=>document.querySelector('#lesson-answer')?.tagName===t,tag);
  }
 }
}
async function setAnswer(value){
 if(await page.locator('.lesson-choices').count())await page.locator('input[name="lesson-choice"][value="'+value+'"]').check();
 else if(await page.locator('#lesson-answer[data-written-answer]').count()){
  const prose=page.locator('#lesson-answer textarea.written-prose');
  if(!await prose.isVisible())await page.locator('#lesson-answer [data-written-action="explanation"]').click();
  await prose.fill(value);
 }
 else if(['INPUT','TEXTAREA'].includes(await page.locator('#lesson-answer').evaluate(e=>e.tagName)))await page.locator('#lesson-answer').fill(value);
 else {
  const id=await page.locator('[data-lesson-item]').getAttribute('data-lesson-item');
  const q=items[id];
  const latex=q.inputType==='real-set'?setEditorLatex(value):q.inputType==='manual-expression'?expressionEditorLatex(value):value;
  await page.locator('#lesson-answer').evaluate((el,v)=>{el.setValue(v);el.dispatchEvent(new Event('input',{bubbles:true}));},latex);
 }
}
async function submit(id,value=items[id].answer){
 await ready(id);await setAnswer(value);await page.locator('#lesson-check').click();await ready(id,'feedback');
 return (await state()).session;
}
async function selfcheck(matches=true){
 await click(matches?'self-correct':'self-practice');
 await waitState(s=>s.previewCourse.session?.phase==='feedback','manual feedback');
 const s=(await state()).session,o=s.observations.at(-1);
 assert.equal(o.grading,'manual');assert.equal(o.maxSupport,3);
 assert.equal(o.outcome,matches?'self-correct':'self-practice');
 return s;
}
async function start(skill){
 await chooseSkill(page,'[data-cat="course-'+skill+'"]');
 await page.locator('[data-lesson-item]').waitFor();
 const s=(await state()).session;assert.equal(s.skill,skill);
 const id=s.queue[s.index];await ready(id);return id;
}
async function next(){
 await click('continue');
 const s=(await state()).session;
 if(s.phase==='done'){await page.getByRole('heading',{name:'Session complete',exact:true}).waitFor();return null;}
 const id=s.queue[s.index];await ready(id);return id;
}
async function finish(){
 await click('exit');await page.locator('.course-setup').waitFor();
 if((await state()).session?.phase!=='done'){
  await page.locator('[data-action="course-end"]').click();
  await waitState(s=>s.previewCourse.session===null,'course session archive');
 }
 await page.locator('.course-setup').waitFor();
}
async function layouts(name){
 for(const theme of ['light','dark']){
  await page.evaluate(t=>{document.documentElement.dataset.theme=t;window.scrollTo(0,0);},theme);
  for(const width of [1180,800,640,360]){
   await page.setViewportSize({width,height:840});
   const layout=await page.evaluate(()=>{
    const visible=[...document.querySelectorAll('.adaptive-lesson .lesson-steps math,.adaptive-lesson .lesson-given math,.adaptive-lesson .course-reading-figure img,.adaptive-lesson textarea')].filter(e=>e.getClientRects().length);
    const bad=visible.filter(el=>{const r=el.getBoundingClientRect();return r.left<0||r.right>innerWidth+1;}).map(el=>el.tagName+':'+el.textContent.slice(0,100));
    return {pageWidth:document.documentElement.scrollWidth,inner:innerWidth,bad};
   });
   assert.ok(layout.pageWidth<=layout.inner+1,name+' '+theme+' '+width+' '+JSON.stringify(layout));
   assert.deepEqual(layout.bad,[],name+' '+theme+' '+width+' overflow');
   if(name==='written-question'&&process.env.EPSILON_TRACE_DRAFT){const stored=(await snapshot()).state.previewCourse.session;draftTrace.push({theme,width,stored:stored.draft.length,typed:(await page.locator('#lesson-answer textarea.written-prose').inputValue()).length,at:Date.now()});}
  }
  await page.screenshot({path:join(results,'curriculum-complete-'+name+'-'+theme+'-'+kind+'.png'),fullPage:true});
 }
 await page.setViewportSize({width:1180,height:840});
}

try{
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
 await waitState(s=>!!s,'initial profile state');
 const {previewCourse,...rest}=(await snapshot()).state;legacy=rest;
 await page.locator('[data-course="sciences-po"]').click();
 await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();
 assert.equal(await page.locator('.course-skill').count(),62);
 assert.equal(await page.locator('[data-nav]').count(),4);
 for(const skill of STAGE5_SKILLS)assert.equal(await page.locator('[data-cat="course-'+skill.id+'"]').count(),1,skill.id);

 const blocks=STAGE5_ITEMS.flatMap(q=>[q.given,...q.steps,...(q.rule?[q.rule.math,...q.rule.example]:[])].map(value=>({id:q.id,value})));
 assert.equal(blocks.length,1512);
 const formulaFailures=await page.evaluate(entries=>entries.flatMap(({id,value})=>{
  try{window.katex.renderToString(value,{displayMode:true,throwOnError:true,trust:false,output:'mathml'});return [];}
  catch(e){return [{id,value,error:e.message}];}
 }),blocks);
 assert.deepEqual(formulaFailures,[],'Every new authored mathematical block must render in the actual desktop renderer');
 checks.push('All 1,512 authored math blocks render with bundled KaTeX; all 41 new skills use the existing 62-skill course shell and four-tab navigation.');

 let id=await start('D.poly');
 for(let i=0;i<4;i++){
  const before=(await state()).session;
  if(i<3)assert.equal(before.maxSupport,2-i,'Automatic assistance fades for this skill only');
  if(i===3)assert.equal(before.maxSupport,0,'One error alone does not immediately restore support');
  assert.equal(await page.locator('[data-course-figure]').count(),0,'Ordinary symbolic work has no unsolicited plot');
  const s=await submit(id,i>=2?'0':items[id].answer);
  assert.equal(s.observations.at(-1).outcome,i>=2?'wrong':'correct');
  if(i===0)await layouts('derivative-correction');
  if(i<3)id=await next();
 }
 await finish();
 checks.push('MathLive polynomial derivatives, 2/1/0 automatic support fading and faithful recording of two incorrect answers submitted without help.');

 for(const skill of ['D.mix','T.line','M.partial','F.ineq','M.hessian']){
  id=await start(skill);
  assert.equal(await page.locator('[data-course-figure]').count(),0);
  const s=await submit(id);
  assert.equal(s.observations.at(-1).outcome,'correct',skill);
  assert.equal(s.observations.at(-1).grading,'automatic',skill);
  await finish();
 }
 checks.push('Exact quotient derivatives, tangent equations, partial derivatives, complete interval answers and Hessian choice pass through their actual answer controls.');

 id=await start('F.factor');
 assert.equal(items[id].inputType,'manual-expression');
 let s=await submit(id);
 assert.equal(s.phase,'selfcheck');assert.equal(s.observations.length,0);
 await selfcheck();await finish();
 id=await start('D.basic');assert.equal(items[id].inputType,'manual-expression');
 s=await submit(id);assert.equal(s.phase,'selfcheck');await selfcheck(false);await finish();
 checks.push('Requested factorised forms and unsupported exponential derivative expressions use explicit self-review without automatic correctness or method credit.');

 id=await start('M.domain');assert.equal(items[id].inputType,'manual-written');
 assert.equal(await page.locator('#lesson-answer').evaluate(el=>typeof el.getValue),'function');
 await page.locator('#lesson-check').click();
 assert.equal(await page.locator('#lesson-feedback').count(),0);
 assert.equal((await state()).session.observations.length,0);
 const written=(items[id].answer+'\n'+items[id].explanation+'\n'+
  'The radicand must be nonnegative because the square root is real. Its zero boundary is allowed: there is no denominator in this expression. The condition describes a closed disk in the plane, not a square formed by separate bounds on x and y. Every point satisfying this condition is admissible, and a point outside it makes the radicand negative. This gives both necessity and sufficiency for the stated domain.').padEnd(1200,' ');
 await setAnswer(written);
 await waitState(s=>s.previewCourse.session?.draft===written,'written draft autosave');
 await layouts('written-question');
 const held=(await state()).session;
 if(process.env.EPSILON_TRACE_DRAFT)console.log(JSON.stringify({draftTrace,heldLength:held.draft.length}));
 await application.close();application=null;await launch();await page.locator('.dashboard-grid').waitFor();
 await page.getByRole('button',{name:'Resume',exact:true}).click();await ready(id);
 assert.equal(await page.locator('#lesson-answer textarea.written-prose').inputValue(),written);
 assert.deepEqual((await state()).session,held);
 s=await submit(id,written);
 assert.equal(s.phase,'selfcheck');assert.equal(s.observations.length,0);
 assert.equal(await page.locator('.lesson-submitted .written-plain').textContent(),written);
 await layouts('written-correction');
 await selfcheck();
 id=await next();assert.equal((await state()).session.visible,2,'One self-review does not yet lower help');
 s=await submit(id);assert.equal(s.phase,'selfcheck');await selfcheck();
 id=await next();assert.equal((await state()).session.visible,1,'Two self-reviews permit a less-supported fresh trial');
 s=await submit(id);assert.equal(s.phase,'selfcheck');await selfcheck();
 id=await next();assert.equal((await state()).session.visible,1);
 s=await submit(id);assert.equal(s.phase,'selfcheck');await selfcheck();
 assert.ok((await state()).session.observations.every(o=>o.grading==='manual'&&o.maxSupport===3));
 await finish();
 checks.push('A 1,200-character written draft survives local autosave and restart; empty work is not graded. Whole-question work receives explicit self-review, with gradual help removal but no independent mastery claim.');

 id=await start('R.graph');
 for(let i=0;i<4;i++){
  const q=items[id];assert.equal(q.figure.purpose,'graph-reading');
  assert.ok(!q.given.includes('f(x)='));
  const figure=page.locator('[data-course-figure="'+q.figure.id+'"]');
  await figure.waitFor();assert.equal(await figure.locator('img').count(),2);
  await page.waitForFunction(figureId=>[...document.querySelectorAll('[data-course-figure="'+figureId+'"] img')].every(img=>img.complete&&img.naturalWidth>0),q.figure.id);
  for(const src of await figure.locator('img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))))assert.match(src,/-question-(light|dark)\.svg$/);
  assert.equal(await page.locator('.lesson-steps').count()>0,(await state()).session.visible>0);
  if(i===0)await layouts('graph-reading-question');
  s=await submit(id,i>=2?'0':q.answer);
  assert.equal(s.observations.at(-1).outcome,i>=2?'wrong':'correct');
  for(const src of await page.locator('[data-course-figure="'+q.figure.id+'"] img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))))assert.match(src,/-correction-(light|dark)\.svg$/);
  if(i===0)await layouts('graph-reading-correction');
  if(i<3)id=await next();
 }
 id=await next();assert.equal(items[id].inputType,'manual-sketch');
 assert.equal((await state()).session.visible,1,'Two incorrect readings restore same-skill support');
 assert.equal(await page.locator('[data-course-figure]').count(),0,'The sketch correction stays hidden before checking');
 await finish();
 checks.push('Four actual graph-reading tasks load authored local question figures before input, switch to correction figures after checking, and remain within the layout at four widths and both themes. Two reading errors restore support on the next fresh same-skill task. Sketch-native behavior is covered by the separate sketch suite.');

 await page.locator('[data-course="algebra"]').click();
 await page.locator('[data-course="algebra"][aria-pressed="true"]').waitFor();
 assert.equal(await page.locator('.category-grid .category-card').count(),12);
 await state();assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};
 await writeFile(join(results,'curriculum-complete-e2e-'+kind+'.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
}catch(error){
 await page?.screenshot({path:join(results,'curriculum-complete-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
 await writeFile(join(results,'curriculum-complete-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests,draftTrace},null,2));
 throw error;
}finally{
 await application?.close().catch(()=>{});
 await rm(temporary,{recursive:true,force:true});
}
