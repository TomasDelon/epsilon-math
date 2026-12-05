import { PROBLEM,PARTS } from './multipart-problem.js';
import { SOLUTIONS,FACTS } from './multipart-solutions.js';
import * as M from './multipart-model.js';
import { esc,tex,renderAnswerFields,readFields,mountMathFields,submittedFields,renderSubmittedMath,signTable,variationTable } from './multipart-fields.js';
const btn=(a,t,style='secondary')=>'<button type="button" class="btn '+style+'" data-mp-action="'+a+'">'+esc(t)+'</button>';
const number=p=>PARTS.indexOf(p)+1;
function prompt(part){return '<p class="mp-prompt">'+esc(part.prompt)+'</p>'+(part.promptMath?'<div class="mp-math-line">'+tex(part.promptMath,true)+'</div>':'');}
function resultLabel(r){
  if(r.grading==='manual')return r.outcome==='self-correct'?'Self-checked: matches':'Self-checked: needs practice';
  if(r.grading==='reveal')return 'Solution revealed';
  if(r.grading==='skip')return 'Skipped';
  if(r.outcome==='wrong')return 'Needs correction';
  return r.factSource==='assisted'?'Correct using supplied context':'Correct, independently';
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
  const s=SOLUTIONS[part.id];
  return '<div class="mp-solution">'+s.blocks.map(b=>b.text?'<p>'+esc(b.text)+'</p>':b.math?'<div class="mp-math-line">'+tex(b.math,true)+'</div>':b.table==='signs'?signTable(null,null,FACTS.signs):variationTable(null,null,FACTS.variation)).join('')+
    (s.rubric?'<div class="mp-rubric"><h4>Self-check rubric</h4><ul>'+s.rubric.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></div>':'')+'</div>';
}
function correction(part,result,raw,manual=false){
  const status=manual?'Compare with the model answer':resultLabel(result);
  return '<div class="mp-correction"'+(manual?' data-manual-check="true"':'')+'><div class="mp-correction-title"><h3>'+esc(status)+'</h3></div><h4>Your answer</h4>'+submittedFields(part,raw,result)+
    (result?.grading==='skip'?'<p class="mp-note">Not assessed. The correct result is supplied so the next question remains solvable.</p>':'')+
    (result?.factSource==='assisted'?'<p class="mp-note">The current answer is correct. Some previous results were supplied; earlier questions are not retroactively credited.</p>':'')+
    '<h4>Worked correction</h4>'+solution(part)+(manual?'<p class="mp-note">This comparison is manual. No automatic independent proof credit will be recorded.</p>':'')+'</div>';
}
function statement(open){
  return '<section class="panel mp-statement"><div class="eyebrow">Exercise</div><h1>'+esc(PROBLEM.title)+'</h1><p>'+esc(PROBLEM.statement)+'</p><div class="mp-math-line">'+tex(PROBLEM.givens,true)+'</div><details data-mp-disclosure="statement"'+(open?' open':'')+'><summary>Full statement and questions</summary><ol>'+PARTS.map(p=>'<li>'+prompt(p)+'</li>').join('')+'</ol></details></section>';
}
function history(results,opened){
  if(!results.length)return '';
  return '<section class="mp-history" aria-label="Completed questions">'+results.map((r,i)=>{
    const p=PARTS[i];
    return '<details class="panel mp-history-part" data-mp-disclosure="'+p.id+'"'+(opened.has(p.id)?' open':'')+'><summary><span class="mp-history-name">'+(i+1)+'. '+esc(p.title)+'</span><span class="mp-history-status">'+esc(resultLabel(r))+'</span></summary><div class="mp-history-body">'+prompt(p)+factsDisplay(results.slice(0,i),p)+correction(p,r,r.raw)+'</div></details>';
  }).join('')+'</section>';
}
function report(s){
  const sum=M.multipartSummary(s);
  const rows=[['Independent correct',sum.independent],['Correct with supplied context',sum.contextSupported],['Incorrect',sum.wrong],['Self-checked',sum.manual],['Revealed',sum.revealed],['Skipped',sum.skipped]];
  const practice=s.results.filter(r=>sum.practice.includes(r.skill)).map(r=>PARTS.find(p=>p.id===r.partId).title);
  return '<section class="panel lesson-intro" id="mp-summary"><h2>Exercise complete</h2><dl class="lesson-summary">'+rows.map(([t,n])=>'<div><dt>'+esc(t)+'</dt><dd>'+n+'</dd></div>').join('')+'</dl>'+
    (practice.length?'<h3>Topics for fresh practice</h3><p>'+esc(practice.join(', '))+'</p><p class="mp-note">These are follow-up needs, not a new scheduled session in this review fixture.</p>':'')+
    '<p class="mp-note">Completion is not mastery. No XP or original algebra rewards are awarded.</p>'+btn('exit','Back to practice','primary')+'</section>';
}
export function createMultipartPractice({getState,save,configureKeyboard,onExit,playSound}){
  let root=null,renderedState=null,dispose=()=>{},opened=new Set(),lastMath=null;
  function pendingDraft(){
    if(!root||renderedState?.phase!=='question')return null;
    const current=getState();
    if(current!==renderedState&&JSON.stringify(current)!==JSON.stringify(renderedState))return null;
    const raw=readFields(root,M.activePart(renderedState));
    return JSON.stringify(raw)===JSON.stringify(renderedState.draft)?null:M.saveMultipartDraft(renderedState,raw);
  }
  function capture(){
    if(root)opened=new Set([...root.querySelectorAll('[data-mp-disclosure][open]')].map(el=>el.dataset.mpDisclosure));
    dispose();dispose=()=>{};root=null;renderedState=null;lastMath=null;
  }
  function render(container){
    capture();root=container;
    const s=getState();renderedState=s;
    let active=true,frame=0,keyboard=null;
    const valid=M.validMultipart(s);
    const header='<div class="practice-head"><span class="eyebrow">Practice</span><span class="review-tag">Preview · Unscored</span>'+(valid?'<span class="course-session-count">'+Math.min(s.index+1,PARTS.length)+' / '+PARTS.length+'</span>':'')+btn('exit','Finish','ghost')+'</div>';
    const wrap=html=>'<div class="train-wrap multipart-practice">'+header+html+'</div>';
    if(!valid)root.innerHTML=wrap('<section class="panel"><h2>Exercise unavailable</h2><p>The saved record is not compatible. Original progress has not changed.</p></section>');
    else {
      const completed=s.results.slice(0,s.index);
      let body=statement(opened.has('statement'))+history(completed,opened);
      if(s.phase==='done')body+=report(s);
      else {
        const p=M.activePart(s),answering=s.phase==='question',manual=s.phase==='selfcheck';
        const past=s.results.slice(0,s.index);
        const critical=p.requires.includes('signs')&&M.establishedFacts(past,p).some(f=>f.id==='signs')?FACTS.signs.critical:null;
        const hasMath=p.fields.some(f=>f.type==='math');
        const input=answering?'<p class="mp-instruction">'+esc(p.instruction)+'</p><form id="mp-form" autocomplete="off">'+renderAnswerFields(p,s.draft,{bounds:PROBLEM.bounds,critical})+'<div class="mp-actions">'+(hasMath?'<button type="button" class="key-toggle" data-mp-action="keyboard" id="mp-keyboard" aria-expanded="false">Keyboard</button>':'')+'<button type="submit" class="btn primary" id="mp-check">Check</button></div></form><div class="mp-tools">'+btn('reveal','Show solution','ghost')+(hasMath?btn('selfcheck','Self-check','ghost'):'')+btn('skip','Skip','ghost')+'</div>':
          correction(p,manual?null:s.results.at(-1),s.draft,manual)+(manual?'<div class="mp-actions">'+btn('self-correct','My answer matches','primary')+btn('self-practice','I need more practice')+'</div>':'<div class="mp-actions">'+btn('continue','Continue','primary')+'</div>');
        body+='<section class="panel question mp-question" id="mp-current" data-mp-part="'+p.id+'"><div class="question-head"><span class="category-pill">Question '+number(p)+' of '+PARTS.length+'</span><span class="review-tag">'+esc(p.title)+'</span></div><h2 tabindex="-1" id="mp-heading">'+number(p)+'. '+esc(p.title)+'</h2>'+prompt(p)+factsDisplay(past,p)+input+'<p class="form-feedback" id="mp-notice" role="status" hidden></p></section>';
      }
      root.innerHTML=wrap(body);renderSubmittedMath(root);
      if(s.phase==='question')mountMathFields(root,()=>active,submit);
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
        const r=M.submitMultipart(s,readFields(root,M.activePart(s)));
        if(!r.valid){notice(r.error);if(r.field)root.querySelector('[data-mp-field="'+r.field+'"]')?.focus();return;}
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
          const next=configureKeyboard();if(next!==keyboard){keyboard?.removeEventListener('geometrychange',geometry);keyboard=next;keyboard?.addEventListener('geometrychange',geometry);}
          if(keyboard?.visible)keyboard.hide();
          else{
            const field=lastMath?.isConnected?lastMath:root.querySelector('math-field.mp-math');
            if(!field)return;
            lastMath=field;field.focus({preventScroll:true});
            const start=performance.now();cancelAnimationFrame(frame);
            const show=()=>{if(!active||!field.isConnected)return;if(document.activeElement===field)keyboard?.show();else if(performance.now()-start<1000)frame=requestAnimationFrame(show);};
            show();
          }
        }else if(action==='continue')persist(M.advanceMultipart(s),null,true);
        else if(action==='self-correct'||action==='self-practice')persist(M.finishMultipartSelfCheck(s,action==='self-correct'),'assisted');
        else if(s.phase==='question'){
          const raw=readFields(root,M.activePart(s));
          if(action==='reveal')persist(M.revealMultipart(s,raw),'assisted');
          else if(action==='skip')persist(M.skipMultipart(s,raw));
          else if(action==='selfcheck')persist(M.openMultipartSelfCheck(s,raw));
        }
      }catch(error){notice(error.message);}
    }
    function onInput(){notice('');}
    function eventField(e){return e.composedPath().find(el=>el instanceof HTMLElement&&el.matches('math-field.mp-math'));}
    function onFocus(e){const field=eventField(e);if(field)lastMath=field;}
    function onPointer(e){const field=eventField(e);if(field)lastMath=field;if(e.target.closest('#mp-keyboard'))e.preventDefault();}
    container.addEventListener('click',onClick);container.addEventListener('submit',onSubmit);container.addEventListener('input',onInput);container.addEventListener('focusin',onFocus,true);container.addEventListener('pointerdown',onPointer,true);
    dispose=()=>{active=false;cancelAnimationFrame(frame);keyboard?.removeEventListener('geometrychange',geometry);container.removeEventListener('click',onClick);container.removeEventListener('submit',onSubmit);container.removeEventListener('input',onInput);container.removeEventListener('focusin',onFocus,true);container.removeEventListener('pointerdown',onPointer,true);};
  }
  return {render,capture,pendingDraft};
}
