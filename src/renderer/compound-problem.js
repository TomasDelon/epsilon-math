// Public whole-question exercise. Earlier guided and preview.9 definitions stay immutable.
import { PROBLEM } from './multipart-problem.js';
import { REASONING_PROBLEM } from './reasoning-problem.js';
import { SOLUTIONS,FACTS } from './multipart-solutions.js';
const number=(id,label)=>({id,label,type:'math',numeric:true});
const choice=(id,label,options)=>({id,label,type:'choice',options});
export const COMPOUND_PROBLEM=Object.freeze({
  id:'workshop-free-study-v1',version:1,recordVersion:3,
  provenance:{kind:'independently-authored',purpose:'public complete free-response function study'},
  title:PROBLEM.title,statement:PROBLEM.statement,givens:PROBLEM.givens,bounds:[2,12],facts:FACTS,
  parts:[
    {...REASONING_PROBLEM.parts[0]},
    {id:'signs',title:'Sign of the derivative',kind:'dynamic-sign-table',
      prompt:'Determine the sign of the derivative over the production interval and present a complete sign table.',
      skill:'D.sign',prerequisites:['D.power-sum','F.dist'],requires:['derivative'],provides:['signs'],fields:[],
      tableSpec:{domain:[2,12],points:['2','4','12'],pointSigns:['-','0','+'],intervalSigns:['-','+'],expression:'(3x^2-48)/x^2'},
      solution:SOLUTIONS.signs},
    {id:'variation',title:'Variation chart',kind:'dynamic-variation-table',
      prompt:'Construct the variation chart of the average cost over the production interval.',
      skill:'D.variation',prerequisites:['D.sign'],requires:['signs'],provides:['variation'],fields:[],
      tableSpec:{domain:[2,12],points:['2','4','12'],values:['35','29','45'],directions:['decreasing','increasing'],expression:'3x+48/x+5'},
      solution:SOLUTIONS.variation},
    {id:'optimum',title:'Optimal production',kind:'optimum',
      prompt:'Find the production quantity that minimizes average cost, and report the minimum average cost. State the units of both quantities.',
      skill:'D.optimization',prerequisites:['D.variation'],requires:['variation'],provides:['optimum'],
      fields:[number('quantity','Production quantity'),choice('quantityUnit','Production unit',[['items','Items'],['hundreds','Hundreds of items']]),number('cost','Minimum average cost'),choice('costUnit','Cost unit',[['eur-per-item','EUR per item'],['cent-per-item','Cents per item'],['eur-total','EUR total']])],
      quantitySpec:{quantity:'400',quantityUnit:'items',cost:'29',costUnit:'eur-per-item'},solution:SOLUTIONS.optimum},
    {...PROBLEM.parts[4],instruction:'Write your own explanation. Compare it with the worked correction and rubric after checking.',solution:SOLUTIONS.interpretation},
  ],
});


// Fresh public variants share the reviewed input contracts, not saved identities.
function variant({id,a,b,c,critical,lo,hi}){
 const M=String.raw,source=`${a}x+${b}/x+${c}`,answer=`(${a}x^2-${b})/x^2`;
 const cost=x=>a*x+b/x+c,values=[cost(lo),cost(critical),cost(hi)],quantity=critical*100;
 const derivative=M`C'(x)=\frac{${a}x^2-${b}}{x^2}`;
 const signs={title:'Established signs',table:'signs',bounds:[lo,hi],critical,signs:['−','0','+']};
 const chart={title:'Established variation',table:'variation',bounds:[lo,hi],critical,values,directions:['↘','↗']};
 const facts={derivative:{title:'Established derivative',math:derivative,domain:M`x\in[${lo},${hi}]`},signs,variation:chart,optimum:{title:'Established optimum',math:M`${quantity}\ \text{items},\qquad ${values[1]}\ \text{EUR/item}`}};
 const solution={
  derivative:{blocks:[{text:'Use the sum and power rules. The constant term has derivative zero.'},{math:M`C'(x)=${a}-${b}x^{-2}`},{math:derivative}]},
  signs:{blocks:[{text:'The denominator is positive on the given positive interval. Factor the numerator.'},{math:M`${a}x^2-${b}=${a}(x-${critical})(x+${critical})`},{text:`Only ${critical} is a zero inside [${lo},${hi}]. The derivative is negative before it and positive afterward.`},{table:'signs'}]},
  variation:{blocks:[{text:'Combine the derivative signs with the original function values.'},{math:M`C(${lo})=${values[0]},\qquad C(${critical})=${values[1]},\qquad C(${hi})=${values[2]}`},{table:'variation'},{text:`The minimum occurs at x=${critical}.`}]},
  optimum:{blocks:[{text:`The derivative changes from negative to positive at x=${critical}, giving the minimum over the whole interval.`},{math:M`${critical}\times100=${quantity}\ \text{items}`},{math:M`C(${critical})=${values[1]}\ \text{EUR per item}`},{text:'This is average cost per item, not total production cost.'}]},
  interpretation:{blocks:[{text:`The average cost falls as production rises from ${lo*100} to ${quantity} items, then rises up to ${hi*100} items. Its minimum is EUR ${values[1]} per item at ${quantity} items. The model describes this relationship; it does not by itself establish an economic cause.`}],rubric:[`Identifies the decrease up to ${quantity} items and increase afterward within the feasible interval.`,'Connects the change to the derivative signs or variation chart.','Distinguishes average cost per item from total cost and avoids an unsupported causal explanation.']},
 };
 return Object.freeze({...COMPOUND_PROBLEM,id,title:'Study of a cost function',bounds:[lo,hi],givens:M`C(x)=${a}x+\frac{${b}}{x}+${c},\qquad x\in[${lo},${hi}]`,facts,
  parts:COMPOUND_PROBLEM.parts.map(p=>({...p,solution:solution[p.id],
   ...(p.id==='derivative'?{task:{...p.task,source,answer,domain:{interval:[lo,hi]}}}:{}),
   ...(p.id==='signs'?{tableSpec:{domain:[lo,hi],points:[lo,critical,hi].map(String),pointSigns:['-','0','+'],intervalSigns:['-','+'],expression:answer}}:{}),
   ...(p.id==='variation'?{tableSpec:{domain:[lo,hi],points:[lo,critical,hi].map(String),values:values.map(String),directions:['decreasing','increasing'],expression:source}}:{}),
   ...(p.id==='optimum'?{quantitySpec:{quantity:String(quantity),quantityUnit:'items',cost:String(values[1]),costUnit:'eur-per-item'}}:{}),
  }))});
}
export const COMPOUND_PROBLEMS=Object.freeze([
 COMPOUND_PROBLEM,
 variant({id:'workshop-free-study-b-v1',a:2,b:50,c:4,critical:5,lo:1,hi:10}),
 variant({id:'workshop-free-study-c-v1',a:4,b:144,c:6,critical:6,lo:3,hi:12}),
]);
