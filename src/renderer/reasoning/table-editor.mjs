// Adapted from Reasoning Lab r6 (bfacb22). The application owns the shared
// keyboard, assessment and transactional save; this surface only edits raw data.
import {MAX_TABLE_POINTS as MAX_POINTS,emptyTableDraft,validTableDraft} from './table-validator.mjs';
const copy=value=>JSON.parse(JSON.stringify(value));
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
const SIGN_CHOICES=[['+','+'],['-','−'],['0','0']];
const DIRECTION_CHOICES=[['increasing','↗'],['decreasing','↘'],['constant','→']];

function normalizedInitial(kind,domain,initial){
 if(initial===undefined||initial===null)return emptyTableDraft(kind,domain);
 if(!validTableDraft(initial,kind,domain))throw Error('The saved table has an unsupported format or domain.');
 // Preserve every original string, including equivalent authored endpoints.
 return copy(initial);
}

function createTable(kind,container,{domain,initial,onChange=()=>{},onFocus=()=>{},onFocusField=onFocus,readOnly:initialReadOnly=false,report=null,symbol=kind==='sign'?"C'":'C'}={}){
 domain=Array.isArray(domain)?domain:domain?.interval;
 if(!container||!Array.isArray(domain)||domain.length!==2)throw Error('A table container and two domain endpoints are required.');
 if(!customElements.get('math-field'))throw Error('MathLive did not load.');
 let state=normalizedInitial(kind,domain,initial),readOnly=Boolean(initialReadOnly),lastReport=report,activeField=null,disposed=false,compact=false;
 const Field=customElements.get('math-field');Field.fontsDirectory=null;Field.soundsDirectory=null;
 const host=make('div','semantic-table-editor reasoning-table');host.dataset.tableKind=kind;host.setAttribute('role','group');host.setAttribute('aria-label',kind==='sign'?'Your sign table':'Your variation table');
 container.append(host);
 const initializers=[];
 const getValue=()=>copy(state);
 const label=()=>symbol+'(x)';
 function changed(){
  if(readOnly||disposed)return;
  lastReport=null;
  host.querySelectorAll('.table-feedback-icon').forEach(el=>el.remove());
  host.querySelectorAll('[data-table-issue]').forEach(el=>delete el.dataset.tableIssue);
  onChange(getValue());
 }
 function pathCell(tag,path){const cell=make(tag);cell.dataset.path=path;return cell;}
 function field(path,raw,{fixed=false,aria='Mathematical value'}={}){
  const control=make('math-field','table-math');
  control.mathVirtualKeyboardPolicy='manual';control.setAttribute('math-virtual-keyboard-policy','manual');control.smartMode=false;
  control.setAttribute('aria-label',aria);control.readOnly=readOnly||fixed;control.setAttribute('aria-readonly',String(readOnly||fixed));
  if(fixed)control.setAttribute('tabindex','-1');
  control.addEventListener('focusin',()=>{activeField=control;if(!control.readOnly)onFocusField(control);});
  control.addEventListener('pointerdown',()=>{if(!control.readOnly){activeField=control;onFocusField(control);}});
  function nextCell(event){
   if(event.isComposing||readOnly||fixed)return;
   event.preventDefault();event.stopImmediatePropagation();
   const fields=[...host.querySelectorAll('math-field,select')].filter(field=>field.tagName==='MATH-FIELD'?!field.readOnly:!field.disabled);
   fields[fields.indexOf(control)+1]?.focus();
  }
  control.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey)nextCell(event);},true);
  control.addEventListener('beforeinput',event=>{if(event.inputType==='insertLineBreak'||event.inputType==='insertParagraph'||event.data==='insertLineBreak')nextCell(event);},true);
  control.addEventListener('input',()=>{
   if(readOnly||fixed)return;
   const [key,index]=path.split('.');state[key][Number(index)]=control.getValue();changed();
  });
  initializers.push(()=>control.setValue(String(raw??'')));
  return control;
 }
 function select(path,choices,aria){
  const [key,index]=path.split('.');
  const control=make('select','table-choice');control.setAttribute('aria-label',aria);control.disabled=readOnly;
  const placeholder=make('option','', '·');placeholder.value='';control.append(placeholder);
  for(const [value,text] of choices){const option=make('option','',text);option.value=value;if(value==='undefined'){option.setAttribute('aria-label','Not defined');option.title='Not defined';}control.append(option);}
  const original=state[key][Number(index)]||'';
  if(original&&!choices.some(choice=>choice[0]===original)){const option=make('option','',original);option.value=original;control.append(option);}
  control.value=original;
  control.addEventListener('change',()=>{if(!readOnly){state[key][Number(index)]=control.value;changed();}});
  return control;
 }
 function removePoint(index){
  if(readOnly||index<=0||index>=state.points.length-1)return;
  state.points.splice(index,1);
  state[kind==='sign'?'pointSigns':'values'].splice(index,1);
  state[kind==='sign'?'intervalSigns':'directions'].splice(index-1,2,'');
  lastReport=null;render();onChange(getValue());
  host.querySelector('[data-action="add-point"]')?.focus();
 }
 function addPoint(index=state.points.length-1){
  if(readOnly||state.points.length>=MAX_POINTS)return;
  index=Math.max(1,Math.min(index,state.points.length-1));
  state.points.splice(index,0,'');
  state[kind==='sign'?'pointSigns':'values'].splice(index,0,'');
  state[kind==='sign'?'intervalSigns':'directions'].splice(index-1,1,'','');
  lastReport=null;render();onChange(getValue());
  requestAnimationFrame(()=>{if(!disposed)host.querySelector('[data-path="points.'+index+'"] math-field')?.focus();});
 }
 function pointCell(tag,index){
  const cell=pathCell(tag,'points.'+index),fixed=index===0||index===state.points.length-1;
  cell.classList.add('table-point');
  cell.append(field('points.'+index,state.points[index],{fixed,aria:fixed?(index===0?'Left domain endpoint':'Right domain endpoint'):'Point '+(index+1)}));
  if(!fixed){
   const remove=make('button','table-remove','×');remove.type='button';remove.disabled=readOnly;remove.hidden=readOnly;
   remove.setAttribute('aria-label','Remove point '+(index+1));remove.addEventListener('click',()=>removePoint(index));cell.append(remove);
  }
  return cell;
 }
 function valueCell(index){
  const key=kind==='sign'?'pointSigns':'values',cell=pathCell('td',key+'.'+index);
  if(kind==='sign')cell.append(select(key+'.'+index,[...SIGN_CHOICES,['undefined','∥']],'Sign at point '+(index+1)));
  else cell.append(field(key+'.'+index,state.values[index],{aria:'Function value at point '+(index+1)}));
  return cell;
 }
 function intervalCell(index){
  const key=kind==='sign'?'intervalSigns':'directions',cell=pathCell('td',key+'.'+index);
  cell.classList.add('table-interval');
  cell.append(select(key+'.'+index,kind==='sign'?SIGN_CHOICES:DIRECTION_CHOICES,(kind==='sign'?'Sign':'Variation')+' on the open interval after point '+(index+1)));
  return cell;
 }
 function mathLabel(cell,latex,fallback){
  if(window.katex)window.katex.render(latex,cell,{displayMode:false,output:'mathml',throwOnError:false,trust:false});else cell.textContent=fallback;
 }
 function wideTable(){
  const table=make('table','table-matrix'),caption=make('caption','table-sr-only',kind==='sign'?'Sign table: point signs and open-interval signs.':'Variation table: function values and monotonicity on each open interval.');
  table.append(caption);
  const head=make('thead'),xrow=make('tr'),xname=make('th');xname.scope='row';mathLabel(xname,'x','x');xrow.append(xname);
  state.points.forEach((_,i)=>{
   xrow.append(pointCell('th',i));
   if(i<state.points.length-1){
    const gap=make('th','table-insert-cell');gap.setAttribute('aria-hidden','true');
    if(!readOnly){const insert=make('button','table-insert','+');insert.type='button';insert.disabled=state.points.length>=MAX_POINTS;insert.setAttribute('aria-label','Insert a point after point '+(i+1));insert.addEventListener('click',()=>addPoint(i+1));gap.removeAttribute('aria-hidden');gap.append(insert);}
    xrow.append(gap);
   }
  });
  head.append(xrow);table.append(head);
  const body=make('tbody'),row=make('tr'),name=make('th');name.scope='row';mathLabel(name,label(),label());row.append(name);
  state.points.forEach((_,i)=>{row.append(valueCell(i));if(i<state.points.length-1)row.append(intervalCell(i));});
  body.append(row);table.append(body);return table;
 }
 function compactTable(){
  const table=make('table','table-matrix table-compact'),caption=make('caption','table-sr-only',kind==='sign'?'Signs at each point, then on the open interval to the next point.':'Function values at each point, then variation on the open interval to the next point.');
  table.append(caption);
  const head=make('thead'),headRow=make('tr');
  for(const [tex,fallback] of [['x','x'],[label(),label()]]){const cell=make('th');cell.scope='col';mathLabel(cell,tex,fallback);headRow.append(cell);}
  const next=make('th','table-next-label','Next interval');next.scope='col';headRow.append(next);head.append(headRow);table.append(head);
  const body=make('tbody');
  state.points.forEach((_,i)=>{
   const row=make('tr');row.append(pointCell('th',i),valueCell(i));
   if(i<state.points.length-1)row.append(intervalCell(i));else{const end=make('td','table-end','·');end.setAttribute('aria-label','End of the given domain');row.append(end);}
   body.append(row);
  });
  table.append(body);return table;
 }
 function statusIcon(message,status){
  const outer=make('span','table-feedback-icon'),button=make('button','table-feedback-button',status==='complete'?'✓':status==='unverified'?'?':'!'),tip=make('span','table-feedback-tooltip',message);
  button.type='button';button.setAttribute('aria-label',message);outer.dataset.status=status;
  tip.setAttribute('role','tooltip');tip.id='table-tip-'+(++createTable.tipSequence);button.setAttribute('aria-describedby',tip.id);
  function show(){outer.dataset.open='true';const rect=button.getBoundingClientRect();const width=Math.min(270,window.innerWidth-32);tip.style.width=width+'px';tip.style.left=Math.max(12,Math.min(window.innerWidth-width-12,rect.left-width/2))+'px';tip.style.top=Math.min(window.innerHeight-80,rect.bottom+5)+'px';}
  function hide(){delete outer.dataset.open;}
  button.addEventListener('mouseenter',show);button.addEventListener('mouseleave',()=>{if(document.activeElement!==button)hide();});button.addEventListener('focus',show);button.addEventListener('blur',hide);button.addEventListener('click',show);button.addEventListener('keydown',e=>{if(e.key==='Escape'){hide();button.blur();}});
  outer.append(button,tip);return outer;
 }
 function applyFeedback(){
  if(disposed)return;
  const toolbar=host.querySelector('.table-toolbar');if(toolbar)toolbar.hidden=readOnly&&!lastReport;
  host.querySelectorAll('.table-feedback-icon').forEach(el=>el.remove());
  host.querySelectorAll('[data-table-issue]').forEach(el=>delete el.dataset.tableIssue);
  if(!lastReport)return;
  const grouped=new Map();
  for(const item of lastReport.issues||[]){const existing=grouped.get(item.path)||[];existing.push(item.message);grouped.set(item.path,existing);}
  const general=[];
  for(const [path,messages] of grouped){
   const cell=[...host.querySelectorAll('[data-path]')].find(el=>el.dataset.path===path);
   if(cell){cell.dataset.tableIssue=lastReport.completion;cell.append(statusIcon(messages.join(' '),lastReport.completion));}else general.push(...messages);
  }
  const summary=general.join(' ')||lastReport.message;
  if(summary)host.querySelector('.table-toolbar')?.append(statusIcon(summary,lastReport.completion));
 }
 function render(){
  if(disposed)return;
  const focused=host.contains(document.activeElement)?document.activeElement:null;
  const focusPath=focused?.closest('[data-path]')?.dataset.path;
  const selection=focused?.tagName==='MATH-FIELD'&&focused.selection?copy(focused.selection):null;
  initializers.length=0;activeField=null;
  const width=host.getBoundingClientRect().width||container.getBoundingClientRect().width||700;
  compact=width<70+state.points.length*72+(state.points.length-1)*52;
  host.dataset.layout=compact?'compact':'horizontal';
  const toolbar=make('div','table-toolbar'),add=make('button','tool table-add','+ Point');
  add.type='button';add.dataset.action='add-point';add.disabled=readOnly||state.points.length>=MAX_POINTS;add.hidden=readOnly;add.setAttribute('aria-label','Add a point to the table');add.addEventListener('click',()=>addPoint());toolbar.append(add);
  host.replaceChildren(toolbar,compact?compactTable():wideTable());
  for(const initialize of initializers)initialize();
  applyFeedback();
  if(focusPath&&!readOnly){
   const cell=[...host.querySelectorAll('[data-path]')].find(el=>el.dataset.path===focusPath);
   const control=cell?.querySelector('math-field,select');
   if(control){control.focus({preventScroll:true});if(selection&&control.tagName==='MATH-FIELD')control.selection=selection;}
  }
 }
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
  if(disposed)return;const width=host.getBoundingClientRect().width;if(width<=0)return;
  const next=width<70+state.points.length*72+(state.points.length-1)*52;
  if(next!==compact)render();
 }):null;
 render();observer?.observe(host);
 return {
  getValue,read:getValue,
  get activeField(){return activeField;},
  setReadOnly(next){if(disposed)return;readOnly=Boolean(next);if(readOnly)activeField?.blur();render();},
  showFeedback(report){lastReport=report;applyFeedback();},
  focus(){if(disposed)return;const control=[...host.querySelectorAll('math-field')].find(f=>!f.readOnly)||host.querySelector('select:not(:disabled)');control?.focus();},
  dispose(){disposed=true;observer?.disconnect();host.remove();activeField=null;},
  destroy(){this.dispose();}
 };
}
createTable.tipSequence=0;

export const createSignTable=(container,options)=>createTable('sign',container,options);
export const createVariationTable=(container,options)=>createTable('variation',container,options);
