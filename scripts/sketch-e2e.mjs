import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';
import {COURSE_ITEMS} from '../src/renderer/course-items.js';
import {decodeSketch,validSketch,hasSketchContent,emptySketch} from '../src/renderer/reasoning/sketch-model.mjs';

const root=dirname(dirname(fileURLToPath(import.meta.url))),results=join(root,'test-results');
const temporary=await mkdtemp(join(tmpdir(),'epsilon-sketch-e2e-'));
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
await mkdir(results,{recursive:true});
let application,page,legacy,nativeCrash=null,checks=[],errors=[],requests=[],sketchRequests=[];
const sketchItems=Object.values(COURSE_ITEMS).filter(q=>q.inputType==='manual-sketch');
const first='s5-r-graph-sketch-p1',second='s5-r-graph-sketch-p2';
async function launch(){
 application=await electron.launch({...(executablePath?{executablePath}:{}),args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],env:{...process.env,EPSILON_PROFILE_DIR:temporary},timeout:45000});
 if(executablePath)assert.equal(await application.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
 page=await application.firstWindow();page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());if(/\/sketch-[a-z-]+\.(?:svg|png)/.test(r.url()))sketchRequests.push(r.url());});
 await page.waitForLoadState('domcontentloaded');
 await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function course(){const {previewCourse,...rest}=(await snapshot()).state;assert.deepEqual(rest,legacy);return previewCourse;}
const action=name=>page.locator('[data-lesson="'+name+'"]').click();
const canvas=()=>page.locator('#lesson-sketch svg.sketch-canvas');
async function ready(id,phase='question'){
 await page.locator('[data-lesson-item="'+id+'"]').waitFor();
 await canvas().waitFor();
 if(phase==='question')await page.locator('#lesson-check').waitFor();
 else await page.locator('#lesson-feedback').waitFor();
 await page.waitForFunction(()=>!document.querySelector('#main')?.inert);
 assert.equal((await course()).session.phase,phase);
}
async function saved(predicate){
 const deadline=Date.now()+15000;
 do{
  const raw=(await course()).session.draft;
  if(predicate==='content'?hasSketchContent(raw):predicate==='two-strokes'?decodeSketch(raw)?.strokes.length===2:raw===predicate)return raw;
  await page.waitForTimeout(50);
 }while(Date.now()<deadline);
 throw Error('Timed out waiting for the exact sketch draft in native SQLite: '+predicate);
}
async function geometry(){
 return canvas().evaluate(el=>{
   const r=el.getBoundingClientRect(),v=el.viewBox.baseVal;
   const lines=[...el.querySelectorAll('.sketch-grid line')];
   const xs=lines.flatMap(l=>[l.x1.baseVal.value,l.x2.baseVal.value]),ys=lines.flatMap(l=>[l.y1.baseVal.value,l.y2.baseVal.value]);
   return {x:r.x,y:r.y,w:r.width,h:r.height,vw:v.width,vh:v.height,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
 });
}
async function screenPoint(point){
 const g=await geometry();
 return {x:g.x+(g.left+point[0]*(g.right-g.left))*g.w/g.vw,y:g.y+(g.bottom-point[1]*(g.bottom-g.top))*g.h/g.vh};
}
async function mouseStroke(points,finish=true){
 await canvas().scrollIntoViewIfNeeded();
 let p=await screenPoint(points[0]);await page.mouse.move(p.x,p.y);await page.mouse.down();
 for(const point of points.slice(1)){p=await screenPoint(point);await page.mouse.move(p.x,p.y,{steps:2});}
 if(finish)await page.mouse.up();
}
async function resume(id,phase='question'){
 await page.locator('.dashboard-grid').waitFor();await page.getByRole('button',{name:'Resume',exact:true}).click();await ready(id,phase);
}
async function layouts(name,raw){
 for(const theme of ['light','dark']){
  await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  for(const width of [1180,800,640,360]){
   await page.setViewportSize({width,height:840});
   await page.waitForFunction(()=>[...document.querySelectorAll('.sketch-canvas')].every(e=>Math.abs(e.viewBox.baseVal.width-Math.max(220,e.getBoundingClientRect().width))<1));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' '+theme+' '+width+' page width');
   const g=await geometry();assert.ok(g.w>180&&g.w<=width&&g.h>=180,name+' canvas size '+width);
   assert.equal((await course()).session.draft,raw,'Resize must preserve exact original normalized points');
  }
  await page.screenshot({path:join(results,'sketch-'+name+'-'+theme+'-'+kind+'.png'),fullPage:true});
 }
 await page.setViewportSize({width:1180,height:840});
}
async function reference(id){
 const figure=page.locator('[data-course-figure="'+id+'"]');
 assert.equal(await figure.count(),1);
 assert.equal(await figure.locator('img').count(),2);
 await page.waitForFunction(id=>[...document.querySelectorAll('[data-course-figure="'+id+'"] img')].every(img=>img.complete&&img.naturalWidth>0),id);
 assert.equal(await figure.locator('img[src*="-question-"]').count(),0);
}
async function touchStroke(){
 await canvas().scrollIntoViewIfNeeded();
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 try{
  let p=await screenPoint([.24,.2]);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x,y:p.y,id:1}]});
  for(const point of [[.28,.3],[.34,.4]]){p=await screenPoint(point);await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x,y:p.y,id:1}]});}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }finally{await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});await cdp.detach();}
}
try{
 assert.equal(Object.keys(COURSE_ITEMS).length,710);
 assert.equal(sketchItems.length,4);
 for(const q of sketchItems)for(const theme of ['light','dark']){
  const svg=await readFile(join(root,'src/renderer/assets/figures',q.sketch.figureId+'-correction-'+theme+'.svg'),'utf8');
  assert.match(svg,/<svg\b/);assert.doesNotMatch(svg,/(?:href|src)\s*=\s*["']https?:/);
 }
 checks.push('All 710 public course activities are present; four manual sketch tasks have local correction figures in both themes.');
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
 legacy=(await snapshot()).state;
 await page.locator('[data-course="sciences-po"]').click();await chooseSkill(page,'[data-cat="course-R.graph"]');
 await page.locator('[data-lesson-item]').waitFor();
 let skipped=0;
 while(await page.locator('[data-lesson-item]').getAttribute('data-lesson-item')!==first){
  assert.ok(skipped<6,'The selected graph skill should reach a sketch within its ordinary practice queue');
  await action('skip');await page.locator('#lesson-feedback').waitFor();
  assert.equal((await course()).session.observations.at(-1).grading,'skip');
  await action('continue');await page.locator('[data-lesson-item]').waitFor();skipped++;
 }
 await ready(first);
 assert.equal(await page.locator('.sketch-strokes > *').count(),0);
 assert.equal(await page.locator('[data-course-figure^="sketch-"]').count(),0);
 assert.deepEqual(sketchRequests,[]);
 await page.locator('#lesson-check').click();
 await page.locator('#lesson-notice:not([hidden])').waitFor();
 assert.match(await page.locator('#lesson-notice').textContent(),/Draw your answer/);
 assert.equal((await course()).session.phase,'question');
 assert.equal((await course()).session.observations.length,skipped);
 await canvas().evaluate(el=>el.dataset.identity='kept-across-autosave');
 const points=[[.3,.0125],[.5,.3125],[.7,.6125],[.9,.9125]];
 await mouseStroke(points,false);
 let rawFirst=await saved('content'),firstData=decodeSketch(rawFirst);
 assert.equal(firstData.strokes.length,1);assert.ok(firstData.strokes[0].length>=points.length);
 for(let i=0;i<2;i++)assert.ok(Math.abs(firstData.strokes[0][0][i]-points[0][i])<.003);
 const last=firstData.strokes[0].at(-1);for(let i=0;i<2;i++)assert.ok(Math.abs(last[i]-points.at(-1)[i])<.003);
 assert.equal(await canvas().getAttribute('data-identity'),'kept-across-autosave');
 assert.equal((await course()).session.observations.length,skipped);
 assert.deepEqual(sketchRequests,[]);
 // Terminate only this harness-owned Electron process, after SQLite confirms the
 // still-active stroke is persisted. This is crash recovery, not a graceful exit.
 const launcher=application.process();
 const native=await application.evaluate(({app})=>({pid:process.pid,profile:app.getPath('userData')}));
 assert.ok(Number.isSafeInteger(native.pid)&&native.pid>1&&native.pid!==process.pid,'Crash target must be this harness-owned native Electron process.');
 assert.equal(await realpath(native.profile),await realpath(join(temporary,'preview')),'Crash target must use this isolated test profile.');
 nativeCrash={target:'native-electron-main',signal:'SIGKILL',nativePid:native.pid,launcherPid:launcher.pid,distinctLauncher:native.pid!==launcher.pid};
 console.log('Abrupt crash target:',JSON.stringify(nativeCrash));
 let closeTimer;
 const launcherClosed=new Promise((resolve,reject)=>{
  launcher.once('close',(code,signal)=>resolve({code,signal}));
  closeTimer=setTimeout(()=>reject(Error('The AppImage launcher did not finish cleanup after the native Electron crash.')),30000);
 });
 try{
  // APPIMAGE_EXTRACT_AND_RUN may wrap Electron. Kill the evaluated native PID,
  // then let the launcher's normal child-exit cleanup finish before relaunch.
  process.kill(native.pid,'SIGKILL');
  nativeCrash.launcherExit=await launcherClosed;
 }finally{clearTimeout(closeTimer);}
 assert.throws(()=>process.kill(native.pid,0),{code:'ESRCH'},'The native main must be gone before reusing its profile.');
 application=null;
 await launch();await resume(first);
 assert.equal((await course()).session.draft,rawFirst);assert.equal(await page.locator('.sketch-strokes > *').count(),1);
 assert.deepEqual(sketchRequests,[]);
 checks.push('Blank axes with no answer curve; empty submission rejected. Mouse points autosave without DOM replacement, including an unfinished stroke, and recover byte-for-byte after abrupt Electron termination.');
 await page.locator('[data-nav="overview"]').click();await page.locator('.dashboard-grid').waitFor();await resume(first);
 assert.equal((await course()).session.draft,rawFirst);
 await layouts('input',rawFirst);
 await page.locator('#lesson-check').click();await ready(first,'selfcheck');
 assert.equal((await course()).session.draft,rawFirst);
 assert.equal((await course()).session.observations.length,skipped);
 assert.equal(await page.locator('.sketch-surface[data-read-only="true"]').count(),1);
 assert.equal(await page.locator('[data-sketch-action="clear"]').isVisible(),false);
 await reference(COURSE_ITEMS[first].sketch.figureId);
 assert.ok(sketchRequests.length>=2);
 const readonlyInk=await page.locator('.sketch-strokes').innerHTML();
 await mouseStroke([[.1,.1],[.8,.8]]);
 assert.equal(await page.locator('.sketch-strokes').innerHTML(),readonlyInk);
 assert.equal((await course()).session.draft,rawFirst);
 await layouts('correction',rawFirst);
 await action('self-correct');await ready(first,'feedback');
 let observation=(await course()).session.observations.at(-1);
 assert.equal(observation.grading,'manual');assert.equal(observation.outcome,'self-correct');assert.equal(observation.maxSupport,3);assert.equal(observation.raw,rawFirst);
 await application.close();application=null;await launch();await resume(first,'feedback');
 assert.equal((await course()).session.draft,rawFirst);await reference(COURSE_ITEMS[first].sketch.figureId);
 assert.equal(await page.locator('.sketch-surface[data-read-only="true"]').count(),1);
 checks.push('Navigation and clean restart retain exact submitted ink. Correction appears only after manual Check; the original drawing stays read-only and self-rating creates manual assisted evidence only.');
 await action('continue');await ready(second);
 assert.equal(await page.locator('.sketch-strokes > *').count(),0);
 assert.equal(await page.locator('[data-course-figure^="sketch-"]').count(),0);
 await canvas().focus();await page.keyboard.press('Space');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowUp');await page.keyboard.press('Shift+ArrowRight');await page.keyboard.press('Enter');
 const keyboardRaw=await saved('content'),keyboardData=decodeSketch(keyboardRaw);
 assert.equal(keyboardData.strokes.length,1);assert.equal(keyboardData.strokes[0].length,4);
 assert.deepEqual(keyboardData.strokes[0],[[.5,.5],[.52,.5],[.52,.52],[.6,.52]]);
 assert.equal((await course()).session.phase,'question','Enter ends the stroke without submitting');
 await touchStroke();
 const touchRaw=await saved('two-strokes');
 assert.equal(decodeSketch(touchRaw).strokes.length,2);
 await page.locator('[data-sketch-action="undo"]').click();assert.equal(await saved(keyboardRaw),keyboardRaw);
 await page.locator('[data-sketch-action="clear"]').click();assert.equal(await saved(emptySketch()),emptySketch());
 assert.equal(await page.locator('.sketch-strokes > *').count(),0);
 assert.equal(hasSketchContent((await course()).session.draft),false);
 await page.locator('#lesson-check').click();await page.locator('#lesson-notice:not([hidden])').waitFor();
 assert.equal((await course()).session.phase,'question');
 await page.locator('[data-sketch-action="undo"]').click();assert.equal(await saved(keyboardRaw),keyboardRaw);
 assert.equal(await page.locator('.sketch-strokes > *').count(),1);
 assert.equal(await page.locator('[data-course-figure^="sketch-"]').count(),0);
 checks.push('Real keyboard drawing supports arrows, Shift, Space and Enter; CDP touch pointer events draw a separate stroke. Undo removes one stroke, Clear persists an empty draft, and Undo after autosave restores the exact drawing.');
 await page.locator('#lesson-check').click();await ready(second,'selfcheck');await reference(COURSE_ITEMS[second].sketch.figureId);
 assert.equal((await course()).session.draft,keyboardRaw);
 await action('self-practice');await ready(second,'feedback');
 observation=(await course()).session.observations.at(-1);
 assert.equal(observation.grading,'manual');assert.equal(observation.outcome,'self-practice');assert.equal(observation.raw,keyboardRaw);assert.equal(observation.maxSupport,3);
 await action('continue');await page.getByRole('heading',{name:'Session complete',exact:true}).waitFor();
 const final=await course(),all=final.session.observations;
 assert.equal(all.filter(o=>o.grading==='manual').length,2);
 assert.equal(all.filter(o=>o.grading==='automatic').length,0);
 assert.ok(all.filter(o=>o.grading==='manual').every(o=>validSketch(o.raw)&&hasSketchContent(o.raw)));
 const summary=await page.locator('.lesson-summary').evaluate(el=>Object.fromEntries([...el.querySelectorAll(':scope > div')].map(row=>[row.querySelector('dt').textContent,row.querySelector('dd').textContent])));
 assert.equal(summary['Independent practice'],'0');assert.equal(summary['Self-checked'],'2');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 assert.ok(sketchRequests.every(url=>url.includes('-correction-')),'Sketch question assets are never requested');
 checks.push('Completed the graph session with two explicit manual ratings, zero automatic success or independent mastery, unchanged legacy progress, no renderer errors and no HTTP(S) requests; both themes at four widths preserve normalized ink.');
 const report={ok:true,platform:process.platform,kind,courseActivities:Object.keys(COURSE_ITEMS).length,sketchTasks:sketchItems.length,skippedReadingTasks:skipped,nativeCrash,checks,rendererErrors:errors,remotePracticeRequests:requests,sketchAssetRequests:sketchRequests};
 await writeFile(join(results,'sketch-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){
 await page?.screenshot({path:join(results,'sketch-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
 const state=await snapshot().catch(()=>null);
 await writeFile(join(results,'sketch-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,nativeCrash,checks,errors,requests,sketchRequests,session:state?.state?.previewCourse?.session},null,2));throw error;
}finally{await application?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
