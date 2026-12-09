"""Independent authored-content audit. Run with:
uv run --no-project --with sympy==1.14.0 python scripts/audit-exam-content.py
Only the public authored bank is read. No learner data or runtime dependency.
"""
import hashlib, json, re, subprocess
from pathlib import Path
import sympy as S
from sympy.calculus.util import continuous_domain
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication_application, convert_xor

ROOT = Path(__file__).resolve().parents[1]
BANK = ROOT / "src/renderer/sciences-po-papers.js"
forms = json.loads(subprocess.check_output(
    ["node", "--input-type=module", "-e",
     "import {SCIENCES_PO_FORMS} from './src/renderer/sciences-po-papers.js';console.log(JSON.stringify(SCIENCES_PO_FORMS))"],
    cwd=ROOT, text=True))
x, n = S.symbols("x n", real=True)
transforms = standard_transformations + (implicit_multiplication_application, convert_xor)

def plain_expr(s):
    return parse_expr(s, local_dict={"x": x, "n": n, "e": S.E, "E": S.E, "sqrt": S.sqrt, "log": S.log, "exp": S.exp},
                      transformations=transforms)

def latex(s):
    # Restricted converter for the independently authored finite bank only.
    s = s.replace(r"\left", "").replace(r"\right", "").replace(r"\cdot", "*").replace(r"\ln", " log ")
    s = s.replace(r"\,", "").replace(r"\quad", "").replace("−", "-")
    def group(pos):
        assert s[pos] == "{", (s,pos)
        depth=1
        for end in range(pos+1,len(s)):
            if s[end]=="{": depth+=1
            if s[end]=="}": depth-=1
            if not depth:return s[pos+1:end],end+1
        raise ValueError("unclosed group")
    while r"\frac" in s:
        i=s.index(r"\frac"); a,j=group(i+5); b,k=group(j)
        s=s[:i]+"(("+a+")/("+b+"))"+s[k:]
    while r"\sqrt" in s:
        i=s.index(r"\sqrt"); a,j=group(i+5)
        s=s[:i]+"sqrt("+a+")"+s[j:]
    return plain_expr(s.replace("{","(").replace("}",")"))

def equal(a,b):
    assert S.simplify(a-b)==0,(a,b)

def maths(p):
    return [b["math"] for b in p["solution"]["blocks"] if "math" in b]
def texts(p):
    return " ".join(b["text"] for b in p["solution"]["blocks"] if "text" in b)

def rendered_expr(p):
    return latex(p["promptMath"].split(r",\qquad")[0].split("=",1)[1])

def set_notation(s):
    s=s.replace(r"\left","").replace(r"\right","").replace(r"\,","").replace(" ","")
    if s==r"\mathbb{R}": return S.S.Reals
    if s.startswith(r"\mathbb{R}\setminus"):
        return S.S.Reals-S.FiniteSet(*[latex(v) for v in s.split(r"\setminus")[1].removeprefix(r"\{").removesuffix(r"\}").split(",")])
    if s.startswith(r"\{") and s.endswith(r"\}"):
        return S.FiniteSet(*[latex(v) for v in s[2:-2].split(",")])
    intervals=[]
    for p in s.split(r"\cup"):
        a,b=p[1:-1].split(",")
        endpoints=[-S.oo if a==r"-\infty" else latex(a),S.oo if b in [r"\infty",r"+\infty"] else latex(b)]
        intervals.append(S.Interval(*endpoints,left_open=p[0]!="[",right_open=p[-1]!="]"))
    return S.Union(*intervals)

checked=[]
def done(p):
    checked.append(p["id"])

for form,papers in forms.items():
    by={p["topicId"]:p for p in papers}
    seq=by["sequences"]["parts"]
    m=re.fullmatch(r"u_n=(\d+)([+-]\d+)n,\\qquad v_n=(\d+)\\cdot(\d+)\^n,\\qquad n\\geq0",seq[0]["givens"])
    u0,d,v0,r=map(int,m.groups())
    u=u0+d*n;v=v0*r**n
    equal(u.subs(n,n+1)-u,d);equal(v.subs(n,n+1)/v,r)
    assert maths(seq[0])==[f"u_{{n+1}}-u_n={d}"+r"\quad\Rightarrow\quad d="+str(d),r"\frac{v_{n+1}}{v_n}="+str(r)+r"\quad\Rightarrow\quad r="+str(r)]
    done(seq[0])
    assert maths(seq[1])[0].startswith(f"u_0={u0}"+r",\qquad u_{n+1}=u_n"+str(d))
    assert maths(seq[1])[1].startswith(f"v_0={v0}"+r",\qquad v_{n+1}="+str(r)+"v_n")
    done(seq[1])
    c=seq[2]["authoredCheck"]
    assert c["sixth"]==[int(u.subs(n,5)),int(v.subs(n,5))]
    sums=[sum(f.subs(n,i) for i in range(6)) for f in [u,v]]
    assert c["sums"]==[int(z) for z in sums]
    assert [int(maths(seq[2])[i].rsplit("=",1)[1]) for i in [1,2]]==sums
    done(seq[2])
    k=int(re.search(r"n\+(\d+)\}",seq[3]["givens"]).group(1));w=n/(n+k)
    equal(w.subs(n,n+1)-w,S.Rational(k,1)/((n+k)*(n+k+1)))
    assert S.limit(w,n,S.oo)==1 and k>0 and "0"+r"\leq w_n<1" in maths(seq[3])
    done(seq[3])
    qs=by["quadratics"]["parts"]
    for p in qs[:3]:
        expr=rendered_expr(p);c=p["authoredCheck"]
        assert S.discriminant(expr,x)==c["delta"]
        assert S.solveset(expr,x,domain=S.S.Reals)==S.FiniteSet(*c["roots"])
        assert [int(z) for z in S.Poly(expr,x).all_coeffs()]==[c["a"],c["b"],c["c"]]
        if c["roots"]: equal(latex(maths(p)[1].split("=",1)[1]),expr)
        else: assert S.ask(S.Q.negative(expr)) is True or (c["a"]<0 and c["delta"]<0)
        done(p)
    assert set_notation(maths(qs[3])[-1].split("=")[1])==S.solve_univariate_inequality(rendered_expr(qs[0])<=0,x,relational=False);done(qs[3])
    ref=by["reference-functions"]["parts"]
    for p in ref[:4]:
        expr=rendered_expr(p)
        actual=continuous_domain(expr,x,S.S.Reals)
        assert set_notation(maths(p)[-1].split("=",1)[1])==actual,(p["id"],actual,maths(p))
        done(p)
    for p in ref[4:7]:
        lhs,rhs=p["promptMath"].split("=")
        actual=S.solveset(latex(lhs)-latex(rhs),x,domain=S.S.Reals)
        assert set_notation(maths(p)[-1].split("=",1)[1])==actual,(p["id"],actual)
        done(p)
    p=ref[7];lhs,rhs=re.split(r"\\(?:geq|leq)",p["promptMath"])
    relation=latex(lhs)>=latex(rhs) if r"\geq" in p["promptMath"] else latex(lhs)<=latex(rhs)
    actual=S.solve_univariate_inequality(relation,x,relational=False)
    assert set_notation(maths(p)[-1].split("=",1)[1])==actual,(p["id"],actual)
    done(p)
    p=ref[8];f=rendered_expr(p);assert S.diff(f,x)<0
    line=maths(p)[0];m,b,root=re.fullmatch(r"m=(.+?),\\qquad p\(0\)=(.+?),\\qquad p\(x\)=0\\iff x=(.+)",line).groups()
    equal(latex(m),S.diff(f,x));equal(latex(b),f.subs(x,0));assert S.solveset(f,x,domain=S.S.Reals)==S.FiniteSet(latex(root));done(p)
    for p in by["differentiation"]["parts"]:
        f=rendered_expr(p);c=p["authoredCheck"]
        equal(f,plain_expr(c["source"]))
        expected=S.diff(f,x)
        equal(plain_expr(c["answer"]),expected)
        displayed=maths(p)[-1].split("=",1)[1].split(r",\qquad")[0];equal(latex(displayed),expected)
        domain=continuous_domain(expected,x,S.S.Reals).intersect(continuous_domain(f,x,S.S.Reals))
        given=c["domain"]
        if given==r"x\in\mathbb{R}": stated=S.S.Reals
        elif given.startswith(r"x\ne"): stated=S.S.Reals-S.FiniteSet(latex(given[4:]))
        elif given.startswith("x>"): stated=S.Interval.open(latex(given[2:]),S.oo)
        else: raise AssertionError(given)
        assert stated==domain,(p["id"],stated,domain)
        done(p)
    for p in by["tangents"]["parts"]:
        f=rendered_expr(p);a=int(p["promptMath"].rsplit("a=",1)[1]);expected=f.subs(x,a)+S.diff(f,x).subs(x,a)*(x-a)
        equal(plain_expr(p["task"]["answer"]),expected)
        equal(latex(maths(p)[-1].rsplit("=",1)[1]),expected);done(p)
    p,signs,variation,optimum,meaning=by["function-study"]["parts"]
    f=latex(p["givens"].split(r",\qquad")[0].split("=",1)[1]);deriv=S.diff(f,x);lo,hi=p["bounds"]
    equal(plain_expr(p["task"]["answer"]),deriv);equal(latex(maths(p)[0].rsplit("=",1)[1]),deriv);done(p)
    t=signs["tableSpec"];k=plain_expr(t["points"][1]);assert S.solveset(deriv,x,domain=S.Interval(lo,hi))==S.FiniteSet(k)
    assert S.sign(deriv.subs(x,lo))==-1 and S.sign(deriv.subs(x,hi))==1 and t["intervalSigns"]==["-","+"] and t["pointSigns"]==["-","0","+"];done(signs)
    t=variation["tableSpec"];assert t["directions"]==["decreasing","increasing"]
    for pt,val in zip(t["points"],t["values"]): equal(plain_expr(val),f.subs(x,plain_expr(pt)))
    done(variation)
    assert S.minimum(f,x,S.Interval(lo,hi))==plain_expr(optimum["quantitySpec"]["cost"])
    equal(plain_expr(optimum["quantitySpec"]["quantity"]),100*k);done(optimum)
    assert all(str(z) in texts(meaning) for z in [100*lo,100*k,100*hi]) and "decreases" in texts(meaning) and "increases" in texts(meaning)
    done(meaning)
assert len(checked)==99 and len(set(checked))==99
print(json.dumps({"ok":True,"sourceSha256":hashlib.sha256(BANK.read_bytes()).hexdigest(),"engine":"SymPy "+S.__version__,"unitsChecked":len(checked),"note":"Independent symbolic and rendered-correction consistency checks on authored finite questions, not a proof grader or official syllabus audit."},indent=2))
