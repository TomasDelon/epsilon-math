// Adapted from Reasoning Lab r6 (bfacb22). The application owns persistence,
// disclosure and its shared keyboard; receiving a report never commits progress.
import {gradeReasoning} from './assessment.mjs';
import {iconControl,bindWritingHelp} from './editor-toolbar.mjs';
import {onlyText, continuationValue, createDocumentAlignment} from './document-editor.mjs';

const SURFACE = String.raw`<section class="workspace" aria-label="Your reasoning">
<div class="workspace-heading"><h2>Your answer</h2><span class="muted" data-role="input-mode" aria-live="polite">Writing mathematics</span></div>
<div class="editor" data-role="editor"></div>
<div class="editor-tools" data-role="editor-tools">
<button type="button" data-role="add-math" class="tool">+ Line</button>
<button type="button" data-role="text-mode" class="tool" aria-pressed="false" aria-label="Toggle text mode">Text</button>
<button type="button" data-role="reset" class="tool">Clear</button>
<button type="button" data-role="keyboard" class="tool keyboard" aria-label="Toggle mathematical keyboard">Keyboard</button>
</div>
<p class="muted editor-note" data-role="editor-note">Write with your keyboard. Use Text for words and Enter for a new line.</p>
<details class="writing-help" data-role="writing-tips"><summary>Writing tips</summary>
<div class="writing-help-content">
<p><strong>Words and mathematics.</strong> Use Text or press <kbd>&quot;</kbd> to switch. The quote marks do not appear in your answer.</p>
<p data-role="enter-tip"><strong>New lines.</strong> Enter continues a calculation on the next line. After an equality, the new line starts with <kbd>=</kbd>. Press Backspace on that empty continuation to remove it.</p>
<p><strong>Symbols.</strong> Use Keyboard, or type <kbd>/</kbd> for a fraction and <kbd>^</kbd> for a power while writing mathematics.</p>
</div></details>
<div data-role="validation-message" class="notice" role="status" hidden></div>
<div class="actions" data-role="actions"><button type="button" data-role="edit" class="btn secondary" hidden>Edit answer</button><button type="button" data-role="check" class="btn primary">Check answer</button></div>
</section>
<section data-role="feedback" aria-label="Assessment" hidden>
<div class="reasoning-summary"><div><span class="muted">Final result</span><strong data-role="final-status"></strong></div><div><span class="muted">Your reasoning</span><strong data-role="reasoning-status"></strong></div></div>
<p data-role="feedback-note" class="muted"></p>
<div data-role="presentation-reminders" hidden></div>
</section>`;

export function createReasoningSurface(container,{
  task,initial=[],report=null,onDraft=()=>{},onCheck=()=>{},onEdit=null,
  prefix='',allowEdit=true,externalControls=false,readOnly=false,
  heading=true,onKeyboard=()=>{},onFocus=()=>{},validationMessage='',
  initialMode='math',placeholder='',writingOnly=false
}={}){
  container.classList.add('reasoning-surface');
  initialMode=initialMode==='text'?'text':'math';
  container.dataset.writingOnly=String(Boolean(writingOnly));
  container.innerHTML=SURFACE;
  for(const el of container.querySelectorAll('[data-role]'))el.id=prefix+el.dataset.role;
  const $=s=>container.querySelector(s.startsWith('#')?'[data-role="'+s.slice(1)+'"]':s);
  const editor=$('#editor'),Field=customElements.get('math-field');
  // One visible toolbar, with accessible names and native keyboard focus.
  iconControl($('#add-math'),'plus','Add line');
  iconControl($('#reset'),'trash',writingOnly?'Clear calculations':'Clear answer');
  iconControl($('#keyboard'),'keyboard','Keyboard');
  iconControl($('#writing-tips').querySelector('summary'),'help','Writing tips');
  $('#writing-tips').classList.add('compact-help');bindWritingHelp($('#writing-tips'));
  $('#editor-tools').append($('#writing-tips'),$('#keyboard'));
  $('#text-mode').title='Switch between text and mathematics (double quote)';
  $('#editor-tools').setAttribute('role','group');
  $('#editor-tools').setAttribute('aria-label','Writing tools');
  if(!Field)throw Error('MathLive did not load.');
  Field.fontsDirectory=null;Field.soundsDirectory=null;
  let checked=false,lastMath=null,lastReport=null,disposed=false;
  const changed=()=>{if(!disposed){updateWritingState();onDraft(currentRows());}};
  const alignment=createDocumentAlignment(editor);
  const rows=()=>[...editor.querySelectorAll('.editor-row')];
  const icon={valid:'✓',invalid:'×',domain:'×',unknown:'?',incomplete:'!'};
  function make(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
  function rowField(row){return row.querySelector('math-field');}
  function renumber(){
    const current=rows();
    current.forEach((row,i)=>{
      const field=rowField(row);
      field.setAttribute('aria-label','Answer line '+(i+1));
      field.setAttribute('aria-describedby',[container.getAttribute('aria-describedby'),prefix+'editor-note'].filter(Boolean).join(' '));
      field.placeholder='';
    });
    current.forEach(row=>row.querySelector('.remove').disabled=current.length===1);
    updateWritingState();
  }
  function updateWritingState(){
    if(disposed)return;
    editor.dataset.empty=String(!rows().some(row=>rowField(row).getValue().trim()));
  }
  function updateMode(){
    const field=lastMath?.isConnected?lastMath:editor.querySelector('math-field');
    const mode=field?.mode||initialMode;
    $('#text-mode').setAttribute('aria-pressed',String(mode==='text'));
    const caption=mode==='text'?'Writing words':'Writing mathematics';
    if($('#input-mode').textContent!==caption)$('#input-mode').textContent=caption;
  }
  function focusRow(row,end=false){
    if(!row||disposed)return;
    const field=rowField(row);
    requestAnimationFrame(()=>{
      if(disposed||!field.isConnected||checked)return;
      field.focus();if(end)field.position=field.lastOffset;
      lastMath=field;updateMode();
    });
  }
  function switchText(field){
    if(checked||disposed)return;
    field.executeCommand(['switchMode',field.mode==='text'?'math':'text']);
    updateMode();alignment.schedule();
  }
  function emptyContinuation(field){return field.getValue().trim()==='=';}
  function cancelContinuation(field){
    field.setValue('');field.position=0;field.mode='math';
    field.dispatchEvent(new Event('input',{bubbles:true}));
    updateMode();alignment.schedule();
  }
  function enterLine(row){
    if(checked||disposed||!row)return;
    const field=rowField(row);
    if(emptyContinuation(field)){cancelContinuation(field);return;}
    const nextMode=field.mode==='text'?'text':'math';
    if(rows().length>=24){showValidation('This answer supports up to 24 lines. Continue in an existing line.');return;}
    addRow(row,task?.kind==='solve'?'':continuationValue(field.getValue(),nextMode),nextMode);
    changed();
  }
  function addRow(after=null,initial='',mode='math',focus=true){
    if(checked||disposed||rows().length>=24)return;
    const row=make('div','editor-row');row.dataset.kind='math';
    const slot=make('div','field-slot'),field=make('math-field');
    field.mathVirtualKeyboardPolicy='manual';
    field.setAttribute('math-virtual-keyboard-policy','manual');
    field.smartMode=false;
    field.addEventListener('focusin',()=>{lastMath=field;updateMode();alignment.schedule();onFocus(field);});
    field.addEventListener('focusout',alignment.schedule);
    field.addEventListener('input',()=>{
      if(!checked)$('#validation-message').hidden=true;
      updateMode();alignment.schedule();changed();
    });
    field.addEventListener('mode-change',updateMode);
    field.addEventListener('selection-change',updateMode);
    field.addEventListener('keydown',event=>{
      if(checked||disposed||event.isComposing)return;
      if(event.key==='"'&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
        event.preventDefault();event.stopImmediatePropagation();switchText(field);return;
      }
      if(event.key==='Enter'&&!event.shiftKey){
        event.preventDefault();event.stopImmediatePropagation();enterLine(row);return;
      }
      if(event.key==='Backspace'&&emptyContinuation(field)){
        event.preventDefault();event.stopImmediatePropagation();cancelContinuation(field);return;
      }
      if(event.key==='Backspace'&&!field.getValue().trim()&&rows().length>1){
        event.preventDefault();event.stopImmediatePropagation();removeRow(row);
      }
    },true);
    field.addEventListener('beforeinput',event=>{
      if(checked||disposed||event.isComposing)return;
      if(event.inputType==='insertLineBreak'||event.inputType==='insertParagraph'){
        event.preventDefault();event.stopImmediatePropagation();enterLine(row);
      }else if(event.inputType==='insertText'&&event.data==='"'){
        event.preventDefault();event.stopImmediatePropagation();switchText(field);
      }
    },true);
    const remove=make('button','remove','×');remove.type='button';remove.setAttribute('aria-label','Remove line');
    remove.addEventListener('click',()=>removeRow(row));
    slot.append(field);row.append(slot,remove);
    if(after)after.after(row);else editor.append(row);
    // Initialise once, after attachment. Input never reconstructs the field.
    if(initial)field.setValue(initial);
    field.mode=mode;renumber();alignment.observe(field);
    if(focus)focusRow(row,true);
    return row;
  }
  function removeRow(row){
    if(checked||disposed||rows().length<=1)return;
    const neighbor=row.previousElementSibling||row.nextElementSibling,field=rowField(row);
    if(lastMath===field)lastMath=null;
    alignment.forget(field);row.remove();renumber();focusRow(neighbor,true);changed();
  }
  function currentRows(){
    return rows().map(row=>{const value=rowField(row).getValue();return {kind:onlyText(value)?'text':'math',value};});
  }
  function clearFeedback(){
    lastReport=null;checked=false;$('#feedback').hidden=true;$('#validation-message').hidden=true;
    $('#editor-tools').hidden=false;$('#check').hidden=writingOnly;$('#edit').hidden=true;
    for(const id of ['#editor-note','#writing-tips','#input-mode'])$(id).hidden=false;
    editor.classList.remove('reviewed');
    rows().forEach(row=>{
      row.hidden=false;delete row.dataset.status;row.querySelector('.row-indicator')?.remove();
      row.querySelector('.remove').hidden=false;rowField(row).readOnly=false;
    });
    alignment.schedule();
  }
  function reset(focus=false){
    clearFeedback();
    rows().forEach(row=>alignment.forget(rowField(row)));
    editor.replaceChildren();lastMath=null;addRow(null,'',initialMode,focus);updateMode();
  }
  function showValidation(message){
    if(disposed)return;
    $('#validation-message').textContent=String(message||'');
    $('#validation-message').hidden=!message;
  }
  function addStatus(row,status,message,index){
    if(!row)return;
    row.dataset.status=status;row.querySelector('.remove').hidden=true;
    const indicator=make('span','row-indicator'),mark=make('button','row-status',icon[status]||'?');
    const statusLabels={valid:'Calculation checked',invalid:'Needs correction',domain:'Domain needs correction',unknown:'Review this line',incomplete:'Finish this line'};
    mark.type='button';mark.setAttribute('aria-label',(statusLabels[status]||'Line feedback')+': '+message);
    const tip=make('span','row-tooltip',message);
    tip.id=prefix+'reasoning-tip-'+index;tip.setAttribute('role','tooltip');
    mark.setAttribute('aria-describedby',tip.id);
    mark.addEventListener('click',()=>{indicator.dataset.open=String(indicator.dataset.open!=='true');});
    mark.addEventListener('blur',()=>{delete indicator.dataset.open;});
    mark.addEventListener('keydown',event=>{if(event.key==='Escape'){delete indicator.dataset.open;mark.blur();}});
    indicator.append(mark,tip);row.append(indicator);
  }
  function lockRows(){
    checked=true;editor.classList.add('reviewed');
    rows().forEach(row=>{
      rowField(row).readOnly=true;row.querySelector('.remove').hidden=true;
      row.hidden=!rowField(row).getValue().trim();
    });
    $('#editor-tools').hidden=true;$('#check').hidden=true;
    for(const id of ['#editor-note','#writing-tips','#input-mode'])$(id).hidden=true;
    $('#edit').hidden=!allowEdit||externalControls;alignment.schedule();
  }
  function showSummary(assessment){
    const finals={correct:['Correct','good'],incorrect:['Needs correction','bad'],unfinished:['Finish your answer','pending'],incomplete:['Finish your answer','pending'],unknown:['Check with the correction','review']};
    const reasons={verified:['Calculation steps checked','good'],invalid:['A step needs correction','bad'],'result-only':[task?.requiresReasoning?'Show your calculations':'Result only','pending'],unverified:['Review your reasoning','review'],'not-shown':['Not shown','review']};
    for(const [id,pair] of [['#final-status',finals[assessment.final]],['#reasoning-status',reasons[assessment.reasoning]]]){
      const el=$(id);el.textContent=pair?.[0]||'Review required';el.dataset.tone=pair?.[1]||'review';
      el.dataset.value=id==='#final-status'?assessment.final:assessment.reasoning;
    }
    const notes=[];
    if(Number.isInteger(assessment.firstIssue))notes.push('Select a line icon to see its feedback.');
    if(assessment.reasoning==='verified')notes.push('The displayed calculation steps were checked for this question. This does not certify a written proof.');
    if(assessment.reasoning==='result-only'&&task?.requiresReasoning)notes.push('Add the calculations that lead to your result.');
    if(assessment.completion==='incorrect'&&assessment.final==='correct')notes.push('Your final answer is correct, but an earlier calculation needs correction.');
    if(assessment.reasoning==='unverified')notes.push('The app cannot check this reasoning automatically. This does not mean it is wrong. Compare it with the correction.');
    else if(assessment.evidence?.writtenJustification)notes.push('Compare your written explanation with the correction.');
    $('#feedback-note').textContent=notes.join(' ');
    const reminders=$('#presentation-reminders');reminders.replaceChildren();
    for(const reminder of assessment.presentationReminders||[]){
      const note=make('p','muted');
      note.append(make('strong','','Presentation tip: '),document.createTextNode(String(reminder.message||'').replace(/^Presentation reminder:\s*/i,'')));
      if(reminder.latex){
        note.append(document.createTextNode(' For example, '));
        const expression=make('span','domain-example');
        window.katex.render(reminder.latex,expression,{displayMode:false,output:'mathml',throwOnError:false,trust:false});
        note.append(expression,document.createTextNode('.'));
      }
      reminders.append(note);
    }
    reminders.hidden=!reminders.childElementCount;$('#feedback').hidden=false;
  }
  function applyReport(assessment){
    if(disposed)return;
    lastReport=assessment;lockRows();
    const current=rows();
    for(const row of current)row.querySelector('.row-indicator')?.remove();
    for(const result of assessment.rows||[])addStatus(current[result.index],result.status,result.message,result.index);
    showSummary(assessment);
  }
  function check(){
    if(checked||disposed||writingOnly)return;
    // The owner may commit and remount this report. Never lock optimistically.
    const assessment=gradeReasoning(currentRows(),task);
    onCheck(assessment,currentRows());
  }
  $('#add-math').addEventListener('click',()=>enterLine(rows().at(-1)));
  $('#text-mode').addEventListener('pointerdown',event=>event.preventDefault());
  $('#text-mode').addEventListener('click',()=>{
    const field=lastMath?.isConnected?lastMath:editor.querySelector('math-field');
    if(field){field.focus();lastMath=field;switchText(field);}
  });
  $('#keyboard').addEventListener('pointerdown',event=>event.preventDefault());
  $('#keyboard').addEventListener('click',()=>onKeyboard(lastMath?.isConnected?lastMath:editor.querySelector('math-field')));
  $('#check').addEventListener('click',check);
  $('#edit').addEventListener('click',()=>{if(onEdit){onEdit();return;}clearFeedback();focusRow(rows()[0]);});
  $('#reset').addEventListener('click',()=>{
    if(!currentRows().some(row=>row.value.trim())||confirm(writingOnly?'Clear these calculations?':'Clear this answer?')){reset(true);changed();}
  });
  if(task?.kind==='solve')$('#enter-tip').textContent='Enter starts a new line. Equations do not add an equals sign automatically.';
  if(externalControls){$('#keyboard').hidden=true;$('#actions').hidden=true;}
  if(writingOnly)$('#actions').hidden=true;
  if(!heading)container.querySelector('.workspace-heading').hidden=true;
  reset();
  if(initial.length){
    rows().forEach(row=>alignment.forget(rowField(row)));editor.replaceChildren();
    for(const row of initial.slice(0,24))addRow(null,row.value||'',row.kind==='text'?'text':row.value?'math':initialMode,false);
  }
  updateMode();
  if(report)applyReport(report);else if(readOnly)lockRows();
  if(validationMessage&&!checked)showValidation(validationMessage);
  return {
    getValue:currentRows,getReport:()=>lastReport,showValidation,showReport:applyReport,check,
    focus:()=>focusRow(rows()[0]),getLastFocusedField:()=>lastMath?.isConnected?lastMath:editor.querySelector('math-field'),
    dispose(){disposed=true;alignment.dispose();container.replaceChildren();lastMath=null;}
  };
}
