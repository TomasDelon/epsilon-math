import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';
const root=dirname(dirname(fileURLToPath(import.meta.url))), temporary=await mkdtemp(join(tmpdir(),'epsilon-nav-e2e-')), results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
let app,page,accept=false,checks=[],errors=[],requests=[],dialogs=[];
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
async function durable(predicate){for(let i=0;i<200;i++){const s=(await snapshot()).state;if(predicate(s))return s;await new Promise(r=>setTimeout(r,40));}throw Error('Native progress did not reach expected state');}
const home=async()=>{await page.locator('[data-nav="overview"]').click();await page.locator('.skill-browser').waitFor();await page.waitForFunction(()=>!document.querySelector('#main')?.inert);};
const search=()=>page.locator('#skill-search');
const skill=id=>page.locator('[data-cat="course-'+id+'"]');
const searchSkill=async(text,id)=>{await search().fill(text);await skill(id).waitFor({state:'visible'});};
async function layouts(name){
 for(const theme of ['light','dark']){
  await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  for(const width of [1180,800,640,360]){
   await page.setViewportSize({width,height:840});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' '+theme+' '+width);
  }
  await page.screenshot({path:join(results,'navigation-'+name+'-'+theme+'-narrow-'+kind+'.png'),fullPage:true});
  await page.setViewportSize({width:1180,height:840});
  await page.screenshot({path:join(results,'navigation-'+name+'-'+theme+'-desktop-'+kind+'.png'),fullPage:true});
 }
}
try{
 app=await electron.launch({...(executablePath?{executablePath}:{}),args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],env:{...process.env,EPSILON_PROFILE_DIR:temporary},timeout:45000});
 if(executablePath)assert.equal(await app.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
 page=await app.firstWindow();page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 page.on('dialog',async d=>{dialogs.push(d.message());if(accept)await d.accept();else await d.dismiss();});
 await page.waitForLoadState('domcontentloaded');await app.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
 await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();await durable(s=>!!s);
 const baseline=(await snapshot()).state;
 await page.locator('[data-course="sciences-po"]').click();await page.locator('.skill-browser').waitFor();
 assert.equal(await page.locator('.skill-group').count(),9);
 assert.equal(await page.locator('.skill-group[open]').count(),0);
 assert.equal(await page.locator('.course-skill:visible').count(),0);
 assert.equal(await page.locator('.course-skill').count(),62);
 assert.equal(await page.locator('[data-nav]').count(),4);
 await layouts('home');
 const topics=page.locator('.skill-group[data-topic="Sequences"]');
 await topics.locator('summary').click();assert.equal(await topics.locator('.course-skill:visible').count(),11);
 await topics.locator('summary').click();
 await searchSkill('quadratic roots','Q.roots');
 assert.equal(await page.locator('.category-card:visible').count(),1);
 await layouts('search');
 await search().fill('no such topic 9823');assert.equal(await page.locator('.category-card:visible').count(),0);assert.equal(await page.locator('#skill-empty').isVisible(),true);
 await page.locator('[data-action="clear-skill-search"]').click();assert.equal(await search().inputValue(),'');
 assert.equal(await page.locator('.skill-group:visible').count(),9);
 checks.push('All skills remain accessible; compact default topic list, real disclosure, direct multiword search, empty search and clear; four widths and two themes.');
 await searchSkill('negative distribution','F.dist');await skill('F.dist').click();await page.locator('[data-lesson-item]').waitFor();
 const first=await durable(s=>s.previewCourse?.session?.skill==='F.dist');
 assert.equal(first.previewCourse.session.observations.length,0);
 await page.waitForFunction(()=>document.querySelector('#lesson-answer')?.tagName==='MATH-FIELD');
 assert.equal(await page.locator('#lesson-answer').evaluate(el=>el.placeholder),'');
 const font=await page.evaluate(async()=>{
  const faces=await document.fonts.load('18px "Epsilon XCharter Math"','x𝛼𝑓−2');
  const math=document.querySelector('.lesson-given math');
  return {loaded:faces.length>0&&faces.every(f=>f.status==='loaded'),family:getComputedStyle(math).fontFamily};
 });
 assert.ok(font.loaded);assert.match(font.family,/Epsilon XCharter Math/);
 const session=page.context().newCDPSession?await page.context().newCDPSession(page):null;
 if(session){
  await session.send('DOM.enable');await session.send('CSS.enable');
  const {root:document}=await session.send('DOM.getDocument');
  const {nodeId}=await session.send('DOM.querySelector',{nodeId:document.nodeId,selector:'.lesson-given math mi'});
  if(nodeId){
   const {fonts}=await session.send('CSS.getPlatformFontsForNode',{nodeId});
   assert.ok(fonts.some(f=>f.familyName.includes('XCharter')&&f.isCustomFont&&f.glyphCount>0),JSON.stringify(fonts));
   font.platformFonts=fonts;
  }
  await session.detach();
 }
 checks.push('Bundled XCharter Math actually loads offline in native MathML; the editable field is blank, with visible response instruction.');
 await page.locator('#lesson-answer').evaluate(el=>{el.setValue('17x');el.dispatchEvent(new Event('input',{bubbles:true}));});
 await home();const saved=await durable(s=>s.previewCourse.session.draft==='17x');
 await searchSkill('quadratic roots','Q.roots');await skill('Q.roots').click();
 assert.ok(dialogs.at(-1)?.startsWith('Start a different practice?'));
 assert.deepEqual((await snapshot()).state.previewCourse,saved.previewCourse);
 assert.equal(await page.locator('.skill-browser').isVisible(),true);
 accept=true;await skill('Q.roots').click();
 await page.locator('[data-lesson-item]').waitFor();
 const switched=await durable(s=>s.previewCourse.session.skill==='Q.roots');
 assert.equal(switched.previewCourse.history.at(-1).grading,'skip');assert.equal(switched.previewCourse.history.at(-1).raw,'17x');
 assert.equal(switched.previewCourse.history.at(-1).outcome,'skipped');
 assert.equal(switched.previewCourse.session.observations.length,0);
 const {previewCourse,...rest}=switched;assert.deepEqual(rest,baseline);
 checks.push('Switching topics has one explicit confirmation; cancel keeps the exact session, accept preserves the unfinished raw answer as skipped and opens the chosen skill without false credit.');
 await home();await page.locator('[data-action="exam-open"]').click();await page.locator('.exam-practice').waitFor();
 assert.equal(await page.locator('.exam-practice #exam-start-form').count(),1);
 checks.push('Exam practice opens directly from Home without passing through setup.');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 const report={ok:true,platform:process.platform,kind,checks,font,rendererErrors:errors,remotePracticeRequests:requests};
 await writeFile(join(results,'navigation-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){await page?.screenshot({path:join(results,'navigation-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});await writeFile(join(results,'navigation-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));throw error;}
finally{await app?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
