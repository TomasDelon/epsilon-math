// Independently authored curriculum extension. No private worksheet questions are imported.
// R: revision objectives; E: additional taught scope; F: prerequisite repair.
// Automatic expression checks establish an answer, not arbitrary mathematical reasoning.
const M=String.raw;
const skills=[],items=[],topics=[],coverage=[];
const signed=n=>n<0?String(n):'+'+n;
const term=(a,v)=>a===0?'':(a===1?'':a===-1?'-':a)+v;
const linear=(a,b,v='x')=>term(a,v)+(b?signed(b):'');
const poly=(a,b,c)=>term(a,'x^2')+(b?(b>0?'+':'')+term(b,'x'):'')+(c?signed(c):'');
const frac=(n,d=1)=>{if(!d)throw Error('Zero denominator');if(d<0){n=-n;d=-d;}let a=Math.abs(n),b=d;while(b)[a,b]=[b,a%b];const g=a||1;n/=g;d/=g;return d===1?String(n):n+'/'+d;};
const tex=s=>String(s).replace(/(-?\d+)\/(\d+)/g,'\\frac{$1}{$2}');
const expression=(given,prompt,answer,explanation,steps,extra={})=>({given,prompt,answer:String(answer),expressionOnly:true,explanation,steps,...extra});
const number=(given,prompt,answer,explanation,steps)=>expression(given,prompt,answer,explanation,steps,{inputType:'number',expressionOnly:false});
const choice=(given,prompt,answer,options,explanation,steps)=>({given,prompt,answer,options,explanation,steps});
const manual=(given,prompt,answer,explanation,steps)=>({given,prompt,answer,inputType:'manual-expression',explanation,steps});
const written=(...args)=>({...manual(...args),inputType:'manual-written'});
const set=(given,prompt,answer,explanation,steps)=>({given,prompt,answer,inputType:'real-set',explanation,steps});
const support=(text,math,example)=>({text,math,example});
const yesNo=[['yes','Yes'],['no','No']];
const directions=[['up','Increasing'],['down','Decreasing'],['constant','Constant'],['neither','Not monotone over the whole domain']];
const extremum=[['min','Strict local minimum'],['max','Strict local maximum'],['saddle','Saddle point'],['unknown','Test inconclusive']];
const qyes=(given,prompt,yes,explanation,steps)=>choice(given,prompt,yes?'yes':'no',yesNo,explanation,steps);
function add(id,name,icon,family,scope,prerequisites,rule,make,configs,recalls,limits=''){
 if(configs.length!==8)throw Error('Eight independent variants required: '+id);
 const prefix='s5-'+id.toLowerCase().replace('.','-');
 skills.push({id,name,icon,family,prerequisites,priority:40+skills.length,scope});
 coverage.push({skill:id,scope,answerScope:limits||'Bounded exact answer validation; no automatic certification of the learner’s method.'});
 configs.forEach((config,i)=>{
  const phase=i<2?'diagnostic':i<6?'practice':'delayed';
  const suffix=i<2?'d'+(i+1):i<6?'p'+(i-1):'l'+(i-5);
  items.push({id:prefix+'-'+suffix,skill:id,activity:phase==='diagnostic'?'diagnostic':'solve',title:phase==='diagnostic'?'Diagnostic':phase==='delayed'?'Mixed review':name,
   ...(phase==='diagnostic'?{placement:true}:phase==='delayed'?{delayed:true}:{rule}),...make(config)});
 });
 for(const [suffix,questions] of recalls){
  if(questions.length!==2)throw Error('Two fresh variants per atomic recall objective: '+id);
  const topic=prefix+'-'+suffix;topics.push({id:topic,skill:id});
  questions.forEach((q,i)=>items.push({id:topic+'-r'+(i+1),skill:id,activity:'recall',topic,title:'Recall',...q}));
 }
}
const pair=(make,a,b)=>[make(a),make(b)];
const rationalRule=support('Keep original nonzero-denominator restrictions when simplifying. Equivalent values do not restore points excluded by the original expression.',M`b,d\ne0:\quad\frac ab+\frac cd=\frac{ad+bc}{bd}`,[M`\frac35+\frac14=\frac{17}{20}`]);

// Prerequisite repair. These are not asserted to be separate exam chapters.
add('F.combine','Collect like terms','∑','Foundations','F',['F.sign'],support(
 'Only terms with the same variable part combine. Add their signed coefficients and combine constants separately.',
 M`ax^2+bx^2=(a+b)x^2`,[M`7x^2-3x^2+4x=4x^2+4x`]),
 ([a,b,c,d])=>expression('('+linear(a,b)+')+('+linear(c,d)+')','Simplify the expression.',linear(a+c,b+d),
 'Combine the two coefficients of x, then the constants.',[M`ax+cx=(a+c)x`,linear(a+c,b+d)],{expressionOnly:false}),
 [[7,-8,-4,3],[-5,9,8,-2],[11,-6,-3,-5],[-9,-4,2,13],[6,7,-10,5],[13,-11,4,8],[-12,14,7,-9],[15,-3,-8,17]],
 [['coefficients',pair(([a,b])=>number(term(a,'x')+(b>0?'+':'')+term(b,'x'),'What is the coefficient of x after collecting terms?',a+b,'Add the signed coefficients.',[String(a)+'+('+b+')='+String(a+b)]),[8,-3],[-7,12])]]);
add('F.double','Multiply brackets','( )( )','Foundations','F',['F.dist'],support(
 'Multiply each term in one factor by every term in the other, then collect equal powers.',
 M`(a+b)(c+d)=ac+ad+bc+bd`,[M`(x+6)(x-2)=x^2+4x-12`]),
 ([a,b,c,d])=>expression('('+linear(a,b)+')('+linear(c,d)+')','Expand the product.',poly(a*c,a*d+b*c,b*d),
 'There are four products. The two middle products combine into the coefficient of x.',[poly(a*c,a*d+b*c,b*d)],{expressionOnly:false,cat:'expand'}),
 [[2,5,3,-4],[4,-3,1,7],[3,8,2,-5],[-2,7,3,4],[5,-2,2,9],[1,-8,4,-3],[-3,5,2,-7],[6,1,1,-9]],
 [['four-products',pair(([a,b])=>number('(x+'+a+')(x+'+b+')','What is the coefficient of x after expansion?',a+b,'The cross-products add.',['x^2+'+(a+b)+'x+'+a*b]),[7,4],[8,5])]]);
add('F.ident','Square identities','a²','Foundations','F',['F.double'],support(
 'The square of a sum contains a middle product. The sign of that middle term changes for a difference.',
 M`(a-b)^2=a^2-2ab+b^2`,[M`(2x-5)^2=4x^2-20x+25`]),
 ([a,b])=>expression('('+linear(a,b)+')^2','Expand the square.',poly(a*a,2*a*b,b*b),
 'Square each term and add twice their product, retaining the sign of the constant.',[poly(a*a,2*a*b,b*b)],{expressionOnly:false,cat:'expand'}),
 [[3,4],[4,-5],[2,9],[5,-3],[-3,7],[6,2],[7,-4],[8,3]],
 [['square-minus',pair(v=>expression('('+v+'-b)^2','Write the expanded expression.',v+'^2-2'+v+'b+b^2','The middle product is negative.',['('+v+'-b)^2='+v+'^2-2'+v+'b+b^2']), 'a','x')],
  ['difference-squares',pair(v=>expression('('+v+'-c)('+v+'+c)','Write the product as a difference of squares.',v+'^2-c^2','The two cross-products cancel.',[v+'^2-c^2']),'a','y')]]);
add('F.factor','Common factors','×','Foundations','F',['F.dist','F.ident'],support(
 'A common numerical or variable factor can be taken outside parentheses. Check the result by expanding it.',
 M`ab+ac=a(b+c)`,[M`14x+21=7(2x+3)`]),
 ([a,b,c])=>manual(linear(a*b,a*c),'Factor the expression using its greatest positive integer common factor.',a+'('+linear(b,c)+')',
 'Extract the greatest positive integer common factor; expanding the answer must reproduce both original terms. Compare the factorised form in Self-check.',
 [linear(a*b,a*c)+'='+a+'('+linear(b,c)+')']),
 [[4,3,7],[5,4,-9],[6,5,11],[7,2,-5],[8,3,13],[9,4,-7],[10,7,9],[11,3,-8]],
 [['reverse',pair(v=>manual(v+'b+'+v+'c','Write an equivalent expression with '+v+' factored out.',v+'(b+c)','Factor the common symbol.',[v+'(b+c)']), 'a','x')]],
 'Factorised form is explicitly self-reviewed, because expression equivalence alone cannot establish that a requested factorisation was produced.');
add('F.frac','Fractions','a/b','Foundations','F',['F.sign','F.dist'],rationalRule,
 ([a,b,c,d,op])=>number(M`\frac{`+a+'}{'+b+'}'+op+M`\frac{`+c+'}{'+d+'}','Calculate exactly.',frac(a*d+(op==='+'?1:-1)*c*b,b*d),
 'Use a common denominator, combine signed numerators and reduce the fraction.',[M`\frac{`+a*d+(op==='+'?'+':'-')+c*b+'}{'+b*d+'}='+tex(frac(a*d+(op==='+'?1:-1)*c*b,b*d))]),
 [[5,6,2,7,'+'],[7,8,3,5,'-'],[4,9,5,6,'+'],[2,3,7,10,'-'],[-3,7,4,5,'+'],[11,12,-2,9,'-'],[5,14,3,8,'+'],[-7,15,2,9,'-']],
 [['division-condition',pair(v=>qyes(v+M`\ne0,\quad\frac{a}{`+v+'}', 'May the denominator be negative?',true,'A denominator must be nonzero. Its sign can be positive or negative.',[v+M`\ne0`]),'b','c')]]);
add('F.power','Powers and roots','xⁿ','Foundations','F',['F.sign'],support(
 'Add exponents when multiplying equal bases; multiply exponents for a power of a power. A principal square root is nonnegative.',
 M`x^a x^b=x^{a+b},\quad\sqrt{x^2}=|x|`,[M`x^3x^5=x^8`,M`\sqrt{(-9)^2}=9`]),
 ([a,b,mode])=>mode==='root'?number(M`\sqrt{(`+a+')^2}','Evaluate the principal square root.',Math.abs(a),'The result is the absolute value of the original number.',[M`\sqrt{(`+a+')^2}='+Math.abs(a)]):
 manual(mode==='product'?'x^'+a+'x^'+b:'(x^'+a+')^'+b,'Write as a single power of x.','x^'+(mode==='product'?a+b:a*b),
 mode==='product'?'Add the exponents because the base is the same.':'Multiply the exponents for a power of a power.',
 ['x^'+(mode==='product'?a+b:a*b)]),
 [[4,3,'product'],[-11,0,'root'],[2,4,'power'],[5,2,'product'],[-13,0,'root'],[3,3,'power'],[6,2,'product'],[-17,0,'root']],
 [['negative-power',pair(v=>expression(v+M`^{-2},\quad `+v+M`\ne0`,'Write without a negative exponent.','1/'+v+'^2','Invert the nonzero base.',[M`\frac1{`+v+'^2}'],{domainFactor:v}), 'x','a')],
 ['root-sign',pair(n=>number(M`\sqrt{(`+n+')^2}','Evaluate.',Math.abs(n),'A principal square root is never negative.',[String(Math.abs(n))]),-12,-15)]]);
add('F.eval','Substitute values','f(a)','Foundations','F',['F.sign','F.power'],support(
 'Replace every occurrence of the variable by the given value. Parenthesize negative substitutions before applying powers.',
 M`f(a)=f(x)\big|_{x=a}`,[M`f(x)=2x^2-3x+1,\quad f(-2)=15`]),
 ([a,b,c,x])=>number('f(x)='+poly(a,b,c)+',\\quad x='+x,'Find f('+x+').',a*x*x+b*x+c,
 'Substitute in every term, evaluate powers first, then combine the signed products.',
 ['f('+x+')='+a+'('+x+')^2+('+b+')('+x+')+('+c+')','f('+x+')='+(a*x*x+b*x+c)]),
 [[3,-5,2,-3],[-2,7,6,4],[4,3,-8,-2],[5,-4,7,3],[-3,-6,9,-4],[2,11,-5,-3],[6,-7,4,2],[-4,9,3,-2]],
 [['parentheses',pair(n=>number('('+n+')^2','Evaluate.',n*n,'The negative sign belongs to the squared base because it is inside parentheses.',[String(n*n)]),-6,-8)]]);
add('F.eq','Linear equations','x=?','Foundations','F',['F.dist','F.combine'],support(
 'Apply the same reversible operation to both sides. A product is zero exactly when at least one factor is zero.',
 M`ab=0\iff a=0\ \text{or}\ b=0`,[M`5x-7=18\iff x=5`]),
 ([a,b,c])=>set(linear(a,b)+'='+c,'Find the complete real solution set.','{'+frac(c-b,a)+'}',
 'Subtract the constant and divide by the nonzero coefficient.',[a+'x='+String(c-b),'S=\\{'+tex(frac(c-b,a))+'\\}']),
 [[4,-9,15],[-3,7,22],[5,11,-4],[-7,-3,18],[6,-5,16],[8,9,-7],[-9,14,-4],[11,-8,25]],
 [['zero-product',pair(([a,b])=>set('(x-'+a+')(x+'+b+')=0','Find all real solutions.','{'+a+','+(-b)+'}','At least one factor must vanish. Keep both solutions.',['S=\\{'+a+','+(-b)+'\\}']),[6,7],[8,3])]]);
add('F.ineq','Linear inequalities','<','Foundations','F',['F.eq'],support(
 'Adding or subtracting the same quantity preserves order. Multiplication or division by a negative number reverses order.',
 M`a<b,\ c<0\ \Rightarrow\ ac>bc`,[M`-5x\le15\iff x\ge-3`]),
 ([a,b,c,strict])=>{
  const cut=frac(c-b,a),answer=a>0?'(-inf,'+cut+(strict?')':']'):(strict?'(':'[')+cut+',inf)';
  return set(linear(a,b)+(strict?'<':'\\le')+c,'Solve over the real numbers.',answer,
   'Isolate the variable and check the sign of the number used to divide. The boundary is included only for a nonstrict inequality.',
   [a+'x'+(strict?'<':'\\le')+'('+String(c-b)+')','x'+(a>0?(strict?'<':'\\le'):(strict?'>':'\\ge'))+tex(cut)]);
 },
 [[-4,9,21,false],[3,-8,7,true],[-5,-2,13,true],[7,3,24,false],[-6,11,-1,false],[8,-7,9,true],[-9,4,22,true],[5,-13,2,false]],
 [['reverse',pair(n=>qyes('a<b,\\quad c='+n,'Does multiplying both sides by c reverse the order?',n<0,'Only a negative multiplier reverses the inequality.',[n<0?'ac>bc':'ac<bc']),-7,4)]]);
add('F.interval','Intervals and sets','∪','Foundations','F',['F.ineq'],support(
 'Use closed endpoints when equality is allowed and open endpoints otherwise. An interval never contains infinity.',
 M`a<x\le b\iff x\in(a,b]`,[M`-4<x\le7\iff x\in(-4,7]`]),
 ([a,b,left,right])=>set(a+(left?'\\le ':'<')+'x'+(right?'\\le ':'<')+b,'Write the solution interval.',(left?'[':'(')+a+','+b+(right?']':')'),
 'Translate each endpoint independently. Both inequalities must hold.',
 ['x\\in'+(left?'[':'(')+a+','+b+(right?']':')')]),
 [[-5,8,false,true],[-7,3,true,false],[2,11,true,true],[-9,-2,false,false],[-3,12,true,false],[4,15,false,true],[-8,6,false,true],[1,14,true,false]],
 [['infinity',pair(sign=>qyes((sign<0?'-':'')+M`\infty`,'Can this be an included endpoint of a real interval?',false,'Infinity is not a real endpoint value.',[M`\pm\infty\notin\mathbb R`]),-1,1)]]);
add('F.system','Linear systems','{x,y}','Foundations','F',['F.eq','F.combine'],support(
 'A solution pair must satisfy both equations at the same time. Eliminate one variable or substitute an equivalent expression.',
 M`\begin{cases}x+y=p\\x-y=q\end{cases}`, [M`x+y=12,\ x-y=4\quad\Rightarrow\quad(x,y)=(8,4)`]),
 ([x,y,a])=>written('\\begin{cases}'+a+'x+y='+String(a*x+y)+'\\\\x-y='+String(x-y)+'\\end{cases}',
 'Solve the system and give the ordered pair (x,y).','('+x+','+y+')',
 'Add the equations to eliminate y, solve for x, then substitute and check both original equations. The pair is explicitly self-reviewed.',
 [String(a+1)+'x='+String((a+1)*x),'x='+x+',\\quad y='+y]),
 [[3,7,2],[-2,5,3],[6,-3,4],[-4,-2,2],[5,8,3],[7,1,4],[-3,9,5],[8,-5,2]],
 [['simultaneous',pair(([a,b])=>qyes('x+y='+a+',\\quad x-y='+b,'Must a solution satisfy both equations?',true,'A system means the conditions hold simultaneously.',[M`\text{Check both equations at the same pair.}`]),[14,6],[9,3])]],
 'Ordered pairs and the learner’s elimination/substitution reasoning use explicit self-review.');


// Additional sequence and quadratic objectives from the supplied course-pack scope.
add('S.exists','Sequence domains','n≥','Sequences','E',['S.index','R.sqrt','R.den'],support(
 'Every allowed index must produce a defined value. For a recurrence, also check that the next step exists.',
 M`u_n=\frac1{n-k}\Rightarrow n\ne k`,[M`u_n=\sqrt{n-6}\quad\Rightarrow\quad n\ge6`]),
 ([k,mode])=>number(mode==='root'?M`u_n=\sqrt{n-`+k+'}':M`u_n=\frac1{n-`+k+'}','Find the smallest natural index from which every later term is defined.',mode==='root'?k:k+1,
 mode==='root'?'The radicand must be nonnegative.':'The excluded index must be left behind so that every subsequent term is defined.',
 ['n\\ge'+(mode==='root'?k:k+1)]),
 [[7,'root'],[5,'pole'],[8,'root'],[9,'pole'],[11,'root'],[6,'pole'],[13,'root'],[12,'pole']],
 [['recurrence-existence',pair(n=>qyes('u_0=0,\\quad u_{n+1}=\\frac{'+n+'}{u_n}','Does the next term u₁ exist?',false,'The recurrence would divide by zero.',[M`u_1\text{ is undefined}`]),2,5)]]);
add('S.ratio','Sequence comparisons','≷','Sequences','E',['S.geom','S.diff'],support(
 'For positive terms, compare the consecutive ratio with 1. Negative terms reverse this comparison; use differences when signs vary or zero occurs.',
 M`u_n>0,\quad \frac{u_{n+1}}{u_n}>1\Rightarrow u_{n+1}>u_n`,[M`u_n=\frac7{n+3}>0,\quad\frac{u_{n+1}}{u_n}=\frac{n+3}{n+4}<1`]),
 ([a,k])=>choice('u_n=\\frac{'+a+'}{n+'+k+'},\\quad n\\ge0','Determine the variation.',a>0?'down':'up',directions,
 'The denominator is positive and grows. Check the sign of the numerator before interpreting the ratio.',
 ['u_{n+1}-u_n=\\frac{'+(-a)+'}{(n+'+k+')(n+'+(k+1)+')}']),
 [[9,4],[-7,5],[11,6],[-13,3],[15,7],[-9,8],[17,9],[-11,10]],
 [['ratio-sign',pair(a=>qyes('u_n<0,\\quad u_{n+1}/u_n='+a,'Does this ratio greater than 1 imply increase?',false,'Multiplying a negative term by a number greater than one makes it smaller.',[M`u_{n+1}<u_n`]),2,3)]]);
add('S.context','Sequence applications','€','Sequences','E',['S.arith','S.geom'],support(
 'A fixed amount per period gives an arithmetic model. A fixed percentage gives multiplication by one plus the rate. State the initial time and units.',
 M`V_n=V_0(1+r)^n`,[M`V_0=1200,\ r=0.1,\ n=2\Rightarrow V_2=1452`]),
 ([a,d,n,mode])=>number(mode==='fixed'?'V_0='+a+'\\text{ euros},\\quad d='+d+'\\text{ euros/year},\\quad n='+n:
 'V_0='+a+'\\text{ euros},\\quad r='+d+'\\%,\\quad n='+n,
 mode==='fixed'?'A fixed amount d is added each year. Find the value after n years in euros.':'The value changes at the fixed annual compound rate r. Find its exact value after n years in euros.',
 mode==='fixed'?String(a+d*n):frac(a*(100+d)**n,100**n),
 mode==='fixed'?'There are n increments after time zero.':'Multiply by the growth factor once per elapsed year; this is compound growth.',
 [mode==='fixed'?'V_n='+a+'+'+n+'('+d+')='+String(a+d*n):'V_n='+a+'('+tex(frac(100+d,100))+')^'+n+'='+tex(frac(a*(100+d)**n,100**n))]),
 [[1350,65,4,'fixed'],[2000,10,3,'compound'],[1470,80,5,'fixed'],[1600,25,2,'compound'],[1750,-45,6,'fixed'],[2500,-20,3,'compound'],[2130,75,7,'fixed'],[3200,25,3,'compound']],
 [['growth-factor',pair(n=>number('r='+n+'\\%','What multiplicative factor represents this percentage growth per period?',frac(100+n,100),'Add the rate as a fraction to 1.',['1+'+tex(frac(n,100))+'='+tex(frac(100+n,100))]),12,-8)]]);
add('S.affine','Affine recurrences','au+b','Sequences','E',['S.geom','F.eq'],support(
 'A fixed-point shift converts an affine recurrence into a geometric one. If the multiplier is 1, use the arithmetic case instead.',
 M`u_{n+1}=au_n+b,\quad L=\frac b{1-a},\quad u_n=L+(u_0-L)a^n`,
 [M`u_0=1,\quad u_{n+1}=\frac12u_n+5\Rightarrow u_n=10-9(1/2)^n`]),
 ([u,b,d])=>written('u_0='+u+',\\quad u_{n+1}=\\frac{u_n}{'+d+'}+'+b+',\\quad n\\ge0',
 'Find an explicit formula for uₙ and justify its limit.', 'u_n='+frac(b*d,d-1)+'+('+frac(u*(d-1)-b*d,d-1)+')(1/'+d+')^n; limit '+frac(b*d,d-1),
 'Solve the fixed-point equation, subtract its solution from the recurrence, and use the geometric formula. Since the multiplier is strictly between zero and one, its nth power tends to zero.',
 ['L=\\frac{'+b+'}{1-1/'+d+'}='+tex(frac(b*d,d-1)),'u_n='+tex(frac(b*d,d-1))+'+\\left('+tex(frac(u*(d-1)-b*d,d-1))+'\\right)(1/'+d+')^n',
 '\\lim_{n\\to\\infty}u_n='+tex(frac(b*d,d-1))]),
 [[4,5,2],[-1,6,3],[7,9,4],[2,8,3],[-3,7,2],[9,12,4],[5,10,3],[1,15,4]],
 [['fixed-point',pair(([a,b])=>number('u_{n+1}=\\frac{u_n}{'+a+'}+'+b,'Find the fixed point L.',frac(a*b,a-1),'Solve L=L/a+b.',['L='+tex(frac(a*b,a-1))]),[2,7],[3,10])]],
 'General nth-power formula, convergence argument and limit are self-reviewed. Numerical fixed-point recall is exact.');

add('Q.coeff','Quadratic coefficients','abc','Quadratics','R',['F.double','F.combine'],support(
 'Expand and collect powers before identifying coefficients. A missing linear term has coefficient zero. A quadratic must have a nonzero squared coefficient.',
 M`f(x)=ax^2+bx+c,\quad a\ne0`,[M`(2x-3)(x+5)=2x^2+7x-15`]),
 ([a,b,c,d])=>number('f(x)=('+linear(a,b)+')('+linear(c,d)+')','Find the coefficient of x after writing f in standard quadratic form.',a*d+b*c,
 'The coefficient of x is the sum of the two cross-products.',[poly(a*c,a*d+b*c,b*d)]),
 [[3,5,2,-4],[4,-7,1,6],[5,2,3,-8],[2,-9,4,3],[6,1,2,-5],[3,-4,5,7],[7,3,2,-6],[4,5,3,-7]],
 [['missing-term',pair(([a,c])=>number('f(x)='+term(a,'x^2')+signed(c),'What is the coefficient b of x?',0,'There is no linear term.',['b=0']),[5,9],[-3,7])]]);
add('Q.vertex','Quadratic extrema','∪','Quadratics','E',['Q.coeff','F.eval'],support(
 'The vertex of ax²+bx+c has x-coordinate −b/(2a). Its value is a minimum when a is positive and a maximum when a is negative.',
 M`x_v=-\frac b{2a}`,[M`f(x)=2x^2-20x+7,\quad x_v=5,\ f(5)=-43`]),
 ([a,h,k])=>written('f(x)='+poly(a,-2*a*h,a*h*h+k),'Find the vertex and justify whether it is a minimum or maximum.','('+h+','+k+'), '+(a>0?'minimum':'maximum'),
 'Complete the square or calculate −b/(2a), then evaluate f. The leading coefficient determines the opening direction.',
 ['f(x)='+a+'(x-('+h+'))^2'+signed(k),'V=('+h+','+k+')',a>0?M`a>0:\ \text{minimum}`:M`a<0:\ \text{maximum}`]),
 [[2,3,-7],[-3,2,11],[4,-2,5],[-2,5,9],[3,-4,-8],[-4,3,13],[5,2,-11],[-5,-3,17]],
 [['vertex-abscissa',pair(([a,b])=>number('f(x)='+poly(a,b,3),'Find the vertex x-coordinate.',frac(-b,2*a),'Use −b/(2a).',['x_v='+tex(frac(-b,2*a))]),[3,-24],[-4,16])]],
 'Vertex pair and extremum interpretation are self-reviewed; isolated coordinate recall is exact.');
add('Q.profit','Break-even and profit','P>0','Quadratics','E',['Q.ineq'],support(
 'Profitability means profit is strictly positive; break-even means profit is zero. Keep the feasible production domain and the units.',
 M`P(x)>0,\quad x\ge0`,[M`P(x)=-(x-3)(x-8)\Rightarrow 3<x<8`]),
 ([a,b,k])=>set('P(x)=-'+k+'(x-'+a+')(x-'+b+'),\\quad x\\ge0','For which real production quantities is profit strictly positive?','('+a+','+b+')',
 'The downward-opening quadratic is positive between its two roots. Break-even endpoints are excluded from strict profitability.',
 ['P(x)=0\\iff x\\in\\{'+a+','+b+'\\}','P(x)>0\\iff '+a+'<x<'+b]),
 [[4,9,2],[2,11,3],[5,12,4],[3,14,2],[6,15,5],[7,18,3],[8,19,2],[9,21,4]],
 [['break-even',pair(v=>qyes('P('+v+')=0','Is this a break-even quantity?',true,'At break-even, revenue and total cost are equal.',[M`R=C`]),4,7)]]);

add('R.graph','Read function graphs','↗','Reference functions','E',['R.affine'],support(
 'Read the labelled axes and their scale. Locate the requested point or feature on the curve, then distinguish an input coordinate from an output value.',
 M`\text{point on the curve}=(x,f(x))`,
 [M`\text{A point }(4,7)\text{ has input }4\text{ and output }7.`]),
 ([id,prompt,answer,formula,steps])=>({...number(M`\text{Read the plotted curve}`,prompt,answer,
   'Use the graph and its axis scale. The displayed function below confirms the value after your attempt.',
   ['f(x)='+formula,...steps]),figure:{id,purpose:'graph-reading',alt:'A coordinate plot of the function for this graph-reading question, with labelled axes and a numbered scale.'}}),
 [
  ['reading-affine-a','Read the y-coordinate of the y-intercept.',-5,'2x-5',['f(0)=-5']],
  ['reading-quadratic-a','Read the x-coordinate of the vertex.',-2,'(x+2)^2-3',['x_V=-2']],
  ['reading-affine-b','Read the slope of the straight line.',-3,'-3x+7',[M`m=\frac{1-7}{2-0}=-3`]],
  ['reading-reciprocal-a','Read the value of f(2).','1/2',M`\frac1x`,[M`f(2)=\frac12`]],
  ['reading-root-a','Read the value of f(−3).',1,M`\sqrt{x+4}`,['f(-3)=1']],
  ['reading-log-a','Read the x-coordinate where the curve crosses the horizontal axis.',1,M`\ln x`,[M`\ln1=0`]],
  ['reading-quadratic-b','Read the maximum value of the plotted function.',8,'-2(x-3)^2+8',['\\max f=8']],
  ['reading-exponential-a','Read the value of f(2).',1,'e^{x-2}',['f(2)=e^0=1']],
 ],
 [['reciprocal-gap',pair(v=>qyes('f(x)=1/x,\\quad x\\ne0','Is f decreasing on the whole disconnected domain?',false,'Decrease holds separately on each interval. For negative x and positive y, f(x)<f(y), contradicting decrease across the gap.',[v<0?M`f(-2)<f(2)`:M`f(-3)<f(3)`]),-1,1)]],
 'Original public coordinate-plot reading and the separate manual sketch activities cover graph interpretation and production. No private worksheet figure is reproduced.');
add('R.explog','Exponential and log laws','ln e','Reference functions','R',['R.log'],support(
 'Logarithms and exponentials undo each other on their domains. Product and quotient log identities require positive arguments.',
 M`\ln(e^a)=a,\quad e^{\ln b}=b\ (b>0)`,[M`\ln(e^7)=7,\quad e^{\ln11}=11`]),
 ([n,mode])=>number(mode==='logexp'?'\\ln(e^{'+n+'})':'e^{\\ln '+n+'}','Evaluate exactly.',n,
 'Use the inverse identity. For e raised to a logarithm, the log argument is positive.',
 [(mode==='logexp'?'\\ln(e^{'+n+'})':'e^{\\ln '+n+'}')+'='+n]),
 [[-6,'logexp'],[13,'explog'],[8,'logexp'],[17,'explog'],[-9,'logexp'],[19,'explog'],[11,'logexp'],[23,'explog']],
 [['log-product-condition',pair(v=>qyes('a='+(-v)+',\\quad b='+(-v-1),'Can ln(a)+ln(b) be used as real logarithms?',false,'A positive product does not make the separate negative log arguments admissible.',[M`a>0,\ b>0\ \text{are required}`]),2,4)],
 ['log-one',pair(v=>number('\\ln(e^{'+v+'})','Evaluate.',v,'The two functions are inverse.',[String(v)]),0,1)]]);


// Differentiation. Each question requests its mathematical result without supplying a calculation plan.
add('D.meaning','Derivative meaning','f′(a)','Differentiation','R',['R.affine'],support(
 'The derivative at a differentiability point is the tangent slope and instantaneous rate of change. Its units are output units divided by input units. A zero derivative alone does not establish an extremum.',
 M`m_{\mathrm{tangent}}=f'(a)`,[M`f'(5)=-7\Rightarrow m=-7`]),
 ([a,m])=>number("f'("+a+')='+m,'What is the slope of the tangent at x='+a+'?',m,
 'At a differentiability point, the tangent slope is exactly the derivative value at that point.',['m='+m]),
 [[3,-4],[7,6],[-2,5],[4,-9],[8,0],[-5,-7],[6,11],[-3,8]],
 [['stationary-caveat',pair(a=>qyes("f'("+a+')=0','Does this fact alone establish a local extremum?',false,
 'A horizontal tangent may occur without a change of variation, as for a translated cubic.',["g(x)=(x-("+a+"))^3,\\quad g'("+a+')=0']),2,-3)],
 ['rate-units',pair(([output,input])=>choice('y\\text{ in '+output+'},\\quad x\\text{ in '+input+'}','What are the derivative units?',
 'ratio',[['same',output],['ratio',output+' per '+input],['inverse',input+' per '+output]],'Divide the output unit by the input unit.',[M`[f']=[f]/[x]`]),['euros','item'],['metres','second'])]]);
add('D.poly','Polynomial derivatives','xⁿ′','Differentiation','R',['F.power','F.combine'],support(
 'Differentiate each polynomial term. Multiply its coefficient by its power and reduce the power by one. A constant has derivative zero.',
 M`(ax^n)'=anx^{n-1}`, [M`(4x^3-7x+9)'=12x^2-7`]),
 ([a,n,b,c])=>expression('f(x)='+term(a,'x^{'+n+'}')+(b>0?'+':'')+term(b,'x')+signed(c),
 'Find f′(x) on the real line.',term(a*n,'x^'+(n-1))+signed(b),
 'Apply linearity and the power rule. The derivative of the constant term is zero.',
 ["f'(x)="+term(a*n,'x^{'+(n-1)+'}')+signed(b)]),
 [[4,3,-7,11],[-3,4,8,-9],[5,5,-11,6],[-2,3,13,7],[7,4,-5,12],[-4,5,9,-3],[6,3,-13,17],[-5,4,14,2]],
 [['constant',pair(n=>number('f(x)='+n,'Find f′(x).',0,'A constant does not change with x.',["f'(x)=0"]),13,-17)],
 ['power',pair(n=>expression('f(x)=x^'+n,'Find f′(x).',n+'x^'+(n-1),'Multiply by the exponent and reduce it by one.',["f'(x)="+n+'x^{'+(n-1)+'}']),6,7)]]);
add('D.basic','Reference derivatives','√','Differentiation','R',['D.poly','R.sqrt','R.log'],support(
 'Know both the formula and its differentiability domain. The square-root function exists at zero but does not have a finite ordinary derivative there.',
 M`(\sqrt{x})'=\frac1{2\sqrt{x}}\ (x>0),\quad(\ln x)'=\frac1x\ (x>0)`,
 [M`(5\sqrt{x}+7/x)'=\frac5{2\sqrt{x}}-\frac7{x^2}\quad(x>0)`]),
 ([a,b,kind])=>{
  if(kind==='reciprocal')return expression('f(x)=\\frac{'+a+'}x'+signed(b)+',\\quad x\\ne0','Find f′(x).',(-a)+'/x^2',
   'Differentiate x⁻¹ and the constant. The derivative keeps the original excluded point.',
   ["f'(x)=\\frac{"+(-a)+'}{x^2},\\quad x\\ne0'],{domainFactor:'x'});
  return manual(kind==='root'?'f(x)='+a+'\\sqrt{x}+'+b+'/x,\\quad x>0':'f(x)='+a+'e^x+'+b+'\\ln x,\\quad x>0',
   'Find f′(x) on the stated domain.',
   kind==='root'?a+'/(2sqrt(x))-'+b+'/x^2':a+'e^x+'+b+'/x',
   kind==='root'?'Apply the square-root and reciprocal derivatives. Both terms require x>0 here.':'The exponential differentiates to itself; the derivative of ln x is 1/x on the stated positive domain.',
   [kind==='root'?"f'(x)=\\frac{"+a+'}{2\\sqrt{x}}-\\frac{'+b+'}{x^2}':"f'(x)="+a+'e^x+\\frac{'+b+'}x']);
 },
 [[7,9,'root'],[4,11,'reciprocal'],[6,13,'exp'],[9,5,'root'],[11,-4,'reciprocal'],[8,7,'exp'],[13,6,'root'],[12,-8,'reciprocal']],
 [['root-domain',pair(n=>set('f(x)='+n+'\\sqrt{x}','On which real set does f have a finite ordinary derivative?','(0,inf)','Positive multiples of the square root have no finite derivative at zero.',[M`x>0`]),3,8)],
 ['log-derivative',pair(n=>expression('f(x)='+n+'\\ln x,\\quad x>0','Find f′(x).',n+'/x','Differentiate ln x as 1/x.',["f'(x)=\\frac{"+n+'}x'],{domainFactor:'x'}),5,7)]],
 'Rational reciprocal and log derivatives are exact. Variable radicals and exponentials use explicit self-review.');
add('D.prod','Product derivatives','uv′','Differentiation','R',['D.poly','D.basic'],support(
 'A product derivative is the sum of two terms: differentiate one factor at a time. Multiplying the derivatives is generally wrong.',
 M`(uv)'=u'v+uv'`,[M`((x+4)e^x)'=(x+5)e^x`]),
 ([a,b,n,kind])=>kind==='polynomial'?expression('f(x)=('+linear(a,b)+')x^'+n,'Find f′(x).',
 term(a*(n+1),'x^'+n)+(b*n>0?'+':'')+term(b*n,'x^'+(n-1)),
 'Apply the product rule or expand first, then differentiate. Both methods give the same polynomial.',
 ["f'(x)="+term(a*(n+1),'x^{'+n+'}')+(b*n>0?'+':'')+term(b*n,'x^{'+(n-1)+'}')]):
 manual('f(x)=('+linear(a,b)+')e^x','Find f′(x).','('+linear(a,a+b)+')e^x',
 'Add the derivative of the first factor times the exponential and the first factor times the same exponential. Factor the common exponential.',
 ["f'(x)="+a+'e^x+('+linear(a,b)+')e^x','=('+linear(a,a+b)+')e^x']),
 [[3,-7,2,'polynomial'],[4,9,2,'exp'],[-2,5,3,'polynomial'],[5,-8,3,'exp'],[6,7,2,'polynomial'],[-3,11,2,'exp'],[7,-9,3,'polynomial'],[8,5,2,'exp']],
 [['product-formula',pair(([u,v,du,dv])=>expression('u='+u+',\\ v='+v+",\\ u'="+du+",\\ v'="+dv,
 'Write the derivative of uv in the supplied symbols.',du+v+'+'+u+dv,'Differentiate each factor in one of the two terms.',[du+v+'+'+u+dv]),['a','b','x','y'],['b','c','x','z'])]],
 'Polynomial product derivatives are exact. Exponential products are self-reviewed until their bounded symbolic adapter is integrated.');
add('D.chain','Composition derivatives','f∘g','Differentiation','R',['D.poly','D.basic'],support(
 'Differentiate the outer function at the inner expression, then multiply by the derivative of that inner expression.',
 M`(f\circ g)'=(f'\circ g)g'`,[M`((3x+2)^4)'=12(3x+2)^3`]),
 ([a,b,n,kind])=>kind==='power'?expression('f(x)=('+linear(a,b)+')^'+n,'Find f′(x).',
 a*n+'('+linear(a,b)+')^'+(n-1),
 'The inner derivative is the coefficient of x. Keep that multiplier.',
 ["f'(x)="+a*n+'('+linear(a,b)+')^{'+(n-1)+'}']):
 manual('f(x)=e^{'+poly(a,b,n)+'}','Find f′(x).','('+linear(2*a,b)+')e^('+poly(a,b,n)+')',
 'The exponential remains, multiplied by the derivative of its polynomial exponent.',
 ["f'(x)=("+linear(2*a,b)+')e^{'+poly(a,b,n)+'}']),
 [[4,-3,3,'power'],[3,5,2,'exp'],[-2,7,4,'power'],[2,-7,3,'exp'],[5,6,2,'power'],[-3,8,4,'exp'],[6,-5,3,'power'],[4,9,1,'exp']],
 [['inner-factor',pair(a=>number('f(x)=('+linear(a,7)+')^5','What constant multiplier comes from differentiating the inner expression?',a,'The derivative of ax+b is a.',['g\\prime(x)='+a]),-4,9)]],
 'Integer powers use exact polynomial equivalence. General exponential output uses explicit self-review.');
add('D.composite','Composite formulas','u(x)','Differentiation','R',['D.chain','R.domain'],support(
 'Apply the chain rule with the restrictions of the outer function. For ln u and the ordinary derivative of √u, require a strictly positive inner value.',
 M`(\ln u)'=\frac{u'}u,\quad(1/u)'=-\frac{u'}{u^2}`, [M`(\ln(2x^2+7))'=\frac{4x}{2x^2+7}`]),
 ([a,b,kind])=>{
  const inner=term(a,'x^2')+'+'+b;
  if(kind==='root')return manual('f(x)=\\sqrt{'+linear(a,b)+'},\\quad x>'+tex(frac(-b,a)),
   'Find f′(x) on the stated domain.',a+'/(2sqrt('+linear(a,b)+'))',
   'The square-root derivative multiplies by the inner derivative. Its denominator requires a positive radicand.',
   ["f'(x)=\\frac{"+a+'}{2\\sqrt{'+linear(a,b)+'}}']);
  return expression('f(x)='+(kind==='log'?'\\ln('+inner+')':'\\frac1{'+inner+'}'),'Find f′(x) on the real line.',
   (kind==='log'?2*a:-2*a)+'x/('+inner+')'+(kind==='log'?'':'^2'),
   'The positive quadratic inner expression has no real zero. Differentiate the inner polynomial and apply the relevant chain formula.',
   ["f'(x)=\\frac{"+(kind==='log'?2*a:-2*a)+'x}{('+inner+')'+(kind==='log'?'':'^2')+'}'],{domainFactor:inner});
 },
 [[3,11,'log'],[5,7,'reciprocal'],[6,13,'root'],[7,4,'log'],[2,9,'reciprocal'],[8,3,'root'],[4,15,'log'],[9,2,'reciprocal']],
 [['log-condition',pair(v=>qyes('f(x)=\\ln('+v+'(x))','Is a nonzero inner value sufficient for a real logarithm?',false,'Negative values are also nonzero; the argument must be strictly positive.',[v+'(x)>0']), 'u','v')],
 ['reciprocal-condition',pair(v=>qyes('f(x)=1/'+v+'(x)','May the inner function be negative?',true,'The reciprocal only excludes zero.',[v+'(x)\\ne0']),'u','v')]]);
add('D.mix','Mixed derivatives','f′','Differentiation','R',['D.prod','D.quot','D.composite'],support(
 'Choose a rule from the outermost operation. More than one rule may be needed. Equivalent rewrites can lead to different correct methods.',
 M`(uv)'=u'v+uv'`,[M`((x^2+5)e^{-4x})'=(-4x^2+2x-20)e^{-4x}`]),
 ([a,b,c,kind])=>kind==='rational'?expression('f(x)=\\frac{'+poly(a,0,b)+'}{x+'+c+'},\\quad x\\ne'+(-c),
 'Find f′(x).','('+poly(a,2*a*c,-b)+')/(x+'+c+')^2',
 'Use the quotient rule, keeping the complete subtracted numerator grouped. The original pole remains excluded.',
 ["f'(x)=\\frac{"+2*a+'x(x+'+c+')-('+poly(a,0,b)+')}{(x+'+c+')^2}',
 '=\\frac{'+poly(a,2*a*c,-b)+'}{(x+'+c+')^2}'],{domainFactor:'x+'+c}):
 manual('f(x)=('+poly(a,0,b)+')e^{'+c+'x}','Find f′(x).','('+poly(a*c,2*a,b*c)+')e^('+c+'x)',
 'Use the product rule and then the chain rule for the exponential factor. Collect the polynomial terms.',
 ["f'(x)=("+poly(a*c,2*a,b*c)+')e^{'+c+'x}']),
 [[2,7,3,'rational'],[3,4,-2,'exp'],[4,9,5,'rational'],[2,11,3,'exp'],[5,6,4,'rational'],[4,7,-3,'exp'],[3,13,7,'rational'],[5,8,2,'exp']],
 [['method',pair(([expr,answer])=>choice('f(x)='+expr,'Which rule applies directly to the outermost operation as written?',answer,
 [['product','Product rule'],['quotient','Quotient rule'],['chain','Chain rule']], 'Identify the operation joining the largest components. An equivalent rewrite may permit another method.',
 [answer==='product'?M`(uv)'=u'v+uv'`:M`(u/v)'=(u'v-uv')/v^2`]),
 [M`(x^2+8)e^{-5x}`,'product'],[M`\frac{x^2+6}{x+9}`,'quotient'])]],
 'Rational outputs use exact expression checking with the original pole retained. Exponential products are explicit self-review.');

function tangentPoly([a,b,c,t]){
 const value=a*t*t+b*t+c,slope=2*a*t+b,intercept=value-slope*t;
 return expression('f(x)='+poly(a,b,c)+',\\quad a='+t,
 'Find the tangent at x=a. Enter the expression on the right of y =.',linear(slope,intercept),
 'The tangent passes through the point on the curve and has slope f′(a). Both point-slope and expanded expressions are accepted.',
 ['f('+t+')='+value+",\\quad f'("+t+')='+slope,
 'y='+value+'+('+slope+')(x-('+t+'))','y='+linear(slope,intercept)]);
}
add('T.line','Tangent equations','T','Tangents','R',['D.poly','R.affine'],support(
 'At a differentiability point, the tangent passes through (a,f(a)) and has slope f′(a).',
 M`y=f(a)+f'(a)(x-a)`,[M`f(x)=3x^2-4x+2,\ a=2\Rightarrow y=8x-10`]),
 tangentPoly,[[2,-7,5,3],[-3,8,4,-2],[4,-9,7,2],[5,6,-3,-1],[-2,-5,11,4],[3,7,-8,-3],[6,-11,9,2],[-4,13,6,-2]],
 [['point-slope',pair(([a,b,c])=>expression('a='+a+",\\ f(a)="+b+",\\ f'(a)="+c,'Write the right-hand expression of the tangent equation.',linear(c,b-c*a),
 'Use the value and slope at the same point.', ['y='+b+'+('+c+')(x-('+a+'))']),[3,7,-4],[-2,11,5])]]);
add('T.compare','Curve and tangent','f−T','Tangents','E',['T.line','Q.sign'],support(
 'Study the sign of f(x)−T(x). Positive means the curve lies above the line; negative means it lies below. Zero gives an intersection.',
 M`f-T>0\Rightarrow f>T`,[M`f(x)=2x^2,\ T(x)=12x-18,\ f-T=2(x-3)^2\ge0`]),
 ([a,h,k])=>{
  const f=poly(a,0,k),slope=2*a*h,intercept=k-a*h*h;
  return written('f(x)='+f+',\\quad T(x)='+linear(slope,intercept),
   'Compare the curve with this tangent on the real line and justify every equality case.',
   (a>0?'above or equal':'below or equal')+'; equality only at x='+h,
   'Subtract the tangent expression and complete the square. A nonzero squared distance is positive, while it vanishes precisely at the tangency point.',
   ['f(x)-T(x)='+a+'(x-('+h+'))^2','f(x)=T(x)\\iff x='+h]);
 },
 [[3,2,7],[-2,-3,5],[4,5,-6],[-3,4,9],[5,-2,11],[-4,3,-7],[6,4,13],[-5,-4,8]],
 [['difference-sign',pair(sign=>choice('f(x)-T(x)'+(sign>0?'>':'<')+'0','Where is the curve relative to the line?',sign>0?'above':'below',
 [['above','Above'],['below','Below'],['on','On the line']],'Read the sign of the difference.',
 [sign>0?'f(x)>T(x)':'f(x)<T(x)']),1,-1)]],
 'The sign argument and equality set are explicitly self-reviewed.');


// Complete function-study questions use the written review route. Dynamic tables are
// supplied by the reconciled compound-exercise controller, not recreated in this module.
add('O.sign','Derivative signs','f′±','Function study','R',['D.poly','Q.sign'],support(
 'Within an interval, derivative sign determines variation. A stationary point satisfies f′=0, but it need not be an extremum.',
 M`f'>0\Rightarrow f\ \text{increasing}`, [M`f'(x)=4(x-3)(x-8)>0\quad\text{outside }[3,8]`]),
 ([a,b,k,positive])=>set("f'(x)="+k+'(x-'+a+')(x-'+b+')',
 'Find the set on which f′ is strictly '+(positive?'positive.':'negative.'),
 (k>0)===positive?'(-inf,'+a+')U('+b+',inf)':'('+a+','+b+')',
 'The two factors have the same sign outside the roots and opposite signs between them. Also account for the leading multiplier. Strict sign excludes the roots.',
 ["f'(x)=0\\iff x\\in\\{"+a+','+b+'\\}',k>0?M`+\quad0\quad-\quad0\quad+`:M`-\quad0\quad+\quad0\quad-`]),
 [[2,9,3,true],[4,11,-2,true],[3,12,4,false],[5,14,-3,false],[6,17,5,true],[7,19,-4,true],[8,21,6,false],[9,23,-5,false]],
 [['stationary-not-extremum',pair(a=>qyes("f'(x)="+a+'x^2','Does the zero derivative at zero imply a change of variation?',false,'The derivative has the same nonnegative sign on both sides of zero.',[M`f(x)=\frac{`+a+M`}3x^3\ \text{has no extremum at }0`]),3,6)]]);
add('O.variation','Variation and extrema','↘↗','Function study','R',['O.sign','F.eval'],support(
 'For a continuous function on a closed interval, compare critical values and endpoint values. An interior stationary point alone does not determine the global extrema.',
 M`f'(c)=0,\quad\text{also compare }f(a),f(b)`,
 [M`f(x)=(x-2)^2+3,\ [0,5]:\quad f(0)=7,\ f(2)=3,\ f(5)=12`]),
 ([a,h,k,left,right])=>{
  const lv=a*(left-h)**2+k,rv=a*(right-h)**2+k;
  return written('f(x)='+poly(a,-2*a*h,a*h*h+k)+',\\quad x\\in['+left+','+right+']',
   'Describe the complete variation on this interval and justify its global minimum and maximum.',
   (a>0?'decreases then increases':'increases then decreases')+' at '+h+'; values '+lv+', '+k+', '+rv,
   'The derivative changes sign at the vertex. Evaluate the function there and at both endpoints; use those actual values to identify all global extrema.',
   ["f'(x)="+linear(2*a,-2*a*h),'f('+left+')='+lv+',\\quad f('+h+')='+k+',\\quad f('+right+')='+rv,
    '\\min f='+Math.min(lv,k,rv)+',\\quad\\max f='+Math.max(lv,k,rv)]);
 },
 [[2,3,-5,0,8],[-3,2,13,-1,6],[4,-2,7,-5,1],[-2,5,17,1,9],[3,4,-11,0,7],[-4,-1,19,-4,3],[5,2,-13,-2,7],[-5,3,23,-1,6]],
 [['endpoints',pair(([a,b])=>qyes('f\\text{ continuous on }['+a+','+b+']','Must endpoint values be considered when finding global extrema?',true,
 'A global extremum on a closed interval can occur at an endpoint without a zero derivative there.',[M`\text{Compare critical and endpoint values.}`]),[-2,5],[1,8])]],
 'Full monotonicity arguments, extremum locations and endpoint comparisons are explicitly self-reviewed.');
add('O.econ','Revenue and profit','R−C','Function study','E',['O.variation','Q.profit'],support(
 'Revenue equals unit price times quantity. Profit is revenue minus total cost. Marginal cost is the derivative of total cost, not average cost.',
 M`R(q)=pq,\quad P(q)=R(q)-C(q)`,[M`p=18,\ C(q)=q^2+4q+9\Rightarrow P(q)=-q^2+14q-9`]),
 ([p,b,c,max])=>{
  const optimum=(p-b)/2,value=(p-b)**2/4-c;
  return written('p='+p+'\\text{ euros/item},\\quad C(q)=q^2+'+b+'q+'+c+'\\text{ euros},\\quad q\\in[0,'+max+']',
   'Find the production quantity that maximises profit and the corresponding profit. Justify your result and give units.',
   optimum+' items; '+value+' euros',
   'Construct revenue from unit price and quantity, subtract total cost, and check the concave profit function on the feasible interval. This model allows real quantities; the optimum here is also an integer.',
   ['P(q)=-q^2+'+(p-b)+'q-'+c,"P'(q)="+(p-b)+'-2q',
    'q_*='+optimum+',\\quad P(q_*)='+value+'\\text{ euros}']);
 },
 [[24,6,17,15],[29,7,23,17],[32,8,19,18],[26,10,13,14],[35,9,29,20],[30,12,11,16],[38,10,31,22],[41,11,37,24]],
 [['marginal-cost',pair(([a,b])=>expression('C(x)='+poly(a,b,17),'Find the marginal-cost expression.',linear(2*a,b),'Marginal cost is the derivative of total cost.',["C'(x)="+linear(2*a,b)]),[3,7],[4,9])]],
 'Revenue construction, optimization justification and units are self-reviewed. Isolated polynomial marginal-cost expressions are exact.');
add('O.cost','Average-cost optimization','min C','Function study','R',['O.variation','D.composite'],support(
 'Minimise average cost on the feasible interval, compare boundary values and convert the production units. Average cost is not total cost.',
 M`C(x)=ax+b/x+c,\quad C'(x)=a-b/x^2`,
 [M`C(x)=2x+72/x+9,\quad C'(x)=2-72/x^2,\quad x_*=6`]),
 ([a,h,c,left,right])=>{
  const b=a*h*h,lv=frac(a*left*left+c*left+b,left),rv=frac(a*right*right+c*right+b,right),min=2*a*h+c;
  return written('C(x)='+a+'x+\\frac{'+b+'}x+'+c+',\\quad x\\in['+left+','+right+']',
   'C is average cost in euros per item; x is production in hundreds of items. Find and justify the cost-minimising production quantity and minimum average cost.',
   100*h+' items; '+min+' euros per item',
   'The positive domain leaves one relevant stationary point. The derivative is negative before it and positive after it; compare the endpoints and translate hundreds of items into items.',
   ["C'(x)="+a+'-\\frac{'+b+'}{x^2}','x_*='+h,
    'C('+left+')='+tex(lv)+',\\quad C('+h+')='+min+',\\quad C('+right+')='+tex(rv),
    'q_*='+100*h+'\\text{ items},\\quad C_{\\min}='+min+'\\text{ euros/item}']);
 },
 [[2,5,7,1,12],[3,6,11,2,14],[4,3,9,1,8],[2,7,13,3,16],[5,4,8,2,10],[3,8,17,2,18],[4,5,19,1,12],[2,9,23,3,20]],
 [['input-units',pair(n=>number('x='+n+',\\quad x\\text{ is in hundreds of items}','How many items does x represent?',100*n,'Multiply by 100.',[100*n+'\\text{ items}']),7,12)],
 ['average-total',pair(n=>qyes('C(x)='+n+'\\text{ euros per item}','Is this already the total production cost?',false,'Average cost is per item. Total cost requires multiplication by the actual number of items.',[M`\text{total cost}=\text{quantity}\times\text{average cost}`]),31,43)]],
 'Derivative/sign argument, global minimisation and unit interpretation are explicitly self-reviewed.');
add('O.model','Exponential models','xe⁻ˣ','Function study','E',['D.mix','O.variation'],support(
 'A mathematical optimum describes the model under its assumptions. Factor an exponential derivative using the known positive sign of the exponential and interpret the remaining factor on the feasible domain.',
 M`(xe^{-kx})'=(1-kx)e^{-kx}\quad(k>0)`,
 [M`g(x)=7+12xe^{-x/3}\Rightarrow g'(x)=12(1-x/3)e^{-x/3}`]),
 ([base,a,k])=>written('f(x)='+base+'+'+a+'xe^{-x/'+k+'},\\quad x\\ge0',
 'Find the global maximum of this model and explain its behaviour for very large x.',
 'maximum at x='+k+'; value '+base+'+'+a*k+'/e; limit '+base,
 'The derivative is a positive exponential times a linear factor. It changes from positive to negative at the stated point. Exponential decay makes x·exp(−x/k) tend to zero. This conclusion concerns this model only.',
 ["f'(x)="+a+'(1-x/'+k+')e^{-x/'+k+'}','x_*='+k+',\\quad f(x_*)='+base+'+\\frac{'+a*k+'}e',
 '\\lim_{x\\to\\infty}f(x)='+base]),
 [[9,28,3],[13,36,4],[17,24,5],[11,32,6],[19,45,2],[23,18,7],[29,42,8],[31,54,9]],
 [['exponential-sign',pair(k=>qyes('e^{-x/'+k+'},\\quad x\\in\\mathbb R','Is this factor always strictly positive?',true,'A real exponential is positive for every finite real exponent.',[M`e^t>0\quad(t\in\mathbb R)`]),3,5)]],
 'Unbounded-domain optimization, limiting behaviour and interpretation are explicit self-review.');

// Two-variable work. Single partial prompts are independent practice objectives,
// while complete first-partial pairs and 2D-domain reasoning are supported as written review.
const bi=(a,b,c,d)=>term(a,'x^2')+(b>0?'+':'')+term(b,'xy')+(c>0?'+':'')+term(c,'y^2')+(d?signed(d):'');
add('M.eval','Two-variable values','xy','Two variables','R',['F.eval'],support(
 'Replace both variables by the corresponding coordinates. Keep their order, and parenthesize any negative coordinate.',
 M`f(a,b)=f(x,y)\big|_{x=a,y=b}`,
 [M`f(x,y)=2x^2+3xy-y,\quad f(-2,3)=-13`]),
 ([a,b,c,d,x,y])=>number('f(x,y)='+bi(a,b,c,d)+',\\quad (x,y)=('+x+','+y+')',
 'Evaluate the function at the given point.',a*x*x+b*x*y+c*y*y+d,
 'Substitute x and y into each term. Products such as xy use both coordinates.',
 ['f('+x+','+y+')='+(a*x*x+b*x*y+c*y*y+d)]),
 [[3,4,-2,7,-2,3],[4,-3,5,-11,3,-2],[2,7,3,5,-3,-1],[-3,5,4,9,2,4],[5,-2,-3,13,-1,5],[6,3,2,-7,4,-3],[7,-4,5,11,-2,4],[-4,6,3,17,3,-5]],
 [['coordinate-order',pair(([x,y])=>number('f(x,y)=x-y,\\quad (x,y)=('+x+','+y+')','Find f(x,y).',x-y,'The first coordinate substitutes for x and the second for y.',[String(x-y)]),[-3,7],[5,-4])]]);
add('M.domain','Domains in the plane','D','Two variables','R',['M.eval','R.domain'],support(
 'Use the same denominator, root and logarithm restrictions as in one dimension, but apply them to coordinate pairs. All simultaneous restrictions must hold.',
 M`\sqrt{u(x,y)}:\ u\ge0,\quad\ln v(x,y):\ v>0`,
 [M`f(x,y)=\frac1{\sqrt{25-x^2-y^2}}\Rightarrow x^2+y^2<25`]),
 ([a,b,kind])=>{
    if(kind==='poly')return written('f(x,y)='+bi(a,b,2,7),'Determine the real domain and justify it.',
   'R²','A polynomial in two real variables is defined for every real pair.',[M`D=\mathbb R^2`]);
  if(kind==='disk')return written('f(x,y)=\\sqrt{'+a*a+'-x^2-y^2}','Determine the real domain, including its boundary.',
   'x²+y²≤'+a*a,'The radicand must be nonnegative. The boundary circle is included because a square root may equal zero.',
   ['D=\\{(x,y)\\in\\mathbb R^2:x^2+y^2\\le'+a*a+'\\}']);
  const lin=term(a,'x')+(b>0?'+':'')+term(b,'y');
  if(kind==='rational')return written('f(x,y)=\\frac{x-y}{'+lin+'}','Determine the real domain and justify it.',
   lin+'≠0','Exclude every pair on the line where the original denominator vanishes.',
   ['D=\\{(x,y)\\in\\mathbb R^2:'+lin+'\\ne0\\}']);
  if(kind==='log')return written('f(x,y)=\\ln('+lin+')','Determine the real domain, including whether the boundary is included.',
   lin+'>0','The log argument must be strictly positive. Its zero boundary line is excluded.',
   ['D=\\{(x,y)\\in\\mathbb R^2:'+lin+'>0\\}']);
  return written('f(x,y)=\\frac{\\ln(x+'+a+'y)}{\\sqrt{x-'+b+'y}}','Determine the real domain and justify all strict inequalities.',
   'x+'+a+'y>0 and x-'+b+'y>0',
   'The log argument is strictly positive. The root is in a denominator, so its radicand must also be strictly positive. Intersect both conditions.',
   ['D=\\{(x,y)\\in\\mathbb R^2:x+'+a+'y>0,\\ x-'+b+'y>0\\}']);
 },
 [[3,7,'poly'],[4,-5,'rational'],[6,0,'disk'],[5,3,'log'],[3,2,'intersection'],[8,0,'disk'],[7,-4,'log'],[5,3,'intersection']],
 [['log-boundary',pair(n=>qyes(n+'x+y=0','Is this boundary included in the domain of ln('+n+'x+y)?',false,'A logarithm does not admit zero as its argument.',[n+'x+y>0']),3,5)],
 ['disk-boundary',pair(n=>qyes('x^2+y^2='+n*n,'Is this boundary included for √('+n*n+'−x²−y²)?',true,'The square root is defined when the radicand is zero.',[M`\sqrt0=0`]),4,7)]],
 'Domain conditions in R² and their justifications use explicit written review; no general planar-set equivalence is claimed.');

function partial([a,b,c,n,m,variable]){
 const source=term(a,'x^{'+n+'}y^{'+m+'}')+(b>0?'+':'')+term(b,'xy')+(c>0?'+':'')+term(c,'y');
 const first=variable==='x'?term(a*n,(n===1?'':'x^'+(n-1))+'y^'+m)+(b>0?'+':'')+term(b,'y'):
 term(a*m,'x^'+n+(m===1?'':'y^'+(m-1)))+(b>0?'+':'')+term(b,'x')+(c?signed(c):'');
 return expression('f(x,y)='+source,'Find the partial derivative with respect to '+variable+'.',first,
  'Treat the other coordinate as constant. A term independent of the chosen variable has derivative zero.',
  ['\\frac{\\partial f}{\\partial '+variable+'}='+first]);
}
add('M.partial','First partial derivatives','∂f','Two variables','R',['M.eval','D.poly'],support(
 'Differentiate with respect to the named coordinate, treating the other coordinate as constant. This applies term by term.',
 M`\frac{\partial}{\partial x}(x^ny^m)=nx^{n-1}y^m`,
 [M`f(x,y)=5x^2y^3+7y,\quad f_x=10xy^3,\quad f_y=15x^2y^2+7`]),
 partial,[[4,7,9,3,2,'x'],[3,-5,11,2,3,'y'],[5,-8,13,4,2,'x'],[6,9,-7,3,2,'y'],[-3,11,5,2,4,'x'],[7,-4,17,3,3,'y'],[8,13,-9,4,3,'x'],[-4,15,19,2,4,'y']],
 [['held-constant',pair(v=>choice('\\partial f/\\partial '+v,'Which coordinate is held constant?',v==='x'?'y':'x',
 [['x','x'],['y','y'],['both','Both are differentiated']],
 'A partial derivative varies one coordinate while fixing the other.',[v==='x'?M`y\text{ is constant}`:M`x\text{ is constant}`]),'x','y')]]);
add('M.chain','Nonpolynomial partials','∂','Two variables','E',['M.partial','D.composite'],support(
 'Apply the ordinary differentiation rules to the chosen coordinate while fixing the other. The domain restrictions still apply.',
 M`\partial_x\ln u=\frac{\partial_xu}{u}\quad(u>0)`,
 [M`f(x,y)=\ln(3x+4y),\quad f_x=\frac3{3x+4y},\quad f_y=\frac4{3x+4y}`]),
 ([a,b,variable,kind])=>{
  const inner=term(a,'x')+'+'+term(b,'y');
  if(kind==='log')return expression('f(x,y)=\\ln('+inner+'),\\quad '+inner+'>0',
   'Find the partial derivative with respect to '+variable+'.',(variable==='x'?a:b)+'/('+inner+')',
   'Differentiate the linear log argument with respect to the chosen coordinate, then divide by the unchanged positive argument.',
   ['f_'+variable+'=\\frac{'+(variable==='x'?a:b)+'}{'+inner+'}'],{domainFactor:inner});
  if(kind==='reciprocal')return expression('f(x,y)=\\frac{'+a+'x}{y^2+'+b+'}',
   'Find the partial derivative with respect to '+variable+'.',variable==='x'?a+'/(y^2+'+b+')':(-2*a)+'xy/(y^2+'+b+')^2',
   'For x, the denominator is constant. For y, differentiate its reciprocal. The denominator is positive everywhere.',
   ['f_'+variable+'='+(variable==='x'?'\\frac{'+a+'}{y^2+'+b+'}':'\\frac{'+(-2*a)+'xy}{(y^2+'+b+')^2}')],{domainFactor:'y^2+'+b});
  return manual('f(x,y)=e^{'+a+'xy^'+b+'}','Find the partial derivative with respect to '+variable+'.',
   variable==='x'?a+'y^'+b+'e^('+a+'xy^'+b+')':a*b+'xy^'+(b-1)+'e^('+a+'xy^'+b+')',
   'Multiply the original exponential by the derivative of its exponent, holding the other coordinate fixed.',
   ['f_'+variable+'='+(variable==='x'?a+'y^{'+b+'}':a*b+'xy^{'+(b-1)+'}')+'e^{'+a+'xy^'+b+'}']);
 },
 [[2,7,'x','log'],[4,9,'y','log'],[5,6,'x','reciprocal'],[3,2,'y','exp'],[7,8,'y','reciprocal'],[4,3,'x','exp'],[6,11,'y','log'],[9,5,'y','reciprocal']],
 [['log-inner',pair(([a,b,v])=>number('u(x,y)='+term(a,'x')+'+'+term(b,'y'),'Find ∂u/∂'+v+'.',v==='x'?a:b,
 'The other coordinate is a constant.',[String(v==='x'?a:b)]),[5,8,'x'],[7,11,'y'])]],
 'Rational outputs of logarithmic and reciprocal partials are exact. Exponential output is explicitly self-reviewed.');
function second([a,n,m,which]){
 const dx=which.split('').filter(x=>x==='x').length,dy=2-dx;
 let coefficient=a;for(let i=0;i<dx;i++)coefficient*=n-i;for(let i=0;i<dy;i++)coefficient*=m-i;
 const answer=term(coefficient,(n-dx?'x^'+(n-dx):'')+(m-dy?'y^'+(m-dy):''))||'0';
 return expression('f(x,y)='+a+'x^{'+n+'}y^{'+m+'}','Find f_'+which+'.',answer,
  'Differentiate once for each subscript, keeping the other coordinate constant at each operation.',
  ['f_{'+which+'}='+answer]);
}
add('M.second','Second partial derivatives','∂²f','Two variables','E',['M.partial'],support(
 'Differentiate the appropriate first partial again. Mixed derivatives agree when the second partials are continuous in a neighbourhood; the statement needs those regularity conditions.',
 M`f\in C^2\Rightarrow f_{xy}=f_{yx}`,
 [M`f=4x^3y^2:\quad f_{xx}=24xy^2,\ f_{xy}=24x^2y,\ f_{yy}=8x^3`]),
 second,[[3,4,3,'xx'],[4,3,4,'xy'],[5,2,5,'yy'],[6,5,2,'yx'],[-3,3,3,'xx'],[7,4,2,'yy'],[8,3,5,'xy'],[-4,5,3,'yx']],
 [['mixed-condition',pair(v=>qyes(v+M`\in C^2`,'Do the two mixed second partials coincide under this neighbourhood regularity?',true,
 'Continuity of the second partial derivatives in a neighbourhood permits equality of the mixed partials.',[v+'_{xy}='+v+'_{yx}']),'f','g')]]);
add('M.crit','Stationary points','∇f','Two variables','E',['M.partial','F.system'],support(
 'At an interior extremum of a differentiable function, both first partials vanish. Solve them simultaneously; a stationary point is only a candidate, not an automatic extremum.',
 M`f_x=0,\quad f_y=0`,
 [M`f=2x^2+3y^2-12x+24y:\quad f_x=4x-12,\ f_y=6y+24`]),
 ([a,b,x,y])=>written('f(x,y)='+term(a,'x^2')+'+'+term(b,'y^2')+(a*x>0?'-':'+')+term(2*a*Math.abs(x),'x')+(b*y>0?'-':'+')+term(2*b*Math.abs(y),'y'),
 'Find every stationary point and show why your list is complete.','('+x+','+y+')',
 'Set both first partials equal to zero. Each equation is linear with nonzero coefficient, so it has one solution and together they determine a unique pair. No extremum classification follows from stationarity alone.',
 ['f_x='+linear(2*a,-2*a*x)+',\\quad f_y='+linear(2*b,-2*b*y,'y'),
 'f_x=f_y=0\\iff (x,y)=('+x+','+y+')']),
 [[2,3,4,-5],[3,4,-3,6],[4,5,5,2],[5,2,-4,-7],[6,3,3,8],[3,7,-6,4],[7,4,2,-9],[4,9,-5,7]],
 [['stationary-necessary',pair(a=>qyes('f_x('+a+',0)=f_y('+a+',0)=0','Does this alone prove a local extremum?',false,
 'The necessary zero-gradient condition also occurs at saddle points.',[M`f(x,y)=(x-`+a+M`)^2-y^2`]),2,5)]],
 'Complete stationary-point pairs and justification are explicitly self-reviewed.');
add('M.hessian','Hessian test','H','Two variables','E',['M.second','M.crit'],support(
 'At an interior stationary point of a twice continuously differentiable function, the Hessian determinant distinguishes definite and indefinite curvature. A zero determinant leaves this test inconclusive.',
 M`D=f_{xx}f_{yy}-f_{xy}^2`,
 [M`D>0,\ f_{xx}>0:\min;\quad D>0,\ f_{xx}<0:\max;\quad D<0:\text{saddle}`]),
 ([a,b,c])=>{
  const determinant=a*c-b*b,answer=determinant<0?'saddle':determinant===0?'unknown':a>0?'min':'max';
  return choice('f\\in C^2,\\quad \\nabla f(p)=0,\\quad f_{xx}(p)='+a+',\\ f_{xy}(p)='+b+',\\ f_{yy}(p)='+c,
   'What conclusion does the Hessian test give at p?',answer,extremum,
   determinant===0?'The determinant is zero, so this test cannot classify the point. Another argument is required.':
   determinant<0?'The negative determinant makes the Hessian indefinite, giving a saddle point.':
   'The determinant is positive. The sign of fxx determines a strict local minimum or maximum. This test is local.',
   ['D=('+a+')('+c+')-('+b+')^2='+determinant]);
 },
 [[4,1,6],[-6,2,-4],[2,5,3],[4,6,9],[8,3,5],[-8,-1,-5],[3,7,4],[9,6,4]],
 [['zero-determinant',pair(v=>choice('f(x,y)=x^'+v+'+y^'+v+',\\quad p=(0,0),\\quad D(p)=0','What does the Hessian test alone conclude at p?','unknown',extremum,
 'Zero determinant is an inconclusive test, not a proof of absence of an extremum. The actual functions here need a separate argument.',[M`D=0:\ \text{use another argument}`]),4,6)]],
 'The classification from supplied second-partial data is exact; it does not certify that the learner computed a Hessian or proved global optimality.');


// Earlier scalar/classification objectives keep their IDs. These new whole-question
// variants add written justification without reinterpreting prior answers.
function appendWritten(skill,scope,rows,make,rule){
 rows.forEach((config,i)=>{
  const delayed=i>=2;
  items.push({id:'s5-'+skill.toLowerCase().replace('.','-')+'-proof-'+(delayed?'l'+(i-1):'p'+(i+1)),
   skill,activity:'solve',title:delayed?'Mixed review':'Sequence reasoning',...(delayed?{delayed:true}:{rule}),...make(config)});
 });
 coverage.push({skill,scope,answerScope:'Additional complete written reasoning. Existing classified or numerical answers remain separate evidence; no automatic proof certification.'});
}
appendWritten('S.diff','R',[[4,9],[7,-5],[11,13],[15,-7]],([a,k])=>written(
 'u_n='+a+'+\\frac{'+k+'}{n+1},\\quad n\\ge0',
 'Establish the variation of this sequence for every allowed index. Write your own justification.',
 k>0?'Strictly decreasing':'Strictly increasing',
 'A comparison must hold for all allowed indices. The positive denominator in the consecutive difference fixes its sign.',
 ['u_{n+1}-u_n=\\frac{'+(-k)+'}{(n+1)(n+2)}',k>0?M`u_{n+1}<u_n\quad(n\ge0)`:M`u_{n+1}>u_n\quad(n\ge0)`]),
 support('A monotonicity statement needs a comparison valid at every relevant index. Differences work even when sequence terms may be negative.',
 M`u_{n+1}-u_n>0\Rightarrow u_{n+1}>u_n`,
 [M`v_n=2-\frac3{n+4}:\quad v_{n+1}-v_n=\frac3{(n+4)(n+5)}>0`]));
appendWritten('S.bound','R',[[3,5,4],[4,31,5],[1,-4,3],[5,43,7]],([a,b,k])=>{
 const delta=b-a*k,start=frac(b,k),remainder=frac(delta,1);
 return written('u_n=\\frac{'+a+'n'+signed(b)+'}{n+'+k+'},\\quad n\\ge0',
  'Prove that the sequence converges and determine its limit. Include the relevant bounds in your argument.',
  'Limit '+a+'; '+(delta>0?a+'<u_n≤'+start:start+'≤u_n<'+a),
  'Rewrite the quotient as a constant plus a term tending to zero. The same expression gives bounds for all allowed indices; a consecutive difference establishes the stated monotonicity if using monotone convergence.',
  ['u_n='+a+'+\\frac{'+remainder+'}{n+'+k+'}',
   'u_{n+1}-u_n=\\frac{'+(-delta)+'}{(n+'+k+')(n+'+(k+1)+')}',
   delta>0?a+'<u_n\\le'+tex(start):tex(start)+'\\le u_n<'+a,
   '\\lim_{n\\to\\infty}u_n='+a]);
},support('Boundedness alone is insufficient. A monotone bounded sequence converges; an explicit limiting expression can also establish convergence.',
 M`u_n\uparrow,\ u_n\le M\Rightarrow u_n\text{ converges}`,
 [M`v_n=7-\frac5{n+2}:\quad 9/2\le v_n<7,\quad v_n\to7`]));


// Freehand graph production has an actual drawing response and explicit self-review.
// Its correction plot is never mounted before submission or a deliberate reveal.
const sketchCases=[
 ['p1','sketch-affine-a','3x-4',[-3,5],[-6,10],
  'Draw the straight line on the coordinate axes.',
  'Check the slope, y-intercept and at least two points. The line continues beyond the visible window.',
  [M`f(0)=-4,\quad f(2)=2,\quad m=3`]],
 ['p2','sketch-root-a',M`\sqrt{x+2}`,[-3,7],[-1,4],
  'Sketch the square-root curve on the coordinate axes, showing its endpoint.',
  'Check the included endpoint, the increasing shape and several easy square-root values. The curve has no real part to the left of the endpoint.',
  [M`D=[-2,\infty),\quad f(-2)=0,\quad f(-1)=1,\quad f(2)=2,\quad f(7)=3`]],
 ['l1','sketch-log-a',M`\ln(x-1)`,[-1,8],[-3,3],
  'Sketch the logarithmic curve on the coordinate axes and indicate its vertical asymptote.',
  'Check the strict domain, horizontal-axis crossing, increasing shape and the vertical asymptote. No point lies on the asymptote.',
  [M`D=(1,\infty),\quad f(2)=0,\quad x=1\text{ is a vertical asymptote}`]],
 ['l2','sketch-quadratic-a','(x-2)^2-5',[-2,6],[-6,12],
  'Sketch the parabola on the coordinate axes.',
  'Check the vertex, upward opening, symmetry line and matching pairs of points. Compare geometry, not pixel-perfect strokes.',
  [M`V=(2,-5),\quad f(0)=f(4)=-1,\quad f(-1)=f(5)=4`]],
];
for(const [suffix,figureId,formula,xRange,yRange,prompt,explanation,steps] of sketchCases){
 const delayed=suffix.startsWith('l');
 items.push({id:'s5-r-graph-sketch-'+suffix,skill:'R.graph',activity:'solve',title:delayed?'Mixed review':'Graph sketching',
  ...(delayed?{delayed:true}:{rule:support('Use the stated function and the axis scale. Position characteristic points, respect the domain and connect them with the appropriate shape.',
   M`\text{curve points}=(x,f(x))`,[M`g(x)=x^2+1:\quad (0,1),(1,2),(-1,2)`])}),
  given:'f(x)='+formula,prompt,answer:'',inputType:'manual-sketch',explanation,steps,
  sketch:{viewport:{x:xRange,y:yRange},figureId},
 });
}
coverage.push({skill:'R.graph',scope:'E',answerScope:'Eight original plot-reading tasks and four actual freehand sketch tasks. Drawing is explicitly self-reviewed, with correction-only figures; no automatic curve-shape recognition or private-worksheet figure reproduction.'});


// Close previously documented stage-4 edge cases without changing earlier activity IDs.
function supplement(skill,tag,configs,make,rule){
 configs.forEach((config,i)=>{
  const delayed=i>=configs.length/2,suffix=delayed?'l'+(i-configs.length/2+1):'p'+(i+1);
  items.push({id:'s5-'+skill.toLowerCase().replace('.','-')+'-'+tag+'-'+suffix,skill,activity:'solve',
   title:delayed?'Mixed review':'Further practice',...(delayed?{delayed:true}:{rule}),...make(config)});
 });
}
supplement('Q.roots','irrational',[[1,6],[-3,7],[2,11],[-4,13]],([h,d])=>written(
 poly(1,-2*h,h*h-d)+'=0','Find the complete real solution set in exact form.',
 '{'+h+'-sqrt('+d+'),'+h+'+sqrt('+d+')}',
 'Complete the square or use the quadratic formula. Keep both signs of the square root and leave nonsquare radicals exact. This answer is explicitly self-reviewed, not passed to the rational-endpoint set checker.',
 ['(x-('+h+'))^2='+d,'S=\\{'+h+'-\\sqrt{'+d+'},\\ '+h+'+\\sqrt{'+d+'}\\}']),
 support('A positive nonsquare discriminant gives two irrational real roots. Exact radical answers do not need a decimal approximation.',
 M`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}\quad(a\ne0)`,
 [M`x^2-2=0\iff x=\pm\sqrt2`]));
supplement('R.affine','constant',[['17','empty'],['0','R'],['-19','empty'],['(7x+5)-(7x+5)','R']],([value,answer])=>set(
 'f(x)='+value,'Find the complete set of real roots of this function.',answer,
 answer==='R'?'This expression is identically zero, so every real number is a root.':'The function is a nonzero constant, so it has no root.',
 [answer==='R'?M`S=\mathbb R`:M`S=\varnothing`]),
 support('For a constant function, the usual formula −b/a cannot be used because a=0. Distinguish the zero function from a nonzero constant.',
 M`a=0:\quad f(x)=b`,[M`f(x)=8\Rightarrow S=\varnothing,\qquad g(x)=0\Rightarrow S=\mathbb R`]));
supplement('S.arith','whole',[[0,17,-6,7],[2,9,4,5]],([p,a,d,k])=>{
 const index=p+k-1,last=a+(k-1)*d,total=frac(k*(a+last),2);
 return written('u_n='+a+'+('+d+')(n-'+p+'),\\quad n\\ge'+p,
  'Identify the sequence type and justify it. Give its initial term and recurrence, then find term number '+k+' and the sum of its first '+k+' terms.',
  'Arithmetic; difference '+d+'; u_'+p+'='+a+'; u_(n+1)=u_n+('+d+'); u_'+index+'='+last+'; sum '+total,
  'The consecutive difference is constant. Count from the actual initial index and use k terms, not k+1, in the sum.',
  ['u_{n+1}-u_n='+d,'u_{'+p+'}='+a+',\\quad u_{n+1}=u_n+('+d+')',
   'u_{'+index+'}='+last,'S=\\frac{'+k+'('+a+'+('+last+'))}2='+tex(total)]);
},support('An arithmetic classification must be justified by a constant consecutive difference. Use the actual starting index when counting terms.',
 M`u_{n+1}-u_n=d,\quad S_k=\frac{k(u_{\mathrm{first}}+u_{\mathrm{last}})}2`,
 [M`v_n=4+3n,\ n\ge0:\quad v_{n+1}-v_n=3`]));
supplement('S.geom','whole',[[1,5,3,1,4],[0,243,1,3,4]],([p,a,rn,rd,k])=>{
 const ratio=frac(rn,rd),index=p+k-1,last=frac(a*rn**(k-1),rd**(k-1));
 let numerator=0;for(let j=0;j<k;j++)numerator+=a*rn**j*rd**(k-1-j);
 const sum=frac(numerator,rd**(k-1));
 return written('u_n='+a+'\\left('+tex(ratio)+'\\right)^{n-'+p+'},\\quad n\\ge'+p,
  'Identify the sequence type and justify it. Give its initial term and recurrence, then find term number '+k+' and the sum of its first '+k+' terms.',
  'Geometric; ratio '+ratio+'; u_'+p+'='+a+'; u_(n+1)=('+ratio+')u_n; u_'+index+'='+last+'; sum '+sum,
  'The ratio of consecutive terms is constant and the terms here are nonzero. Count k−1 multiplications from the initial term and sum exactly k terms.',
  ['\\frac{u_{n+1}}{u_n}='+tex(ratio),'u_{'+p+'}='+a+',\\quad u_{n+1}=\\left('+tex(ratio)+'\\right)u_n',
   'u_{'+index+'}='+tex(last),'S='+a+'\\frac{1-('+tex(ratio)+')^{'+k+'}}{1-('+tex(ratio)+')}='+tex(sum)]);
},support('A geometric classification uses a fixed multiplication factor. For a nonzero current term, the consecutive ratio reveals that factor.',
 M`u_{n+1}=ru_n,\quad r\ne1:\ S_k=u_{\mathrm{first}}\frac{1-r^k}{1-r}`,
 [M`v_n=7\cdot2^n:\quad v_{n+1}/v_n=2`]));
supplement('R.equations','no-solution',[[2,7,-4,'exp'],[3,-5,1,'reciprocal'],[-5,3,0,'exp'],[2,9,6,'reciprocal']],([a,b,c,kind])=>set(
 kind==='exp'?'e^{'+linear(a,b)+'}='+c:'\\frac{'+c+'}{'+linear(a,b)+'}=0',
 'Find the complete real solution set.','empty',
 kind==='exp'?'A real exponential is always strictly positive, so it cannot equal the nonpositive right-hand side.':
 'A fraction with a nonzero constant numerator cannot equal zero at any point in its original domain. A zero denominator is not a solution.',
 [M`S=\varnothing`]),
 support('Check whether the requested value is possible before applying inverse operations. Exponentials are positive; a nonzero numerator divided by a valid denominator is never zero.',
 M`e^u>0,\quad\frac ab=0\iff a=0\quad(b\ne0)`,
 [M`e^{x+2}=-1\Rightarrow S=\varnothing`]));
coverage.push({skill:'Q.roots',scope:'R',answerScope:'Four additional exact irrational-root questions use explicit written review; rational endpoint parsing is unchanged.'});
coverage.push({skill:'R.affine',scope:'R',answerScope:'Four additional constant-function root cases are exact, including the zero function.'});
coverage.push({skill:'S.arith',scope:'R',answerScope:'Whole-question classification, recurrence, indexing and sum require a written justification and explicit review.'});
coverage.push({skill:'S.geom',scope:'R',answerScope:'Whole-question classification, recurrence, indexing and sum require a written justification and explicit review.'});
coverage.push({skill:'R.equations',scope:'R',answerScope:'Impossible exponential and nonzero-numerator reciprocal equations have exact empty solution sets.'});

export const STAGE5_SKILLS=Object.freeze(skills.map(Object.freeze));
export const STAGE5_ITEMS=Object.freeze(items.map(Object.freeze));
export const STAGE5_RECALL_TOPICS=Object.freeze(topics.map(Object.freeze));
export const STAGE5_COVERAGE=Object.freeze(coverage.map(Object.freeze));
