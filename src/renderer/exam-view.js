import * as E from './exam-model.js';
import { EXAM_PAPERS } from './exam-papers.js';
import { examFollowUpTargets } from './practice-follow-up.js';
import { partResponseExpectation,renderResponseExpectation } from './response-expectations.js';
import { createReasoningSurface } from './reasoning/reasoning-surface.mjs';
import { createSignTable, createVariationTable } from './reasoning/table-editor.mjs';
import { renderWorkedSolution } from './multipart-view.js';
import { esc,tex,renderAnswerFields,readFields,mountMathFields,mountWrittenFields,submittedFields,renderSubmittedMath } from './multipart-fields.js';
const button=(action,label,style='secondary',attrs='')=>'<button type="button" class="btn '+style+'" data-exam-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';
const isTable=p=>['dynamic-sign-table','dynamic-variation-table'].includes(p?.kind);
const prompt=p=>(p.statement?'<p>'+esc(p.statement)+'</p>':'')+(p.givens?'<div class="mp-math-line">'+tex(p.givens,true)+'</div>':'')+'<p class="mp-prompt">'+esc(p.prompt)+'</p>'+(p.promptMath?'<div class="mp-math-line">'+tex(p.promptMath,true)+'</div>':'');
const labels={correct:'Answer correct',incorrect:'Needs correction',unverified:'Compare your reasoning',manual:'Compare your answer',unanswered:'No answer submitted'};
const duration=ms=>{const seconds=Math.floor(Math.max(0,ms)/1000);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');};

// The main application owns persistence. This view reuses the same editors and
// authored corrections, and reveals no assessment until final submission saves.
export function createExamPractice({getState,save,configureKeyboard,onExit,exportAndStart,onPractice}){
  let root=null,renderedState=null,dispose=()=>{},surface=null,table=null,lastMath=null,applySavedDraft=()=>false;
  let configuring=false,archiveIndex=null,archiveQuestion=0;
  function readAnswer(){
    const s=renderedState,p=E.paperForExam(s).parts[s.index];
    if(p.kind==='reasoning')return {kind:'reasoning',rows:surface?.getValue()??s.answers[s.index].rows};
    if(isTable(p))return table?.getValue()??s.answers[s.index];
    return readFields(root,p);
  }
  function pendingDraft(){
    if(!root||configuring||archiveIndex!==null||!E.validExam(renderedState)||renderedState.phase!=='answering')return null;
    const current=getState();
    if(current!==renderedState&&JSON.stringify(current)!==JSON.stringify(renderedState))return null;
    const raw=readAnswer();
    return JSON.stringify(raw)===JSON.stringify(renderedState.answers[renderedState.index])?null:E.saveExamDraft(renderedState,renderedState.index,raw);
  }
  function capture(){dispose();dispose=()=>{};root=null;renderedState=null;surface=null;table=null;lastMath=null;applySavedDraft=()=>false;}
  function render(container){
    capture();root=container;
    const current=getState();
    const archived=archiveIndex!==null;
    const original=archived?current?.history?.[archiveIndex]:current;
    const valid=original&&E.validExam(original);
    let s=archived&&valid?{...original,index:Math.min(archiveQuestion,E.paperForExam(original).parts.length-1)}:original;
    renderedState=s;
    applySavedDraft=next=>{
      if(archived||s?.phase!=='answering'||next?.phase!=='answering'||!E.validExam(s)||!E.validExam(next))return false;
      const context=value=>JSON.stringify({...value,answers:value.answers.map((raw,i)=>i===value.index?null:raw)});
      if(context(s)!==context(next))return false;
      s=next;renderedState=next;return true;
    };
    let active=true,keyboard=null,frame=0,timer=null;
    const surfaces=[];
    const header='<div class="practice-head"><span class="eyebrow">Exam practice</span><span class="review-tag">Preview · Unscored</span>'+button('exit',s?.phase==='answering'?'Save and leave':'Back to practice','ghost')+'</div>';
    const wrap=html=>'<div class="train-wrap multipart-practice exam-practice">'+header+html+'</div>';
    if(!s||configuring){
      root.innerHTML=wrap('<section class="panel lesson-intro"><h1>Practise under exam conditions</h1><p>Work through complete questions in your own order. Corrections appear after you submit the paper.</p><form id="exam-start-form"><label class="mp-field"><span>Practice paper</span><select id="exam-paper" class="mp-select">'+EXAM_PAPERS.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+'</option>').join('')+'</select></label><label class="mp-field"><span>Optional time target</span><select id="exam-duration" class="mp-select"><option value="0">Untimed</option><option value="30">30 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option><option value="120">120 minutes</option></select></label><p class="mp-note">The timer is a practice aid. Reaching the target never submits or deletes your answers. These original papers are not official examination papers.</p><div class="mp-actions practice-actions"><button class="btn primary" type="submit">Start paper</button>'+(current?button('cancel-start','Back to results'):'')+'</div>'+(current?.phase==='submitted'&&current.history.length>0&&exportAndStart?'<div class="exam-export-history"><p class="mp-note">Keep practising when your local paper archive is full. Export all progress, keep the latest submitted paper here, and move older papers out of the in-app history. Your saved export retains every paper.</p>'+button('export-start','Export history and start a new paper')+'</div>':'')+'</form><p id="mp-notice" class="form-feedback" role="status" hidden></p></section>');
    }else if(!valid){
      root.innerHTML=wrap('<section class="panel"><h1>Exam record unavailable</h1><p>The saved record has an unsupported format. It has been preserved.</p></section>');
    }else{
      const paper=E.paperForExam(s),p=paper.parts[s.index],answering=s.phase==='answering',raw=s.answers[s.index],result=s.results[s.index];
      const nav='<nav class="exam-question-nav" aria-label="Paper questions">'+paper.parts.map((part,i)=>button('question',String(i+1),'ghost','data-question="'+i+'" aria-label="Question '+(i+1)+': '+esc(part.title)+'" aria-current="'+(i===s.index?'step':'false')+'"')).join('')+'</nav>';
      const statement='<section class="panel mp-statement"><div class="eyebrow">'+(archived?'Previous paper':'Practice paper')+'</div><h1>'+esc(paper.title)+'</h1><p>'+esc(paper.statement||'')+'</p>'+(paper.givens?'<div class="mp-math-line">'+tex(paper.givens,true)+'</div>':'')+(answering?'<p class="exam-timer" id="exam-timer" aria-live="off"></p>':'')+'<details><summary>All questions</summary><ol>'+paper.parts.map(part=>'<li>'+prompt(part)+'</li>').join('')+'</ol></details>'+nav+'</section>';
      const response=answering?(p.kind==='reasoning'?'<div id="exam-reasoning"></div>':isTable(p)?'<div id="exam-table"></div>':renderAnswerFields(p,raw,{bounds:paper.bounds})):(p.kind==='reasoning'?'<div id="exam-reasoning"></div>':isTable(p)?'<div id="exam-table"></div>':submittedFields(p,raw,result));
      const summary=answering?'':renderSummary(s,paper,archived,current);
      const reviewable=!answering&&['manual','unverified'].includes(result?.status)&&!archived;
      const selfReview=s.selfReviews?.[p.id];
      const feedback=answering?'':'<section class="mp-correction" id="exam-correction"><h3>'+esc(labels[result.status]||'Review required')+'</h3><p>'+esc(result.message||'')+'</p><h4>Worked correction</h4>'+renderWorkedSolution(p,paper.facts||{})+(reviewable?'<div class="mp-rubric"><h4>Your review</h4><p>Compare your result, reasoning and any domain restrictions with the correction. Your choice is saved as your own review.</p><div class="mp-actions practice-actions">'+button('self-review','My answer matches',selfReview==='matches'?'primary':'secondary','data-choice="matches"')+button('self-review','I need practice',selfReview==='needs-practice'?'primary':'secondary','data-choice="needs-practice"')+button('self-review','Not sure',selfReview==='not-sure'?'primary':'secondary','data-choice="not-sure"')+'</div></div>':'')+'</section>';
      const controls=answering?'<div class="mp-actions practice-actions">'+button('keyboard','Keyboard','secondary','id="exam-keyboard" aria-expanded="false"')+(s.index>0?button('previous','Previous question'):'')+(s.index<paper.parts.length-1?button('submit','Submit paper','secondary')+button('next','Next question','primary'):button('submit','Submit paper','primary'))+'</div><p class="mp-note">You can revise every answer until you submit the paper. No correctness feedback is shown during the attempt.</p>':'<div class="mp-actions practice-actions">'+(s.index>0?button('previous','Previous question'):'')+(s.index<paper.parts.length-1?button('next','Next question','primary'):'')+'</div>';
      root.innerHTML=wrap(statement+summary+'<section class="panel question mp-question" id="exam-current" data-exam-part="'+esc(p.id)+'"><div class="question-head"><span class="category-pill">Question '+(s.index+1)+' of '+paper.parts.length+'</span></div><h2 id="exam-heading" tabindex="-1">'+esc(p.title)+'</h2>'+prompt(p)+(answering?renderResponseExpectation(partResponseExpectation(p),{id:'exam-expectation',exam:true})+(p.instruction?'<p class="mp-instruction">'+esc(p.instruction.replace('after checking','after submitting the paper'))+'</p>':''):'<h4>Your submitted answer</h4>')+response+feedback+controls+'<p id="mp-notice" class="form-feedback" role="status" hidden></p></section>');
      renderSubmittedMath(root);surfaces.push(mountWrittenFields(root,()=>active,field=>{lastMath=field;}));
      const mount=()=>{
        if(!active)return;
        if(p.kind==='reasoning'){
          surface=createReasoningSurface(root.querySelector('#exam-reasoning'),{task:p.task,initial:raw.rows,report:answering?null:result?.assessment,prefix:'exam-current-',externalControls:true,readOnly:!answering,heading:answering,allowEdit:false,placeholder:partResponseExpectation(p)?.placeholder||'',onFocus:field=>{lastMath=field;},onDraft:()=>notice('')});surfaces.push(surface);
        }else if(isTable(p)){
          const create=p.kind==='dynamic-sign-table'?createSignTable:createVariationTable;
          table=create(root.querySelector('#exam-table'),{domain:paper.bounds,initial:raw,readOnly:!answering,symbol:p.kind==='dynamic-sign-table'?"C'":'C',onFocus:field=>{lastMath=field;},onChange:()=>notice('')});surfaces.push(table);
          if(!answering&&result?.assessment)table.showFeedback(result.assessment);
        }else if(answering)mountMathFields(root,()=>active,()=>navigate(s.index+1));
      };
      if(customElements.get('math-field'))mount();else customElements.whenDefined('math-field').then(mount);
      if(answering){const tick=()=>{if(!active)return;const t=E.examTiming(s),el=root.querySelector('#exam-timer');if(el)el.textContent=t.remainingMs===null?'Elapsed '+duration(t.elapsedMs):t.expired?'Time target reached. Your answers remain editable.':'Time remaining '+duration(t.remainingMs);};tick();timer=setInterval(tick,1000);}
    }
    function notice(message){const el=root?.querySelector('#mp-notice');if(el){el.textContent=message;el.hidden=!message;}}
    function persist(next,after){if(active)return save(next,after);}
    function snapshot(){return s.phase==='answering'?E.saveExamDraft(s,s.index,readAnswer()):s;}
    function focusQuestion(){requestAnimationFrame(()=>{const h=document.querySelector('#exam-heading');h?.focus({preventScroll:true});h?.scrollIntoView({block:'start',behavior:'instant'});});}
    function navigate(index){
      if(!valid)return;
      const max=E.paperForExam(s).parts.length-1;if(index<0||index>max)return;
      if(archived){archiveQuestion=index;render(container);focusQuestion();return;}
      persist(E.navigateExam(snapshot(),index),focusQuestion);
    }
    function renderSummary(record,paper,isArchived,actual){
      const counts=record.results.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{});
      const rows=[['Answers checked correct',counts.correct||0],['Needs correction',counts.incorrect||0],['To review yourself',(counts.manual||0)+(counts.unverified||0)],['Unanswered',counts.unanswered||0]];
      const targets=!isArchived&&onPractice?examFollowUpTargets(record):[];
      const followUp=targets.length?'<h3>Practise these skills</h3><div class="mp-actions practice-actions">'+targets.map(t=>button('practice',t.label,'secondary','data-practice-skill="'+esc(t.skill)+'"')).join('')+'</div><p class="mp-note">Open fresh course practice while keeping this paper and its correction.</p>':'';
      const history=actual?.history?.length?'<details class="exam-history"><summary>Previous papers ('+actual.history.length+')</summary>'+actual.history.map((old,i)=>'<div class="summary-line"><span>'+esc(E.paperForExam(old).title)+'</span>'+button('archive','Review','ghost','data-archive="'+i+'"')+'</div>').join('')+'</details>':'';
      return '<section class="panel" id="exam-summary"><h2>Paper submitted</h2><dl class="lesson-summary">'+rows.map(([t,n])=>'<div><dt>'+esc(t)+'</dt><dd>'+n+'</dd></div>').join('')+'</dl><p class="mp-note">Answers checked by the app and answers reviewed by you are shown separately. This practice paper does not give an overall exam grade or XP.</p><div class="mp-actions practice-actions">'+(isArchived?button('current','Back to current paper'):button('new','Choose another paper'))+'</div>'+followUp+history+'</section>';
    }
    function geometry(){
      if(!active)return;
      const toggle=root.querySelector('#exam-keyboard');toggle?.setAttribute('aria-expanded',String(Boolean(keyboard?.visible)));
      if(keyboard?.visible&&lastMath?.isConnected)requestAnimationFrame(()=>{if(!active||!lastMath?.isConnected)return;const excess=lastMath.getBoundingClientRect().bottom-(keyboard.boundingRect?.top??Infinity)+16;if(excess>0)window.scrollBy({top:excess,behavior:'instant'});});
    }
    async function onClick(event){
      const target=event.target.closest('[data-exam-action]'),action=target?.dataset.examAction;if(!active||!action)return;
      try{
        if(action==='exit'){const draft=pendingDraft();if(draft)persist(draft,onExit);else onExit();return;}
        if(action==='cancel-start'){configuring=false;render(container);return;}
        if(action==='export-start'&&configuring&&current?.phase==='submitted'&&exportAndStart){
          const paperId=root.querySelector('#exam-paper').value,timerMinutes=Number(root.querySelector('#exam-duration').value)||null;
          if(!window.confirm('Export all progress and start a new paper? After a successful export, older papers will leave the in-app history. Your latest submitted paper will remain available. Cancelling the export keeps your history unchanged.'))return;
          const started=await exportAndStart(paperId,{timerMinutes},()=>{configuring=false;archiveIndex=null;render(container);});
          if(started===false&&active)notice('No new paper started. Your exam history is unchanged.');
          return;
        }
        if(!valid)return;
        if(action==='current'){archiveIndex=null;archiveQuestion=0;render(container);return;}
        if(action==='archive'){archiveIndex=Number(target.dataset.archive);archiveQuestion=0;render(container);return;}
        if(action==='new'){configuring=true;archiveIndex=null;render(container);return;}
        if(action==='question'){navigate(Number(target.dataset.question));return;}
        if(action==='next'){navigate(s.index+1);return;}
        if(action==='previous'){navigate(s.index-1);return;}
        if(archived)return;
        if(action==='practice'&&s.phase==='submitted'&&onPractice){
          const skill=target.dataset.practiceSkill;
          if(examFollowUpTargets(s).some(t=>t.skill===skill))await onPractice(skill);
          return;
        }
        if(action==='submit'&&s.phase==='answering'){
          const next=snapshot();
          const unanswered=E.examSubmissionPreview(next).unanswered;
          if(!window.confirm('Submit this paper'+(unanswered?' with '+unanswered+' unanswered question'+(unanswered===1?'':'s'):'')+'? Your original answers will be retained and corrections will become available.'))return;
          persist(E.submitExam(next,{}),focusQuestion);return;
        }
        if(action==='self-review'){persist(E.setExamSelfReview(s,s.index,target.dataset.choice));return;}
        if(action==='keyboard'&&s.phase==='answering'){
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
  return {render,capture,pendingDraft,acceptSavedDraft:next=>applySavedDraft(next)};
}
