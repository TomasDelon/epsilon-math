// Public whole-question variant. Original guided attempts retain their own problem ID.
import { SOLUTIONS } from './multipart-solutions.js';
const M=String.raw;
export const REASONING_PROBLEM=Object.freeze({
  id:'workshop-free-response-v1',version:1,recordVersion:2,
  provenance:{kind:'independently-authored',purpose:'public whole-question reasoning review'},
  title:'Study of a cost function',
  statement:'A workshop estimates its average cost per item, in euros, with the following model. The variable x represents production in hundreds of items. Production is restricted to the indicated interval.',
  givens:M`C(x)=3x+\frac{48}{x}+5,\qquad x\in[2,12]`,
  bounds:[2,12],
  parts:[{
    id:'derivative',title:'Derivative',kind:'reasoning',
    prompt:'Calculate the derivative of C over the production interval. Give the final answer as a single fraction with an expanded numerator and denominator x². Write your reasoning.',
    skill:'D.power-sum',prerequisites:['F.sign','F.dist'],requires:[],provides:['derivative'],
    fields:[],
    task:{kind:'derivative',source:'3x+48/x+5',answer:'(3x^2-48)/x^2',symbol:'C',domain:{interval:[2,12]},finalForm:'target-fraction',requiresReasoning:true,recommendDomainDeclaration:true},
    solution:SOLUTIONS.derivative,
  }],
});
