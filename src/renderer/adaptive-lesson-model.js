import { parse, value, grade, checkAnswer } from './math.js';

// Independently authored finite review fixtures. No private course documents.
// Reserved delayed items are never used as worked examples.
const RULE_DIST = { text: 'Multiplying a sum by -1 changes every term’s sign. Keep the whole expression grouped until you distribute.', math: '-(a+b)=-a-b', example: ['-(2x-7)', '=-2x+7'] };
const RULE_QUOT = { text: 'For differentiable numerator u and denominator v, use the quotient rule where v is nonzero. Subtract the entire product uv′.', math: '\\left(\\frac{u}{v}\\right)^{\\prime}=\\frac{u^{\\prime}v-uv^{\\prime}}{v^2}', example: ['g(x)=\\frac{2x+1}{x-4}', "g'(x)=\\frac{2(x-4)-(2x+1)}{(x-4)^2}", '=\\frac{-9}{(x-4)^2}'] };
function dist(id, a, b, opts = {}) {
  const expr = a + 'x' + (b < 0 ? '-' : '+') + Math.abs(b);
  const expanded = -a + 'x' + (b > 0 ? '-' : '+') + Math.abs(b);
  return { id, skill: 'F.dist', activity: 'solve', title: 'Negative distribution', prompt: 'Expand and simplify.', given: '-(' + expr + ')', answer: expanded, cat: 'negative', rule: RULE_DIST, explanation: 'Multiply each term inside the parentheses by -1.', steps: ['-(' + expr + ')', '=(-1)\\cdot ' + a + 'x+(-1)\\cdot(' + b + ')', '=' + expanded], ...opts };
}
function quot(id, a, b, c, opts = {}) {
  const numerator = -(a * c + b);
  const den = '(x-' + c + ')';
  const frac = (n, d) => '\\frac{' + n + '}{' + d + '}';
  return { id, skill: 'D.quot', activity: 'solve', title: 'Derivatives', prompt: 'Find the derivative. Enter only the expression for f′(x).', given: 'f(x)=' + frac(a + 'x+' + b, 'x-' + c) + ',\\quad x\\ne ' + c, answer: numerator + '/' + den + '^2', domainFactor: 'x-' + c, rule: RULE_QUOT, explanation: 'Differentiate numerator and denominator, apply the quotient rule, then distribute the minus to every term. The derivative has the same excluded point.', steps: ["u'=" + a + ",\\quad v'=1", "f'(x)=" + frac(a + den + '-(' + a + 'x+' + b + ')', den + '^2'), '=' + frac(a + 'x-' + a*c + '-' + a + 'x-' + b, den + '^2'), '=' + frac(numerator, den + '^2') + ',\\quad x\\ne ' + c], ...opts };
}
const items = [
  dist('dist-guided', 3, 4, { support: 2 }),
  dist('dist-rule', 5, -2, { support: 1 }),
  dist('dist-independent', 7, 6),
  { id: 'dist-recall', skill: 'F.dist', activity: 'recall', title: 'Recall', prompt: 'Recall the general negative-distribution identity. Write the right-hand side without parentheses.', given: '-(a+b)', answer: '-a-b', cat: 'negative', explanation: RULE_DIST.text, steps: ['-(a+b)=-a-b'] },
  { id: 'quot-method', skill: 'D.quot', activity: 'method', title: 'Choose a method', prompt: 'Which differentiation rule directly applies to this expression as written?', given: 'f(x)=\\frac{7x+2}{x-6},\\quad x\\ne6', answer: 'quotient', options: [['sum', 'Sum rule'], ['product', 'Product rule'], ['quotient', 'Quotient rule'], ['power', 'Power rule']], explanation: 'The expression is a quotient of two differentiable functions, with a nonzero denominator. The quotient rule directly applies; equivalent rewrites can use other methods.', steps: [RULE_QUOT.math] },
  { id: 'quot-recall', skill: 'D.quot', activity: 'recall', title: 'Recall', prompt: 'Recall the quotient rule using a and b for the numerator and denominator, and x and y for their derivatives. Enter the derivative in these symbols.', given: "u=a,\\ v=b,\\ u'=x,\\ v'=y,\\ b\\ne0", answer: '(xb-ay)/b^2', domainFactor: 'b', explanation: 'The numerator is derivative of the numerator times denominator, minus numerator times derivative of denominator. The denominator is squared.', steps: [RULE_QUOT.math, '\\frac{xb-ay}{b^2}'] },
  quot('quot-guided', 3, 2, 4, { support: 2 }),
  quot('quot-independent', 5, 3, 2),
  dist('probe-dist', 4, -9, { activity: 'diagnostic', title: 'Check a prerequisite', rule: undefined }),
  { id: 'probe-sign', skill: 'F.sign', activity: 'diagnostic', title: 'Check a prerequisite', prompt: 'Evaluate the product of two negative numbers.', given: '(-1)(-8)', answer: '8', cat: 'sign', explanation: 'The product of two negative numbers is positive.', steps: ['(-1)(-8)=8'] },
  dist('repair-dist', 6, 8, { support: 2, title: 'Repair: negative distribution' }),
  { id: 'probe-quot', skill: 'D.quot', activity: 'diagnostic', title: 'Check the quotient rule', prompt: 'The derivative values are given. Write the numerator of the quotient-rule expression, before or after simplification.', given: "u=2x+9,\\ v=x-6,\\ u'=2,\\ v'=1", answer: '-21', expressionOnly: true, explanation: 'The numerator must be u′v minus uv′. Subtract the whole second product.', steps: ["u'v-uv'", '=2(x-6)-(2x+9)', '=-21'] },
  quot('repair-quot', 2, 11, 3, { support: 1, title: 'Repair: quotient rule' }),
  quot('quot-return', 4, 7, 3, { title: 'Try a new derivative' }),
  dist('dist-delay', 9, -4, { delayed: true, title: 'Delayed review' }),
  quot('quot-delay', 6, 5, 4, { delayed: true, title: 'Delayed review' }),
];
export const LESSON_ITEMS = Object.freeze(Object.fromEntries(items.map(item => [item.id, Object.freeze(item)])));
const START = { guided: ['dist-guided','dist-rule','dist-independent','dist-recall','quot-method','quot-recall','quot-guided','quot-independent'], independent: ['dist-recall','dist-independent','quot-method','quot-recall','quot-independent'] };
export const REVIEW_DELAY = 10 * 60 * 1000;
const DELAYED = ['dist-delay','quot-delay'];

function astText(n) {
  if (n.k === 'num' || n.k === 'var') return n.v;
  if (n.k === 'group') return '('+astText(n.a)+')';
  if (n.k === 'neg' || n.k === 'plus') return '('+(n.k === 'neg' ? '-' : '+')+astText(n.a)+')';
  if (n.k === 'abs' || n.k === 'sqrt') return n.k+'('+astText(n.a)+')';
  return '('+astText(n.a)+n.k+astText(n.b)+')';
}
function hasVar(n) { return n.k === 'var' || !!(n.a && hasVar(n.a)) || !!(n.b && hasVar(n.b)); }
function integer(n) {
  if (hasVar(n)) return null;
  try {
    const {n: p, d} = value(astText(n));
    const a = p.values().next().value ?? 0n, b = d.values().next().value;
    if (b && a % b === 0n && a / b >= -10n && a / b <= 10n) return Number(a/b);
  } catch {}
  return null;
}
function polynomial(n) {
  if (n.k === 'num' || n.k === 'var') return true;
  if (['neg','plus','group'].includes(n.k)) return polynomial(n.a);
  if (['+','-','*'].includes(n.k)) return polynomial(n.a) && polynomial(n.b);
  if (n.k === '/') return polynomial(n.a) && !hasVar(n.b);
  if (n.k === '^') { const k = integer(n.b); return k !== null && k >= 0 && polynomial(n.a); }
  return !hasVar(n);
}
function proportional(a,b) {
  if (!a.size || a.size !== b.size) return false;
  const [key, av] = a.entries().next().value, bv = b.get(key);
  if (!bv) return false;
  return [...a].every(([k,v]) => b.has(k) && v*bv === b.get(k)*av);
}
function safeDivisor(n, factor) {
  if (!polynomial(n)) return false;
  try {
    const p = value(astText(n));
    if (!p.n.size) return false;
    if (p.n.size === 1 && [...p.n.keys()][0].split(',').every(x => x === '0')) return true;
    if (!factor) return false;
    for (let k=1; k<=10; k++) if (proportional(p.n, value('('+factor+')^'+k).n)) return true;
  } catch {}
  return false;
}
// Only grade forms for which this small checker can guarantee no additional domain holes.
function safeDomain(n, factor) {
  if (n.a && !safeDomain(n.a, factor) || n.b && !safeDomain(n.b, factor)) return false;
  if (n.k === '/') return safeDivisor(n.b, factor);
  if (n.k === '^') { const k = integer(n.b); return k !== null && (k >= 0 || safeDivisor(n.a, factor)); }
  if (n.k === 'sqrt' || n.k === 'abs') return !hasVar(n.a);
  return true;
}
export function gradeLesson(id, raw) {
  const q = LESSON_ITEMS[id];
  if (!q) throw Error('Unknown lesson item.');
  if (typeof raw !== 'string' || !raw.trim()) return { valid: false, error: 'Enter an answer before checking.' };
  if(raw.length>1000)return {valid:false,error:'Shorten the answer before checking.'};
  if (q.options) return q.options.some(([key]) => key === raw) ? {valid:true,correct:raw===q.answer} : {valid:false,error:'Choose an answer.'};
  let ast;
  try { ast = parse(raw); } catch (e) { return { valid:false, error: e.message + ' You can also use Self-check.' }; }
  if (!safeDomain(ast, q.domainFactor)) return { valid:false, error: 'This form may introduce extra domain restrictions or is not supported. Use an expanded expression or a fraction with the original denominator, or Self-check.' };
  const result = q.domainFactor || q.expressionOnly ? grade(raw, q) : checkAnswer(raw, q);
  if (!result.valid || result.form === false) return { valid:false, error:result.error + ' You can also use Self-check.' };
  return { valid:true, correct:result.correct };
}
function active(s) { return LESSON_ITEMS[s.queue[s.index]]; }
function supportDefault(s) { return active(s)?.support || 0; }
export function newLesson(mode) {
  if (!Object.hasOwn(START, mode)) throw Error('Unknown lesson mode.');
  const s = { version:1, lesson:'distribution-quotient-v1', mode, queue:[...START[mode]], index:0, phase:'question', visible:0, maxSupport:0, draft:'', observations:[], repairDist:false, repairQuot:false, dueAt:null };
  s.visible = s.maxSupport = supportDefault(s);
  return s;
}
export function validLesson(s) {
  if (!s || s.version!==1 || s.lesson!=='distribution-quotient-v1' || !Object.hasOwn(START,s.mode)) return false;
  if (!Array.isArray(s.queue) || !s.queue.length || s.queue.length>items.length || new Set(s.queue).size!==s.queue.length || !s.queue.every(id=>Object.hasOwn(LESSON_ITEMS,id))) return false;
  if (!['question','feedback','selfcheck','waiting','done'].includes(s.phase) || !Number.isInteger(s.index) || s.index<0 || s.index>s.queue.length) return false;
  const finished=['waiting','done'].includes(s.phase);
  if (finished !== (s.index===s.queue.length)) return false;
  if (![0,1,2].includes(s.visible) || ![0,1,2,3].includes(s.maxSupport) || s.maxSupport<s.visible || typeof s.draft!=='string' || s.draft.length>1000) return false;
  if (typeof s.repairDist!=='boolean'||typeof s.repairQuot!=='boolean'||(s.dueAt!==null&&(!Number.isSafeInteger(s.dueAt)||s.dueAt<0))) return false;
  if (s.phase==='waiting' && s.dueAt===null) return false;
  if (!Array.isArray(s.observations) || s.observations.length !== s.index + (s.phase==='feedback'?1:0)) return false;
  return s.observations.every((o,i)=>o&&o.itemId===s.queue[i]&&o.skill===LESSON_ITEMS[o.itemId].skill&&o.activity===LESSON_ITEMS[o.itemId].activity&&['correct','wrong','revealed','self-correct','self-practice'].includes(o.outcome)&&['automatic','manual','reveal'].includes(o.grading)&&[0,1,2,3].includes(o.maxSupport)&&typeof o.raw==='string'&&typeof o.fresh==='boolean'&&Number.isSafeInteger(o.at));
}
function requireDraft(draft){if(typeof draft!=='string'||draft.length>1000)throw Error('Shorten the answer before continuing.');}
export function setLessonSupport(s, level, draft='') {
  requireDraft(draft);
  if (s.phase!=='question' || !active(s)?.rule || ![0,1,2].includes(level)) throw Error('Support unavailable.');
  return {...s,visible:level,maxSupport:Math.max(s.maxSupport,level),draft};
}
function observe(s, raw, outcome, grading, now) {
  const q = active(s);
  if (!q || !Number.isSafeInteger(now)) throw Error('Invalid observation.');
  const maxSupport = grading==='automatic' ? s.maxSupport : 3;
  const o = { itemId:q.id, skill:q.skill, activity:q.activity, at:now, outcome, grading, raw, maxSupport, fresh:!s.observations.some(o=>o.itemId===q.id), delayed:!!q.delayed };
  return {...s,phase:'feedback',draft:raw,maxSupport,visible:0,observations:[...s.observations,o]};
}
export function submitLesson(s, raw, now=Date.now()) {
  if (s.phase!=='question') return {valid:false,error:'This attempt has already ended.'};
  const r = gradeLesson(active(s).id,raw);
  return r.valid ? {...r,state:observe(s,raw,r.correct?'correct':'wrong','automatic',now)} : r;
}
export function revealLesson(s, raw='', now=Date.now()) {
  requireDraft(raw);
  if (s.phase!=='question') throw Error('This attempt has already ended.');
  return observe(s,raw,'revealed','reveal',now);
}
export function openSelfCheck(s, raw) {
  requireDraft(raw);
  if (s.phase!=='question' || !raw.trim()) throw Error('Enter your answer before self-checking.');
  return {...s,phase:'selfcheck',draft:raw,visible:0,maxSupport:3};
}
export function finishSelfCheck(s, matches, now=Date.now()) {
  if (s.phase!=='selfcheck' || typeof matches!=='boolean') throw Error('Self-check unavailable.');
  return observe(s,s.draft,matches?'self-correct':'self-practice','manual',now);
}
export function independentEvidence(o) { return o.grading==='automatic' && o.outcome==='correct' && o.maxSupport===0 && o.fresh; }
export function advanceLesson(s, now=Date.now()) {
  if (s.phase!=='feedback') throw Error('Finish this attempt before continuing.');
  const q=active(s), o=s.observations.at(-1), queue=[...s.queue];
  const next={...s,queue,index:s.index+1,visible:0,maxSupport:0,draft:'',phase:'question'};
  const wrong=o.outcome==='wrong'||o.outcome==='self-practice';
  let inserted=[];
  // Bounded probes, not a diagnosis inferred from the final answer alone.
  if (!q.delayed && wrong && q.activity==='solve' && q.skill==='F.dist' && !s.repairDist && q.id!=='repair-dist') {
    next.repairDist=true; inserted=['probe-sign','repair-dist'];
  }
  if (!q.delayed && wrong && q.activity==='solve' && q.skill==='D.quot' && !s.repairQuot && q.id!=='quot-return' && q.id!=='repair-quot') {
    next.repairQuot=true; inserted=['probe-dist'];
  }
  if (q.id==='probe-dist') inserted=wrong?['probe-sign','repair-dist','quot-return']:['probe-quot'];
  if (q.id==='probe-quot') inserted=wrong?['repair-quot','quot-return']:['quot-return'];
  // If a related repair was already used, still return to a fresh parent item.
  inserted=inserted.filter(id=>!queue.includes(id));
  queue.splice(next.index,0,...inserted);
  if (next.index>=queue.length) {
    next.phase=q.delayed?'done':'waiting';
    if (!q.delayed) next.dueAt=now+REVIEW_DELAY;
  } else next.visible=next.maxSupport=supportDefault(next);
  return next;
}
export function startDelayed(s, now=Date.now()) {
  if (s.phase!=='waiting' || now<s.dueAt) throw Error('The review is not due yet.');
  return {...s,queue:[...s.queue,...DELAYED],phase:'question',visible:0,maxSupport:0,draft:''};
}
