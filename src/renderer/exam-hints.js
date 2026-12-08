// Compact presentation of the existing two help levels. No authored
// coefficients, solutions, new question IDs or assessment changes.
import {esc,tex} from './multipart-fields.js';
const M=String.raw;
const rule=(...math)=>({math});
const message=text=>({text});
export const COMPACT_EXAM_HINTS=Object.freeze({
 'sequences.1':[rule(M`u_{n+1}-u_n=d`,M`\frac{v_{n+1}}{v_n}=r\quad(v_n\ne0)`),message('Check that both are constant.')],
 'sequences.2':[rule(M`u_{n+1}=u_n+d`,M`v_{n+1}=rv_n`),message('Include the initial terms.')],
 'sequences.3':[message('Count from the starting index.'),rule(M`S_N^{(u)}=\frac{N(u_0+u_{N-1})}{2}`,M`S_N^{(v)}=v_0\frac{1-r^N}{1-r}\ (r\ne1)`)],
 'sequences.4':[message('Monotone and bounded ⇒ convergent.'),message('Compare consecutive terms and find bounds.')],
 'quadratics.1':[rule(M`\Delta=b^2-4ac`),message('Use the leading coefficient and real roots. A double root does not reverse the sign.')],
 'quadratics.2':[rule(M`\Delta=b^2-4ac`),message('Use the leading coefficient and real roots. A double root does not reverse the sign.')],
 'quadratics.3':[rule(M`\Delta=b^2-4ac`),message('Use the leading coefficient and real roots. A double root does not reverse the sign.')],
 'quadratics.4':[message('Use the polynomial’s sign; include zeros for a non-strict inequality.'),rule(M`f(x)\leq0\ \iff\ f(x)<0\ \text{or}\ f(x)=0`)],
 'reference-functions.1':[rule(M`\sqrt{u(x)}:\quad u(x)\geq0`),message('Solve the linear inequality.')],
 'reference-functions.2':[rule(M`\frac{u(x)}{v(x)}:\quad v(x)\ne0`),message('Find all zeros of the denominator.')],
 'reference-functions.3':[rule(M`\ln u(x):\quad u(x)>0`),message('Study the sign of the quadratic.')],
 'reference-functions.4':[rule(M`D_{\exp}=\mathbb R`),message('Check the domain of the exponent.')],
 'reference-functions.5':[rule(M`e^u=v\ \iff\ u=\ln v,\quad v>0`),message('Check the real domain.')],
 'reference-functions.6':[rule(M`\ln u=v\ \iff\ u=e^v`),message('Require a positive logarithm argument.')],
 'reference-functions.7':[rule(M`\sqrt u=v\ \iff\ u=v^2,\quad v\geq0`),message('Check the original equation.')],
 'reference-functions.8':[message('The logarithm is increasing on its domain.'),message('Apply exp to both sides, keeping the inequality direction.')],
 'reference-functions.9':[rule(M`m=\text{slope}`,M`b=\text{intercept}`),message('Solve p(x)=0. Use the sign of m for variation.')],
 'differentiation.1':[rule(M`(x^n)'=nx^{n-1}`),message('Keep each coefficient.')],
 'differentiation.2':[rule(M`(\sqrt x)'=\frac1{2\sqrt x}`,M`(1/x)'=-\frac1{x^2}`),rule(M`x>0`)],
 'differentiation.3':[rule(M`(uv)'=u'v+uv'`),message('Keep the logarithm’s domain.')],
 'differentiation.4':[rule(M`\left(\frac uv\right)'=\frac{u'v-uv'}{v^2}`),message('Keep the subtraction order and denominator restriction.')],
 'differentiation.5':[rule(M`(f\circ g)'=(f'\circ g)g'`),message('The derivative denominator must be nonzero.')],
 'differentiation.6':[rule(M`(e^u)'=u'e^u`),message('Differentiate the exponent.')],
 'differentiation.7':[rule(M`(\ln u)'=\frac{u'}u,\quad u>0`),message('Check the argument’s sign.')],
 'differentiation.8':[rule(M`(uv)'=u'v+uv'`,M`(e^u)'=u'e^u`),message('Factor the common exponential.')],
 'tangents.1':[rule(M`y=f(a)+f'(a)(x-a)`),message('Evaluate the function and derivative at a.')],
 'tangents.2':[rule(M`y=f(a)+f'(a)(x-a)`),message('Evaluate the function and derivative at a.')],
 'tangents.3':[rule(M`y=f(a)+f'(a)(x-a)`),message('Evaluate the function and derivative at a.')],
 'function-study.1':[rule(M`(x)'=1`,M`(x^{-1})'=-x^{-2}`,M`(k)'=0`),message('Use a common denominator.')],
 'function-study.2':[message('Study numerator and denominator signs separately.'),message('On the given interval x² is positive. Factor the numerator.')],
 'function-study.3':[rule(M`C'<0\Rightarrow C\searrow`,M`C'>0\Rightarrow C\nearrow`),message('Evaluate C at endpoints and critical points.')],
 'function-study.4':[message('Find the minimum on the feasible interval.'),message('Convert hundreds of items to items.')],
 'function-study.5':[message('Interpret both directions of variation.'),message('Distinguish average and total cost.')]
});
export function renderExamHints(part,level){
 const hints=COMPACT_EXAM_HINTS[part.sourceUnit]??(part.helpHints??[]).map(message);
 const blocks=hints.slice(0,Math.max(0,Math.min(2,level)));
 if(!blocks.length)return '';
 return '<aside class="exam-hints" aria-label="Support for this question">'+blocks.map(b=>b.math?'<div class="hint-math">'+b.math.map(m=>'<span class="hint-expression">'+tex(m,true)+'</span>').join('')+'</div>':'<p>'+esc(b.text)+'</p>').join('')+'</aside>';
}
