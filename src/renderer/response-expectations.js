// Presentation of existing answer obligations, not a second grading contract.
// Course drills ask for one response; whole-question tasks explicitly request
// calculations or justification. Automatic coverage never determines that choice.
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const expectation=(kind,title,detail,placeholder,review=null)=>Object.freeze({
  kind,title,detail,placeholder,review,checkLabel:review==='answer'?'Review answer':'Check answer',
});
const RESULT=expectation('result','Final answer only','Enter the requested number or expression. No written steps are needed.','Enter your final answer…');
const NUMBER=expectation('result','Final answer only','Enter the requested number. No written steps are needed.','Enter your final answer…');
const EXPRESSION=expectation('expression','Final expression only','Enter the exact expression in the form requested. No written steps are needed.','Enter your final expression…','answer');
const RECALL=expectation('recall','Write the formula','Enter the expression or formula requested above. No intermediate calculations are needed.','Enter the requested expression…');
const CHOICE=expectation('choice','Choose one answer','Select the option that answers the question. No written explanation is needed.','Choose an answer…');
const SET=expectation('set','Give the complete set','Enter every requested value or interval, including the correct endpoints. No written steps are needed.','Enter the complete set…');
const CALCULATION=expectation('calculation','Show your calculations','Write your mathematical steps and final result. You do not need to explain every step in words.','Start writing your calculation…');
const EQUATION=expectation('calculation','Show your calculations','Write your calculations and finish with the complete solution set. Include any domain restrictions requested in the question.','Start solving the equation…');
const JUSTIFICATION=expectation('justification','Justify your answer','Give your conclusion and the mathematical reasoning that supports it. Use words where they help explain your argument.','Start writing your explanation…','answer');
const SKETCH=expectation('sketch','Draw the graph','Draw your answer on the labelled axes. No written explanation is required here.','Start drawing…','answer');
const SIGN=expectation('sign-table','Complete the sign table','Enter all required points and signs, including zeros and excluded points. No separate written explanation is required here.','');
const VARIATION=expectation('variation-table','Complete the variation table','Enter the points, function values and directions of change requested by the question. No separate written explanation is required here.','');
const QUANTITIES=expectation('quantities','Give the quantities and units','Enter both requested quantities and select their units. No additional written explanation is required here.','Enter the requested quantity…');
const FIELDS=expectation('fields','Complete the labelled fields','Fill each field with the expression or value it asks for.','Enter the requested expression…');

// The written course items already request a complete response with reasoning.
// Systems and exact root calculations do not need an essay; the other authored
// written objectives require an argument, interpretation or mathematical proof.
export function courseResponseExpectation(item){
  if(!item||typeof item.prompt!=='string')return null;
  if(Array.isArray(item.options)&&item.options.length)return CHOICE;
  if(item.inputType==='manual-sketch')return SKETCH;
  if(item.inputType==='manual-written'){
    if(item.skill==='F.system')return expectation('calculation','Show your calculations','Write your calculations and final ordered pair. You do not need to explain every step in words.','Start solving the system…','answer');
    if(item.skill==='Q.roots')return {...EQUATION,review:'answer',checkLabel:'Review answer'};
    return JUSTIFICATION;
  }
  if(item.inputType==='manual-expression')return EXPRESSION;
  if(item.inputType==='real-set')return SET;
  if(item.inputType&&item.inputType!=='number')return null;
  if(typeof item.answer!=='string')return null;
  if(item.activity==='recall')return RECALL;
  return item.inputType==='number'?NUMBER:RESULT;
}

export function partResponseExpectation(part){
  if(!part)return null;
  if(part.kind==='reasoning'){
    const task=part.task;
    if(!task||typeof task.requiresReasoning!=='boolean')return null;
    if(!task.requiresReasoning)return RESULT;
    if(task.kind==='solve')return EQUATION;
    if(task.kind==='final-expression')return {...CALCULATION,review:'method'};
    return CALCULATION;
  }
  if(part.kind==='written')return part.responseFormat==='calculation'?{...CALCULATION,review:'answer',checkLabel:'Review answer'}:JUSTIFICATION;
  if(part.kind==='dynamic-sign-table')return SIGN;
  if(part.kind==='dynamic-variation-table')return VARIATION;
  if(part.kind==='optimum'||part.kind==='quantities')return QUANTITIES;
  // Old multipart records keep their original field-by-field response layout.
  if(part.kind==='sign-table')return expectation('sign-table','Complete the labelled fields and table','Enter the requested expressions and values, then select a sign in each table cell.','');
  if(part.kind==='variation-table')return expectation('variation-table','Complete the variation table','Enter the requested function values and select a direction for each interval.','');
  if(part.kind==='expressions'&&Array.isArray(part.fields)&&part.fields.length)return part.fields.length>1?FIELDS:RESULT;
  return null;
}

export function renderResponseExpectation(value,{id='',exam=false}={}){
  if(!value)return '';
  const review=value.review==='answer'
    ?(exam?'After submitting the paper, compare your answer with the worked correction.':'After submitting, compare your answer with the worked correction.')
    :value.review==='method'
      ?(exam?'Your final result is checked after submitting the paper. Compare your method with the worked correction.':'Your final result is checked. Compare your method with the worked correction.')
      :'';
  return '<div class="response-expectation" role="note" aria-label="Expected answer" data-response-format="'+esc(value.kind)+'"'+(id?' id="'+esc(id)+'"':'')+'><p class="response-expectation-title"><strong>'+esc(value.title)+'</strong></p>'+(['result','choice','recall','fields'].includes(value.kind)?'':'<p class="response-expectation-detail">'+esc(value.detail)+'</p>')+(review?'<p class="response-expectation-review">'+esc(review)+'</p>':'')+'</div>';
}
