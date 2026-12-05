// A small, bounded expression parser and exact rational-polynomial equivalence checker.
// Never uses eval, Function, or user-generated HTML.
const SYMBOLS = ["x", "y", "z", "a", "b", "c"];
const ZERO_KEY = "0,0,0,0,0,0";
// MathLive serializes TeX arguments as either a braced group or one token.
// Parse both forms instead of guessing where a fraction argument ends.
function normalize(raw) {
  let s = String(raw)
    .trim()
    .replace(/[−–—]/g, "-")
    .replace(/[×·⋅]/g, "*")
    .replace(/÷/g, "/")
    .replace(/\u00a0/g, " ");
  if (s.length > 1000) throw Error("Answer is too long.");
  const supers = {
    "⁰": "0",
    "¹": "1",
    "²": "2",
    "³": "3",
    "⁴": "4",
    "⁵": "5",
    "⁶": "6",
    "⁷": "7",
    "⁸": "8",
    "⁹": "9",
    "⁻": "-",
    "⁺": "+",
  };
  s = s.replace(
    /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g,
    (m) => "^(" + [...m].map((x) => supers[x]).join("") + ")",
  );
  let pos = 0,
    steps = 0;
  function ws() {
    while (/\s/.test(s[pos] || "") && pos < s.length) pos++;
  }
  function tick(depth) {
    if (++steps > 1000 || depth > 32) throw Error("Expression is too complex.");
  }
  function arg(depth) {
    ws();
    if (pos >= s.length || s[pos] === "}")
      throw Error("Complete the missing mathematical argument.");
    if (s[pos] === "{") {
      pos++;
      let a = seq(depth + 1, true);
      if (s[pos++] !== "}") throw Error("Unclosed brace.");
      if (!a.trim()) throw Error("Complete the empty mathematical argument.");
      return a;
    }
    return token(depth + 1);
  }
  function token(depth) {
    tick(depth);
    let c = s[pos++];
    if (c === "\\") {
      let m = s.slice(pos).match(/^[A-Za-z]+/);
      let cmd = m ? m[0] : s[pos++] || "";
      if (m) pos += cmd.length;
      if (["frac", "dfrac", "tfrac", "cfrac"].includes(cmd)) {
        let a = arg(depth),
          b = arg(depth);
        if (!a || !b) throw Error("Complete the numerator and denominator.");
        return "((" + a + ")/(" + b + "))";
      }
      if (cmd === "sqrt") {
        ws();
        if (s[pos] === "[") {
          pos++;
          let end = s.indexOf("]", pos);
          if (end < 0 || s.slice(pos, end).trim() !== "2")
            throw Error("Only square roots are supported.");
          pos = end + 1;
        }
        return "sqrt(" + arg(depth) + ")";
      }
      if (
        [
          "left",
          "right",
          "mleft",
          "mright",
          "big",
          "Big",
          "bigl",
          "bigr",
          "Bigl",
          "Bigr",
          "biggl",
          "biggr",
          "Biggl",
          "Biggr",
        ].includes(cmd)
      ) {
        ws();
        if (s[pos] === ".") pos++;
        return "";
      }
      if (["cdot", "times", "ast"].includes(cmd)) return "*";
      if (cmd === "div") return "/";
      if (["vert", "lvert", "rvert", "mid", "|"].includes(cmd)) return "|";
      if (
        [
          "mathopen",
          "mathclose",
          "mathord",
          "mathbin",
          "mathrm",
          "mathbf",
          "mathit",
          "mathnormal",
          "text",
          "operatorname",
          "ensuremath",
          "mathsf",
        ].includes(cmd)
      )
        return arg(depth);
      if (
        [
          "displaystyle",
          "textstyle",
          "scriptstyle",
          "scriptscriptstyle",
          "limits",
          "nolimits",
          ",",
          ";",
          "!",
          " ",
          ":",
          "quad",
          "qquad",
          "enspace",
          "thinspace",
        ].includes(cmd)
      )
        return "";
      if (
        cmd === "placeholder" ||
        cmd === "square" ||
        cmd === "box" ||
        cmd === "Box"
      )
        throw Error("Fill every blank in the expression before checking.");
      if (["{", "}"].includes(cmd)) return cmd === "{" ? "(" : ")";
      throw Error("Unsupported LaTeX command: \\" + cmd);
    }
    if (c === "{") {
      let a = seq(depth + 1, true);
      if (s[pos++] !== "}") throw Error("Unclosed brace.");
      return "(" + a + ")";
    }
    if (c === "^") {
      ws();
      if (s[pos] === "(" || s[pos] === "-" || s[pos] === "+") return "^";
      let a = arg(depth);
      return "^(" + a + ")";
    }
    if (c === "}") throw Error("Unexpected closing brace.");
    return c;
  }
  function seq(depth = 0, inside = false) {
    let out = "";
    while (pos < s.length && !(inside && s[pos] === "}")) {
      out += token(depth);
      if (out.length > 2400) throw Error("Expression is too long.");
    }
    return out;
  }
  // Plain-text caret syntax is also supported, including signed and multi-digit exponents.
  // Only TeX input needs single-token exponent semantics. Braced exponents work in both modes.
  const isTex = /\\|[{}]/.test(s);
  if (!isTex) {
    s = s.toLowerCase();
  } else {
    s = seq().toLowerCase();
  }
  s = s
    .replace(/[{}\[\]]/g, (c) => (c === "{" || c === "[" ? "(" : ")"))
    .replace(/(\d),(?=\d)/g, "$1.")
    .replace(/\s+/g, "");
  if (s.includes("="))
    throw Error("Enter only the expression on the right of the equals sign.");
  if (s.length > 2400) throw Error("Answer is too long.");
  return s;
}
function parse(raw) {
  const s = normalize(raw);
  let pos = 0,
    steps = 0;
  function tick() {
    if (++steps > 250) throw Error("Expression is too complex.");
  }
  function atom() {
    tick();
    const c = s[pos];
    if (c === "(") {
      pos++;
      let a = sum();
      if (s[pos++] !== ")") throw Error("Missing closing parenthesis.");
      return { k: "group", a };
    }
    if (c === "|") {
      pos++;
      let a = sum(true);
      if (s[pos++] !== "|") throw Error("Missing closing absolute-value bar.");
      return { k: "abs", a };
    }
    for (const name of ["sqrt", "abs"])
      if (s.startsWith(name, pos)) {
        pos += name.length;
        if (s[pos] !== "(") throw Error("Use " + name + "(...).");
        pos++;
        let a = sum();
        if (s[pos++] !== ")") throw Error("Missing closing parenthesis.");
        return { k: name, a };
      }
    if (c === "√") {
      pos++;
      return { k: "sqrt", a: atom() };
    }
    const n = s.slice(pos).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
    if (n) {
      pos += n[0].length;
      if (n[0].length > 35) throw Error("Number too large.");
      return { k: "num", v: n[0] };
    }
    if (SYMBOLS.includes(c)) {
      pos++;
      return { k: "var", v: c };
    }
    throw Error("Expected a number, variable, or parenthesized expression.");
  }
  function power() {
    let a = atom();
    if (s[pos] === "^") {
      pos++;
      a = { k: "^", a, b: unary() };
    }
    return a;
  }
  function unary() {
    tick();
    if (s[pos] === "+" || s[pos] === "-") {
      let op = s[pos++];
      return { k: op === "+" ? "plus" : "neg", a: unary() };
    }
    return power();
  }
  function startsAtom() {
    return (
      !!s[pos] &&
      (/[0-9.(√]/.test(s[pos]) ||
        SYMBOLS.includes(s[pos]) ||
        s.startsWith("sqrt", pos) ||
        s.startsWith("abs", pos))
    );
  }
  function prod(stopBar = false) {
    let a = unary();
    while (pos < s.length) {
      let op = s[pos];
      if (op === "*" || op === "/") {
        pos++;
        a = { k: op, a, b: unary(), explicit: true };
      } else if (startsAtom() || (!stopBar && op === "|")) {
        a = { k: "*", a, b: unary(), explicit: false };
      } else break;
      tick();
    }
    return a;
  }
  function sum(stopBar = false) {
    let a = prod(stopBar);
    while (s[pos] === "+" || s[pos] === "-") {
      let op = s[pos++];
      a = { k: op, a, b: prod(stopBar) };
      tick();
    }
    return a;
  }
  if (!s) throw Error("Enter an answer.");
  let a = sum();
  if (pos !== s.length) throw Error("Unexpected symbol: " + s[pos]);
  return a;
}
function constant(n) {
  return n === 0n ? new Map() : new Map([[ZERO_KEY, n]]);
}
function pconst(p) {
  return p.size === 0
    ? 0n
    : p.size === 1 && p.has(ZERO_KEY)
      ? p.get(ZERO_KEY)
      : null;
}
function pcheck(p) {
  if (p.size > 280) throw Error("Expression is too complex.");
  for (let v of p.values())
    if (v.toString(2).length > 4096) throw Error("Number too large.");
  return p;
}
function padd(a, b, sgn = 1n) {
  let c = new Map(a);
  for (let [k, v] of b) {
    let n = (c.get(k) || 0n) + sgn * v;
    if (n) c.set(k, n);
    else c.delete(k);
  }
  return pcheck(c);
}
function pmul(a, b) {
  if (a.size * b.size > 20000) throw Error("Expression is too complex.");
  let c = new Map();
  for (let [ka, va] of a)
    for (let [kb, vb] of b) {
      let A = ka.split(",").map(Number),
        B = kb.split(",").map(Number);
      let v = A.map((x, i) => x + B[i]);
      if (v.reduce((s, x) => s + x, 0) > 40) throw Error("Power is too large.");
      let k = v.join(","),
        n = (c.get(k) || 0n) + va * vb;
      if (n) c.set(k, n);
      else c.delete(k);
    }
  return pcheck(c);
}
function pneg(a) {
  return new Map([...a].map(([k, v]) => [k, -v]));
}
function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) {
    let t = a % b;
    a = b;
    b = t;
  }
  return a || 1n;
}
function rat(n, d = constant(1n)) {
  if (!d.size) throw Error("Division by zero.");
  let a = pconst(n),
    b = pconst(d);
  if (a !== null && b !== null) {
    let g = gcd(a, b);
    a /= g;
    b /= g;
    if (b < 0n) {
      a = -a;
      b = -b;
    }
    return { n: constant(a), d: constant(b) };
  }
  return { n, d };
}
function radd(a, b, sgn = 1n) {
  return rat(padd(pmul(a.n, b.d), pmul(b.n, a.d), sgn), pmul(a.d, b.d));
}
function rmul(a, b) {
  return rat(pmul(a.n, b.n), pmul(a.d, b.d));
}
function rdiv(a, b) {
  return rat(pmul(a.n, b.d), pmul(a.d, b.n));
}
function rneg(a) {
  return rat(pneg(a.n), a.d);
}
function rpow(a, k) {
  if (k === 0 && a.n.size === 0)
    throw Error("Zero to the zeroth power is not defined here.");
  if (k < 0) return rpow(rat(a.d, a.n), -k);
  let r = rat(constant(1n));
  while (k) {
    if (k % 2) r = rmul(r, a);
    k = Math.floor(k / 2);
    if (k) a = rmul(a, a);
  }
  return r;
}
function exactSqrt(n) {
  if (n < 0n) throw Error("Not defined over the real numbers.");
  if (n < 2n) return n;
  let a = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  while (true) {
    let b = (a + n / a) / 2n;
    if (b >= a) break;
    a = b;
  }
  if (a * a !== n)
    throw Error("Only exact rational square roots are supported.");
  return a;
}
function evalAst(a, env = {}, depth = 0) {
  if (depth > 70) throw Error("Expression too deeply nested.");
  const E = (x) => evalAst(x, env, depth + 1);
  switch (a.k) {
    case "group":
    case "plus":
      return E(a.a);
    case "num": {
      let [i, f = ""] = a.v.split(".");
      return rat(
        constant(BigInt((i || "0") + f)),
        constant(10n ** BigInt(f.length)),
      );
    }
    case "var": {
      if (Object.hasOwn(env, a.v)) return env[a.v];
      let v = SYMBOLS.map((x) => (x === a.v ? 1 : 0)).join(",");
      return rat(new Map([[v, 1n]]));
    }
    case "neg":
      return rneg(E(a.a));
    case "+":
      return radd(E(a.a), E(a.b));
    case "-":
      return radd(E(a.a), E(a.b), -1n);
    case "*":
      return rmul(E(a.a), E(a.b));
    case "/":
      return rdiv(E(a.a), E(a.b));
    case "^": {
      let p = E(a.b),
        n = pconst(p.n),
        d = pconst(p.d);
      if (
        n === null ||
        d === null ||
        n % d !== 0n ||
        n / d > 10n ||
        n / d < -10n
      )
        throw Error("Use an integer exponent between -10 and 10.");
      return rpow(E(a.a), Number(n / d));
    }
    case "abs":
    case "sqrt": {
      let a1 = E(a.a),
        n = pconst(a1.n),
        d = pconst(a1.d);
      if (n === null || d === null)
        throw Error(
          "Use a numeric argument for absolute value or square root.",
        );
      if (a.k === "abs") return rat(constant(n < 0n ? -n : n), constant(d));
      return rat(constant(exactSqrt(n)), constant(exactSqrt(d)));
    }
    default:
      throw Error("Unsupported expression.");
  }
}
function value(s, env = {}) {
  return evalAst(parse(s), env);
}
function same(a, b) {
  return padd(pmul(a.n, b.d), pmul(b.n, a.d), -1n).size === 0;
}
function undefinedWord(s) {
  let t = String(s).trim();
  try {
    t = normalize(t);
  } catch {}
  return /^(undefined|notdefined|doesnotexist|dne|indefini|nondefini|nondefinie|indefinido|nodefinido)$/.test(
    t
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\s-]/g, ""),
  );
}
function equivalent(a, b) {
  if (undefinedWord(a) || undefinedWord(b))
    return undefinedWord(a) && undefinedWord(b);
  try {
    return same(value(a), value(b));
  } catch {
    return false;
  }
}
function grade(raw, q) {
  if (undefinedWord(raw)) {
    return { correct: undefinedWord(q.answer), valid: true };
  }
  try {
    let r = value(raw);
    return {
      correct: !undefinedWord(q.answer) && same(r, value(q.answer)),
      valid: true,
    };
  } catch (e) {
    return { correct: false, valid: false, error: e.message };
  }
}
// Native MathML, built exclusively with safe DOM methods.
const MNS = "http://www.w3.org/1998/Math/MathML";
function mn(tag, text) {
  const n = document.createElementNS(MNS, tag);
  if (text !== undefined) n.textContent = text;
  return n;
}
function mrow(...items) {
  const n = mn("mrow");
  n.append(...items);
  return n;
}
function mathAst(a) {
  const op = (t) => mn("mo", t);
  const f = (x) => mathAst(x);
  switch (a.k) {
    case "num":
      return mn("mn", a.v);
    case "var":
      return mn("mi", a.v);
    case "group":
      return mrow(op("("), f(a.a), op(")"));
    case "neg":
      return mrow(op("−"), f(a.a));
    case "plus":
      return mrow(op("+"), f(a.a));
    case "+":
    case "-":
      return mrow(f(a.a), op(a.k === "-" ? "−" : "+"), f(a.b));
    case "*":
      return a.explicit ? mrow(f(a.a), op("·"), f(a.b)) : mrow(f(a.a), f(a.b));
    case "/": {
      let n = mn("mfrac");
      n.append(f(a.a), f(a.b));
      return n;
    }
    case "^": {
      let n = mn("msup");
      n.append(f(a.a), a.b.k === "group" ? f(a.b.a) : f(a.b));
      return n;
    }
    case "abs":
      return mrow(op("|"), f(a.a), op("|"));
    case "sqrt": {
      let n = mn("msqrt");
      n.append(f(a.a));
      return n;
    }
    default:
      return mn("mtext", "?");
  }
}
function astToLatex(a) {
  const f = astToLatex;
  const inner = (x) => (x.k === "group" ? f(x.a) : f(x));
  switch (a.k) {
    case "num":
    case "var":
      return a.v;
    case "group":
      return "\\left(" + f(a.a) + "\\right)";
    case "neg":
      return "-" + f(a.a);
    case "plus":
      return "+" + f(a.a);
    case "+":
    case "-":
      return f(a.a) + a.k + f(a.b);
    case "*":
      return f(a.a) + (a.explicit ? "\\cdot " : "") + f(a.b);
    case "/":
      return "\\frac{" + inner(a.a) + "}{" + inner(a.b) + "}";
    case "^":
      return f(a.a) + "^{" + inner(a.b) + "}";
    case "abs":
      return "\\left|" + f(a.a) + "\\right|";
    case "sqrt":
      return "\\sqrt{" + f(a.a) + "}";
    default:
      throw Error("Unsupported mathematical expression");
  }
}
function toLatex(s) {
  return String(s)
    .split(/(!=|=)/)
    .map((p) =>
      p === "="
        ? "="
        : p === "!="
          ? "\\ne "
          : undefinedWord(p)
            ? "\\text{undefined}"
            : p.trim()
              ? astToLatex(parse(p))
              : "",
    )
    .join("");
}
let renderFallbackCount = 0;
function math(s) {
  let el = document.createElement("span");
  el.className = "math-typeset";
  el.setAttribute("aria-label", s);
  try {
    const tex = toLatex(s);
    el.dataset.latex = tex;
    window.katex.render(tex, el, {
      output: "mathml",
      displayMode: false,
      throwOnError: true,
      strict: "error",
      trust: false,
    });
    return el;
  } catch (err) {
    renderFallbackCount++;
    let m = mn("math");
    m.setAttribute("aria-label", s);
    try {
      const parts = s.split(/(!=|=)/);
      for (const p of parts) {
        if (p === "=" || p === "!=") m.append(mn("mo", p === "=" ? "=" : "≠"));
        else if (undefinedWord(p)) m.append(mn("mtext", "undefined"));
        else if (p.trim()) m.append(mathAst(parse(p)));
      }
    } catch {
      m.replaceChildren(mn("mtext", s));
    }
    el.append(m);
    return el;
  }
}
function ungroup(a) {
  while (a.k === "group" || a.k === "plus") a = a.a;
  return a;
}
function signedNumber(a) {
  a = ungroup(a);
  return a.k === "num" || (a.k === "neg" && ungroup(a.a).k === "num");
}
function isNumericFinal(a) {
  a = ungroup(a);
  if (signedNumber(a)) return true;
  if (a.k === "neg") a = ungroup(a.a);
  return a.k === "/" && signedNumber(a.a) && signedNumber(a.b);
}
function expandedTerms(a) {
  a = ungroup(a);
  if (a.k === "+" || a.k === "-")
    return [...expandedTerms(a.a), ...expandedTerms(a.b)];
  return [a];
}
function monomialShape(a) {
  a = ungroup(a);
  switch (a.k) {
    case "num":
    case "var":
      return true;
    case "neg":
      return monomialShape(a.a);
    case "*":
      return monomialShape(a.a) && monomialShape(a.b);
    case "/":
      return monomialShape(a.a) && signedNumber(a.b);
    case "^":
      return ungroup(a.a).k === "var" && signedNumber(a.b);
    default:
      return false;
  }
}
function expandedFinal(a) {
  let seen = new Set();
  for (let t of expandedTerms(a)) {
    if (!monomialShape(t)) return false;
    let r = evalAst(t);
    if (pconst(r.d) === null || r.n.size > 1) return false;
    for (let key of r.n.keys()) {
      if (seen.has(key)) return false;
      seen.add(key);
    }
  }
  return true;
}
function taskType(q) {
  if (undefinedWord(q.answer)) return "evaluate";
  let r = value(q.answer);
  if (pconst(r.n) !== null && pconst(r.d) !== null) return "evaluate";
  if (q.cat === "group") return "substitute";
  return pconst(r.d) !== null ? "expand" : "substitute";
}
function checkAnswer(raw, q) {
  let result = grade(raw, q);
  if (!result.valid || !result.correct || undefinedWord(raw)) return result;
  let a = parse(raw),
    type = taskType(q);
  if (type === "evaluate" && !isNumericFinal(a))
    return {
      ...result,
      form: false,
      error:
        "Equivalent so far. Evaluate the expression to a final number or fraction.",
    };
  if (type === "expand" && !expandedFinal(a))
    return {
      ...result,
      form: false,
      error:
        "Equivalent so far. Expand the parentheses and collect like terms.",
    };
  return { ...result, form: true };
}

export {
  normalize,
  parse,
  value,
  equivalent,
  grade,
  undefinedWord,
  toLatex,
  math,
  taskType,
  checkAnswer,
  renderFallbackCount,
};
