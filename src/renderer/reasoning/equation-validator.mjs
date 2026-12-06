// Bounded equation-solving checker. A line is a proposition about x, not an
// identity between expressions. Compare exact complete solution sets on the
// original domain; never infer equivalence from numerical samples.
import {ComputeEngine} from '@cortex-js/compute-engine';
import {value} from '../math.js';
import {inspectDomainDeclaration, givenDomainLatex} from './domain-declarations.mjs';

const ce=new ComputeEngine();
const LIMIT=1000,MAX_ROWS=24;
const is=(n,h)=>Array.isArray(n)&&n[0]===h;
const unwrap=n=>is(n,'Delimiter')&&n.length===2?unwrap(n[1]):n;
class CannotCheck extends Error{
  constructor(message,status='unknown'){super(message);this.status=status;}
}
const fail=(message,status)=>{throw new CannotCheck(message,status);};
const abs=n=>n<0n?-n:n;
function gcd(a,b){a=abs(a);b=abs(b);while(b){const t=a%b;a=b;b=t;}return a||1n;}
function rational(n,d=1n){
  if(!d)fail('Division by zero.','domain');
  const common=gcd(n,d),sign=d<0n?-1n:1n;
  return {n:n/common*sign,d:abs(d/common)};
}
const key=q=>q.n+'/'+q.d;
const compare=(a,b)=>a.n*b.d<b.n*a.d?-1:a.n*b.d>b.n*a.d?1:0;
function unique(values){return [...new Map(values.map(q=>[key(q),q])).values()].sort(compare);}
function sameSet(a,b){return a.length===b.length&&a.every((q,i)=>key(q)===key(b[i]));}
function degree(p){return p.size?Math.max(...p.keys()):-1;}
function checkedPolynomial(p){
  const out=new Map();
  for(const [powers,c] of p){
    const all=powers.split(',').map(Number);
    if(all.slice(1).some(Boolean)||all[0]<0||all[0]>40||c.toString(2).length>4096)
      fail('Only bounded rational expressions in x are supported.');
    if(c)out.set(all[0],c);
  }
  return out;
}
function exact(s){
  try{
    const r=value(s);
    return {n:checkedPolynomial(r.n),d:checkedPolynomial(r.d)};
  }catch(e){
    if(e instanceof CannotCheck)throw e;
    fail(e.message||'The expression could not be evaluated exactly.',/Division by zero/.test(e.message)?'domain':'unknown');
  }
}
function multiply(a,b){
  const p=new Map();
  for(const [i,x] of a)for(const [j,y] of b){
    if(i+j>40)fail('Polynomial degree limit exceeded.');
    const z=(p.get(i+j)||0n)+x*y;
    if(z.toString(2).length>8192)fail('Exact arithmetic limit exceeded.');
    if(z)p.set(i+j,z);else p.delete(i+j);
  }
  return p;
}
function subtract(a,b){
  const p=new Map(a);
  for(const [i,x] of b){const z=(p.get(i)||0n)-x;if(z)p.set(i,z);else p.delete(i);}
  return p;
}
function evaluateAt(p,q){
  const n=degree(p);if(n<0)return 0n;
  let out=0n;
  for(const [i,c] of p)out+=c*q.n**BigInt(i)*q.d**BigInt(n-i);
  return out;
}
function exactSquareRoot(n){
  if(n<0n)return null;
  if(n<2n)return n;
  let root=1n<<BigInt(Math.ceil(n.toString(2).length/2));
  while(true){const next=(root+n/root)/2n;if(next>=root)break;root=next;}
  return root*root===n?root:null;
}
function rationalRoots(p){
  const n=degree(p);
  if(n<0)fail('This equation has infinitely many candidates. Infinite solution sets are not supported yet.');
  if(n===0)return [];
  if(n===1)return [rational(-(p.get(0)||0n),p.get(1))];
  if(n!==2)fail('This checker supports equations of degree at most two.');
  const a=p.get(2),b=p.get(1)||0n,c=p.get(0)||0n,delta=b*b-4n*a*c;
  if(delta<0n)return [];
  const root=exactSquareRoot(delta);
  if(root===null)fail('This quadratic has irrational roots. Exact irrational solution sets need review.');
  return unique([rational(-b-root,2n*a),rational(-b+root,2n*a)]);
}
function parse(latex){
  const s=latex.trim();
  if(!s||s.length>LIMIT)fail(s?'This line is too long.':'Complete the expression.','incomplete');
  if(/\\(?:placeholder|square|Box)\b/.test(s))fail('Fill every blank before checking.','incomplete');
  if(/\\(?:text|operatorname|begin|end|def|newcommand|html|href|class|style)\b/.test(s))
    fail('This mixed notation needs review. Put written explanations on their own line.');
  let parsed;
  try{parsed=ce.parse(s,{canonical:false});}catch{fail('The expression could not be parsed.','incomplete');}
  if(!parsed||!parsed.isValid)fail('Complete the mathematical notation.','incomplete');
  return parsed.json;
}
function numberText(node){
  if(typeof node==='number'&&Number.isFinite(node)&&(!Number.isInteger(node)||Number.isSafeInteger(node)))return String(node);
  if(node&&typeof node==='object'&&!Array.isArray(node)&&Object.keys(node).length===1&&typeof node.num==='string')return node.num;
  return null;
}
// The restrictions list preserves denominators even when exact polynomial
// arithmetic cancels them. It is not replaced by a simplified CE expression.
function compile(node,budget={left:180},depth=0){
  if(--budget.left<0||depth>32)fail('Expression complexity limit exceeded.');
  node=unwrap(node);
  const number=numberText(node);
  function build(s,children=[],restrictions=[]){
    return {syntax:s,rat:exact(s),restrictions:[...children.flatMap(c=>c.restrictions),...restrictions]};
  }
  if(number!==null){
    if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(number)||number.length>35)fail('Use bounded exact integer or decimal numbers.');
    return build('('+number+')');
  }
  if(node==='x')return build('x');
  if(!Array.isArray(node))fail('Only the variable x and exact rational arithmetic are supported.');
  const [head,...args]=node,child=n=>compile(n,budget,depth+1);
  if(head==='Negate'&&args.length===1){const a=child(args[0]);return build('(-'+a.syntax+')',[a]);}
  if(['Add','Multiply','InvisibleOperator'].includes(head)&&args.length>=2){
    const all=args.map(child);return build('('+all.map(a=>a.syntax).join(head==='Add'?'+':'*')+')',all);
  }
  if(head==='Subtract'&&args.length===2){const [a,b]=args.map(child);return build('('+a.syntax+'-'+b.syntax+')',[a,b]);}
  if(['Divide','Rational'].includes(head)&&args.length===2){
    const [a,b]=args.map(child);return build('('+a.syntax+'/'+b.syntax+')',[a,b],[b.rat.n]);
  }
  if(head==='Power'&&args.length===2){
    const a=child(args[0]),b=constant(args[1]);
    if(b.d!==1n||b.n< -10n||b.n>10n)fail('Only integer powers from −10 to 10 are supported.');
    if(b.n===0n&&degree(a.rat.n)>0)fail('A variable expression to the zero power needs a domain review.');
    return build('('+a.syntax+'^('+b.n+'))',[a],b.n<0n?[a.rat.n]:[]);
  }
  if(head==='Sqrt'&&args.length===1){
    const a=child(args[0]);
    if(degree(a.rat.n)>0||degree(a.rat.d)>0)fail('Variable square roots require review.');
    return build('sqrt('+a.syntax+')',[a]);
  }
  fail('Unsupported operation in an equation: '+head+'.');
}
function constant(node){
  const a=compile(node);
  if(degree(a.rat.n)>0||degree(a.rat.d)>0)fail('A solution must be an explicit number.');
  return rational(a.rat.n.get(0)||0n,a.rat.d.get(0)||0n);
}
function inside(q,domain){
  if(domain.interval){
    const [lo,hi]=domain.interval.map(n=>rational(BigInt(n)));
    return compare(lo,q)<=0&&compare(q,hi)<=0;
  }
  return !(domain.exclude||[]).some(n=>compare(q,rational(BigInt(n)))===0);
}
function admissible(q,domain,restrictions){return inside(q,domain)&&restrictions.every(p=>evaluateAt(p,q)!==0n);}
function equation(node,domain){
  node=unwrap(node);
  if(!is(node,'Equal')||node.length!==3)fail('Write a complete equation, or use ⇔ between equivalent equations.');
  const left=compile(node[1]),right=compile(node[2]);
  const polynomial=subtract(multiply(left.rat.n,right.rat.d),multiply(right.rat.n,left.rat.d));
  const restrictions=[...left.restrictions,...right.restrictions,left.rat.d,right.rat.d];
  return {solutions:rationalRoots(polynomial).filter(q=>admissible(q,domain,restrictions)),restrictions};
}
function explicitSet(node){
  node=unwrap(node);
  if(node==='EmptySet')return [];
  if(!is(node,'Set'))return null;
  if(node.length>13)fail('This solution set is too large for the current checker.');
  return unique(node.slice(1).map(constant));
}
function isolatedSolution(node){
  node=unwrap(node);
  if(!is(node,'Equal')||node.length!==3)return null;
  if(unwrap(node[1])==='x')return constant(node[2]);
  if(unwrap(node[2])==='x')return constant(node[1]);
  return null;
}
function finalSet(node){
  node=unwrap(node);
  if(is(node,'Equal')&&node.length===3&&['S','S_calligraphic','S_roman'].includes(node[1])){
    const s=explicitSet(node[2]);if(s===null)fail('Write S as an explicit finite solution set.');return s;
  }
  if(is(node,'Element')&&node.length===3&&unwrap(node[1])==='x'){
    const s=explicitSet(node[2]);if(s===null)fail('Write the explicit finite solution set.');return s;
  }
  const set=explicitSet(node);if(set!==null)return set;
  if(is(node,'Or')){
    const values=[];
    const visit=n=>{
      n=unwrap(n);
      if(is(n,'Or')){n.slice(1).forEach(visit);return;}
      const q=isolatedSolution(n);if(q===null)fail('Write every alternative as x = a number.');values.push(q);
    };
    visit(node);return unique(values);
  }
  // x = an expression in x is an ordinary equation, not an isolated answer.
  if(is(node,'Equal')&&node.length===3&&(unwrap(node[1])==='x'||unwrap(node[2])==='x')){
    const other=unwrap(node[1])==='x'?node[2]:node[1];
    const candidate=compile(other);
    if(degree(candidate.rat.n)<=0&&degree(candidate.rat.d)<=0)return [constant(other)];
  }
  return null;
}
function structural(node){
  node=unwrap(node);return Array.isArray(node)?node.map(structural):node;
}
const signature=n=>JSON.stringify(structural(n));
function flattenEquivalence(node){return is(node,'Equivalent')?node.slice(1).flatMap(flattenEquivalence):[node];}
function validDomain(domain){
  return !!domain&&(Array.isArray(domain.interval)&&domain.interval.length===2&&domain.interval.every(Number.isSafeInteger)&&domain.interval[0]<=domain.interval[1]||
    !domain.interval&&(!domain.exclude||Array.isArray(domain.exclude)&&domain.exclude.length<=12&&domain.exclude.every(Number.isSafeInteger)));
}
const empty=(message)=>({canReveal:false,final:'incomplete',reasoning:'not-shown',completion:'unfinished',message,
  rows:[],firstIssue:null,presentationReminders:[],evidence:{verifiedTransformations:0,writtenJustification:false}});

/**
 * Exact finite real solution-set checking for rational equations whose
 * cross-multiplied numerator is linear or quadratic with rational roots.
 * No user declaration changes the authored domain. Not a general proof engine.
 */
export function validateEquationReasoning(rows,task){
  if(!task||task.kind!=='solve'||!task.equation||typeof task.equation.left!=='string'||typeof task.equation.right!=='string'||
    !validDomain(task.domain)||!Array.isArray(rows)||rows.length>MAX_ROWS)return empty('Unsupported equation exercise or too many lines.');
  const nonempty=rows.map((r,index)=>({...r,index})).filter(r=>typeof r.value==='string'&&r.value.trim());
  if(nonempty.some(r=>r.value.length>LIMIT))return empty('A line is too long.');
  let original,originalNode;
  try{
    originalNode=['Equal',parse(task.equation.left),parse(task.equation.right)];
    original=equation(originalNode,task.domain);
    if(task.solutions){
      if(!Array.isArray(task.solutions)||task.solutions.length>12)fail('Unsupported authored solution set.');
      const authored=unique(task.solutions.map(v=>constant(parse(String(v)))));
      if(!sameSet(original.solutions,authored))fail('The exercise solution metadata needs review. No grade was assigned.');
    }
  }catch(e){return {...empty(e.message),final:'unknown',reasoning:'unverified',completion:'unverified'};}
  const expected=original.solutions,reports=[],declarations=[];
  let evidence=0,hadText=false,hadAttempt=false,last=null;
  const seen=new Set([signature(originalNode)]);
  for(const row of nonempty){
    if(!['math','text'].includes(row.kind))return empty('Unsupported line type.');
    const declaration=inspectDomainDeclaration(row.value,task.domain);
    if(declaration){
      declarations.push(declaration);
      reports.push({index:row.index,kind:'declaration',...declaration,relations:[],goalLinked:false});continue;
    }
    if(row.kind==='text'){
      hadText=true;reports.push({index:row.index,kind:'text',status:'unknown',relations:[],goalLinked:false,message:'Written justification requires review.'});continue;
    }
    hadAttempt=true;
    let node;
    try{
      if(/^\s*=/.test(row.value))fail('Write the full equation. A leading equals sign does not connect two equations.','incomplete');
      node=parse(row.value);
      if(is(node,'Implies'))fail('Implication steps require review. This checker verifies equivalent solution sets, not general implications.');
      const propositions=flattenEquivalence(node),relations=[];
      for(const proposition of propositions){
        const claimed=finalSet(proposition),isFinal=claimed!==null;
        const solutions=isFinal?claimed:equation(proposition,task.domain).solutions;
        const correct=sameSet(solutions,expected);
        const status=correct?'valid':'invalid';
        let message=correct?'This equation has exactly the original solutions on the given domain.':
          'This step changes the solution set. Check for a lost solution or an extra candidate.';
        if(isFinal)message=correct?'The complete solution set is correct.':'This is not the complete solution set on the given domain.';
        relations.push({status,message});
        if(correct&&!isFinal){
          const current=signature(proposition);
          if(!seen.has(current)){evidence++;seen.add(current);}
        }
        last={correct,isFinal};
      }
      const status=relations.some(r=>r.status==='invalid')?'invalid':'valid';
      reports.push({index:row.index,kind:'math',status,relations,goalLinked:true,mathJSON:node,
        message:relations.find(r=>r.status!=='valid')?.message||relations.at(-1)?.message});
    }catch(e){
      const status=e.status||'unknown';
      if(status==='incomplete')return {...empty(e.message),rows:[...reports,{index:row.index,kind:'math',status,message:e.message}],firstIssue:row.index};
      reports.push({index:row.index,kind:'math',status,message:e.message,relations:[],goalLinked:false,mathJSON:node});
      last={correct:null,isFinal:false};
    }
  }
  if(!hadAttempt)return {...empty('Solve the equation and write the complete solution set.'),rows:reports};
  const invalid=reports.some(r=>r.status==='invalid'||r.status==='domain'),unknown=reports.some(r=>r.status==='unknown');
  const final=last?.correct===null||!last?'unknown':!last.correct?'incorrect':last.isFinal?'correct':'unfinished';
  const reasoning=invalid?'invalid':unknown||hadText?'unverified':evidence>0?'verified':'result-only';
  const needsReasoning=task.requiresReasoning&&final==='correct'&&reasoning==='result-only';
  const completion=invalid||final==='incorrect'?'incorrect':final==='unfinished'||needsReasoning?'unfinished':unknown||hadText||final==='unknown'?'unverified':'complete';
  const declarationStatus=declarations.some(d=>d.status!=='valid')?'review':declarations.length?'stated':'missing';
  const presentationReminders=task.recommendDomainDeclaration&&declarationStatus==='missing'?
    [{code:'missing-domain',message:'Presentation reminder: state the variable’s domain at the beginning of your solution.',latex:givenDomainLatex(task.domain)}]:[];
  const canReveal=final!=='unfinished'&&!needsReasoning;
  const message=final==='unfinished'?'The equations are equivalent. Finish by writing the complete solution set.':
    needsReasoning?'The solution set is correct. Show a mathematical calculation before finishing.':null;
  return {canReveal,final,reasoning,completion,message,rows:reports,
    firstIssue:reports.find(r=>r.status==='invalid'||r.status==='domain'||r.status==='unknown')?.index??null,
    declarationStatus,presentationReminders,evidence:{verifiedTransformations:evidence,writtenJustification:hadText}};
}


// Keep unsupported or inconsistent authored equations separate from incomplete
// learner input at the desktop boundary.
export function inspectEquationTask(task){
  const unavailable=message=>({valid:false,message});
  if(!task||task.kind!=='solve'||!task.equation||
    typeof task.equation.left!=='string'||typeof task.equation.right!=='string'||
    !validDomain(task.domain)||task.domain.interval&&task.domain.exclude)
    return unavailable('The authored equation or domain needs review. No grade was assigned.');
  try{
    const original=equation(['Equal',parse(task.equation.left),parse(task.equation.right)],task.domain);
    if(task.solutions!==undefined){
      if(!Array.isArray(task.solutions)||task.solutions.length>12)
        return unavailable('The authored solution set needs review. No grade was assigned.');
      const authored=unique(task.solutions.map(v=>constant(parse(String(v)))));
      if(!sameSet(original.solutions,authored))
        return unavailable('The authored solution set does not match the given equation. No grade was assigned.');
    }
    return {valid:true};
  }catch{
    return unavailable('The authored equation is outside the supported exact scope. No grade was assigned.');
  }
}
