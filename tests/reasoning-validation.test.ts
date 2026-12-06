// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeReasoning as grade} from '../src/renderer/reasoning/assessment.mjs';
import {inspectDomainDeclaration} from '../src/renderer/reasoning/domain-declarations.mjs';

// Independently authored public workshop data, not the private lab fixture.
const task=Object.freeze({
  kind:'derivative',source:'3x+48/x+5',answer:'(3x^2-48)/x^2',symbol:'C',
  domain:{interval:[2,12]},finalForm:'target-fraction',
  requiresReasoning:true,recommendDomainDeclaration:true
});
const m=(...lines)=>lines.map(value=>({kind:'math',value}));
const answer=m("C'(x)=3-48/x^2",'=(3x^2-48)/x^2');
const automatic=r=>{
  assert.equal(r.completion,'complete',JSON.stringify(r));
  assert.equal(r.final,'correct');assert.equal(r.canReveal,true);
  assert.equal(r.evaluation,'automatic');assert.equal(r.methodCertified,false);
  assert.equal(r.scope,'supported-rational-equalities');
};

test('ordinary freely written derivative completes without a prescribed derivative notation or domain declaration',()=>{
  const r=grade(answer,task);automatic(r);
  assert.equal(r.reasoning,'verified');assert.equal(r.evidence.verifiedTransformations,1);
  assert.equal(r.evidence.sourceLinkedDerivatives,0);
  assert.equal(r.declarationStatus,'missing');assert.equal(r.presentationReminders.length,1);
});
test('source-linked differentiation is additional evidence, not mandatory syntax',()=>{
  const r=grade(m(String.raw`C'(x)=\frac{d}{dx}(3x+48/x+5)`,'=3-48/x^2','=(3x^2-48)/x^2'),task);
  automatic(r);assert.equal(r.evidence.sourceLinkedDerivatives,1);
});
for(const final of ['=(3x^2-48)/x^2',String.raw`=\frac{-48+3x^{2}}{x^{2}}`,'=(3x^2+(-48))/x^2']){
  test('requested fraction accepts equivalent authored form '+final,()=>automatic(grade(m("C'(x)=3-48/x^2",final),task)));
}
for(const final of ['=3-48/x^2','=(6x^2-96)/(2x^2)','=(3*(x^2-16))/x^2','=(3x^2-40-8)/x^2']){
  test('equivalent unfinished form stays editable '+final,()=>{
    const r=grade(m("C'(x)=3-48/x^2",final),task);
    assert.equal(r.final,'unfinished');assert.equal(r.canReveal,false);
    assert.equal(r.evaluation,'pending');
  });
}
for(const expression of [
  '(3x^2-48)/x^2','(3x^2-48)/x^2*1','(3x^2-48)/x^2+0',
  '(3x^2-48)/x^2-0','((3x^2-48)/x^2)/1','((3x^2-48)/x^2)^1',
  '(3x^2-48)/x^2*(2/2)','((3x^2-48)/x^2)*(-1)*(-1)',
  '(-48+3x^2)/x^2'
]){
  test('identity padding or restatement is not new reasoning '+expression,()=>{
    const r=grade(m(expression,'=(3x^2-48)/x^2'),task);
    assert.equal(r.final,'correct',JSON.stringify(r));
    assert.equal(r.reasoning,'result-only');assert.equal(r.evidence.verifiedTransformations,0);
    assert.equal(r.completion,'unfinished');assert.equal(r.canReveal,false);
  });
}
test('unrelated arithmetic and restating the given function do not replace the calculation',()=>{
  for(const first of ['1+1=2','C(x)=3x+48/x+5']){
    const r=grade(m(first,'(3x^2-48)/x^2'),task);
    assert.equal(r.final,'correct');assert.equal(r.evidence.verifiedTransformations,0);
    assert.equal(r.canReveal,false);
  }
  assert.equal(grade(m('C(x)=3x+48/x+5'),task).canReveal,false);
});
test('a false early step remains wrong despite the correct final answer',()=>{
  const r=grade(m("C'(x)=3+48/x^2",'=(3x^2-48)/x^2'),task);
  assert.equal(r.final,'correct');assert.equal(r.reasoning,'invalid');
  assert.equal(r.completion,'incorrect');assert.equal(r.evaluation,'automatic');
  assert.equal(r.canReveal,true);assert.equal(r.firstIssue,0);
});
test('a new cancelled denominator hole remains visible in raw MathJSON',()=>{
  const r=grade(m('(3-48/x^2)*(x-4)/(x-4)','=(3x^2-48)/x^2'),task);
  assert.equal(r.rows[0].status,'domain');
  assert.match(JSON.stringify(r.rows[0].mathJSON),/Divide/);
  assert.equal(r.completion,'incorrect');assert.equal(r.canReveal,true);
});
for(const declaration of [String.raw`x\in[2,12]`,String.raw`\text{Let }x\in\left\lbrack2,12\right\rbrack.`,'2<=x<=12']){
  test('optional supported domain declaration '+declaration,()=>{
    const latex=declaration==='2<=x<=12'?String.raw`2\le x\le12`:declaration;
    const r=grade([...m(latex),...answer],task);automatic(r);
    assert.equal(r.declarationStatus,'stated');assert.equal(r.presentationReminders.length,0);
  });
}
test('a learner cannot narrow the authored domain or append a hidden claim',()=>{
  const r=grade([...m(String.raw`x\in[3,12]`),...answer],task);
  assert.equal(r.final,'correct');assert.equal(r.rows[0].status,'unknown');
  assert.equal(r.canReveal,false);assert.equal(r.evaluation,'review');
  assert.equal(inspectDomainDeclaration(String.raw`x\in[2,12],x=4`,task.domain),null);
});
for(const row of ['',String.raw`\frac{1}{}`,String.raw`3-\placeholder{}`,'=3-48/x^2']){
  test('blank or incomplete input reveals nothing '+row,()=>{
    const r=grade(m(row),task);assert.equal(r.canReveal,false);assert.notEqual(r.evaluation,'automatic');
  });
}
test('unknown prose or operations preserve checked neighbours but do not disclose or issue a global automatic grade',()=>{
  for(const row of [{kind:'text',value:'Using a rule.'},{kind:'math',value:String.raw`\sin(x)`},{kind:'math',value:String.raw`\text{because }3`}]){
    const r=grade([row,...answer],task);
    assert.equal(r.final,'correct');assert.equal(r.canReveal,false);
    assert.equal(r.evaluation,'review');assert.equal(r.reasoning,'unverified');
  }
});
test('bounded input and malformed row shapes fail closed',()=>{
  for(const rows of [null,[null],m('x'.repeat(1001)),Array.from({length:25},()=>({kind:'math',value:'3'})),[{kind:'alien',value:'3'}]]){
    const r=grade(rows,task);assert.equal(r.canReveal,false);assert.notEqual(r.evaluation,'automatic');
  }
});
test('malformed or inconsistent author targets cannot crash or misgrade the learner',()=>{
  for(const change of [
    {answer:'(4x^2-48)/x^2'},{answer:'sin(x)'},{source:'x/0'},
    {domain:{interval:[2.5,12]}},{domain:{interval:[12,2]}},
    {domain:{interval:[0,12]}},{domain:{interval:[2,12],exclude:[4]}},
    {finalForm:'unrecognized'}
  ]){
    const r=grade(answer,{...task,...change});
    assert.equal(r.final,'unknown');assert.equal(r.completion,'unverified');
    assert.equal(r.authorIssue,true);assert.equal(r.canReveal,false);
  }
});
test('equivalent forms remain accepted when the task does not request a particular form or calculation',()=>{
  automatic(grade(m('3-48/x^2'),{...task,finalForm:undefined,requiresReasoning:false}));
});
test('expansion uses the same exact core and refuses mismatched reference answers',()=>{
  const expand={kind:'expand',source:'-4(x-5)',answer:'-4x+20',domain:{exclude:[]},requiresReasoning:true};
  automatic(grade(m('-4(x-5)=-4x+20'),expand));
  assert.equal(grade(m('-4x+19'),{...expand,answer:'-4x+19'}).authorIssue,true);
});
test('assessment is deterministic and JSON safe for storage replay',()=>{
  const a=grade(answer,task),serialized=JSON.stringify(a);
  assert.deepEqual(JSON.parse(serialized),a);
  assert.equal(JSON.stringify(grade(JSON.parse(JSON.stringify(answer)),task)),serialized);
  assert.equal(a.methodCertified,false);
});

const equation={kind:'solve',equation:{left:'x^2-7x+10',right:'0'},solutions:[2,5],
  domain:{exclude:[]},requiresReasoning:true};
const solutions=String.raw`S=\{2,5\}`;
test('complete finite solution sets and equivalence statements reuse the lab equation checker',()=>{
  const r=grade(m('(x-2)(x-5)=0',solutions),equation);
  assert.equal(r.final,'correct');assert.equal(r.completion,'complete');
  assert.equal(r.scope,'finite-rational-solution-sets');assert.equal(r.evaluation,'automatic');
  const joined=grade(m(String.raw`x^2-7x+10=0\iff(x-2)(x-5)=0\iff x=2\lor x=5`),equation);
  assert.equal(joined.completion,'complete');
});
test('lost and spurious roots are not erased by a correct final set',()=>{
  const r=grade(m(String.raw`\frac{(x-2)(x-5)}{x-2}=0`,solutions),equation);
  assert.equal(r.final,'correct');assert.equal(r.reasoning,'invalid');
  assert.equal(r.completion,'incorrect');
  const linear={kind:'solve',equation:{left:'x-2',right:'0'},solutions:[2],domain:{exclude:[]}};
  assert.equal(grade(m('x(x-2)=0','x=2'),linear).completion,'incorrect');
});
test('original rational-equation exclusions survive cancellation',()=>{
  const rational={kind:'solve',equation:{left:'(x^2-4)/(x-2)',right:'0'},solutions:[-2],domain:{exclude:[2]}};
  assert.equal(grade(m('x+2=0','x=-2'),rational).completion,'complete');
  assert.equal(grade(m(String.raw`S=\{-2,2\}`),rational).final,'incorrect');
});
test('equation solutions without a required method remain unfinished, and implications require review',()=>{
  assert.equal(grade(m(solutions),equation).canReveal,false);
  const implication=grade(m(String.raw`x^2-7x+10=0\implies x=2\lor x=5`,solutions),equation);
  assert.equal(implication.evaluation,'review');assert.equal(implication.canReveal,false);
});
test('unsupported equation contracts, irrational roots and mismatched authored sets are unverified',()=>{
  for(const change of [{solutions:[2,6]},{equation:{left:'x^2-3',right:'0'},solutions:undefined},{domain:{interval:[1.5,8]}}]){
    const r=grade(m(solutions),{...equation,...change});
    assert.equal(r.final,'unknown');assert.equal(r.canReveal,false);
  }
});
