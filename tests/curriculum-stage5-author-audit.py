"""Independent authoring audit for trusted source-generated STAGE5_ITEMS JSON.
Requires SymPy for authoring only, not for the application or its normal tests.
Usage: python3 tests/curriculum-stage5-author-audit.py path/to/stage5.json
The JSON must contain {"items": STAGE5_ITEMS}; never pass untrusted learner input.
"""
import json, re, sys
from pathlib import Path
import sympy as sp
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication_application, convert_xor

if len(sys.argv)!=2: raise SystemExit('Pass a trusted source-generated JSON file with STAGE5_ITEMS.')
data=json.loads(Path(sys.argv[1]).read_text())
items=data['items']; x,y=sp.symbols('x y', real=True);n=sp.symbols('n',integer=True,nonnegative=True)
def texplain(s):
    s=s.replace('\\left','').replace('\\right','').replace('\\,','').replace('\\cdot','*')
    def argument(pos):
        if s[pos]=='{':
            depth=1; end=pos+1
            while depth:
                if s[end]=='{': depth+=1
                if s[end]=='}': depth-=1
                end+=1
            return s[pos+1:end-1],end
        return s[pos],pos+1
    while True:
        match=re.search(r'\\(?:frac|sqrt)',s)
        if not match: break
        a,end=argument(match.end())
        if match.group()=='\\frac':
            b,end=argument(end);replacement='(('+texplain(a)+')/('+texplain(b)+'))'
        else: replacement='sqrt('+texplain(a)+')'
        s=s[:match.start()]+replacement+s[end:]
    s=s.replace('\\ln','log').replace('{','(').replace('}',')')
    return s
def parse(s):
    return parse_expr(texplain(s),local_dict={'x':x,'y':y,'n':n,'e':sp.E,'log':sp.log,'ln':sp.log,'sqrt':sp.sqrt},transformations=standard_transformations+(implicit_multiplication_application,convert_xor))
def realset(s):
    if s=='R':return sp.S.Reals
    if s=='empty':return sp.S.EmptySet
    if s.startswith('{'):return sp.FiniteSet(*[parse(a) for a in s[1:-1].split(',')])
    if 'U' in s:return sp.Union(*[realset(a) for a in s.split('U')])
    a,b=s[1:-1].split(',');a=-sp.oo if a=='-inf' else parse(a);b=sp.oo if b=='inf' else parse(b)
    return sp.Interval(a,b,left_open=s[0]=='(',right_open=s[-1]==')')
def source(q): return q['given'].split('=',1)[1].split(',\\quad')[0]
errors=[]; checked=[]
for q in items:
    if q['activity']=='recall' or q.get('inputType')=='manual-sketch':continue
    sk=q['skill']
    try:
        if sk in ['D.poly','D.basic','D.prod','D.chain','D.composite','D.mix']:
            actual=sp.diff(parse(source(q)),x); expected=parse(q['answer'])
            assert sp.simplify(actual-expected)==0,(actual,expected)
        elif sk in ['M.partial','M.chain']:
            v=x if 'respect to x' in q['prompt'] else y
            actual=sp.diff(parse(source(q)),v);expected=parse(q['answer'])
            assert sp.simplify(actual-expected)==0,(actual,expected)
        elif sk=='M.second':
            subs=re.search(r'Find f_([xy]{2})',q['prompt']).group(1)
            actual=parse(source(q))
            for v in subs:actual=sp.diff(actual,x if v=='x' else y)
            assert sp.simplify(actual-parse(q['answer']))==0,(actual,q['answer'])
        elif sk=='T.line':
            f=parse(source(q));a=int(q['given'].split('a=')[1]);actual=f.subs(x,a)+sp.diff(f,x).subs(x,a)*(x-a)
            assert sp.simplify(actual-parse(q['answer']))==0,(actual,q['answer'])
        elif sk in ['F.combine','F.double','F.ident','F.power','F.frac']:
            assert sp.simplify(parse(q['given'])-parse(q['answer']))==0,(q['given'],q['answer'])
        elif sk=='F.factor':
            assert sp.simplify(parse(q['given'])-parse(q['answer']))==0
        elif sk=='F.eval':
            a=int(q['given'].split('\\quad x=')[1]);actual=parse(source(q)).subs(x,a)
            assert actual==parse(q['answer']),(actual,q['answer'])
        elif sk=='M.eval':
            xy=tuple(map(int,re.search(r'\\quad \(x,y\)=\(([-\d]+),([-\d]+)\)',q['given']).groups()))
            actual=parse(source(q)).subs({x:xy[0],y:xy[1]})
            assert actual==parse(q['answer']),(actual,q['answer'])
        elif sk=='M.crit':
            f=parse(source(q));solutions=sp.solve([sp.diff(f,x),sp.diff(f,y)],(x,y))
            a,b=map(int,q['answer'].strip('()').split(','))
            assert solutions=={x:a,y:b},(solutions,(a,b))
        elif sk=='Q.vertex':
            f=parse(source(q));root=sp.solve(sp.diff(f,x),x)[0];val=f.subs(x,root)
            a,b=map(int,re.match(r'\(([-\d]+),([-\d]+)\)',q['answer']).groups())
            assert (root,val)==(a,b),(root,val,q['answer'])
        elif sk=='F.eq':
            l,r=q['given'].split('=');sol=sp.solve(parse(l)-parse(r),x)
            expected=[parse(a) for a in q['answer'].strip('{}').split(',')]
            assert set(sol)==set(expected),(sol,expected)
        elif sk=='Q.coeff':
            assert sp.expand(parse(source(q))).coeff(x,1)==parse(q['answer'])
        elif sk=='Q.profit':
            f=parse(source(q));actual=sp.solve_univariate_inequality(f>0,x,relational=False).intersect(sp.Interval(0,sp.oo))
            assert actual==realset(q['answer']),(actual,q['answer'])
        elif sk=='F.ineq':
            operator='<' if '<' in q['given'] else '\\le';left,right=q['given'].split(operator)
            inequality=parse(left)<parse(right) if operator=='<' else parse(left)<=parse(right)
            actual=sp.solve_univariate_inequality(inequality,x,relational=False)
            assert actual==realset(q['answer']),(actual,q['answer'])
        elif sk=='O.sign':
            f=parse(source(q));inequality=f>0 if 'positive' in q['prompt'] else f<0
            assert sp.solve_univariate_inequality(inequality,x,relational=False)==realset(q['answer'])
        elif sk=='O.variation':
            f=parse(source(q));a,b=map(int,re.search(r'\\in\[([-\d]+),([-\d]+)\]',q['given']).groups());roots=sp.solve(sp.diff(f,x),x)
            assert len(roots)==1 and a<roots[0]<b
            actual=[f.subs(x,a),f.subs(x,roots[0]),f.subs(x,b)]
            expected=[parse(v) for v in q['answer'].split('; values ')[1].split(', ')]
            assert actual==expected,(actual,expected)
        elif sk=='O.cost':
            f=parse(source(q));a,b=map(int,re.search(r'\\in\[([-\d]+),([-\d]+)\]',q['given']).groups());stationary=[r for r in sp.solve(sp.diff(f,x),x) if a<r<b]
            quantity,value=map(int,re.match(r'(\d+) items; (\d+) euros',q['answer']).groups());h=sp.Rational(quantity,100)
            assert stationary==[h] and f.subs(x,h)==value
            assert sp.diff(f,x).subs(x,(a+h)/2)<0 and sp.diff(f,x).subs(x,(h+b)/2)>0
            assert value<f.subs(x,a) and value<f.subs(x,b)
        elif sk=='O.econ':
            price=int(q['given'].split('p=')[1].split('\\text')[0]);c=q['given'].split('C(q)=')[1].split('\\text')[0];maximum=int(re.search(r'q\\in\[0,(\d+)\]',q['given']).group(1))
            profit=price*x-parse(c.replace('q','x'));h=sp.solve(sp.diff(profit,x),x)[0]
            quantity,value=map(parse,q['answer'].replace(' items','').replace(' euros','').split('; '))
            assert h==quantity and profit.subs(x,h)==value and 0<h<maximum and sp.diff(profit,x,2)<0
        elif sk=='O.model':
            f=parse(source(q));h=parse(q['answer'].split('maximum at x=')[1].split(';')[0]);target=parse(q['answer'].split('; value ')[1].split(';')[0]);lim=parse(q['answer'].split('; limit ')[1]);roots=sp.solve(sp.diff(f,x),x)
            assert roots==[h] and sp.simplify(f.subs(x,h)-target)==0 and sp.limit(f,x,sp.oo)==lim
            assert sp.diff(f,x).subs(x,h/2)>0 and sp.diff(f,x).subs(x,2*h)<0
        elif sk=='T.compare':
            f=parse(q['given'].split('f(x)=')[1].split(',\\quad')[0]);t=parse(q['given'].split('T(x)=')[1]);h=int(q['answer'].split('x=')[1]);difference=sp.factor(f-t)
            assert sp.solve(difference,x)==[h] and sp.simplify(sp.diff(f,x).subs(x,h)-sp.diff(t,x))==0
            assert (difference.subs(x,h+1)>0)==q['answer'].startswith('above')
        elif sk=='S.affine':
            initial=int(q['given'].split('u_0=')[1].split(',')[0]);d=int(re.search(r'\\frac\{u_n\}\{(\d+)\}',q['given']).group(1));b=int(re.search(r'\}\+(\d+),',q['given']).group(1))
            f=parse(q['answer'].split('u_n=')[1].split(';')[0]);lim=parse(q['answer'].split('; limit ')[1]);assert f.subs(n,0)==initial
            assert sp.simplify(f.subs(n,n+1)-f/d-b)==0 and sp.limit(f,n,sp.oo)==lim
        elif sk=='S.ratio':
            f=parse(source(q));difference=sp.simplify(f.subs(n,n+1)-f);assert (difference.is_positive and q['answer']=='up') or (difference.is_negative and q['answer']=='down'),difference
        elif sk=='S.context':
            initial=int(re.search(r'V_0=(\d+)',q['given']).group(1));years=int(q['given'].split('n=')[1]);kind='d' if 'd=' in q['given'] else 'r';amount=int(re.search(kind+r'=([-\d]+)',q['given']).group(1));actual=initial+amount*years if kind=='d' else initial*(1+sp.Rational(amount,100))**years
            assert actual==parse(q['answer']),(actual,q['answer'])
        elif sk=='M.hessian':
            a,b,c=map(int,re.findall(r'f_\{[xy]{2}\}\(p\)=([-\d]+)',q['given']));det=a*c-b*b
            expected='unknown' if det==0 else 'saddle' if det<0 else 'min' if a>0 else 'max'
            assert expected==q['answer']
        elif sk=='R.explog':
            assert sp.simplify(parse(q['given'])-parse(q['answer']))==0
        elif sk=='R.graph':
            f=parse(q['steps'][0].split('=',1)[1]);id=q['figure']['id'];target=parse(q['answer'])
            actual={'reading-affine-a':f.subs(x,0),'reading-quadratic-a':sp.solve(sp.diff(f,x),x)[0] if id=='reading-quadratic-a' else 0,'reading-affine-b':sp.diff(f,x),'reading-reciprocal-a':f.subs(x,2),'reading-root-a':f.subs(x,-3),'reading-log-a':sp.solve(f,x)[0] if id=='reading-log-a' else 0,'reading-quadratic-b':f.subs(x,3),'reading-exponential-a':f.subs(x,2)}[id]
            assert sp.simplify(actual-target)==0,(id,actual,target)
        elif sk=='F.interval':
            a,left,right,b=re.match(r'([-\d]+)(\\le|<)\s*x(\\le|<)\s*([-\d]+)',q['given']).groups()
            assert realset(q['answer'])==sp.Interval(int(a),int(b),left_open=left=='<',right_open=right=='<')
        elif sk=='F.system':
            a,rhs,diff=map(int,re.match(r'\\begin\{cases\}(\d+)x\+y=([-\d]+)\\\\x-y=([-\d]+)\\end',q['given']).groups())
            sol=sp.solve([a*x+y-rhs,x-y-diff],(x,y));u,v=map(int,q['answer'].strip('()').split(','))
            assert sol=={x:u,y:v}
        elif sk=='S.exists':
            k=int(re.search(r'n-(\d+)',q['given']).group(1));root='sqrt' in q['given']
            assert int(q['answer'])==(k if root else k+1)
            if root:
                assert k-1-k<0 and k-k==0
            else:assert parse(source(q)).subs(n,k).is_finite==False
        elif sk=='D.meaning':
            assert int(q['given'].split('=')[1])==int(q['answer'])
        elif sk=='M.domain':
            given=source(q);answer=q['answer'].replace('²','^2').replace('≠','!=').replace('≤','<=')
            if given.startswith('\\frac{\\ln'):
                a=int(re.search(r'ln\(x\+(\d+)y\)',given).group(1));b=int(re.search(r'sqrt\{x-(\d+)y\}',given).group(1))
                assert answer==f'x+{a}y>0 and x-{b}y>0'
                assert (a+b)>0
            elif given.startswith('\\sqrt'):
                radius2=int(re.search(r'sqrt\{(\d+)-',given).group(1));assert answer==f'x^2+y^2<={radius2}'
                assert radius2>0
            elif given.startswith('\\ln'):
                original=given[4:-1];condition=answer.split('>')[0];assert sp.simplify(parse(original)-parse(condition))==0
                assert answer.endswith('>0')
            elif given.startswith('\\frac'):
                denominator=given.split('}{')[1][:-1];condition=answer.split('!=')[0]
                assert sp.simplify(parse(denominator)-parse(condition))==0 and answer.endswith('!=0')
            else:assert answer=='R^2' and parse(given).is_polynomial(x,y)
        elif sk=='S.diff':
            f=parse(source(q));diff=sp.simplify(f.subs(n,n+1)-f)
            assert (diff.is_positive and q['answer']=='Strictly increasing') or (diff.is_negative and q['answer']=='Strictly decreasing')
        elif sk=='S.bound':
            f=parse(source(q));limit=parse(q['answer'].split('Limit ')[1].split(';')[0])
            assert sp.limit(f,n,sp.oo)==limit
            rewrite=parse(q['steps'][0].split('=',1)[1]);assert sp.simplify(f-rewrite)==0
            difference=sp.simplify(f.subs(n,n+1)-f)
            assert difference.is_positive or difference.is_negative
            assert (f-limit).is_positive or (f-limit).is_negative or sp.factor(f-limit).is_positive or sp.factor(f-limit).is_negative
        elif sk=='Q.roots':
            left,right=q['given'].split('=');actual=sp.solveset(parse(left)-parse(right),x,domain=sp.S.Reals)
            assert actual==realset(q['answer']),(actual,q['answer'])
        elif sk=='R.affine':
            assert sp.solveset(parse(source(q)),x,domain=sp.S.Reals)==realset(q['answer'])
        elif sk in ['S.arith','S.geom']:
            f=parse(source(q));p=int(q['given'].split('n\\ge')[1]);k=int(re.search(r'term number (\d+)',q['prompt']).group(1));last=f.subs(n,p+k-1);total=sp.summation(f,(n,p,p+k-1))
            expected_sum=parse(q['answer'].split('; sum ')[1]);expected_last=parse(q['answer'].split('; u_'+str(p+k-1)+'=')[1].split(';')[0])
            assert sp.simplify(last-expected_last)==0 and sp.simplify(total-expected_sum)==0
            if sk=='S.arith':assert sp.simplify(f.subs(n,n+1)-f)==parse(q['answer'].split('difference ')[1].split(';')[0])
            else:assert sp.simplify(f.subs(n,n+1)/f)==parse(q['answer'].split('ratio ')[1].split(';')[0])
        elif sk=='R.equations':
            left,right=q['given'].split('=');assert sp.solveset(parse(left)-parse(right),x,domain=sp.S.Reals)==sp.S.EmptySet
        else:continue
        checked.append(q['id'])
    except Exception as e: errors.append({'id':q['id'],'error':str(e),'given':q['given'],'answer':q['answer']})
print(json.dumps({'checked':len(checked),'errors':errors},indent=2))
if errors: raise SystemExit(1)
