// Scope is a navigation and scheduling policy. The complete historical registry
// remains available to validate and export previous attempts.
// This is an implementation map, not an official count or examination rubric.
export const EXAM_SCOPE_POLICY='sciences-po-v1';
export const EXAM_REMEDIATION_LIMIT=4;
export const EXAM_SCOPE_TOPICS=Object.freeze([
  {id:'sequences',title:'Sequences',skills:['S.index','S.arith','S.geom','S.asum','S.gsum','S.diff','S.bound'],diagnostic:'S.arith'},
  {id:'quadratics',title:'Quadratics',skills:['Q.delta','Q.roots','Q.sign','Q.ineq'],diagnostic:'Q.roots'},
  {id:'reference-functions',title:'Reference functions',skills:['R.sqrt','R.den','R.log','R.domain','R.equations','R.logineq','R.affine'],diagnostic:'R.log'},
  {id:'differentiation',title:'Differentiation',skills:['D.poly','D.basic','D.prod','D.quot','D.chain','D.composite','D.mix'],diagnostic:'D.quot'},
  {id:'tangents',title:'Tangents',skills:['T.line'],diagnostic:'T.line'},
  {id:'function-study',title:'Function study',skills:['O.sign','O.variation','O.cost'],diagnostic:'O.sign'},
].map(topic=>Object.freeze({...topic,skills:Object.freeze(topic.skills)})));
export const EXAM_SKILL_IDS=Object.freeze(EXAM_SCOPE_TOPICS.flatMap(topic=>topic.skills));
// These may be offered for a specifically identified difficulty. They are not
// an additional course to complete and do not enter the exam progress count.
export const EXAM_SUPPORT_SKILL_IDS=Object.freeze([
  'F.sign','F.dist','F.combine','F.double','F.ident','F.factor','F.frac',
  'F.power','F.eval','F.eq','F.ineq','F.interval','Q.coeff','R.explog','D.meaning',
]);
export const REMEDIATION_SKILL_IDS=Object.freeze([...EXAM_SKILL_IDS,...EXAM_SUPPORT_SKILL_IDS]);
export const EXAM_DIAGNOSTIC_SKILL_IDS=Object.freeze(EXAM_SCOPE_TOPICS.map(topic=>topic.diagnostic));
const examSkills=new Set(EXAM_SKILL_IDS),remediationSkills=new Set(REMEDIATION_SKILL_IDS);
export const isExamSkill=skill=>examSkills.has(skill);
export const isRemediationSkill=skill=>remediationSkills.has(skill);
export const examTopicForSkill=skill=>EXAM_SCOPE_TOPICS.find(topic=>topic.skills.includes(skill))??null;
