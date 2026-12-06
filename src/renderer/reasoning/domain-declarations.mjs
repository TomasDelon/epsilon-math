// An intentionally small grammar for declarations of real-variable domains.
// Normalization applies ONLY to a prospective declaration. The ordinary
// mathematical parser still receives the student's original LaTeX.
// Never adopt a learner's declaration as the exercise's evaluation domain.
const MAX_LENGTH=1000;
const INTEGER='([+-]?\\d+(?:\\.0+)?)';
const VARIABLE='([A-Za-z])';
const membership=new RegExp('^'+VARIABLE+'\\s*∈\\s*([\\[\\(])\\s*'+INTEGER+'\\s*[,;]\\s*'+INTEGER+'\\s*([\\]\\)])$');
const ascending=new RegExp('^'+INTEGER+'\\s*([<≤])\\s*'+VARIABLE+'\\s*([<≤])\\s*'+INTEGER+'$');
const descending=new RegExp('^'+INTEGER+'\\s*([>≥])\\s*'+VARIABLE+'\\s*([>≥])\\s*'+INTEGER+'$');
const exclusion=new RegExp('^'+VARIABLE+'\\s*≠\\s*'+INTEGER+'$');
const reverseExclusion=new RegExp('^'+INTEGER+'\\s*≠\\s*'+VARIABLE+'$');
const realSet=new RegExp('^'+VARIABLE+'\\s*∈\\s*ℝ(?:\\s*∖\\s*\\{\\s*([^{}]+)\\s*\\})?$');
const integerLiteral=/^[+-]?\d+(?:\.0+)?$/;
const exactInteger=s=>BigInt(s.split('.')[0]);
function normalizeDeclaration(latex){
  if(typeof latex!=='string'||latex.length>MAX_LENGTH)return null;
  let s=latex.trim();
  // Only an entire plain-text row, a leading declaration word, or trailing
  // sentence punctuation may be unwrapped. Never discard arbitrary prose.
  const textRow=/^\\text\{([^{}]*)\}$/.exec(s);
  if(textRow)s=textRow[1].trim();
  s=s.replace(/\\(?:qquad|quad|enspace|thinspace|medspace|thickspace)(?![A-Za-z])|\\[,;:! ]/g,' ')
    .replace(/[\u00a0\u202f]/g,' ')
    .trim();
  s=s.replace(/^\\text\{\s*(?:let|for|take|suppose)\s*\}\s*/i,'')
    .replace(/^(?:let|for|take|suppose)\s+/i,'');
  // A single sentence terminator is optional, in either text or math mode.
  // This is anchored so a comma followed by another claim is never removed.
  s=s.replace(/\s*\\text\{\s*[.,;:]\s*\}\s*$/,'')
    .replace(/\s*[.,;:]\s*$/,'').trim();
  // Accept known TeX presentation aliases, preserving interval openness.
  s=s.replace(/\\(?:left|right|mleft|mright|bigl|bigr|Bigl|Bigr|big|Big)(?![A-Za-z])/g,'')
    .replace(/\\lbrack(?![A-Za-z])/g,'[')
    .replace(/\\rbrack(?![A-Za-z])/g,']')
    .replace(/\\lparen(?![A-Za-z])/g,'(')
    .replace(/\\rparen(?![A-Za-z])/g,')')
    .replace(/\\in(?![A-Za-z])/g,'∈')
    .replace(/\\(?:leqslant|leq|le)(?![A-Za-z])/g,'≤')
    .replace(/\\(?:geqslant|geq|ge)(?![A-Za-z])/g,'≥')
    .replace(/\\(?:neq|ne)(?![A-Za-z])/g,'≠')
    .replace(/\\mathbb\s*(?:\{\s*R\s*\}|R(?![A-Za-z]))/g,'ℝ')
    .replace(/\\(?:setminus|smallsetminus|backslash)(?![A-Za-z])/g,'∖')
    .replace(/\\([{}])/g,'$1')
    .replace(/−/g,'-').trim();
  return s;
}
export function parseDomainDeclaration(latex){
  const s=normalizeDeclaration(latex);
  if(!s)return null;
  let m;
  if((m=membership.exec(s))){
    return {variable:m[1],kind:'interval',lo:exactInteger(m[3]),hi:exactInteger(m[4]),closedLo:m[2]==='[',closedHi:m[5]===']'};
  }
  if((m=ascending.exec(s))){
    return {variable:m[3],kind:'interval',lo:exactInteger(m[1]),hi:exactInteger(m[5]),closedLo:m[2]==='≤',closedHi:m[4]==='≤'};
  }
  if((m=descending.exec(s))){
    return {variable:m[3],kind:'interval',lo:exactInteger(m[5]),hi:exactInteger(m[1]),closedLo:m[4]==='≥',closedHi:m[2]==='≥'};
  }
  if((m=exclusion.exec(s)))return {variable:m[1],kind:'exclude',points:[exactInteger(m[2])]};
  if((m=reverseExclusion.exec(s)))return {variable:m[2],kind:'exclude',points:[exactInteger(m[1])]};
  if((m=realSet.exec(s))){
    const items=m[2]?.split(/[,;]/).map(x=>x.trim())??[];
    if(!items.every(x=>integerLiteral.test(x)))return null;
    return {variable:m[1],kind:'exclude',points:[...new Set(items.map(exactInteger))]};
  }
  return null;
}
export function inspectDomainDeclaration(latex,domain,variable='x'){
  const parsed=parseDomainDeclaration(latex);
  if(!parsed)return null;
  let matches=false;
  if(parsed.variable===variable&&domain){
    if(parsed.kind==='interval'&&Array.isArray(domain.interval)&&domain.interval.length===2&&domain.interval.every(Number.isSafeInteger)){
      matches=parsed.closedLo&&parsed.closedHi&&parsed.lo===BigInt(domain.interval[0])&&parsed.hi===BigInt(domain.interval[1]);
    }else if(parsed.kind==='exclude'&&!domain.interval&&Array.isArray(domain.exclude)&&domain.exclude.every(Number.isSafeInteger)){
      const expected=new Set(domain.exclude.map(BigInt));
      matches=expected.size===parsed.points.length&&parsed.points.every(x=>expected.has(x));
    }
  }
  return {
    status:matches?'valid':'unknown',
    message:matches?'This correctly states the domain given in the question.':
      'This declaration does not match the full given domain. Calculations are still checked on the original domain; any restricted case requires justification.'
  };
}

// Generate a presentation example only from the authored task, never from
// the student's normalized text.
export function givenDomainLatex(domain,variable='x'){
  if(Array.isArray(domain?.interval)&&domain.interval.length===2&&domain.interval.every(Number.isSafeInteger))
    return variable+'\\in['+domain.interval.join(',')+']';
  if(!domain?.interval&&Array.isArray(domain?.exclude)&&domain.exclude.every(Number.isSafeInteger)){
    return variable+'\\in\\mathbb{R}'+(domain.exclude.length?'\\setminus\\{'+[...new Set(domain.exclude)].join(',')+'\\}':'');
  }
  return null;
}
