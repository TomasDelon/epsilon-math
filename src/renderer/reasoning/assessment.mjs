// Selective integration of Reasoning Lab r6. This is the only public grading
// entry for the desktop surface. Reports are deterministic JSON data, not
// trusted saved grades, live CAS objects, or general proof certificates.
import {validateReasoning,inspectReasoningTask,sourceLinkedDerivativeEvidence} from './validator.mjs';
import {validateEquationReasoning,inspectEquationTask} from './equation-validator.mjs';
import {gradeFinalExpressionReasoning} from './final-expression-assessment.mjs';

const scopes=Object.freeze({
  derivative:'supported-rational-equalities',
  expand:'supported-rational-equalities',
  solve:'finite-rational-solution-sets',
  'final-expression':'authored-final-expression'
});
const scopeFor=task=>scopes[task?.kind]||'unsupported';
function unavailable(message,scope,authorIssue=false){
  return {
    canReveal:false,final:'unknown',reasoning:'unverified',completion:'unverified',
    message,rows:[],firstIssue:null,presentationReminders:[],
    evidence:{verifiedTransformations:0,writtenJustification:false,sourceLinkedDerivatives:0},
    scope,evaluation:'review',methodCertified:false,authorIssue
  };
}
function incomplete(message,scope){
  return {...unavailable(message,scope),final:'incomplete',reasoning:'not-shown',completion:'unfinished',evaluation:'pending'};
}

/**
 * The supported result and the validity of written equalities are distinct
 * from general method/proof assessment. The desktop controller owns progress,
 * help provenance, disclosure, persistence, self-check, and rewards.
 */
export function gradeReasoning(rows,task){
  const scope=scopeFor(task);
  if(scope==='unsupported')
    return unavailable('This exercise type requires review. No automatic grade was assigned.',scope,true);
  if(!Array.isArray(rows)||rows.length>24||rows.some(row=>!row||
    !['math','text'].includes(row.kind)||typeof row.value!=='string'||row.value.length>1000))
    return incomplete('Use at most 24 supported lines, with at most 1,000 characters per line.',scope);
  try{
    if(task.kind==='final-expression')return gradeFinalExpressionReasoning(rows,task);
    const authored=task.kind==='solve'?inspectEquationTask(task):inspectReasoningTask(task);
    if(!authored.valid)return unavailable(authored.message,scope,true);
    const report=task.kind==='solve'?validateEquationReasoning(rows,task):validateReasoning(rows,task);
    const evidence={verifiedTransformations:0,writtenJustification:false,...report.evidence,
      sourceLinkedDerivatives:sourceLinkedDerivativeEvidence(report,task)};
    // Unsupported statements may have known valid or invalid neighbouring
    // equalities. Keep those line reports but do not disclose or issue a global
    // automatic grade for the unsupported answer.
    const needsReview=report.final==='unknown'||report.completion==='unverified'||
      report.rows?.some(row=>row.status==='unknown');
    const canReveal=Boolean(report.canReveal)&&!needsReview&&
      ['complete','incorrect'].includes(report.completion);
    const evaluation=canReveal?'automatic':needsReview?'review':'pending';
    const result={...report,evidence,scope,canReveal,evaluation,methodCertified:false,authorIssue:false};
    // Serialization is the same boundary used for deterministic SQLite replay.
    // If a future parser introduces non-JSON values, fail closed for review.
    return JSON.parse(JSON.stringify(result));
  }catch{
    return unavailable('This answer could not be checked reliably. Keep your work and use Self-check for review.',scope);
  }
}
