// Public original exercises targeting the stage-4 syllabus. No worksheet text or answer key.
const M=String.raw;
const skills=[],items=[],topics=[];
const num=(given,prompt,answer,explanation,steps)=>({given,prompt,answer:String(answer),inputType:'number',expressionOnly:true,explanation,steps});
const set=(given,prompt,answer,explanation,steps)=>({given,prompt,answer,inputType:'real-set',explanation,steps});
const pick=(given,prompt,answer,options,explanation,steps)=>({given,prompt,answer,options,explanation,steps});
const manual=(given,prompt,answer,explanation,steps)=>({given,prompt,answer,inputType:'manual-expression',explanation,steps});
const rule=(text,math,example)=>({text,math,example});
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b)[a,b]=[b,a%b];return a||1;};
const frac=(n,d=1)=>{if(!d)throw Error('Zero denominator');if(d<0){n=-n;d=-d;}const g=gcd(n,d);n/=g;d/=g;return d===1?String(n):n+'/'+d;};
const texFrac=(n,d)=>{const a=frac(n,d);if(!a.includes('/'))return a;const [p,q]=a.split('/');return '\\frac{'+p+'}{'+q+'}';};
const asTex=s=>String(s).replace(/(-?\d+)\/(\d+)/g,'\\frac{$1}{$2}');
function setTex(s){
 if(s==='R')return '\\mathbb R';if(s==='empty')return '\\varnothing';
 if(s.startsWith('R\\{'))return '\\mathbb R\\setminus\\{'+s.slice(3,-1).split(',').map(asTex).join(',')+'\\}';
 if(s.startsWith('{'))return '\\{'+s.slice(1,-1).split(',').map(asTex).join(',')+'\\}';
 return s.replace(/-?inf/g,v=>v==='-inf'?'-\\infty':'+\\infty').replace(/(-?\d+)\/(\d+)/g,'\\frac{$1}{$2}').replace(/U/g,'\\cup');
}
const line=(a,b)=>((a===1?'':a===-1?'-':a)+'x'+(b>0?'+'+b:b<0?String(b):''));
function polynomial(a,b,c){
 return (a===1?'':a===-1?'-':a)+'x^2'+(b?(b>0?'+':'-')+(Math.abs(b)===1?'':Math.abs(b))+'x':'')+(c>0?'+'+c:c<0?String(c):'');
}
const directions=[['up','Increasing'],['down','Decreasing'],['constant','Constant'],['neither','Neither monotone nor constant']];
const relation=[['positive','Positive'],['zero','Zero'],['negative','Negative']];
function addSkill(id,name,icon,family,prerequisites,support,make,configs,recalls){
 if(configs.length!==8||recalls.length<2)throw Error('Every stage-4 skill needs eight fresh fixtures and two recall items.');
 const base='s4-'+id.toLowerCase().replace('.','-');
 skills.push({id,name,icon,family,prerequisites,priority:10+skills.length});
 for(let i=0;i<configs.length;i++){
  const phase=i===0?'diagnostic':i>=6?'delayed':'practice', activity=phase==='diagnostic'?'diagnostic':'solve';
  const q=make(configs[i]);
  items.push({id:base+'-'+(phase==='diagnostic'?'d1':phase==='delayed'?'l'+(i-5):'p'+i),skill:id,activity,title:phase==='diagnostic'?'Diagnostic':phase==='delayed'?'Mixed review':name,
    ...(phase==='diagnostic'?{placement:true}:phase==='delayed'?{delayed:true}:{rule:support}),...q});
 }
 const topic=base+'-recall';topics.push({id:topic,skill:id});
 recalls.forEach((q,i)=>items.push({id:base+'-r'+(i+1),skill:id,activity:'recall',topic,title:'Recall',...q}));
}
const recallNum=(given,prompt,answer,text,steps)=>num(given,prompt,answer,text,steps);

// Sequences. Explicit initial rank and inclusive term count are never implicit.
addSkill('S.index','Sequence indexing','uₙ','Sequences',[],rule(
 'The first term at index p has rank 1. Count from the actual starting index, not automatically from zero.',
 M`n=p+k-1`,[M`p=3,\ k=4\quad\Rightarrow\quad n=6`]),
 ([p,k])=>num(M`u_p\text{ is the first term},\quad p=`+p+',\\ k='+k,'At which index is term number '+k+'?',p+k-1,
 'The kth term is k−1 steps after the initial index.',[M`n=p+k-1`,p+'+'+k+'-1='+String(p+k-1)]),
 [[0,8],[1,7],[2,5],[4,9],[0,11],[5,4],[3,12],[2,10]],
 [recallNum(M`p=2,\ q=8`,'How many terms are there from index p through q, inclusive?',7,'Include both endpoints.',[M`q-p+1=8-2+1=7`]),
  recallNum(M`p=5,\ q=13`,'How many consecutive terms are indexed from p to q, inclusive?',9,'The number of terms is the difference plus one.',[M`q-p+1=13-5+1=9`])]);

function arithmetic([p,a,d,k,mode]){
 const last=a+(k-1)*d, given=M`u_{`+p+'}='+a+',\\quad u_{'+(p+1)+'}='+String(a+d)+',\\quad n\\ge '+p;
 if(mode==='difference')return num(given,'The sequence is arithmetic. Find its common difference.',d,'Subtract the earlier term from the later term.',[M`d=u_{n+1}-u_n`,String(a+d)+'-('+a+')='+d]);
 return num(given,'The sequence is arithmetic. Find term number '+k+'.',last,'Find the constant difference, then take k−1 equal steps from the initial term.',[
 M`d=u_{n+1}-u_n`,String(a+d)+'-('+a+')='+d,'u_{'+(p+k-1)+'}='+a+'+('+String(k-1)+')('+d+')='+last]);
}
addSkill('S.arith','Arithmetic sequences','+d','Sequences',['S.index'],rule(
 'An arithmetic sequence has a constant difference d. Add d at each step. The initial term can start at any index p.',
 M`u_n=u_p+(n-p)d`,[M`u_2=7,\quad d=3`,M`u_5=7+3\cdot3=16`]),arithmetic,
 [[0,18,-4,4,'difference'],[1,9,5,5,'term'],[0,21,-5,7,'term'],[2,-8,6,6,'term'],[4,14,-3,3,'difference'],[1,12,-2,9,'term'],[3,5,7,5,'term'],[0,-6,4,8,'term']],
 [num(M`u_n=a,\quad u_{n+1}=b`,'Write the common difference using a and b.','b-a','Later term minus earlier term.',[M`d=b-a`]),
 num(M`u_n=x,\quad u_{n+1}=y`,'Write the constant increment using x and y.','y-x','For arithmetic sequences, the increment is the difference of consecutive terms.',[M`d=y-x`])].map(q=>({...q,inputType:undefined})));

function geomTerm(a,n,d,k){return frac(a*n**k,d**k);}
function geom([p,a,n,d,k,mode]){
 const r=frac(n,d), second=geomTerm(a,n,d,1), given='u_{'+p+'}='+a+',\\quad u_{'+(p+1)+'}='+asTex(second)+',\\quad n\\ge '+p;
 if(mode==='ratio')return num(given,'The sequence is geometric. Find its common ratio.',r,'Divide the next term by the nonzero preceding term.',[M`r=\frac{u_{n+1}}{u_n}`,asTex(second)+'/('+a+')='+asTex(r)]);
 const last=geomTerm(a,n,d,k-1);
 return num(given,'The sequence is geometric. Find term number '+k+'.',last,'Find the ratio and multiply by it k−1 times.',[
 M`u_{p+k-1}=u_pr^{k-1}`,'r='+asTex(r),'u_{'+(p+k-1)+'}='+a+'\\left('+asTex(r)+'\\right)^{'+(k-1)+'}='+asTex(last)]);
}
addSkill('S.geom','Geometric sequences','×r','Sequences',['S.index'],rule(
 'A geometric sequence multiplies by a constant ratio r. Divide consecutive terms only when the earlier term is nonzero.',
 M`u_n=u_pr^{n-p}`,[M`u_1=6,\quad r=3`,M`u_3=6\cdot3^2=54`]),geom,
 [[0,7,3,1,4,'ratio'],[1,4,3,1,5,'term'],[0,64,1,2,5,'term'],[2,3,-2,1,4,'term'],[3,25,2,5,5,'ratio'],[1,9,1,1,7,'term'],[4,81,1,3,5,'term'],[0,2,4,1,6,'term']],
 [num(M`u_n=a\ne0,\quad u_{n+1}=b`,'Write the common ratio using a and b.','b/a','Divide consecutive terms.',[M`r=\frac ba`]),
 num(M`u_n=x\ne0,\quad u_{n+1}=y`,'Write the common ratio using x and y.','y/x','Divide the next term by the nonzero current term.',[M`r=\frac yx`])].map((q,i)=>({...q,inputType:undefined,domainFactor:i?'x':'a'})));

function arithmeticSum([p,a,d,k]){
 const last=a+(k-1)*d,total=frac(k*(a+last),2);
 return num('u_{'+p+'}='+a+',\\quad d='+d+',\\quad n\\ge '+p,'Find the sum of the first '+k+' terms of this arithmetic sequence.',total,
 'Compute the last term using k−1 steps, then multiply the average of the endpoints by the number of terms.',[
 'u_{'+(p+k-1)+'}='+a+'+('+String(k-1)+')('+d+')='+last,
 'S=\\frac{'+k+'('+a+'+('+last+'))}{2}='+asTex(total)]);
}
addSkill('S.asum','Arithmetic sums','Σ','Sequences',['S.arith'],rule(
 'For k terms of an arithmetic sequence, the average of the first and last term equals the average of all terms.',
 M`S=\frac{k(u_{\mathrm{first}}+u_{\mathrm{last}})}2`,[M`2+5+8+11=\frac{4(2+11)}2=26`]),arithmeticSum,
 [[1,16,-3,5],[0,8,4,7],[2,-5,3,8],[1,31,-4,6],[4,6,5,4],[0,-9,2,10],[3,20,-2,9],[0,13,6,5]],
 [recallNum(M`k=5,\quad a=4,\quad b=20`,'For k arithmetic terms with first value a and last value b, compute their sum.',60,'Use the endpoint average times the count.',[M`S=\frac{k(a+b)}2=60`]),
  recallNum(M`k=8,\quad a=-3,\quad b=11`,'For k arithmetic terms with endpoint values a and b, compute the sum.',32,'The same sum formula applies to negative endpoints.',[M`S=\frac{8(-3+11)}2=32`])]);
function geometricSum([p,a,n,d,k]){
 let numerator=0;const denominator=d**(k-1);
 for(let j=0;j<k;j++)numerator+=a*n**j*d**(k-1-j);
 const total=frac(numerator,denominator),r=frac(n,d);
 const calc=n===d?k+'\\cdot'+a+'='+asTex(total):
 'S='+a+'\\,\\frac{1-\\left('+asTex(r)+'\\right)^{'+k+'}}{1-('+asTex(r)+')}';
 return num('u_{'+p+'}='+a+',\\quad r='+asTex(r)+',\\quad n\\ge '+p,'Find the sum of the first '+k+' terms of this geometric sequence.',total,
 n===d?'The ratio equals 1, so every term equals the initial value. Do not divide by 1−r.':'Use the finite geometric-sum formula with the actual number of terms. It also works for negative or zero ratios.',
 [n===d?M`S=ku_p`:M`S=u_p\frac{1-r^k}{1-r}`,calc,...(n===d?[]:['S='+asTex(total)])]);
}
addSkill('S.gsum','Geometric sums','Σr','Sequences',['S.geom'],rule(
 'For k consecutive geometric terms use the finite sum formula if r is not 1. If r=1, use k times the first term.',
 M`S=u_p\frac{1-r^k}{1-r}\quad(r\ne1)`,[M`3+6+12+24=3\frac{1-2^4}{1-2}=45`]),geometricSum,
 [[0,4,3,1,4],[1,2,3,1,5],[2,32,1,2,5],[0,7,1,1,6],[3,5,-2,1,4],[1,11,0,1,5],[2,81,1,3,5],[0,3,4,1,4]],
 [recallNum(M`u_p=8,\quad r=1,\quad k=9`,'Find the sum when the common ratio is 1.',72,'All terms equal the initial value.',[M`S=ku_p=72`]),
 recallNum(M`u_p=14,\quad r=1,\quad k=4`,'Use the correct sum rule in this special case.',56,'When r=1, the usual fraction is undefined; sum identical terms.',[M`S=ku_p=56`])]);

function monotonic([a,b,c]){
 const diff=a*c-b, numerator=''+diff, given='u_n=\\frac{'+(a===1?'n':a+'n')+(b>0?'+'+b:b<0?String(b):'')+'}{n+'+c+'},\\quad n\\ge0';
 const answer=diff>0?'up':diff<0?'down':'constant';
 return pick(given,'Determine the variation on all n ≥ 0.',answer,directions,
 'Subtract consecutive terms using a common denominator. Both denominator factors are positive for every admissible index. The numerator decides the sign.',
 [M`u_{n+1}-u_n`,'=\\frac{'+numerator+'}{(n+'+c+')(n+'+(c+1)+')}',
 '\\text{'+(diff>0?'Strictly increasing':diff<0?'Strictly decreasing':'Constant')+'}']);
}
addSkill('S.diff','Sequence variation','↗','Sequences',['S.index'],rule(
 'Compare consecutive terms by subtraction. A strictly positive difference implies increasing terms; a strictly negative one implies decreasing terms.',
 M`u_{n+1}-u_n>0\ \Rightarrow\ \text{increasing}`,[M`u_n=\frac1{n+3}`,M`u_{n+1}-u_n=\frac{-1}{(n+3)(n+4)}<0`]),monotonic,
 [[1,1,4],[2,1,3],[1,8,5],[3,2,2],[2,10,5],[1,9,3],[4,3,2],[2,13,6]],
 [pick(M`u_{n+1}-u_n<0`,'If this holds for every admissible n, what is the variation?','down',directions,'Each next term is smaller.',[M`u_{n+1}<u_n`]),
  pick(M`u_{n+1}-u_n>0`,'If this holds for every admissible n, what is the variation?','up',directions,'Each next term is larger.',[M`u_{n+1}>u_n`])]);
function bound([a,b,c]){
 const difference=a*c-b, given='u_n=\\frac{'+a+'n'+(b>0?'+'+b:b<0?String(b):'')+'}{n+'+c+'},\\quad n\\ge0';
 return num(given,'Find the limit of this sequence as n tends to infinity.',a,'Rewrite the fraction as a constant plus a term tending to zero. Since n+c≥c>0, the sequence is bounded; its difference has constant sign, so it is monotone. These facts are consistent with the limit.',
 ['u_n='+a+'+\\frac{'+(b-a*c)+'}{n+'+c+'}', '\\lim_{n\\to\\infty}u_n='+a]);
}
addSkill('S.bound','Bounds & convergence','lim','Sequences',['S.diff'],rule(
 'A nondecreasing sequence bounded above converges; a nonincreasing sequence bounded below converges. Boundedness alone is insufficient.',
 M`\lim_{n\to\infty}\frac{an+b}{n+c}=a`,[M`\frac{2n+1}{n+6}=2-\frac{11}{n+6}\longrightarrow 2`]),bound,
 [[3,2,7],[2,5,4],[4,9,3],[5,4,2],[1,7,5],[6,2,3],[3,11,2],[2,15,7]],
 [pick(M`u_{n+1}\ge u_n,\quad u_n\le M`,'What can you conclude?','converges',[['converges','The sequence converges'],['diverges','The sequence diverges'],['unknown','No conclusion']], 'A nondecreasing bounded-above sequence converges.',[M`\lim u_n=\sup_n u_n`]),
 pick(M`u_{n+1}\le u_n,\quad u_n\ge m`,'What can you conclude?','converges',[['diverges','The sequence diverges'],['unknown','No conclusion'],['converges','The sequence converges']], 'A nonincreasing bounded-below sequence converges.',[M`\lim u_n=\inf_n u_n`])]);

// Quadratic roots, signs and inequalities. Every polynomial is independently authored.
function quadratic([a,b,c]){
 const delta=b*b-4*a*c;
 return {a,b,c,delta,poly:polynomial(a,b,c)};
}
function roots([a,b,c]){
 const q=quadratic([a,b,c]);
 if(q.delta<0)return {...q,roots:[]};
 const k=Math.sqrt(q.delta);
 if(!Number.isInteger(k))throw Error('This review pool requires rational roots.');
 const r1=[-b-k,2*a],r2=[-b+k,2*a];
 const order=r1[0]/r1[1]<=r2[0]/r2[1]?[r1,r2]:[r2,r1];
 return {...q,roots:q.delta===0?[frac(...r1)]:order.map(r=>frac(...r))};
}
const rootSteps=q=>[
 '\\Delta='+q.delta,
 ...(q.delta<0?['\\text{No real roots}']:['x=\\frac{-('+q.b+')\\pm\\sqrt{'+q.delta+'}}{2('+q.a+')}','\\text{Roots: }'+q.roots.map(asTex).join(',\\quad')])];
function discriminant(config){
 const q=quadratic(config);
 return num('f(x)='+q.poly,'Calculate the discriminant.',q.delta,'Identify the signed coefficients in standard form. Square b, then subtract 4ac.',
 ['a='+q.a+',\\quad b='+q.b+',\\quad c='+q.c,
 '\\Delta=('+q.b+')^2-4('+q.a+')('+q.c+')','\\Delta='+q.delta]);
}
addSkill('Q.delta','Discriminant','Δ','Quadratics',['F.sign'],rule(
 'In ax²+bx+c, a must be nonzero. Keep the signs of b and c. The discriminant determines the number of real roots.',
 M`\Delta=b^2-4ac`,[M`f(x)=3x^2-2x-1`,M`\Delta=(-2)^2-4(3)(-1)=16`]),discriminant,
 [[1,-7,10],[-3,6,1],[4,-4,1],[2,3,9],[-1,-5,-9],[3,0,-12],[2,-9,7],[-2,5,-4]],
 [num(M`a,b,c\in\mathbb R,\quad a\ne0`,'Write the discriminant in terms of a, b and c.','b^2-4ac','Square the middle coefficient, then subtract four times the product of the other coefficients.',[M`\Delta=b^2-4ac`]),
 num(M`f(x)=ax^2+bx+c`,'Recall the discriminant expression.','b^2-4ac','This formula determines the real-root cases.',[M`\Delta=b^2-4ac`])].map(q=>({...q,inputType:undefined})));
function rootItem(config){
 const q=roots(config),answer=q.roots.length?'{'+q.roots.join(',')+'}':'empty';
 return set('f(x)='+q.poly,'Find the set of all real roots.',answer,'Use the discriminant. For a nonnegative discriminant the quadratic formula gives all real roots; a repeated root is listed only once.',
 [...rootSteps(q),'S='+setTex(answer)]);
}
const rootRule=rule('If Δ>0 there are two distinct roots. If Δ=0 there is one double root. If Δ<0 there are no real roots.',M`x=\frac{-b\pm\sqrt\Delta}{2a}\quad(\Delta\ge0)`,[M`x^2-x-2=0`,M`\Delta=9,\quad S=\{-1,2\}`]);
addSkill('Q.roots','Quadratic roots','x₁','Quadratics',['Q.delta'],rootRule,rootItem,
 [[1,-9,20],[2,-7,3],[1,10,25],[-1,2,-4],[-2,2,12],[4,12,9],[1,-3,-18],[3,1,5]],
 [num(M`\Delta>0`,'How many distinct real roots does a quadratic have?',2,'A positive discriminant gives two distinct real roots.',[M`x_1\ne x_2`]),
 num(M`\Delta=0`,'How many distinct real roots does a quadratic have?',1,'The two quadratic-formula branches coincide.',[M`x_0=-\frac b{2a}`]),
 num(M`\Delta<0`,'How many real roots does a quadratic have?',0,'A negative discriminant has no real square root.',[M`S=\varnothing`])]);

function signSet(q,positive,includeZero){
 const outside=(q.a>0)===positive, rs=q.roots;
 if(rs.length===0)return outside?'R':'empty';
 if(rs.length===1){const r=rs[0];return outside?(includeZero?'R':'R\\{'+r+'}'):(includeZero?'{'+r+'}':'empty');}
 const [l,h]=rs;
 return outside?'(-inf,'+l+(includeZero?']':')')+'U'+(includeZero?'[':'(')+h+',inf)':
 (includeZero?'[':'(')+l+','+h+(includeZero?']':')');
}
const signRule=rule(
 'For two distinct roots, the sign is the sign of a outside and the opposite inside. At each root the value is zero. With a double root the sign does not change; without real roots the sign is constant.',
 M`f(x)=a(x-x_1)(x-x_2)`,[M`f(x)=(x+1)(x-3)`,M`f(x)>0\ \Leftrightarrow\ x<-1\ \text{or}\ x>3`]);
function signItem([a,b,c,pos=true,closed=false]){
 const q=roots([a,b,c]),answer=signSet(q,pos,closed);
 const op=pos?(closed?'\\ge':' > '):(closed?'\\le':' < ');
 return set('f(x)='+q.poly,'Find the real set where the polynomial is '+(pos?'positive':'negative')+(closed?' or zero':'')+'.',answer,
 q.roots.length===2?'The sign agrees with the leading coefficient outside the two roots and is opposite between them. Include a root only when equality is allowed.':
 q.roots.length===1?'The double root is the only zero. The polynomial keeps the sign of its leading coefficient elsewhere.':'There are no real zeros, so the sign is the sign of the leading coefficient everywhere.',
 [...rootSteps(q),'f(x)'+op+'0','S='+setTex(answer)]);
}
addSkill('Q.sign','Quadratic signs','±','Quadratics',['Q.roots'],signRule,signItem,
 [[1,-8,15,true,false],[-1,7,-10,true,false],[2,12,18,true,false],[-3,0,-6,true,false],[-1,12,-36,false,false],[1,4,7,false,false],[2,2,-12,true,false],[-2,-10,-12,false,false]],
 [pick(M`a>0,\quad \Delta>0`,'What is the sign strictly between the two real roots?','negative',relation,'The sign inside is opposite to a.',[M`f(x)<0`]),
 pick(M`a<0,\quad \Delta<0`,'What is the sign at every real x?','negative',relation,'With no roots the sign is always the sign of a.',[M`f(x)<0`])]);
addSkill('Q.ineq','Quadratic inequalities','≤','Quadratics',['Q.sign'],rule(
 'Solve by finding roots and signs. Strict inequalities exclude zero; nonstrict inequalities include it.',
 M`a(x-x_1)(x-x_2)\le0`,[M`(x+2)(x-6)\le0`,M`S=[-2,6]`]),signItem,
 [[1,-11,28,false,true],[-2,14,-20,true,true],[1,-14,49,false,true],[-1,8,-16,true,true],[1,2,5,false,true],[-1,-4,-8,false,true],[1,-2,-15,true,true],[-2,-6,8,false,false]],
 [pick(M`f(x_0)=0,\quad f(x)\le0`,'Is x₀ included in the solution?','yes',[['yes','Yes'],['no','No']],'Equality is allowed.',[M`0\le0`]),
 pick(M`f(x_0)=0,\quad f(x)>0`,'Is x₀ included in the solution?','no',[['no','No'],['yes','Yes']],'A strict inequality excludes zero.',[M`0\not>0`])]);

// Reference functions. Exact sets retain excluded points even after cancellation.
function sqrtDomain([a,b,reciprocal=false]){
 const cut=frac(-b,a),answer=a>0?(reciprocal?'(':'[')+cut+',inf)':'(-inf,'+cut+(reciprocal?')':']');
 const expr='\\sqrt{'+line(a,b)+'}',given='f(x)='+(reciprocal?'\\frac1{'+expr+'}':expr);
 return set(given,'Determine the real domain.',answer,
 (reciprocal?'A square root in the denominator requires a strictly positive radicand.':'A real square root requires a nonnegative radicand.')+(a<0?' Dividing by a negative coefficient reverses the inequality.':' Dividing by a positive coefficient preserves it.'),
 [line(a,b)+(reciprocal?'>':'\\ge')+'0','D_f='+setTex(answer)]);
}
addSkill('R.sqrt','Square-root domains','√','Reference functions',[],rule(
 'A real square root needs a nonnegative argument. When it is in a denominator the argument must be strictly positive.',
 M`\sqrt{u(x)}:\quad u(x)\ge0`,[M`\sqrt{8-4x}:\ 8-4x\ge0`,M`D=(-\infty,2]`]),sqrtDomain,
 [[3,-12],[5,-7],[-3,18],[2,9,true],[-4,10,true],[7,14],[6,-5,true],[-5,21]],
 [pick(M`f(x)=\sqrt{u(x)}`,'Which condition is required for real values?','nonnegative',[['positive','u(x)>0'],['nonnegative','u(x)≥0'],['nonzero','u(x)≠0']],'Zero has a real square root.',[M`u(x)\ge0`]),
 pick(M`f(x)=\frac1{\sqrt{u(x)}}`,'Which condition is required?','positive',[['nonzero','u(x)≠0'],['nonnegative','u(x)≥0'],['positive','u(x)>0']],'The denominator must also be nonzero.',[M`u(x)>0`])]);
function denDomain([r1,r2,a, cancel=false]){
 const b=-a*(r1+r2),c=a*r1*r2,q=roots([a,b,c]),answer='R\\{'+q.roots.join(',')+'}';
 const numerator=cancel?line(1,-r1):'x+2';
 return set('f(x)=\\frac{'+numerator+'}{'+q.poly+'}','Determine the real domain of the original expression.',answer,'Find every zero of the original denominator and exclude it. Algebraic cancellation cannot restore an excluded point.',
 [q.poly+'\\ne0',...rootSteps(q),'D_f='+setTex(answer)]);
}
addSkill('R.den','Rational domains','1/x','Reference functions',['Q.roots'],rule(
 'A denominator cannot equal zero. Exclude every root of the original denominator even if a common factor cancels.',
 M`\frac{v(x)}{u(x)}:\quad u(x)\ne0`,[M`\frac{x-2}{(x-2)(x+5)}`,M`D=\mathbb R\setminus\{2,-5\}`]),denDomain,
 [[-3,5,1],[2,7,2],[-4,-1,1],[6,6,1],[3,8,1,true],[-7,2,-1],[1,9,3,true],[-5,-2,2]],
 [pick(M`f(x)=\frac{v(x)}{u(x)}`,'Which condition must the denominator satisfy?','nonzero',[['positive','u(x)>0'],['nonzero','u(x)≠0'],['nonnegative','u(x)≥0']],'A negative denominator is allowed, but zero is not.',[M`u(x)\ne0`]),
 pick(M`\frac{x-a}{x-a}`,'Is x=a in the original domain?','no',[['yes','Yes'],['no','No']],'The original expression is undefined at a even after cancellation.',[M`x\ne a`])]);
function logDomain(config){
 if(config.length===2){const [a,b]=config,cut=frac(-b,a),answer=a>0?'('+cut+',inf)':'(-inf,'+cut+')';
  return set('f(x)=\\ln('+line(a,b)+')','Determine the real domain.',answer,'The logarithm requires a strictly positive argument. Zero is excluded. '+(a<0?'Dividing by a negative number reverses the inequality.':'Dividing by a positive number preserves the inequality.'),[line(a,b)+'>0',a+'x>'+(-b),'x'+(a<0?'<':'>')+asTex(cut),'D_f='+setTex(answer)]);
 }
 const q=roots(config),answer=signSet(q,true,false);
 return set('f(x)=\\ln('+q.poly+')','Determine the real domain.',answer,'The logarithm requires its quadratic argument to be strictly positive. Use the sign of the polynomial; exclude every zero.',[q.poly+'>0',...rootSteps(q),'D_f='+setTex(answer)]);
}
addSkill('R.log','Logarithmic domains','ln','Reference functions',['Q.sign'],rule(
 'A natural logarithm exists over the reals only when its argument is strictly positive.',
 M`\ln u(x):\quad u(x)>0`,[M`\ln(4-x):\quad4-x>0`,M`D=(-\infty,4)`]),logDomain,
 [[2,-9],[-3,15],[1,-9,14],[-1,10,-16],[2,-16,32],[1,2,8],[3,-12,9],[-2,4,-10]],
 [pick(M`f(x)=\ln(u(x))`,'Which condition is necessary?','positive',[['nonnegative','u(x)≥0'],['nonzero','u(x)≠0'],['positive','u(x)>0']],'A log cannot have a zero or negative argument.',[M`u(x)>0`]),
 pick(M`u(a)=0`,'Does ln(u(a)) exist as a real value?','no',[['yes','Yes'],['no','No']],'The logarithm requires a strictly positive argument.',[M`u(a)>0\ \text{is required}`])]);

const compositeConfigs=[
 [M`e^{5x-7}`,'R','An exponential accepts every real exponent. The affine inner expression is defined everywhere.'],
 [M`e^{2x^2+3}`,'R','The polynomial exponent is defined for all real x.'],
 [M`e^{1/(x-6)}`,'R\\{6}','The exponential adds no restriction, but its inner reciprocal excludes x=6.'],
 [M`\sqrt{x+3}+\frac1{x-5}`,'[-3,5)U(5,inf)','Intersect x≥−3 with x≠5.'],
 [M`\ln(x-2)+\frac1{x-8}`,'(2,8)U(8,inf)','Intersect the strict log restriction x>2 with x≠8.'],
 [M`\sqrt{10-x}+\ln(x+1)`,'(-1,10]','Both restrictions must hold: x≤10 and x>−1.'],
 [M`e^{1/(x+9)}`,'R\\{-9}','The exponent must be defined; exclude the reciprocal pole.'],
 [M`\sqrt{x-4}+\frac1{x-7}`,'[4,7)U(7,inf)','Intersect x≥4 with x≠7.'],
];
addSkill('R.domain','Composite domains','∩','Reference functions',['R.sqrt','R.den','R.log'],rule(
 'Intersect all restrictions of the expression. Exponentials do not add a restriction to an already defined real exponent.',
 M`D=D_1\cap D_2`,[M`\sqrt{x-1}+\frac1{x-3}`,M`D=[1,3)\cup(3,\infty)`]),
 ([expr,answer,explanation])=>set('f(x)='+expr,'Determine the real domain.',answer,explanation,['D_f='+setTex(answer)]),
 compositeConfigs,
 [set(M`e^{x^2-4}`,'Find the real domain of this exponential.','R','Every real polynomial value is an admissible exponent.',[M`D=\mathbb R`]),
 set(M`e^{3x+11}`,'Find its real domain.','R','An affine exponent is defined everywhere.',[M`D=\mathbb R`])]);

function equation([kind,a,b,c]){
 if(kind==='sqrt'){
  const x=frac(c*c-b,a),answer=c<0?'empty':'{'+x+'}';
  return set('\\sqrt{'+line(a,b)+'}='+c,'Find the real solution set.',answer,
    c<0?'A real square root is nonnegative, so a negative right-hand side is impossible.':'Square both sides only after checking that the right-hand side is nonnegative. Then solve the linear equation and check the radicand.',
    c<0?['S=\\varnothing']:[line(a,b)+'='+c+'^2','x='+asTex(x),'S='+setTex(answer)]);
 }
 if(kind==='exp-same'){
  const x=frac(c-b,a);
  return set('e^{'+line(a,b)+'}=e^{'+c+'}','Find the real solution set.', '{'+x+'}', 'The exponential is strictly increasing, hence injective. Equate the two exponents.',[line(a,b)+'='+c,'x='+asTex(x)]);
 }
 if(kind==='log-same'){
  const x=frac(c-b,a);
  return set('\\ln('+line(a,b)+')=\\ln('+c+')','Find the real solution set.', '{'+x+'}', 'Both log arguments must be positive. Since the logarithm is injective, equate the arguments; the candidate has positive argument.',[line(a,b)+'='+c,'x='+asTex(x)]);
 }
 if(kind==='exp'){
  return manual('e^{'+line(a,b)+'}='+c,'Find the exact solution for x.','(ln('+c+')-('+b+'))/'+a,
   'Take the natural logarithm of both sides (the positive right-hand side is admissible), then isolate x. This exact transcendental expression is self-checked, not automatically graded.',
   [line(a,b)+'=\\ln '+c,'x=\\frac{\\ln '+c+'-('+b+')}{'+a+'}']);
 }
 return manual('\\ln('+line(a,b)+')='+c,'Find the exact solution for x.','(e^'+c+'-('+b+'))/'+a,
 'Exponentiate both sides, then solve the linear equation. The resulting log argument equals a positive exponential. This expression is self-checked.',
 [line(a,b)+'=e^{'+c+'}','x=\\frac{e^{'+c+'}-('+b+')}{'+a+'}']);
}
addSkill('R.equations','Reference equations','x=?','Reference functions',['R.sqrt','R.log'],rule(
 'Use inverse operations. Logarithms and exponentials are inverse functions on their domains. Square a square-root equation only when the right-hand side is nonnegative.',
 M`e^u=A\ \Leftrightarrow\ u=\ln A\quad(A>0)`,[M`e^{3x+1}=e^7`,M`3x+1=7\ \Rightarrow\ x=2`]),equation,
 [['sqrt',2,-3,5],['exp-same',4,-1,11],['log-same',3,2,17],['sqrt',-2,11,-3],['exp',3,2,8],['log',2,-5,3],['sqrt',5,-4,6],['exp-same',-3,8,2]],
 [num(M`\ln(1)`,'Recall this logarithm value.',0,'Because e⁰=1.',[M`\ln1=0`]),
  num(M`e^0`,'Recall this exponential value.',1,'Every nonzero base to the zero power equals one.',[M`e^0=1`])]);
function logIneq([a,b,op]){
 const one=frac(1-b,a),zero=frac(-b,a),positive=op==='\\ge'||op==='>';
 let answer;
 if(positive)answer=a>0?(op==='\\ge'?'[':'(')+one+',inf)':'(-inf,'+one+(op==='\\ge'?']':')');
 else answer=a>0?'('+zero+','+one+(op==='\\le'?']':')'):(op==='\\le'?'[':'(')+one+','+zero+')';
 return set('\\ln('+line(a,b)+')'+op+'0','Solve the real inequality.',answer,
 'The logarithm is increasing and ln(1)=0. Compare the argument with 1, and also enforce its strict positivity. Divide by the signed coefficient carefully.',
 [line(a,b)+'>0',line(a,b)+op+'1','S='+setTex(answer)]);
}
addSkill('R.logineq','Logarithmic inequalities','ln≤','Reference functions',['R.log'],rule(
 'The natural logarithm is increasing on positive inputs. Compare its argument to 1 when the other side is zero; always keep the domain restriction.',
 M`\ln u\ge0\ \Leftrightarrow\ u\ge1`,[M`\ln(2x-5)<0`,M`0<2x-5<1\ \Rightarrow\ S=(5/2,3)`]),logIneq,
 [[2,-7,'\\ge'],[-3,10,'>'],[4,3,'<'],[-2,9,'\\le'],[5,-8,'>'],[3,7,'\\le'],[-4,15,'\\ge'],[6,-5,'<']],
 [set(M`\ln x<0`,'Recall the real solution set.','(0,1)','The log is negative between 0 and 1, strictly.',[M`0<x<1`]),
 set(M`\ln x>0`,'Recall the real solution set.','(1,inf)','The log is positive precisely above 1.',[M`x>1`])]);

function affine([a,b,mode]){
 const given='f(x)='+line(a,b);
 if(mode==='slope')return num(given,'Find the slope.',a,'The coefficient of x is the slope.',[M`m=a`,'m='+a]);
 if(mode==='intercept')return num(given,'Find the y-coordinate of the y-intercept.',b,'Evaluate the function at x=0.',[M`f(0)=b`,'f(0)='+b]);
 if(mode==='direction')return pick(given,'Determine the variation on the real line.',a>0?'up':'down',directions,'A positive slope gives increase; a negative slope gives decrease.',[M`f'(x)=`+a]);
 return num(given,'Find the x-coordinate of its root.',frac(-b,a),'Set the function equal to zero and isolate x. The slope is nonzero.',[line(a,b)+'=0','x='+texFrac(-b,a)]);
}
addSkill('R.affine','Affine functions','ax+b','Reference functions',[],rule(
 'For f(x)=ax+b the slope is a, the y-intercept is (0,b), and the root is −b/a when a≠0. The sign of a determines variation.',
 M`x_0=-\frac ba\quad(a\ne0)`,[M`f(x)=3x-12`,M`x_0=4,\quad f(0)=-12`]),affine,
 [[-3,15,'slope'],[4,-14,'root'],[-5,7,'intercept'],[2,9,'direction'],[-7,21,'root'],[6,-5,'slope'],[-4,-11,'direction'],[9,15,'root']],
 [num(M`f(x)=ax+b`,'Recall the y-coordinate of the y-intercept.','b','At x=0 the term ax vanishes.',[M`f(0)=b`]),
 num(M`f(x)=ax+b,\quad a\ne0`,'Recall the expression for the root.','-b/a','Solve ax+b=0.',[M`x=-\frac ba`])].map((q,i)=>({...q,inputType:undefined,...(i?{domainFactor:'a'}:{})})));

// Refine recall groups into individual facts. The two/three starter items
// for a skill are not automatically one memorization objective.
function splitRecall(skill,definitions){
 const prefix='s4-'+skill.toLowerCase().replace('.','-');
 const existing=items.filter(q=>q.skill===skill&&q.activity==='recall');
 const old=topics.findIndex(t=>t.skill===skill);
 if(old<0||existing.length!==definitions.length)throw Error('Recall grouping mismatch: '+skill);
 topics.splice(old,1);
 definitions.forEach(([suffix,other],i)=>{
  const topic=prefix+'-'+suffix;
  topics.push({id:topic,skill});
  existing[i].topic=topic;
  items.push({id:prefix+'-r'+(existing.length+i+1),skill,activity:'recall',topic,title:'Recall',...other});
 });
}
function additionalRecall(skill,suffix,questions){
 const prefix='s4-'+skill.toLowerCase().replace('.','-'),topic=prefix+'-'+suffix;
 topics.push({id:topic,skill});
 questions.forEach((q,i)=>items.push({id:prefix+'-'+suffix+'-r'+(i+1),skill,activity:'recall',topic,title:'Recall',...q}));
}
splitRecall('Q.roots',[
 ['two-roots',num(M`b^2-4ac>0,\quad a\ne0`,'How many distinct real roots does this quadratic have?',2,'A positive discriminant gives two distinct real roots.',[M`x_1\ne x_2`])],
 ['double-root',num(M`b^2-4ac=0,\quad a\ne0`,'How many distinct real roots does this quadratic have?',1,'The two branches of the formula coincide.',[M`x_0=-\frac b{2a}`])],
 ['no-root',num(M`b^2-4ac<0,\quad a\ne0`,'How many real roots does this quadratic have?',0,'The discriminant has no real square root.',[M`S=\varnothing`])],
]);
splitRecall('Q.sign',[
 ['inside',pick(M`f(x)=a(x-x_1)(x-x_2),\quad a>0,\ x_1<x_2`,'What is the sign between the two roots?','negative',relation,'The factors have opposite signs between the roots, so the product is negative.',[M`f(x)<0`])],
 ['no-root-sign',pick(M`a<0,\quad b^2-4ac<0`,'What is the sign everywhere?','negative',relation,'With no real zeros, the sign is constant and agrees with a.',[M`f(x)<0`])],
]);
splitRecall('Q.ineq',[
 ['include-zero',pick(M`f(r)=0,\quad f(x)\ge0`,'Is r included in the solution?','yes',[['no','No'],['yes','Yes']],'Nonstrict inequalities allow equality.',[M`0\ge0`])],
 ['exclude-zero',pick(M`f(r)=0,\quad f(x)<0`,'Is r included in the solution?','no',[['yes','Yes'],['no','No']],'Strict inequalities exclude equality.',[M`0\not<0`])],
]);
splitRecall('R.sqrt',[
 ['radicand',pick(M`g(x)=\sqrt{v(x)}`,'What must the argument satisfy?','nonnegative',[['nonzero','v(x)≠0'],['positive','v(x)>0'],['nonnegative','v(x)≥0']],'The square root is real for zero or positive arguments.',[M`v(x)\ge0`])],
 ['denominator-root',pick(M`g(x)=\frac{2}{\sqrt{v(x)}}`,'What must the radicand satisfy?','positive',[['positive','v(x)>0'],['nonnegative','v(x)≥0'],['nonzero','v(x)≠0']],'Zero would make the denominator zero.',[M`v(x)>0`])],
]);
splitRecall('R.den',[
 ['denominator-nonzero',pick(M`g(x)=\frac{2}{v(x)}`,'Which condition is required?','nonzero',[['nonzero','v(x)≠0'],['positive','v(x)>0'],['nonnegative','v(x)≥0']],'A denominator may be negative but cannot be zero.',[M`v(x)\ne0`])],
 ['cancellation',pick(M`g(x)=\frac{(x-b)(x+1)}{x-b}`,'Is x=b included in the original domain?','no',[['yes','Yes'],['no','No']],'Simplification does not change the original excluded point.',[M`x\ne b`])],
]);
splitRecall('R.equations',[
 ['log-one',num(M`\ln(1)`,'What is the exact value?',0,'The logarithm of one is zero.',[M`e^0=1,\quad \ln1=0`])],
 ['exp-zero',num(M`\exp(0)`,'What is the exact value?',1,'The exponential of zero is one.',[M`e^0=1`])],
]);
splitRecall('R.logineq',[
 ['log-negative',set(M`\ln(t)<0`,'Find the real set of admissible values of t.','(0,1)','Negative natural logarithms correspond to arguments strictly between zero and one.',[M`0<t<1`])],
 ['log-positive',set(M`\ln(t)>0`,'Find the real set of admissible values of t.','(1,inf)','The natural logarithm is positive for arguments above one.',[M`t>1`])],
]);
splitRecall('R.affine',[
 ['intercept',({...num(M`f(x)=ax+c`,'Write the y-coordinate of the y-intercept.','c','Set x=0.',[M`f(0)=c`]),inputType:undefined})],
 ['affine-root',({...num(M`f(x)=bx+c,\quad b\ne0`,'Write the expression for the root.','-c/b','Solve bx+c=0.',[M`x=-\frac cb`]),inputType:undefined,domainFactor:'b'})],
]);
splitRecall('S.diff',[
 ['negative-difference',pick(M`u_{n+1}<u_n\quad\text{for all }n`,'What is the variation?','down',directions,'Each term is smaller than the preceding term.',[M`u_{n+1}-u_n<0`])],
 ['positive-difference',pick(M`u_{n+1}>u_n\quad\text{for all }n`,'What is the variation?','up',directions,'Each term is larger than the preceding term.',[M`u_{n+1}-u_n>0`])],
]);
splitRecall('S.bound',[
 ['increasing-bounded',pick(M`u_{n+1}\ge u_n,\quad u_n\le 12`,'What can you conclude?','converges',[['unknown','No conclusion'],['converges','The sequence converges'],['diverges','The sequence diverges']],'A nondecreasing bounded-above sequence converges.',[M`\sup_n u_n\le12`])],
 ['decreasing-bounded',pick(M`u_{n+1}\le u_n,\quad u_n\ge -8`,'What can you conclude?','converges',[['converges','The sequence converges'],['unknown','No conclusion'],['diverges','The sequence diverges']],'A nonincreasing bounded-below sequence converges.',[M`\inf_n u_n\ge-8`])],
]);
additionalRecall('S.arith','recurrence',[
 pick(M`u_n\text{ arithmetic with difference }d`,'Recall the recurrence relation.','add',[['multiply','uₙ₊₁ = d·uₙ'],['add','uₙ₊₁ = uₙ + d'],['index','uₙ₊₁ = uₙ + n']],'The same difference is added at every step.',[M`u_{n+1}=u_n+d`]),
 pick(M`v_n\text{ arithmetic with difference }d`,'Recall the recurrence relation.','add',[['index','vₙ₊₁ = vₙ + n'],['add','vₙ₊₁ = vₙ + d'],['multiply','vₙ₊₁ = d·vₙ']],'Add the common difference to the previous term.',[M`v_{n+1}=v_n+d`]),
]);
additionalRecall('S.geom','recurrence',[
 pick(M`u_n\text{ geometric with ratio }r`,'Recall the recurrence relation.','multiply',[['add','uₙ₊₁ = uₙ + r'],['multiply','uₙ₊₁ = r·uₙ'],['index','uₙ₊₁ = uₙ + n']],'Multiply by the common ratio at each step.',[M`u_{n+1}=ru_n`]),
 pick(M`v_n\text{ geometric with ratio }r`,'Recall the recurrence relation.','multiply',[['multiply','vₙ₊₁ = r·vₙ'],['index','vₙ₊₁ = vₙ + n'],['add','vₙ₊₁ = vₙ + r']],'Multiply the previous term by the ratio.',[M`v_{n+1}=rv_n`]),
]);
additionalRecall('S.gsum','general-formula',[
 pick(M`u_p=a,\quad r\ne1,\quad k\text{ terms}`,'Recall the finite geometric-sum formula.','correct',[['other','a(1−rᵏ⁻¹)/(1−r)'],['correct','a(1−rᵏ)/(1−r)'],['arithmetic','k(a+r)/2']],'The exponent is the number of terms k, not k−1.',[M`S=a\frac{1-r^k}{1-r}`]),
 pick(M`v_0=b,\quad r\ne1,\quad m\text{ terms}`,'Recall the finite geometric-sum formula.','correct',[['correct','b(1−rᵐ)/(1−r)'],['other','b(1−rᵐ⁻¹)/(1−r)'],['arithmetic','m(b+r)/2']],'Use the number of summed terms in the numerator.',[M`S=b\frac{1-r^m}{1-r}`]),
]);
additionalRecall('S.asum','general-formula',[
 ({...num(M`a=\text{first term},\ b=\text{last term},\ x=\text{count}`,'Write the arithmetic sum in the specified symbols.','x(a+b)/2','Multiply the endpoint average by the count.',[M`S=\frac{x(a+b)}2`]),inputType:undefined}),
 ({...num(M`b=\text{first term},\ c=\text{last term},\ y=\text{count}`,'Write the arithmetic sum in the specified symbols.','y(b+c)/2','Use both endpoints and the exact number of terms.',[M`S=\frac{y(b+c)}2`]),inputType:undefined}),
]);

export const STAGE4_SKILLS=Object.freeze(skills.map(Object.freeze));
export const STAGE4_ITEMS=Object.freeze(items.map(Object.freeze));
export const STAGE4_RECALL_TOPICS=Object.freeze(topics.map(Object.freeze));
