// Independently authored public practice papers. These are not official exam papers.
import {COMPOUND_PROBLEMS} from './compound-problem.js';
import {SCIENCES_PO_EXAM_PAPERS} from './sciences-po-papers.js';
// The old registry stays readable and replayable. New learner choices are
// restricted to the approved examination scope.
export const EXAM_ACTIVE_PAPERS=SCIENCES_PO_EXAM_PAPERS;
const M=String.raw;
const reasoning=(id,title,prompt,task,blocks)=>({id,title,prompt,kind:'reasoning',fields:[],skill:'exam.'+id,prerequisites:[],requires:[],provides:[],task,solution:{blocks}});
const foundations={
 id:'exam-foundations-a-v1',contentVersion:1,title:'Practice exam: algebra and equations',
 statement:'Write your reasoning for each question. You may move between questions and revise your answers before final submission. Corrections are shown only after submission.',
 givens:M`x\in\mathbb{R}`,bounds:null,facts:{},suggestedMinutes:45,
 parts:[
  reasoning('expansion','Algebraic expansion','Expand and simplify the following expression.',
   {kind:'expand',source:'-3(2x-5)+2(x+4)',answer:'-4x+23',domain:{exclude:[]},requiresReasoning:true},[
    {text:'Distribute each multiplier, retaining the signs of both products.'},
    {math:M`A(x)=-6x+15+2x+8`},{math:M`A(x)=-4x+23`},
   ]),
  reasoning('quadratic-equation','Quadratic equation','Solve the following equation over the real numbers. Give the complete solution set.',
   {kind:'solve',equation:{left:'x^2-7x+12',right:'0'},solutions:[3,4],domain:{exclude:[]},requiresReasoning:true},[
    {text:'Factor the quadratic and apply the zero-product property.'},
    {math:M`x^2-7x+12=(x-3)(x-4)`},{math:M`(x-3)(x-4)=0\iff x=3\lor x=4`},{math:M`S=\{3,4\}`},
   ]),
  reasoning('rational-equation','Rational equation','Solve the following rational equation. State the domain restriction and give the complete solution set.',
   {kind:'solve',equation:{left:'(x^2-9)/(x-3)',right:'0'},solutions:[-3],domain:{exclude:[3]},requiresReasoning:true,recommendDomainDeclaration:true},[
    {text:'The denominator requires x≠3. A quotient is zero exactly when its numerator is zero and its denominator is nonzero.'},
    {math:M`x^2-9=(x-3)(x+3)`},{math:M`x=-3\quad\text{or}\quad x=3`},
    {text:'Discard x=3 because the original expression is undefined there.'},{math:M`S=\{-3\}`},
   ]),
  {id:'sign-explanation',title:'Explain a sign result',kind:'written',skill:'exam.sign-explanation',prerequisites:[],requires:[],provides:[],
   prompt:'Explain why the polynomial x²−7x+12 is positive outside its two roots and negative between them.',
   fields:[{id:'explanation',label:'Your explanation',type:'text'}],solution:{blocks:[
    {text:'The factorization is (x−3)(x−4). For x<3 both factors are negative, so their product is positive. For 3<x<4 the factors have opposite signs, so the product is negative. For x>4 both factors are positive, so their product is positive. At x=3 and x=4 the value is zero.'}
   ],rubric:['Explains the signs of both linear factors on all three intervals.','Uses the sign rule for a product and distinguishes the roots from the open intervals.','Gives a mathematical justification, not only the final sign pattern.']}},
 ],
};
foundations.parts[0].promptMath=M`A(x)=-3(2x-5)+2(x+4)`;
foundations.parts[1].promptMath=M`x^2-7x+12=0`;
foundations.parts[2].promptMath=M`\frac{x^2-9}{x-3}=0`;
const finalExpression=(id,title,prompt,promptMath,label,answer,blocks,numeric=false)=>({id,title,prompt,promptMath,kind:'expressions',skill:'exam.'+id,prerequisites:[],requires:[],provides:[],fields:[{id:'answer',label,type:'math',numeric}],solution:{expected:{answer},blocks}});
foundations.parts.unshift(finalExpression('arithmetic-sum','Arithmetic sequence','Calculate the sum of the first 18 terms of this sequence.',M`u_n=7+4(n-1),\qquad n\geq1`,'Sum of the first 18 terms','738',[
 {text:'The first term is 7 and the common difference d is 4.'},{math:M`u_{18}=7+17\times4=75`},{math:M`S_{18}=\frac{18(7+75)}{2}=738`}
],true));
foundations.parts.splice(4,0,
 finalExpression('tangent','Tangent equation','Find the equation of the tangent to the graph at the indicated abscissa.',M`f(x)=x^2+1,\qquad x_0=2`,'y =','4x-3',[
  {math:M`f'(x)=2x,\qquad f'(2)=4,\qquad f(2)=5`},{text:'Use the tangent formula with the value and derivative at x=2.'},{math:M`y=4(x-2)+5=4x-3`}
 ]),
 finalExpression('partial-derivative','Partial derivative','Calculate the partial derivative of F with respect to x.',M`F(x,y)=3x^2+2xy-y^2`,'∂F/∂x =','6x+2y',[
  {text:'Treat y as constant while differentiating with respect to x.'},{math:M`\frac{\partial F}{\partial x}(x,y)=6x+2y`}
 ])
);
// Version 1 remains readable. New attempts use free writing for the three
// methods outside the lab's bounded step checker, with separate final checks.
const foundationsV1=structuredClone(foundations);
const finalContracts={
 'arithmetic-sum':{answer:'738',variables:[],finalLabels:['S_{18}','S18','S']},
 tangent:{answer:'4x-3',variables:['x'],finalLabels:['y','T(x)']},
 'partial-derivative':{answer:'6x+2y',variables:['x','y'],finalLabels:[M`\frac{\partial F}{\partial x}`,M`\frac{\partial F}{\partial x}(x,y)`,M`\partial_x F`,M`F_x`,M`F_x(x,y)`]},
};
foundations.contentVersion=2;
foundations.parts=foundations.parts.map(part=>finalContracts[part.id]?{
 ...part,kind:'reasoning',fields:[],task:{kind:'final-expression',...finalContracts[part.id],requiresReasoning:true},
}:part);
export const EXAM_LEGACY_PAPERS=Object.freeze([foundationsV1]);
export const EXAM_PAPERS=Object.freeze([
 ...COMPOUND_PROBLEMS.map((problem,index)=>({...problem,id:'exam-functions-'+String.fromCharCode(97+index)+'-v1',contentVersion:1,title:'Practice exam: function study '+String.fromCharCode(65+index),suggestedMinutes:35,sourceProblem:problem.id})),
 foundations,
]);
