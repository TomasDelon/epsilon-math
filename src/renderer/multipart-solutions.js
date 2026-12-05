// Authored explanations and canonical facts, separate from the public prompt.
const M=String.raw;
export const SOLUTIONS=Object.freeze({
  derivative:{expected:{linear:'3',reciprocal:'-48/x^2',constant:'0',derivative:'3-48/x^2'},
    domain:{reciprocal:'x',derivative:'x'},
    blocks:[
      {text:'Apply the sum rule: differentiate each of the three terms separately.'},
      {math:M`(3x)'=3`},
      {text:'Rewrite the reciprocal term with exponent −1. The power rule multiplies by −1 and reduces the exponent by one.'},
      {math:M`(48x^{-1})'=-48x^{-2}=-\frac{48}{x^2}`},
      {math:M`(5)'=0`},
      {text:'Combine the results. Since x is positive throughout the feasible interval, the common denominator is nonzero.'},
      {math:M`C'(x)=3-\frac{48}{x^2}=\frac{3x^2-48}{x^2}`},
    ]},
  signs:{expected:{factor:'3(x-4)(x+4)',zero:'4',left:'negative',at:'zero',right:'positive'},factorized:['factor'],
    blocks:[
      {text:'To determine the sign, factor the numerator. The denominator is strictly positive on the whole interval.'},
      {math:M`3x^2-48=3(x^2-16)`},
      {math:M`3(x^2-16)=3(x-4)(x+4)`},
      {text:'The roots are −4 and 4. Only 4 belongs to [2,12]. Both 3 and x+4 are positive there, so the sign is determined by x−4.'},
      {table:'signs'},
    ]},
  variation:{expected:{start:'35',first:'down',minimum:'29',second:'up',end:'45'},
    blocks:[
      {text:'A negative derivative means the function decreases; a positive derivative means it increases. Use the sign change at the established critical point.'},
      {text:'Evaluate the original cost function at the left endpoint, critical point and right endpoint.'},
      {math:M`C(2)=6+24+5=35`},
      {math:M`C(4)=12+12+5=29`},
      {math:M`C(12)=36+4+5=45`},
      {table:'variation'},
      {text:'The chart shows a unique minimum at x=4 over the whole feasible interval.'},
    ]},
  optimum:{expected:{quantity:'400',quantityUnit:'items',cost:'29',costUnit:'eur-per-item'},
    blocks:[
      {text:'The function decreases up to x=4 and increases after x=4. The value there is therefore the global minimum, not merely a local minimum.'},
      {text:'The variable measures hundreds of items. Convert the optimal x into an actual quantity.'},
      {math:M`4\times100=400\ \text{items}`},
      {math:M`C(4)=29\ \text{EUR per item}`},
      {text:'This is average cost per item, not the total cost of producing the 400 items.'},
    ]},
  interpretation:{expected:{},blocks:[
    {text:'Model answer: As production rises from 200 to 400 items, the average cost per item falls. Beyond 400 items, and up to 1,200 items, the derivative is positive and average cost per item rises. The cost is smallest at 400 items, at EUR 29 per item. Thus increasing production does not always reduce average cost. The mathematical model describes this relationship; it does not by itself establish an economic cause.'},
  ],rubric:[
    'Identifies the decrease up to 400 items and increase afterward within the feasible interval.',
    'Connects the change in behavior to the sign of the derivative or the variation chart.',
    'Distinguishes average cost per item from total cost and avoids an unsupported causal explanation.',
  ]},
});
export const FACTS=Object.freeze({
  derivative:{title:'Established derivative',math:M`C'(x)=\frac{3x^2-48}{x^2}`,domain:M`x\in[2,12]`},
  signs:{title:'Established signs',table:'signs',bounds:[2,12],critical:4,signs:['−','0','+']},
  variation:{title:'Established variation',table:'variation',bounds:[2,12],critical:4,values:[35,29,45],directions:['↘','↗']},
  optimum:{title:'Established optimum',math:M`400\ \text{items},\qquad 29\ \text{EUR/item}`},
});
