// Original Sciences Po preparation analogues. No private paper or answer key is
// copied into this bank. The 33 units are an editorial grouping, not exam marks.
// A/B are practice variants. C is reserved for the mixed exam route.
/** @template T @param {T} value @returns {T} */
const freeze=value=>{
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}
 return value;
};
const math=value=>({math:value}),text=value=>({text:value});
const sign=n=>n<0?String(n):'+'+n;
const frac=(a,b)=>'\\frac{'+a+'}{'+b+'}';
const reducedFrac=(a,b)=>{let x=Math.abs(a),y=Math.abs(b);while(y){[x,y]=[y,x%y];}return frac(a/x,b/x);};
const xPower=n=>n===1?'x':'x^{'+n+'}';
const polynomial=(a,b,c)=>a+'x^2'+sign(b)+'x'+sign(c);
const props=(id,title,skill,skills,prompt,promptMath,helpHints)=>({
 id,title,skill,remediationSkills:skills,prerequisites:[],requires:[],provides:[],
 prompt,promptMath,helpHints,
});
const written=(base,blocks,rubric,extra={})=>({...base,kind:'written',responseFormat:'calculation',
 fields:[{id:'answer',label:'Your reasoning and answer',type:'text'}],solution:{blocks,rubric},...extra});
const reasoning=(base,task,blocks,extra={})=>({...base,kind:'reasoning',fields:[],
 task:{...task,requiresReasoning:true},solution:{blocks},...extra});
const finalExpression=(base,answer,labels,blocks)=>reasoning(base,
 {kind:'final-expression',answer,variables:['x'],finalLabels:labels},blocks,{assessmentPolicy:'authored-final-expression-v2'});
const numeric=(id,label)=>({id,label,type:'math',numeric:true});
const choice=(id,label,options)=>({id,label,type:'choice',options});

export const SCIENCES_PO_TOPICS=freeze([
 {id:'sequences',title:'Sequences',icon:'uₙ',questionCount:4,skills:['S.index','S.arith','S.geom','S.asum','S.gsum','S.diff','S.bound']},
 {id:'quadratics',title:'Quadratics',icon:'x²',questionCount:4,skills:['Q.delta','Q.roots','Q.sign','Q.ineq']},
 {id:'reference-functions',title:'Reference functions',icon:'f',questionCount:9,skills:['R.sqrt','R.den','R.log','R.domain','R.equations','R.logineq','R.affine']},
 {id:'differentiation',title:'Differentiation',icon:'f′',questionCount:8,skills:['D.poly','D.basic','D.prod','D.quot','D.chain','D.composite','D.mix']},
 {id:'tangents',title:'Tangents',icon:'T',questionCount:3,skills:['T.line']},
 {id:'function-study',title:'Function study',icon:'↗',questionCount:5,skills:['O.sign','O.variation','O.cost']},
]);
const topic=id=>SCIENCES_PO_TOPICS.find(t=>t.id===id);
const configs={
 A:{sequence:[15,-2,3,3,3],quadratic:[2,3,4,4,-3,6,-8],
    reference:{sqrt:[9,4],pole:5,offset:2,logRoots:[3,4],exponential:[4,-1],expEquation:[3,7],logEquation:[5,3],sqrtEquation:[2,5],logThreshold:1,logRelation:'>=',affine:[-3,12]},
    derivative:{poly:[5,-4,3,-8],basic:[4,3],product:[1,3],quotient:[3,2,4],root:[4,3],exp:[1,-6],log:[3,2],mixed:[4,3]},
    tangent:{poly:[-3,2,1],log:2,exp:3},study:{critical:5,constant:8,lo:1,hi:10}},
 B:{sequence:[20,-4,2,4,5],quadratic:[3,4,5,5,-2,8,-11],
    reference:{sqrt:[11,3],pole:6,offset:3,logRoots:[4,5],exponential:[5,-3],expEquation:[4,9],logEquation:[4,2],sqrtEquation:[3,6],logThreshold:0,logRelation:'<=',affine:[-4,10]},
    derivative:{poly:[3,-7,4,-9],basic:[6,5],product:[4,2],quotient:[4,3,2],root:[6,1],exp:[2,-3],log:[4,3],mixed:[5,4]},
    tangent:{poly:[-4,5,2],log:3,exp:4},study:{critical:7,constant:6,lo:1,hi:14}},
 C:{sequence:[18,-5,4,3,4],quadratic:[2,5,6,6,-4,8,-9],
    reference:{sqrt:[13,5],pole:7,offset:4,logRoots:[5,6],exponential:[6,-5],expEquation:[5,11],logEquation:[6,4],sqrtEquation:[4,7],logThreshold:-1,logRelation:'>=',affine:[-5,15]},
    derivative:{poly:[6,-5,1,-4],basic:[8,7],product:[2,3],quotient:[5,1,6],root:[8,5],exp:[3,-2],log:[5,4],mixed:[6,5]},
    tangent:{poly:[-5,6,3],log:4,exp:5},study:{critical:8,constant:7,lo:2,hi:16}},
};
/**
 * @param {string} form
 * @param {string} id
 * @param {any[]} parts
 * @param {{givens?:string,statement?:string,bounds?:number[]|null,facts?:Record<string,any>}} [options]
 */
function paper(form,id,parts,{givens='',statement='',bounds=null,facts={}}={}){
 const t=topic(id);
 return {id:'sp-'+id+'-'+form.toLowerCase()+'-v1',contentVersion:1,topicId:id,form,
  title:t.title+' · Practice '+form,practiceMode:true,heldOut:form==='C',
  statement:statement||'Solve each complete question in your own way. Show calculations or a short justification where needed.',
  givens,bounds,facts,provenance:{kind:'independently-authored',purpose:'exam-format practice analogue'},
  parts:parts.map((p,index)=>({...p,id:'sp-'+id+'-'+(index+1)+'-'+form.toLowerCase(),
    sourceUnit:id+'.'+(index+1),topicId:id,form,
    ...(givens&&!p.givens?{givens}:{}),...(statement&&!p.statement?{statement}:{})}))};
}
function sequences(form,c){
 const [u0,d,v0,r,k]=c.sequence,u5=u0+5*d,v5=v0*r**5,us=3*(u0+u5),vs=v0*(r**6-1)/(r-1);
 const givens='u_n='+u0+sign(d)+'n,\\qquad v_n='+v0+'\\cdot'+r+'^n,\\qquad n\\geq0';
 const base=(id,title,skill,skills,prompt,hints)=>props(id,title,skill,skills,prompt,'',hints);
 return paper(form,'sequences',[
  written(base('nature','Arithmetic and geometric sequences','S.arith',['S.arith','S.geom'],
   'Show that u is arithmetic and v is geometric. Give their common difference d and common ratio r.',
   ['An arithmetic sequence has a constant difference; a geometric sequence has a constant ratio.','Compare consecutive terms of each sequence.']),
   [math('u_{n+1}-u_n='+d+'\\quad\\Rightarrow\\quad d='+d),
    math(frac('v_{n+1}','v_n')+'='+r+'\\quad\\Rightarrow\\quad r='+r),
    text('The difference and ratio are constant; every term of v is nonzero.')],
   ['Justifies the constant difference and the constant ratio, rather than only naming them.','Uses d for the arithmetic difference and r for the geometric ratio.']),
  written(base('recurrences','Recurrence relations','S.index',['S.index','S.arith','S.geom'],
   'Give a recurrence relation and the initial term for each sequence.',
   ['A recurrence gives the next term from the current term.','An initial term is needed as well as a recurrence.']),
   [math('u_0='+u0+',\\qquad u_{n+1}=u_n'+sign(d)),
    math('v_0='+v0+',\\qquad v_{n+1}='+r+'v_n\\quad(n\\geq0)')],
   ['Includes both initial terms.','Gives both recurrences with the correct difference or ratio.']),
  written(base('sixth-and-sums','Sixth terms and finite sums','S.asum',['S.index','S.asum','S.gsum'],
   'Calculate the sixth term of each sequence and the sum of its first six terms.',
   ['Count terms from the stated starting index.','For six terms, use the arithmetic or geometric sum formula.']),
   [text('The first term has index 0, so the sixth term has index 5.'),
    math('u_5='+u0+'+5('+d+')='+u5+',\\qquad v_5='+v0+'\\cdot'+r+'^5='+v5),
    math('\\sum_{n=0}^{5}u_n='+frac('6('+u0+sign(u5)+')','2')+'='+us),
    math('\\sum_{n=0}^{5}v_n='+v0+frac(r+'^6-1',r+'-1')+'='+vs)],
   ['Uses index 5 for the sixth term and includes exactly six terms in each sum.','Gives both requested terms and both sums.'],
   {authoredCheck:{kind:'sequences',u0,d,v0,r,sixth:[u5,v5],sums:[us,vs]}}),
  written({...base('convergence','Variation, bounds and convergence','S.diff',['S.diff','S.bound'],
   'Study the variation of w, find bounds and justify whether it converges.',
   ['A monotone bounded sequence converges.','Compare w at consecutive indices, then compare its numerator and denominator.']),
   givens:'w_n='+frac('n','n+'+k)+',\\qquad n\\geq0'},
   [math('w_{n+1}-w_n='+frac(k,'(n+'+k+')(n+'+(k+1)+')')+'>0'),
    math('0\\leq w_n<1'),
    text('The sequence is increasing and bounded above, hence it converges.'),
    math('w_n=1-'+frac(k,'n+'+k)+'\\longrightarrow1')],
   ['Shows the difference is positive for every allowed index.','Gives valid lower and upper bounds.','Connects monotonicity and boundedness to convergence.'],
   {responseFormat:'justification'}),
 ],{givens});
}
function quadratics(form,c){
 const [a,left,right,double,hA,hB,hC]=c.quadratic;
 const p={a,b:-a*(left+right),c:a*left*right};
 const delta=p.b*p.b-4*p.a*p.c,hd=hB*hB-4*hA*hC;
 const base=(id,title,prompt,promptMath)=>props(id,title,'Q.delta',['Q.delta','Q.roots','Q.sign'],prompt,promptMath,
 ['Use the discriminant to determine the real-root case.','The leading coefficient determines the sign outside two distinct roots.']);
 const task='Calculate the discriminant, find all real roots and determine the sign of the polynomial.';
 const first=written(base('distinct','First quadratic',task,'f(x)='+polynomial(p.a,p.b,p.c)),
  [math('\\Delta=('+p.b+')^2-4\\cdot'+p.a+'\\cdot'+p.c+'='+delta),
   math('f(x)='+a+'(x-'+left+')(x-'+right+')'),
   math('f(x)=0\\iff x\\in\\{'+left+','+right+'\\}'),
   text('Positive for x<'+left+' or x>'+right+'; negative between the roots; zero at both roots.')],
  ['Computes the discriminant and both roots.','States the sign on all three intervals and identifies both zeros.'],
  {authoredCheck:{kind:'quadratic',...p,delta,roots:[left,right]}});
 const second=written(base('double','Second quadratic',task,'g(x)=x^2+'+(2*double)+'x+'+double**2),
  [math('\\Delta='+(2*double)+'^2-4\\cdot'+double**2+'=0'),
   math('g(x)=(x+'+double+')^2'),
   text('The only real root is −'+double+' (a double root). The polynomial is positive elsewhere and zero at that root.')],
  ['Identifies the double root without inventing a second distinct root.','States nonnegativity on the whole real line.'],
  {authoredCheck:{kind:'quadratic',a:1,b:2*double,c:double**2,delta:0,roots:[-double]}});
 const third=written(base('none','Third quadratic',task,'h(x)='+polynomial(hA,hB,hC)),
  [math('\\Delta=('+hB+')^2-4('+hA+')('+hC+')='+hd+'<0'),
   text('There are no real roots. The leading coefficient is negative, so h(x)<0 for every real x.')],
  ['Distinguishes no real roots from a missing calculation.','Uses the negative leading coefficient to determine the sign.'],
  {authoredCheck:{kind:'quadratic',a:hA,b:hB,c:hC,delta:hd,roots:[]}});
 const inequality=written(props('inequality','A quadratic inequality','Q.ineq',['Q.sign','Q.ineq'],
  'Deduce the complete set of real solutions of the inequality.','f(x)='+polynomial(p.a,p.b,p.c)+',\\qquad f(x)\\leq0',
  ['Use the sign of f and include zeros for a non-strict inequality.','The solution consists of the intervals where f is negative or zero.']),
  [text('The polynomial is negative between its roots and zero at both endpoints.'),math('S=['+left+','+right+']')],
  ['Selects the interval between the two roots.','Includes both endpoints because the inequality is non-strict.']);
 return paper(form,'quadratics',[first,second,third,inequality]);
}
function referenceFunctions(form,c){
 const z=c.reference,[a,b]=z.sqrt,[l,r]=z.logRoots;
 const domain=(id,title,skill,promptMath,blocks,rubric,hints)=>written(props(id,title,skill,[skill],
  'Determine the domain over the real numbers and justify any restriction.',promptMath,hints),blocks,rubric);
 const solve=(id,title,promptMath,blocks,rubric)=>written(props(id,title,'R.equations',['R.equations'],
  'Solve over the real numbers. Give the complete solution set and check any domain restriction.',promptMath,
  ['Use the inverse of the reference function.','Keep the expression inside a logarithm positive and any square-root condition.']),blocks,rubric);
 const [ek,ev]=z.expEquation,[ls,lv]=z.logEquation,[ss,sv]=z.sqrtEquation,[m,intercept]=z.affine;
 const threshold=z.logThreshold,rel=z.logRelation;
 const boundary=threshold===0?'1':threshold===1?'e':'e^{'+threshold+'}';
 const root=Number.isInteger(-intercept/m)?String(-intercept/m):reducedFrac(intercept,-m);
 const parts=[
  domain('root-domain','Square-root domain','R.sqrt','f(x)=\\sqrt{'+a+'-'+b+'x}',
   [math(a+'-'+b+'x\\geq0\\iff x\\leq'+frac(a,b)),math('D_f=\\left]-\\infty,'+frac(a,b)+'\\right]')],
   ['Requires a nonnegative radicand.','Reverses the inequality when dividing by a negative number.'],
   ['The expression inside a square root must be nonnegative.','Solve the resulting linear inequality.']),
  domain('rational-domain','Rational-function domain','R.den','g(x)='+frac('x+'+z.offset,'x^2-'+z.pole**2),
   [math('x^2-'+z.pole**2+'=0\\iff x\\in\\{-'+z.pole+','+z.pole+'\\}'),
    math('D_g=\\mathbb{R}\\setminus\\{-'+z.pole+','+z.pole+'\\}')],
   ['Excludes every zero of the original denominator.','Keeps every other real number.'],
   ['A denominator cannot be zero.','Find all real zeros of the denominator.']),
  domain('log-domain','Logarithmic domain','R.log','h(x)=\\ln(x^2-'+(l+r)+'x+'+l*r+')',
   [math('x^2-'+(l+r)+'x+'+l*r+'=(x-'+l+')(x-'+r+')>0'),
    math('D_h=]-\\infty,'+l+'[\\,\\cup\\,]'+r+',+\\infty[')],
   ['Requires a strictly positive logarithm argument.','Excludes both roots and the interval where the argument is negative.'],
   ['A logarithm requires a strictly positive argument.','Use the sign of the quadratic argument.']),
  domain('exponential-domain','Exponential domain','R.domain','j(x)=e^{'+z.exponential[0]+'x'+sign(z.exponential[1])+'}',
   [text('The linear exponent is defined for every real x, and the exponential accepts every real input.'),math('D_j=\\mathbb{R}')],
   ['Does not impose an unnecessary positivity restriction on the exponent.'],
   ['An exponential accepts every real input.','Check whether the exponent itself imposes a restriction.']),
  solve('exponential-equation','An exponential equation','e^{'+ek+'x}='+ev,
   [math(ek+'x=\\ln('+ev+')'),math('S=\\left\\{'+frac('\\ln('+ev+')',ek)+'\\right\\}')],
   ['Uses the logarithm to invert the exponential.','Divides by the coefficient of x.']),
  solve('log-equation','A logarithmic equation','\\ln(x+'+ls+')='+lv,
   [math('x>'+(-ls)+',\\qquad x+'+ls+'=e^{'+lv+'}'),math('S=\\{e^{'+lv+'}-'+ls+'\\}')],
   ['States or checks the logarithm domain.','Inverts the logarithm and isolates x.']),
  solve('root-equation','A square-root equation','\\sqrt{x-'+ss+'}='+sv,
   [math('x\\geq'+ss+',\\qquad x-'+ss+'='+sv+'^2'),math('S=\\{'+(sv**2+ss)+'\\}')],
   ['Checks the square-root domain.','Squares the positive right-hand side and isolates x.']),
  written(props('log-inequality','A logarithmic inequality','R.logineq',['R.logineq'],
   'Solve the inequality over the real numbers and give the complete solution set.',
   '\\ln x'+(rel==='>='?'\\geq':'\\leq')+threshold,
   ['The logarithm is strictly increasing on positive inputs.','Use its inverse while keeping x>0.']),
   [math('x>0,\\qquad \\ln x'+(rel==='>='?'\\geq':'\\leq')+threshold+'\\iff x'+(rel==='>='?'\\geq ':'\\leq ')+boundary),
    math('S='+(rel==='>='?'['+boundary+',+\\infty[':']0,'+boundary+']'))],
   ['Keeps the logarithm domain.','Uses the correct endpoint inclusion and inequality direction.']),
  written(props('affine','An affine function','R.affine',['R.affine'],
   'Give the slope, the y-intercept and the real zero. State how the function varies over the real line.',
   'p(x)='+m+'x'+sign(intercept),
   ['In mx+b, m is the slope and b is the y-intercept.','Find the zero by solving p(x)=0; the sign of m determines variation.']),
   [math('m='+m+',\\qquad p(0)='+intercept+',\\qquad p(x)=0\\iff x='+root),
    text('The y-intercept is (0, '+intercept+'). The slope is negative, so p is strictly decreasing on the real line.')],
   ['Distinguishes slope, y-intercept and x-intercept.','States the correct variation.']),
 ];
 return paper(form,'reference-functions',parts);
}
function differentiation(form,c){
 const z=c.derivative,[a,b,c1,d]=z.poly,[s,t]=z.basic,[k,n]=z.product,[qa,qb,qc]=z.quotient;
 const [ra,rb]=z.root,[ea,eb]=z.exp,[la,lb]=z.log,[mc,md]=z.mixed;
 const polySource=a+'x^3'+sign(b)+'x^2'+(c1===1?'+x':c1===-1?'-x':sign(c1)+'x')+sign(d),polyAnswer=3*a+'x^2'+sign(2*b)+'x'+sign(c1);
 const quotientSource='('+qa+'x+'+qb+')/(x-'+qc+')',quotientAnswer=(-qa*qc-qb)+'/(x-'+qc+')^2';
 const derivative=(id,title,skill,latex,source,answer,answerLatex,domain,blocks,hints,automatic=false,excluded=[])=>{
  const base=props(id,title,skill,[skill],'Differentiate the function. State where your derivative is valid.','f(x)='+latex,hints);
  const check={authoredCheck:{kind:'derivative',source,answer,domain}};
  const solution=[...blocks,math("f'(x)="+answerLatex+',\\qquad '+domain)];
  if(automatic)return reasoning(base,{kind:'derivative',source,answer,symbol:'f',domain:{exclude:excluded},recommendDomainDeclaration:excluded.length>0},solution,check);
  return written(base,solution,['Uses an appropriate differentiation rule.','Gives the complete derivative and its valid domain.'],check);
 };
 const parts=[
  derivative('polynomial','Polynomial derivative','D.poly',polySource,polySource,polyAnswer,polyAnswer,'x\\in\\mathbb{R}',
   [math("f'(x)="+a+'\\cdot3x^2'+(b<0?'-':'+')+Math.abs(b)+'\\cdot2x'+sign(c1))],
   ['For each power, use (xⁿ)′=nxⁿ⁻¹.','Differentiate each term and preserve its coefficient.'],true),
  derivative('basic','Square root and reciprocal','D.basic',s+'\\sqrt{x}+'+frac(t,'x'),s+'*sqrt(x)+'+t+'/x',
   (s/2)+'/sqrt(x)-'+t+'/x^2',frac(s/2,'\\sqrt{x}')+'-'+frac(t,'x^2'),'x>0',
   [math("(\\sqrt{x})'="+frac(1,'2\\sqrt{x}')+",\\qquad (1/x)'=-"+frac(1,'x^2'))],
   ['Use the square-root and reciprocal derivatives.','Both terms require x>0 here.']),
  derivative('product','Polynomial times logarithm','D.prod',(k===1?'':k)+'x^{'+n+'}\\ln x',k+'*x^'+n+'*log(x)',
   k*n+'*x^'+(n-1)+'*log(x)+'+k+'*x^'+(n-1),
   k*n+xPower(n-1)+'\\ln x+'+(k===1?'':k)+xPower(n-1),'x>0',
   [math("(uv)'=u'v+uv'")],
   ['This is a product of two functions of x.','Keep the logarithm domain when applying the product rule.']),
  derivative('quotient','Quotient derivative','D.quot',frac(qa+'x+'+qb,'x-'+qc),quotientSource,quotientAnswer,
   frac(-qa*qc-qb,'(x-'+qc+')^2'),'x\\ne'+qc,
   [math("f'(x)="+frac(qa+'(x-'+qc+')-('+qa+'x+'+qb+')','(x-'+qc+')^2'))],
   ['For a quotient, use (u′v−uv′)/v².','Keep the subtraction order and the original denominator restriction.'],true,[qc]),
  derivative('root-composition','Square-root composition','D.chain','\\sqrt{'+ra+'x+'+rb+'}','sqrt('+ra+'*x+'+rb+')',
   (ra/2)+'/sqrt('+ra+'*x+'+rb+')',frac(ra/2,'\\sqrt{'+ra+'x+'+rb+'}'),'x>-'+frac(rb,ra),
   [text('Multiply the derivative of the square root by the derivative of its inside expression.')],
   ['Differentiate the outside function and multiply by the inside derivative.','The derivative denominator must be nonzero.']),
  derivative('exponential-composition','Exponential composition','D.chain','e^{'+(ea===1?'':ea)+'x^2'+sign(eb)+'x}',
   'exp('+ea+'*x^2'+sign(eb)+'*x)','('+2*ea+'*x'+sign(eb)+')*exp('+ea+'*x^2'+sign(eb)+'*x)',
   '('+2*ea+'x'+sign(eb)+')e^{'+(ea===1?'':ea)+'x^2'+sign(eb)+'x}','x\\in\\mathbb{R}',
   [math("(e^{u})'=u'e^u")],
   ['Use the derivative of an exponential composition.','Multiply the original exponential by the derivative of its exponent.']),
  derivative('log-composition','Logarithmic composition','D.chain','\\ln('+la+'x^2+'+lb+')','log('+la+'*x^2+'+lb+')',
   2*la+'*x/('+la+'*x^2+'+lb+')',frac(2*la+'x',la+'x^2+'+lb),'x\\in\\mathbb{R}',
   [math(la+'x^2+'+lb+'>0'),math("(\\ln u)'="+frac("u'","u"))],
   ['For ln(u), use u′/u where u>0.','Check the sign of the argument before stating the domain.']),
  derivative('mixed','Product with an exponential','D.mix','(x^2+'+mc+')e^{-'+md+'x}',
   '(x^2+'+mc+')*exp(-'+md+'*x)','(2*x-'+md+'*(x^2+'+mc+'))*exp(-'+md+'*x)',
   '(2x-'+md+'x^2-'+md*mc+')e^{-'+md+'x}','x\\in\\mathbb{R}',
   [math("f'(x)=2xe^{-"+md+'x}-'+md+'(x^2+'+mc+')e^{-'+md+'x}')],
   ['Use the product rule, then the chain rule for the exponential factor.','Factor the common exponential after differentiating.']),
 ];
 return paper(form,'differentiation',parts);
}
function tangents(form,c){
 const z=c.tangent,[b,c1,at]=z.poly;
 const source='x^3'+sign(b)+'x^2'+sign(c1)+'x',derivative='3x^2'+sign(2*b)+'x'+sign(c1);
 const slope=3*at**2+2*b*at+c1,value=at**3+b*at**2+c1*at,intercept=value-slope*at;
 const line=m=>m===1?'x':m===-1?'-x':m+'x',full=(m,b)=>line(m)+(b===0?'':sign(b));
 const base=(id,title,promptMath)=>props(id,title,'T.line',['T.line'],
  'Find the equation of the tangent at the indicated abscissa. Show your calculation.',promptMath,
  ['A tangent at x=a has equation y=f(a)+f′(a)(x−a).','Evaluate both the function and its derivative at the specified point.']);
 return paper(form,'tangents',[
  finalExpression(base('polynomial','Tangent to a polynomial','f(x)='+source+',\\qquad a='+at),
   full(slope,intercept),['y','T(x)'],
   [math("f'(x)="+derivative),math('f('+at+')='+value+",\\qquad f'("+at+')='+slope),
    math('y='+slope+'(x-'+at+')'+sign(value)+'='+full(slope,intercept))]),
  finalExpression(base('logarithm','Tangent to a logarithm','f(x)='+z.log+'\\ln x,\\qquad a=1'),
   full(z.log,-z.log),['y','T(x)'],
   [math("f'(x)="+frac(z.log,'x')+'\\quad(x>0)'),
    math("f(1)=0,\\qquad f'(1)="+z.log),math('y='+z.log+'(x-1)='+full(z.log,-z.log))]),
  finalExpression(base('exponential','Tangent to an exponential product','f(x)=(x+'+z.exp+')e^x,\\qquad a=0'),
   full(z.exp+1,z.exp),['y','T(x)'],
   [math("f'(x)=(x+"+(z.exp+1)+')e^x'),
    math('f(0)='+z.exp+",\\qquad f'(0)="+(z.exp+1)),math('y='+full(z.exp+1,z.exp))]),
 ]);
}
function functionStudy(form,c){
 const {critical:k,constant:b,lo,hi}=c.study,k2=k*k;
 const source='x+'+k2+'/x+'+b,answer='(x^2-'+k2+')/x^2';
 const cost=x=>x+k2/x+b,values=[cost(lo),cost(k),cost(hi)],bounds=[lo,hi],quantity=k*100;
 const givens='C(x)=x+'+frac(k2,'x')+'+'+b+',\\qquad x\\in['+lo+','+hi+']';
 const statement='A manufacturer models its average cost C in euros per item. The variable x is production in hundreds of items, within the stated interval.';
 const facts={
  signs:{bounds,critical:k,signs:['−','0','+']},
  variation:{bounds,critical:k,values,directions:['↘','↗']},
 };
 const base=(id,title,skill,prompt,promptMath,hints)=>({
  ...props(id,title,skill,[skill],prompt,promptMath,hints),bounds,facts,
 });
 const parts=[
  reasoning(base('derivative','Derivative of average cost','D.basic',
   'Show that the derivative has the following form over the production interval.',
   "C'(x)="+frac('x^2-'+k2,'x^2'),
   ['Differentiate x, the reciprocal term and the constant separately.','Put the derivative over a common denominator to obtain the requested form.']),
   {kind:'derivative',source,answer,symbol:'C',domain:{interval:bounds},finalForm:'target-fraction'},
   [math("C'(x)=1-"+frac(k2,'x^2')+'='+frac('x^2-'+k2,'x^2'))],
   {authoredCheck:{kind:'derivative',source,answer,domain:'['+lo+','+hi+']'}}),
  {...base('sign','Sign of the derivative','O.sign',
   'Determine the sign of the derivative on the production interval and present a complete sign table.','',
   ['Separate the signs of the numerator and denominator.','On this interval x² is positive. Factor the numerator to find the critical point.']),
   kind:'dynamic-sign-table',fields:[],tableSymbol:"C'",
   tableSpec:{domain:bounds,points:[lo,k,hi].map(String),pointSigns:['-','0','+'],intervalSigns:['-','+'],expression:answer,symbol:"C'"},
   solution:{blocks:[math('x^2-'+k2+'=(x-'+k+')(x+'+k+')'),
    text('The denominator is positive. The derivative is negative before '+k+', zero there, and positive after it.'),{table:'signs'}]}},
  {...base('variation','Variation of average cost','O.variation',
   'Construct the complete variation table of C over the production interval.','',
   ['Derivative signs give the directions of variation.','Evaluate C at the endpoints and at each critical point.']),
   kind:'dynamic-variation-table',fields:[],tableSymbol:'C',
   tableSpec:{domain:bounds,points:[lo,k,hi].map(String),values:values.map(String),directions:['decreasing','increasing'],expression:source,symbol:'C'},
   solution:{blocks:[math('C('+lo+')='+values[0]+',\\qquad C('+k+')='+values[1]+',\\qquad C('+hi+')='+values[2]),{table:'variation'}]}},
  {...base('optimum','Optimal production','O.cost',
   'Find the production quantity that minimizes average cost and give the minimum cost per item, with both units.','',
   ['Use the minimum on the feasible production interval.','Convert from hundreds of items to the requested production quantity.']),
   kind:'optimum',assessmentPolicy:'quantities-v2',
   fields:[numeric('quantity','Production quantity'),choice('quantityUnit','Production unit',[['items','Items'],['hundreds','Hundreds of items']]),
    numeric('cost','Minimum average cost'),choice('costUnit','Cost unit',[['eur-per-item','EUR per item'],['cent-per-item','Cents per item'],['eur-total','EUR total']])],
   quantitySpec:{quantity:String(quantity),quantityUnit:'items',cost:String(values[1]),costUnit:'eur-per-item'},
   solution:{blocks:[text('The change from decreasing to increasing gives the minimum at x='+k+'.'),
    math(k+'\\times100='+quantity+'\\ \\text{items},\\qquad C('+k+')='+values[1]+'\\ \\text{EUR/item}')]}},
  written(base('interpretation','Economic interpretation','O.variation',
   'Explain, using the model, why increasing production does not always reduce the average cost.','',
   ['Interpret the two directions of variation in context.','Distinguish average cost per item from total production cost.']),
   [text('Average cost decreases from '+lo*100+' to '+quantity+' items, then increases up to '+hi*100+' items. Producing beyond '+quantity+' items therefore raises average cost in this model.')],
   ['States both production ranges with the correct directions of change.','Explains the claim using the model, without inventing an economic cause.','Keeps average cost separate from total cost.'],
   {responseFormat:'justification',remediationSkills:['O.variation','O.cost']}),
 ];
 return paper(form,'function-study',parts,{givens,statement,bounds,facts});
}
const buildForm=(form,c)=>[sequences(form,c),quadratics(form,c),referenceFunctions(form,c),differentiation(form,c),tangents(form,c),functionStudy(form,c)];
export const SCIENCES_PO_FORMS=freeze({A:buildForm('A',configs.A),B:buildForm('B',configs.B),C:buildForm('C',configs.C)});
export const SCIENCES_PO_TOPIC_PAPERS=freeze([...SCIENCES_PO_FORMS.A,...SCIENCES_PO_FORMS.B]);
// This is an independently authored rehearsal, not a reconstruction of an
// official paper, its weighting, its duration, or its permitted aids.
export const SCIENCES_PO_EXAM_PAPERS=freeze([{
 id:'sp-exam-c-v1',contentVersion:1,title:'Sciences Po · Mixed exam practice',form:'C',
 practiceMode:false,heldOut:true,statement:'Work through the complete questions in your own order. Keep your calculations and explanations. Corrections appear only after you submit.',
 givens:'',bounds:null,facts:{},provenance:{kind:'independently-authored',purpose:'held-out mixed exam-format rehearsal'},
 parts:SCIENCES_PO_FORMS.C.flatMap(p=>p.parts),
}]);
export const SCIENCES_PO_QUESTION_UNITS=33;
