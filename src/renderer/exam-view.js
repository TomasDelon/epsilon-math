import * as E from './exam-model.js';
import {EXAM_ACTIVE_PAPERS} from './exam-papers.js';
import {examFollowUpTargets} from './practice-follow-up.js';
import {isRemediationSkill} from './exam-scope.js';
import {partResponseExpectation,renderResponseExpectation} from './response-expectations.js';
import {assessmentFeedback,feedbackAttributes,renderFeedbackLabel} from './assessment-feedback.js';
import {createReasoningSurface} from './reasoning/reasoning-surface.mjs';
import {moveKeyboard} from './reasoning/editor-toolbar.mjs';
import {renderExamHints} from './exam-hints.js';
import {createSignTable,createVariationTable} from './reasoning/table-editor.mjs';
import {renderWorkedSolution} from './multipart-view.js';
import {esc,tex,renderAnswerFields,readFields,mountMathFields,mountWrittenFields,submittedFields,renderSubmittedMath} from './multipart-fields.js';
const button=(action,label,style='secondary',attrs='')=>'<button type="button" class="btn '+style+'" data-exam-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';
const isTable=p=>['dynamic-sign-table','dynamic-variation-table'].includes(p?.kind);
const questionContext=(p,paper)=>p.topicId?p:{...p,statement:p.statement??paper.statement,givens:p.givens??paper.givens};
const prompt=p=>(p.statement?'<p>'+esc(p.statement)+'</p>':'')+(p.givens?'<div class="mp-math-line">'+tex(p.givens,true)+'</div>':'')+'<p class="mp-prompt">'+esc(p.prompt)+'</p>'+(p.promptMath?'<div class="mp-math-line">'+tex(p.promptMath,true)+'</div>':'');
const duration=ms=>{const seconds=Math.floor(Math.max(0,ms)/1000);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');};

// Both modes use the same editors and immutable submissions. Topic practice
// reveals a correction for one complete question. Exam practice reveals none
// until final submission. All persistence remains owned by the application.
export function createExamPractice({getState,save,configureKeyboard,onExit,exportAndStart,onPractice,practiceMode=false,onChooseVersion,prepareRecord=record=>record}){
 let root=null,renderedState=null,dispose=()=>{},surface=null,table=null,lastMath=null,applySavedDraft=()=>false;
 let configuring=false,archiveIndex=null,archiveQuestion=0,visitStart=null;
 function readAnswer(){
  const s=renderedState,p=E.paperForExam(s).parts[s.index];
  if(p.kind==='reasoning')return {kind:'reasoning',rows:surface?.getValue()??s.answers[s.index].rows};
  if(isTable(p))return table?.getValue()??s.answers[s.index];
  return readFields(root,p);
 }
 function pendingDraft(){
  if(!root||configuring||archiveIndex!==null||!E.validExam(renderedState)||!E.answerIsEditable(renderedState))return null;
  const current=getState();
  if(current!==renderedState&&JSON.stringify(current)!==JSON.stringify(renderedState))return null;
  const raw=readAnswer();
  return JSON.stringify(raw)===JSON.stringify(renderedState.answers[renderedState.index])?null:E.saveExamDraft(renderedState,renderedState.index,raw);
 }
 function capture(){dispose();dispose=()=>{};root=null;renderedState=null;surface=null;table=null;lastMath=null;applySavedDraft=()=>false;}
 function render(container){
  capture();root=container;
  const current=getState(),archived=archiveIndex!==null,original=archived?current?.history?.[archiveIndex]:current;
  const valid=original&&E.validExam(original);
  let s=archived&&valid?{...original,index:Math.min(archiveQuestion,E.paperForExam(original).parts.length-1)}:original;
  renderedState=s;
  const practice=valid&&E.isTopicPractice(s);
  if(practice&&(visitStart===null||visitStart.id!==s.paperId))visitStart={id:s.paperId,checked:s.results.filter(Boolean).length};
  applySavedDraft=next=>{
   if(archived||!E.validExam(s)||!E.validExam(next)||!E.answerIsEditable(s)||!E.answerIsEditable(next))return false;
   const context=value=>JSON.stringify({...value,answers:value.answers.map((raw,i)=>i===value.index?null:raw)});
   if(context(s)!==context(next))return false;
   s=next;renderedState=next;return true;
  };
  let active=true,keyboard=null,frame=0,timer=null;
  const surfaces=[];
  const header='<div class="practice-head"><span class="eyebrow">'+(practiceMode?'Topic practice':'Exam practice')+'</span>'+button('exit',s?.phase==='answering'?'Save and leave':'Back to practice','ghost')+'</div>';
  const wrap=html=>'<div class="train-wrap multipart-practice exam-practice'+(practiceMode?' topic-practice':'')+'">'+(practiceMode&&valid?'':header)+html+'</div>';
  if((!s||configuring)&&!practiceMode){
   root.innerHTML=wrap('<section class="panel lesson-intro"><h1>Practise under exam conditions</h1><p>Write complete answers in your own order. Corrections appear when you submit the paper.</p><form id="exam-start-form"><label class="mp-field"><span>Practice paper</span><select id="exam-paper" class="mp-select">'+EXAM_ACTIVE_PAPERS.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('')+'</select></label><label class="mp-field"><span>Optional time target</span><select id="exam-duration" class="mp-select"><option value="0">Untimed</option><option value="30">30 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option><option value="120">120 minutes</option></select></label><p class="mp-note">This is original practice, not an official paper. The timer never submits or deletes your work.</p><div class="mp-actions practice-actions">'+(current?button('cancel-start','Back to results'):'')+'<button class="btn primary" type="submit">Start paper</button></div>'+(current?.phase==='submitted'&&current.history.length>0&&exportAndStart?'<details class="exam-export-history"><summary>Manage saved papers</summary><p class="mp-note">Export your complete history before starting a new archive. The latest paper stays available here.</p>'+button('export-start','Export history and start another paper')+'</details>':'')+'</form><p id="mp-notice" class="form-feedback" role="status" hidden></p></section>');
  }else if(!valid){
   root.innerHTML=wrap('<section class="panel"><h1>Saved practice unavailable</h1><p>The saved record has an unsupported format. Its original data has been preserved.</p></section>');
  }else{
   const paper=E.paperForExam(s),p=paper.parts[s.index],editable=E.answerIsEditable(s),raw=s.answers[s.index],result=s.results[s.index];
   const checked=practice?s.results.filter(Boolean).length:0,sessionEnough=practice&&checked-(visitStart?.checked??0)>=3;
   const nav='<nav class="exam-question-nav" aria-label="Paper questions">'+paper.parts.map((part,i)=>button('question',String(i+1),'ghost','data-question="'+i+'" aria-label="Question '+(i+1)+': '+esc(part.title)+'" aria-current="'+(i===s.index?'step':'false')+'"'+(practice&&s.results[i]?' data-question-checked="true"':''))).join('')+'</nav>';
   const versions=practice&&onChooseVersion?'<div class="practice-version" role="group" aria-label="Practice version">'+['A','B'].map(form=>button('version','Practice '+form,'ghost','data-form="'+form+'" aria-pressed="'+(paper.form===form)+'"')).join('')+'</div>':'';
   const statement='<section class="panel mp-statement"><div class="exam-title-row"><h1>'+esc(practice?paper.title.replace(/ · Practice [AB]$/,''):paper.title)+'</h1>'+versions+(practice?button('exit',s.phase==='answering'?'Save and leave':'Back to practice','ghost'):'')+'</div>'+(practice?'':('<p class="mp-note">Corrections appear after submission. You can save and leave at any time.</p>'+(s.phase==='answering'?'<p class="exam-timer" id="exam-timer" aria-live="off"></p>':'')))+(practice?nav:'<details class="exam-navigator"><summary>All questions</summary>'+nav+'</details>')+'</section>';
   const response=editable?(p.kind==='reasoning'?'<div id="exam-reasoning"></div>':isTable(p)?'<div id="exam-table"></div>':renderAnswerFields(p,raw,{bounds:p.bounds??paper.bounds})):(p.kind==='reasoning'?'<div id="exam-reasoning"></div>':isTable(p)?'<div id="exam-table"></div>':submittedFields(p,raw,result));
   const summary=s.phase==='submitted'?renderSummary(s,paper,archived,current):'';
   const reviewable=Boolean(result&&['manual','unverified'].includes(result.status)&&!archived),selfReview=s.selfReviews?.[p.id];
   const f=result?assessmentFeedback({status:result.status,fields:result.fields,assisted:practice&&s.support[s.index]>0}):null;
   const targets=result&&onPractice?examFollowUpTargets(s).filter(t=>isRemediationSkill(t.skill)&&t.partIds.includes(p.id)).slice(0,2):[];
   const followUp=targets.length?'<div class="exam-targeted"><span>Practise a difficulty:</span>'+targets.map(t=>button('practice',t.label,'ghost','data-practice-skill="'+esc(t.skill)+'"')).join('')+'</div>':'';
   const feedback=!result?'':'<section class="mp-correction" id="exam-correction"'+feedbackAttributes(f)+'><h3>'+renderFeedbackLabel(f)+'</h3><p class="mp-note">'+esc(result.message||'')+'</p><h4>Worked correction</h4>'+renderWorkedSolution(p,p.facts??paper.facts??{})+(reviewable?'<div class="mp-rubric"><h4>Compare your answer</h4><div class="mp-actions practice-actions">'+button('self-review','My answer matches',selfReview==='matches'?'primary':'secondary','data-choice="matches"')+button('self-review','I need practice',selfReview==='needs-practice'?'primary':'secondary','data-choice="needs-practice"')+button('self-review','Not sure',selfReview==='not-sure'?'primary':'secondary','data-choice="not-sure"')+'</div></div>':'')+followUp+'</section>';
   const hints=practice&&editable&&s.support[s.index]>0?renderExamHints(p,s.support[s.index]):'';
   let controls;
   if(practice){
    controls='<div class="mp-actions practice-actions">'+(editable?button('keyboard','Keyboard','secondary','id="exam-keyboard" aria-expanded="false"'):'')+(s.index>0?button('previous','Previous question'):'')+(editable?button('check-question',p.kind==='written'||p.task?.kind==='final-expression'?'Review':'Check','primary','aria-label="'+(p.kind==='written'||p.task?.kind==='final-expression'?'Review answer':'Check answer')+'"'):(sessionEnough?(s.index<paper.parts.length-1?button('next','Next question','secondary'):'')+button('exit','Finish for now','primary'):button('exit','Back to topics',s.index===paper.parts.length-1?'primary':'secondary')+(s.index<paper.parts.length-1?button('next','Next question','primary'):'')))+'</div>';

   }else{
    controls='<div class="mp-actions practice-actions">'+(editable?button('keyboard','Keyboard','secondary','id="exam-keyboard" aria-expanded="false"'):'')+(s.index>0?button('previous','Previous question'):'')+(s.index<paper.parts.length-1?(editable?button('submit','Submit paper','secondary'):'')+button('next','Next question','primary'):(editable?button('submit','Submit paper','primary'):button('exit','Back to practice','primary')))+'</div>';
   }
   root.innerHTML=wrap(statement+summary+'<section class="panel question mp-question" id="exam-current" data-exam-part="'+esc(p.id)+'" data-activity-paper="'+esc(paper.id)+'" data-activity-context="'+esc((practice?'topic':'exam')+':'+paper.id+':'+s.startedAt+':'+p.id)+'" data-activity-editable="'+String(editable&&!archived)+'"><div class="question-head"><span class="category-pill">Question '+(s.index+1)+' of '+paper.parts.length+'</span></div><h2 id="exam-heading" tabindex="-1">'+esc(p.title)+'</h2>'+prompt(questionContext(p,paper))+(editable?renderResponseExpectation(partResponseExpectation(p),{id:'exam-expectation',exam:!practice}):'<h4>Your submitted answer</h4>')+hints+response+feedback+controls+'<p id="mp-notice" class="form-feedback" role="status" hidden></p></section>');
   renderSubmittedMath(root);surfaces.push(mountWrittenFields(root,()=>active,field=>{lastMath=field;}));
   const mount=()=>{
    if(!active)return;
    if(p.kind==='reasoning'){
     surface=createReasoningSurface(root.querySelector('#exam-reasoning'),{task:p.task,initial:raw.rows,report:result?.assessment??null,prefix:'exam-current-',externalControls:true,readOnly:!editable,heading:editable,allowEdit:false,placeholder:'',onFocus:field=>{lastMath=field;},onDraft:()=>notice('')});surfaces.push(surface);
     if(editable)moveKeyboard(root,root.querySelector('#exam-reasoning [data-role=editor-tools]'),'#exam-keyboard');
    }else if(isTable(p)){
     const create=p.kind==='dynamic-sign-table'?createSignTable:createVariationTable;
     table=create(root.querySelector('#exam-table'),{domain:p.tableSpec?.domain??p.bounds??paper.bounds,initial:raw,readOnly:!editable,symbol:p.tableSymbol??(p.kind==='dynamic-sign-table'?"C'":'C'),onFocus:field=>{lastMath=field;},onChange:()=>notice('')});surfaces.push(table);
     if(result?.assessment)table.showFeedback(result.assessment);
    }else if(editable)mountMathFields(root,()=>active,()=>practice?checkQuestion():navigate(s.index+1));
   };
   if(customElements.get('math-field'))mount();else customElements.whenDefined('math-field').then(mount);
   if(s.phase==='answering'&&!practice){const tick=()=>{if(!active)return;const t=E.examTiming(s),el=root.querySelector('#exam-timer');if(el)el.textContent=t.remainingMs===null?'Elapsed '+duration(t.elapsedMs):t.expired?'Time target reached. Your answers remain editable.':'Time remaining '+duration(t.remainingMs);};tick();timer=setInterval(tick,1000);}
  }
  function notice(message){const el=root?.querySelector('#mp-notice');if(el){el.textContent=message;el.hidden=!message;}}
  function persist(next,after){if(active)return save(prepareRecord(next),after);}
  function snapshot(){return E.answerIsEditable(s)?E.saveExamDraft(s,s.index,readAnswer()):s;}
  function focusQuestion(){requestAnimationFrame(()=>{const h=document.querySelector('#exam-heading');h?.focus({preventScroll:true});h?.scrollIntoView({block:'start',behavior:'instant'});});}
  function navigate(index){
   if(!valid||index<0||index>=s.answers.length)return;
   if(archived){archiveQuestion=index;render(container);focusQuestion();return;}
   persist(E.navigateExam(snapshot(),index),focusQuestion);
  }
  function checkQuestion(reviewUnverified=false){
   try{persist(E.checkPracticeQuestion(s,readAnswer(),{reviewUnverified}),focusQuestion);}
   catch(error){
    notice(error.message);
    if(error.code==='REVIEW_REQUIRED')root.querySelector('#mp-notice')?.insertAdjacentHTML('beforeend','<div class="practice-actions">'+button('compare-answer','Compare with correction')+'</div>');
   }
  }
  function renderSummary(record,paper,isArchived,actual){
   const counts=record.results.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{});
   const rows=[['Answers checked correct',counts.correct||0],['Needs correction',counts.incorrect||0],['To review yourself',(counts.manual||0)+(counts.unverified||0)],['Unanswered',counts.unanswered||0]];
   const history=!practice&&actual?.history?.length?'<details class="exam-history"><summary>Previous papers ('+actual.history.length+')</summary>'+actual.history.map((old,i)=>'<div class="summary-line"><span>'+esc(E.paperForExam(old).title)+'</span>'+button('archive','Review','ghost','data-archive="'+i+'"')+'</div>').join('')+'</details>':'';
   return '<details class="panel exam-result-summary" id="exam-summary"><summary>'+(practice?'Practice results':'Paper results')+'</summary><dl class="lesson-summary">'+rows.map(([t,n])=>'<div><dt>'+esc(t)+'</dt><dd>'+n+'</dd></div>').join('')+'</dl><p class="mp-note">Automatic checks and your own review stay separate. No overall exam grade is inferred.</p>'+(!practice?'<div class="mp-actions practice-actions">'+(isArchived?button('current','Back to current paper'):button('new','Choose another paper'))+'</div>':'')+history+'</details>';
  }
  function geometry(){
   if(!active)return;
   root.querySelector('#exam-keyboard')?.setAttribute('aria-expanded',String(Boolean(keyboard?.visible)));
   if(keyboard?.visible&&lastMath?.isConnected)requestAnimationFrame(()=>{if(!active||!lastMath?.isConnected)return;const excess=lastMath.getBoundingClientRect().bottom-(keyboard.boundingRect?.top??Infinity)+16;if(excess>0)window.scrollBy({top:excess,behavior:'instant'});});
  }
  async function onClick(event){
   const target=event.target.closest('[data-exam-action]'),action=target?.dataset.examAction;if(!active||!action)return;
   try{
    if(action==='exit'){const draft=pendingDraft();if(draft)persist(draft,onExit);else onExit();return;}
    if(action==='cancel-start'){configuring=false;render(container);return;}
    if(action==='export-start'&&configuring&&current?.phase==='submitted'&&exportAndStart){
     const paperId=root.querySelector('#exam-paper').value,timerMinutes=Number(root.querySelector('#exam-duration').value)||null;
     if(!window.confirm('Export all progress and start a new paper? Older papers will leave the in-app history only after a successful export. The latest submitted paper remains available.'))return;
     const started=await exportAndStart(paperId,{timerMinutes},()=>{configuring=false;archiveIndex=null;render(container);});
     if(started===false&&active)notice('Your exam history is unchanged.');return;
    }
    if(!valid)return;
    if(action==='version'&&practice&&onChooseVersion){const draft=pendingDraft();if(draft)await persist(draft,()=>onChooseVersion(target.dataset.form));else await onChooseVersion(target.dataset.form);return;}
    if(action==='current'){archiveIndex=null;archiveQuestion=0;render(container);return;}
    if(action==='archive'){archiveIndex=Number(target.dataset.archive);archiveQuestion=0;render(container);return;}
    if(action==='new'){configuring=true;archiveIndex=null;render(container);return;}
    if(action==='question'){navigate(Number(target.dataset.question));return;}
    if(action==='next'){navigate(s.index+1);return;}
    if(action==='previous'){navigate(s.index-1);return;}
    if(archived)return;
    if(action==='practice'&&onPractice){const skill=target.dataset.practiceSkill;if(isRemediationSkill(skill)&&examFollowUpTargets(s).some(t=>t.skill===skill))await onPractice(skill);return;}
    if(action==='check-question'&&practice){const p=E.paperForExam(s).parts[s.index];checkQuestion(p.kind==='written'||p.task?.kind==='final-expression');return;}
    if(action==='compare-answer'&&practice){checkQuestion(true);return;}
    if(action==='submit'&&s.phase==='answering'&&!practice){
     const next=snapshot(),unanswered=E.examSubmissionPreview(next).unanswered;
     if(!window.confirm('Submit this paper'+(unanswered?' with '+unanswered+' unanswered question'+(unanswered===1?'':'s'):'')+'? Your original answers are retained and corrections become available.'))return;
     persist(E.submitExam(next,{}),focusQuestion);return;
    }
    if(action==='self-review'){persist(E.setExamSelfReview(s,s.index,target.dataset.choice));return;}
    if(action==='keyboard'&&E.answerIsEditable(s)){
     const p=E.paperForExam(s).parts[s.index],mode=['reasoning','written'].includes(p.kind)?'reasoning':isTable(p)?'table':'exam';
     const next=configureKeyboard(mode);if(next!==keyboard){keyboard?.removeEventListener('geometrychange',geometry);keyboard=next;keyboard?.addEventListener('geometrychange',geometry);}
     if(keyboard?.visible){keyboard.hide();return;}
     if(p.kind==='written'&&!root.querySelector('#exam-current math-field'))root.querySelector('#exam-current [data-written-action=calculations]')?.click();
     const field=lastMath?.isConnected&&!lastMath.readOnly?lastMath:[...root.querySelectorAll('#exam-current math-field')].find(el=>!el.readOnly&&el.getClientRects().length);if(!field)return;
     lastMath=field;field.focus({preventScroll:true});const started=performance.now();
     const show=()=>{if(!active||!field.isConnected)return;if(document.activeElement===field)keyboard?.show();else if(performance.now()-started<1000)frame=requestAnimationFrame(show);};show();
    }
   }catch(error){notice(error.message);}
  }
  function onSubmit(event){
   if(event.target.id!=='exam-start-form')return;event.preventDefault();
   try{
    const paperId=root.querySelector('#exam-paper').value,timerMinutes=Number(root.querySelector('#exam-duration').value)||null;
    const next=current?E.startAnotherExam(current,paperId,{timerMinutes}):E.newExam(paperId,{timerMinutes});
    persist(next,()=>{configuring=false;archiveIndex=null;render(container);});
   }catch(error){notice(error.message);}
  }
  function onFocus(event){const field=event.composedPath().find(el=>el instanceof HTMLElement&&el.matches('math-field'));if(field&&!field.readOnly)lastMath=field;}
  function onPointer(event){if(event.target.closest('#exam-keyboard'))event.preventDefault();}
  container.addEventListener('click',onClick);container.addEventListener('submit',onSubmit);container.addEventListener('focusin',onFocus,true);container.addEventListener('pointerdown',onPointer,true);
  dispose=()=>{active=false;surfaces.forEach(s=>s.dispose());cancelAnimationFrame(frame);if(timer)clearInterval(timer);keyboard?.removeEventListener('geometrychange',geometry);container.removeEventListener('click',onClick);container.removeEventListener('submit',onSubmit);container.removeEventListener('focusin',onFocus,true);container.removeEventListener('pointerdown',onPointer,true);};
 }
 return {render,capture,pendingDraft,acceptSavedDraft:next=>applySavedDraft(next),beginVisit(){visitStart=null;}};
}
