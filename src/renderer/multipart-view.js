import {assessmentFeedback,feedbackAttributes,renderFeedbackLabel} from './assessment-feedback.js';
import { PROBLEM,PARTS } from './multipart-problem.js';
import { SOLUTIONS,FACTS } from './multipart-solutions.js';
import * as M from './multipart-model.js';
import { compoundFollowUpTargets } from './practice-follow-up.js';
import { partResponseExpectation,renderResponseExpectation } from './response-expectations.js';
import { createReasoningSurface } from './reasoning/reasoning-surface.mjs';
import {moveKeyboard} from './reasoning/editor-toolbar.mjs';
import { createSignTable, createVariationTable } from './reasoning/table-editor.mjs';
import { esc,tex,renderAnswerFields,readFields,mountMathFields,mountWrittenFields,submittedFields,renderSubmittedMath,signTable,variationTable } from './multipart-fields.js';
const btn=(a,t,style='secondary',attrs='')=>'<button type="button" class="btn '+style+'" data-mp-action="'+a+'" '+attrs+'>'+esc(t)+'</button>';
const dynamicTable=p=>['dynamic-sign-table','dynamic-variation-table'].includes(p?.kind);
const reviseButton=p=>btn('revise','Edit answer','ghost','data-revise-part="'+esc(p.id)+'"');
const number=(p,parts)=>parts.indexOf(p)+1;
function prompt(part){return '<p class="mp-prompt">'+esc(part.prompt)+'</p>'+(part.promptMath?'<div class="mp-math-line">'+tex(part.promptMath,true)+'</div>':'');}
function resultFeedback(r){
  const status=r?.grading==='automatic'?(r.outcome==='correct'?'correct':'incorrect'):r?.grading==='reveal'?'revealed':r?.grading==='skip'?'skipped':'review';
  return assessmentFeedback({status,assisted:r?.factSource==='assisted',fields:r?.fields});
}
function resultLabel(r){
  if(r.grading==='manual')return r.outcome==='self-correct'?'Self-checked: matches':'Self-checked: needs practice';
  if(r.grading==='reveal')return 'Solution revealed';
  if(r.grading==='skip')return 'Skipped';
  if(r.outcome==='wrong')return resultFeedback(r).label;
  return r.factSource==='assisted'?(r.assessment?'Correct after feedback':'Correct using supplied context'):'Correct, independently';
}
function factDisplay(f,facts=FACTS){
  const fact=facts[f.id];
  return '<div class="mp-fact" data-fact-id="'+esc(f.id)+'" data-fact-source="'+esc(f.source)+'"><div class="mp-fact-head"><strong>'+esc(fact.title)+'</strong><span>'+esc(M.factSourceLabel(f.source))+'</span></div>'+
    (fact.math?'<div class="mp-math-line">'+tex(fact.math,true)+'</div>':fact.table==='signs'?signTable(null,null,fact):variationTable(null,null,fact))+'</div>';
}
function factsDisplay(results,part,factDefinitions=FACTS){
  const facts=M.establishedFacts(results,part);
  return facts.length?'<div class="mp-facts">'+facts.map(f=>factDisplay(f,factDefinitions)).join('')+'</div>':'';
}
function solution(part,facts=FACTS){
  const s=part.solution??SOLUTIONS[part.id];
  return '<div class="mp-solution">'+s.blocks.map(b=>b.text?'<p>'+esc(b.text)+'</p>':b.math?'<div class="mp-math-line">'+tex(b.math,true)+'</div>':b.table==='signs'?signTable(null,null,facts.signs):variationTable(null,null,facts.variation)).join('')+
    (s.rubric?'<div class="mp-rubric"><h4>What to look for</h4><ul>'+s.rubric.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></div>':'')+'</div>';
}
function correction(part,result,raw,manual=false,facts=FACTS){
  const status=manual?'Compare with the model answer':resultLabel(result),visual=resultFeedback(manual?null:result);
  return '<div class="mp-correction"'+feedbackAttributes(visual)+(manual?' data-manual-check="true"':'')+'><div class="mp-correction-title"><h3>'+renderFeedbackLabel(visual,status)+'</h3></div><h4>Your answer</h4>'+(part.kind==='reasoning'?'<div data-mp-reasoning-review="'+esc(part.id)+'"></div>':dynamicTable(part)?'<div data-mp-table-review="'+esc(part.id)+'"></div>':submittedFields(part,raw,result))+
    (result?.grading==='skip'?'<p class="mp-note">Not assessed. The correct result is supplied so the next question remains solvable.</p>':'')+
    (result?.factSource==='assisted'?'<p class="mp-note">'+(part.kind==='reasoning'?'The current answer is correct after earlier feedback. It is recorded with assistance.':'The current answer is correct. Some previous results were supplied; earlier questions are not retroactively credited.')+'</p>':'')+
    '<h4>Worked correction</h4>'+solution(part,facts)+(manual?'<p class="mp-note">Compare your result, reasoning and any conditions with the correction. Your choice is saved as your own review.</p>':'')+'</div>';
}
function statement(open,problem=PROBLEM,parts=PARTS){
  return '<section class="panel mp-statement"><div class="eyebrow">Exercise</div><h1>'+esc(problem.title)+'</h1><p>'+esc(problem.statement)+'</p><div class="mp-math-line">'+tex(problem.givens,true)+'</div><details data-mp-disclosure="statement"'+(open?' open':'')+'><summary>Full statement and questions</summary><ol>'+parts.map(p=>'<li>'+prompt(p)+'</li>').join('')+'</ol></details></section>';
}
function history(results,opened,parts=PARTS,facts=FACTS,canRevise=false){
  if(!results.length)return '';
  return '<section class="mp-history" aria-label="Completed questions">'+results.map((r,i)=>{
    const p=parts[i];
    return '<details class="panel mp-history-part" data-mp-disclosure="'+p.id+'"'+(opened.has(p.id)?' open':'')+'><summary><span class="mp-history-name">'+(i+1)+'. '+esc(p.title)+'</span><span class="mp-history-status"'+feedbackAttributes(resultFeedback(r))+'>'+renderFeedbackLabel(resultFeedback(r),resultLabel(r))+'</span></summary><div class="mp-history-body">'+prompt(p)+factsDisplay(results.slice(0,i),p,facts)+correction(p,r,r.raw,false,facts)+(canRevise?reviseButton(p):'')+'</div></details>';
  }).join('')+'</section>';
}
function revisionHistory(s,opened){
  if(!s.revisions?.length)return '';
  return '<section class="mp-history mp-revisions" aria-label="Revision history"><h2>Revision history</h2>'+s.revisions.map((entry,i)=>'<details class="panel mp-history-part" data-mp-disclosure="revision-'+i+'" data-mp-revision-index="'+i+'"'+(opened.has('revision-'+i)?' open':'')+'><summary><span class="mp-history-name">Revision '+(i+1)+'</span><span class="mp-history-status">'+entry.snapshot.results.length+' submitted answers retained</span></summary><div class="mp-history-body" data-mp-revision-body="'+i+'"></div></details>').join('')+'</section>';
}
function report(s,canPractice=false){
  const sum=M.multipartSummary(s),parts=M.partsFor(s);
  const rows=[['Independent correct',sum.independent],[s.version>=2?'Correct after feedback':'Correct with help',sum.contextSupported],['Incorrect',sum.wrong],['Self-checked',sum.manual],['Revealed',sum.revealed],['Skipped',sum.skipped]];
  const practice=s.results.filter(r=>sum.practice.includes(r.skill)).map(r=>parts.find(p=>p.id===r.partId).title);
  const targets=canPractice?compoundFollowUpTargets(s):[];
  const links=targets.length?'<h3>Practise these skills</h3><div class="mp-actions practice-actions">'+targets.map(t=>btn('practice',t.label,'secondary','data-practice-skill="'+esc(t.skill)+'"')).join('')+'</div><p class="mp-note">These open fresh activities in the existing course. This exercise result is retained.</p>':'';
  return '<section class="panel lesson-intro" id="mp-summary"><h2>Exercise complete</h2><dl class="lesson-summary">'+rows.map(([t,n])=>'<div><dt>'+esc(t)+'</dt><dd>'+n+'</dd></div>').join('')+'</dl>'+
    (canPractice?links:(practice.length?'<h3>Topics for fresh practice</h3><p>'+esc(practice.join(', '))+'</p><p class="mp-note">Choose one of these topics for more practice.</p>':''))+
    '<p class="mp-note">This exercise does not add XP. Try a fresh question later to check what you remember.</p>'+btn('exit','Back to practice','primary')+'</section>';
}
export function createMultipartPractice({getState,save,configureKeyboard,onExit,playSound,onPractice}){
  let root=null,renderedState=null,dispose=()=>{},opened=new Set(),lastMath=null,reasoningSurface=null,tableSurface=null,applySavedDraft=()=>false;
  function pendingDraft(){
    if(!root||renderedState?.phase!=='question'||!M.validMultipart(renderedState))return null;
    const current=getState();
    if(current!==renderedState&&JSON.stringify(current)!==JSON.stringify(renderedState))return null;
    const part=M.activePart(renderedState);
    const raw=part.kind==='reasoning'?{kind:'reasoning',rows:reasoningSurface?.getValue()??renderedState.draft.rows}:dynamicTable(part)?tableSurface?.getValue()??renderedState.draft:readFields(root,part);
    return JSON.stringify(raw)===JSON.stringify(renderedState.draft)?null:M.saveMultipartDraft(renderedState,raw);
  }
  function capture(){
    if(root)opened=new Set([...root.querySelectorAll('[data-mp-disclosure][open]')].map(el=>el.dataset.mpDisclosure));
    dispose();dispose=()=>{};root=null;renderedState=null;lastMath=null;reasoningSurface=null;tableSurface=null;applySavedDraft=()=>false;
  }
  function render(container){
    capture();root=container;
    let s=getState();renderedState=s;
    applySavedDraft=next=>{
      if(s?.phase!=='question'||next?.phase!=='question'||!M.validMultipart(s)||!M.validMultipart(next))return false;
      const context=value=>{const copy={...value};delete copy.draft;delete copy.draftAssessment;return JSON.stringify(copy);};
      if(context(s)!==context(next))return false;
      s=next;renderedState=next;return true;
    };
    let active=true,frame=0,keyboard=null;
    const surfaces=[];
    const valid=M.validMultipart(s),problem=M.problemFor(s)??PROBLEM,parts=problem.parts,facts=M.factsFor?.(s)??FACTS;
    const hasReasoning=parts.some(part=>part.kind==='reasoning');
    const header='<div class="practice-head"><span class="eyebrow">Practice</span><span class="review-tag">Practice · Unscored</span>'+(valid?'<span class="course-session-count">'+Math.min(s.index+1,parts.length)+' / '+parts.length+'</span>':'')+btn('exit',valid&&s.phase==='done'?'Back to practice':'Save and leave','ghost')+'</div>';
    const wrap=html=>'<div class="train-wrap multipart-practice'+(hasReasoning?' multipart-reasoning':'')+'">'+header+html+'</div>';
    if(!valid)root.innerHTML=wrap('<section class="panel"><h2>Exercise unavailable</h2><p>The saved record is not compatible. Original progress has not changed.</p></section>');
    else {
      const completed=s.results.slice(0,s.index);
      let body=statement(opened.has('statement'),problem,parts)+history(completed,opened,parts,facts,s.version===3)+revisionHistory(s,opened);
      if(s.phase==='done')body+=report(s,Boolean(onPractice));
      else {
        const p=M.activePart(s),answering=s.phase==='question',manual=s.phase==='selfcheck';
        const expectation=partResponseExpectation(p);
        const past=s.results.slice(0,s.index);
        const critical=p.requires.includes('signs')&&M.establishedFacts(past,p).some(f=>f.id==='signs')?facts.signs.critical:null;
        const hasMath=p.kind==='reasoning'||dynamicTable(p)||p.fields.some(f=>f.type==='math'||f.type==='text');
        const input=answering?renderResponseExpectation(expectation,{id:'mp-expectation'})+(p.instruction?'<p class="mp-instruction">'+esc(p.instruction)+'</p>':'')+'<form id="mp-form" autocomplete="off">'+(p.kind==='reasoning'?'<div id="mp-reasoning-editor"></div>':dynamicTable(p)?'<div id="mp-table-editor"></div>':renderAnswerFields(p,s.draft,{bounds:problem.bounds,critical}))+'<div class="mp-actions practice-actions">'+(hasMath?'<button type="button" class="key-toggle" data-mp-action="keyboard" id="mp-keyboard" aria-expanded="false">Keyboard</button>':'')+'<button type="submit" class="btn primary" id="mp-check">'+esc(expectation?.checkLabel||'Check answer')+'</button></div></form><div class="mp-tools">'+btn('reveal','Show solution','ghost')+(hasMath&&p.kind!=='written'?btn('selfcheck','Compare my answer','ghost'):'')+btn('skip','Skip','ghost')+'</div>':
          correction(p,manual?null:s.results.at(-1),s.draft,manual,facts)+(manual?'<div class="mp-actions practice-actions">'+btn('self-practice','I need more practice')+btn('self-correct','My answer matches','primary')+'</div>':'<div class="mp-actions practice-actions">'+(s.version===3?reviseButton(p):'')+btn('continue','Continue','primary')+'</div>');
        body+='<section class="panel question mp-question" id="mp-current" data-mp-part="'+esc(p.id)+'" data-activity-paper="'+esc(problem.id)+'" data-activity-context="'+esc(problem.id+':'+p.id+':'+(s.revisions?.length??0))+'" data-activity-editable="'+String(answering)+'"><div class="question-head"><span class="category-pill">Question '+number(p,parts)+' of '+parts.length+'</span></div><h2 tabindex="-1" id="mp-heading">'+esc(p.title)+'</h2>'+prompt(p)+factsDisplay(past,p,facts)+input+'<p class="form-feedback" id="mp-notice" role="status" hidden></p></section>';
      }
      root.innerHTML=wrap(body);renderSubmittedMath(root);surfaces.push(mountWrittenFields(root,()=>active,field=>{lastMath=field;}));
      if(s.phase==='question'){
        const part=M.activePart(s);
        if(part.kind==='reasoning'){
          mountSurface(root.querySelector('#mp-reasoning-editor'),{
            task:part.task,initial:s.draft.rows,prefix:'mp-current-',externalControls:true,placeholder:partResponseExpectation(part)?.placeholder||'',
            onDraft:()=>notice(''),onFocus:field=>{lastMath=field;},
            validationMessage:s.draftAssessment?(s.draftAssessment.message||'Some of this work needs your review. Keep editing or choose Compare my answer.'):''
          },true);
        }else if(dynamicTable(part)){
          mountTable(root.querySelector('#mp-table-editor'),part,s.draft,s.draftAssessment??null,false,true);
        }else mountMathFields(root,()=>active,submit);
      }
      mountReviews(root,s,'mp-review-');
      for(const details of root.querySelectorAll('[data-mp-revision-index][open]'))mountRevision(details);
    }
    function mountReviews(area,record,prefix){
      for(const target of area.querySelectorAll('[data-mp-reasoning-review]')){
        const part=parts.find(item=>item.id===target.dataset.mpReasoningReview);
        const result=record.results.find(item=>item.partId===part.id);
        const raw=result?.raw??record.draft;
        mountSurface(target,{task:part.task,initial:raw.rows,report:result?.assessment??null,
          prefix:prefix+part.id+'-',externalControls:true,readOnly:true,heading:false,allowEdit:false});
      }
      for(const target of area.querySelectorAll('[data-mp-table-review]')){
        const part=parts.find(item=>item.id===target.dataset.mpTableReview);
        const result=record.results.find(item=>item.partId===part.id);
        mountTable(target,part,result?.raw??record.draft,result?.assessment??null,true);
      }
    }
    function mountRevision(details){
      if(!active||!details.open||details.dataset.loaded)return;
      const index=Number(details.dataset.mpRevisionIndex),record=s.revisions[index]?.snapshot;
      if(!record)return;
      const target=details.querySelector('[data-mp-revision-body]');
      target.innerHTML=record.results.map(r=>{
        const part=parts.find(p=>p.id===r.partId);
        return '<section class="mp-archived-answer"><h3>'+esc(part.title)+'</h3>'+prompt(part)+correction(part,r,r.raw,false,facts)+'</section>';
      }).join('');
      if(['question','selfcheck'].includes(record.phase)){
        const part=parts[record.index],raw=record.draft;
        target.innerHTML+='<section class="mp-archived-answer"><h3>Retained draft: '+esc(part.title)+'</h3>'+prompt(part)+(part.kind==='reasoning'?'<div data-mp-reasoning-review="'+esc(part.id)+'"></div>':dynamicTable(part)?'<div data-mp-table-review="'+esc(part.id)+'"></div>':submittedFields(part,raw,null))+'</section>';
      }
      details.dataset.loaded='true';renderSubmittedMath(target);surfaces.push(mountWrittenFields(target,()=>active,field=>{lastMath=field;}));mountReviews(target,record,'mp-revision-'+index+'-');
    }
    function onToggle(event){if(event.target.matches?.('[data-mp-revision-index]'))mountRevision(event.target);}
    function mountTable(target,part,raw,assessment,readOnly,current=false){
      const mount=()=>{
        if(!active||!target?.isConnected)return;
        const create=part.kind==='dynamic-sign-table'?createSignTable:createVariationTable;
        const instance=create(target,{domain:problem.bounds,initial:raw,readOnly,symbol:part.tableSpec?.symbol??(part.kind==='dynamic-sign-table'?"C'":'C'),onChange:()=>notice(''),onFocus:field=>{lastMath=field;}});
        surfaces.push(instance);
        if(assessment)instance.showFeedback(assessment);
        if(current)tableSurface=instance;
      };
      if(customElements.get('math-field'))mount();
      else customElements.whenDefined('math-field').then(mount);
    }
    function mountSurface(target,options,current=false){
      const mount=()=>{
        if(!active||!target?.isConnected)return;
        const instance=createReasoningSurface(target,options);surfaces.push(instance);
        if(current){reasoningSurface=instance;moveKeyboard(root,target.querySelector('[data-role=editor-tools]'),'#mp-keyboard');}
      };
      if(customElements.get('math-field'))mount();
      else customElements.whenDefined('math-field').then(mount);
    }
    function readAnswer(){
      const part=M.activePart(s);
      return part.kind==='reasoning'?{kind:'reasoning',rows:reasoningSurface?.getValue()??s.draft.rows}:dynamicTable(part)?tableSurface?.getValue()??s.draft:readFields(root,part);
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
    async function onClick(e){
      const action=e.target.closest('[data-mp-action]')?.dataset.mpAction;
      if(!active||!action)return;
      try{
        if(action==='exit'){
          const draft=pendingDraft();
          if(draft)save(draft,onExit);else onExit();return;
        }
        if(!valid)return;
        if(action==='practice'&&s.phase==='done'&&onPractice){
          const skill=e.target.closest('[data-practice-skill]')?.dataset.practiceSkill;
          if(compoundFollowUpTargets(s).some(t=>t.skill===skill))await onPractice(skill);
          return;
        }
        if(action==='keyboard'){
          const next=configureKeyboard(['reasoning','written'].includes(M.activePart(s)?.kind)?'reasoning':dynamicTable(M.activePart(s))?'table':undefined);if(next!==keyboard){keyboard?.removeEventListener('geometrychange',geometry);keyboard=next;keyboard?.addEventListener('geometrychange',geometry);}
          if(keyboard?.visible)keyboard.hide();
          else{
            const area=root.querySelector('#mp-current');
            if(!area?.querySelector('math-field:not([read-only])'))area?.querySelector('[data-written-action=calculations]')?.click();
            const field=lastMath?.isConnected&&!lastMath.readOnly&&area?.contains(lastMath)?lastMath:[...(area?.querySelectorAll('math-field')??[])].find(el=>!el.readOnly&&el.getClientRects().length);
            if(!field)return;
            lastMath=field;field.focus({preventScroll:true});
            const start=performance.now();cancelAnimationFrame(frame);
            const show=()=>{if(!active||!field.isConnected)return;if(document.activeElement===field)keyboard?.show();else if(performance.now()-start<1000)frame=requestAnimationFrame(show);};
            show();
          }
        }else if(action==='revise'){
          const partId=e.target.closest('[data-revise-part]')?.dataset.revisePart;
          const current=s.phase==='question'?M.saveMultipartDraft(s,readAnswer()):s;
          const impact=M.revisionImpact(current,partId);
          if(impact.requiresConfirmation&&!window.confirm('Editing this answer resets the later questions that depend on it. Earlier submissions will remain in the revision history. Continue?'))return;
          persist(M.reviseMultipart(current,partId,{confirmReset:impact.requiresConfirmation}),null,true);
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
    function eventField(e){return e.composedPath().find(el=>el instanceof HTMLElement&&!el.readOnly&&el.matches('math-field.mp-math,.reasoning-surface math-field,.reasoning-table math-field'));}
    function onFocus(e){const field=eventField(e);if(field)lastMath=field;}
    function onPointer(e){const field=eventField(e);if(field)lastMath=field;if(e.target.closest('#mp-keyboard'))e.preventDefault();}
    container.addEventListener('toggle',onToggle,true);container.addEventListener('click',onClick);container.addEventListener('submit',onSubmit);container.addEventListener('input',onInput);container.addEventListener('focusin',onFocus,true);container.addEventListener('pointerdown',onPointer,true);
    dispose=()=>{active=false;for(const surface of surfaces)surface.dispose();cancelAnimationFrame(frame);keyboard?.removeEventListener('geometrychange',geometry);container.removeEventListener('toggle',onToggle,true);container.removeEventListener('click',onClick);container.removeEventListener('submit',onSubmit);container.removeEventListener('input',onInput);container.removeEventListener('focusin',onFocus,true);container.removeEventListener('pointerdown',onPointer,true);};
  }
  return {render,capture,pendingDraft,acceptSavedDraft:next=>applySavedDraft(next)};
}

export { solution as renderWorkedSolution };
