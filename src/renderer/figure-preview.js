import { checkAnswer, grade, parse } from './math.js';
import { courseResponseExpectation,renderResponseExpectation } from './response-expectations.js';

// Review-only exercises, deliberately outside the frozen study bank and its rewards.
export const FIGURE_EXERCISES = [
  {
    id: 'parabola', title: 'Quadratics', given: String.raw`f(x)=(x-1)(x-3)`,
    instruction: 'Find the coordinates of the vertex.', prompt: '\\alpha=', answer: '2', coordinates: [{id:'figure-answer',label:'Vertex x-coordinate (alpha)',prefix:'\\alpha=',answer:'2'},{id:'figure-beta',label:'Vertex y-coordinate (beta)',prefix:'\\beta=',answer:'-1'}],
    correctionAlt: 'The parabola with roots 1 and 3 and vertex at (2, −1).',
    rule: 'The vertex lies halfway between the two roots.',
    steps: [String.raw`x_1=1,\quad x_2=3`, String.raw`\alpha=\frac{1+3}{2}=2`, String.raw`\beta=f(2)=(2-1)(2-3)=-1`],
  },
  {
    id: 'sequence', title: 'Sequences', given: String.raw`u_n=3\left(\frac12\right)^n,\quad n\geq0`,
    instruction: 'Find the term with index 4.', prompt: 'u_4=', answer: '3/16',
    correctionAlt: 'The sequence starts at index 0 with value 3 and halves each time. At index 4, u subscript 4 equals 3 over 16.',
    rule: 'Use the explicit formula for a geometric sequence starting at index 0.',
    steps: [String.raw`u_n=u_0r^n`, String.raw`u_4=3\left(\frac12\right)^4=\frac3{16}`],
  },
  {
    id: 'tangent', title: 'Tangents', given: String.raw`f(x)=x^2,\quad a=1`,
    instruction: 'Find the tangent line at x = 1.', prompt: 'y=', answer: '2x-1',
    correctionAlt: 'The tangent y equals 2x minus 1 touches the parabola at (1, 1).',
    rule: 'Use the derivative for the slope and the point on the curve.',
    steps: [String.raw`f'(1)=2,\quad f(1)=1`, String.raw`y=f'(1)(x-1)+f(1)=2x-1`],
  },
];

const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
function tex(value, displayMode = false) {
  return window.katex.renderToString(value, { displayMode, throwOnError: true, trust: false, output: 'mathml' });
}

const containsVariable = node => Boolean(node && (node.k === 'var' || containsVariable(node.a) || containsVariable(node.b)));
function constantNumber(node) {
  if (!node || containsVariable(node)) return NaN;
  const a = () => constantNumber(node.a), b = () => constantNumber(node.b);
  switch (node.k) {
    case 'num': return Number(node.v);
    case 'group': case 'plus': return a();
    case 'neg': return -a();
    case '+': return a() + b();
    case '-': return a() - b();
    case '*': return a() * b();
    case '/': return a() / b();
    case '^': return a() ** b();
    case 'sqrt': return Math.sqrt(a());
    case 'abs': return Math.abs(a());
    default: return NaN;
  }
}
function polynomialForm(node) {
  if (node.k === 'num' || node.k === 'var') return true;
  if (['group', 'plus', 'neg'].includes(node.k)) return polynomialForm(node.a);
  if (['+', '-', '*'].includes(node.k)) return polynomialForm(node.a) && polynomialForm(node.b);
  if (node.k === '/') return polynomialForm(node.a) && !containsVariable(node.b);
  if (node.k === '^') return polynomialForm(node.a) && Number.isInteger(constantNumber(node.b)) && constantNumber(node.b) >= 0;
  return !containsVariable(node);
}

export function checkFigureAnswer(raw, question) {
  if(question.coordinates){
    if(!raw||typeof raw!=='object')return {valid:false,correct:false,error:'Enter both coordinates before checking.'};
    const results={};
    for(const f of question.coordinates){const v=raw[f.id];if(typeof v!=='string'||!v.trim())return {valid:false,correct:false,error:'Enter both coordinates before checking.',field:f.id};const g=checkAnswer(v,{answer:f.answer});if(!g.valid||g.form===false)return {...g,field:f.id};results[f.id]=g.correct;}
    return {valid:true,correct:Object.values(results).every(Boolean),fields:results};
  }
  if (typeof raw!=='string'||!raw.trim()) return { valid: false, correct: false, error: 'Enter an answer before checking.' };
  if (question.id !== 'tangent') return checkAnswer(raw, question);
  const result = grade(raw, question);
  // The target line is defined for all real x. Common-domain rational equality alone is insufficient.
  if (result.valid && result.correct && !polynomialForm(parse(raw))) return {
    ...result, form: false, error: 'Write the line without variable denominators or negative powers of x.',
  };
  return result;
}

/** A small real-app review surface. It never writes study evidence or awards XP. */
export function createFigurePreview({ playSound, configureKeyboard, onExit }) {
  let index = 0;
  const attempts = FIGURE_EXERCISES.map(q => ({ draft: q.coordinates?Object.fromEntries(q.coordinates.map(f=>[f.id,''])):'', result: null }));
  let root = null;
  let disposeListeners = () => {};
  const field = () => root?.querySelector('#figure-answer');
  let focusedField=null;
  const fields=()=>[...root?.querySelectorAll('.figure-input')||[]];
  const targetField=()=>focusedField?.isConnected?focusedField:field();
  const current = () => FIGURE_EXERCISES[index];
  const fieldValue=f=>f?.getValue?.('latex')??f?.value??'';
  const value=()=>current().coordinates?Object.fromEntries(fields().map(f=>[f.id,fieldValue(f)])):fieldValue(field());

  function capture() {
    if (field()) attempts[index].draft = value();
    disposeListeners();
    disposeListeners = () => {};
    root = null;focusedField=null;
  }
  function select(id) {
    const selected = FIGURE_EXERCISES.findIndex(q => q.id === id);
    if (selected < 0) return false;
    capture();
    index = selected;
    return true;
  }
  function render(container) {
    capture();
    root = container;
    const q = current();
    const attempt = attempts[index];
    root.innerHTML = `<div class="train-wrap figure-review" data-figure-id="${q.id}">
      <div class="practice-head"><span class="eyebrow">Practice</span><span class="session-counter">${index + 1} / ${FIGURE_EXERCISES.length}</span><button type="button" class="btn ghost" data-figure="exit">Back to practice</button></div>
      <section class="panel question">
        <div class="question-head"><span class="category-pill">${q.title}</span><span class="review-tag">Practice · Unscored</span></div>
        <div class="given figure-given">${tex(q.given)}</div>
        <p class="figure-instruction" id="figure-instruction">${q.id === 'tangent' ? 'Find the tangent line at ' + tex('x=1') + '.' : q.instruction}</p>
        ${renderResponseExpectation({...courseResponseExpectation({prompt:q.instruction,answer:q.answer}),...(q.coordinates?{title:"Final answers only"}:{})},{id:"figure-expectation"})}
        <form class="answer-form figure-answer-form${q.coordinates?' figure-pair':''}" autocomplete="off">
          ${(q.coordinates||[{id:'figure-answer',label:'Your answer',prefix:q.prompt}]).map(f=>`<div class="figure-field"><span class="figure-answer-prefix" aria-hidden="true">${tex(f.prefix)}</span><label for="${f.id}" class="visually-hidden">${f.label}</label><input id="${f.id}" class="answer-field figure-input" aria-describedby="figure-instruction figure-expectation figure-input-feedback" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="220"></div>`).join('')}
          <button type="submit" class="btn primary check-button" id="figure-check" aria-label="Check answer">Check</button>
        </form>
        <div class="editor-tools figure-editor-tools"><button type="button" class="key-toggle" id="figure-keyboard" data-figure="keyboard" aria-expanded="false" aria-label="Show math keyboard"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M5 9h2m2 0h2m2 0h2m2 0h2M5 13h2m2 0h2m2 0h2m2 0h2M7 16h10"/></svg>Keyboard</button><button type="button" class="btn ghost" data-figure="reveal">Show solution</button></div>
        <p class="form-feedback" id="figure-input-feedback" role="status" hidden></p>
        <div class="feedback" id="figure-feedback" role="status" hidden></div>
      </section>
      <div class="figure-navigation"><button type="button" class="btn secondary" data-figure="previous" ${index === 0 ? 'disabled' : ''}>Previous</button><span class="muted">${index + 1} of ${FIGURE_EXERCISES.length}</span><button type="button" class="btn secondary" data-figure="next" ${index === FIGURE_EXERCISES.length - 1 ? 'disabled' : ''}>Next</button></div>
    </div>`;
    let active = true;
    let keyboardFocusFrame = 0;
    const onSubmit = event => { event.preventDefault(); submit(); };
    const onClick = event => {
      const action = event.target.closest('[data-figure]')?.dataset.figure;
      if (!action) return;
      if (action === 'exit') { capture(); onExit(); return; }
      if (action === 'next' || action === 'previous') {
        capture();
        configureKeyboard()?.hide();
        index = Math.max(0, Math.min(FIGURE_EXERCISES.length - 1, index + (action === 'next' ? 1 : -1)));
        root = null;
        render(container);
        field()?.focus({ preventScroll: true });
      } else if (action === 'keyboard') {
        const keyboard = configureKeyboard();
        if (keyboard?.visible) keyboard.hide();
        else {
          const target = targetField();
          target?.focus({ preventScroll: true });
          cancelAnimationFrame(keyboardFocusFrame);
          const started = performance.now();
          const showWhenFocused = () => {
            if (!active || !target?.isConnected || attempt.result) return;
            if (document.activeElement === target) { keyboard?.show(); return; }
            if (performance.now() - started < 1000) keyboardFocusFrame = requestAnimationFrame(showWhenFocused);
          };
          showWhenFocused();
        }
      } else if (action === 'reveal' && !attempt.result) {
        attempt.draft = value();
        attempt.result = 'revealed';
        configureKeyboard()?.hide();
        feedback();
        playSound('assisted');
      }
    };
    const onInput = () => {
      attempt.draft = value();
      root.querySelector('#figure-input-feedback').hidden = true;
    };
    const onPointerDown = event => {
      // Keep MathLive's keyboard sink focused while using its companion controls.
      if (event.target.closest('.figure-editor-tools button')) event.preventDefault();
    };
    const onKey = event => {
      if (event.key === 'Enter' && !event.isComposing && event.target.closest('.figure-input')) {
        event.preventDefault(); event.stopPropagation(); submit();
      }
    };
    const keyboard = configureKeyboard();
    const geometry = () => {
      if (!active || !root?.querySelector('#figure-keyboard')) return;
      const visible = Boolean(keyboard?.visible);
      root.querySelector('#figure-keyboard').setAttribute('aria-expanded', String(visible));
      if (visible) requestAnimationFrame(() => {
        if (!active) return;
        const answer = root?.querySelector('.figure-answer-form');
        if (answer && keyboard.boundingRect?.height > 0) {
          const overflow = answer.getBoundingClientRect().bottom - keyboard.boundingRect.top + 16;
          if (overflow > 0) window.scrollBy({ top: overflow, behavior: 'instant' });
        }
      });
    };
    root.addEventListener('submit', onSubmit);
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('pointerdown', onPointerDown);
    const onFocus=event=>{const f=event.composedPath().find(el=>el instanceof HTMLElement&&el.matches('.figure-input'));if(f)focusedField=f;};
    root.addEventListener('focusin',onFocus,true);
    root.addEventListener('pointerdown',onFocus,true);
    root.addEventListener('keydown', onKey, true);
    keyboard?.addEventListener('geometrychange', geometry);
    for(const f of fields())f.value=q.coordinates?attempt.draft[f.id]:attempt.draft;
    customElements.whenDefined('math-field').then(() => {
      if (!active) return;
      for(const old of fields()){
      if (old.tagName === 'MATH-FIELD') continue;
      const mf = document.createElement('math-field');
      mf.id = old.id;
      mf.className = old.className;
      mf.setAttribute('aria-label', q.coordinates?.find(f=>f.id===old.id)?.label||'Your answer');
      mf.setAttribute('aria-describedby', 'figure-instruction figure-expectation figure-input-feedback');
      mf.placeholder='';
      mf.mathVirtualKeyboardPolicy = 'manual';
      mf.setAttribute('math-virtual-keyboard-policy', 'manual');
      mf.value = q.coordinates?attempt.draft[old.id]:attempt.draft;
      mf.addEventListener('beforeinput', event => {
        if (event.inputType === 'insertLineBreak' || event.data === 'insertLineBreak') {
          event.preventDefault(); submit();
        }
      });
      const focused = document.activeElement === old;
      // MathLive creates its keyboard sink during mount. Focusing before that
      // can paint a caret while the browser still routes keystrokes to body.
      mf.addEventListener('mount', () => {
        if (active && focused && !attempt.result) requestAnimationFrame(() => {
          if (active && mf.isConnected) { mf.blur(); mf.focus({ preventScroll: true }); }
        });
      }, { once: true });
      old.replaceWith(mf);
      }
      if (attempt.result) feedback();
    });
    if (attempt.result) feedback();
    disposeListeners = () => {
      active = false;
      cancelAnimationFrame(keyboardFocusFrame);
      container.removeEventListener('submit', onSubmit);
      container.removeEventListener('click', onClick);
      container.removeEventListener('input', onInput);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('keydown', onKey, true);
      container.removeEventListener('focusin',onFocus,true);container.removeEventListener('pointerdown',onFocus,true);
      keyboard?.removeEventListener('geometrychange', geometry);
    };
  }

  function submit() {
    const attempt = attempts[index];
    if (attempt.result) return;
    const raw = value();
    const result = checkFigureAnswer(raw, current());
    if (!result.valid || result.form === false) {
      const notice = root.querySelector('#figure-input-feedback');
      notice.textContent = result.error;
      notice.hidden = false;
      (result.field?root.querySelector('#'+result.field):field())?.focus({ preventScroll: true });
      return;
    }
    attempt.fields=result.fields;
    attempt.draft = raw;
    attempt.result = result.correct ? 'correct' : 'wrong';
    configureKeyboard()?.hide();
    feedback();
    playSound(result.correct ? 'correct' : 'mistake');
  }

  function feedback() {
    const q = current();
    const result = attempts[index].result;
    const correct = result === 'correct';
    for(const answer of fields()){
      answer.readOnly = true;
      const fieldCorrect=attempts[index].fields?.[answer.id]??correct;
      answer.classList.toggle('correct',fieldCorrect);
      answer.classList.toggle('wrong',result==='wrong'&&!fieldCorrect);
    }
    root.querySelector('.figure-review').classList.add('figure-checked');
    root.querySelector('#figure-check').disabled = true;
    root.querySelector('[data-figure="reveal"]').disabled = true;
    root.querySelector('#figure-keyboard').disabled = true;
    root.querySelector('#figure-input-feedback').hidden = true;
    const panel = root.querySelector('#figure-feedback');
    panel.className = 'feedback ' + (correct ? 'correct' : result === 'wrong' ? 'wrong' : 'assisted');
    panel.hidden = false;
    // Calculation comes first. Do not mount any graph or its accessible description
    // until a valid answer is checked or the learner explicitly reveals the solution.
    panel.innerHTML = `<h3>${correct ? 'Correct' : result === 'wrong' ? 'Let’s work it through' : 'Solution'}</h3><p>${q.rule}</p><div class="figure-correction-grid"><div class="figure-solution">${q.steps.map(step => `<div class="figure-solution-step">${tex(step, true)}</div>`).join('')}</div>
      <figure class="math-figure" id="correction-figure">
        <img class="figure-light" width="420" height="240" alt="${escapeHTML(q.correctionAlt)}" src="./assets/figures/${q.id}-correction-light.svg">
        <img class="figure-dark" width="420" height="240" alt="${escapeHTML(q.correctionAlt)}" src="./assets/figures/${q.id}-correction-dark.svg">
      </figure></div>`;
    root.querySelector('[data-figure="next"]:not(:disabled)')?.focus({ preventScroll: true });
  }

  return { render, capture, select };
}
