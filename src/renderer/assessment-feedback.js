// Presentation only. Call after a saved check or submission, never while typing.
// A field can contribute to partial feedback only when its validator returned a boolean.
// Manual review, unsupported notation and missing proof are not automatic partial credit.
const tones=new Set(['correct','assisted','partial','incorrect','review','unanswered']);
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function assessmentFeedback({status='review',assisted=false,fields={}}={}){
  if(status==='correct')return assisted
    ?{tone:'assisted',icon:'✓',label:'Correct with help'}
    :{tone:'correct',icon:'✓',label:'Answer correct'};
  if(status==='incorrect'){
    const checked=Object.values(fields??{}).filter(value=>typeof value==='boolean');
    if(checked.includes(true)&&checked.includes(false))
      return {tone:'partial',icon:'◐',label:'Partly correct'};
    return {tone:'incorrect',icon:'×',label:'Needs correction'};
  }
  if(status==='unanswered')return {tone:'unanswered',icon:'○',label:'No answer submitted'};
  if(status==='skipped')return {tone:'unanswered',icon:'○',label:'Not assessed'};
  if(status==='revealed')return {tone:'review',icon:'i',label:'Solution shown'};
  return {tone:'review',icon:'?',label:'Review your answer'};
}
export function feedbackAttributes(feedback){
  return ' data-feedback="'+(tones.has(feedback?.tone)?feedback.tone:'review')+'"';
}
export function renderFeedbackLabel(feedback,label=feedback?.label??'Review your answer'){
  const icon=tones.has(feedback?.tone)?feedback.icon:'?';
  return '<span class="assessment-icon" aria-hidden="true">'+esc(icon)+'</span><span>'+esc(label)+'</span>';
}
