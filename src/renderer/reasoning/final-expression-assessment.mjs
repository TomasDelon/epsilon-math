// A narrow bridge for whole questions whose methods are outside the r6 checker.
// It reuses the main exact expression grader. Intermediate work is always kept
// for review; a matching final expression never certifies the method.
import {parse,checkAnswer} from '../math.js';
const label=value=>value.replace(/\\(?:left|right|,|!|;|quad|qquad)/g,'').replace(/\\dfrac/g,'\\frac').replace(/\s+/g,'').replace(/_\{([^{}]+)\}/g,'_$1');
function containsVariable(node){return node.k==='var'||Boolean(node.a&&containsVariable(node.a))||Boolean(node.b&&containsVariable(node.b));}
function integerLiteral(node){while(['group','plus'].includes(node.k))node=node.a;return node.k==='num'&&/^\d+$/.test(node.v)?Number(node.v):null;}
function supported(node,variables){
 if(node.k==='num')return true;
 if(node.k==='var')return variables.includes(node.v);
 if(['group','plus','neg'].includes(node.k))return supported(node.a,variables);
 if(['+','-','*'].includes(node.k))return supported(node.a,variables)&&supported(node.b,variables);
 if(node.k==='/')return supported(node.a,variables)&&!containsVariable(node.b)&&supported(node.b,[]);
 if(node.k==='^'){
  const power=integerLiteral(node.b);
  return supported(node.a,variables)&&!containsVariable(node.b)&&supported(node.b,[])&&(!containsVariable(node.a)||power!==null&&power<=10);
 }
 if(['abs','sqrt'].includes(node.k))return !containsVariable(node.a)&&supported(node.a,[]);
 return false;
}
function finalCandidate(value,task,hasPriorMath){
 const terms=value.trim().split('=').map(term=>term.trim());
 if(!terms[0]){if(!hasPriorMath)throw Error('The first mathematical line cannot begin with an equals sign.');terms.shift();}
 if(!terms.length||terms.some(term=>!term))throw Error('Complete the final expression.');
 if(terms.length>1){
  const authoredLabel=task.finalLabels.some(name=>label(name)===label(terms[0]));
  const prior=authoredLabel?terms.slice(1,-1):terms.slice(0,-1);
  for(const term of prior)if(!supported(parse(term),task.variables))throw Error('This final notation requires review.');
 }
 const answer=terms.at(-1),ast=parse(answer);
 if(!supported(ast,task.variables))throw Error('This expression or its domain requires review.');
 return answer;
}
export function gradeFinalExpressionReasoning(rows,task){
 const nonempty=rows.map((row,index)=>({...row,index})).filter(row=>row.value.trim());
 const reports=nonempty.map(row=>({index:row.index,kind:row.kind,status:'unknown',relations:[],goalLinked:false,message:'This calculation or explanation requires manual review.'}));
 const result={canReveal:false,final:'unknown',reasoning:'unverified',completion:'unverified',message:'Review your intermediate calculations and method against the correction. No automatic method grade was assigned.',rows:reports,firstIssue:reports[0]?.index??null,presentationReminders:[],evidence:{verifiedTransformations:0,writtenJustification:nonempty.some(row=>row.kind==='text'),sourceLinkedDerivatives:0},scope:'authored-final-expression',evaluation:'review',methodCertified:false,authorIssue:false};
 try{
  if(typeof task.answer!=='string'||task.answer.length>1000||!Array.isArray(task.variables)||task.variables.some(v=>!['x','y'].includes(v))||!Array.isArray(task.finalLabels)||task.finalLabels.length>6||task.finalLabels.some(v=>typeof v!=='string'||v.length>100))throw Error('Unsupported authored final-answer contract.');
  if(!supported(parse(task.answer),task.variables)||!checkAnswer(task.answer,{answer:task.answer,cat:'group'}).valid)throw Error('Unsupported authored final answer.');
 }catch{return {...result,authorIssue:true,message:'The authored final answer requires review. No automatic check was assigned.'};}
 const maths=nonempty.filter(row=>row.kind==='math'),last=maths.at(-1);
 if(!last)return {...result,final:'incomplete',completion:'unfinished',evaluation:'pending',message:'Write your mathematical answer before submitting.'};
 try{
  const candidate=finalCandidate(last.value,task,maths.length>1);
  const checked=checkAnswer(candidate,{answer:task.answer,cat:'group'});
  if(!checked.valid)return {...result,message:'The final expression uses unsupported notation. Keep your work for review.'};
  result.final=!checked.correct?'incorrect':checked.form===false?'unfinished':'correct';
  result.message=result.final==='correct'?'The final expression matches the requested answer. Your method and intermediate steps still require review.':result.final==='incorrect'?'The final expression does not match the requested answer. Review it and your method against the correction.':'The final expression is equivalent but not fully evaluated. Review the calculation and method against the correction.';
  return result;
 }catch(error){return {...result,message:error.message+' Keep your work for manual review.'};}
}
