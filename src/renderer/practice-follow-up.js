// Navigation hints only. These mappings never change observations, mastery,
// scores, source problem identities, or either persistence state machine.
import {SKILL_MAP} from './course-items.js';
import {validExam} from './exam-model.js';
import {validMultipart} from './multipart-model.js';

const mapping=entries=>Object.freeze(Object.fromEntries(Object.entries(entries).map(([id,skills])=>[id,Object.freeze([...skills])])));
const functionStudy=mapping({
 derivative:['D.poly','D.basic'],
 signs:['O.sign'],
 variation:['O.variation'],
 optimum:['O.cost'],
 interpretation:['O.cost'],
});
const foundations=mapping({
 'arithmetic-sum':['S.asum'],
 expansion:['F.dist','F.combine'],
 'quadratic-equation':['Q.roots'],
 'rational-equation':['R.equations','R.den'],
 tangent:['T.line'],
 'partial-derivative':['M.partial'],
 'sign-explanation':['Q.sign'],
});

// Explicit public identities protect against interpreting a future or private
// paper merely because it reuses a short part ID such as "derivative".
export const FOLLOW_UP_PART_SKILLS=Object.freeze({
 'workshop-free-study-v1':functionStudy,
 'workshop-free-study-b-v1':functionStudy,
 'workshop-free-study-c-v1':functionStudy,
 'exam-functions-a-v1':functionStudy,
 'exam-functions-b-v1':functionStudy,
 'exam-functions-c-v1':functionStudy,
 'exam-foundations-a-v1':foundations,
});

function resolveTargets(sourceId,partIds){
 const authored=FOLLOW_UP_PART_SKILLS[sourceId],targets=new Map();
 if(!authored)return [];
 for(const partId of partIds)for(const skill of authored[partId]??[]){
  const entry=SKILL_MAP[skill];if(!entry)continue;
  if(!targets.has(skill))targets.set(skill,{skill,label:entry.name,partIds:[]});
  const target=targets.get(skill);
  if(!target.partIds.includes(partId))target.partIds.push(partId);
 }
 return [...targets.values()];
}

/** Returns existing skill links after submission without recording new evidence. */
export function examFollowUpTargets(record){
 if(!validExam(record)||record.phase!=='submitted')return [];
 const partIds=record.results.filter(result=>{
  const review=record.selfReviews[result.partId];
  if(review==='needs-practice'||review==='not-sure')return true;
  if(review==='matches')return false;
  return result.status!=='correct';
 }).map(result=>result.partId);
 return resolveTargets(record.paperId,partIds);
}

/** Only the completed v3 public compound flow receives these new navigation links. */
export function compoundFollowUpTargets(record){
 if(record?.version!==3||!validMultipart(record)||record.phase!=='done')return [];
 const partIds=record.results.filter(result=>{
  if(result.grading==='manual')return result.outcome!=='self-correct';
  return result.grading!=='automatic'||result.outcome!=='correct';
 }).map(result=>result.partId);
 return resolveTargets(record.problem,partIds);
}
