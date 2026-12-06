// Adapted from Reasoning Lab r6 (bfacb22), retaining its document-editing contract.
// Document-like input behaviour for the pinned MathLive 0.111.4 editor.
// Layout uses the rendered relation glyph, not a string-length estimate.
export function topLevelEquals(latex) {
  let braces=0, brackets=0;
  for(let i=0;i<latex.length;i++){
    const c=latex[i];
    if(c==='\\'){
      if(/[A-Za-z]/.test(latex[i+1]||'')){
        while(/[A-Za-z]/.test(latex[i+1]||''))i++;
      }else i++;
      continue;
    }
    if(c==='{')braces++;
    else if(c==='}')braces=Math.max(0,braces-1);
    else if(!braces){
      if(c==='('||c==='[')brackets++;
      else if(c===')'||c===']')brackets=Math.max(0,brackets-1);
      else if(c==='='&&!brackets)return i;
    }
  }
  return -1;
}

export function onlyText(latex) {
  // Preserve all TeX in mixed rows. Never erase prose from a mathematical claim.
  const source=latex.trim();
  if(!source)return false;
  let i=0;
  while(i<source.length){
    while(/\s/.test(source[i]||'')&&i<source.length)i++;
    if(i===source.length)return true;
    if(!source.startsWith('\\text{',i))return false;
    i+=6;
    let depth=1;
    while(i<source.length&&depth){
      const c=source[i++];
      if(c==='\\')i++;
      else if(c==='{')depth++;
      else if(c==='}')depth--;
    }
    if(depth)return false;
  }
  return true;
}

export function continuationValue(latex,mode) {
  return mode!=='text'&&topLevelEquals(latex)>=0?'=':'';
}

function relationOffset(field){
  if(topLevelEquals(field.getValue())<0)return null;
  const base=field.shadowRoot?.querySelector('.ML__base');
  if(!base)return null;
  // Top-level, non-text equality atom. The glyph and base share the same
  // coordinate system, so this measurement is independent of field scrolling.
  const eq=[...base.children].find(el=>el.textContent==='='&&!el.classList.contains('ML__text'));
  if(!eq)return null;
  return Math.max(0,eq.getBoundingClientRect().left-base.getBoundingClientRect().left);
}

export function createDocumentAlignment(editor){
  let pending=0,disposed=false;
  const observers=new Map();
  function align(){
    if(disposed)return;
    const rows=[...editor.querySelectorAll('.editor-row')];
    const groups=[];
    let group=[];
    function flush(){if(group.length)groups.push(group);group=[];}
    for(const row of rows){
      const field=row.querySelector('math-field');
      const offset=field?relationOffset(field):null;
      if(offset===null){flush();row.style.setProperty('--align-indent','0px');}
      else group.push({row,offset});
    }
    flush();
    for(const g of groups){
      const target=Math.max(...g.map(x=>x.offset));
      // Leave space for the equation itself at narrow widths. Very long LHS
      // expressions retain MathLive's normal horizontal navigation.
      const ceiling=Math.max(0,editor.clientWidth-100);
      for(const {row,offset} of g){
        const indent=Math.min(ceiling,Math.max(0,target-offset));
        const value=indent.toFixed(2)+'px';
        if(row.style.getPropertyValue('--align-indent')!==value)row.style.setProperty('--align-indent',value);
      }
    }
  }
  function schedule(){
    if(pending||disposed)return;
    pending=requestAnimationFrame(()=>{
      pending=requestAnimationFrame(()=>{pending=0;align();});
    });
  }
  function observe(field){
    if(disposed)return;
    if(observers.has(field))return;
    if(!field.shadowRoot){field.addEventListener('mount',()=>observe(field),{once:true});return;}
    const observer=new MutationObserver(schedule);
    observer.observe(field.shadowRoot,{subtree:true,childList:true,characterData:true});
    observers.set(field,observer);
    schedule();
  }
  function forget(field){observers.get(field)?.disconnect();observers.delete(field);schedule();}
  const resize=new ResizeObserver(schedule);
  resize.observe(editor);
  document.fonts?.ready.then(schedule);
  return {schedule,observe,forget,dispose(){disposed=true;if(pending)cancelAnimationFrame(pending);resize.disconnect();for(const observer of observers.values())observer.disconnect();observers.clear();}};
}
