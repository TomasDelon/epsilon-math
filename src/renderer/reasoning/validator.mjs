// Narrow, conservative checker for real univariate rational expressions.
// MathJSON is parsed BEFORE canonicalization, so cancelled denominators are not
// silently lost. The original epsilon exact rational checker remains authoritative.
import {ComputeEngine} from '@cortex-js/compute-engine';
import {inspectDomainDeclaration, givenDomainLatex} from './domain-declarations.mjs';
import {value, checkAnswer} from '../math.js';

const ce = new ComputeEngine();
const limit = 1000;
const MAX_ROWS = 24;
class Refusal extends Error {
  constructor(status, message){ super(message); this.status=status; }
}
const refuse=(status,message)=>{throw new Refusal(status,message);};
const unverified=message=>refuse('unknown',message);
const trimTex=s=>s.trim().replace(/\\(?:qquad|quad|enspace|thinspace|medspace|thickspace)\b|\\[,;:!]/g,' ').trim();
const isHead=(n,h)=>Array.isArray(n)&&n[0]===h;
function exactPolynomial(p){
  const out=new Map();
  for(const [key,c] of p){
    const degrees=key.split(',').map(Number);
    if(degrees.slice(1).some(Boolean)||!Number.isInteger(degrees[0])||degrees[0]<0||degrees[0]>40)
      unverified('Only rational expressions in x are supported by this checker.');
    if(c)out.set(degrees[0],c);
  }
  return out;
}
function exact(s){
  if(s.length>limit)unverified('This expression exceeds the exact checker’s current size limit.');
  try{const r=value(s);return {n:exactPolynomial(r.n),d:exactPolynomial(r.d)};}
  catch(e){if(e instanceof Refusal)throw e;if(/Division by zero/.test(e.message))refuse('domain','Division by zero.');unverified(e.message);}
}
function checkSize(p){
  for(const [k,c] of p)if(k>160||c.toString(2).length>8192)unverified('Exact arithmetic limit exceeded.');
  return p;
}
function plus(a,b,sgn=1n){
  const p=new Map(a);
  for(const [k,c] of b){const next=(p.get(k)||0n)+sgn*c;if(next)p.set(k,next);else p.delete(k);}
  return checkSize(p);
}
function mul(a,b){
  const p=new Map();
  for(const [k,c] of a)for(const [l,d] of b){const z=k+l;const n=(p.get(z)||0n)+c*d;if(n)p.set(z,n);else p.delete(z);}
  return checkSize(p);
}
function diff(p){return new Map([...p].filter(([k])=>k>0).map(([k,c])=>[k-1,BigInt(k)*c]));}
function derivative(r){return {n:plus(mul(diff(r.n),r.d),mul(r.n,diff(r.d)),-1n),d:mul(r.d,r.d)};}
function equal(a,b){return plus(mul(a.n,b.d),mul(b.n,a.d),-1n).size===0;}
const degree=p=>p.size?Math.max(...p.keys()):-1;
const sign=n=>n<0n?-1:n>0n?1:0;
function evaluatePolynomial(p,x){let s=0n;for(let i=degree(p);i>=0;i--)s=s*x+(p.get(i)||0n);return s;}
function divideLinear(p,e){
  const q=new Map();let carry=0n;
  for(let k=degree(p);k>0;k--){carry=(p.get(k)||0n)+carry*e;if(carry)q.set(k-1,carry);}
  return q;
}
// Exact root existence for constants, linear and quadratic polynomials.
// Factored products and positive integer powers are also handled compositionally.
// Higher-degree unfactored expressions are UNKNOWN, never assumed safe.
function zeros(p,domain){
  let n=degree(p);
  if(n<0)return 'yes';
  if(n===0)return 'no';
  if(domain.interval){
    const [l,h]=domain.interval.map(BigInt);
    const a=evaluatePolynomial(p,l),b=evaluatePolynomial(p,h);
    if(a===0n||b===0n||sign(a)!==sign(b))return 'yes';
    if(n===1)return 'no';
    if(n===2){
      const A=p.get(2),B=p.get(1)||0n,C=p.get(0)||0n;
      // Vertex v = -B/(2A). Compare without floating point.
      const den=2n*A, num=-B;
      const inside=den>0n?l*den<=num&&num<=h*den:h*den<=num&&num<=l*den;
      if(!inside)return 'no';
      const vertexSign=sign(4n*A*C-B*B)*sign(A);
      return vertexSign===0||vertexSign!==sign(a)?'yes':'no';
    }
    return 'unknown';
  }
  let q=new Map(p);
  for(const v of domain.exclude||[]){
    const e=BigInt(v);
    while(degree(q)>0&&evaluatePolynomial(q,e)===0n)q=divideLinear(q,e);
  }
  n=degree(q);
  if(n<0)return 'yes';
  if(n===0)return 'no';
  if(n===1)return 'yes';
  if(n===2){
    const A=q.get(2),B=q.get(1)||0n,C=q.get(0)||0n;
    return B*B-4n*A*C>=0n?'yes':'no';
  }
  return n%2===1?'yes':'unknown';
}
function combineDomain(...states){return states.includes('domain')?'domain':states.includes('unknown')?'unknown':'valid';}
function combineZeros(items){return items.includes('yes')?'yes':items.includes('unknown')?'unknown':'no';}
function restriction(z){return z==='yes'?'domain':z==='unknown'?'unknown':'valid';}
function exponent(r){
  if(degree(r.n)>0||degree(r.d)>0)unverified('Only bounded integer exponents are supported.');
  const n=r.n.get(0)||0n,d=r.d.get(0)||0n;
  if(!d||n%d||n/d>10n||n/d< -10n)unverified('Only integer exponents from −10 to 10 are supported.');
  return Number(n/d);
}
function numeric(node){
  if(typeof node==='number'&&Number.isFinite(node)&&(!Number.isInteger(node)||Number.isSafeInteger(node)))return String(node);
  if(node&&typeof node==='object'&&!Array.isArray(node)&&typeof node.num==='string'&&Object.keys(node).length===1)return node.num;
  return null;
}
function parseRaw(latex){
  const s=trimTex(latex);
  if(!s||s.length>limit)refuse('incomplete',s?'This line is too long.':'Complete the mathematical expression.');
  if(/\\(?:placeholder|square|Box)\b/.test(s))refuse('incomplete','Fill every blank before checking.');
  if(/\\(?:begin|end|text|operatorname|newcommand|def|html|href|class|style)\b/.test(s)){
    // Text belongs to a separate text row; do not strip commands and silently change meaning.
    unverified('This notation is outside the rational-expression checker. Use a text line for prose.');
  }
  let p;
  try{p=ce.parse(s,{canonical:false});}catch{refuse('incomplete','The expression could not be parsed.');}
  if(!p||!p.isValid)refuse('incomplete','Complete the expression or correct its notation.');
  return p.json;
}
function isReference(node,task){
  return task.kind==='derivative'&&JSON.stringify(node)===JSON.stringify(['Apply',['Derivative',task.symbol,1],'x']);
}
// Compute Engine treats an unknown f(x) as implicit multiplication, while
// some built-in names (including C) parse as a function application. Recognize
// only the authored name with the complete parenthesized argument x. Never
// bind a learner's definition into the engine or change the authored function.
function isAuthoredFunction(node,task){
  if(task.kind!=='derivative'||typeof task.symbol!=='string'||!task.symbol)return false;
  const arg=n=>n==='x'||isHead(n,'Delimiter')&&n.length===2&&n[1]==='x';
  if(isHead(node,task.symbol)&&node.length===2&&arg(node[1]))return true;
  if(isHead(node,'Apply')&&node.length===3&&node[1]===task.symbol&&arg(node[2]))return true;
  return isHead(node,'InvisibleOperator')&&node.length===3&&node[1]===task.symbol&&
    isHead(node[2],'Delimiter')&&node[2].length===2&&node[2][1]==='x';
}
function compile(node,task,budget={left:200},depth=0,allowDerivative=true){
  if(--budget.left<0||depth>32)unverified('Expression complexity limit exceeded.');
  const compileChild=n=>compile(n,task,budget,depth+1,allowDerivative);
  function build(s,children=[],extra='valid',zero=null,unfinished=false,reference=false){
    const r=exact(s);
    return {syntax:s,rat:r,domain:combineDomain(extra,...children.map(c=>c.domain)),
      zero:zero??zeros(r.n,task.domain),unfinished:unfinished||children.some(c=>c.unfinished),
      reference,raw:node};
  }
  const number=numeric(node);
  if(number!==null){
    if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(number)||number.length>35)unverified('Only exact bounded decimal or integer literals are supported.');
    return build('('+number+')');
  }
  if(node==='x')return build('x');
  if(isReference(node,task)){
    if(!allowDerivative||depth!==0)unverified('A named derivative is supported only as a complete equality term.');
    return build(task.answer,[],'valid',null,true,true);
  }
  if(!Array.isArray(node)||typeof node[0]!=='string')unverified('This mathematical expression is outside the supported scope.');
  const [head,...args]=node;
  if(head==='Delimiter'&&args.length===1)return compileChild(args[0]);
  if(head==='D'||head==='Derivative'){
    if(!allowDerivative)unverified('Compute Engine did not resolve this derivative.');
    if(head==='D'&&(args.length!==2||args[1]!=='x')||head==='Derivative'&&!(args.length===1||args.length===2&&args[1]===1))
      unverified('Only first derivatives with respect to x are supported.');
    const inner=compileChild(args[0]);
    if(inner.domain==='domain')refuse('domain','The expression being differentiated is undefined on part of the given domain.');
    if(inner.reference)unverified('Higher derivatives of a named function are not supported.');
    let symbolic;
    try{symbolic=ce.box(['D',ce.parse(inner.syntax).json,'x']).evaluate().json;}
    catch{unverified('Compute Engine could not evaluate this derivative.');}
    const result=compile(symbolic,task,budget,depth+1,false);
    if(!equal(result.rat,derivative(inner.rat)))unverified('The symbolic derivative was not confirmed by the exact arithmetic checker.');
    return {...result,domain:combineDomain(inner.domain,result.domain),unfinished:true,reference:false,raw:node};
  }
  if(head==='Negate'&&args.length===1){const a=compileChild(args[0]);return build('(-'+a.syntax+')',[a],'valid',a.zero);}
  if((head==='Add'||head==='Multiply'||head==='InvisibleOperator')&&args.length>=2){
    const children=args.map(compileChild),product=head!=='Add';
    return build('('+children.map(c=>c.syntax).join(product?'*':'+')+')',children,'valid',product?combineZeros(children.map(c=>c.zero)):null);
  }
  if(head==='Subtract'&&args.length===2){
    const [a,b]=args.map(compileChild);return build('('+a.syntax+'-'+b.syntax+')',[a,b]);
  }
  if((head==='Divide'||head==='Rational')&&args.length===2){
    const [a,b]=args.map(compileChild);return build('('+a.syntax+'/'+b.syntax+')',[a,b],restriction(b.zero),a.zero);
  }
  if(head==='Power'&&args.length===2){
    const [a,b]=args.map(compileChild),k=exponent(b.rat);
    const extra=k<0?restriction(a.zero):k===0&&a.zero!=='no'?'unknown':'valid';
    return build('('+a.syntax+'^('+k+'))',[a,b],extra,k>0?a.zero:'no');
  }
  unverified('Unsupported operation: '+head+'.');
}
function flattenEquality(n){
  return isHead(n,'Equal')?n.slice(1).flatMap(flattenEquality):[n];
}
const safeCompare=(a,b)=>{
  if(a?.domain==='domain'||b?.domain==='domain')return 'domain';
  if(!a||!b||!a.rat||!b.rat)return 'unknown';
  if(a.domain==='unknown'||b.domain==='unknown')return 'unknown';
  try{return equal(a.rat,b.rat)?'valid':'invalid';}
  catch{return 'unknown';}
};
function compileSafely(node,task){
  try{return compile(node,task);}
  catch(e){return {raw:node,domain:e.status||'unknown',message:e.message||'Unable to verify.',rat:null};}
}
const statusOf=(...ss)=>ss.includes('domain')?'domain':ss.includes('invalid')?'invalid':ss.includes('unknown')?'unknown':ss.includes('incomplete')?'incomplete':'valid';
const messages={
  valid:'The equality is valid on the given domain.',
  invalid:'This transformation changes the value of the expression.',
  domain:'This expression introduces an undefined value in the original domain.',
  unknown:'This step could not be verified reliably.',
  incomplete:'Complete the mathematical notation before checking.'
};
function rawSignature(a,task){return meaningfulSignature(a?.raw,task);}
// Presentation is deliberately checked on raw MathJSON, not on the canonical
// expression. A sum of fractions, an uncancelled factor or an unevaluated
// product must not become the requested final form through simplification.
// This small policy handles an authored quotient of expanded polynomials
// with integer coefficients, accepting reordered terms and TeX aliases.
function unwrapForm(node){
  while(isHead(node,'Delimiter')&&node.length===2)node=node[1];
  return node;
}
function writtenInteger(node){
  node=unwrapForm(node);
  const number=numeric(node);
  if(number!==null&&/^-?\d+(?:\.0+)?$/.test(number)&&number.length<=35)
    return BigInt(number.split('.')[0]);
  if(isHead(node,'Negate')&&node.length===2){
    const value=numeric(unwrapForm(node[1]));
    if(value!==null&&/^\d+(?:\.0+)?$/.test(value)&&value.length<=35)
      return -BigInt(value.split('.')[0]);
  }
  return null;
}
function writtenPower(node){
  node=unwrapForm(node);
  if(node==='x')return 1;
  if(isHead(node,'Power')&&node.length===3&&unwrapForm(node[1])==='x'){
    const n=writtenInteger(node[2]);
    if(n!==null&&n>=2n&&n<=10n)return Number(n);
  }
  return null;
}
function writtenMonomial(node){
  node=unwrapForm(node);
  const constant=writtenInteger(node);
  if(constant!==null)return {degree:0,coefficient:constant};
  const power=writtenPower(node);
  if(power!==null)return {degree:power,coefficient:1n};
  if(isHead(node,'Negate')&&node.length===2){
    const term=writtenMonomial(node[1]);
    return term?{...term,coefficient:-term.coefficient}:null;
  }
  if((isHead(node,'Multiply')||isHead(node,'InvisibleOperator'))&&node.length===3){
    for(const [a,b] of [[node[1],node[2]],[node[2],node[1]]]){
      const coefficient=writtenInteger(a),degree=writtenPower(b);
      if(coefficient!==null&&coefficient!==0n&&degree!==null)
        return {degree,coefficient};
    }
  }
  return null;
}
function polynomialForm(node){
  const terms=new Map();
  function visit(term,sign=1n){
    term=unwrapForm(term);
    if(isHead(term,'Add')&&term.length>=3)
      return term.slice(1).every(t=>visit(t,sign));
    if(isHead(term,'Subtract')&&term.length===3)
      return visit(term[1],sign)&&visit(term[2],-sign);
    const m=writtenMonomial(term);
    if(!m||m.coefficient===0n||terms.has(m.degree))return false;
    terms.set(m.degree,m.coefficient*sign);
    return true;
  }
  if(!visit(node)||!terms.size)return null;
  return [...terms].sort((a,b)=>a[0]-b[0]).map(([degree,c])=>degree+':'+c.toString()).join(';');
}
function matchesTargetFraction(actual,expected){
  actual=unwrapForm(actual);expected=unwrapForm(expected);
  if(!isHead(actual,'Divide')||!isHead(expected,'Divide')||actual.length!==3||expected.length!==3)return false;
  const [numerator,denominator]=actual.slice(1).map(polynomialForm);
  const [targetNumerator,targetDenominator]=expected.slice(1).map(polynomialForm);
  return numerator!==null&&denominator!==null&&numerator===targetNumerator&&denominator===targetDenominator;
}

export function validateReasoning(rows,task){
  const empty={canReveal:false,final:'incomplete',reasoning:'not-shown',completion:'unfinished',rows:[],firstIssue:null,
    presentationReminders:[],evidence:{verifiedTransformations:0,writtenJustification:false}};
  if(!TASKS_VALID(task)||!Array.isArray(rows)||rows.length>MAX_ROWS)return {...empty,message:'Unsupported exercise or too many lines.'};
  const nonempty=rows.map((r,index)=>({...r,index})).filter(r=>typeof r.value==='string'&&r.value.trim());
  if(nonempty.some(r=>r.value.length>limit))return {...empty,message:'A line is too long.'};
  const declarations=new Map();
  for(const row of nonempty){
    if(row.kind!=='math'&&row.kind!=='text')continue;
    const declaration=inspectDomainDeclaration(row.value,task.domain);
    if(declaration)declarations.set(row.index,declaration);
  }
  // Stating assumptions is not itself a solution. In particular, a wrong or
  // incomplete domain claim must not unlock the worked derivative.
  if(!nonempty.some(r=>r.kind==='math'&&!declarations.has(r.index)))
    return {...empty,message:'Write your mathematical answer first.'};
  const declarationStatus=[...declarations.values()].some(d=>d.status!=='valid')?'review':
    declarations.size?'stated':'missing';
  const presentationReminders=task.recommendDomainDeclaration&&declarationStatus==='missing'?
    [{code:'missing-domain',message:'Presentation reminder: state the variable’s domain at the beginning of your solution.',latex:givenDomainLatex(task.domain)}]:[];
  const expected=compile(parseRaw(task.answer),task);
  let previous=null,linked=false,chainEvidence=0,hadMath=false,hadText=false;
  const reports=[];
  for(const row of nonempty){
    if(declarations.has(row.index)){
      const declaration=declarations.get(row.index);
      reports.push({index:row.index,kind:'declaration',...declaration,relations:[],goalLinked:false});
      continue;
    }
    if(row.kind==='text'){hadText=true;reports.push({index:row.index,status:'unknown',message:'Written justification requires review.',kind:'text'});continue;}
    if(row.kind!=='math')return {...empty,message:'Unsupported line type.'};
    const raw=row.value.trim(),continuation=raw.startsWith('=');
    let parsed;
    try{parsed=parseRaw(continuation?raw.slice(1):raw);}
    catch(e){
      if(e.status==='incomplete')return {...empty,rows:[{index:row.index,status:'incomplete',message:e.message}],message:e.message,firstIssue:row.index};
      reports.push({index:row.index,status:'unknown',message:e.message,kind:'math',relations:[]});
      previous=null;linked=false;hadMath=true;continue;
    }
    const explicit=isHead(parsed,'Equal'),rawTerms=flattenEquality(parsed);
    if(!continuation&&explicit&&isAuthoredFunction(rawTerms[0],task)){
      const source=compileSafely(parseRaw(task.source),task);
      const terms=[source,...rawTerms.slice(1).map(n=>compileSafely(n,task))];
      const relations=terms.slice(1).map((term,i)=>{
        const status=safeCompare(terms[i],term);
        return {status,message:messages[status]};
      });
      const status=statusOf(...terms.map(t=>t.domain),...relations.map(r=>r.status));
      reports.push({index:row.index,kind:'definition',status,relations,goalLinked:false,mathJSON:parsed,
        message:status==='valid'?'This restates the given function. It is not the requested derivative.':
          status==='invalid'?'This definition does not match the given function. The original function is still used.':messages[status]});
      continue;
    }
    const terms=rawTerms.map(n=>compileSafely(n,task));
    if(!terms.length)return {...empty,message:'Complete the equality.'};
    let status=statusOf(...terms.map(t=>t.domain)),relations=[],goalLinked=false;
    const first=terms[0], last=terms.at(-1);
    // Each explicit independent equality is checked on its own. This accepts
    // auxiliary calculations without confusing them with the main derivation.
    function relation(a,b,goal=false){
      const s=safeCompare(a,b);relations.push({status:s,message:messages[s]});
      if(goal&&!a?.reference&&!b?.reference&&rawSignature(a,task)!==rawSignature(b,task)&&s==='valid')chainEvidence++;
      return s;
    }
    if(continuation){
      if(!hadMath)return {...empty,message:'The first line cannot begin with an equals sign.',firstIssue:row.index};
      goalLinked=linked;
      status=statusOf(status,relation(previous,first,goalLinked));
    }else if(explicit){
      goalLinked=first.reference||safeCompare(first,expected)==='valid';
      if(previous&&linked&&safeCompare(first,previous)==='valid')goalLinked=true;
    }else{
      // A standalone expression is a candidate result. Consecutive bare
      // expressions continue a goal-linked chain; no method is pre-supplied.
      if(previous&&linked){goalLinked=true;status=statusOf(status,relation(previous,first,true));}
      else {goalLinked=true;const compare=safeCompare(first,expected);status=statusOf(status,compare);}
    }
    for(let i=1;i<terms.length;i++)status=statusOf(status,relation(terms[i-1],terms[i],goalLinked));
    const domainMessage=terms.find(t=>t.message)?.message;
    reports.push({index:row.index,kind:'math',status,relations,goalLinked,
      message:domainMessage||((status==='valid'&&!relations.length)?'Expression verified.':messages[status]||messages.unknown),
      mathJSON:parsed});
    previous=last;linked=goalLinked;hadMath=true;
  }
  if(!hadMath)return {...empty,rows:reports,firstIssue:reports.find(r=>r.status!=='valid')?.index??null,
    declarationStatus,presentationReminders,message:'The given function is a starting point. Calculate the requested derivative before checking.',
    completion:'unfinished',evidence:{verifiedTransformations:0,writtenJustification:hadText}};
  let final=safeCompare(previous,expected);
  const equivalent=final==='valid';
  let unfinishedMessage=null;
  if(equivalent&&previous.unfinished)
    unfinishedMessage='Finish the calculation. The derivative or another operation is still unevaluated.';
  if(equivalent&&!unfinishedMessage&&task.kind==='expand'){
    const form=checkAnswer(previous.syntax,{answer:task.answer,cat:'coefficient'});
    if(form.form===false)unfinishedMessage='Expand the parentheses and collect like terms.';
  }
  if(equivalent&&!unfinishedMessage&&task.finalForm==='target-fraction'&&!matchesTargetFraction(previous.raw,expected.raw))
    unfinishedMessage='Express the result in the single simplified fraction required by the question.';
  if(unfinishedMessage)final='unfinished';
  else if(final==='valid')final='correct';
  if(final==='invalid'||final==='domain')final='incorrect';
  const invalid=reports.some(r=>r.status==='invalid'||r.status==='domain');
  const unknown=reports.some(r=>r.status==='unknown');
  const reasoning=invalid?'invalid':unknown||hadText?'unverified':chainEvidence>0&&equivalent?'verified':equivalent||nonempty.filter(r=>r.kind==='math').length===1?'result-only':'unverified';
  const needsReasoning=task.requiresReasoning&&final==='correct'&&reasoning==='result-only';
  const firstIssue=reports.find(r=>r.status==='invalid'||r.status==='domain'||r.status==='unknown')?.index??null;
  const completion=invalid||final==='incorrect'?'incorrect':unfinishedMessage||needsReasoning?'unfinished':unknown||hadText||final==='unknown'?'unverified':final==='correct'?'complete':'unverified';
  const canReveal=!unfinishedMessage&&!needsReasoning;
  // Do not turn a valid intermediate expression into a completed answer.
  // Leave the student's draft editable; no worked correction is revealed.
  let message=unfinishedMessage?'Equivalent, but unfinished. '+unfinishedMessage:
    needsReasoning?'The final expression is correct. Show your mathematical calculation before finishing.':null;
  if(message&&invalid)message+=' An earlier equality also needs correction.';
  return {canReveal,final,reasoning,completion,message,rows:reports,firstIssue,
    declarationStatus,presentationReminders,
    evidence:{verifiedTransformations:chainEvidence,writtenJustification:hadText}};

}
function TASKS_VALID(task){return !!task&&typeof task.answer==='string'&&typeof task.source==='string'&&['derivative','expand'].includes(task.kind)&&!!task.domain;}


// Integration guard: author errors are not learner errors. Use the same exact
// arithmetic as line checking, with the original authored domain, to validate
// the reference before the UI can award or disclose anything.
export function inspectReasoningTask(task){
  const unavailable=message=>({valid:false,message});
  if(!TASKS_VALID(task)||task.source.length>limit||task.answer.length>limit)
    return unavailable('The exercise reference is outside the supported scope. No grade was assigned.');
  if(task.kind==='derivative'&&!/^[A-Za-z]$/.test(task.symbol||''))
    return unavailable('The authored function name needs review. No grade was assigned.');
  if(task.finalForm!==undefined&&task.finalForm!=='target-fraction')
    return unavailable('The requested final-form policy needs review. No grade was assigned.');
  const domain=task.domain;
  const interval=Array.isArray(domain.interval)&&domain.interval.length===2&&domain.interval.every(Number.isSafeInteger)&&
    domain.interval[0]<domain.interval[1]&&!domain.exclude;
  const excluded=!domain.interval&&Array.isArray(domain.exclude)&&domain.exclude.length<=12&&domain.exclude.every(Number.isSafeInteger);
  if(!interval&&!excluded)
    return unavailable('The authored domain needs review. This checker supports closed integer intervals or the reals excluding integer points.');
  try{
    const source=compile(parseRaw(task.source),task,{left:200},0,false);
    const expected=compile(parseRaw(task.answer),task,{left:200},0,false);
    if(source.domain!=='valid'||expected.domain!=='valid'||source.unfinished||expected.unfinished)
      return unavailable('The authored expression or its domain needs review. No grade was assigned.');
    const derived=task.kind==='derivative'?derivative(source.rat):source.rat;
    if(!equal(derived,expected.rat))
      return unavailable('The authored answer does not match the given function. No grade was assigned.');
    if(task.finalForm==='target-fraction'&&!matchesTargetFraction(expected.raw,expected.raw))
      return unavailable('The authored final fraction needs review. No grade was assigned.');
    return {valid:true};
  }catch{
    return unavailable('The exercise reference could not be verified reliably. No grade was assigned.');
  }
}

// A different-looking target alone is not evidence that the source was
// differentiated. Count only complete derivative terms of a source-equivalent
// expression on a valid goal-linked row. The UI still says bounded checks,
// never that an arbitrary proof or a conceptual method has been certified.
export function sourceLinkedDerivativeEvidence(report,task){
  if(task.kind!=='derivative')return 0;
  try{
    const source=compile(parseRaw(task.source),task,{left:200},0,false);
    let count=0;
    for(const row of report.rows||[]){
      if(row.kind!=='math'||row.status!=='valid'||!row.goalLinked||!row.mathJSON)continue;
      for(let node of flattenEquality(row.mathJSON)){
        node=unwrapForm(node);
        if(!isHead(node,'D')&&!isHead(node,'Derivative'))continue;
        const inner=compile(node[1],task,{left:200},0,false);
        if(safeCompare(inner,source)==='valid')count++;
      }
    }
    return count;
  }catch{return 0;}
}


// Discount neutral padding and restatements when counting written
// transformations. This does not claim that every remaining equality proves a
// differentiation method; it only avoids counting *1, +0, /1, reordering and
// equivalent presentation syntax as new mathematical work.
function meaningfulSignature(raw,task){
  const scalarCache=new Map();
  function scalar(node,n){
    const key=JSON.stringify(node);
    if(!scalarCache.has(key)){
      try{
        const term=compile(node,task,{left:200},0,false);
        const constant=term.domain==='valid'&&degree(term.rat.n)<=0&&degree(term.rat.d)<=0;
        scalarCache.set(key,constant?{n:term.rat.n.get(0)||0n,d:term.rat.d.get(0)||0n}:null);
      }catch{scalarCache.set(key,null);}
    }
    const value=scalarCache.get(key);
    return value&&value.n===BigInt(n)*value.d;
  }
  const ZERO=['Number','0','1'],ONE=['Number','1','1'];
  const negate=node=>Array.isArray(node)&&node[0]==='Negate'?node[1]:
    Array.isArray(node)&&node[0]==='Number'?['Number',String(-BigInt(node[1])),node[2]]:['Negate',node];
  function sum(terms){
    const flat=terms.flatMap(n=>Array.isArray(n)&&n[0]==='Add'?n.slice(1):[n]);
    flat.sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);
    return flat.length===0?ZERO:flat.length===1?flat[0]:['Add',...flat];
  }
  function visit(node){
    node=unwrapForm(node);
    const number=numeric(node);
    if(number!==null){
      const r=exact(number),n=r.n.get(0)||0n,d=r.d.get(0)||0n;
      return ['Number',String(n),String(d)];
    }
    if(!Array.isArray(node))return node;
    const [head,...args]=node;
    if(head==='Negate'&&args.length===1)return negate(visit(args[0]));
    if(head==='Add')return sum(args.filter(a=>!scalar(a,0)).map(visit));
    if(head==='Subtract'&&args.length===2){
      const [a,b]=args;
      return sum([...(scalar(a,0)?[]:[visit(a)]),...(scalar(b,0)?[]:[negate(visit(b))])]);
    }
    if(['Multiply','InvisibleOperator'].includes(head)){
      if(args.some(a=>scalar(a,0)))return ZERO;
      let negative=false;
      const terms=[];
      for(const a of args){
        if(scalar(a,1))continue;
        if(scalar(a,-1)){negative=!negative;continue;}
        const n=visit(a);
        if(Array.isArray(n)&&n[0]==='Multiply')terms.push(...n.slice(1));else terms.push(n);
      }
      terms.sort((a,b)=>JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0);
      const product=terms.length===0?ONE:terms.length===1?terms[0]:['Multiply',...terms];
      return negative?negate(product):product;
    }
    if(['Divide','Rational'].includes(head)&&args.length===2&&scalar(args[1],1))return visit(args[0]);
    if(head==='Power'&&args.length===2&&scalar(args[1],1))return visit(args[0]);
    return [head,...args.map(visit)];
  }
  try{return JSON.stringify(visit(raw));}catch{return JSON.stringify(raw);}
}
