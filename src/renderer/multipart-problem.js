// Independently authored public exercise. No private course documents.
const M=String.raw;
const math=(id,label,options={})=>({id,label,type:'math',...options});
const number=(id,label)=>math(id,label,{numeric:true});
const choice=(id,label,options)=>({id,label,type:'choice',options});
const signs=[['negative','−'],['zero','0'],['positive','+']];
const directions=[['down','↘ Decreasing'],['flat','→ Constant'],['up','↗ Increasing']];
export const PROBLEM=Object.freeze({
  id:'workshop-average-cost-v1',version:1,
  provenance:{kind:'independently-authored',purpose:'public multipart review fixture'},
  title:'Study of a cost function',
  statement:'A workshop estimates its average cost per item, in euros, with the following model. The variable x represents production in hundreds of items. Production is restricted to the indicated interval.',
  givens:M`C(x)=3x+\frac{48}{x}+5,\qquad x\in[2,12]`,
  bounds:[2,12],
  parts:[
    {id:'derivative',title:'Derivative',prompt:'Show that the derivative has the following form.',promptMath:M`C'(x)=\frac{3x^2-48}{x^2}`,
      instruction:'Differentiate each term, then enter the resulting derivative. The final formula is given, but the intermediate calculations are not.',
      kind:'expressions',skill:'D.power-sum',prerequisites:['F.sign','F.dist'],requires:[],provides:['derivative'],
      fields:[math('linear','Derivative of 3x'),math('reciprocal','Derivative of 48/x'),math('constant','Derivative of 5'),math('derivative','C′(x)')]},
    {id:'signs',title:'Sign of the derivative',prompt:'Determine the sign of the derivative over the production interval.',
      instruction:'Factor the numerator and complete the sign table, including the zero inside the interval.',
      kind:'sign-table',skill:'D.sign',prerequisites:['D.power-sum','F.dist'],requires:['derivative'],provides:['signs'],
      fields:[math('factor','Factored numerator'),number('zero','Critical point'),choice('left','Sign before the critical point',signs),choice('at','Sign at the critical point',signs),choice('right','Sign after the critical point',signs)]},
    {id:'variation',title:'Variation chart',prompt:'Construct the variation chart of the average cost.',
      instruction:'Use the established sign of the derivative. Calculate the cost at both endpoints and the critical point, and choose the direction on each interval.',
      kind:'variation-table',skill:'D.variation',prerequisites:['D.sign'],requires:['signs'],provides:['variation'],
      fields:[number('start','Cost at the left endpoint'),choice('first','Direction on the first interval',directions),number('minimum','Cost at the critical point'),choice('second','Direction on the second interval',directions),number('end','Cost at the right endpoint')]},
    {id:'optimum',title:'Optimal production',prompt:'Find the production quantity that minimizes average cost, and report the minimum average cost.',
      instruction:'Give the actual number of items, not the scaled variable x. Select the corresponding units.',
      kind:'quantities',skill:'D.optimization',prerequisites:['D.variation'],requires:['variation'],provides:['optimum'],
      fields:[number('quantity','Production quantity'),choice('quantityUnit','Production unit',[['items','Items'],['hundreds','Hundreds of items']]),number('cost','Minimum average cost'),choice('costUnit','Cost unit',[['eur-per-item','EUR per item'],['eur-total','EUR total']])]},
    {id:'interpretation',title:'Economic interpretation',prompt:'Explain why increasing the production quantity does not always decrease the average cost per item.',
      instruction:'Write a short explanation in English using the intervals and the optimum you established.',
      kind:'written',skill:'D.interpretation',prerequisites:['D.optimization'],requires:['signs','optimum'],provides:[],
      fields:[{id:'explanation',label:'Your explanation',type:'text'}]},
  ]
});
export const PARTS=PROBLEM.parts;
