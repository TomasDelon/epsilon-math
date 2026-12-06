import {normalizeSetNotation} from './math-entry.js';
// Bounded exact real-set input: finite rational endpoints, intervals, points and unions.
// No evaluation of user code, numerical approximation or symbolic CAS.
const MINUS={inf:-1},PLUS={inf:1};
const gcd=(a,b)=>{a=a<0n?-a:a;b=b<0n?-b:b;while(b)[a,b]=[b,a%b];return a||1n;};
function rational(n,d=1n){if(!d)throw Error('An endpoint cannot have a zero denominator.');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return {n:n/g,d:d/g};}
function endpoint(raw){
  const s=raw.trim().toLowerCase().replace(/−/g,'-');
  if(['-inf','-infinity','-∞'].includes(s))return MINUS;
  if(['inf','+inf','infinity','+infinity','∞','+∞'].includes(s))return PLUS;
  if(s.length>40)throw Error('Endpoint is too long.');
  const f=s.match(/^([+-]?\d+)\/([+-]?\d+)$/);
  if(f)return rational(BigInt(f[1]),BigInt(f[2]));
  const m=s.match(/^([+-]?)(\d*)(?:\.(\d+))?$/);
  if(!m||!(m[2]||m[3]))throw Error('Use rational endpoints, such as -2, 1/3 or 2.5. Other exact forms can be self-checked.');
  const frac=m[3]||'',n=BigInt((m[2]||'0')+frac)*(m[1]==='-'?-1n:1n);
  return rational(n,10n**BigInt(frac.length));
}
function compare(a,b){
  if(a.inf||b.inf)return (a.inf||0)-(b.inf||0);
  const x=a.n*b.d-b.n*a.d;return x<0n?-1:x>0n?1:0;
}
function interval(lo,hi,lc,rc){
  const cmp=compare(lo,hi);
  if(lo.inf===1||hi.inf===-1||cmp>0)throw Error('Check the order of the interval endpoints.');
  if((lo.inf&&lc)||(hi.inf&&rc))throw Error('Infinity is never included.');
  if(cmp===0&&!(lc&&rc))return null;
  return {lo,hi,lc,rc};
}
const point=x=>{if(x.inf)throw Error('Infinity is not a real number.');return interval(x,x,true,true);};
function list(raw){
  const body=raw.slice(1,-1).trim();
  if(!body)return [];
  return body.split(/[;,]/).map(endpoint);
}
function excluding(points){
  const sorted=[...points].sort(compare), result=[];let left=MINUS;
  for(const p of sorted){if(p.inf)throw Error('Exclude finite real points only.');if(compare(left,p)<0)result.push(interval(left,p,false,false));left=p;}
  result.push(interval(left,PLUS,false,false));return result;
}
function normalize(parts){
  const a=parts.filter(Boolean).sort((a,b)=>compare(a.lo,b.lo)||Number(b.lc)-Number(a.lc)),out=[];
  for(const item of a){
    const p=out.at(-1),cmp=p?compare(p.hi,item.lo):-1;
    if(!p||cmp<0||(cmp===0&&!p.rc&&!item.lc)){out.push({...item});continue;}
    const end=compare(p.hi,item.hi);
    if(end<0){p.hi=item.hi;p.rc=item.rc;}
    else if(end===0)p.rc=p.rc||item.rc;
  }
  return out;
}
export function parseRealSet(raw){
  if(typeof raw!=='string'||!raw.trim())throw Error('Enter a set before checking.');
  if(raw.length>1000)throw Error('Shorten the set before checking.');
  const s=normalizeSetNotation(raw);
  if(s.length>220)throw Error('Shorten the set before checking.');
  if(['∅','{}','empty','emptyset'].includes(s.toLowerCase()))return [];
  if(s==='R'||s.toLowerCase()==='reals')return excluding([]);
  if(/^R\\\{[^{}]*\}$/.test(s)||/^R∖\{[^{}]*\}$/.test(s))return excluding(list(s.slice(2)));
  const parts=s.split(/[∪Uu]/);
  if(parts.length>12||parts.some(x=>!x))throw Error('Complete every set in the union.');
  const result=[];
  for(const p of parts){
    if(p.startsWith('{')&&p.endsWith('}')){result.push(...list(p).map(point));continue;}
    if(p.length<5||!['[','(',']'].includes(p[0])||![']',')','['].includes(p.at(-1)))throw Error('Use {1,2}, [1,2], (-inf,2] or a union with U. Use R or empty when appropriate.');
    const body=p.slice(1,-1), endpoints=body.split(body.includes(';')?';':',');
    if(endpoints.length!==2)throw Error('An interval needs two endpoints.');
    result.push(interval(endpoint(endpoints[0]),endpoint(endpoints[1]),p[0]==='[',p.at(-1)===']'));
  }
  return normalize(result);
}
export function equalRealSets(a,b){
  return a.length===b.length&&a.every((x,i)=>compare(x.lo,b[i].lo)===0&&compare(x.hi,b[i].hi)===0&&x.lc===b[i].lc&&x.rc===b[i].rc);
}
export function gradeRealSet(raw,expected){
  try{return {valid:true,correct:equalRealSets(parseRealSet(raw),parseRealSet(expected))};}
  catch(error){return {valid:false,error:error.message+' You can also use Self-check.'};}
}
