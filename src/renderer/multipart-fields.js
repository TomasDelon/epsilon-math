// Semantic answer controls shared by multipart input layouts.
import { math } from './math.js';
import { createWrittenAnswerSurface } from './reasoning/written-answer.mjs';
import {moveKeyboard} from './reasoning/editor-toolbar.mjs';
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const tex=(v,displayMode=false)=>window.katex.renderToString(v,{displayMode,throwOnError:true,trust:false,output:'mathml'});
const attr=f=>'data-mp-field="'+esc(f.id)+'" id="mp-field-'+esc(f.id)+'" aria-label="'+esc(f.label)+'" aria-describedby="mp-notice"';
export function answerControl(f,draft,compact=false){
  const v=draft[f.id]??'';
  if(f.type==='math')return '<input class="answer-field mp-math'+(compact?' mp-compact':'')+'" '+attr(f)+' value="'+esc(v)+'" autocomplete="off" spellcheck="false" maxlength="1000" inputmode="text">';
  if(f.type==='text')return writtenAnswerControl(v,{attributes:attr(f),format:f.writtenFormat??'justification'});
  return '<select class="mp-select'+(compact?' mp-compact':'')+'" '+attr(f)+'><option value="">'+(compact?'?':'Choose…')+'</option>'+f.options.map(([key,label])=>'<option value="'+esc(key)+'"'+(v===key?' selected':'')+'>'+esc(compact&&['down','flat','up'].includes(key)?label.split(' ')[0]:label)+'</option>').join('')+'</select>';
}
function labelled(f,draft){const tag=f.type==='text'?'div':'label';return '<'+tag+' class="mp-field'+(f.type==='text'?' mp-written-field':'')+'"><span>'+esc(f.label)+'</span>'+answerControl(f,draft)+'</'+tag+'>'; }
function tableControl(part,draft,id){return answerControl(part.fields.find(f=>f.id===id),draft,true);}
const staticMath=value=>tex(String(value).replace(/−/g,'-'));
export function signTable(part,draft,spec){
  const input=!!part;
  const t=(id)=>tableControl(part,draft,id);
  const c=spec.critical??'r', [lo,hi]=spec.bounds;
  return '<table class="mp-chart mp-sign-chart" aria-label="'+(input?'Editable derivative sign table':'Established derivative sign table')+'"><thead><tr><th scope="col">'+(input?'x':staticMath('x'))+'</th><th scope="col">'+(input?'['+esc(lo)+', '+esc(c)+')':staticMath('['+lo+','+c+')'))+'</th><th scope="col">'+(input?esc(c):staticMath(c))+'</th><th scope="col">'+(input?'('+esc(c)+', '+esc(hi)+']':staticMath('('+c+','+hi+']'))+'</th></tr></thead><tbody><tr><th scope="row">'+(input?'C′(x)':staticMath("C'(x)"))+'</th><td>'+(input?t('left'):staticMath(spec.signs[0]))+'</td><td>'+(input?t('at'):staticMath(spec.signs[1]))+'</td><td>'+(input?t('right'):staticMath(spec.signs[2]))+'</td></tr></tbody></table>';
}
export function variationTable(part,draft,spec){
  const input=!!part,t=id=>tableControl(part,draft,id);
  return '<table class="mp-chart mp-variation-chart" aria-label="'+(input?'Editable variation chart':'Established variation chart')+'"><thead><tr><th scope="col">'+(input?'x':staticMath('x'))+'</th><th scope="col">'+(input?esc(spec.bounds[0]):staticMath(spec.bounds[0]))+'</th><th scope="col" aria-label="First interval"></th><th scope="col">'+(input?esc(spec.critical):staticMath(spec.critical))+'</th><th scope="col" aria-label="Second interval"></th><th scope="col">'+(input?esc(spec.bounds[1]):staticMath(spec.bounds[1]))+'</th></tr></thead><tbody><tr><th scope="row">'+(input?'C(x)':staticMath('C(x)'))+'</th><td>'+(input?t('start'):staticMath(spec.values[0]))+'</td><td class="mp-arrow">'+(input?t('first'):esc(spec.directions[0]))+'</td><td>'+(input?t('minimum'):staticMath(spec.values[1]))+'</td><td class="mp-arrow">'+(input?t('second'):esc(spec.directions[1]))+'</td><td>'+(input?t('end'):staticMath(spec.values[2]))+'</td></tr></tbody></table>';
}
export function renderAnswerFields(part,draft,spec){
  const f=id=>part.fields.find(x=>x.id===id);
  if(part.kind==='sign-table')return '<div class="mp-fields">'+labelled(f('factor'),draft)+labelled(f('zero'),draft)+'</div><p class="mp-note">Use r for the critical point you entered.</p>'+signTable(part,draft,spec);
  if(part.kind==='variation-table')return variationTable(part,draft,spec);
  if(part.kind==='quantities'||part.kind==='optimum')return '<div class="mp-quantity">'+labelled(f('quantity'),draft)+labelled(f('quantityUnit'),draft)+'</div><div class="mp-quantity">'+labelled(f('cost'),draft)+labelled(f('costUnit'),draft)+'</div>';
  return '<div class="mp-fields">'+part.fields.map(f=>labelled({...f,writtenFormat:part.responseFormat==='calculation'?'calculations':'justification'},draft)).join('')+'</div>';
}
export function readFields(root,part){
  return Object.fromEntries(part.fields.map(f=>{
    const el=root.querySelector('[data-mp-field="'+f.id+'"]');
    if(!el)throw Error('An answer field is missing.');
    return [f.id,String(el.getValue?.('latex')??(el.hasAttribute('data-written-value')?JSON.parse(el.dataset.writtenValue):el.value)??'')];
  }));
}
export function mountMathFields(root,active,onSubmit){
  customElements.whenDefined('math-field').then(()=>{
    if(!active())return;
    for(const old of root.querySelectorAll('input.mp-math')){
      const field=document.createElement('math-field');
      for(const a of old.attributes)if(a.name!=='value'&&a.name!=='inputmode')field.setAttribute(a.name,a.value);
      field.mathVirtualKeyboardPolicy='manual';field.setAttribute('math-virtual-keyboard-policy','manual');
      field.value=old.value;
      field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();onSubmit();}},true);
      field.addEventListener('beforeinput',e=>{if(e.inputType==='insertLineBreak'||e.data==='insertLineBreak'){e.preventDefault();onSubmit();}});
      const focused=document.activeElement===old;
      field.addEventListener('mount',()=>{if(active()&&focused)requestAnimationFrame(()=>{if(active()&&field.isConnected){field.blur();field.focus({preventScroll:true});}});},{once:true});
      old.replaceWith(field);
    }
  });
}
export function submittedFields(part,raw,result){
  return '<dl class="mp-submitted">'+part.fields.map(f=>{
    const value=raw[f.id]??'', correct=result?.fields?.[f.id];
    const label=f.type==='choice'?f.options.find(([k])=>k===value)?.[1]??value:value;
    return '<div><dt>'+esc(f.label)+(typeof correct==='boolean'?'<span class="mp-field-result '+(correct?'mp-ok':'mp-bad')+'">'+(correct?'Correct':'Incorrect')+'</span>':'')+'</dt><dd>'+(f.type==='math'&&value?'<span class="mp-raw-math" data-mp-raw="'+esc(value)+'"></span>':f.type==='text'?writtenAnswerControl(value,{readOnly:true,attributes:'aria-label="'+esc(f.label)+'"'}):esc(label||'No answer'))+'</dd></div>';
  }).join('')+'</dl>';
}
export function renderSubmittedMath(root){
  for(const el of root.querySelectorAll('[data-mp-raw]')){
    // Use the existing safe renderer; raw expressions never become markup.
    el.replaceChildren(math(el.dataset.mpRaw));
  }
}

// Rich written responses still occupy the established text field. JSON in the
// attribute preserves original newlines and quotes before the editor mounts.
export function writtenAnswerControl(value,{attributes='',readOnly=false,format='justification'}={}){
  return '<div class="written-answer" data-written-answer="'+esc(format)+'" data-written-value="'+esc(JSON.stringify(String(value??'')))+'" data-written-read-only="'+String(readOnly)+'" '+attributes+'></div>';
}
export function mountWrittenFields(root,active,onFocus=()=>{}){
  let disposed=false;const surfaces=[];
  const mount=()=>{
    if(disposed||!active())return;
    const editable=[...root.querySelectorAll('[data-written-value][data-written-read-only="false"]')];
    const keyboardSelector='#exam-keyboard,#mp-keyboard,#lesson-keyboard';
    moveKeyboard(root,null,keyboardSelector);
    for(const target of root.querySelectorAll('[data-written-value]')){
      if(target.dataset.writtenMounted)continue;
      const raw=JSON.parse(target.dataset.writtenValue);
      const expectation=target.closest('.question')?.querySelector('.response-expectation');
      if(expectation?.id)target.setAttribute('aria-describedby',[expectation.id,target.getAttribute('aria-describedby')].filter(Boolean).join(' '));
      const surface=createWrittenAnswerSurface(target,{raw,readOnly:target.dataset.writtenReadOnly==='true',format:target.dataset.writtenAnswer,onFocus,
        keyboardRoot:editable.length===1&&editable[0]===target?root:null,keyboardSelector});
      target.getValue=surface.getValue;target.focus=surface.focus;target.dataset.writtenMounted='true';surfaces.push(surface);
    }
  };
  if(customElements.get('math-field'))mount();else customElements.whenDefined('math-field').then(mount);
  return {dispose(){disposed=true;for(const surface of surfaces)surface.dispose();}};
}
