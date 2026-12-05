import { math } from './math.js';
import { LESSON_ITEMS, validLesson, newLesson, setLessonSupport, submitLesson, revealLesson, openSelfCheck, finishSelfCheck, advanceLesson, startDelayed, independentEvidence } from './adaptive-lesson-model.js';
const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tex = (v,displayMode=false) => window.katex.renderToString(v,{displayMode,throwOnError:true,trust:false,output:'mathml'});
const btn = (a,t,style='secondary',disabled=false) => '<button type="button" class="btn '+style+'" data-lesson="'+a+'"'+(disabled?' disabled':'')+'>'+t+'</button>';
const steps = list => '<div class="figure-solution lesson-steps">'+list.map(s=>'<div class="figure-solution-step">'+tex(s,true)+'</div>').join('')+'</div>';
function feedbackLabel(o) {
  if(o.grading==='manual')return o.outcome==='self-correct'?'Self-checked: matches':'Self-checked: more practice';
  if(o.grading==='reveal')return 'Solution revealed';
  if(o.outcome==='wrong')return 'Let’s work it through';
  return independentEvidence(o)?'Correct, independently':'Correct with help';
}
function summary(s) {
  const count=fn=>s.observations.filter(fn).length;
  return '<dl class="lesson-summary">'+[
    ['Independent practice',count(o=>o.activity==='solve'&&!o.delayed&&independentEvidence(o))],
    ['Recall',count(o=>o.activity==='recall'&&independentEvidence(o))],
    ['Method choice',count(o=>o.activity==='method'&&independentEvidence(o))],
    ['Delayed independent',count(o=>o.delayed&&independentEvidence(o))],
    ['Correct with help',count(o=>o.grading==='automatic'&&o.outcome==='correct'&&!independentEvidence(o))],
    ['Incorrect',count(o=>o.grading==='automatic'&&o.outcome==='wrong')],
    ['Solution revealed',count(o=>o.grading==='reveal')],
    ['Self-checked',count(o=>o.grading==='manual')]
  ].map(([label,n])=>'<div><dt>'+label+'</dt><dd>'+n+'</dd></div>').join('')+'</dl>';
}
export function createAdaptiveLesson({getState,save,configureKeyboard,onExit,playSound}) {
  let root=null,currentId=null,dispose=()=>{},draftCache=new Map(),renderedState=null;
  function raw(){
    const choice=root?.querySelector('input[name="lesson-choice"]:checked'), field=root?.querySelector('#lesson-answer');
    return choice?.value??field?.getValue?.('latex')??field?.value??'';
  }
  function capture(){
    if(root&&currentId&&renderedState?.phase==='question')draftCache.set(currentId,{state:renderedState,value:raw()});
    dispose();dispose=()=>{};root=null;currentId=null;renderedState=null;
  }
  function render(container){
    capture();root=container;
    const s=getState();renderedState=s;
    let active=true,focusFrame=0,timer=null;
    const title='<div class="practice-head"><span class="eyebrow">Adaptive lesson</span><span class="review-tag">Preview · Unscored</span>'+btn('exit','Algebra practice','ghost')+'</div>';
    const wrap=html=>'<div class="train-wrap adaptive-lesson">'+title+html+'</div>';
    const notice=message=>{const el=root?.querySelector('#lesson-notice');if(el){el.textContent=message;el.hidden=!message;}};
    const persist=(next,sound)=>{if(active)save(next,()=>{if(sound)playSound(sound);});};
    if(!s){
      draftCache.clear();
      root.innerHTML=wrap('<section class="panel question lesson-intro"><h1>From signs to derivatives</h1><p>Practise negative distribution, then use it to differentiate a quotient. Try a short example first, or start without help.</p><div class="lesson-start-actions">'+btn('guided','Start with an example','primary')+btn('independent','Start independently')+'</div><p class="muted">Answers are recorded separately from algebra wins and rewards. A later check uses new exercises.</p></section>');
    }else if(!validLesson(s)){
      root.innerHTML=wrap('<section class="panel"><h2>Lesson record unavailable</h2><p>This record is not compatible with this preview. Your original algebra progress has not changed.</p></section>');
    }else if(s.phase==='waiting'||s.phase==='done'){
      root.innerHTML=wrap('<section class="panel lesson-intro"><h1>'+(s.phase==='waiting'?'Practice complete for now':'Delayed review complete')+'</h1><p>'+(s.phase==='waiting'?'Practise another topic or take a break. Two fresh questions will be available later.':'These observations describe this lesson, not a mastery score.')+'</p>'+summary(s)+(s.phase==='waiting'?'<p id="lesson-due" role="status"></p>'+btn('delayed','Start delayed review','primary',Date.now()<s.dueAt):'')+'<p class="muted">No XP or legacy mastery is awarded.</p></section>');
      if(s.phase==='waiting'){
        const refresh=()=>{if(!active)return;const remaining=s.dueAt-Date.now();root.querySelector('#lesson-due').textContent=remaining>0?'Fresh review available in '+Math.ceil(remaining/60000)+' min.':'Your fresh review is ready.';root.querySelector('[data-lesson="delayed"]').disabled=remaining>0;};
        refresh();timer=setInterval(refresh,1000);
      }
    }else{
      const q=LESSON_ITEMS[s.queue[s.index]], answering=s.phase==='question';
      currentId=q.id;
      const cached=draftCache.get(q.id);
      const draft=answering&&cached?.state===s?cached.value:s.draft;
      const o=s.phase==='feedback'?s.observations.at(-1):null;
      const support=answering&&q.rule?'<div class="lesson-support-controls" aria-label="Optional help">'+btn('rule','Rule',s.visible===1?'primary':'secondary')+btn('example','Example',s.visible===2?'primary':'secondary')+btn('hide','Hide help','ghost',s.visible===0)+'</div>':'';
      const shown=answering&&q.rule&&s.visible?'<aside class="lesson-help"><h3>'+(s.visible===2?'Worked example':'Rule')+'</h3><p>'+esc(q.rule.text)+'</p>'+steps([q.rule.math])+(s.visible===2?'<p>Different example:</p>'+steps(q.rule.example):'')+'</aside>':'';
      let input;
      if(answering&&q.options){
        input='<fieldset class="lesson-choices"><legend class="visually-hidden">Choose one rule</legend>'+q.options.map(([key,label])=>'<label><input type="radio" name="lesson-choice" value="'+key+'"'+(draft===key?' checked':'')+'><span>'+label+'</span></label>').join('')+'</fieldset><button type="submit" class="btn primary" id="lesson-check">Check</button>';
      }else if(answering){
        input='<div class="lesson-answer-row"><input id="lesson-answer" class="answer-field" placeholder="Answer" aria-label="Your answer" autocomplete="off" spellcheck="false" maxlength="220"><button class="btn primary" type="submit" id="lesson-check">Check</button></div><div class="editor-tools lesson-editor-tools"><button type="button" class="key-toggle" id="lesson-keyboard" data-lesson="keyboard" aria-expanded="false">Keyboard</button></div>';
      }else{
        const label=q.options?.find(([key])=>key===draft)?.[1]??draft;
        input='<div class="lesson-submitted"><span class="eyebrow">Your answer</span>'+(q.options||!draft?'<p>'+esc(label||'No answer submitted')+'</p>':'<div id="lesson-submitted-math"></div>')+'</div>';
      }
      const feedback=!answering?'<section class="feedback '+(o&&independentEvidence(o)?'correct':o?.outcome==='wrong'?'wrong':'assisted')+'" id="lesson-feedback" aria-live="polite"><h3>'+(o?feedbackLabel(o):'Compare your answer')+'</h3><p>'+esc(q.explanation)+'</p>'+steps(q.steps)+(s.phase==='selfcheck'?'<p>Does your answer match the result, reasoning required, and domain?</p><div class="lesson-start-actions">'+btn('self-correct','My answer matches','primary')+btn('self-practice','I need more practice')+'</div>':'<p class="muted">'+(q.activity==='diagnostic'?'This probe is evidence about one prerequisite, not a diagnosis of every error.':o?.maxSupport?'Help was viewed or the solution was supplied. This is not independent evidence.':'This is one observation, not a mastery claim.')+'</p>'+btn('continue','Continue','primary'))+'</section>':'';
      const tools=answering?'<div class="lesson-extra">'+btn('reveal','Show solution','ghost')+(!q.options?btn('selfcheck','Self-check','ghost'):'')+'</div>':'';
      root.innerHTML=wrap('<section class="panel question" data-lesson-item="'+q.id+'"><div class="question-head"><span class="category-pill">'+esc(q.title)+'</span><span class="review-tag">'+(q.delayed?'Fresh delayed check':q.activity==='diagnostic'?'Prerequisite probe':q.activity==='recall'?'Recall':q.activity==='method'?'Method choice':'Practice')+'</span></div><div class="lesson-given given">'+tex(q.given,true)+'</div><p id="lesson-prompt" class="figure-instruction">'+esc(q.prompt)+'</p>'+support+shown+'<form id="lesson-form" autocomplete="off">'+input+'</form>'+tools+'<p id="lesson-notice" class="form-feedback" role="status" hidden></p>'+feedback+'</section>');
      if(answering&&!q.options){
        const fallback=root.querySelector('#lesson-answer');fallback.value=draft;fallback.focus({preventScroll:true});
        customElements.whenDefined('math-field').then(()=>{
          if(!active)return;
          const old=root?.querySelector('#lesson-answer');if(!old||old.tagName==='MATH-FIELD')return;
          const field=document.createElement('math-field');field.id='lesson-answer';field.className='answer-field';field.setAttribute('aria-label','Your answer');field.setAttribute('aria-describedby','lesson-prompt lesson-notice');field.mathVirtualKeyboardPolicy='manual';field.setAttribute('math-virtual-keyboard-policy','manual');field.value=old.value;
          field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();submit();}},true);
          field.addEventListener('beforeinput',e=>{if(e.inputType==='insertLineBreak'||e.data==='insertLineBreak'){e.preventDefault();submit();}});
          const focused=document.activeElement===old;
          field.addEventListener('mount',()=>{if(active&&focused)requestAnimationFrame(()=>{if(active&&field.isConnected){field.blur();field.focus({preventScroll:true});}});},{once:true});
          old.replaceWith(field);
        });
      }
      if(!answering&&draft&&!q.options){
        root.querySelector('#lesson-submitted-math').append(math(draft));
      }
    }
    let keyboard=configureKeyboard();
    const geometry=()=>{
      if(!active)return;const toggle=root.querySelector('#lesson-keyboard');if(!toggle)return;
      const visible=Boolean(keyboard?.visible);toggle.setAttribute('aria-expanded',String(visible));
      if(visible)requestAnimationFrame(()=>{if(!active)return;const form=root.querySelector('#lesson-form');if(form&&keyboard.boundingRect?.height>0){const excess=form.getBoundingClientRect().bottom-keyboard.boundingRect.top+16;if(excess>0)window.scrollBy({top:excess,behavior:'instant'});}});
    };
    function submit(){
      if(!active||s?.phase!=='question')return;
      const result=submitLesson(s,raw());
      if(!result.valid){notice(result.error);root.querySelector('#lesson-answer')?.focus({preventScroll:true});return;}
      persist(result.state,result.correct?(s.maxSupport?'assisted':'correct'):'mistake');
    }
    function onSubmit(e){if(e.target.id!=='lesson-form')return;e.preventDefault();submit();}
    function onClick(e){
      const action=e.target.closest('[data-lesson]')?.dataset.lesson;
      if(!action||!active)return;
      try{
        if(action==='exit'){capture();onExit();return;}
        if(action==='guided'||action==='independent'){if(!s)persist(newLesson(action));return;}
        if(!validLesson(s))return;
        if(action==='keyboard'){
          const current=configureKeyboard();
          if(current!==keyboard){keyboard?.removeEventListener('geometrychange',geometry);keyboard=current;keyboard?.addEventListener('geometrychange',geometry);}
          if(keyboard?.visible)keyboard.hide();
          else{const field=root.querySelector('#lesson-answer');field?.focus({preventScroll:true});const start=performance.now();cancelAnimationFrame(focusFrame);const show=()=>{if(!active||!field?.isConnected)return;if(document.activeElement===field)keyboard?.show();else if(performance.now()-start<1000)focusFrame=requestAnimationFrame(show);};show();}
        }else if(['rule','example','hide'].includes(action))persist(setLessonSupport(s,{rule:1,example:2,hide:0}[action],raw()));
        else if(action==='reveal')persist(revealLesson(s,raw()),'assisted');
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
    dispose=()=>{active=false;cancelAnimationFrame(focusFrame);if(timer!==null)clearInterval(timer);container.removeEventListener('pointerdown',onPointerDown);container.removeEventListener('click',onClick);container.removeEventListener('submit',onSubmit);container.removeEventListener('input',onInput);keyboard?.removeEventListener('geometrychange',geometry);};
  }
  return {render,capture};
}
