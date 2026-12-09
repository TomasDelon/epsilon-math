// Measure foreground question exposure, not claimed thinking time.
/** @param {{eligible?:()=>boolean,now?:()=>number,uuid?:()=>string}} [options] */
export function createPracticeClock({eligible=()=>true,now=()=>performance.now(),uuid=()=>crypto.randomUUID()}={}){
 let current=null,last=now(),running=false;
 const segments=new Map();
 function sample(){
  const stamp=now(),delta=stamp-last;
  if(current&&running&&delta>=0&&delta<=5000)current.ms=Math.min(86400000,current.ms+delta);
  last=stamp;running=!!current&&eligible();
 }
 function select(key){
  sample();
  if(current?.key===key)return;
  current=null;
  if(key){const segment=uuid();current={key,segment,ms:0};segments.set(segment,current);}
  running=!!current&&eligible();
 }
 function snapshot(){
  sample();
  return [...segments.values()].filter(e=>e.ms>=1).slice(0,256).map(e=>({...e,ms:Math.floor(e.ms)}));
 }
 function acknowledge(entries){
  for(const entry of entries){const v=segments.get(entry.segment);if(v&&v!==current&&Math.floor(v.ms)<=entry.ms)segments.delete(entry.segment);}
  for(const [id,v] of segments)if(v!==current&&v.ms<1)segments.delete(id);
 }
 function reset(){current=null;running=false;segments.clear();last=now();}
 return {select,sample,snapshot,acknowledge,reset};
}
export function questionReportButton(ref){
 const b=document.createElement('button');b.type='button';b.className='question-report';b.dataset.action='question-report';
 b.dataset.questionId=ref.questionId;b.dataset.paperId=ref.paperId??'';
 b.setAttribute('aria-label','Comment on this question');b.title='Comment on this question';
 b.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-3.5A7.5 7.5 0 1 1 20 11.5Z"/><path d="M9 10h6m-6 4h4"/></svg>';
 return b;
}
