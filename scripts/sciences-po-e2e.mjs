import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {_electron as electron} from 'playwright';
import {SCIENCES_PO_TOPICS,SCIENCES_PO_FORMS,SCIENCES_PO_TOPIC_PAPERS,SCIENCES_PO_EXAM_PAPERS} from '../src/renderer/sciences-po-papers.js';
import {COURSE_ITEMS} from '../src/renderer/course-items.js';
import {gradeRealSet} from '../src/renderer/real-set.js';
import {setEditorLatex} from '../src/renderer/math-entry.js';
import {validExam} from '../src/renderer/exam-model.js';

const root=dirname(dirname(fileURLToPath(import.meta.url))),temporary=await mkdtemp(join(tmpdir(),'epsilon-sciences-po-')),results=join(root,'test-results');
await mkdir(results,{recursive:true});
const executablePath=process.env.EPSILON_TEST_EXECUTABLE,kind=executablePath?'packaged':'development';
const checks=[],errors=[],requests=[],dialogs=[],renderedParts=new Set(),feedbackColors={};
let app,page,baseline;
const snapshot=()=>page.evaluate(()=>window.epsilon.bootstrap());
const idle=()=>page.waitForFunction(()=>!document.querySelector('#main')?.inert);
async function durable(predicate,label='native saved state'){
 const deadline=Date.now()+15000;
 do{const result=(await snapshot()).state;if(predicate(result))return result;await new Promise(r=>setTimeout(r,40));}while(Date.now()<deadline);
 throw Error('Timed out waiting for '+label);
}
function unchanged(state){const {previewTopicPractice,previewExam,...rest}=state;assert.deepEqual(rest,baseline,'Topic and exam work must preserve prior progress, rewards, settings and course records.');}
async function launch(){
 app=await electron.launch({...(executablePath?{executablePath}:{}),args:[...(executablePath?[]:[root]),...(process.getuid?.()===0?['--no-sandbox']:[])],env:{...process.env,EPSILON_PROFILE_DIR:temporary,EPSILON_DISABLE_UPDATE_CHECK:'1'},timeout:45000});
 if(executablePath)assert.equal(await app.evaluate(({app})=>app.getVersion()),process.env.EPSILON_TEST_VERSION);
 page=await app.firstWindow();page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 page.on('dialog',async dialog=>{dialogs.push(dialog.message());if(/^Submit this paper/.test(dialog.message()))await dialog.accept();else await dialog.dismiss();});
 await page.waitForLoadState('domcontentloaded');await app.evaluate(({session})=>session.defaultSession.enableNetworkEmulation({offline:true}));
}
async function home(){await page.locator('[data-nav="overview"]').click();await page.locator('.skill-browser').waitFor();await idle();}
const topicPaper=(topic,form)=>SCIENCES_PO_FORMS[form].find(p=>p.topicId===topic);
async function ready(part){await page.locator('#exam-current[data-exam-part="'+part.id+'"]').waitFor();await idle();renderedParts.add(part.id);}
async function openTopic(topic,form='A'){
 await home();await page.locator('[data-action="topic-open"][data-topic="'+topic+'"]').first().click();await page.locator('#exam-current').waitFor();await idle();
 const paper=topicPaper(topic,form);
 if((await snapshot()).state.previewTopicPractice?.activePaperId!==paper.id){
  await page.locator('[data-exam-action="version"][data-form="'+form+'"]').click();
 }
 const state=await durable(s=>s.previewTopicPractice?.activePaperId===paper.id,'requested topic form');
 const record=state.previewTopicPractice.records[paper.id];assert.ok(validExam(record));await ready(paper.parts[record.index]);
 return paper;
}
async function navigate(paper,index){
 const button=page.locator('[data-exam-action="question"][data-question="'+index+'"]');
 if(!await button.isVisible())await page.locator('.exam-navigator > summary').click();
 await button.click();await ready(paper.parts[index]);
}
async function setMath(field,value){await field.waitFor();await field.evaluate((el,v)=>{el.setValue(v);el.dispatchEvent(new Event('input',{bubbles:true}));},value);}
async function setWritten(value){
 const field=page.locator('#exam-current textarea.written-prose').first();
 if(!await field.isVisible())await page.locator('#exam-current [data-written-action="explanation"]').first().click();
 await field.fill(value);
}
async function assertSignAlignment(){
 const alignment=await page.locator('#exam-table').evaluate(root=>[0,1,2].map(index=>{
  const field=root.querySelector('[data-path="points.'+index+'"] math-field');
  const glyphs=[...(field?.shadowRoot?.querySelectorAll('[part="content"] .ML__cmr')??[])].filter(el=>el.textContent.trim()).map(el=>el.getBoundingClientRect()).filter(r=>r.width>0);
  const sign=root.querySelector('[data-path="pointSigns.'+index+'"] select');
  if(!glyphs.length||!sign)return {index,error:'Missing actual point glyph or sign control'};
  const left=Math.min(...glyphs.map(r=>r.left)),right=Math.max(...glyphs.map(r=>r.right)),b=sign.getBoundingClientRect();
  return {index,value:field.getValue(),offset:Math.abs((left+right)/2-(b.left+b.right)/2)};
 }));
 assert.ok(alignment.every(item=>!item.error&&item.offset<4),'Point glyphs align with their actual point signs: '+JSON.stringify(alignment));
}
async function fillTable(part){
 const spec=part.tableSpec;
 assert.ok(spec?.domain?.length===2,part.id+' domain');
 const endpoint=async index=>page.locator('#exam-table [data-path="points.'+index+'"] math-field').evaluate(el=>el.getValue());
 assert.equal(await endpoint(0),String(spec.domain[0]));assert.equal(await endpoint(1),String(spec.domain[1]));
 await page.locator('#exam-table [data-action="add-point"]').click();
 await setMath(page.locator('#exam-table [data-path="points.1"] math-field'),spec.points[1]);
 if(part.kind==='dynamic-sign-table'){
  for(let i=0;i<spec.pointSigns.length;i++)await page.locator('#exam-table [data-path="pointSigns.'+i+'"] select').selectOption(spec.pointSigns[i]);
  for(let i=0;i<spec.intervalSigns.length;i++)await page.locator('#exam-table [data-path="intervalSigns.'+i+'"] select').selectOption(spec.intervalSigns[i]);
  await assertSignAlignment();
 }else{
  for(let i=0;i<spec.values.length;i++)await setMath(page.locator('#exam-table [data-path="values.'+i+'"] math-field'),spec.values[i]);
  for(let i=0;i<spec.directions.length;i++)await page.locator('#exam-table [data-path="directions.'+i+'"] select').selectOption(spec.directions[i]);
 }
}
async function feedback(expected){
 const correction=page.locator('#exam-correction');await correction.waitFor();await idle();
 assert.equal(await correction.getAttribute('data-feedback'),expected);
 const visual=await correction.evaluate(el=>({color:getComputedStyle(el).color,border:getComputedStyle(el).borderLeftColor,background:getComputedStyle(el).backgroundColor,text:el.textContent}));
 assert.ok(visual.text.trim().length>0,'Feedback has a textual explanation, not color alone.');
 feedbackColors[expected]=visual;return visual;
}
async function layouts(name){
 for(const theme of ['light','dark']){
  await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
  for(const width of [1180,800,640,360]){
   await page.setViewportSize({width,height:840});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' '+theme+' '+width+' page overflow');
  }
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:join(results,'sciences-po-'+name+'-'+theme+'-narrow-'+kind+'.png'),fullPage:true});
  await page.setViewportSize({width:1180,height:840});
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:join(results,'sciences-po-'+name+'-'+theme+'-desktop-'+kind+'.png'),fullPage:true});
 }
}
try{
 await launch();await page.locator('[data-action="setup-directory"]').click();await page.locator('.dashboard-grid').waitFor();
 await page.locator('[data-course="sciences-po"]').click();await page.locator('.skill-browser').waitFor();await idle();
 const {previewTopicPractice,previewExam,...rest}=(await snapshot()).state;baseline=rest;
 const topicControls=page.locator('.topic-choice[data-action="topic-open"]');
 assert.equal(await topicControls.count(),6);assert.deepEqual(new Set(await topicControls.evaluateAll(nodes=>nodes.map(el=>el.dataset.topic))),new Set(SCIENCES_PO_TOPICS.map(t=>t.id)));
 assert.equal(await page.locator('[data-nav]').count(),4);assert.equal(await page.locator('[data-cat^="course-M."],[data-cat^="test-"]').count(),0);
 assert.equal(await page.locator('[data-action="topic-continue"]').count(),1);
 assert.doesNotMatch(await page.locator('#main').textContent(),/710 activities|62 skills|Two variables|Hessian|Partial derivative/i);
 await layouts('home');
 checks.push('Six direct exam topics and the unchanged four-tab shell are visible. Multivariable, the old 62-skill completion target and component examples are absent from Home.');

 // Two genuinely fresh versions show automatic help fading on the same skill.
 const a=await openTopic('function-study','A');await navigate(a,1);await fillTable(a.parts[1]);
 assert.equal(await page.locator('#exam-correction').count(),0);await page.locator('[data-exam-action="check-question"]').click();await feedback('assisted');await assertSignAlignment();
 let saved=await durable(s=>s.previewTopicPractice.records[a.id].results[1]?.status==='correct');
 assert.equal(saved.previewTopicPractice.records[a.id].support[1],2);unchanged(saved);
 const forward=page.locator('#exam-current [data-exam-action="next"]');
 assert.ok(await forward.evaluate(el=>Math.abs(el.getBoundingClientRect().right-el.parentElement.getBoundingClientRect().right)<3),'Continue is right-aligned.');
 await layouts('assisted-sign-table');
 // Verify the exact bundled custom font, not only its CSS name.
 const fontAudit=await page.evaluate(async()=>{
  const ready=await document.fonts.load('18px "Epsilon XCharter Math"','x𝛼5−');
  return {loaded:ready.some(face=>face.status==='loaded'),family:getComputedStyle(document.querySelector('#exam-correction .mp-chart math mi')).fontFamily};
 });
 assert.ok(fontAudit.loaded);assert.match(fontAudit.family,/Epsilon XCharter Math/);
 const cdp=await page.context().newCDPSession(page);await cdp.send('DOM.enable');await cdp.send('CSS.enable');
 const {root:documentRoot}=await cdp.send('DOM.getDocument');
 const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:documentRoot.nodeId,selector:'#exam-correction .mp-chart math mi'});
 assert.ok(nodeId);const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});await cdp.detach();
 assert.ok(fonts.some(f=>f.familyName.includes('XCharter')&&f.isCustomFont&&f.glyphCount>0),JSON.stringify(fonts));
 checks.push('Authored sign-table correction uses real bundled XCharter Math glyphs via native MathML; editable MathLive retains its tested metrics.');

 const b=await openTopic('function-study','B');await navigate(b,1);await fillTable(b.parts[1]);
 await page.locator('[data-exam-action="check-question"]').click();await feedback('assisted');
 saved=await durable(s=>s.previewTopicPractice.records[b.id].results[1]?.status==='correct');
 assert.equal(saved.previewTopicPractice.records[b.id].support[1],1);unchanged(saved);
 checks.push('Whole sign-table questions use real MathLive cells and the correct per-question domain. Fresh A/B attempts fade automatic help 2→1 and retain assisted provenance, with right-aligned continuation.');

 const sequences=await openTopic('sequences','A');await navigate(sequences,0);
 // Reproduce the actual reported first question: one full-width writing area,
 // compact math rules and one accessible toolbar, with no duplicate prose.
 const writing=page.locator('#exam-current .written-answer');
 const toolbar=writing.locator('.editor-tools:visible');
 assert.equal(await toolbar.count(),1);
 assert.equal(await page.locator('#exam-current .category-pill').textContent(),'Question 1 of 4');
 assert.equal(await writing.locator('math-field').count(),1);
 assert.equal(await page.locator('#exam-current .exam-hints .hint-math').count(),1);
 assert.equal(await page.locator('#exam-current .exam-hints .hint-math math').count(),2);
 assert.equal(await toolbar.locator('#exam-keyboard').count(),1);
 assert.equal(await toolbar.locator('[aria-label="Add line"] svg').count(),1);
 assert.equal(await toolbar.locator('[aria-label="Clear calculations"] svg').count(),1);
 const width=await writing.evaluate(el=>{
  const parent=el.closest('.mp-fields'),card=el.closest('#exam-current');
  return {editor:el.getBoundingClientRect().width,fieldGrid:parent.getBoundingClientRect().width,card:card.clientWidth};
 });
 assert.ok(width.editor>=width.fieldGrid-2&&width.editor>width.card*.85,JSON.stringify(width));
 const compact=await page.locator('#exam-expectation').evaluate(el=>{
  const note=el.querySelector('.response-expectation-review');
  return {height:el.getBoundingClientRect().height,reviewHeight:note?.getBoundingClientRect().height};
 });
 assert.ok(compact.height<40&&compact.reviewHeight<=1,JSON.stringify(compact));
 assert.equal(await page.locator('[data-exam-action="check-question"]').innerText(),'Review');
 const firstField=writing.locator('math-field').first();await firstField.evaluate(el=>el.dataset.compactIdentity='same');
 await setMath(firstField,'n\\ge0');
 const firstRaw=await firstField.evaluate(el=>el.getValue());
 await durable(s=>JSON.stringify(s.previewTopicPractice.records[sequences.id].answers[0]).includes('ge'));
 await toolbar.locator('[data-role="writing-tips"] summary').click();
 assert.equal(await toolbar.locator('[data-role="writing-tips"]').evaluate(el=>el.open),true);
 await toolbar.locator('[data-role="writing-tips"] summary').click();
 await toolbar.locator('[data-role="text-mode"]').click();
 await page.waitForFunction(()=>document.activeElement?.tagName==='MATH-FIELD');
 await toolbar.locator('[data-role="text-mode"]').click();
 assert.equal(await firstField.getAttribute('data-compact-identity'),'same');
 assert.equal(await firstField.evaluate(el=>el.getValue()),firstRaw);
 await page.locator('#exam-keyboard').click();
 await page.waitForFunction(()=>window.mathVirtualKeyboard?.visible);
 await page.locator('#exam-keyboard').click();
 await page.waitForFunction(()=>!window.mathVirtualKeyboard?.visible);
 // Test the actual geometry at 360px, including math wrapping and toolbar alignment.
 await page.setViewportSize({width:360,height:840});
 const geometry=await writing.evaluate(el=>{
  const inner=el.querySelector('.workspace'),tools=el.querySelector('[data-role=editor-tools]');
  const buttons=[...tools.children].filter(c=>c.getClientRects().length&&getComputedStyle(c).display!=='none');
  const top=buttons.map(b=>b.getBoundingClientRect().top);
  const hints=[...document.querySelectorAll('.hint-expression')].map(h=>({w:h.clientWidth,scroll:h.scrollWidth}));
  return {innerBorder:getComputedStyle(inner).borderTopWidth,rows:new Set(top.map(y=>Math.round(y))).size,hints};
 });
 assert.equal(geometry.innerBorder,'0px');
 assert.equal(geometry.rows,1,JSON.stringify(geometry));
 assert.ok(geometry.hints.every(h=>h.scroll<=h.w+1),JSON.stringify(geometry));
 await page.setViewportSize({width:1180,height:840});
 await layouts('compact-writing');
 // Opening a wrapping paragraph lives inside the same notebook frame and
 // does not recreate the math input or create a second visible toolbar.
 await toolbar.locator('[data-written-action="explanation"]').click();
 assert.equal(await writing.locator('textarea.written-prose').isVisible(),true);
 assert.equal(await toolbar.count(),1);
 assert.equal(await firstField.getAttribute('data-compact-identity'),'same');
 assert.equal(await firstField.evaluate(el=>el.getValue()),firstRaw);
 await layouts('compact-mixed-writing');
 checks.push('The reported sequence question keeps Question 1 of 4, uses the entire answer width, one accessible icon toolbar and compact mathematical hints. The live MathLive node, Text mode, help disclosure, virtual keyboard and wrapping paragraph work without a duplicate toolbar.');

 const explanation='The difference between consecutive u terms is -2. The ratio between consecutive v terms is 3, and its denominator is nonzero. Thus d=-2 and r=3.';
 await setWritten(explanation);
 await durable(s=>JSON.stringify(s.previewTopicPractice.records[sequences.id].answers[0]).includes(explanation),'whole written draft');
 await page.locator('[data-exam-action="check-question"]').click();await feedback('review');
 saved=await durable(s=>s.previewTopicPractice.records[sequences.id].results[0]?.status==='manual');
 const manualRaw=structuredClone(saved.previewTopicPractice.records[sequences.id].answers[0]);
 await page.locator('[data-exam-action="self-review"][data-choice="matches"]').click();
 saved=await durable(s=>s.previewTopicPractice.records[sequences.id].selfReviews[sequences.parts[0].id]==='matches');
 assert.deepEqual(saved.previewTopicPractice.records[sequences.id].answers[0],manualRaw);assert.equal(saved.previewTopicPractice.records[sequences.id].results[0].status,'manual');unchanged(saved);
 checks.push('A complete two-sequence question accepts unrestricted written reasoning. Manual comparison remains explicitly manual after a positive self-review and does not award mastery or rewrite the answer.');
 await home();await page.locator('[data-action="topic-continue"]').click();await ready(sequences.parts[1]);
 assert.equal(await page.locator('#exam-correction').count(),0);
 await page.locator('[data-exam-action="version"][data-form="B"]').click();await ready(topicPaper('sequences','B').parts[1]);
 await page.locator('[data-exam-action="version"][data-form="A"]').click();await ready(sequences.parts[1]);
 const continued=(await snapshot()).state.previewTopicPractice.records[sequences.id];
 assert.deepEqual(continued.answers[0],manualRaw);assert.equal(continued.results[0].status,'manual');assert.equal(continued.results[1],null);
 checks.push('Continue advances past a reviewed answer to a fresh complete question; changing A/B keeps the question number and preserves reviewed work.');


 const differentiation=await openTopic('differentiation','A');await navigate(differentiation,0);
 const field=page.locator('#exam-reasoning math-field').first();await field.waitFor();assert.equal(await field.evaluate(el=>el.placeholder),'');
 await field.evaluate(el=>el.dataset.retainedField='original');await setMath(field,"f'(x)=15x^2-8x+3");
 const rawValue=await field.evaluate(el=>el.getValue());
 saved=await durable(s=>s.previewTopicPractice.records[differentiation.id].answers[0].rows[0].value===rawValue,'free reasoning autosave');
 const held=structuredClone(saved.previewTopicPractice.records[differentiation.id]);
 assert.equal(await field.getAttribute('data-retained-field'),'original');assert.equal(await page.locator('#exam-correction').count(),0);
 await openTopic('quadratics','A');await openTopic('differentiation','A');
 assert.deepEqual((await snapshot()).state.previewTopicPractice.records[differentiation.id],held);
 assert.equal(await page.locator('#exam-reasoning math-field').first().evaluate(el=>el.getValue()),rawValue);
 await home();await app.close();app=null;await launch();await page.locator('.skill-browser').waitFor();await openTopic('differentiation','A');
 assert.deepEqual((await snapshot()).state.previewTopicPractice.records[differentiation.id],held);
 assert.equal(await page.locator('#exam-reasoning math-field').first().evaluate(el=>el.getValue()),rawValue);assert.equal(dialogs.length,0);
 checks.push('Free reasoning autosaves without remounting its MathLive field. Topic switching and process restart preserve the exact draft, help history and unchecked state without a navigation dialog.');

 // Each of the 66 training questions is mounted through its actual topic route.
 for(const paper of SCIENCES_PO_TOPIC_PAPERS){
  await openTopic(paper.topicId,paper.form);
  for(let i=0;i<paper.parts.length;i++){
   await navigate(paper,i);
   const record=(await snapshot()).state.previewTopicPractice.records[paper.id];
   assert.ok(validExam(record),paper.id);assert.equal(record.index,i);
   assert.ok((await page.locator('#exam-current').textContent()).includes(paper.parts[i].prompt));
   assert.equal(await page.locator('#exam-correction').count(),record.results[i]?1:0);
  }
 }
 assert.equal(renderedParts.size,66);unchanged((await snapshot()).state);
 checks.push('All 66 A/B training questions mount in the real renderer through visible topic/version/question controls. Unchecked questions reveal no correction, including the complete domain and convergence questions.');

 // Keep archived data/rendering coverage without restoring it to learner menus.
 const blocks=Object.values(SCIENCES_PO_FORMS).flatMap(papers=>papers.flatMap(p=>p.parts.flatMap(q=>[q.givens,q.promptMath,...q.solution.blocks.map(b=>b.math)].filter(Boolean).map(value=>({id:q.id,value})))));
 const renderFailures=await page.evaluate(entries=>entries.flatMap(({id,value})=>{try{window.katex.renderToString(value,{displayMode:true,throwOnError:true,trust:false,output:'mathml'});return [];}catch(e){return [{id,value,error:e.message}];}}),blocks);
 assert.deepEqual(renderFailures,[]);
 const corpus=Object.values(COURSE_ITEMS).filter(q=>q.inputType==='real-set');assert.equal(corpus.length,128);
 const serialized=await page.evaluate(values=>{
  const field=document.createElement('math-field');field.smartFence=false;field.mathVirtualKeyboardPolicy='manual';field.hidden=true;document.body.append(field);
  try{return values.map(value=>{field.setValue(value,{silenceNotifications:true});return field.getValue('latex');});}finally{field.remove();}
 },corpus.map(q=>setEditorLatex(q.answer)));
 for(let i=0;i<corpus.length;i++)assert.deepEqual(gradeRealSet(serialized[i],corpus[i].answer),{valid:true,correct:true},corpus[i].id);
 checks.push('All authored math blocks in the 99-question bank parse with the bundled renderer. All 128 historical exact-set answers still roundtrip through actual MathLive without losing endpoint semantics.');

 await home();await page.locator('[data-action="exam-open"]').click();await page.locator('#exam-start-form').waitFor();
 assert.deepEqual(await page.locator('#exam-paper option').evaluateAll(nodes=>nodes.map(el=>el.value)),['sp-exam-c-v1']);
 await page.locator('#exam-start-form button[type="submit"]').click();const exam=SCIENCES_PO_EXAM_PAPERS[0];await ready(exam.parts[0]);
 assert.equal(await page.locator('[data-exam-action="check-question"]').count(),0);assert.equal(await page.locator('[data-exam-action="version"]').count(),0);
 for(let i=0;i<exam.parts.length;i++){
  await navigate(exam,i);const record=(await snapshot()).state.previewExam;
  assert.ok(validExam(record));assert.equal(record.index,i);assert.equal(record.results.length,0);
  assert.equal(await page.locator('#exam-correction').count(),0);
  if(exam.parts[i].tableSpec){
   const expected=exam.parts[i].tableSpec.domain;
   const endpoints=await page.locator('#exam-table [data-path^="points."] math-field').evaluateAll(fields=>fields.map(el=>el.getValue()));
   assert.deepEqual(endpoints,expected.map(String),exam.parts[i].id+' retains its own bounds in the mixed paper');
  }
 }
 assert.equal(renderedParts.size,99);
 await navigate(exam,0);await setWritten('I compare consecutive terms to identify the constant difference and ratio.');
 await navigate(exam,17);await setMath(page.locator('#exam-reasoning math-field').first(),"f'(x)=0");
 await navigate(exam,29);await fillTable(exam.parts[29]);await navigate(exam,30);await fillTable(exam.parts[30]);
 await navigate(exam,31);await setMath(page.locator('[data-mp-field="quantity"]'),'8');await page.locator('[data-mp-field="quantityUnit"]').selectOption('items');
 await setMath(page.locator('[data-mp-field="cost"]'),'23');await page.locator('[data-mp-field="costUnit"]').selectOption('eur-per-item');
 assert.equal(await page.locator('#exam-correction').count(),0);await layouts('exam-before-submission');
 await page.locator('[data-exam-action="submit"]').click();await feedback('partial');
 const paperResults=page.locator('#exam-summary');
 assert.equal(await paperResults.evaluate(el=>el.tagName),'DETAILS');assert.equal(await paperResults.evaluate(el=>el.open),false);
 assert.equal(await paperResults.locator('.lesson-summary').isVisible(),false);
 await paperResults.locator(':scope > summary').click();assert.equal(await paperResults.locator('.lesson-summary').isVisible(),true);
 await paperResults.locator(':scope > summary').click();assert.equal(await paperResults.evaluate(el=>el.open),false);
 checks.push('Submitted-paper totals remain available in a collapsed native Paper results disclosure, leaving the current correction in view.');
 saved=await durable(s=>s.previewExam.phase==='submitted');assert.ok(validExam(saved.previewExam));assert.equal(saved.previewExam.results.length,33);unchanged(saved);
 assert.equal(saved.previewExam.results[31].fields.cost,true);assert.equal(saved.previewExam.results[31].fields.quantity,false);
 await navigate(exam,29);await feedback('correct');await layouts('independent-sign-table');
 assert.equal((await snapshot()).state.previewExam.results[29].status,'correct');
 await navigate(exam,30);await feedback('correct');assert.equal((await snapshot()).state.previewExam.results[30].status,'correct');
 await navigate(exam,17);await feedback('incorrect');await navigate(exam,0);await feedback('review');
 assert.ok(dialogs.every(text=>/^Submit this paper/.test(text)));assert.equal(dialogs.length,1);
 checks.push('The held-out C paper has all 33 question units and shows no correction or help-level controls before submission. Its two dynamic tables retain their own [2,16] domain within the mixed paper.');
 checks.push('After final submission the real correction panels distinguish independently correct, assisted, explicitly partial, incorrect and manual-review outcomes. The partial optimum has a verified correct cost and an incorrect production quantity; no fabricated partial credit.');

 await home();await page.locator('[data-nav="settings"]').click();await page.locator('#practice-archive').waitFor();
 await page.locator('#practice-archive > summary').click();assert.equal(await page.locator('#practice-archive [data-cat^="test-"]').count(),7);
 assert.equal(await page.locator('#practice-archive [data-cat^="course-M."]').count(),0);
 checks.push('The seven preserved component examples are available through the real Settings archive without reintroducing multivariable practice or cluttering Home.');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);unchanged((await snapshot()).state);
 const report={ok:true,platform:process.platform,kind,checks,renderedQuestionCount:renderedParts.size,mathBlockCount:blocks.length,setRoundtrips:corpus.length,feedbackColors,rendererErrors:errors,remotePracticeRequests:requests};
 await writeFile(join(results,'sciences-po-e2e-'+kind+'.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(error){
 await page?.screenshot({path:join(results,'sciences-po-failure-'+kind+'.png'),fullPage:true}).catch(()=>{});
 await writeFile(join(results,'sciences-po-e2e-'+kind+'.json'),JSON.stringify({ok:false,kind,message:error.message,checks,renderedQuestionCount:renderedParts.size,errors,requests},null,2));throw error;
}finally{await app?.close().catch(()=>{});await rm(temporary,{recursive:true,force:true});}
