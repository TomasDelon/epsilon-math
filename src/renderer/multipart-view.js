import { PROBLEM,PARTS } from './multipart-problem.js';
import { SOLUTIONS,FACTS } from './multipart-solutions.js';
import * as M from './multipart-model.js';
import { createReasoningSurface } from './reasoning/reasoning-surface.mjs';
import { esc,tex,renderAnswerFields,readFields,mountMathFields,submittedFields,renderSubmittedMath,signTable,variationTable } from './multipart-fields.js';
const btn=(a,t,style='secondary')=>'<button type="button" class="btn '+style+'" data-mp-action="'+a+'">'+esc(t)+'</button>';
const number=(p,parts)=>parts.indexOf(p)+1;
function prompt(part){return '<p class="mp-prompt">'+esc(part.prompt)+'</p>'+(part.promptMath?'<div class="mp-math-line">'+tex(part.promptMath,true)+'</div>':'');}
function resultLabel(r){
  if(r.grading==='manual')return r.outcome==='self-correct'?'Self-checked: matches':'Self-checked: needs practice';
  if(r.grading==='reveal')return 'Solution revealed';
  if(r.grading==='skip')return 'Skipped';
  if(r.outcome==='wrong')return 'Needs correction';
  return r.factSource==='assisted'?(r.assessment?'Correct after feedback':'Correct using supplied context'):'Correct, independently';
}
function factDisplay(f){
  const fact=FACTS[f.id];
  return '<div class="mp-fact" data-fact-id="'+esc(f.id)+'" data-fact-source="'+esc(f.source)+'"><div class="mp-fact-head"><strong>'+esc(fact.title)+'</strong><span>'+esc(M.factSourceLabel(f.source))+'</span></div>'+
    (fact.math?'<div class="mp-math-line">'+tex(fact.math,true)+'</div>':fact.table==='signs'?signTable(null,null,fact):variationTable(null,null,fact))+'</div>';
}
function factsDisplay(results,part){
  const facts=M.establishedFacts(results,part);
  return facts.length?'<div class="mp-facts">'+facts.map(factDisplay).join('')+'</div>':'';
}
function solution(part){
  const s=part.solution??SOLUTIONS[part.id];
  return '<div class="mp-solution">'+s.blocks.map(b=>b.text?'<p>'+esc(b.text)+'</p>':b.math?'<div class="mp-math-line">'+tex(b.math,true)+'</div>':b.table==='signs'?signTable(null,null,FACTS.signs):variationTable(null,null,FACTS.variation)).join('')+
    (s.rubric?'<div class="mp-rubric"><h4>Self-check rubric</h4><ul>'+s.rubric.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></div>':'')+'</div>';
}
function correction(part,result,raw,manual=false){
  const status=manual?'Compare with the model answer':resultLabel(result);
  return '<div class="mp-correction"'+(manual?' data-manual-check="true"':'')+'><div class="mp-correction-title"><h3>'+esc(status)+'</h3></div><h4>Your answer</h4>'+(part.kind==='reasoning'?'<div data-mp-reasoning-review="'+esc(part.id)+'"></div>':submittedFields(part,raw,result))+
    (result?.grading==='skip'?'<p class="mp-note">Not assessed. The correct result is supplied so the next question remains solvable.</p>':'')+
    (result?.factSource==='assisted'?'<p class="mp-note">'+(part.kind==='reasoning'?'The current answer is correct after earlier feedback. It is recorded with assistance.':'The current answer is correct. Some previous results were supplied; earlier questions are not retroactively credited.')+'</p>':'')+
    '<h4>Worked correction</h4>'+solution(part)+(manual?'<p class="mp-note">This comparison is manual. No automatic independent proof credit will be recorded.</p>':'')+'</div>';
}
function statement(open,problem=PROBLEM,parts=PARTS){
  return '<section class="panel mp-statement"><div class="eyebrow">Exercise</div><h1>'+esc(problem.title)+'</h1><p>'+esc(problem.statement)+'</p><div class="mp-math-line">'+tex(problem.givens,true)+'</div><details data-mp-disclosure="statement"'+(open?' open':'')+'><summary>Full statement and questions</summary><ol>'+parts.map(p=>'<li>'+prompt(p)+'</li>').join('')+'</ol></details></section>';
}
function history(results,opened,parts=PARTS){
  if(!results.length)return '';
  return '<section class="mp-history" aria-label="Completed questions">'+results.map((r,i)=>{
    const p=parts[i];
    return '<details class="panel mp-history-part" data-mp-disclosure="'+p.id+'"'+(opened.has(p.id)?' open':'')+'><summary><span class="mp-history-name">'+(i+1)+'. '+esc(p.title)+'</span><span class="mp-history-status">'+esc(resultLabel(r))+'</span></summary><div class="mp-history-body">'+prompt(p)+factsDisplay(results.slice(0,i),p)+correction(p,r,r.raw)+'</div></details>';
  }).join('')+'</section>';
}
function report(s){
  const sum=M.multipartSummary(s),parts=M.partsFor(s);
  const rows=[['Independent correct',sum.independent],[s.version===2?'Correct after feedback':'Correct with supplied context',sum.contextSupported],['Incorrect',sum.wrong],['Self-checked',sum.manual],['Revealed',sum.revealed],['Skipped',sum.skipped]];
  const practice=s.results.filter(r=>sum.practice.includes(r.skill)).map(r=>parts.find(p=>p.id===r.partId).title);
  return '<section class="panel lesson-intro" id="mp-summary"><h2>Exercise complete</h2><dl class="lesson-summary">'+rows.map(([t,n])=>'<div><dt>'+esc(t)+'</dt><dd>'+n+'</dd></div>').join('')+'</dl>'+
    (practice.length?'<h3>Topics for fresh practice</h3><p>'+esc(practice.join(', '))+'</p><p class="mp-note">These are follow-up needs, not a new scheduled session in this review fixture.</p>':'')+
    '<p class="mp-note">Completion is not mastery. No XP or original algebra rewards are awarded.</p>'+btn('exit','Back to practice','primary')+'</section>';
}
export function createMultipartPractice({getState,save,configureKeyboard,onExit,playSound}){
  let root=null,renderedState=null,dispose=()=>{},opened=new Set(),lastMath=null,reasoningSurface=null;
  function pendingDraft(){
    if(!root||renderedState?.phase!=='question'||!M.validMultipart(renderedState))return null;
    const current=getState();
    if(current!==renderedState&&JSON.stringify(current)!==JSON.stringify(renderedState))return null;
    const part=M.activePart(renderedState);
    const raw=part.kind==='reasoning'?{kind:'reasoning',rows:reasoningSurface?.getValue()??renderedState.draft.rows}:readFields(root,part);
    return JSON.stringify(raw)===JSON.stringify(renderedState.draft)?null:M.saveMultipartDraft(renderedState,raw);
  }
  function capture(){
    if(root)opened=new Set([...root.querySelectorAll('[data-mp-disclosure][open]')].map(el=>el.dataset.mpDisclosure));
    dispose();dispose=()=>{};root=null;renderedState=null;lastMath=null;reasoningSurface=null;
  }
  function render(container){
    capture();root=container;
    const s=getState();renderedState=s;
    let active=true,frame=0,keyboard=null;
    const surfaces=[];
    const valid=M.validMultipart(s),problem=M.problemFor(s)??PROBLEM,parts=problem.parts;
    const hasReasoning=parts.some(part=>part.kind==='reasoning');
    const header='<div class="practice-head"><span class="eyebrow">Practice</span><span class="review-tag">Preview · Unscored</span>'+(valid?'<span class="course-session-count">'+Math.min(s.index+1,parts.length)+' / '+parts.length+'</span>':'')+btn('exit','Finish','ghost')+'</div>';
    const wrap=html=>'<div class="train-wrap multipart-practice'+(hasReasoning?' multipart-reasoning':'')+'">'+header+html+'</div>';
    if(!valid)root.innerHTML=wrap('<section class="panel"><h2>Exercise unavailable</h2><p>The saved record is not compatible. Original progress has not changed.</p></section>');
    else {
      const completed=s.results.slice(0,s.index);
      let body=statement(opened.has('statement'),problem,parts)+history(completed,opened,parts);
      if(s.phase==='done')body+=report(s);
      else {
        const p=M.activePart(s),answering=s.phase==='question',manual=s.phase==='selfcheck';
        const past=s.results.slice(0,s.index);
        const critical=p.requires.includes('signs')&&M.establishedFacts(past,p).some(f=>f.id==='signs')?FACTS.signs.critical:null;
        const hasMath=p.kind==='reasoning'||p.fields.some(f=>f.type==='math');
        const input=answering?(p.instruction?'<p class="mp-instruction">'+esc(p.instruction)+'</p>':'')+'<form id="mp-form" autocomplete="off">'+(p.kind==='reasoning'?'<div id="mp-reasoning-editor"></div>':renderAnswerFields(p,s.draft,{bounds:problem.bounds,critical}))+'<div class="mp-actions">'+(hasMath?'<button type="button" class="key-toggle" data-mp-action="keyboard" id="mp-keyboard" aria-expanded="false">Keyboard</button>':'')+'<button type="submit" class="btn primary" id="mp-check">Check</button></div></form><div class="mp-tools">'+btn('reveal','Show solution','ghost')+(hasMath?btn('selfcheck','Self-check','ghost'):'')+btn('skip','Skip','ghost')+'</div>':
          correction(p,manual?null:s.results.at(-1),s.draft,manual)+(manual?'<div class="mp-actions">'+btn('self-correct','My answer matches','primary')+btn('self-practice','I need more practice')+'</div>':'<div class="mp-actions">'+btn('continue','Continue','primary')+'</div>');
        body+='<section class="panel question mp-question" id="mp-current" data-mp-part="'+p.id+'"><div class="question-head"><span class="category-pill">Question '+number(p,parts)+' of '+parts.length+'</span><span class="review-tag">'+esc(p.title)+'</span></div><h2 tabindex="-1" id="mp-heading">'+number(p,parts)+'. '+esc(p.title)+'</h2>'+prompt(p)+factsDisplay(past,p)+input+'<p class="form-feedback" id="mp-notice" role="status" hidden></p></section>';
      }
      root.innerHTML=wrap(body);renderSubmittedMath(root);
      if(s.phase==='question'){
        const part=M.activePart(s);
        if(part.kind==='reasoning'){
          mountSurface(root.querySelector('#mp-reasoning-editor'),{
            task:part.task,initial:s.draft.rows,prefix:'mp-current-',externalControls:true,
            onDraft:()=>notice(''),onFocus:field=>{lastMath=field;},
            validationMessage:s.draftAssessment?(s.draftAssessment.message||'This work is not completely verified. Keep editing or use Self-check.'):''
          },true);
        }else mountMathFields(root,()=>active,submit);
      }
      for(const target of root.querySelectorAll('[data-mp-reasoning-review]')){
        const part=parts.find(item=>item.id===target.dataset.mpReasoningReview);
        const result=s.results.find(item=>item.partId===part.id);
        const raw=result?.raw??s.draft;
        mountSurface(target,{
          task:part.task,initial:raw.rows,report:result?.assessment??null,
          prefix:'mp-review-'+part.id+'-',externalControls:true,readOnly:true,heading:false,allowEdit:false
        });
      }
    }
    function mountSurface(target,options,current=false){
      const mount=()=>{
        if(!active||!target?.isConnected)return;
        const instance=createReasoningSurface(target,options);surfaces.push(instance);
        if(current)reasoningSurface=instance;
      };
      if(customElements.get('math-field'))mount();
      else customElements.whenDefined('math-field').then(mount);
    }
    function readAnswer(){
      const part=M.activePart(s);
      return part.kind==='reasoning'?{kind:'reasoning',rows:reasoningSurface?.getValue()??s.draft.rows}:readFields(root,part);
    }
    function notice(message){const el=root?.querySelector('#mp-notice');if(el){el.textContent=message;el.hidden=!message;}}
    function afterTransition(sound,advance){
      if(sound)playSound(sound);
      if(advance)requestAnimationFrame(()=>{
        const h=document.querySelector('#mp-heading')??document.querySelector('#mp-summary h2');
        if(h){h.focus({preventScroll:true});h.scrollIntoView({block:'start',behavior:'instant'});}
      });
    }
    function persist(next,sound,advance=false){
      if(active)save(next,()=>afterTransition(sound,advance));
    }
    function submit(){
      if(!active||!valid||s.phase!=='question')return;
      try{
        const r=M.submitMultipart(s,readAnswer());
        if(!r.valid){
          // Informative unfinished/unknown feedback is persisted before disclosure.
          if(r.state){persist(r.state,null);return;}
          notice(r.error);if(r.field)root.querySelector('[data-mp-field="'+r.field+'"]')?.focus();return;
        }
        persist(r.state,r.manual?null:r.correct?'correct':'mistake');
      }catch(error){notice(error.message);}
    }
    function onSubmit(e){if(e.target.id!=='mp-form')return;e.preventDefault();submit();}
    const geometry=()=>{
      if(!active)return;
      const toggle=root.querySelector('#mp-keyboard');if(!toggle)return;
      toggle.setAttribute('aria-expanded',String(Boolean(keyboard?.visible)));
      if(keyboard?.visible)requestAnimationFrame(()=>{
        if(!active||!lastMath?.isConnected||!keyboard?.boundingRect?.height)return;
        const excess=lastMath.getBoundingClientRect().bottom-keyboard.boundingRect.top+16;
        if(excess>0)window.scrollBy({top:excess,behavior:'instant'});
      });
    };
    function onClick(e){
      const action=e.target.closest('[data-mp-action]')?.dataset.mpAction;
      if(!active||!action)return;
      try{
        if(action==='exit'){
          const draft=pendingDraft();
          if(draft)save(draft,onExit);else onExit();return;
        }
        if(!valid)return;
        if(action==='keyboard'){
          const next=configureKeyboard(M.activePart(s)?.kind==='reasoning'?'reasoning':undefined);if(next!==keyboard){keyboard?.removeEventListener('geometrychange',geometry);keyboard=next;keyboard?.addEventListener('geometrychange',geometry);}
          if(keyboard?.visible)keyboard.hide();
          else{
            const field=lastMath?.isConnected&&!lastMath.readOnly?lastMath:root.querySelector('math-field.mp-math:not([readonly]),.reasoning-surface math-field:not([readonly])');
            if(!field)return;
            lastMath=field;field.focus({preventScroll:true});
            const start=performance.now();cancelAnimationFrame(frame);
            const show=()=>{if(!active||!field.isConnected)return;if(document.activeElement===field)keyboard?.show();else if(performance.now()-start<1000)frame=requestAnimationFrame(show);};
            show();
          }
        }else if(action==='continue')persist(M.advanceMultipart(s),null,true);
        else if(action==='self-correct'||action==='self-practice')persist(M.finishMultipartSelfCheck(s,action==='self-correct'),'assisted');
        else if(s.phase==='question'){
          const raw=readAnswer();
          if(action==='reveal')persist(M.revealMultipart(s,raw),'assisted');
          else if(action==='skip')persist(M.skipMultipart(s,raw));
          else if(action==='selfcheck')persist(M.openMultipartSelfCheck(s,raw));
        }
      }catch(error){notice(error.message);}
    }
    function onInput(){notice('');}
    function eventField(e){return e.composedPath().find(el=>el instanceof HTMLElement&&el.matches('math-field.mp-math,.reasoning-surface math-field'));}
    function onFocus(e){const field=eventField(e);if(field)lastMath=field;}
    function onPointer(e){const field=eventField(e);if(field)lastMath=field;if(e.target.closest('#mp-keyboard'))e.preventDefault();}
    container.addEventListener('click',onClick);container.addEventListener('submit',onSubmit);container.addEventListener('input',onInput);container.addEventListener('focusin',onFocus,true);container.addEventListener('pointerdown',onPointer,true);
    dispose=()=>{active=false;for(const surface of surfaces)surface.dispose();cancelAnimationFrame(frame);keyboard?.removeEventListener('geometrychange',geometry);container.removeEventListener('click',onClick);container.removeEventListener('submit',onSubmit);container.removeEventListener('input',onInput);container.removeEventListener('focusin',onFocus,true);container.removeEventListener('pointerdown',onPointer,true);};
  }
  return {render,capture,pendingDraft};
}
