import {assessmentFeedback,feedbackAttributes,renderFeedbackLabel} from './assessment-feedback.js';
import { math } from './math.js';
import {createMathEntry,setEditorLatex,expressionEditorLatex} from './math-entry.js';
import { createSketchSurface } from './reasoning/sketch-editor.mjs';
import { courseResponseExpectation,renderResponseExpectation } from './response-expectations.js';
import { writtenAnswerControl,mountWrittenFields } from './multipart-fields.js';
import {moveKeyboard} from './reasoning/editor-toolbar.mjs';
import * as standardModel from './adaptive-lesson-model.js';
const {independentEvidence}=standardModel;
const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tex = (v,displayMode=false) => window.katex.renderToString(v,{displayMode,throwOnError:true,trust:false,output:'mathml'});
const btn = (a,t,style='secondary',disabled=false) => '<button type="button" class="btn '+style+'" data-lesson="'+a+'"'+(disabled?' disabled':'')+'>'+t+'</button>';
const steps = list => '<div class="figure-solution lesson-steps">'+list.map(s=>'<div class="figure-solution-step">'+tex(s,true)+'</div>').join('')+'</div>';
function courseFigure(q,corrected){
  const id=q.figure?.purpose==='graph-reading'?q.figure.id:corrected?q.sketch?.figureId:null;
  if(!id||!/^(reading|sketch)-[a-z-]+$/.test(id))return '';
  const phase=corrected?'correction':'question',alt=q.figure?.alt||'A worked reference graph for comparison with your sketch.';
  return '<figure class="math-figure course-reading-figure" data-course-figure="'+esc(id)+'"><img class="figure-light" width="420" height="240" alt="'+esc(alt)+'" src="./assets/figures/'+id+'-'+phase+'-light.svg"><img class="figure-dark" width="420" height="240" alt="'+esc(alt)+'" src="./assets/figures/'+id+'-'+phase+'-dark.svg"></figure>';
}
function setCorrectionFigure(q){
  if(q.inputType!=='real-set'||!/^s[45]-[a-z0-9-]+$/.test(q.id))return '';
  const src='./assets/figures/set-'+q.id+'-correction-';
  return '<figure class="math-figure set-correction-figure" data-set-figure="'+esc(q.id)+'"><img class="figure-light" width="420" height="112" alt="Correct set on a number line: '+esc(q.answer)+'. Open circles exclude endpoints; filled circles include endpoints." src="'+src+'light.svg"><img class="figure-dark" width="420" height="112" alt="Correct set on a number line: '+esc(q.answer)+'. Open circles exclude endpoints; filled circles include endpoints." src="'+src+'dark.svg"></figure>';
}
function workedCorrection(q){
  const figure=q.inputType==='real-set'?setCorrectionFigure(q):q.sketch?courseFigure(q,true):'';
  return figure?'<div class="figure-correction-grid">'+steps(q.steps)+figure+'</div>':steps(q.steps);
}
function feedbackLabel(o) {
  if(o.grading==='skip')return 'Not assessed';
  if(o.grading==='manual')return o.outcome==='self-correct'?'Self-checked: matches':'Self-checked: more practice';
  if(o.grading==='reveal')return 'Solution revealed';
  if(o.outcome==='wrong')return 'Needs correction';
  return independentEvidence(o)?'Correct, independently':'Correct with help';
}
function summary(s,course=false) {
  const count=fn=>s.observations.filter(fn).length;
  return '<dl class="lesson-summary">'+[
    ['Independent practice',count(o=>o.activity==='solve'&&!o.delayed&&independentEvidence(o))],
    ['Recall',count(o=>o.activity==='recall'&&independentEvidence(o))],
    ['Method choice',count(o=>o.activity==='method'&&independentEvidence(o))],
    ['Delayed independent',count(o=>o.delayed&&independentEvidence(o))],
    ['Correct with help',count(o=>o.grading==='automatic'&&o.outcome==='correct'&&!independentEvidence(o))],
    ['Incorrect',count(o=>o.grading==='automatic'&&o.outcome==='wrong')],
    ['Solution revealed',count(o=>o.grading==='reveal')],
    ['Self-checked',count(o=>o.grading==='manual')],
    ...(course?[['Diagnostic passed',count(o=>o.activity==='diagnostic'&&independentEvidence(o))],['Not assessed',count(o=>o.grading==='skip')]]:[])
  ].map(([label,n])=>'<div><dt>'+label+'</dt><dd>'+n+'</dd></div>').join('')+'</dl>';
}
export function createAdaptiveLesson({getState,save,configureKeyboard,onExit,playSound,model=standardModel}) {
  const {LESSON_ITEMS,validLesson,newLesson,submitLesson,revealLesson,openSelfCheck,finishSelfCheck,advanceLesson,startDelayed,skipLesson}=model;
  const course=typeof skipLesson==='function';
  let root=null,currentId=null,dispose=()=>{},draftCache=new Map(),renderedState=null,applySavedDraft=()=>false,sketchSurface=null,readMathEntry=null;
  function raw(){
    if(sketchSurface)return sketchSurface.getValue();
    if(readMathEntry)return readMathEntry();
    const choice=root?.querySelector('input[name="lesson-choice"]:checked'), field=root?.querySelector('#lesson-answer');
    return choice?.value??field?.getValue?.('latex')??(field?.hasAttribute('data-written-value')?JSON.parse(field.dataset.writtenValue):field?.value)??'';
  }
  function pendingDraft(){
    if(!root||!currentId||renderedState?.phase!=='question'||!validLesson(renderedState))return null;
    const current=getState();
    if(current!==renderedState&&JSON.stringify(current)!==JSON.stringify(renderedState))return null;
    const value=raw();
    if(value===renderedState.draft)return null;
    const next={...renderedState,draft:value};
    if(!validLesson(next))throw Error('Shorten the answer before leaving this question.');
    return next;
  }
  function capture(){
    if(root&&currentId&&renderedState?.phase==='question')draftCache.set(currentId,{state:renderedState,value:raw()});
    dispose();dispose=()=>{};root=null;currentId=null;renderedState=null;applySavedDraft=()=>false;readMathEntry=null;
  }
  function render(container){
    capture();root=container;
    let s=getState();renderedState=s;
    applySavedDraft=next=>{
      if(s?.phase!=='question'||next?.phase!=='question'||!validLesson(s)||!validLesson(next))return false;
      const context=value=>{const copy={...value};delete copy.draft;return JSON.stringify(copy);};
      if(context(s)!==context(next))return false;
      s=next;renderedState=next;return true;
    };
    let active=true,focusFrame=0,timer=null,writtenFields=null,lastWrittenMath=null;
    const title='<div class="practice-head"><span class="eyebrow">Practice</span><span class="review-tag">Practice · Unscored</span>'+(course&&s?.queue?'<span class="course-session-count">'+Math.min(s.index+1,s.queue.length)+' / '+s.queue.length+'</span>':'')+btn('exit','Save and leave','ghost')+'</div>';
    const wrap=html=>'<div class="train-wrap adaptive-lesson">'+title+html+'</div>';
    const notice=message=>{const el=root?.querySelector('#lesson-notice');if(el){el.textContent=message;el.hidden=!message;}};
    const persist=(next,sound)=>{if(active)save(next,()=>{if(sound)playSound(sound);});};
    if(!s){
      draftCache.clear();
      root.innerHTML=wrap(course?'<section class="panel"><h2>No active course session</h2><p>Choose an activity from Practice.</p></section>':'<section class="panel question lesson-intro"><h1>From signs to derivatives</h1><p>Practise negative distribution, then use it to differentiate a quotient.</p><div class="lesson-start-actions">'+btn('start','Start practice','primary')+'</div><p class="muted">Answers are recorded separately from algebra wins and rewards. A later check uses new exercises.</p></section>');
    }else if(!validLesson(s)){
      root.innerHTML=wrap('<section class="panel"><h2>Lesson record unavailable</h2><p>This record is not compatible with this version. Your original algebra progress has not changed.</p></section>');
    }else if(s.phase==='waiting'||s.phase==='done'){
      root.innerHTML=wrap('<section class="panel lesson-intro"><h1>'+(s.phase==='waiting'?'Practice complete for now':course?'Session complete':'Delayed review complete')+'</h1><p>'+(s.phase==='waiting'?'Practise another topic or take a break. Two fresh questions will be available later.':'Here is what you practised in this session.')+'</p>'+summary(s,course)+(s.phase==='waiting'?'<p id="lesson-due" role="status"></p>'+btn('delayed','Start delayed review','primary',Date.now()<s.dueAt):'')+'<p class="muted">This practice does not add XP.</p></section>');
      if(s.phase==='waiting'){
        const refresh=()=>{if(!active)return;const remaining=s.dueAt-Date.now();root.querySelector('#lesson-due').textContent=remaining>0?'Fresh review available in '+Math.ceil(remaining/60000)+' min.':'Your fresh review is ready.';root.querySelector('[data-lesson="delayed"]').disabled=remaining>0;};
        refresh();timer=setInterval(refresh,1000);
      }
    }else{
      const q=LESSON_ITEMS[s.queue[s.index]], answering=s.phase==='question';
      const expectation=courseResponseExpectation(q),checkLabel=expectation?.checkLabel||'Check answer';
      const structuredMath=['real-set','manual-expression'].includes(q.inputType);
      currentId=q.id;
      const cached=draftCache.get(q.id);
      const draft=answering&&cached?.state===s?cached.value:s.draft;
      const o=s.phase==='feedback'?s.observations.at(-1):null;
      const shown=answering&&q.rule&&s.visible?'<aside class="lesson-help" aria-label="Learning support"><h3>Rule</h3><p>'+esc(q.rule.text)+'</p>'+steps([q.rule.math])+(s.visible===2?'<h3 class="lesson-example-title">Example</h3>'+steps(q.rule.example):'')+'</aside>':'';
      let input;
      if(q.inputType==='manual-sketch'){
        input=(answering?'':'<div class="eyebrow">Your submitted sketch</div>')+'<div id="lesson-sketch"></div>'+(answering?'<div class="practice-actions"><button type="submit" class="btn primary" id="lesson-check">'+checkLabel+'</button></div>':'');
      }else if(answering&&q.options){
        input='<fieldset class="lesson-choices"><legend class="visually-hidden">Choose an answer</legend>'+q.options.map(([key,label])=>'<label><input type="radio" name="lesson-choice" value="'+esc(key)+'"'+(draft===key?' checked':'')+'><span>'+esc(label)+'</span></label>').join('')+'</fieldset><div class="practice-actions"><button type="submit" class="btn primary" id="lesson-check">'+checkLabel+'</button></div>';
      }else if(answering&&q.inputType==='manual-written'){
        input=writtenAnswerControl(draft,{attributes:'id="lesson-answer" aria-label="Your written answer" aria-describedby="lesson-expectation lesson-notice"',format:expectation?.kind==='calculation'?'calculations':'justification'})+'<div class="practice-actions"><button type="button" class="key-toggle" id="lesson-keyboard" data-lesson="keyboard" aria-expanded="false">Keyboard</button><button class="btn primary" type="submit" id="lesson-check">'+checkLabel+'</button></div>';
      }else if(answering&&structuredMath){
        const notation=q.inputType==='real-set'?'<details class="lesson-notation"><summary>Set notation</summary><p>Use interval brackets, braces, union, infinity, the real numbers or the empty set. French interval notation and fractions are supported.</p></details>':'';
        input=notation+'<div class="lesson-answer-row"><input id="lesson-answer" class="answer-field lesson-set-input" aria-label="Your mathematical answer" aria-describedby="lesson-expectation lesson-notice" autocomplete="off" spellcheck="false"><button class="btn primary" type="submit" id="lesson-check">'+checkLabel+'</button></div><div class="editor-tools lesson-editor-tools"><button type="button" class="key-toggle" id="lesson-keyboard" data-lesson="keyboard" aria-expanded="false">Keyboard</button></div>';
      }else if(answering){
        input='<div class="lesson-answer-row"><input id="lesson-answer" class="answer-field"  aria-label="Your answer" aria-describedby="lesson-expectation lesson-notice" autocomplete="off" spellcheck="false" maxlength="220"><button class="btn primary" type="submit" id="lesson-check">'+checkLabel+'</button></div><div class="editor-tools lesson-editor-tools"><button type="button" class="key-toggle" id="lesson-keyboard" data-lesson="keyboard" aria-expanded="false">Keyboard</button></div>';
      }else{
        const label=q.options?.find(([key])=>key===draft)?.[1]??draft;
        input='<div class="lesson-submitted"><span class="eyebrow">Your answer</span>'+(q.inputType==='manual-written'?writtenAnswerControl(draft,{readOnly:true}):q.options||!draft?'<p>'+esc(label||'No answer submitted')+'</p>':'<div id="lesson-submitted-math"></div>')+'</div>';
      }
      const visual=assessmentFeedback({status:o?.grading==='automatic'?(o.outcome==='correct'?'correct':'incorrect'):o?.grading==='reveal'?'revealed':o?.grading==='skip'?'skipped':'review',assisted:o?!independentEvidence(o):false});
      const feedback=o?.grading==='skip'?'<section class="feedback assisted"'+feedbackAttributes(visual)+' id="lesson-feedback" aria-live="polite"><h3>'+renderFeedbackLabel(visual,'Not assessed')+'</h3><p>This question was skipped. You can return to this topic later.</p>'+'<div class="practice-actions">'+btn('continue','Continue','primary')+'</div></section>':!answering?'<section class="feedback '+(o&&independentEvidence(o)?'correct':o?.outcome==='wrong'?'wrong':'assisted')+'"'+feedbackAttributes(visual)+' id="lesson-feedback" aria-live="polite"><h3>'+renderFeedbackLabel(visual,o?feedbackLabel(o):'Compare your answer')+'</h3><p>'+esc(q.explanation)+'</p>'+workedCorrection(q)+(s.phase==='selfcheck'?'<p>Does your answer match the result, reasoning required, and domain?</p><div class="practice-actions">'+btn('self-practice','I need more practice')+btn('self-correct','My answer matches','primary')+'</div>':'<p class="muted">'+(q.activity==='diagnostic'?'This starting question helps choose your next practice.':o?.maxSupport?'You used help on this attempt. Try a fresh question when you are ready.':'A fresh question later will help you check what you remember.')+'</p>'+'<div class="practice-actions">'+btn('continue','Continue','primary')+'</div>')+'</section>':'';
      const tools=answering?'<div class="lesson-extra">'+btn('reveal','Show solution','ghost')+(!q.options&&!['manual-written','manual-expression','manual-sketch'].includes(q.inputType)?btn('selfcheck','Compare my answer','ghost'):'')+(course?btn('skip','Skip','ghost'):'')+'</div>':'';
      root.innerHTML=wrap('<section class="panel question" data-lesson-item="'+q.id+'"><div class="question-head"><span class="category-pill">'+esc(course&&q.placement?'Starting check':q.title)+'</span><span class="review-tag">'+(q.delayed?'Review without hints':q.activity==='diagnostic'?(q.placement?'Try without hints':'Starting check'):q.activity==='recall'?'Recall':q.activity==='method'?'Method choice':'Practice')+'</span></div><div class="lesson-given given">'+tex(q.given,true)+'</div>'+(q.figure?courseFigure(q,!answering):'')+'<p id="lesson-prompt" class="figure-instruction">'+esc(q.prompt)+'</p>'+(answering?renderResponseExpectation(expectation,{id:'lesson-expectation'}):'')+shown+'<form id="lesson-form" autocomplete="off">'+input+'</form>'+tools+'<p id="lesson-notice" class="form-feedback" role="status" hidden></p>'+feedback+'</section>');
      moveKeyboard(root,null,'#lesson-keyboard');
      if(q.inputType==='manual-written'){
        writtenFields=mountWrittenFields(root,()=>active,field=>{lastWrittenMath=field;});
      }else if(q.inputType==='manual-sketch'){
        const target=root.querySelector('#lesson-sketch');
        sketchSurface=createSketchSurface(target,{initial:draft,viewport:q.sketch.viewport,readOnly:!answering,onChange:()=>{notice('');target.dispatchEvent(new Event('input',{bubbles:true}));}});
      }else if(answering&&!q.options){
        const fallback=root.querySelector('#lesson-answer');fallback.value=draft;fallback.focus({preventScroll:true});
        customElements.whenDefined('math-field').then(()=>{
          if(!active)return;
          const old=root?.querySelector('#lesson-answer');if(!old||old.tagName==='MATH-FIELD')return;
          const field=document.createElement('math-field');field.id='lesson-answer';field.className='answer-field';field.setAttribute('aria-label','Your answer');field.setAttribute('aria-describedby','lesson-prompt lesson-expectation lesson-notice');field.placeholder='';field.mathVirtualKeyboardPolicy='manual';field.setAttribute('math-virtual-keyboard-policy','manual');field.smartMode=false;if(q.inputType==='real-set')field.smartFence=false;
          field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();submit();}},true);
          field.addEventListener('beforeinput',e=>{if(e.inputType==='insertLineBreak'||e.data==='insertLineBreak'){e.preventDefault();submit();}});
          const focused=document.activeElement===old;
          field.addEventListener('mount',()=>{if(active&&focused)requestAnimationFrame(()=>{if(active&&field.isConnected){field.blur();field.focus({preventScroll:true});}});},{once:true});
          old.replaceWith(field);
          readMathEntry=createMathEntry(field,old.value,q.inputType);
        });
      }
      if(!answering&&draft&&!q.options&&q.inputType!=='manual-written'&&q.inputType!=='manual-sketch'){
        const target=root.querySelector('#lesson-submitted-math');
        if(target&&structuredMath){
          try{target.innerHTML=tex(q.inputType==='real-set'?setEditorLatex(draft):expressionEditorLatex(draft));}
          catch{target.textContent=draft;}
        }else target?.append(math(draft));
      }
    }
    let keyboard=configureKeyboard();
    const geometry=()=>{
      if(!active)return;const toggle=root.querySelector('#lesson-keyboard');if(!toggle)return;
      const visible=Boolean(keyboard?.visible);toggle.setAttribute('aria-expanded',String(visible));
      if(visible)requestAnimationFrame(()=>{if(!active)return;const form=lastWrittenMath?.isConnected?lastWrittenMath:root.querySelector('#lesson-form');if(form&&keyboard.boundingRect?.height>0){const excess=form.getBoundingClientRect().bottom-keyboard.boundingRect.top+16;if(excess>0)window.scrollBy({top:excess,behavior:'instant'});}});
    };
    function submit(){
      if(!active||s?.phase!=='question')return;
      let result;try{result=submitLesson(s,raw());}catch(error){notice(error.message);return;}
      if(!result.valid){notice(result.error);root.querySelector('#lesson-answer')?.focus({preventScroll:true});return;}
      persist(result.state,result.manual?null:result.correct?(s.maxSupport?'assisted':'correct'):'mistake');
    }
    function onSubmit(e){if(e.target.id!=='lesson-form')return;e.preventDefault();submit();}
    function onClick(e){
      const action=e.target.closest('[data-lesson]')?.dataset.lesson;
      if(!action||!active)return;
      try{
        if(action==='exit'){const next=pendingDraft();if(next)save(next,onExit);else onExit();return;}
        if(action==='start'){if(!s&&newLesson)persist(newLesson());return;}
        if(!validLesson(s))return;
        if(action==='keyboard'){
          const current=configureKeyboard(({ 'manual-written':'reasoning','real-set':'set' })[LESSON_ITEMS[s.queue[s.index]]?.inputType]);
          if(current!==keyboard){keyboard?.removeEventListener('geometrychange',geometry);keyboard=current;keyboard?.addEventListener('geometrychange',geometry);}
          if(keyboard?.visible)keyboard.hide();
          else{if(!root.querySelector('#lesson-answer math-field')&&LESSON_ITEMS[s.queue[s.index]]?.inputType==='manual-written')root.querySelector('[data-written-action=calculations]')?.click();const field=lastWrittenMath?.isConnected?lastWrittenMath:root.querySelector('#lesson-answer math-field')??root.querySelector('math-field#lesson-answer');if(!field)return;field.focus({preventScroll:true});const start=performance.now();cancelAnimationFrame(focusFrame);const show=()=>{if(!active||!field?.isConnected)return;if(document.activeElement===field)keyboard?.show();else if(performance.now()-start<1000)focusFrame=requestAnimationFrame(show);};show();}
        }else if(action==='reveal')persist(revealLesson(s,raw()),'assisted');
        else if(action==='skip'&&skipLesson)persist(skipLesson(s,raw()));
        else if(action==='selfcheck')persist(openSelfCheck(s,raw()));
        else if(action==='self-correct'||action==='self-practice')persist(finishSelfCheck(s,action==='self-correct'),'assisted');
        else if(action==='continue')persist(advanceLesson(s));
        else if(action==='delayed')persist(startDelayed(s));
      }catch(error){notice(error.message);}
    }
    function onInput(){notice('');}
    function onPointerDown(e){if(e.target.closest('#lesson-keyboard'))e.preventDefault();}
    container.addEventListener('pointerdown',onPointerDown);
    container.addEventListener('click',onClick);container.addEventListener('submit',onSubmit);container.addEventListener('input',onInput);keyboard?.addEventListener('geometrychange',geometry);
    dispose=()=>{active=false;writtenFields?.dispose();sketchSurface?.dispose();sketchSurface=null;cancelAnimationFrame(focusFrame);if(timer!==null)clearInterval(timer);container.removeEventListener('pointerdown',onPointerDown);container.removeEventListener('click',onClick);container.removeEventListener('submit',onSubmit);container.removeEventListener('input',onInput);keyboard?.removeEventListener('geometrychange',geometry);};
  }
  return {render,capture,pendingDraft,acceptSavedDraft:next=>applySavedDraft(next)};
}
