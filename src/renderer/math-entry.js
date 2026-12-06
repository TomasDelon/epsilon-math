// Shared notation boundary for structured math fields and exact real-set grading.
// Preserve the saved raw value on mount; only a learner edit creates new LaTeX.
export function normalizeSetNotation(raw){
  if(typeof raw!=='string')throw Error('Enter a set before checking.');
  let s=raw.trim();
  if(s.length>1000)throw Error('Shorten the set before checking.');
  s=s.replace(/^R\\(?=\{)/,'R∖');
  return s
    .replace(/\\(?:left|right|mleft|mright|bigl|bigr|Bigl|Bigr|big|Big)(?![a-zA-Z])/g,'')
    .replace(/\\(?:,|;|!|quad|qquad|enspace|thinspace)(?![a-zA-Z])/g,'')
    .replace(/\\(?:mathbb|mathbf|mathrm)\s*\{\s*R\s*\}/g,'R')
    .replace(/\\(?:mathbb|mathbf)\s+R\b/g,'R')
    .replace(/\\(?:varnothing|emptyset)\b/g,'empty')
    .replace(/\\(?:setminus|smallsetminus|backslash)\b/g,'∖')
    .replace(/\\(?:lbrace|rbrace)\b/g,m=>m.includes('lbrace')?'{':'}')
    .replace(/\\[{}]/g,m=>m[1])
    .replace(/\\(?:dfrac|tfrac|frac)\s*\{\s*([+-]?\d+)\s*\}\s*\{\s*([+-]?\d+)\s*\}/g,'$1/$2')
    .replace(/\\(?:infty)\b/g,'inf')
    .replace(/\\(?:cup)\b/g,'U').replace(/∪/g,'U')
    .replace(/\\(?:lbrack|rbrack)\b/g,m=>m.includes('lbrack')?'[':']')
    .replace(/\s+/g,'').replace(/−/g,'-').replace(/ℝ/g,'R');
}
export function setEditorLatex(raw){
  if(!raw)return '';
  // Existing plain strings have an exact, small syntax. Do not rewrite
  // unsupported LaTeX or remove an incomplete response.
  if(/\\(?!\{)/.test(raw))return raw;
  const s=normalizeSetNotation(raw);
  if(!/^[0-9A-Za-z∞∅∖\\{}.,;()+\-[\]\/]*$/.test(s))return raw;
  if(s==='empty'||s==='{}'||s==='∅')return '\\varnothing';
  if(s==='R')return '\\mathbb{R}';
  // Braces inserted as literal delimiters, not TeX groups.
  return s.replace(/^R(?:\\|∖)(?=\{)/,'§').replace(/\{/g,'\\{').replace(/\}/g,'\\}')
    .replace(/§/g,'\\mathbb{R}\\setminus ')
    .replace(/(-?\d+)\/([+-]?\d+)/g,'\\frac{$1}{$2}')
    .replace(/(?:infinity|inf|∞)/gi,'\\infty ')
    .replace(/U/g,'\\cup ');
}
export function expressionEditorLatex(raw){
  if(!raw||raw.includes('\\'))return raw||'';
  return raw.replace(/\bln(?=\s*\()/g,'\\ln ').replace(/\bexp(?=\s*\()/g,'\\exp ');
}
export function createMathEntry(field,initial,kind){
  const shown=kind==='real-set'?setEditorLatex(initial):kind==='manual-expression'?expressionEditorLatex(initial):initial;
  field.setValue(shown);
  const baseline=field.getValue('latex');
  let edited=false;
  field.addEventListener('input',()=>{edited=true;});
  return ()=>{const value=field.getValue('latex');return !edited&&value===baseline?initial:value;};
}
