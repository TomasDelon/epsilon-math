import { chooseSkill } from './skill-navigation.mjs';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {_electron as electron} from 'playwright';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const temporary=await mkdtemp(join(tmpdir(),'epsilon-usability-e2e-')),results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
let application,page,legacy,acceptDialog=true;
const checks=[],errors=[],requests=[],dialogs=[];
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
const lessonAction=action=>page.locator('[data-lesson="'+action+'"]');
const examAction=(action,extra='')=>page.locator('[data-exam-action="'+action+'"]'+extra);
const editorLine=(host,index=0)=>page.locator(host+' .editor-row math-field').nth(index);

async function launch(){
 application=await electron.launch({
  ...(executablePath?{executablePath}:{}),
  args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],
  env:{...process.env,EPSILON_PROFILE_DIR:temporary},timeout:45000,
 });
 const identity=await application.evaluate(({app})=>({version:app.getVersion(),profile:app.getPath('userData')}));
 assert.equal(await realpath(identity.profile),await realpath(join(temporary,'preview')),'Only this temporary preview profile may be exercised.');
 if(executablePath)assert.equal(identity.version,process.env.EPSILON_TEST_VERSION);
 page=await application.firstWindow();page.setDefaultTimeout(15000);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('request',request=>{if(/^https?:/.test(request.url()))requests.push(request.url());});
 page.on('dialog',async dialog=>{dialogs.push(dialog.message());if(acceptDialog)await dialog.accept();else await dialog.dismiss();});
 await page.waitForLoadState('domcontentloaded');
 await application.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
async function idle(){await page.waitForFunction(()=>!document.querySelector('#main')?.inert);}
async function durable(predicate,label){
 const deadline=Date.now()+15000;
 do{const result=await snapshot();if(predicate(result.state))return result.state;await delay(35);}while(Date.now()<deadline);
 assert.fail('Timed out waiting for '+label);
}
async function isolated(){
 const current=(await snapshot()).state;
 const {previewCourse,previewReasoning,previewExam,...rest}=current;
 assert.deepEqual(rest,legacy,'The new writing controls must preserve original progress, rewards, preferences and other preview records.');
 return current;
}
async function home(){await page.locator('[data-nav="overview"]').click();await page.locator('.dashboard-grid').waitFor();await idle();}
async function restart(){await application.close();application=null;await launch();await page.locator('.dashboard-grid').waitFor();await idle();}
async function courseSkill(skill){
 await home();await chooseSkill(page,'[data-cat="course-'+skill+'"]');await page.locator('[data-lesson-item]').waitFor();await idle();
 const session=(await isolated()).previewCourse.session;assert.equal(session.skill,skill);
 return session.queue[session.index];
}
async function leaveCourse(end=false){
 await lessonAction('exit').click();await page.locator('.course-setup').waitFor();await idle();
 if(end){await page.locator('[data-action="course-end"]').click();await durable(s=>s.previewCourse.session===null,'course session ending');await idle();}
}
async function expectation(scope,format){
 const hint=page.locator(scope+' .response-expectation');
 await hint.waitFor();assert.equal(await hint.getAttribute('data-response-format'),format);
 assert.equal(await hint.getAttribute('role'),'note');assert.equal(await hint.getAttribute('aria-label'),'Expected answer');
 assert.ok((await hint.locator('.response-expectation-title').textContent()).trim());
 if(['result','choice','recall','fields'].includes(format))assert.equal(await hint.locator('.response-expectation-detail').count(),0);
 else assert.ok((await hint.locator('.response-expectation-detail').textContent()).trim());
 return hint;
}
async function setMath(field,value){await field.waitFor();await field.evaluate((el,text)=>{el.setValue(text);el.dispatchEvent(new Event('input',{bubbles:true}));},value);}
async function writtenRaw(selector){
 await page.waitForFunction(selector=>typeof document.querySelector(selector)?.getValue==='function',selector);
 return page.locator(selector).evaluate(el=>el.getValue());
}
async function rows(selector){return page.locator(selector+' .editor-row math-field').evaluateAll(fields=>fields.map(field=>field.getValue()));}
async function layouts(name){
 for(const theme of ['light','dark']){
  await page.evaluate(value=>document.documentElement.dataset.theme=value,theme);
  for(const width of [1180,768,360]){
   await page.setViewportSize({width,height:840});
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const bounds=await page.evaluate(()=>({
    page:document.documentElement.scrollWidth,inner:innerWidth,
    bad:[...document.querySelectorAll('.response-expectation,.writing-help,.reasoning-surface .workspace,.written-plain,.written-prose,.exam-question-nav')]
     .filter(el=>el.getClientRects().length&&el.clientWidth>0&&el.scrollWidth>el.clientWidth+2)
     .map(el=>({class:el.className,width:el.clientWidth,scrollWidth:el.scrollWidth})),
   }));
   assert.ok(bounds.page<=bounds.inner+1,name+' '+theme+' '+width+' '+JSON.stringify(bounds));
   assert.deepEqual(bounds.bad,[],name+' '+theme+' '+width+' internal horizontal overflow');
   if(width===1180||width===360){
    await page.evaluate(()=>{window.scrollTo(0,0);document.activeElement?.blur();});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const size=width===1180?'-desktop':'';
    await page.screenshot({path:join(results,'usability-'+name+'-'+theme+size+'-'+kind+'.png'),fullPage:true});
   }
  }
 }
 await page.setViewportSize({width:1180,height:840});
}
async function openExam(){
 await home();await page.locator('[data-action="setup"]').click();await page.locator('[data-action="exam-open"]').click();await idle();
}
async function examReady(id){await page.locator('#exam-current[data-exam-part="'+id+'"]').waitFor();await idle();}
async function navigateExam(index,id){await examAction('question','[data-question="'+index+'"]').click();await examReady(id);}
async function noExamDisclosure(){
 const exam=(await isolated()).previewExam;
 assert.equal(exam.phase,'answering');assert.equal(exam.results.length,0);
 assert.equal(await page.locator('#exam-correction,.mp-facts,.mp-solution').count(),0);
 assert.equal(await page.locator('[data-role="check"]:visible,[data-mp-action="reveal"]:visible,[data-table-issue]').count(),0);
}
try{
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
 await page.locator('[data-course="sciences-po"]').click();await page.locator('[data-course="sciences-po"][aria-pressed="true"]').waitFor();await idle();
 const initial=(await snapshot()).state;
 const {previewCourse,previewReasoning,previewExam,...original}=initial;legacy=original;
 assert.equal(await page.locator('[data-nav]').count(),4);
 const homeCopy=await page.locator('#main').textContent();
 assert.doesNotMatch(homeCopy,/review fixtures|Learning evidence|based on your observations/);

 await courseSkill('F.dist');await expectation('[data-lesson-item]','result');
 assert.equal((await isolated()).previewCourse.session.observations.length,0);
 assert.equal(await page.locator('#lesson-feedback').count(),0);
 await page.waitForFunction(()=>document.querySelector('#lesson-answer')?.tagName==='MATH-FIELD');
 assert.equal(await page.locator('#lesson-answer').evaluate(el=>el.tagName),'MATH-FIELD');
 await leaveCourse(true);

 await home();await chooseSkill(page,'[data-cat="test-free-derivative"]');await editorLine('#mp-reasoning-editor').waitFor();await idle();
 await expectation('#mp-current','calculation');
 const reasoningBefore=(await isolated()).previewReasoning;
 assert.equal(reasoningBefore.results.length,0);
 assert.equal(await editorLine('#mp-reasoning-editor').evaluate(el=>el.placeholder),'','The visible instruction must not be repeated in a mathematical placeholder.');
 const tips=page.locator('#mp-reasoning-editor [data-role="writing-tips"]');
 assert.equal(await tips.getAttribute('open'),null);
 await tips.locator('summary').click();assert.notEqual(await tips.getAttribute('open'),null);
 await editorLine('#mp-reasoning-editor').focus();
 await page.locator('#mp-reasoning-editor [data-role="text-mode"]').click();
 assert.equal(await editorLine('#mp-reasoning-editor').evaluate(el=>el.mode),'text');
 await page.keyboard.type('Let ');await page.keyboard.type('"');await page.keyboard.type('x');
 assert.equal(await editorLine('#mp-reasoning-editor').evaluate(el=>el.mode),'math');
 assert.equal(await editorLine('#mp-reasoning-editor').evaluate(el=>el.getValue()),'\\text{Let }x');
 await page.keyboard.press('Enter');await editorLine('#mp-reasoning-editor',1).waitFor();
 await setMath(editorLine('#mp-reasoning-editor',1),"C'(x)=3-\\frac{48}{x^2}");
 await editorLine('#mp-reasoning-editor',1).focus();await page.keyboard.press('Enter');
 assert.equal(await editorLine('#mp-reasoning-editor',2).evaluate(el=>el.getValue()),'=');
 await page.waitForFunction(()=>document.activeElement===document.querySelectorAll('#mp-reasoning-editor .editor-row math-field')[2]);
 await page.keyboard.press('Backspace');assert.equal(await editorLine('#mp-reasoning-editor',2).evaluate(el=>el.getValue()),'');
 await layouts('writing-tips');
 await home();
 const reasoningAfter=(await isolated()).previewReasoning;
 assert.equal(reasoningAfter.results.length,0);assert.equal(reasoningAfter.maxSupport,reasoningBefore.maxSupport);
 checks.push('Response expectations are visible before checking. Result-only practice and full calculations are distinguished; the blank editor has no redundant placeholder. Opening writing tips, switching text mode with the button and invisible quote, and continuing/cancelling an equality do not record a result or mathematical assistance.');

 const courseId=await courseSkill('M.domain');
 await expectation('[data-lesson-item]','justification');
 const prose='A polynomial accepts every real coordinate pair.\n\n'+
  'There is no denominator, square root or logarithm that could restrict the inputs. Each product and sum is defined for all real values of x and y. '+
  'The domain therefore contains every point of the real coordinate plane. This explanation belongs to the answer, and it should remain readable while writing, after saving and in the correction.';
 const proseField=page.locator('#lesson-answer .written-prose');
 await proseField.waitFor();await proseField.fill(prose);
 assert.equal(await writtenRaw('#lesson-answer'),prose,'Prose-only answers retain ordinary text without an encoding wrapper.');
 await durable(s=>s.previewCourse.session.draft===prose,'plain written course draft autosave');
 const oversized='A long explanation. '.repeat(230);
 await proseField.fill(oversized);
 assert.equal(await proseField.inputValue(),oversized,'Overlong writing must not be silently truncated.');
 await page.locator('#lesson-answer .written-status:not([hidden])').waitFor();
 await page.locator('[data-action="retry-save"]').waitFor();
 assert.equal((await isolated()).previewCourse.session.draft,prose,'A rejected oversized draft cannot replace the last confirmed save.');
 assert.equal((await isolated()).previewCourse.session.observations.length,0);
 await proseField.fill(prose);await page.locator('[data-action="retry-save"]').click();
 await page.locator('[data-action="retry-save"]').waitFor({state:'hidden'});
 assert.equal(await proseField.inputValue(),prose);

 await page.locator('#lesson-answer [data-written-action="calculations"]').click();
 await setMath(editorLine('#lesson-answer'),'D=\\mathbb{R}^2');
 const courseRaw=await writtenRaw('#lesson-answer'),courseRows=await rows('#lesson-answer');
 assert.notEqual(courseRaw,prose);
 await durable(s=>s.previewCourse.session.draft===courseRaw,'combined prose and mathematics autosave');
 assert.equal((await isolated()).previewCourse.session.observations.length,0);
 await layouts('written-answer');
 await leaveCourse();await restart();
 await page.locator('[data-action="course-start"][data-kind="recommended"]').click();
 await page.locator('[data-lesson-item="'+courseId+'"]').waitFor();await idle();
 assert.equal(await page.locator('#lesson-answer .written-prose').inputValue(),prose);
 assert.equal(await writtenRaw('#lesson-answer'),courseRaw);assert.deepEqual(await rows('#lesson-answer'),courseRows);
 await page.locator('#lesson-check').click();await page.locator('#lesson-feedback').waitFor();await idle();
 let course=(await isolated()).previewCourse;
 assert.equal(course.session.phase,'selfcheck');assert.equal(course.session.observations.length,0);
 assert.equal(await page.locator('.lesson-submitted .written-plain').textContent(),prose);
 assert.deepEqual(await rows('.lesson-submitted'),courseRows);
 assert.ok(await page.locator('.lesson-submitted math-field').evaluateAll(fields=>fields.length>0&&fields.every(field=>field.readOnly)));
 assert.equal(await page.locator('.lesson-submitted [data-role="writing-tips"]:visible,.lesson-submitted [data-role="editor-note"]:visible').count(),0,'Submitted work must not invite editing.');
 await layouts('written-review');
 await lessonAction('self-correct').click();
 await durable(s=>s.previewCourse.session.phase==='feedback','manual course review');
 course=(await isolated()).previewCourse;
 assert.equal(course.session.observations.length,1);assert.equal(course.session.observations[0].raw,courseRaw);
 assert.equal(course.session.observations[0].grading,'manual');assert.equal(course.session.observations[0].maxSupport,3);
 await leaveCourse(true);
 checks.push('Long written explanations wrap in the ordinary prose field; optional calculations use the existing mathematical editor. Prose-only answers remain plain strings. Oversized writing stays visible, leaves the last saved draft intact and recovers after shortening and Retry. Combined prose and mathematics survive idle save, navigation and restart exactly, then display as read-only submitted work. Reviewing the answer preserves manual provenance and never becomes automatic success.');

 await openExam();await page.locator('#exam-start-form').waitFor();
 await page.locator('#exam-paper').selectOption('exam-functions-a-v1');
 await page.locator('#exam-start-form button[type="submit"]').click();await examReady('derivative');
 await expectation('#exam-current','calculation');await noExamDisclosure();
 assert.equal((await examAction('exit').textContent()).trim(),'Save and leave');
 assert.equal((await examAction('submit').textContent()).trim(),'Submit paper');
 await navigateExam(1,'signs');await expectation('#exam-current','sign-table');
 assert.equal(await page.locator('#exam-table [data-path^="points."] math-field').count(),2,'No interior sign-table answer is supplied.');
 await layouts('exam-table');
 await navigateExam(4,'interpretation');await expectation('#exam-current','justification');await noExamDisclosure();
 await examAction('exit').click();await page.locator('.course-setup').waitFor();await idle();

 // Seed only this suite's temporary profile with an earlier ordinary text answer.
 // It must survive both an unopened state and opening the new editor unchanged.
 const oldText='An earlier answer: average cost falls, then rises.\n\nThe quoted word "minimum" and the literal text x² remain exactly as written.  ';
 await page.evaluate(async value=>{
  const current=await window.epsilon.bootstrap();
  current.state.previewExam.answers[4].explanation=value;
  await window.epsilon.save({state:current.state,revision:current.revision});
 },oldText);
 await restart();
 assert.equal((await isolated()).previewExam.answers[4].explanation,oldText);
 await openExam();await examReady('interpretation');
 assert.equal(await writtenRaw('[data-mp-field="explanation"]'),oldText);
 assert.equal(await page.locator('[data-mp-field="explanation"] .written-prose').inputValue(),oldText);
 await navigateExam(0,'derivative');assert.equal((await isolated()).previewExam.answers[4].explanation,oldText);
 await navigateExam(4,'interpretation');assert.equal(await writtenRaw('[data-mp-field="explanation"]'),oldText);
 checks.push('An earlier plain-text exam answer retains exact punctuation, paragraphs and trailing spaces while unopened, when opened in the new writing controls and after navigation. Merely viewing it does not convert or reinterpret the saved response.');

 const examProse='Average cost decreases until the minimum, then increases.\n\nThe variable measures hundreds of items. Average cost is a cost per item, not the total production cost.';
 await page.locator('[data-mp-field="explanation"] .written-prose').fill(examProse);
 await page.locator('[data-mp-field="explanation"] [data-written-action="calculations"]').click();
 await setMath(editorLine('[data-mp-field="explanation"]'),'C(4)=29');
 const examRaw=await writtenRaw('[data-mp-field="explanation"]'),examRows=await rows('[data-mp-field="explanation"]');
 await durable(s=>s.previewExam.answers[4].explanation===examRaw,'combined exam draft autosave');
 await noExamDisclosure();
 await examAction('exit').click();await page.locator('.course-setup').waitFor();await idle();
 assert.equal((await isolated()).previewExam.phase,'answering');
 assert.equal((await isolated()).previewExam.results.length,0);
 await restart();await openExam();await examReady('interpretation');
 assert.equal(await writtenRaw('[data-mp-field="explanation"]'),examRaw);
 assert.equal(await page.locator('[data-mp-field="explanation"] .written-prose').inputValue(),examProse);
 assert.deepEqual(await rows('[data-mp-field="explanation"]'),examRows);await noExamDisclosure();
 acceptDialog=false;await examAction('submit').click();await idle();await noExamDisclosure();acceptDialog=true;
 await examAction('submit').click();await page.locator('#exam-summary').waitFor();await idle();
 const exam=(await isolated()).previewExam;
 assert.equal(exam.phase,'submitted');assert.equal(exam.answers[4].explanation,examRaw);
 assert.equal(exam.results[4].status,'manual');
 assert.equal(await page.locator('.mp-submitted .written-plain').textContent(),examProse);
 assert.deepEqual(await rows('.mp-submitted'),examRows);
 assert.ok(await page.locator('.mp-submitted math-field').evaluateAll(fields=>fields.length>0&&fields.every(field=>field.readOnly)));
 assert.equal(await page.locator('.mp-submitted [data-role="writing-tips"]:visible,.mp-submitted [data-role="editor-note"]:visible').count(),0,'Submitted work must not invite editing.');
 assert.equal(await page.locator('#exam-current textarea:not([readonly])').count(),0);
 await layouts('exam-review');
 checks.push('Exam response formats and the distinction between Save and leave and Submit paper are explicit. Optional mathematical working and prose survive save/leave/restart without hint or correction disclosure. Cancelling submission retains the editable paper; final submission freezes the exact original answer and offers manual review separately.');

 assert.equal(await page.locator('[data-nav]').count(),4);await isolated();
 assert.ok(dialogs.some(message=>message.startsWith('Submit this paper')));
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 const report={ok:true,platform:process.platform,kind,checks,rendererErrors:errors,remotePracticeRequests:requests};
 await writeFile(join(results,'usability-e2e-'+kind+'.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
}catch(error){
 await page?.screenshot({path:join(results,'usability-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
 await writeFile(join(results,'usability-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,errors,requests},null,2));
 throw error;
}finally{
 await application?.close().catch(()=>{});
 await rm(temporary,{recursive:true,force:true});
}
