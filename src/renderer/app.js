import { createProgressStore } from "./progress-store.js";
import { createPracticeClock,questionReportButton } from "./practice-activity.js";
import { assessmentFeedback } from "./assessment-feedback.js";
import { createDraftSaveController,changedProgressKeys,rebaseProgress } from "./draft-save-controller.js";
import { renderSettingsPage, syncSettingsPage, settingsIcon } from "./settings.js";
import { createFigurePreview } from "./figure-preview.js";
import { createAdaptiveLesson } from "./adaptive-lesson.js";
import { newLesson } from "./adaptive-lesson-model.js";
import { COURSE_ITEMS, SKILL_MAP } from "./course-items.js";
import * as courseEngine from "./course-model.js";
import * as multipartEngine from "./multipart-model.js";
import { createMultipartPractice } from "./multipart-view.js";
import * as examEngine from "./exam-model.js";
import * as topicEngine from "./topic-practice.js";
import { createExamPractice } from "./exam-view.js";
import { SCIENCES_PO_TOPIC_PAPERS,SCIENCES_PO_EXAM_PAPERS } from "./sciences-po-papers.js";
import { EXAM_PAPERS,EXAM_LEGACY_PAPERS } from "./exam-papers.js";
import { COMPOUND_PROBLEMS } from "./compound-problem.js";
import { PROBLEM } from "./multipart-problem.js";
import { REASONING_PROBLEM } from "./reasoning-problem.js";
import { LESSON_ITEMS } from "./adaptive-lesson-model.js";
import { courseResponseExpectation,renderResponseExpectation } from "./response-expectations.js";
import { coursePicker, renderCourseHome, renderCourseSetup, bindSkillBrowser } from "./course-view.js";
import "./vendor/mathlive-0.111.4.js";
import "./vendor/katex-0.16.27.js";
import { CATEGORIES, BANK } from "./content.js";
import {
  normalize,
  parse,
  equivalent,
  undefinedWord,
  toLatex,
  math,
  taskType,
  checkAnswer,
} from "./math.js";
// MathLive input, local iframe keyboard, and an independently usable in-page keypad.
let mathLiveState = "loading",
  keyboardHooked = null,
  keyboardMode = null,
  nativeKeyboardTimer = null;
const embedded = window.self !== window.top;
let localKeyboardInitialized = false;
function isMathLive(field = $("#answer")) {
  return field?.tagName === "MATH-FIELD" && !!customElements.get("math-field");
}
function getAnswerValue() {
  const f = $("#answer");
  if (!f) return "";
  return String(
    isMathLive(f) && typeof f.getValue === "function"
      ? f.getValue("latex")
      : (f.value ?? ""),
  );
}
function setAnswerValue(raw) {
  const field = $("#answer");
  if (!field) return;
  if (isMathLive(field)) {
    if (undefinedWord(raw)) field.value = "\\text{undefined}";
    else {
      try {
        field.value = toLatex(raw);
      } catch {
        field.value = String(raw);
      }
    }
  } else field.value = String(raw);
}
function refreshInput() {
  let input = $("#answer");
  if (!input) return;
  let p = $("#preview");
  p.replaceChildren();
  $("#form-feedback").hidden = true;
  if (!isMathLive(input) && input.value.trim()) {
    try {
      parse(input.value);
      let label = document.createElement("span");
      label.textContent = "";
      label.className = "syntax";
      p.append(math(input.value));
    } catch {
      if (undefinedWord(input.value)) p.append(math("undefined"));
    }
  }
}
function nativeKeyboard() {
  try {
    return window.mathVirtualKeyboard || null;
  } catch {
    return null;
  }
}
function nativeVisible(vk = nativeKeyboard()) {
  try {
    return !!vk?.visible && vk.boundingRect?.height > 0;
  } catch {
    return false;
  }
}
function showBackup(open) {
  let keys = $("#fallback-keys"),
    btn = $("#keyboard-toggle"),
    backup = $("#backup-keyboard");
  if (keys) keys.hidden = !open;
  if (backup) backup.setAttribute("aria-expanded", String(open));
  if (btn) btn.setAttribute("aria-expanded", String(open || nativeVisible()));
}
function updateKeyboardGeometry() {
  const vk = nativeKeyboard(),
    open = nativeVisible(vk),
    fallback = $("#fallback-keys");
  document.body.classList.toggle("keyboard-open", open);
  document.body.style.setProperty(
    "--keyboard-height",
    (open ? vk.boundingRect.height + 12 : 0) + "px",
  );
  $("#keyboard-toggle")?.setAttribute(
    "aria-expanded",
    String(open || (!!fallback && !fallback.hidden)),
  );
  if (!open) return;
  requestAnimationFrame(() => {
    const form = $("#answer-form");
    if (!form || !nativeVisible(vk)) return;
    const excess =
      form.getBoundingClientRect().bottom - vk.boundingRect.top + 12;
    if (excess > 0)
      window.scrollBy({ top: Math.ceil(excess), behavior: "instant" });
  });
}
function hideMathKeyboard() {
  clearTimeout(nativeKeyboardTimer);
  nativeKeyboardTimer = null;
  try {
    nativeKeyboard()?.hide();
  } catch {}
  document.body.classList.remove("keyboard-open");
  showBackup(false);
  $("#keyboard-toggle")?.setAttribute("aria-expanded", "false");
}
function updateEditorStatus() {
  let el = $("#editor-status"),
    b = $("#backup-keyboard");
  if (b) b.hidden = !isMathLive();
  if (el)
    el.textContent = isMathLive()
      ? "MathLive · LaTeX input"
      : mathLiveState === "loading"
        ? "MathLive loading · keypad ready"
        : "Offline input · built-in keypad";
}
function bindEditor(field) {
  field.addEventListener("input", refreshInput);
  field.addEventListener(
    "keydown",
    (ev) => {
      if (ev.key === "Enter" && !ev.isComposing) {
        ev.preventDefault();
        ev.stopPropagation();
        submitAnswer();
      }
    },
    true,
  );
  if (!isMathLive(field)) return;
  field.addEventListener("beforeinput", (ev) => {
    if (ev.inputType === "insertLineBreak" || ev.data === "insertLineBreak") {
      ev.preventDefault();
      submitAnswer();
    }
  });
  field.addEventListener("pointerup", (ev) => {
    if (
      ev.pointerType !== "touch" ||
      session?.answered ||
      !$("#fallback-keys")?.hidden ||
      nativeVisible()
    )
      return;
    if (
      ev
        .composedPath()
        .some((el) => el.getAttribute?.("part") === "virtual-keyboard-toggle")
    )
      return;
    toggleMathKeyboard();
  });
}
const algebraKeyboard = {
  label: "Algebra",
  displayShiftedKeycaps: false,
  layers: [
    {
      id: "epsilon-algebra",
      rows: [
        ["7", "8", "9", "+", "-", "(", ")"],
        [
          "4",
          "5",
          "6",
          "\\times",
          "x",
          "y",
          { label: "[backspace]", width: 1 },
        ],
        [
          "1",
          "2",
          "3",
          { latex: "\\frac{#@}{#?}" },
          "a",
          "b",
          { label: "[right]", width: 1 },
        ],
        [
          "0",
          "[.]",
          { latex: "#@^2" },
          { latex: "#@^{#?}" },
          { latex: "\\sqrt{#0}" },
          { label: "[left]", width: 1 },
          {
            label: "✓",
            tooltip: "Check answer",
            class: "action",
            command: ["performWithFeedback", "commit"],
          },
        ],
      ],
    },
  ],
};
const reasoningKeyboard = {
  ...algebraKeyboard,
  label: "Writing",
  layers: algebraKeyboard.layers.map(layer => ({
    ...layer, id: "epsilon-reasoning",
    rows: layer.rows.map(row => row.map(key =>
      typeof key === "object" && key.tooltip === "Check answer"
        ? { ...key, label: "↵", tooltip: "New line" } : key)),
  })),
};
const navigationKeyboard = (label,id,tooltip) => ({
  ...algebraKeyboard,label,layers:algebraKeyboard.layers.map(layer=>({...layer,id,
    rows:layer.rows.map(row=>row.map(key=>typeof key==="object"&&key.tooltip==="Check answer"?{...key,label:"→",tooltip}:key))
  }))
});
const tableKeyboard=navigationKeyboard("Table","epsilon-table","Next cell");
const examKeyboard=navigationKeyboard("Exam","epsilon-exam","Next question");
const setKeyboard={
  label:"Sets",displayShiftedKeycaps:false,
  layers:[{id:"epsilon-sets",rows:[
    ["7","8","9","-","[","]","(",")"],
    ["4","5","6",{latex:"\\frac{#@}{#?}"},{latex:"\\infty"},{latex:"\\cup"},{latex:"\\setminus"},{label:"[backspace]"}],
    ["1","2","3",",",";",{latex:"\\{"},{latex:"\\}"},{latex:"\\mathbb{R}"}],
    ["0","[.]",{latex:"\\varnothing"},{label:"[left]"},{label:"[right]"},{label:"✓",tooltip:"Check answer",class:"action",command:["performWithFeedback","commit"]}]
  ]}]
};
function configureNativeKeyboard(mode = "answer") {
  const vk = nativeKeyboard();
  const selectedMode = ["reasoning","table","exam","set"].includes(mode) ? mode : "answer";
  if (!vk || keyboardHooked === vk && keyboardMode === selectedMode) return vk;
  try {
    if (embedded) vk.container = document.body;
    vk.layouts = [{reasoning:reasoningKeyboard,table:tableKeyboard,exam:examKeyboard,set:setKeyboard,answer:algebraKeyboard}[selectedMode], "symbols", "alphabetic"];
    if (keyboardHooked !== vk) vk.addEventListener("geometrychange", updateKeyboardGeometry);
    keyboardHooked = vk;
    keyboardMode = selectedMode;
  } catch {}
  return vk;
}
function enableMathLiveEditor() {
  let input = $("#answer");
  if (
    !input ||
    isMathLive(input) ||
    session?.answered ||
    mathLiveState !== "ready"
  )
    return;
  let draft = input.value,
    focused = document.activeElement === input,
    backupWasOpen = !$("#fallback-keys").hidden;
  if (embedded && !localKeyboardInitialized) {
    try {
      if (
        typeof window.MathLive?.initVirtualKeyboardInCurrentBrowsingContext ===
        "function"
      ) {
        window.MathLive.initVirtualKeyboardInCurrentBrowsingContext();
        localKeyboardInitialized = true;
      }
    } catch {}
  }
  let f = document.createElement("math-field");
  f.id = "answer";
  f.className = "answer-field";
  f.setAttribute("aria-label", "Your mathematical answer");
  f.setAttribute("aria-describedby", "syntax");
  f.mathVirtualKeyboardPolicy = embedded ? "sandboxed" : "manual";
  f.smartMode = false;
  f.smartFence = true;
  input.replaceWith(f);
  configureNativeKeyboard();
  setAnswerValue(draft);
  bindEditor(f);
  showBackup(backupWasOpen);
  refreshInput();
  updateEditorStatus();
  if (focused) f.focus({ preventScroll: true });
}
const KEY_ROWS = [
  ["7", "8", "9", "+", "−", "("],
  ["4", "5", "6", "×", "÷", ")"],
  ["1", "2", "3", "x", "y", "z"],
  ["0", ".", "a", "b", "c", "⌫"],
  ["fraction", "□²", "□³", "power", "√", "abs"],
  ["←", "→", "Clear", "Check"],
];
const KEY_LABELS = {
  fraction: "Fraction",
  power: "Power",
  abs: "Absolute value",
  "⌫": "Backspace",
  "□²": "Square",
  "□³": "Cube",
  "√": "Square root",
  "←": "Move left",
  "→": "Move right",
};
function setupAnswerEditor() {
  for (const control of document.querySelectorAll(".editor-tools button")) {
    control.addEventListener("pointerdown", (ev) => ev.preventDefault());
  }
  let field = $("#answer");
  bindEditor(field);
  let keys = $("#fallback-keys");
  keys.replaceChildren(
    ...KEY_ROWS.flat().map((k) => {
      let b = document.createElement("button");
      b.type = "button";
      b.dataset.action = "key";
      b.dataset.key = k;
      b.setAttribute("aria-label", KEY_LABELS[k] || k);
      if (k === "fraction") b.append(math("1/2"));
      else if (k === "power") b.textContent = "□ⁿ";
      else if (k === "abs") b.textContent = "|□|";
      else b.textContent = k;
      b.addEventListener("pointerdown", (ev) => ev.preventDefault());
      return b;
    }),
  );
  enableMathLiveEditor();
  updateEditorStatus();
}
function insertFallbackKey(key) {
  let f = $("#answer");
  if (!f || session?.answered) return;
  if (key === "Check") {
    submitAnswer();
    return;
  }
  if (isMathLive(f)) {
    f.focus({ preventScroll: true });
    if (key === "Clear") f.value = "";
    else if (key === "⌫") f.executeCommand("deleteBackward");
    else if (key === "←" || key === "→")
      f.executeCommand(key === "←" ? "moveToPreviousChar" : "moveToNextChar");
    else {
      const tex =
        {
          "−": "-",
          "×": "\\times",
          "÷": "\\div",
          fraction: "\\frac{#?}{#?}",
          "□²": "^{2}",
          "□³": "^{3}",
          power: "^{#?}",
          "√": "\\sqrt{#?}",
          abs: "\\left|#?\\right|",
        }[key] ?? key;
      f.insert(tex, { format: "latex", selectionMode: "placeholder" });
    }
    refreshInput();
    return;
  }
  let a = f.selectionStart ?? f.value.length,
    b = f.selectionEnd ?? a;
  if (key === "Clear") {
    f.value = "";
    refreshInput();
    f.focus();
    return;
  }
  if (key === "←" || key === "→") {
    let pos = Math.min(
      f.value.length,
      Math.max(0, key === "←" ? a - 1 : b + 1),
    );
    f.focus();
    f.setSelectionRange(pos, pos);
    return;
  }
  let text =
    {
      "−": "-",
      "×": "*",
      "÷": "/",
      "□²": "^2",
      "□³": "^3",
      power: "^",
      "√": "sqrt()",
      abs: "||",
      fraction: "\\frac{}{}",
    }[key] ?? key;
  let offset = null;
  if (key === "fraction") {
    let selected = f.value.slice(a, b);
    text = "\\frac{" + selected + "}{}";
    offset = selected ? text.length - 1 : 6;
  } else if (key === "√") {
    let selected = f.value.slice(a, b);
    text = "sqrt(" + selected + ")";
    offset = selected ? text.length : 5;
  } else if (key === "abs") {
    let selected = f.value.slice(a, b);
    text = "|" + selected + "|";
    offset = selected ? text.length : 1;
  }
  if (key === "⌫") {
    text = "";
    if (a === b) a = Math.max(0, a - 1);
  }
  f.setRangeText(text, a, b, "end");
  refreshInput();
  f.focus({ preventScroll: true });
  if (offset !== null) f.setSelectionRange(a + offset, a + offset);
}
function toggleBackupKeyboard() {
  if (session?.answered) return;
  let f = $("#answer"),
    panel = $("#fallback-keys");
  if (!f || !panel) return;
  let open = panel.hidden;
  clearTimeout(nativeKeyboardTimer);
  try {
    nativeKeyboard()?.hide();
  } catch {}
  showBackup(open);
  if (open) f.focus({ preventScroll: true });
}
function toggleMathKeyboard() {
  if (session?.answered) return;
  let f = $("#answer"),
    panel = $("#fallback-keys");
  if (!f || !panel) return;
  clearTimeout(nativeKeyboardTimer);
  if (!panel.hidden || nativeVisible()) {
    hideMathKeyboard();
    return;
  }
  if (isMathLive(f)) {
    try {
      f.focus({ preventScroll: true });
      let vk = configureNativeKeyboard();
      if (vk) {
        vk.show({ animate: false });
        $("#keyboard-toggle").setAttribute("aria-expanded", "true");
        updateKeyboardGeometry();
        if (nativeVisible(vk)) return;
        nativeKeyboardTimer = setTimeout(() => {
          if ($("#answer") !== f || session?.answered) return;
          if (!nativeVisible(vk)) {
            try {
              vk.hide();
            } catch {}
            showBackup(true);
          } else updateKeyboardGeometry();
        }, 350);
        return;
      }
    } catch (err) {
      console.warn("Native keyboard unavailable; showing in-page keypad.", err);
    }
  }
  showBackup(true);
  f.focus({ preventScroll: true });
}
function loadMathLive() {
  const editor = globalThis.MathfieldElement;
  if (!editor || !customElements.get("math-field")) {
    mathLiveState = "offline";
    updateEditorStatus();
    return;
  }
  editor.fontsDirectory = null;
  editor.soundsDirectory = null;
  mathLiveState = "ready";
  enableMathLiveEditor();
  updateEditorStatus();
}

const MINUTE = 60000,
  DAY = 86400000;
const INTERVALS = [
  2 * MINUTE,
  10 * MINUTE,
  DAY,
  3 * DAY,
  7 * DAY,
  14 * DAY,
  30 * DAY,
];
const WEIGHTS = [0, 20, 40, 60, 78, 90, 100];
const RANKS = [
  { name: "Bronze", min: 0, color: "#a56b43" },
  { name: "Silver", min: 20, color: "#8794a4" },
  { name: "Gold", min: 50, color: "#d5a500" },
  { name: "Platinum", min: 100, color: "#389b91" },
  { name: "Diamond", min: 175, color: "#5688d9" },
  { name: "Master", min: 300, color: "#9b6bd3" },
  { name: "Grandmaster", min: 500, color: "#e97847" },
];
const QMAP = Object.fromEntries(BANK.map((q) => [q.id, q]));
const CMAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const root = document.querySelector("#main");
const $ = (s) => document.querySelector(s);
const esc = (x) =>
  String(x).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const e = esc;
const newState = () => ({
  version: 1,
  records: {},
  xp: 0,
  wins: 0,
  attempts: 0,
  independent: 0,
  reviews: 0,
  recoveries: 0,
  answerStreak: 0,
  bestAnswerStreak: 0,
  daily: { date: "", wins: 0 },
  followUps: [],
  days: [],
  earned: {},
  settings: { sound: true, size: 12, theme: "system", dailyGoal: 5 },
});
let state = newState(),
  view = "overview",
  session = null,
  screenMode = "setup",
  hinted = false,
  toastTimer;
function int(v, max = 1e9) {
  return Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : 0;
}
function dayKey(t = Date.now()) {
  let d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function dayNumber(s) {
  return Math.round(Date.parse(s) / DAY);
}
function streak() {
  let days = state.days,
    now = dayNumber(dayKey());
  if (!days.length) return 0;
  let last = dayNumber(days[days.length - 1]);
  if (now - last > 1 || now - last < 0) return 0;
  let k = 1;
  for (let i = days.length - 2; i >= 0; i--) {
    let d = dayNumber(days[i]);
    if (last - d !== 1) break;
    last = d;
    k++;
  }
  return k;
}
function bestStreak() {
  let best = 0,
    n = 0,
    prev = -Infinity;
  for (let s of state.days) {
    let d = dayNumber(s);
    n = d - prev === 1 ? n + 1 : 1;
    best = Math.max(best, n);
    prev = d;
  }
  return best;
}
function catStats(id, now = Date.now()) {
  let qs = BANK.filter((q) => q.cat === id),
    rs = qs.map((q) => state.records[q.id]);
  return {
    total: qs.length,
    seen: rs.filter(Boolean).length,
    due: rs.filter((r) => r && r.due <= now).length,
    mastery: Math.round(
      rs.reduce((a, r) => a + WEIGHTS[r?.stage || 0], 0) / qs.length,
    ),
    accuracy: rs.reduce((a, r) => a + (r?.correct || 0), 0),
    attempts: rs.reduce((a, r) => a + (r?.attempts || 0), 0),
  };
}
function overall(now = Date.now()) {
  let rs = BANK.map((q) => state.records[q.id]).filter(Boolean);
  return {
    due: rs.filter((r) => r.due <= now).length,
    new: BANK.length - rs.length,
    seen: rs.length,
    mistakes: rs.filter((r) => r.last !== "correct").length,
    mastery: Math.round(
      BANK.reduce((s, q) => s + WEIGHTS[state.records[q.id]?.stage || 0], 0) /
        BANK.length,
    ),
    accuracy: state.attempts
      ? Math.round((100 * state.independent) / state.attempts)
      : null,
    distinct: rs.filter((r) => r.everCorrect).length,
  };
}
function masteryLabel(n) {
  return n === 0
    ? "Not established"
    : n < 40
      ? "Learning"
      : n < 70
        ? "Developing"
        : n < 90
          ? "Proficient"
          : n < 100
            ? "Near mastery"
            : "Mastered";
}
function levelInfo(wins = state.wins) {
  let i = RANKS.findLastIndex((r) => wins >= r.min);
  i = Math.max(0, i);
  let r = RANKS[i],
    next = RANKS[i + 1];
  return {
    level: i + 1,
    name: r.name,
    color: r.color,
    current: wins - r.min,
    needed: next ? next.min - r.min : 0,
    left: next ? next.min - wins : 0,
    pct: next ? (100 * (wins - r.min)) / (next.min - r.min) : 100,
    next: next?.name,
  };
}
function rankMedal(r, extra = "") {
  return `<span class="rank-medal ${extra}" style="--rank:${r.color}" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none"><path d="M13 4h22l-5 15H18L13 4Z" fill="currentColor" opacity=".55"/><path d="M24 13 38 21 38 34 24 42 10 34 10 21Z" fill="currentColor" opacity=".17"/><path d="M24 13 38 21 38 34 24 42 10 34 10 21Z" stroke="currentColor" stroke-width="2"/><path d="m24 20 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8L24 20Z" fill="currentColor"/></svg></span>`;
}
function gameIcon(name, cls = "") {
  let paths = {
    play: '<path d="m9 5 11 7-11 7V5Z" fill="currentColor" stroke="none"/>',
    flame:
      '<path d="M12 3c1 4 5 5 5 9 2-1 2-3 2-3 3 6-1 12-7 12a8 8 0 0 1-8-8c0-3 2-5 4-7 0 3 2 4 2 4 1-2 2-4 2-7Z"/>',
    bolt: '<path d="m13 2-8 12h6l-1 8 9-12h-6l1-8Z"/>',
    target:
      '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    check: '<path d="m5 12 4 4 10-10"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    trophy:
      '<path d="M8 3h8v9a4 4 0 0 1-8 0V3ZM8 5H3v3a5 5 0 0 0 5 5m8-8h5v3a5 5 0 0 1-5 5M12 16v5m-5 0h10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    book: '<path d="M4 5h6a2 2 0 0 1 2 2v13a4 4 0 0 0-3-2H4V5Zm16 0h-6a2 2 0 0 0-2 2v13a4 4 0 0 1 3-2h5V5Z"/>',
  };
  return `<svg class="game-icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.arrow}</svg>`;
}
let REACTION_PHOTOS = {};
const STREAK_MILESTONES = Object.freeze({
  5: "streak-5-thumbs-up",
  10: "streak-10-cool",
  20: "streak-20-rock",
  30: "streak-30-heart",
  50: "streak-50-cool",
  80: "streak-80-shush",
});
function advanceAnswerStreak(kind) {
  const previous = state.answerStreak;
  if (kind === "correct") {
    state.answerStreak = previous + 1;
    state.bestAnswerStreak = Math.max(
      state.bestAnswerStreak,
      state.answerStreak,
    );
    const photo = STREAK_MILESTONES[state.answerStreak];
    return photo
      ? { type: "milestone", count: state.answerStreak, photo }
      : null;
  }
  state.answerStreak = 0;
  if (kind !== "wrong" || previous < 5) return null;
  const photo =
    previous >= 50
      ? "lost-claw"
      : previous >= 30
        ? "lost-point"
        : previous >= 20
          ? "lost-shrug"
          : previous >= 10
            ? "lost-glasses"
            : "lost-pout";
  return { type: "loss", count: previous, photo };
}
function reactionHTML(reaction) {
  if (!reaction || !Object.hasOwn(REACTION_PHOTOS, reaction.photo)) return "";
  const positive = reaction.type === "milestone",
    label = positive ? "Correct in a row" : "Streak lost";
  return `<div class="streak-reaction ${positive ? "is-milestone" : "is-loss"}" role="group" aria-label="${reaction.count} ${positive ? "correct in a row" : "answer streak lost"}"><img src="${e(REACTION_PHOTOS[reaction.photo])}" alt="${positive ? "Celebration photo" : "Streak-loss reaction photo"}" width="128" height="128"><div class="reaction-stat"><div class="reaction-number">${gameIcon("flame")} ${reaction.count}</div><div class="reaction-label">${label}</div></div></div>`;
}
function sessionCombo() {
  return state.answerStreak;
}
function sessionSegments() {
  return `<div class="session-segments" aria-label="${session.results.length} of ${session.queue.length} completed">${session.queue.map((_, i) => `<span class="segment ${i < session.results.length ? session.results[i].kind : i === session.index ? "current" : ""}" title="${i + 1}: ${session.results[i]?.kind || "unanswered"}"></span>`).join("")}</div>`;
}
function hud() {
  return `<span class="hud-stat" title="Correct-answer streak · Best: ${state.bestAnswerStreak}" aria-label="${state.answerStreak} correct in a row, best ${state.bestAnswerStreak}">${gameIcon("flame")} <b>${sessionCombo()}</b></span><span class="hud-stat" title="Total XP">${gameIcon("bolt")} <b>${state.xp}</b></span>`;
}
function rankPanel(l) {
  return `<div class="leveltop">${rankMedal(l)}<div><div class="eyebrow">Level ${l.level}</div><h2>${l.name}</h2><p>${state.wins} ${state.wins === 1 ? "victory" : "victories"}</p></div><div class="rank-xp">${gameIcon("bolt")}<strong>${state.xp}</strong><small>XP</small></div></div><div><div class="barline"><span>${l.next ? l.current + " / " + l.needed + " wins" : "Max rank"}</span><span>${l.next || "Grandmaster"}</span></div>${bar(l.pct)}</div>`;
}
const PRIZE_ART = {
  kiss: new URL("./assets/prizes/kiss.svg", import.meta.url).href,
  hug: new URL("./assets/prizes/hug.svg", import.meta.url).href,
  helicopter: new URL("./assets/prizes/helicopter.svg", import.meta.url).href,
  cookies: new URL("./assets/prizes/cookies.svg", import.meta.url).href,
  pringles: new URL("./assets/prizes/pringles.svg", import.meta.url).href,
  gift: new URL("./assets/prizes/gift.svg", import.meta.url).href,
  badge: new URL("./assets/prizes/badge.svg", import.meta.url).href,
};
const REWARDS = [
  {
    id: "first",
    mark: "1",
    name: "First recall",
    desc: "Complete one exercise without help.",
    prize: "A little kiss",
    art: "kiss",
    threshold: 1,
    test: () => state.independent >= 1,
  },
  {
    id: "ten",
    mark: "10",
    name: "Ten discoveries",
    desc: "Recall ten different exercises correctly.",
    prize: "A hug",
    art: "hug",
    threshold: 10,
    test: () => overall().distinct >= 10,
  },
  {
    id: "twentyfive",
    mark: "25",
    name: "Quarter century",
    desc: "Recall 25 different exercises correctly.",
    prize: "A helicopter spin",
    art: "helicopter",
    threshold: 25,
    test: () => overall().distinct >= 25,
  },
  {
    id: "fifty",
    mark: "50",
    name: "Fifty discoveries",
    desc: "Recall 50 different exercises correctly.",
    prize: "CROUS cookies",
    art: "cookies",
    threshold: 50,
    test: () => overall().distinct >= 50,
  },
  {
    id: "eighty",
    mark: "80",
    name: "Eighty discoveries",
    desc: "Recall 80 different exercises correctly.",
    prize: "Pringles",
    art: "pringles",
    threshold: 80,
    test: () => overall().distinct >= 80,
  },
  {
    id: "review",
    mark: "↻",
    name: "Memory in motion",
    desc: "Complete a scheduled review correctly.",
    test: () => state.reviews >= 1,
  },
  {
    id: "recover",
    mark: "↗",
    name: "Comeback",
    desc: "Correctly recall a previously missed exercise when due.",
    test: () => state.recoveries >= 1,
  },
  {
    id: "three",
    mark: "3",
    name: "Three-day rhythm",
    desc: "Practise on three consecutive days.",
    test: () => bestStreak() >= 3,
  },
  {
    id: "seven",
    mark: "7",
    name: "One-week rhythm",
    desc: "Practise on seven consecutive days.",
    test: () => bestStreak() >= 7,
  },
  {
    id: "allcats",
    mark: "12",
    name: "Complete explorer",
    desc: "Attempt at least one exercise in each of the 12 categories.",
    test: () => CATEGORIES.every((c) => catStats(c.id).seen > 0),
  },
  {
    id: "firstmaster",
    mark: "✓",
    name: "Category mastery",
    desc: "Reach 100% scheduled mastery in one category.",
    test: () => CATEGORIES.some((c) => catStats(c.id).mastery === 100),
  },
  {
    id: "five",
    mark: "V",
    name: "Five strong foundations",
    desc: "Reach at least 70% mastery in five categories.",
    test: () =>
      CATEGORIES.filter((c) => catStats(c.id).mastery >= 70).length >= 5,
  },
  {
    id: "all",
    mark: "107",
    name: "Algebra atlas",
    desc: "Recall every exercise correctly at least once.",
    prize: "Mystery prize",
    art: "gift",
    threshold: 107,
    test: () => overall().distinct === BANK.length,
  },
  {
    id: "master",
    mark: "★",
    name: "Long-term mastery",
    desc: "Reach 100% scheduled mastery across every category.",
    test: () => CATEGORIES.every((c) => catStats(c.id).mastery === 100),
  },
];
function unlock(now) {
  let earned = [];
  for (let r of REWARDS)
    if (!state.earned[r.id] && r.test()) {
      state.earned[r.id] = now;
      earned.push(r.id);
    }
  return earned;
}
function prizeCard(r) {
  const unlocked = !!state.earned[r.id];
  return `<article class="prize-card ${unlocked ? "unlocked" : "locked"}" aria-label="${e(r.prize)}: ${unlocked ? "Unlocked" : "Locked"} at ${r.threshold} correct exercises"><img class="prize-art" src="${PRIZE_ART[r.art]}" alt="${e(r.prize)}"><span class="prize-state" title="${unlocked ? "Unlocked" : "Locked"}">${gameIcon(unlocked ? "check" : "lock")}</span><div class="prize-count">${r.threshold}</div><h3>${e(r.prize)}</h3></article>`;
}
function prizeReveals(ids) {
  return (ids || [])
    .map((id) => REWARDS.find((r) => r.id === id))
    .filter(Boolean)
    .map(
      (r) =>
        `<div class="prize-reveal" data-reward-id="${r.id}" role="group" aria-label="Achievement unlocked: ${e(r.prize || r.name)}"><img src="${PRIZE_ART[r.art || "badge"]}" alt="${e(r.prize || r.name)}"><div class="prize-copy"><span class="prize-kicker">${gameIcon("trophy")} Unlocked</span><strong>${e(r.prize || r.name)}</strong><small>${r.threshold ? `${r.threshold} different exercises` : e(r.desc)}</small></div></div>`,
    )
    .join("");
}

function updateRecord(q, kind) {
  let now = Date.now(),
    prev = state.records[q.id],
    eligible = !prev || prev.due <= now,
    oldLevel = levelInfo().level;
  let r = prev
    ? { ...prev }
    : {
        stage: 0,
        due: 0,
        attempts: 0,
        correct: 0,
        everCorrect: false,
        last: "wrong",
        lastAt: 0,
      };
  let gain = 0,
    goalReached = false;
  r.attempts++;
  r.lastAt = now;
  state.attempts++;
  if (kind === "correct") {
    r.correct++;
    r.everCorrect = true;
    state.independent++;
    if (eligible) {
      if (prev) {
        state.reviews++;
        if (prev.last !== "correct") state.recoveries++;
      }
      r.stage = Math.min(6, r.stage + 1);
      r.due = now + INTERVALS[r.stage];
      gain = 10 + 2 * (r.stage - 1);
      state.xp += gain;
      state.wins++;
      goalReached = creditDailyWin(now);
    }
  } else {
    r.stage = 0;
    r.due = now + INTERVALS[0];
  }
  r.last = kind;
  state.records[q.id] = r;
  let d = dayKey(now);
  if (!state.days.includes(d)) {
    state.days.push(d);
    state.days.sort();
  }
  recordFollowUp(q, kind);
  let reaction = advanceAnswerStreak(kind),
    newRewards = unlock(now);
  return {
    gain,
    goalReached,
    due: r.due,
    eligible,
    stage: r.stage,
    rewards: newRewards,
    rankName: levelInfo().name,
    levelUp: levelInfo().level > oldLevel,
    reaction,
  };
}
function dueText(t, now = Date.now()) {
  let diff = t - now;
  if (diff <= 0) return "now";
  if (diff < MINUTE) return "in less than a minute";
  if (diff < 60 * MINUTE) return `in ${Math.ceil(diff / MINUTE)} min`;
  if (diff < DAY) return `in ${Math.ceil(diff / (60 * MINUTE))} h`;
  return `in ${Math.ceil(diff / DAY)} d`;
}
function nextReview() {
  let next = BANK.map(q=>state.records[q.id]).filter(Boolean)
    .map((r) => r.due)
    .filter((d) => d > Date.now())
    .sort((a, b) => a - b)[0];
  return next ? dueText(next) : "–";
}
function bar(p) {
  return `<div class="bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p)}"><span style="width:${Math.max(0, Math.min(100, p))}%"></span></div>`;
}
function btn(label, action, style = "primary", more = "") {
  return `<button type="button" class="btn ${style}" data-action="${action}" ${more}>${label}</button>`;
}
function toast(msg) {
  let t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.hidden = true;
  }, 4200);
}
// Short, deterministic phrases. Each entry is [MIDI pitch, onset, decay, level].
// A sine fundamental and a quickly fading overtone keep the attacks light on phone speakers.
const gameSound = (() => {
  const phrases = {
    correct: [
      [74, 0, 0.12, 0.75],
      [81, 0.065, 0.22, 1],
    ],
    recovered: [
      [74, 0, 0.12, 0.7],
      [78, 0.065, 0.14, 0.82],
      [81, 0.135, 0.22, 1],
    ],
    assisted: [[74, 0, 0.16, 0.56]],
    mistake: [
      [64, 0, 0.12, 0.56],
      [62, 0.097, 0.19, 0.48],
    ],
    streak: [
      [74, 0, 0.14, 0.72],
      [78, 0.065, 0.14, 0.84],
      [81, 0.13, 0.15, 0.9],
      [86, 0.218, 0.3, 1],
    ],
    prize: [
      [74, 0, 0.15, 0.7],
      [81, 0.075, 0.15, 0.8],
      [83, 0.15, 0.14, 0.75],
      [90, 0.255, 0.35, 0.8],
      [86, 0.255, 0.34, 0.58],
    ],
    rank: [
      [69, 0, 0.14, 0.65],
      [74, 0.075, 0.16, 0.8],
      [78, 0.15, 0.16, 0.85],
      [81, 0.245, 0.34, 1],
      [74, 0.245, 0.32, 0.45],
    ],
    complete: [
      [81, 0, 0.16, 0.65],
      [78, 0.105, 0.15, 0.76],
      [74, 0.22, 0.34, 1],
      [69, 0.22, 0.32, 0.38],
    ],
    enabled: [
      [78, 0, 0.13, 0.58],
      [81, 0.065, 0.17, 0.67],
    ],
  };
  let context,
    currentPhrase,
    sequence = 0;

  function stop() {
    sequence++;
    if (!currentPhrase) return;
    const now = context.currentTime;
    currentPhrase.gain.cancelScheduledValues(now);
    currentPhrase.gain.setTargetAtTime(0, now, 0.004);
    currentPhrase = null;
  }

  function schedule(notes, soft) {
    const bus = context.createGain();
    bus.gain.value = 0.13;
    bus.connect(context.destination);
    currentPhrase = bus;
    let activeVoices = 0;
    const start = context.currentTime + 0.007;
    for (const [pitch, offset, duration, level] of notes) {
      const frequency = 440 * 2 ** ((pitch - 69) / 12);
      for (const harmonic of [1, 2]) {
        const time = start + offset;
        const length = harmonic === 1 ? duration : duration * 0.48;
        const peak = level * (harmonic === 1 ? 1 : soft ? 0.045 : 0.15);
        const oscillator = context.createOscillator();
        const envelope = context.createGain();
        oscillator.frequency.value = frequency * harmonic;
        const gain = envelope.gain;
        gain.setValueAtTime(0, time);
        gain.linearRampToValueAtTime(peak, time + 0.009);
        gain.exponentialRampToValueAtTime(0.0001, time + length);
        gain.linearRampToValueAtTime(0, time + length + 0.006);
        oscillator.connect(envelope);
        envelope.connect(bus);
        activeVoices++;
        oscillator.onended = () => {
          oscillator.disconnect();
          envelope.disconnect();
          if (--activeVoices === 0) {
            bus.disconnect();
            if (currentPhrase === bus) currentPhrase = null;
          }
        };
        oscillator.start(time);
        oscillator.stop(time + length + 0.009);
      }
    }
  }

  function play(name) {
    const notes = phrases[name];
    if (!notes || !state.settings.sound || document.hidden) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    stop();
    const request = sequence;
    // Resume inside the learner's tap or keypress. Browsers can suspend audio between visits.
    try {
      context ??= new Audio();
      const run = () => {
        if (
          request === sequence &&
          state.settings.sound &&
          !document.hidden &&
          context.state === "running"
        ) {
          schedule(notes, name === "mistake" || name === "assisted");
        }
      };
      if (context.state === "running") run();
      else
        context
          .resume()
          .then(run)
          .catch(() => {});
    } catch {
      /* Visual feedback remains available when the browser disables audio. */
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  return { play, stop };
})();

// The game owns its sound cues, including while the MathLive keyboard is open.
if (window.customElements)
  customElements.whenDefined("math-field").then((Field) => {
    Field.soundsDirectory = null;
    Field.keypressSound = {
      default: null,
      spacebar: null,
      delete: null,
      return: null,
    };
    Field.plonkSound = null;
  });
function syncSoundControl() {
  const on = state.settings.sound;
  const button = $("#sound-toggle");
  button.setAttribute("aria-pressed", String(on));
  button.title = on ? "Mute sound effects" : "Enable sound effects";
  const setting = $("#sound-effects");
  if (setting) setting.checked = on;
  if (!on) gameSound.stop();
}
function setSoundEnabled(on) {
  changePreferences({ sound: on }, () => {
    syncSoundControl();
    if (on) gameSound.play("enabled");
  });
}
function answerCue(kind, info, previous) {
  if (kind === "wrong") return "mistake";
  if (kind === "assisted") return "assisted";
  if (info.rewards.some((id) => REWARDS.some((r) => r.id === id && r.prize)))
    return "prize";
  if (info.levelUp) return "rank";
  if (info.reaction?.type === "milestone") return "streak";
  if (previous && previous.last !== "correct" && info.eligible)
    return "recovered";
  if (info.rewards.length) return "prize";
  return "correct";
}

function applyTheme() {
  if (state.settings.theme === "system")
    delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = state.settings.theme;
}
function navTo(v) {
  // Even an apparent no-op draft can differ from an older in-flight write
  // after Undo. Preserve the live editor until that write settles and rebases.
  if(appInfo.learningFeatures===true&&(draftSaver.busy||draftSaver.error)&&canWrite())
    return commitProgress(structuredClone(state),()=>navTo(v),"draft-navigation");
  if (
    session &&
    !session.answered &&
    $("#answer") &&
    session.renderedId === currentQ()?.id
  )
    session.draft = getAnswerValue();
  hideMathKeyboard();
  view = v;
  document.querySelectorAll("[data-nav]").forEach((n) => {
    let b = n.dataset.nav === v;
    n.classList.toggle("active", b);
    if (b) n.setAttribute("aria-current", "page");
    else n.removeAttribute("aria-current");
  });
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}
function pageTitle(title, subtitle = "") {
  return `<div class="page-title"><div><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ""}</div></div>`;
}
function warning() {
  return "";
}
function categoryHTML(c) {
  let s = catStats(c.id);
  return `<button class="category-card" data-action="category" data-cat="${c.id}" aria-label="Train ${e(c.name)}, ${s.mastery}% mastery"><div class="cat-top"><span class="cat-icon" aria-hidden="true">${e(c.icon)}</span><span class="cat-title">${e(c.name)}</span><span class="cat-percent">${s.mastery}%</span></div>${bar(s.mastery)}<div class="cat-foot"><span>${s.seen}/${s.total} introduced</span><span class="${s.due ? "due-text" : ""}">${s.due ? s.due + " due" : s.total - s.seen + " new"}</span></div></button>`;
}
function nextPrizeLink() {
  const prize = REWARDS.find((r) => r.prize && !state.earned[r.id]);
  if (!prize)
    return `<button class="reward-link" data-action="rewards">${gameIcon("trophy")}<span>Prize collection</span>${gameIcon("arrow")}</button>`;
  return `<button class="reward-link next-prize" data-action="rewards"><img src="${PRIZE_ART[prize.art]}" width="42" height="42" alt=""><span><small>Next prize · ${overall().distinct}/${prize.threshold} solved</small><strong>${e(prize.prize)}</strong></span>${gameIcon("arrow")}</button>`;
}
function courseRecord() {
  if (state.previewCourse === undefined) return courseEngine.newCourse();
  return courseEngine.validCourse(state.previewCourse) ? state.previewCourse : null;
}
function topicRecord() {
  if (state.previewTopicPractice === undefined) return topicEngine.newTopicPractice();
  return topicEngine.validTopicPractice(state.previewTopicPractice) ? state.previewTopicPractice : null;
}
function sciencesPoSelected() { return appInfo.learningFeatures===true && courseRecord()?.selection === "sciences-po"; }
function renderOverview() {
  if (sciencesPoSelected()) { root.innerHTML = renderCourseHome(courseRecord(),state.previewAdaptive,topicRecord()); bindSkillBrowser(root); return; }
  let o = overall(),
    l = levelInfo(),
    available = o.due + o.new;
  root.innerHTML = (appInfo.learningFeatures===true ? coursePicker(courseRecord()) : "") + `<div class="dashboard-grid"><section class="panel startpanel"><div class="hero-heading"><h1>Train</h1><span class="daily-streak" title="Daily streak">${gameIcon("flame")} <strong>${streak()}</strong><small>${streak() === 1 ? "day" : "days"}</small></span></div><div class="duecounts"><div><strong>${o.due}</strong><span>Due</span></div><div><strong>${o.new}</strong><span>New</span></div><div><strong>${o.mistakes}</strong><span>Relearn</span></div></div>${dailyGoalPanel()}<div class="start-actions">${btn(gameIcon("play") + (session && screenMode === "practice" ? "Resume" : available ? "Start practice" : "Practice early"), session && screenMode === "practice" ? "resume" : available ? "recommended" : "early")} ${btn("Choose", "setup", "secondary")}</div></section><section class="panel levelpanel">${rankPanel(l)}${nextPrizeLink()}</section></div><div class="statsrow"><div class="stat"><div class="caption">${gameIcon("target")} Mastery</div><div class="value">${o.mastery}%</div>${bar(o.mastery)}</div><div class="stat"><div class="caption">${gameIcon("check")} Accuracy</div><div class="value">${o.accuracy === null ? "–" : o.accuracy + "%"}</div><div class="caption">${state.independent}/${state.attempts} correct</div></div><div class="stat"><div class="caption">${gameIcon("clock")} Next review</div><div class="value review-value">${o.due ? "Now" : e(nextReview().replace("Not scheduled yet", "–").replace(/^in /, ""))}</div><div class="caption">${o.seen}/${BANK.length} introduced</div></div></div><div class="section-head"><h2>Skills</h2><p>${CATEGORIES.length} categories</p></div><div class="category-grid">${CATEGORIES.map(categoryHTML).join("")}</div>${warning()}`;
}
const TEST_FIGURE_SKILLS = Object.freeze({"test-quadratics":"parabola","test-sequences":"sequence","test-tangents":"tangent"});
function testSkillCards() {
  if (appInfo.learningFeatures!==true) return "";
  const lesson = state.previewAdaptive;
  const status = !lesson ? "New" : lesson.phase === "done" ? "Review complete" : lesson.phase === "waiting" ? (Date.now() >= lesson.dueAt ? "Review due" : "Review later") : "Resume";
  const skills = [
    ["test-distribution-derivative","Distribution & derivatives","f′",status],
    ["test-quadratics","Quadratics","x²","1 exercise"],
    ["test-sequences","Geometric sequences","uₙ","1 exercise"],
    ["test-tangents","Tangents","y′","1 exercise"],
    ["test-function-study","Function study","C′",state.previewMultipart ? (multipartEngine.validMultipart(state.previewMultipart) ? (state.previewMultipart.phase==="done" ? "Review complete" : "Resume · "+(state.previewMultipart.index+1)+"/5") : "Saved record") : "5 questions"],
    ["test-free-derivative","Derivative reasoning","C′",state.previewReasoning ? (multipartEngine.validMultipart(state.previewReasoning) ? (state.previewReasoning.phase==="done" ? "Review complete" : "Resume") : "Saved record") : "1 whole question"],
    ["test-free-study","Free function study","C′",state.previewCompound ? (multipartEngine.validMultipart(state.previewCompound) ? (state.previewCompound.phase==="done" ? "Review complete" : "Resume · "+(state.previewCompound.index+1)+"/5") : "Saved record") : "5 whole questions"],
  ];
  return skills.map(([id,name,icon,detail]) => `<button class="category-card" data-action="category" data-cat="${id}" aria-label="Train ${e(name)}, practice exercise"><div class="cat-top"><span class="cat-icon" aria-hidden="true">${e(icon)}</span><span class="cat-title">${e(name)}</span></div><div class="cat-foot"><span>Practice exercise</span><span>${e(detail)}</span></div></button>`).join("");
}
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function interleave(list) {
  let groups = {};
  for (let q of list) (groups[q.cat] ??= []).push(q);
  let out = [],
    keys = Object.keys(groups);
  while (keys.length) {
    let active = [];
    for (let k of keys) {
      out.push(groups[k].shift());
      if (groups[k].length) active.push(k);
    }
    keys = active;
  }
  return out;
}
function makeQueue(mode, cat) {
  let now = Date.now(),
    all = cat ? BANK.filter((q) => q.cat === cat) : BANK;
  let due = all
    .filter((q) => state.records[q.id]?.due <= now)
    .sort((a, b) => state.records[a.id].due - state.records[b.id].due);
  let unseen = all.filter((q) => !state.records[q.id]);
  let fresh =
      mode === "recommended"
        ? recommendedFresh(unseen)
        : interleave(shuffle(unseen)),
    early = interleave(
      all
        .filter((q) => state.records[q.id]?.due > now)
        .sort((a, b) => state.records[a.id].due - state.records[b.id].due),
    );
  let ordered;
  if (mode === "mistakes")
    ordered = [...due, ...early].filter(
      (q) => state.records[q.id]?.last !== "correct",
    );
  else if (mode === "early") ordered = early;
  else if (mode === "all" || mode === "category")
    ordered = [...interleave(due), ...fresh, ...early];
  else ordered = [...interleave(due), ...fresh];
  return ordered.slice(0, state.settings.size).map((q) => q.id);
}
// A follow-up changes the expression while keeping the algebraic move being practised.
// Circle back after two other scored attempts. The original keeps its own review date.
const PRACTICE_FAMILIES = [
  "sign-1 sign-2 sign-3 sign-4 sign-7",
  "sign-5 sign-6 sign-8 fraction-6",
  "priority-1 priority-2 priority-3 group-9",
  "priority-4 priority-5 priority-9 priority-10",
  "priority-6 priority-7 priority-8 mixed-1",
  "subtract-1 subtract-2 subtract-3 subtract-4 subtract-5 subtract-6 subtract-7 mixed-9",
  "negative-1 negative-2 negative-3 negative-4 negative-5 group-3 chain-3",
  "negative-6 negative-7 negative-8 negative-9 subtract-8 chain-5 chain-7 mixed-8",
  "coefficient-1 coefficient-2 coefficient-3 coefficient-4 coefficient-5 coefficient-9 mixed-2",
  "coefficient-6 product-7 product-5",
  "coefficient-7 coefficient-8 fraction-1 fraction-5 group-5",
  "group-1 group-6 group-7 chain-4",
  "group-2 group-4 group-8 fraction-4",
  "square-1 square-2 square-7 square-8 mixed-3",
  "square-3 square-4 square-5 square-6",
  "product-1 product-2 product-3 product-4 product-6",
  "product-8 mixed-5 chain-9",
  "fraction-2 fraction-10 mixed-6 mixed-10",
  "fraction-3 fraction-11 chain-8",
  "fraction-7 fraction-8 fraction-9",
  "chain-1 chain-2 chain-6 mixed-4 mixed-7",
  "absolute-1 absolute-2 absolute-5 absolute-6",
  "absolute-3 absolute-4 absolute-7 absolute-8",
].map((row) => row.split(" "));
const FAMILY_OF = new Map(
  PRACTICE_FAMILIES.flatMap((family) => family.map((id) => [id, family])),
);
const DAILY_GOALS = [0, 3, 5, 10];

function todayWins() {
  return state.daily.date === dayKey() ? state.daily.wins : 0;
}
function creditDailyWin(now) {
  const date = dayKey(now);
  if (state.daily.date !== date) state.daily = { date, wins: 0 };
  state.daily.wins++;
  return state.daily.wins === state.settings.dailyGoal;
}
function dailyGoalPanel() {
  const target = state.settings.dailyGoal;
  if (!target) return "";
  const count = todayWins(),
    done = count >= target;
  return `<div class="daily-goal ${done ? "goal-done" : ""}">
    <div class="goal-text"><span>${gameIcon(done ? "check" : "target")} Daily goal</span><strong>${count} / ${target} wins</strong></div>
    <progress value="${Math.min(count, target)}" max="${target}" aria-label="Daily wins" aria-valuetext="${count} of ${target} wins"></progress>
  </div>`;
}
// Keys are permanent exercise IDs so both migrations and later bank edits preserve progress.
function recordFollowUp(q, kind) {
  const family = FAMILY_OF.get(q.id);
  if (!family) return;
  if (kind === "correct") {
    state.followUps = state.followUps.filter(
      (item) =>
        !(
          family.includes(item.id) &&
          item.id !== q.id &&
          state.attempts - 1 >= item.after
        ),
    );
    return;
  }
  state.followUps = state.followUps.filter((item) => !family.includes(item.id));
  state.followUps.push({ id: q.id, after: state.attempts + 2 });
}
function chooseFollowUp() {
  if (!session || !["recommended", "category", "all"].includes(session.mode))
    return;
  const { queue, index, cat } = session;
  if (index >= queue.length) return;
  const now = Date.now(),
    used = new Set(queue.slice(0, index));
  const priority = (id) => {
    const r = state.records[id];
    return !r ? 1 : r.due <= now ? 0 : 2;
  };
  const planned = queue[index],
    ceiling = priority(planned);
  for (const pending of state.followUps) {
    if (state.attempts < pending.after) continue;
    const family = FAMILY_OF.get(pending.id);
    if (!family) continue;
    const candidates = family.filter(
      (id) =>
        id !== pending.id &&
        !used.has(id) &&
        (!cat || QMAP[id].cat === cat) &&
        priority(id) <= ceiling &&
        !(session.mode === "recommended" && priority(id) === 2),
    );
    if (!candidates.length) continue;
    candidates.sort(
      (a, b) =>
        priority(a) - priority(b) ||
        Number(QMAP[a].answer === QMAP[pending.id].answer) -
          Number(QMAP[b].answer === QMAP[pending.id].answer) ||
        Number(!queue.includes(a)) - Number(!queue.includes(b)),
    );
    const chosen = candidates[0],
      existing = queue.indexOf(chosen, index);
    if (existing !== -1) queue[existing] = planned;
    queue[index] = chosen;
    session.followUpIndex = index;
    break;
  }
}
// For a new topic, start with one of its introductory items before a combined example.
function recommendedFresh(items) {
  const categoryOrder = shuffle(CATEGORIES.map((c) => c.id));
  const groups = categoryOrder.map((cat) => items.filter((q) => q.cat === cat));
  if (!state.attempts) {
    const opening = groups.findIndex((group) => group[0]?.cat === "negative");
    if (opening > 0) groups.unshift(groups.splice(opening, 1)[0]);
  }
  const foundations = {
    coefficient: ["sign", "negative"],
    group: ["sign", "subtract"],
    absolute: ["sign"],
    fraction: ["sign", "subtract"],
    square: ["priority", "group"],
    product: ["coefficient"],
    chain: ["group", "negative"],
    mixed: ["fraction", "square", "product"],
  };
  const introduced = new Set(
    BANK.filter((q) => state.records[q.id]?.everCorrect).map((q) => q.cat),
  );
  const ready = (group) =>
    (foundations[group[0]?.cat] || []).every((cat) => introduced.has(cat));
  return [
    ...interleave(groups.filter(ready).flat()),
    ...interleave(groups.filter((g) => !ready(g)).flat()),
  ];
}

function start(mode, cat) {
  let queue = makeQueue(mode, cat);
  if (!queue.length) {
    toast(
      mode === "mistakes"
        ? "No missed exercises to practise."
        : "No exercises available for this mode.",
    );
    return;
  }
  if (
    session &&
    screenMode === "practice" &&
    session.index < session.queue.length
  ) {
    let proceed = confirm(
      "Start a new session? Completed answers are saved, but the current session will end.",
    );
    if (!proceed) return;
  }
  session = {
    queue,
    index: 0,
    results: [],
    mode,
    cat,
    answered: false,
    followUpIndex: -1,
  };
  chooseFollowUp();
  screenMode = "practice";
  hinted = false;
  navTo("train");
}
function setup() {
  screenMode = "setup";
  navTo("train");
}
function renderSetup() {
  if (sciencesPoSelected()) { root.innerHTML = renderCourseSetup(courseRecord(),state.previewAdaptive,topicRecord()); bindSkillBrowser(root); return; }
  let o = overall();
  root.innerHTML =
    pageTitle("Practice") + (appInfo.learningFeatures===true ? coursePicker(courseRecord()) : "") +
    `<div class="train-wrap"><section class="panel" style="display:grid;gap:15px"><div><label class="field-label" for="session-size">Session length</label><select id="session-size" class="select"><option value="6" ${state.settings.size === 6 ? "selected" : ""}>6 exercises</option><option value="12" ${state.settings.size === 12 ? "selected" : ""}>12 exercises</option><option value="20" ${state.settings.size === 20 ? "selected" : ""}>20 exercises</option></select></div><div class="divider"></div><div class="summary-line"><div><h3>Recommended</h3><small>${o.due} due · ${o.new} new</small></div>${btn("Start", "recommended", "primary", o.due + o.new ? "" : "disabled")}</div><div class="summary-line"><div><h3>Relearn mistakes</h3><small>${o.mistakes} to relearn</small></div>${btn("Start", "mistakes", "secondary", o.mistakes ? "" : "disabled")}</div><div class="summary-line"><div><h3>Mixed practice</h3><small>All exercises</small></div>${btn("Start", "all", "secondary")}</div><div class="summary-line" style="border:0"><div><h3>Early review</h3><small>No XP or mastery</small></div>${btn("Start", "early", "secondary", o.seen - o.due ? "" : "disabled")}</div>${session && session.index < session.queue.length ? btn("Resume", "resume", "secondary") : ""}</section><div class="section-head" style="margin-top:23px"><h2>Skills</h2></div><div class="category-grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))">${CATEGORIES.map(categoryHTML).join("")}</div></div>${warning()}`;
}
function currentQ() {
  return session && QMAP[session.queue[session.index]];
}
function renderPractice() {
  let q = currentQ();
  if (!q) {
    screenMode = "summary";
    renderSummary();
    return;
  }
  let record = state.records[q.id],
    kind = record
      ? record.due <= Date.now()
        ? "Review"
        : "Early review"
      : "New";
  let cat = CMAP[q.cat],
    type = taskType(q),
    done = session.results.length;
  root.innerHTML = `<div class="train-wrap"><div class="practice-head"><div class="session-hud" id="session-hud">${hud()}</div><div class="session-counter">${Math.min(session.index + 1, session.queue.length)} / ${session.queue.length}</div>${btn("Finish", "finish", "ghost")}</div><div class="practice-progress" id="session-progress">${sessionSegments()}</div><section class="panel question"><div class="question-head"><span class="category-pill">${e(cat.name)}</span><span class="review-tag">${session.followUpIndex === session.index ? "Follow-up" : kind}</span></div><div class="given-area"><div class="eyebrow">Given</div><div class="given" id="given"></div><div class="condition" id="condition"></div></div><div class="prompt-area"><div class="eyebrow">${type === "expand" ? "Expand and simplify" : type === "evaluate" ? "Evaluate" : "Substitute and simplify"}</div><div class="prompt" id="prompt"></div></div>${appInfo.learningFeatures===true ? renderResponseExpectation(courseResponseExpectation({prompt:q.prompt,answer:q.answer}),{id:"answer-expectation"}) : ""}<form class="answer-form" id="answer-form" autocomplete="off"><label for="answer" class="visually-hidden">Your answer</label><input id="answer" class="answer-field" placeholder="Answer" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="220" aria-describedby="syntax"><button id="submit" class="btn primary check-button" type="submit" aria-label="Check answer">Check</button></form><div class="editor-tools"><button type="button" class="key-toggle" id="keyboard-toggle" data-action="keyboard" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M5 9h2m2 0h2m2 0h2m2 0h2M5 13h2m2 0h2m2 0h2m2 0h2M7 16h10"/></svg>Keyboard</button><button type="button" class="key-toggle" id="backup-keyboard" data-action="backup-keyboard" aria-expanded="false" hidden>Keypad</button><button type="button" class="key-toggle" id="undefined-answer" data-action="undefined">Undefined</button><span class="editor-status visually-hidden" id="editor-status" role="status">Loading…</span></div><div class="fallback-keys" id="fallback-keys" hidden></div><div class="preview" id="preview" aria-live="off"></div><div class="form-feedback" id="form-feedback" role="status" hidden></div><div class="practice-tools"><span class="syntax" id="syntax"></span><div class="tool-buttons">${btn("Syntax", "help", "ghost")}${btn("Hint", "hint", "ghost")}${btn("Reveal", "reveal", "ghost")}</div></div><div id="hint" class="hint" hidden></div><div id="feedback" class="feedback" aria-live="polite" hidden></div></section></div>`;
  let g = $("#given");
  q.given.forEach((s) => g.append(math(s)));
  $("#prompt").append(math(q.prompt + "="));
  if (q.condition) {
    let c = $("#condition");
    if (q.condition.includes("!=")) c.append("Domain: ", math(q.condition));
    else c.textContent = q.condition;
  }
  if (hinted) {
    $("#hint").hidden = false;
    $("#hint").textContent = q.note;
    document.querySelector('[data-action="hint"]').disabled = true;
  }
  session.renderedId = q.id;
  setupAnswerEditor();
  if (!session.answered && session.draft) {
    const field = $("#answer");
    field.value = session.draft;
    refreshInput();
  }
  $("#answer-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    submitAnswer();
  });
  if (session.answered) {
    let last = session.results.at(-1);
    setAnswerValue(last.raw);
    showFeedback(q, last);
  } else if (!matchMedia("(pointer:coarse)").matches) {
    $("#answer").focus({ preventScroll: true });
  }
}
function submitAnswer() {
  if (!session || session.answered || !canWrite()) return;
  let input = $("#answer"),
    raw = getAnswerValue().trim();
  if (!raw) {
    let f = $("#form-feedback");
    f.textContent = "Enter an answer before checking.";
    f.hidden = false;
    input.focus();
    return;
  }
  let q = currentQ(),
    res = checkAnswer(raw, q);
  if (!res.valid || res.form === false) {
    let f = $("#form-feedback");
    f.textContent =
      res.error +
      (res.error === "Division by zero."
        ? ' If the value is undefined, enter "undefined".'
        : "");
    f.hidden = false;
    input.focus();
    return;
  }
  let kind = res.correct ? (hinted ? "assisted" : "correct") : "wrong";
  finishAnswer(kind, raw, res.correct, false);
}
async function finishAnswer(kind, raw, correct, revealed) {
  const question = currentQ();
  if (!question || session.answered || !canWrite()) return;
  const previousState = state,
    previous = state.records[question.id];
  state = structuredClone(previousState);
  let info;
  try {
    info = updateRecord(question, kind);
  } catch (error) {
    state = previousState;
    toast(error.message);
    return;
  }
  const candidate = state;
  state = previousState;
  await commitProgress(candidate, () => {
    const result = { id: question.id, kind, raw, correct, revealed, ...info };
    session.results.push(result);
    session.answered = true;
    gameSound.play(answerCue(kind, info, previous));
    showFeedback(question, result);
    if (result.reaction || info.rewards.length) {
      requestAnimationFrame(() => {
        const element = $(".prize-reveal") || $(".streak-reaction");
        if (
          element &&
          element.getBoundingClientRect().bottom > innerHeight - 12
        ) {
          element.scrollIntoView({ block: "nearest", behavior: "instant" });
        }
      });
    }
    syncQuestionActivity();
  },"answer",{algebra:{questionId:question.id,raw}});
}
function showFeedback(q, r) {
  let progress = $("#session-progress");
  if (progress) progress.innerHTML = sessionSegments();
  let meter = $("#session-hud");
  if (meter) meter.innerHTML = hud();
  hideMathKeyboard();
  let field = $("#answer");
  setAnswerValue(r.raw);
  field.readOnly = true;
  field.disabled = true;
  field.setAttribute("aria-disabled", "true");
  $("#keyboard-toggle").disabled = true;
  $("#backup-keyboard").disabled = true;
  $("#undefined-answer").disabled = true;
  $("#fallback-keys").hidden = true;
  if (r.kind === "correct") field.classList.add("correct");
  else if (r.kind === "wrong") field.classList.add("wrong");
  if (!isMathLive(field) && r.raw.trim()) {
    field.hidden = true;
    let displayed = document.createElement("div");
    displayed.className = field.className + " graded-answer";
    displayed.setAttribute("aria-label", "Submitted answer");
    displayed.append(math(r.raw));
    field.after(displayed);
  }
  let submit = $("#submit");
  submit.textContent =
    r.kind === "correct" ? "✓" : r.kind === "wrong" ? "✕" : "•";
  submit.setAttribute("aria-label", r.kind);
  submit.disabled = true;
  submit.classList.remove("primary");
  submit.classList.add(
    "graded",
    r.kind === "correct"
      ? "graded-correct"
      : r.kind === "wrong"
        ? "graded-wrong"
        : "graded-assisted",
  );
  document
    .querySelectorAll('[data-action="hint"],[data-action="reveal"]')
    .forEach((b) => (b.disabled = true));
  $("#preview").replaceChildren();
  $("#form-feedback").hidden = true;
  let f = $("#feedback");
  f.hidden = false;
  let cls =
    r.kind === "correct" ? "good" : r.kind === "wrong" ? "bad" : "assisted";
  let title =
    r.kind === "correct"
      ? "Correct"
      : r.kind === "wrong"
        ? "Not quite"
        : r.revealed
          ? "Answer revealed"
          : "Correct with help";
  let diagnostic = "";
  if (r.kind === "wrong") {
    let match = q.wrong.find(([w]) => equivalent(r.raw, w));
    diagnostic = match
      ? match[1]
      : "Check the scope of each operation and the parentheses in the replacement.";
  }
  f.innerHTML = `<div class="feedback-head ${cls}"><span class="feedback-icon">${r.kind === "correct" ? "✓" : r.kind === "wrong" ? "×" : "•"}</span>${title}${r.gain ? `<span class="gain-pills"><span>${gameIcon("trophy")} +1</span><span>${gameIcon("bolt")} +${r.gain} XP</span></span>` : ""}</div>${r.levelUp ? `<div class="goal-celebration">${gameIcon("trophy")} ${e(r.rankName)} unlocked</div>` : ""}${r.goalReached ? '<div class="goal-celebration">' + gameIcon("check") + " Daily goal reached</div>" : ""}${reactionHTML(r.reaction)}${prizeReveals(r.rewards)}${diagnostic ? `<p>${e(diagnostic)}</p>` : ""}${r.kind === "correct" ? `<details class="solution-details"><summary>Solution</summary><div class="solution" id="solution"></div><p>${e(q.note)}</p></details>` : `<div class="solution" id="solution"></div><p>${e(q.note)}</p>`}<div class="nextrow"><small>${r.kind === "correct" && !r.eligible ? "Early review · +0 XP" : `Next review ${dueText(r.due)}`}</small>${btn(session.index + 1 === session.queue.length ? "Results" : "Next", "next")}</div>`;
  let solution = $("#solution");
  for (let line of q.steps.split(";")) {
    let parts = line.trim().split("=");
    parts.forEach((s, i) => {
      let div = document.createElement("div");
      div.className = "solution-line" + (i ? " cont" : "");
      if (i) {
        let eq = document.createElement("span");
        eq.className = "eq-sign";
        eq.textContent = "=";
        div.append(eq);
      }
      div.append(math(s));
      solution.append(div);
    });
  }
  if (!matchMedia("(pointer:coarse)").matches)
    f.querySelector('[data-action="next"]').focus({ preventScroll: true });
}
function next() {
  if (!session || !session.answered) return;
  session.index++;
  session.draft = "";
  session.answered = false;
  hinted = false;
  chooseFollowUp();
  if (session.index >= session.queue.length) {
    screenMode = "summary";
    gameSound.play("complete");
  }
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}
function finish() {
  if (!session) return;
  screenMode = "summary";
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}
function renderSummary() {
  let res = session?.results || [],
    correct = res.filter((r) => r.kind === "correct").length,
    assisted = res.filter((r) => r.kind === "assisted").length,
    xp = res.reduce((a, r) => a + r.gain, 0),
    categories = [...new Set(res.map((r) => QMAP[r.id].cat))];
  root.innerHTML = `<div class="train-wrap"><section class="panel summary-panel"><div><div class="summary-emblem">${gameIcon("trophy")}</div><h1>${res.length < session.queue.length ? "Session results" : correct === res.length ? "Perfect session" : "Session complete"}</h1></div><div class="summary-metrics"><div class="summary-metric"><strong>${res.length ? Math.round((correct / res.length) * 100) : 0}%</strong><span>Accuracy</span></div><div class="summary-metric"><strong>+${res.filter((r) => r.gain > 0).length}</strong><span>Wins · +${xp} XP</span></div><div class="summary-metric"><strong>${res.length - correct}</strong><span>To relearn</span></div></div>${dailyGoalPanel()}${
    categories.length
      ? `<div><h2 style="margin-bottom:12px">Skills</h2><div class="summary-list">${categories
          .map((id) => {
            let c = CMAP[id],
              rs = res.filter((r) => QMAP[r.id].cat === id),
              s = catStats(id);
            return `<div class="summary-line"><span>${e(c.name)}</span><small>${rs.filter((r) => r.kind === "correct").length}/${rs.length} correct · ${s.mastery}% mastery</small></div>`;
          })
          .join("")}</div></div>`
      : ""
  }<div class="start-actions">${btn("Home", "overview", "secondary")}${btn("Play again", "setup")}</div></section></div>`;
}
function renderRewards() {
  let l = levelInfo(),
    prizes = REWARDS.filter((r) => r.prize).sort(
      (a, b) => a.threshold - b.threshold,
    ),
    badges = REWARDS.filter((r) => !r.prize),
    distinct = overall().distinct;
  root.innerHTML =
    pageTitle("Rewards") +
    `<div class="section-head"><h2>Prizes</h2><p>${distinct} / ${BANK.length} solved</p></div><div class="prize-grid">${prizes.map(prizeCard).join("")}</div><section class="panel levelpanel" style="margin-bottom:20px">${rankPanel(l)}</section><div class="section-head"><h2>Ranks</h2><p>${state.wins} wins</p></div><div class="panel ranks">${RANKS.map((r, i) => `<div class="rank-row ${l.level === i + 1 ? "rank-current" : ""}">${rankMedal(r, "small")}<div class="rank-name"><strong>${r.name}</strong><small>${r.min} ${r.min === 1 ? "victory" : "victories"}</small></div><span class="rank-status">${l.level === i + 1 ? "Current rank" : state.wins >= r.min ? "Unlocked" : "Locked"}</span></div>`).join("")}</div><div class="section-head" style="margin-top:24px"><h2>Achievements</h2><p>${badges.filter((r) => state.earned[r.id]).length} / ${badges.length} unlocked</p></div><div class="reward-grid">${badges.map((r) => `<div class="panel reward ${state.earned[r.id] ? "unlocked" : "locked"}"><div class="reward-mark"><img class="achievement-art" src="${PRIZE_ART.badge}" alt=""></div><h3>${e(r.name)}</h3><p>${e(r.desc)}</p><span class="reward-status" aria-label="${state.earned[r.id] ? "Unlocked" : "Locked"}">${gameIcon(state.earned[r.id] ? "check" : "lock")}</span></div>`).join("")}</div>`;
}
function renderSettings() {
  const open = [...root.querySelectorAll(".settings-disclosure[open]")].map(el => el.id);
  root.innerHTML = renderSettingsPage({
    settings: state.settings,
    directory: appInfo.directory,
    updateCard: updatesCard(),
    escapeHTML: e,
    button: btn,
    intervals: ["2 min", "10 min", "1 day", "3 days", "7 days", "14 days", "30 days"],
    weights: WEIGHTS,
    activity:appInfo.learningFeatures===true,
  });
  if(appInfo.learningFeatures===true){$("#reset-dialog h2").textContent="Reset learning progress?";$("#reset-dialog p").textContent="A recovery backup will be created. Your local history and comments will be kept.";}
  if (appInfo.learningFeatures===true) root.insertAdjacentHTML("beforeend", '<details id="practice-archive" class="panel practice-archive"><summary>Practice archive</summary><p class="mp-note">Earlier exercise examples remain available here. The exam preparation path is on Home.</p><div class="category-grid">'+testSkillCards()+'</div></details>');
  for (const id of open) {
    const disclosure = document.getElementById(id);
    if (disclosure) disclosure.open = true;
  }
  if(appInfo.learningFeatures===true)bindActivitySettings();
}
const figurePreview = createFigurePreview({
  playSound: name => gameSound.play(name),
  configureKeyboard: configureNativeKeyboard,
  onExit: setup,
});
const adaptiveLesson = createAdaptiveLesson({
  getState: () => state.previewAdaptive ?? null,
  save: (lesson, after) => {
    if (appInfo.learningFeatures!==true) return;
    const candidate = structuredClone(state);
    candidate.previewAdaptive = lesson;
    return commitProgress(candidate, () => { render(); after?.(); }, "adaptive");
  },
  playSound: name => gameSound.play(name),
  configureKeyboard: configureNativeKeyboard,
  onExit: setup,
});
const coursePractice = createAdaptiveLesson({
  getState: () => courseRecord()?.session ?? null,
  save: (lesson, after) => {
    if (!sciencesPoSelected()) return;
    const candidate = structuredClone(state);
    candidate.previewCourse = courseEngine.saveCourseSession(courseRecord(),lesson);
    return commitProgress(candidate, () => { render(); after?.(); }, "course");
  },
  playSound: name => gameSound.play(name), configureKeyboard: configureNativeKeyboard, onExit: setup,
  model: { LESSON_ITEMS: COURSE_ITEMS, validLesson: courseEngine.validSession,
    submitLesson: courseEngine.submitCourse, revealLesson: courseEngine.revealCourse,
    openSelfCheck: courseEngine.openCourseSelfCheck, finishSelfCheck: courseEngine.finishCourseSelfCheck,
    skipLesson: courseEngine.skipCourse,
    advanceLesson: lesson => courseEngine.advanceCourse(lesson,courseEngine.archivedObservations(courseRecord(),state.previewAdaptive)),
  },
});
function storedMultipartPractice(key) {
  return createMultipartPractice({
    getState: () => state[key] ?? null,
    save: (exercise,after) => {
      if (!sciencesPoSelected()||!multipartEngine.validMultipart(exercise)) return Promise.resolve(false);
      const candidate=structuredClone(state);candidate[key]=exercise;
      return commitProgress(candidate,()=>{render();after?.();},"multipart");
    },
    playSound: name => gameSound.play(name), configureKeyboard: configureNativeKeyboard, onExit: setup,
    onPractice:key==="previewCompound"?skillId=>openCourseActivity("skill",skillId):undefined,
  });
}
const multipartPractice = storedMultipartPractice("previewMultipart");
const reasoningPractice = storedMultipartPractice("previewReasoning");
const compoundPractice = storedMultipartPractice("previewCompound");
const topicPractice = createExamPractice({
  practiceMode:true,
  getState:()=>topicEngine.activeTopicRecord(topicRecord()),
  prepareRecord:paper=>topicEngine.prepareTopicNavigation(topicRecord(),paper,courseRecord(),state.previewAdaptive),
  save:(paper,after)=>{
    if(!sciencesPoSelected()||!examEngine.validExam(paper))return Promise.resolve(false);
    const candidate=structuredClone(state);candidate.previewTopicPractice=topicEngine.saveTopicRecord(topicRecord(),paper);
    return commitProgress(candidate,()=>{render();after?.();},"topic-practice");
  },
  onChooseVersion:form=>{
    const record=topicEngine.activeTopicRecord(topicRecord()),paper=examEngine.paperForExam(record);
    return openTopicActivity(paper.topicId,form,record.index);
  },
  onPractice:skillId=>openCourseActivity("skill",skillId),
  configureKeyboard:configureNativeKeyboard,onExit:setup,
});
const examPractice = createExamPractice({
  getState:()=>state.previewExam??null,
  save:(paper,after)=>{
    if(!sciencesPoSelected()||!examEngine.validExam(paper))return Promise.resolve(false);
    const candidate=structuredClone(state);candidate.previewExam=paper;
    return commitProgress(candidate,()=>{render();after?.();},"exam");
  },
  exportAndStart:exportAndStartExam,
  onPractice:skillId=>openCourseActivity("skill",skillId),
  configureKeyboard:configureNativeKeyboard,onExit:setup,
});
async function exportAndStartExam(paperId,{timerMinutes=null}={},after){
  if(!sciencesPoSelected()||!canWrite())return false;
  let exportedRecord=null;
  const exported=await nativeAction(async()=>{
    const current=state.previewExam;
    if(!examEngine.validExam(current)||current.phase!=="submitted")throw Error("Submit the current paper before exporting its history.");
    const exact=structuredClone(current);
    // Validate the requested next paper before opening a file dialog. This is
    // pure preparation; no history is replaced until the export succeeds.
    examEngine.startAnotherExamAfterExport(current,paperId,{exportedRecord:exact,timerMinutes});
    if(await desktop.exportProgress()!==true)return false;
    exportedRecord=exact;return true;
  });
  if(exported!==true)return false;
  try{
    const candidate=structuredClone(state);
    candidate.previewExam=examEngine.startAnotherExamAfterExport(state.previewExam,paperId,{exportedRecord,timerMinutes});
    return await commitProgress(candidate,()=>{render();after?.();toast("Progress exported. Your most recent paper remains available here.");},"exam-history-export");
  }catch(error){toast(error.message);return false;}
}
function pendingExerciseDraft() {
  for (const [key,practice] of [["previewMultipart",multipartPractice],["previewReasoning",reasoningPractice],["previewCompound",compoundPractice]]) {
    const draft=practice.pendingDraft();
    if (draft) return {key,draft};
  }
  const topicDraft=topicPractice.pendingDraft();
  if(topicDraft)return {key:"previewTopicPractice",draft:topicEngine.saveTopicRecord(topicRecord(),topicDraft)};
  const examDraft=examPractice.pendingDraft();
  if(examDraft)return {key:"previewExam",draft:examDraft};
  const courseDraft=coursePractice.pendingDraft();
  if(courseDraft)return {key:"previewCourse",draft:courseEngine.saveCourseSession(courseRecord(),courseDraft)};
  const adaptiveDraft=adaptiveLesson.pendingDraft();
  if(adaptiveDraft)return {key:"previewAdaptive",draft:adaptiveDraft};
  return null;
}
async function openTopicActivity(topicId=null,form=null,index=null) {
  if(!sciencesPoSelected()||!canWrite())return false;
  try {
    const candidate=structuredClone(state),pending=pendingExerciseDraft();
    if(pending)candidate[pending.key]=pending.draft;
    const saved=candidate.previewTopicPractice===undefined?topicEngine.newTopicPractice():candidate.previewTopicPractice;
    const suggested=form===null&&index===null?topicEngine.recommendedQuestion(saved,topicId):null;
    const selected=topicId??suggested?.topicId;
    if(!selected){toast("Your first pass and available follow-up practice are complete. Choose an exam or revisit a topic.");return false;}
    candidate.previewTopicPractice=topicEngine.openTopicPractice(saved,selected,{form:form??suggested?.form??null,index:index??suggested?.index??null,course:candidate.previewCourse??courseRecord(),bridge:candidate.previewAdaptive});
    return await commitProgress(candidate,()=>{topicPractice.beginVisit();screenMode="topic-practice";navTo("train");},"topic-practice");
  }catch(error){toast(error.message);return false;}
}
async function openCourseActivity(kind,skill=null) {
  if(!sciencesPoSelected())return;
  const open=()=>{screenMode="course-practice";navTo("train");};
  try{
    let c=courseRecord();
    const pending=pendingExerciseDraft();
    if(pending?.key==="previewCourse")c=pending.draft;
    const next=courseEngine.openExamCourse(c,kind,skill,state.previewAdaptive);
    if(!next){toast("No fresh questions available for this topic. Try a saved practice or another topic.");return;}
    if(next===courseRecord()){open();return;}
    const candidate=structuredClone(state);candidate.previewCourse=next;
    await commitProgress(candidate,open,"course");
  }catch(error){toast(error.message);}
}

const practiceClock=createPracticeClock({eligible:()=>appInfo.learningFeatures===true&&appInfo.configured&&view==="train"&&document.visibilityState==="visible"&&document.hasFocus()&&!document.querySelector("dialog[open]")&&!root.inert});
let activityFlush=Promise.resolve(),activityWarned=false,historyOffset=0,reportRef=null,reportSaving=null;
function activityQuestion(){
 if(view!=="train"||appInfo.learningFeatures!==true)return null;
 const card=root.querySelector("#exam-current,#mp-current,[data-lesson-item],.figure-review .question,.train-wrap .question");
 if(!card)return null;
 if(card.dataset.examPart)return {card,questionId:card.dataset.examPart,paperId:card.dataset.activityPaper,context:card.dataset.activityContext,editable:card.dataset.activityEditable==="true"};
 if(card.dataset.mpPart){
  const mode={"multipart-practice":"previewMultipart","reasoning-practice":"previewReasoning","compound-practice":"previewCompound"}[screenMode];
  if(!mode)return null;
  return {card,questionId:card.dataset.mpPart,paperId:card.dataset.activityPaper,context:mode+":"+card.dataset.activityContext,editable:card.dataset.activityEditable==="true"};
 }
 if(card.dataset.lessonItem){
  const mode=screenMode==="course-practice"?"course":"adaptive";
  return {card,questionId:card.dataset.lessonItem,paperId:null,context:mode+":"+card.dataset.lessonItem,editable:!card.querySelector("#lesson-feedback")};
 }
 const figure=card.closest("[data-figure-id]");
 if(figure)return {card,questionId:"figure-"+figure.dataset.figureId,paperId:null,context:null,editable:false};
 const q=currentQ();
 if(screenMode==="practice"&&q)return {card,questionId:q.id,paperId:null,context:"algebra:"+q.id+":"+((state.records[q.id]?.attempts??0)+1),editable:!session.answered};
 return null;
}
function syncQuestionActivity(){
 if(appInfo.learningFeatures!==true)return;
 const ref=activityQuestion();
 practiceClock.select(ref?.editable?ref.context:null);
 if(ref&&!ref.card.querySelector(".question-report")){
  const head=ref.card.querySelector(".question-head");
  if(head)head.append(questionReportButton(ref));
 }
}
async function flushPracticeTime(){
 if(appInfo.learningFeatures!==true||!appInfo.configured)return true;
 const entries=practiceClock.snapshot();
 if(!entries.length)return true;
 const next=activityFlush.catch(()=>{}).then(async()=>{
  await desktop.savePracticeTiming(entries);practiceClock.acknowledge(entries);activityWarned=false;return true;
 });
 activityFlush=next;
 try{return await next;}catch(error){if(!activityWarned){activityWarned=true;toast("Practice timing could not be saved.");}return false;}
}
function openQuestionReport(target){
 if(!canWrite()||reportSaving||$('#question-report-dialog')?.open)return;
 reportRef={id:crypto.randomUUID(),questionId:target.dataset.questionId,paperId:target.dataset.paperId||null};
 let dialog=$("#question-report-dialog");
 if(!dialog){
  dialog=document.createElement("dialog");dialog.id="question-report-dialog";
  dialog.innerHTML='<form><h2>Comment on this question</h2><p id="question-report-reference"></p><label for="question-report-text" class="visually-hidden">Comment</label><textarea id="question-report-text" maxlength="4000" required placeholder="What should change?"></textarea><p>Saved locally. Nothing is sent automatically.</p><p id="question-report-status" role="status"></p><div class="practice-actions"><button type="button" class="btn secondary" data-action="cancel-question-report">Cancel</button><button type="submit" class="btn primary">Save</button></div></form>';
  document.body.append(dialog);
  dialog.addEventListener("close",()=>practiceClock.sample());
  dialog.addEventListener("cancel",event=>{if(reportSaving)event.preventDefault();});
  dialog.querySelector("form").addEventListener("submit",async event=>{
   event.preventDefault();if(!reportRef||!canWrite())return;
   const comment=dialog.querySelector("textarea").value.trim();if(!comment)return;
   if(reportSaving)return;
   const save=dialog.querySelector("[type=submit]"),cancel=dialog.querySelector('[data-action="cancel-question-report"]'),area=dialog.querySelector("textarea");
   save.disabled=true;cancel.disabled=true;area.readOnly=true;
   reportSaving=(async()=>{try{
    await desktop.addQuestionFeedback({...reportRef,comment});
    dialog.close();toast("Comment saved locally.");return true;
   }catch(error){dialog.querySelector("#question-report-status").textContent=error.message||"Comment could not be saved.";return false;}
   finally{save.disabled=false;cancel.disabled=false;area.readOnly=false;}})();
   await reportSaving;reportSaving=null;
  });
 }
 dialog.querySelector("#question-report-reference").textContent=questionTitle(reportRef);
 dialog.querySelector("#question-report-status").textContent="";
 dialog.querySelector("textarea").value="";
 hideMathKeyboard();dialog.showModal();practiceClock.sample();
 dialog.querySelector("textarea").focus();
}
function questionTitle(ref){
 const paper=[...SCIENCES_PO_TOPIC_PAPERS,...SCIENCES_PO_EXAM_PAPERS,...EXAM_PAPERS,...EXAM_LEGACY_PAPERS,...COMPOUND_PROBLEMS,PROBLEM,REASONING_PROBLEM].find(p=>p.id===ref.paperId);
 return paper?.parts.find(p=>p.id===ref.questionId)?.title??COURSE_ITEMS[ref.questionId]?.title??LESSON_ITEMS[ref.questionId]?.title??(QMAP[ref.questionId]?CMAP[QMAP[ref.questionId].cat]?.name:null)??ref.questionId;
}
function historyDuration(ms){
 if(typeof ms!=="number")return "Time unavailable";
 const n=Math.max(1,Math.round(ms/1000));return n<60?n+" s":Math.floor(n/60)+" min "+n%60+" s";
}
function historyLabel(item){
 if(item.outcome==="self-correct")return "Self-checked";
 if(item.outcome==="self-practice")return "Needs practice";
 if(item.grading==="manual"||item.grading==="unverified")return item.assessment?.selfReview==="matches"?"Self-checked":item.assessment?.selfReview==="needs-practice"?"Needs practice":"Review";
 if(item.outcome==="correct")return item.support>0?"Correct with help":"Correct";
 if(item.outcome==="incorrect"&&assessmentFeedback({status:"incorrect",fields:item.assessment?.fields??{}}).tone==="partial")return "Partly correct";
 return ({wrong:"Incorrect",incorrect:"Incorrect",assisted:"Assisted",revealed:"Solution shown",skipped:"Skipped",unanswered:"Unanswered","self-correct":"Self-checked","self-practice":"Needs practice"})[item.outcome]??item.outcome;
}
async function refreshHistory(){
 const list=$("#practice-history-list");if(!list)return;
 try{
  const result=await desktop.practiceHistory(historyOffset,50);if(!list.isConnected)return;
  list.className="history-list";
  list.innerHTML=result.items.length?result.items.map(item=>'<details class="history-entry" data-outcome="'+e(item.outcome)+'"><summary><strong>'+e(questionTitle(item))+'</strong><span class="history-outcome">'+e(historyLabel(item))+'</span><small>'+e(historyDuration(item.durationMs))+'</small></summary><p>'+e(new Date(item.at).toLocaleString())+' · '+e(item.paperId??item.mode)+' · '+e(item.questionId)+'</p><pre>'+e(typeof item.raw==="string"?item.raw:JSON.stringify(item.raw,null,2))+'</pre></details>').join("") :'<p>No individual attempts recorded yet.</p>';
  if(state.attempts)list.insertAdjacentHTML('beforeend','<p>Algebra total: '+e(state.attempts)+(state.attempts===1?' attempt.':' attempts.')+' Earlier web exports contain totals, not individual answers or durations.</p>');
  const total=result.total;
  $("#history-page").textContent=total?String(historyOffset+1)+"–"+Math.min(total,historyOffset+50)+" / "+total:"0";
  root.querySelector('[data-action="history-prev"]').disabled=historyOffset===0;
  root.querySelector('[data-action="history-next"]').disabled=historyOffset+50>=total;
 }catch(error){if(list.isConnected)list.textContent=error.message;}
}
async function refreshQuestionFeedback(){
 const list=$("#question-feedback-list");if(!list)return;
 try{
  const reports=await desktop.questionFeedback();if(!list.isConnected)return;
  list.className="history-list";
  list.innerHTML=reports.length?reports.map(item=>'<div class="history-entry"><strong>'+e(questionTitle(item))+'</strong><small> · '+e(new Date(item.at).toLocaleDateString())+'</small><p class="feedback-comment">'+e(item.comment)+'</p><button class="btn ghost" type="button" data-action="remove-question-feedback" data-report-id="'+e(item.id)+'">Remove</button></div>').join(""):'<p>No comments yet.</p>';
 }catch(error){if(list.isConnected)list.textContent=error.message;}
}
async function importWebProgress(file){
 if(!canWrite())return;
 let text;
 if(file){if(!file.name.toLowerCase().endsWith(".json")||file.size>2*1024*1024){toast("Choose a progress JSON file under 2 MiB.");return;}try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}catch(error){toast(error.message);return;}}
 await nativeAction(async()=>{
  let imported;
  try{imported=await desktop.migrateWebProgress(text);}catch(error){const message=String(error.message||error).replace(/^Error invoking remote method [^:]+: (?:Error: )?/,"");const status=$("#web-import-status");if(status)status.textContent=message;toast(message);return;}
  if(!imported)return;
  practiceClock.reset();progressStore.accept(imported);state=readProgress(imported.state);session=null;screenMode="setup";hinted=false;
  applyTheme();render();
  const status=$("#web-import-status");if(status)status.textContent=imported.alreadyImported?"Already imported.":"Progress imported.";
  toast(imported.alreadyImported?"Already imported.":"Web progress imported.");
 });
}
function bindActivitySettings(){
 const drop=$("#web-progress-drop");
 if(drop){
  drop.addEventListener("dragover",event=>{event.preventDefault();event.stopPropagation();drop.dataset.dragging="true";});
  drop.addEventListener("dragleave",()=>delete drop.dataset.dragging);
  drop.addEventListener("drop",event=>{event.preventDefault();event.stopPropagation();delete drop.dataset.dragging;const files=event.dataTransfer?.files;if(files?.length===1)void importWebProgress(files[0]);else toast("Drop one progress JSON file.");});
 }
 for(const [id,load] of [["practice-history",refreshHistory],["question-feedback",refreshQuestionFeedback]]){
  const node=document.getElementById(id);if(!node)continue;
  node.addEventListener("toggle",()=>{if(node.open)void load();});
  if(node.open)void load();
 }
}

let courseRefreshTimer=null;
function render() {
  clearTimeout(courseRefreshTimer);courseRefreshTimer=null;
  figurePreview.capture();
  adaptiveLesson.capture();
  coursePractice.capture();
  multipartPractice.capture();
  reasoningPractice.capture();
  compoundPractice.capture();
  examPractice.capture();
  topicPractice.capture();
  syncSoundControl();
  hideMathKeyboard();
  if ($("#update-notice"))
    $("#update-notice").hidden =
      !["available", "ready"].includes(updateState.status);
  switch (view) {
    case "overview":
      renderOverview();
      break;
    case "train":
      if (sciencesPoSelected() && screenMode === "topic-practice") topicPractice.render(root);
      else if (sciencesPoSelected() && screenMode === "exam-practice") examPractice.render(root);
      else if (sciencesPoSelected() && screenMode === "compound-practice") compoundPractice.render(root);
      else if (sciencesPoSelected() && screenMode === "reasoning-practice") reasoningPractice.render(root);
      else if (sciencesPoSelected() && screenMode === "multipart-practice") multipartPractice.render(root);
      else if (sciencesPoSelected() && screenMode === "course-practice") coursePractice.render(root);
      else if (appInfo.learningFeatures===true && screenMode === "adaptive-lesson") adaptiveLesson.render(root);
      else if (appInfo.learningFeatures===true && screenMode === "figure-preview") figurePreview.render(root);
      else if (screenMode === "practice" && session) renderPractice();
      else if (screenMode === "summary" && session) renderSummary();
      else renderSetup();
      break;
    case "rewards":
      renderRewards();
      break;
    case "settings":
      renderSettings();
      break;
  }
  syncQuestionActivity();
  if(sciencesPoSelected()&&(view==="overview"||view==="train"&&screenMode==="setup")) {
    const next=courseEngine.examCourseSummary(courseRecord(),state.previewAdaptive).nextDue;
    if(next!==null)courseRefreshTimer=setTimeout(()=>{if(canWrite())render();},Math.min(2147483647,Math.max(500,next-Date.now()+30)));
  }
}
async function exportProgress() {
  return nativeAction(async () => {
    const exported=await desktop.exportProgress();
    if(exported)toast("Progress exported.");
    return exported===true;
  });
}
const help = $("#help-dialog");
document.addEventListener("click", async (ev) => {
  const target = ev.target.closest("button");
  if (!target) return;
  const action = target.dataset.action,
    nav = target.dataset.nav;
  if (action === "retry-save") {
    await retrySave();
    return;
  }
  if (action === "retry-bootstrap") {
    await initializeDesktop();
    return;
  }
  if (action === "choose-directory") {
    await chooseDirectory();
    return;
  }
  if (action === "setup-directory") {
    await setupDirectory();
    return;
  }
  if (!appInfo.configured || !canWrite()) return;
  if (nav) {
    try {
      const pending=pendingExerciseDraft();
      if(pending){const candidate=structuredClone(state);candidate[pending.key]=pending.draft;await commitProgress(candidate,()=>navTo(nav),"multipart-draft");return;}
    }catch(error){toast(error.message);return;}
    navTo(nav);
    return;
  }
  switch (action) {
    case "question-report": openQuestionReport(target);break;
    case "cancel-question-report": if(!reportSaving)$("#question-report-dialog")?.close();break;
    case "web-import": await importWebProgress();break;
    case "history-prev": historyOffset=Math.max(0,historyOffset-50);await refreshHistory();break;
    case "history-next": historyOffset+=50;await refreshHistory();break;
    case "remove-question-feedback":
      if(confirm("Remove this local comment? Copies you exported and older backups are not changed."))await nativeAction(async()=>{await desktop.removeQuestionFeedback(target.dataset.reportId);await refreshQuestionFeedback();});break;
    case "export-history":
    case "export-feedback":
      await nativeAction(async()=>{if(await desktop.exportActivity(action==="export-history"?"history":"feedback"))toast("Export saved.");});
      break;
    case "overview":
      navTo("overview");
      break;
    case "rewards":
      navTo("rewards");
      break;
    case "settings":
      navTo("settings");
      break;
    case "view-update":
      if (view !== "settings") navTo("settings");
      $("#settings-updates")?.scrollIntoView({ block: "nearest", behavior: "instant" });
      $("#settings-updates button")?.focus({ preventScroll: true });
      break;
    case "recommended-settings":
      await changePreferences(newState().settings, () => toast("Recommended settings restored. Progress unchanged."));
      break;
    case "setup":
      setup();
      break;
    case "resume":
      if (session && session.index < session.queue.length) {
        screenMode = "practice";
        navTo("train");
      } else setup();
      break;
    case "recommended":
    case "mistakes":
    case "early":
    case "all":
      start(action);
      break;
    case "course-select": {
      if(appInfo.learningFeatures!==true||!courseRecord())break;
      try {
        const next=courseEngine.selectCourse(courseRecord(),target.dataset.course);
        if(next.selection===courseRecord().selection)break;
        const candidate=structuredClone(state);candidate.previewCourse=next;
        await commitProgress(candidate,()=>{screenMode="setup";navTo(view);},"course");
      }catch(error){toast(error.message);}
      break;
    }
    case "topic-continue":
      await openTopicActivity();
      break;
    case "topic-open":
      await openTopicActivity(target.dataset.topic,target.dataset.form??null,target.dataset.question===undefined?null:Number(target.dataset.question));
      break;
    case "exam-open":
      if(sciencesPoSelected()){screenMode="exam-practice";navTo("train");}
      break;
    case "course-start":
      await openCourseActivity(target.dataset.kind);
      break;
    case "course-end": {
      if(!sciencesPoSelected())break;
      const candidate=structuredClone(state);candidate.previewCourse=courseEngine.endCourse(courseRecord());
      await commitProgress(candidate,setup,"course");
      break;
    }
    case "category": {
      const cat = target.dataset.cat;
      if(sciencesPoSelected()&&typeof cat==="string"&&cat.startsWith("course-")&&Object.hasOwn(SKILL_MAP,cat.slice(7))){
        await openCourseActivity("skill",cat.slice(7));break;
      }
      if (sciencesPoSelected() && cat === "test-free-study") {
        const open=()=>{screenMode="compound-practice";navTo("train");};
        if(state.previewCompound!==undefined)open();
        else{const candidate=structuredClone(state);candidate.previewCompound=multipartEngine.newMultipart("workshop-free-study-v1");await commitProgress(candidate,open,"multipart");}
      } else if (sciencesPoSelected() && cat === "test-free-derivative") {
        const open=()=>{screenMode="reasoning-practice";navTo("train");};
        if(state.previewReasoning!==undefined)open();
        else{const candidate=structuredClone(state);candidate.previewReasoning=multipartEngine.newMultipart("workshop-free-response-v1");await commitProgress(candidate,open,"multipart");}
      } else if (sciencesPoSelected() && cat === "test-function-study") {
        const open=()=>{screenMode="multipart-practice";navTo("train");};
        if(state.previewMultipart!==undefined)open();
        else{const candidate=structuredClone(state);candidate.previewMultipart=multipartEngine.newMultipart();await commitProgress(candidate,open,"multipart");}
      } else if (appInfo.learningFeatures===true && cat === "test-distribution-derivative") {
        const open = () => { screenMode = "adaptive-lesson"; navTo("train"); };
        if (state.previewAdaptive) open();
        else {
          const candidate = structuredClone(state);
          candidate.previewAdaptive = newLesson();
          await commitProgress(candidate, open, "adaptive");
        }
      } else if (appInfo.learningFeatures===true && Object.hasOwn(TEST_FIGURE_SKILLS, cat)) {
        if (figurePreview.select(TEST_FIGURE_SKILLS[cat])) { screenMode = "figure-preview"; navTo("train"); }
      } else if (Object.hasOwn(CMAP, cat)) start("category", cat);
      break;
    }
    case "hint":
      if (session && !session.answered) {
        hinted = true;
        $("#hint").hidden = false;
        $("#hint").textContent = currentQ().note;
        target.disabled = true;
      }
      break;
    case "reveal":
      if (session && !session.answered)
        await finishAnswer("assisted", getAnswerValue(), false, true);
      break;
    case "keyboard":
      toggleMathKeyboard();
      break;
    case "backup-keyboard":
      toggleBackupKeyboard();
      break;
    case "undefined":
      setAnswerValue("undefined");
      refreshInput();
      $("#answer").focus();
      break;
    case "key":
      insertFallbackKey(target.dataset.key);
      break;
    case "next":
      next();
      break;
    case "finish":
      finish();
      break;
    case "help":
      help.showModal();
      break;
    case "close-help":
      help.close();
      break;
    case "export":
      await exportProgress();
      break;
    case "import":
      await importProgress();
      break;
    case "reset":
      $("#reset-dialog").showModal();
      break;
    case "cancel-reset":
      $("#reset-dialog").close();
      break;
    case "confirm-reset":
      await resetProgress();
      break;
    case "sound-toggle":
      setSoundEnabled(!state.settings.sound);
      break;
    case "theme-toggle": {
      const dark =
        document.documentElement.dataset.theme === "dark" ||
        (state.settings.theme === "system" &&
          matchMedia("(prefers-color-scheme:dark)").matches);
      await changePreferences({ theme: dark ? "light" : "dark" });
      break;
    }
    case "reveal-data":
      await nativeAction(() => desktop.revealDataDirectory());
      break;
    case "backup":
      await nativeAction(async () => {
        await desktop.backup();
        toast("Recovery backup created.");
      });
      break;
    case "check-updates":
      await updateAction("checkForUpdates");
      break;
    case "download-update":
      await updateAction("downloadUpdate");
      break;
    case "install-update":
      await updateAction("installUpdate");
      break;
  }
});
document.addEventListener("change", (ev) => {
  if (!appInfo.configured || !canWrite()) return;
  const input = ev.target;
  if (input.id === "sound-effects") setSoundEnabled(input.checked);
  if (input.id === "session-size" && [6, 12, 20].includes(Number(input.value)))
    changePreferences({ size: Number(input.value) });
  if (input.type !== "radio" || !input.checked) return;
  const key = input.dataset.setting, value = input.value;
  if (key === "dailyGoal" && DAILY_GOALS.includes(Number(value)))
    changePreferences({ dailyGoal: Number(value) });
  if (key === "size" && [6, 12, 20].includes(Number(value)))
    changePreferences({ size: Number(value) });
  if (key === "theme" && ["system", "light", "dark"].includes(value))
    changePreferences({ theme: value });
});
// Refresh due counts after returning from the background, while preserving drafts.
document.addEventListener("visibilitychange", () => {
  if (
    !document.hidden &&
    appInfo.configured &&
    canWrite() &&
    (view === "overview" || (view === "train" && screenMode === "setup"))
  )
    render();
});

const desktop = window.epsilon;
const progressStore = desktop ? createProgressStore(desktop) : null;
let appInfo = {
  configured: false,
  directory: "",
  suggestedDirectory: "",
  version: "",
  revision: 0,
};
let selectedDirectory = "";
let pendingSave = null;
let writing = false;
let nativeBusy = false;
let preparingClose = false;
let inFlightSave = Promise.resolve();
let nativeOperation = Promise.resolve();
let updateState = { status: "idle" };
let closeDraftRelease = null;
function acknowledgeSavedDrafts(){
  multipartPractice.acceptSavedDraft(state.previewMultipart);
  reasoningPractice.acceptSavedDraft(state.previewReasoning);
  compoundPractice.acceptSavedDraft(state.previewCompound);
  examPractice.acceptSavedDraft(state.previewExam);
  topicPractice.acceptSavedDraft(topicEngine.activeTopicRecord(topicRecord()));
  coursePractice.acceptSavedDraft(courseRecord()?.session);
  adaptiveLesson.acceptSavedDraft(state.previewAdaptive);
}
const draftSaver=createDraftSaveController({
  enabled:()=>appInfo.learningFeatures===true&&canWrite(),
  capture:()=>appInfo.learningFeatures===true?pendingExerciseDraft():null,
  write:async pending=>{
    const candidate=structuredClone(state);candidate[pending.key]=pending.draft;
    await progressStore.save(candidate);return candidate;
  },
  onSaved:(pending,candidate)=>{
    if(candidate){state=candidate;acknowledgeSavedDrafts();}
    if(!pendingSave)saveNotice(null);
  },
  onError:error=>{if(!pendingSave)saveNotice(error,true);},
});
// Buttons can add/remove reasoning rows or table points without a native input
// event. Capturing these events schedules only a draft comparison after idle.
for(const event of ["input","change","click"])
  root.addEventListener(event,()=>{if(appInfo.learningFeatures===true)draftSaver.signal();},true);

function readProgress(saved) {
  const defaults = newState();
  if (!saved) return defaults;
  if (
    saved.version !== 1 ||
    !saved.records ||
    typeof saved.records !== "object"
  ) {
    throw new Error(
      "This progress file requires a compatible version of ε-math.",
    );
  }
  // The main process validates saved data. Merge newly introduced defaults while
  // retaining unknown exercise IDs, earned rewards and other forward-compatible data.
  const progress = structuredClone(saved);
  progress.daily = { ...defaults.daily, ...progress.daily };
  for (const question of BANK) {
    const record = progress.records[question.id];
    if (!record) continue;
    progress.records[question.id] = {
      stage: 0,
      due: 0,
      attempts: 0,
      correct: 0,
      everCorrect: false,
      last: "wrong",
      lastAt: 0,
      ...record,
    };
  }
  if (!Number.isFinite(progress.wins)) {
    progress.wins = Math.min(
      progress.independent || 0,
      (progress.reviews || 0) +
        Math.max(
          0,
          Math.ceil(((progress.xp || 0) - 20 * (progress.reviews || 0)) / 10),
        ),
    );
  }
  return {
    ...defaults,
    ...progress,
    settings: { ...defaults.settings, ...progress.settings },
  };
}

function canWrite() {
  return (
    appInfo.configured &&
    !writing &&
    !pendingSave &&
    !nativeBusy &&
    !preparingClose
  );
}

function setBusy() {
  const busy = writing || nativeBusy || !!pendingSave || preparingClose;
  root.inert = busy;
  root.setAttribute("aria-busy", String(writing || nativeBusy));
  if(appInfo.learningFeatures===true)practiceClock.sample();
  document.querySelector(".header").inert = busy;
  document.body.classList.toggle("saving-progress", writing);
}

function saveNotice(error, draft = false) {
  const notice = $("#save-status");
  notice.hidden = !error;
  notice.replaceChildren();
  if (!error) return;
  const copy = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = "Your answer has not been saved";
  const detail = document.createElement("p");
  detail.textContent =
    "Keep ε-math open. Your current answer is ready to save again. " +
    error.message;
  if (pendingSave?.kind !== "answer") {
    title.textContent = "Changes have not been saved";
    detail.textContent =
      "Keep ε-math open and retry the save. " + error.message;
  }
  if(draft){
    title.textContent="Your draft has not been saved";
    detail.textContent="You can keep editing. Retry before closing ε-math. "+error.message;
  }
  const retry = document.createElement("button");
  retry.className = "btn primary";
  retry.dataset.action = "retry-save";
  retry.textContent = "Retry save";
  copy.append(title, detail);
  notice.append(copy, retry);
}

function commitProgress(candidate, onCommit, kind = "answer", activity = null) {
  if (!canWrite()) return Promise.resolve(false);
  pendingSave = { state: structuredClone(candidate), intent:structuredClone(candidate), base:structuredClone(state), onCommit, kind,
    activity:appInfo.learningFeatures===true?{...(activity??{}),kind,timings:practiceClock.snapshot()}:undefined,
    releaseDraft:appInfo.learningFeatures===true?draftSaver.pause():()=>{} };
  return retrySave();
}

function retrySave() {
  if(!pendingSave){
    if(appInfo.learningFeatures===true&&draftSaver.error)return draftSaver.flush();
    return inFlightSave;
  }
  if(writing)return inFlightSave;
  const transaction = pendingSave;
  writing = true;
  hideMathKeyboard();
  saveNotice(null);
  setBusy();
  const submit = $("#submit");
  if (submit && transaction.kind === "answer") submit.textContent = "Saving…";
  inFlightSave = (async () => {
    try {
      if(appInfo.learningFeatures===true){
        await draftSaver.settle();
        const latest=structuredClone(state),changed=changedProgressKeys(transaction.base,transaction.intent);
        const pending=pendingExerciseDraft();
        if(pending&&!changed.has(pending.key))latest[pending.key]=pending.draft;
        transaction.state=rebaseProgress(transaction.base,transaction.intent,latest);
      }
      await progressStore.save(transaction.state,transaction.activity);
      if(transaction.activity?.timings)practiceClock.acknowledge(transaction.activity.timings);
    } catch (error) {
      writing = false;
      if (submit) submit.textContent = "Check";
      saveNotice(error);
      setBusy();
      return false;
    }
    state = transaction.state;
    if(appInfo.learningFeatures===true){draftSaver.reset();acknowledgeSavedDrafts();}
    pendingSave = null;
    transaction.releaseDraft();
    writing = false;
    setBusy();
    try {
      transaction.onCommit?.();
    } catch (error) {
      render();
      toast("Progress saved. The screen was refreshed.");
      console.error("Unable to render saved feedback", error);
    }
    return true;
  })();
  return inFlightSave;
}

async function changePreferences(changes, after) {
  if (!canWrite()) return;
  const previousFocus = view === "settings" ? document.activeElement : null;
  const candidate = structuredClone(state);
  Object.assign(candidate.settings, changes);
  await commitProgress(
    candidate,
    () => {
        applyTheme();
      syncSoundControl();
      if (view === "settings") {
        syncSettingsPage(state.settings);
        if (previousFocus?.isConnected && document.activeElement === document.body)
          previousFocus.focus({ preventScroll: true });
      }
      after?.();
    },
    "preferences",
  );
}

async function nativeAction(action) {
  if (!canWrite()) return;
  nativeBusy = true;
  const releaseDraft=appInfo.learningFeatures===true?draftSaver.pause():()=>{};
  hideMathKeyboard();
  setBusy();
  nativeOperation = (async () => {
    try {
      if(appInfo.learningFeatures===true){if(!await draftSaver.flush())return;await flushPracticeTime();}
      return await action();
    } catch (error) {
      toast(error.message || "This action could not be completed.");
    } finally {
      nativeBusy = false;
      releaseDraft();
      setBusy();
    }
  })();
  return nativeOperation;
}

async function importProgress() {
  await nativeAction(async () => {
    const imported = await desktop.importProgress();
    if (!imported) return;
    const restored = readProgress(imported.state);
    practiceClock.reset();
    progressStore.accept(imported);
    state = restored;
    session = null;
    screenMode = "setup";
    hinted = false;
    applyTheme();
    navTo("overview");
    toast("Progress imported.");
  });
}

async function resetProgress() {
  if (!canWrite()) return;
  $("#reset-dialog").close();
  let backedUp = false;
  await nativeAction(async () => {
    await desktop.backup();
    backedUp = true;
  });
  if (!backedUp) return;
  const candidate = newState();
  candidate.settings = { ...state.settings };
  await commitProgress(
    candidate,
    () => {
      session = null;
      screenMode = "setup";
      hinted = false;
      navTo("overview");
      practiceClock.reset();
      toast("Progress reset. A recovery backup was saved.");
    },
    "reset",
  );
}

function renderSetupFolder(message = "") {
  document.body.classList.add("desktop-setup");
  const preview = appInfo.channel === "preview";
  root.innerHTML = `<section class="panel folder-setup">
    <img class="setup-logo" src="${new URL("./assets/logo.svg", import.meta.url).href}" alt="" width="72" height="72">
    <h1>${preview ? "Your preview space" : "Your progress folder"}</h1>
    <p>${preview ? "Separate progress for trying new features." : "ε-math saves your progress and recovery backups here."}</p>
    <div class="folder-choice"><span class="eyebrow">${selectedDirectory === appInfo.suggestedDirectory ? "Recommended folder" : "Selected folder"}</span><p>${e(selectedDirectory)}</p></div>
    ${message ? `<p class="setup-error" role="alert">${e(message)}</p>` : ""}
    <div class="start-actions">${btn(preview ? "Open preview" : "Use this folder", "setup-directory")}${preview ? "" : btn("Choose a folder", "choose-directory", "secondary")}</div>
    <small>Saved on this computer.</small>
  </section>`;
}

async function chooseDirectory() {
  if (nativeBusy) return;
  nativeBusy = true;
  setBusy();
  try {
    const directory = await desktop.chooseDataDirectory();
    if (directory) selectedDirectory = directory;
    renderSetupFolder();
  } catch (error) {
    renderSetupFolder(error.message);
  } finally {
    nativeBusy = false;
    setBusy();
  }
}

async function setupDirectory() {
  if (nativeBusy) return;
  nativeBusy = true;
  setBusy();
  try {
    const snapshot = await desktop.setup(selectedDirectory || undefined);
    nativeBusy = false;
    await activateDesktop(snapshot);
  } catch (error) {
    nativeBusy = false;
    renderSetupFolder(error.message);
  } finally {
    setBusy();
  }
}

async function activateDesktop(snapshot) {
  appInfo = snapshot;
  document.documentElement.dataset.channel=appInfo.channel;
  document.documentElement.dataset.learningFeatures=String(appInfo.learningFeatures===true);
  if (snapshot.channel === "preview") {
    document.title = "ε-math Preview";
    if (!document.querySelector(".preview-badge")) document.querySelector(".brand").insertAdjacentHTML("beforeend", '<span class="preview-badge">Preview</span>');
  }
  progressStore.accept(snapshot);
  state = readProgress(snapshot.state);
  REACTION_PHOTOS = Object.fromEntries(
    Object.entries(snapshot.photos || {}).filter(
      ([, uri]) =>
        typeof uri === "string" &&
        /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(uri),
    ),
  );
  selectedDirectory = snapshot.directory || snapshot.suggestedDirectory;
  if (!snapshot.configured) {
    renderSetupFolder();
    return;
  }
  document.body.classList.remove("desktop-setup");
  applyTheme();
  const openLanding = () => {
    navTo("overview");
  };
  openLanding();
  loadMathLive();
  if (!snapshot.state)
    await commitProgress(state, openLanding, "initialization");
  await desktop.confirmUpdateBoot?.();
}

async function initializeDesktop() {
  document.body.classList.add("desktop-setup");
  root.innerHTML =
    '<div class="opening-state" role="status">Opening ε-math…</div>';
  try {
    if (!desktop) throw new Error("Open ε-math in its desktop application.");
    await activateDesktop(await desktop.bootstrap());
  } catch (error) {
    root.innerHTML = `<section class="panel folder-setup"><h1>Progress could not be opened</h1><p role="alert">${e(error.message)}</p>${btn("Try again", "retry-bootstrap")}</section>`;
  }
}

function updatesCard() {
  if (appInfo.channel === "preview") return `<div class="settings-row settings-update-row" id="settings-updates"><div class="settings-row-copy"><span class="settings-symbol">${settingsIcon("update")}</span><div><h3>Preview <span class="settings-version">v${e(appInfo.version)}</span></h3><p>Preview builds are installed separately. Your regular app keeps its automatic updates.</p></div></div></div>`;
  const status = updateState.status;
  const availableVersion = e(updateState.version || "");
  const progress = Math.max(0, Math.min(100, Number(updateState.percent) || 0));
  let text = "Check for a newer version.",
    action = btn("Check for updates", "check-updates", "secondary");
  if (status === "checking") {
    text = "Checking for updates…";
    action = '<button class="btn secondary" disabled>Checking…</button>';
  }
  if (status === "up-to-date") text = "You have the latest version.";
  if (status === "available") {
    text = `Version ${availableVersion} is available. The update will download and restart ε-math.`;
    action = btn("Update now", "download-update");
  }
  if (status === "downloading") {
    text = `Downloading ${Math.round(progress)}%`;
    action = `<progress value="${progress}" max="100" aria-label="Update download"></progress>`;
  }
  if (status === "ready") {
    text = `Version ${availableVersion} is ready.`;
    action = btn("Restart & install", "install-update");
  }
  if (status === "installing") {
    text = "Preparing the update…";
    action = '<button class="btn secondary" disabled>Installing…</button>';
  }
  if (status === "error")
    text = e(
      updateState.message ||
        "The update check could not finish. Try again when connected.",
    );
  return `<div class="settings-row settings-update-row" id="settings-updates">
    <div class="settings-row-copy"><span class="settings-symbol">${settingsIcon("update")}</span><div>
      <h3>Updates <span class="settings-version">v${e(appInfo.version)}</span></h3>
      <p role="status">${text}</p>
    </div></div>
    <div class="settings-control update-actions">${action}</div>
  </div>`;
}

function receiveUpdate(event) {
  const statuses = [
    "idle",
    "checking",
    "available",
    "downloading",
    "ready",
    "installing",
    "up-to-date",
    "error",
  ];
  if (!event || !statuses.includes(event.status)) return;
  updateState = { ...event };
  const card = $("#settings-updates");
  if (appInfo.configured && view === "settings" && card) {
    const focused = card.contains(document.activeElement);
    card.outerHTML = updatesCard();
    if (focused && canWrite()) $("#settings-updates button")?.focus({ preventScroll: true });
  }
  let notice = $("#update-notice");
  if (!notice) {
    notice = document.createElement("div");
    notice.id = "update-notice";
    notice.className = "update-notice shell";
    notice.setAttribute("role", "status");
    $("#save-status").after(notice);
  }
  notice.hidden =
    !["available", "ready"].includes(event.status);
  notice.innerHTML = `<span>${event.status === "ready" ? "Update ready" : "Update available"}${event.version ? " · " + e(event.version) : ""}</span>${btn("View update", "view-update", "secondary")}`;
}

async function updateAction(method) {
  if (!canWrite()) return;
  try {
    const result = await desktop[method]();
    if (method === "downloadUpdate" && result?.status === "ready") {
      await desktop.installUpdate();
    }
  } catch (error) {
    receiveUpdate({ status: "error", message: error.message });
  }
}

if (desktop) {
  desktop.onUpdate(receiveUpdate);
  desktop.onCloseCancelled?.(() => {
    preparingClose = false;
    closeDraftRelease?.();closeDraftRelease=null;
    setBusy();
  });
  desktop.onPrepareClose(async () => {
    closeDraftRelease??=draftSaver.pause();
    preparingClose = true;
    setBusy();
    await nativeOperation;
    const reportSaved=reportSaving?await reportSaving:true;
    await inFlightSave;
    let draftSaved=true;
    if(!pendingSave&&!writing&&appInfo.learningFeatures===true) {
      try {draftSaved=await draftSaver.flush();}
      catch(error){draftSaved=false;toast("Could not save your exercise draft. "+error.message);}
    }
    await progressStore.flush();
    const timingSaved=await flushPracticeTime();
    const unfinishedReport=Boolean($("#question-report-dialog[open] textarea")?.value.trim());
    const ready = reportSaved && !unfinishedReport && draftSaved && timingSaved && !pendingSave && !writing;
    if (!ready) {
      if(unfinishedReport)toast("Save or cancel your question comment before closing.");
      closeDraftRelease?.();closeDraftRelease=null;
      preparingClose = false;
      setBusy();
    }
    return ready;
  });
}
// The observer also covers archived figure and paper navigation that renders
// inside its component without calling the main render function.
new MutationObserver(syncQuestionActivity).observe(root,{childList:true,subtree:true});
for(const event of ["focus","blur","visibilitychange"])window.addEventListener(event,()=>{practiceClock.sample();});
document.addEventListener("visibilitychange",()=>{practiceClock.sample();void flushPracticeTime();});
setInterval(()=>{if(appInfo.learningFeatures===true){practiceClock.sample();if(canWrite())void flushPracticeTime();}},10000);
setInterval(()=>{if(appInfo.learningFeatures===true)practiceClock.sample();},1000);
// Prevent a dropped file outside the explicit migration target from opening
// in the renderer; local File bytes are read only by the drop-zone handler.
document.addEventListener("dragover",event=>{if(event.dataTransfer?.types.includes("Files"))event.preventDefault();});
document.addEventListener("drop",event=>{if(event.dataTransfer?.types.includes("Files"))event.preventDefault();});
initializeDesktop();
