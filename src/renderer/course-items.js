// Small independently authored public review slice, not an import of the private course.
import { dist, quot, signPractice } from './adaptive-lesson-model.js';
import { STAGE4_SKILLS, STAGE4_ITEMS, STAGE4_RECALL_TOPICS } from './curriculum-stage4.js';
import { STAGE5_SKILLS, STAGE5_ITEMS, STAGE5_RECALL_TOPICS } from './curriculum-stage5.js';

export const COURSE_SKILLS = Object.freeze([
  { id:'F.sign', name:'Signs & opposites', icon:'±', family:'Foundations', prerequisites:[], priority:3 },
  { id:'F.dist', name:'Negative distribution', icon:'−( )', family:'Foundations', prerequisites:['F.sign'], priority:2 },
  { id:'D.quot', name:'Quotient rule', icon:'f′', family:'Differentiation', prerequisites:['F.dist'], priority:1 },
  ...STAGE4_SKILLS,
  ...STAGE5_SKILLS,
].map(Object.freeze));
// Only the edges represented by this review slice; the complete course has additional prerequisites.
export const SKILL_MAP = Object.freeze(Object.fromEntries(COURSE_SKILLS.map(k=>[k.id,k])));
const diagnostic = { activity:'diagnostic', placement:true, title:'Diagnostic', rule:undefined };
const delayed = { delayed:true, title:'Mixed review' };
const recall = (id, skill, topic, given, answer, explanation, steps, opts={}) =>
  ({id,skill,activity:'recall',topic,title:'Recall',given,prompt:'Recall the rule. Enter the missing expression.',answer,expressionOnly:true,explanation,steps,...opts});
const condition = (id, given, prompt, options, answer) =>
  recall(id,'D.quot','quotient-condition',given,answer,
    'The quotient rule applies where both functions are differentiable and the denominator is nonzero.',
    ['v(x)\\ne0'],{prompt,options});
const ruleChoice = (id,given) => ({
  id,skill:'D.quot',activity:'method',title:'Choose a method',given,
  prompt:'Which differentiation rule directly applies as written?',
  options:[['sum','Sum rule'],['power','Power rule'],['product','Product rule'],['quotient','Quotient rule']],answer:'quotient',
  explanation:'The expression is a quotient. Its derivative can be found with the quotient rule, where the denominator is nonzero.',
  steps:['\\left(\\frac{u}{v}\\right)^{\\prime}=\\frac{u^{\\prime}v-uv^{\\prime}}{v^2}']
});
const items = [
  {...signPractice('sp-sign-d1',-13),...diagnostic},
  {...signPractice('sp-sign-d2',-19),...diagnostic},
  dist('sp-dist-d1',12,-5,diagnostic), dist('sp-dist-d2',14,3,diagnostic),
  quot('sp-quot-d1',7,4,3,diagnostic), quot('sp-quot-d2',5,9,4,diagnostic),
  ...[-23,-16,-27,-14,-21,-28].map((n,i)=>signPractice('sp-sign-p'+(i+1),n)),
  dist('sp-dist-p1',12,7), dist('sp-dist-p2',6,-11), dist('sp-dist-p3',13,8),
  dist('sp-dist-p4',15,-6), dist('sp-dist-p5',16,9), dist('sp-dist-p6',18,-7),
  quot('sp-quot-p1',4,9,2), quot('sp-quot-p2',7,3,5), quot('sp-quot-p3',5,8,3),
  quot('sp-quot-p4',8,7,4), quot('sp-quot-p5',6,11,2), quot('sp-quot-p6',9,4,5),
  recall('sp-sign-r1','F.sign','negative-product','a,b>0,\\quad (-a)(-b)=\\;?','ab','Two negative factors give a positive product.',['(-a)(-b)=ab']),
  recall('sp-sign-r2','F.sign','negative-product','x,y>0,\\quad (-x)(-y)=\\;?','xy','Multiply the magnitudes and retain a positive sign.',['(-x)(-y)=xy']),
  recall('sp-sign-r3','F.sign','negative-product','a,c>0,\\quad (-a)(-c)=\\;?','ac','The product of two negative numbers is positive.',['(-a)(-c)=ac']),
  recall('sp-dist-r1','F.dist','negative-distribution','-(b+c)=\\;?','-b-c','The minus sign multiplies every term in the parentheses.',['-(b+c)=-b-c']),
  recall('sp-dist-r2','F.dist','negative-distribution','-(x-y)=\\;?','-x+y','Distribute -1 to both terms, including the negative one.',['-(x-y)=-x+y']),
  recall('sp-dist-r3','F.dist','negative-distribution','-(a+c)=\\;?','-a-c','Both terms change sign.',['-(a+c)=-a-c']),
  recall('sp-quot-r1','D.quot','quotient-formula',"u=b,\\ v=c,\\ u'=x,\\ v'=y,\\ c\\ne0",'(xc-by)/c^2','Multiply the derivative of the numerator by the denominator, subtract the other product and divide by the squared denominator.',['\\frac{xc-by}{c^2}'],{domainFactor:'c',prompt:'Write the derivative of u/v using the given symbols.'}),
  recall('sp-quot-r2','D.quot','quotient-formula',"u=x,\\ v=y,\\ u'=a,\\ v'=b,\\ y\\ne0",'(ay-xb)/y^2','Keep the subtraction order and square the denominator.',['\\frac{ay-xb}{y^2}'],{domainFactor:'y',prompt:'Write the derivative of u/v using the given symbols.'}),
  recall('sp-quot-r3','D.quot','quotient-formula',"u=a,\\ v=c,\\ u'=x,\\ v'=z,\\ c\\ne0",'(xc-az)/c^2','Apply the quotient rule to the given symbols.',['\\frac{xc-az}{c^2}'],{domainFactor:'c',prompt:'Write the derivative of u/v using the given symbols.'}),
  condition('sp-quot-c1','u(x),\\ v(x)\\text{ differentiable}','What additional condition is needed at x to apply the quotient rule?', [['zero','The denominator equals zero'],['positive','The denominator must be positive'],['nonzero','The denominator is nonzero']], 'nonzero'),
  condition('sp-quot-c2','f(x)=\\frac{u(x)}{v(x)}','Assuming both functions are differentiable, which statement about the denominator is necessary?', [['nonzero','It cannot equal zero'],['constant','It must be constant'],['negative','It must be negative']], 'nonzero'),
  condition('sp-quot-c3','u,v\\text{ differentiable at }a','Which value of v(a) prevents using the quotient rule at a?', [['negative','−2'],['zero','0'],['positive','3']], 'zero'),
  ruleChoice('sp-quot-m1','f(x)=\\frac{8x+1}{x-7},\\quad x\\ne7'),
  ruleChoice('sp-quot-m2','f(x)=\\frac{2x+13}{x-5},\\quad x\\ne5'),
  {...signPractice('sp-sign-l1',-17),...delayed},
  {...signPractice('sp-sign-l2',-29),...delayed},
  dist('sp-dist-l1',19,6,delayed),dist('sp-dist-l2',17,-8,delayed),
  quot('sp-quot-l1',3,13,7,delayed),quot('sp-quot-l2',8,11,5,delayed),
];
// Conditions use their own question-specific conclusion instead of a misleading generic equation.
items.find(q=>q.id==='sp-quot-c3').steps=['v(a)=0\\quad\\text{is excluded}'];
export const COURSE_ITEMS=Object.freeze(Object.fromEntries([...items,...STAGE4_ITEMS,...STAGE5_ITEMS].map(q=>[q.id,Object.freeze(q)])));
export const RECALL_TOPICS=Object.freeze([
  {id:'negative-product',skill:'F.sign'},
  {id:'negative-distribution',skill:'F.dist'},
  {id:'quotient-formula',skill:'D.quot'},
  {id:'quotient-condition',skill:'D.quot'},
  ...STAGE4_RECALL_TOPICS,
  ...STAGE5_RECALL_TOPICS,
].map(Object.freeze));
