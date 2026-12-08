// A whole written answer: wrapping prose and optional reusable MathLive working.
// The owning course/exam view retains grading, disclosure and persistence.
import {createReasoningSurface} from './reasoning-surface.mjs';
import {iconControl,writingHelp,moveKeyboard} from './editor-toolbar.mjs';
import {decodeWrittenAnswer,encodeWrittenAnswer,hasWrittenRows as hasRows} from './written-answer-codec.mjs';

let instance=0;
const make=(tag,className,text)=>{
  const element=document.createElement(tag);if(className)element.className=className;
  if(text!==undefined)element.textContent=text;return element;
};

export function createWrittenAnswerSurface(container,{
  raw='',readOnly=false,format='justification',onFocus=()=>{},onChange=()=>{},keyboardRoot=null,keyboardSelector=''
}={}){
  if(typeof raw!=='string')throw new TypeError('A written answer must be a string.');
  const decoded=decodeWrittenAnswer(raw),prefix='written-'+(++instance)+'-';
  const description=container.getAttribute('aria-describedby')||'';
  const initialProse=decoded.format==='document'?decoded.prose:decoded.text;
  const initialRows=decoded.format==='document'?decoded.rows:[];
  const legacyText=decoded.format==='text'&&raw.length>0;
  let disposed=false,dirty=false,mounting=false,mathSurface=null,resizeObserver=null;
  let mathShown=hasRows(initialRows)||(format==='calculations'&&!legacyText);
  let proseShown=initialProse.length>0||format!=='calculations'||!mathShown;
  container.classList.add('written-answer');
  container.classList.toggle('written-review',readOnly);
  container.dataset.writtenAnswer=format==='calculations'?'calculations':'justification';
  container.replaceChildren();
  const proseBlock=make('div','written-prose-block'),mathBlock=make('div','written-math-block');
  const mathHost=make('div','written-math');mathHost.id=prefix+'math';
  if(description)mathHost.setAttribute('aria-describedby',description);
  const proseLabel=make('label','written-block-label','Your explanation');
  const mathLabel=make('div','written-block-label','Calculations');
  const prose=make('textarea','written-prose');prose.id=prefix+'prose';
  prose.rows=5;prose.value=initialProse;prose.placeholder='';
  prose.autocomplete='off';prose.setAttribute('aria-label','Your explanation');
  proseLabel.htmlFor=prose.id;
  const controls=make('div','written-tools');
  const calculations=make('button','written-add','+ Calculations');
  calculations.type='button';calculations.dataset.writtenAction='calculations';
  calculations.setAttribute('aria-controls',mathHost.id);
  const explanation=make('button','written-add','Add explanation');
  explanation.type='button';explanation.dataset.writtenAction='explanation';
  explanation.setAttribute('aria-controls',prose.id);
  iconControl(calculations,'math','Add calculations');
  iconControl(explanation,'paragraph','Add paragraph');
  const help=writingHelp();
  controls.classList.add('editor-tools');
  controls.setAttribute('role','group');controls.setAttribute('aria-label','Writing tools');
  controls.append(calculations,explanation,help);
  const note=make('p','written-note',format==='calculations'
    ?'Use the writing area for your calculations. You can add an explanation when needed.'
    :'Write your explanation in words. Add calculations when you need mathematical symbols.');
  note.id=prefix+'note';note.classList.add('visually-hidden');prose.setAttribute('aria-describedby',[description,note.id].filter(Boolean).join(' '));
  const status=make('p','written-status');status.id=prefix+'status';status.hidden=true;
  status.setAttribute('role','status');

  function resizeProse(){
    if(disposed||readOnly||proseBlock.hidden)return;
    prose.style.height='auto';
    prose.style.height=Math.max(94,prose.scrollHeight+2)+'px';
  }
  function showStatus(message){
    if(status.textContent!==message)status.textContent=message;
    status.hidden=!message;container.dataset.valid=String(!message);
    prose.setAttribute('aria-invalid',String(Boolean(message)));
  }
  function getValue(){
    if(disposed)throw new Error('This answer editor is closed.');
    if(!dirty)return raw;
    return encodeWrittenAnswer({prose:prose.value,rows:mathSurface?.getValue()??initialRows});
  }
  function validate(){
    try{getValue();showStatus('');return true;}
    catch(error){showStatus(error.message);return false;}
  }
  function changed(){
    if(disposed||mounting||readOnly)return;
    dirty=true;resizeProse();validate();onChange();
    // Includes add/remove/clear actions, whose content changes do not otherwise
    // emit an input event from the reused editor's container.
    container.dispatchEvent(new Event('input',{bubbles:true}));
  }
  function mountMath(){
    if(mathSurface||!mathShown)return;
    mounting=true;
    try{
      mathSurface=createReasoningSurface(mathHost,{
        task:{kind:'manual'},initial:initialRows,prefix:prefix+'math-',
        readOnly,externalControls:true,writingOnly:true,heading:false,
        initialMode:'math',placeholder:'',
        onFocus,onDraft:changed
      });
    }finally{mounting=false;}
  }
  function updateVisibility(){
    proseBlock.hidden=!proseShown;
    mathBlock.hidden=!mathShown;
    calculations.hidden=mathShown;explanation.hidden=proseShown;
    controls.hidden=readOnly||(mathShown&&proseShown);
    calculations.setAttribute('aria-expanded',String(mathShown));
    explanation.setAttribute('aria-expanded',String(proseShown));
    mountMath();
    if(!readOnly){
      const workspace=mathHost.querySelector('.workspace'),toolbar=workspace?.querySelector('[data-role="editor-tools"]');
      if(toolbar){
        // Move nodes, never recreate the learner's input. Legacy paragraphs
        // remain editable and the exact existing codec remains unchanged.
        if(proseBlock.parentElement!==workspace){
          const editor=workspace.querySelector('[data-role="editor"]');
          if(format==='calculations')editor.after(proseBlock);else editor.before(proseBlock);
        }
        const disclosure=toolbar.querySelector('[data-role="writing-tips"]');
        toolbar.insertBefore(calculations,disclosure);
        toolbar.insertBefore(explanation,disclosure);
        controls.hidden=true;
        if(keyboardRoot&&keyboardSelector)moveKeyboard(keyboardRoot,toolbar,keyboardSelector);
      }else{
        controls.hidden=false;
        if(keyboardRoot&&keyboardSelector)moveKeyboard(keyboardRoot,controls,keyboardSelector);
      }
    }
    resizeProse();
  }

  if(readOnly){
    proseShown=initialProse.length>0;mathShown=hasRows(initialRows);
    if(decoded.format==='text'||proseShown){
      const submitted=make('div','written-plain',initialProse);
      proseBlock.append(submitted);container.append(proseBlock);
      proseShown=true;
    }
    if(mathShown){mathBlock.append(mathLabel,mathHost);container.append(mathBlock);}
    updateVisibility();
  }else{
    proseBlock.append(proseLabel,prose);
    mathBlock.append(mathLabel,mathHost);
    if(format==='calculations'&&!legacyText)container.append(mathBlock,proseBlock);
    else container.append(proseBlock,mathBlock);
    container.append(controls,note,status);
    prose.addEventListener('input',changed);
    prose.addEventListener('focusin',()=>{window.mathVirtualKeyboard?.hide();});
    calculations.addEventListener('click',()=>{
      if(disposed)return;mathShown=true;updateVisibility();mathSurface?.focus();
    });
    explanation.addEventListener('click',()=>{
      if(disposed)return;proseShown=true;updateVisibility();prose.focus();
    });
    updateVisibility();validate();
    let lastWidth=container.clientWidth;
    resizeObserver=new ResizeObserver(entries=>{
      const width=entries[0]?.contentRect.width;
      if(width!==undefined&&width!==lastWidth){lastWidth=width;resizeProse();}
    });
    resizeObserver.observe(container);
    requestAnimationFrame(resizeProse);
  }
  return {
    getValue,validate,
    getLastFocusedField:()=>mathSurface?.getLastFocusedField()??null,
    focus(){if(disposed||readOnly)return;if(proseShown)prose.focus();else mathSurface?.focus();},
    dispose(){if(disposed)return;disposed=true;resizeObserver?.disconnect();mathSurface?.dispose();mathSurface=null;container.replaceChildren();}
  };
}
