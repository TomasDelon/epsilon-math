// Adapted from Reasoning Lab r6 answer-validation.mjs. Public EUR contract.
import {parse,value,checkAnswer} from '../math.js';

const zeroKey='0,0,0,0,0,0';
const quantityScales=Object.freeze({items:'1',hundreds:'100'});
const costScales=Object.freeze({'eur-per-item':'1','cent-per-item':'1/100'});
const supportedUnit=(units,unit)=>typeof unit==='string'&&Object.hasOwn(units,unit);
function hasVariable(node){return node.k==='var'||Boolean(node.a&&hasVariable(node.a))||Boolean(node.b&&hasVariable(node.b));}
function exactNumber(input){
 if(typeof input!=='string'||input.length>160)throw Error('Use a bounded exact numerical value.');
 if(hasVariable(parse(input)))throw Error('Use a numerical value without variables.');
 const result=value(input);
 if([...result.n.keys(),...result.d.keys()].some(k=>k!==zeroKey))throw Error('A numerical quantity is required.');
 if(!result.d.get(zeroKey))throw Error('The numerical value is undefined.');
 return result;
}
function incomplete(message){return {canReveal:false,completion:'unfinished',final:'incomplete',reasoning:'not-shown',message,issues:[]};}
function referenceUnavailable(){return {canReveal:false,completion:'unverified',final:'unknown',reasoning:'unverified',issues:[],message:'The authored quantities or units need review. No grade was assigned.'};}
function authoredNumber(input){
 if(typeof input==='number'){
  if(!Number.isFinite(input)||Number.isInteger(input)&&!Number.isSafeInteger(input))throw Error('Use an exact authored value.');
  input=String(input);
 }
 exactNumber(input);
 return input;
}

// Two requested final quantities form one answer. Unit selection is semantic,
// and is checked alongside the numbers; it does not prescribe solution steps.
// Opt-in pair-level feedback preserves the original serialized report by default.
export function validateOptimum(draft,spec,{includeFields=false}={}){
 let expectedQuantity,expectedCost;
 // Validate the reference independently. A malformed authored answer must
 // never turn a valid learner answer into an incorrect grade.
 try{
  if(!spec||!supportedUnit(quantityScales,spec.quantityUnit)||!supportedUnit(costScales,spec.costUnit))return referenceUnavailable();
  const quantity=authoredNumber(spec.quantity),cost=authoredNumber(spec.cost);
  expectedQuantity='('+quantity+')*('+quantityScales[spec.quantityUnit]+')';
  expectedCost='('+cost+')*('+costScales[spec.costUnit]+')';
  exactNumber(expectedQuantity);exactNumber(expectedCost);
 }catch{return referenceUnavailable();}
 if(!draft||!['quantity','quantityUnit','cost','costUnit'].every(k=>typeof draft[k]==='string'&&draft[k].trim()))return incomplete('Complete the quantity, the average cost and their units.');
 if(!supportedUnit(quantityScales,draft.quantityUnit)||(!supportedUnit(costScales,draft.costUnit)&&draft.costUnit!=='eur-total'))return {canReveal:false,completion:'unverified',final:'unknown',reasoning:'unverified',message:'These units are not supported. No automatic grade was assigned.',issues:[]};
 try{
  exactNumber(draft.quantity);exactNumber(draft.cost);
  const quantity=checkAnswer('('+draft.quantity+')*('+quantityScales[draft.quantityUnit]+')',{answer:expectedQuantity});
  const cost=draft.costUnit==='eur-total'?{valid:true,correct:false}:checkAnswer('('+draft.cost+')*('+costScales[draft.costUnit]+')',{answer:expectedCost});
  if(!quantity.valid||!cost.valid)throw Error('The numerical comparison could not be completed.');
  const issues=[];
  if(!quantity.correct)issues.push({path:'quantity',message:'Check the production quantity and the scale of its unit.'});
  if(!cost.correct)issues.push({path:draft.costUnit==='eur-total'?'costUnit':'cost',message:draft.costUnit==='eur-total'?'Average cost is a cost per item, not the total production cost.':'Check the minimum average cost per item and its currency unit.'});
  const correct=issues.length===0;
  return {canReveal:true,completion:correct?'complete':'incorrect',final:correct?'correct':'incorrect',reasoning:'not-shown',issues,message:correct?'Both quantities and their units are correct.':'Compare your conclusion with the worked correction.',
   ...(includeFields===true?{fields:{quantity:quantity.correct,cost:cost.correct}}:{})};
 }catch{
  return {canReveal:false,completion:'unfinished',final:'unknown',reasoning:'unverified',issues:[],message:'Enter an exact numerical quantity in each field. This input could not be checked; it was not marked incorrect.'};
 }
}

