// The Settings screen describes existing learning behavior without adding new
// switches that could accidentally disable scheduled practice.
const ICONS = {
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  session: '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 9h6m-6 4h6m-6 4h3"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/>',
  theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  update: '<path d="M20 11a8 8 0 1 0-2 6m2-13v7h-7M4 20v-7h7"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6l-8-3Z"/><path d="m8 12 3 3 5-6"/>',
  book: '<path d="M4 5h5a3 3 0 0 1 3 3v12a4 4 0 0 0-3-2H4V5Zm16 0h-5a3 3 0 0 0-3 3v12a4 4 0 0 1 3-2h5V5Z"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
};
export function settingsIcon(name) {
  return `<svg class="settings-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}
const segments = (key, title, description, options, selected) => `<fieldset class="settings-segments" aria-describedby="${description}"><legend class="visually-hidden">${title}</legend><div class="settings-options" style="--options:${options.length}">${options.map(([value, label]) => `<label class="settings-option"><input id="pref-${key}-${value}" type="radio" name="pref-${key}" data-setting="${key}" value="${value}" ${value === selected ? "checked" : ""}><span>${label}</span></label>`).join("")}</div></fieldset>`;
const row = (icon, title, description, descriptionId, control) => `<div class="settings-row"><div class="settings-row-copy"><span class="settings-symbol">${settingsIcon(icon)}</span><div><h3>${title}</h3><p id="${descriptionId}">${description}</p></div></div><div class="settings-control">${control}</div></div>`;
const heading = (id, name) => `<h2 class="settings-heading" id="${id}">${name}</h2>`;
const disclosure = (id, icon, name, subtitle, content) => `<details class="settings-disclosure" id="${id}"><summary><span class="settings-symbol">${settingsIcon(icon)}</span><span class="settings-disclosure-copy"><strong>${name}</strong><small>${subtitle}</small></span><span class="settings-chevron">${settingsIcon("chevron")}</span></summary><div class="settings-disclosure-body">${content}</div></details>`;
export function renderSettingsPage({ settings, directory, updateCard, escapeHTML: e, button: btn, intervals, weights, activity=false }) {
  const goal = segments("dailyGoal", "Daily goal", "goal-description", [[0,"Off"],[3,"3"],[5,"5"],[10,"10"]], settings.dailyGoal);
  const size = segments("size", "Exercises per session", "size-description", [[6,"6"],[12,"12"],[20,"20"]], settings.size);
  const theme = segments("theme", "Appearance", "theme-description", [["system","System"],["light","Light"],["dark","Dark"]], settings.theme);
  const sound = `<label class="settings-switch"><input id="sound-effects" type="checkbox" aria-label="Sound effects" aria-describedby="sound-description" ${settings.sound ? "checked" : ""}><span class="settings-switch-track" aria-hidden="true"></span><span class="settings-switch-state">${settings.sound ? "On" : "Off"}</span></label>`;
  return `<div class="settings-page">
    <header class="settings-intro"><h1>Your learning space</h1><p>Choose a rhythm that works for you.</p></header>
    <section class="settings-section" aria-labelledby="settings-learning">
      ${heading("settings-learning","Learning")}
      <div class="settings-card">
        ${row("target","Daily goal","Aim for 5 wins to start. A win is a new or due exercise answered correctly without help.","goal-description",goal)}
        ${row("session","Session length","Exercises per session. Choose 6 for a short practice or 12 for a regular one.","size-description",size)}
        ${disclosure("review-explanation","clock","How spaced reviews work","Revisit exercises at increasing intervals.",`
          <p>Every independent correct answer on a new or due exercise advances your review schedule by one stage.</p>
          <div class="settings-review-timeline" aria-label="Review schedule">${intervals.slice(1).map((label,i)=>`<div><span class="review-timeline-dot"></span><strong>${label}</strong><small>${weights[i+1]}%</small></div>`).join("")}</div>
          <p><strong>After a mistake or help:</strong> the original exercise is due in 2 minutes. A related exercise may appear after two other attempts.</p>
          <p>Mastery is the average of these stage weights, including unseen exercises at 0%. Only new or due independent correct answers earn XP. Wrong or assisted answers reset the answer streak; early correct reviews count toward the streak but not XP.</p>
        `)}
      </div>
    </section>
    <section class="settings-section" aria-labelledby="settings-experience">
      ${heading("settings-experience","Experience")}
      <div class="settings-card">
        ${row("sound","Sound effects","Short cues for answers, achievements and rewards.","sound-description",sound)}
        ${row("theme","Appearance","Match your system, or choose the theme you prefer.","theme-description",theme)}
        <div class="settings-foot"><span>Preferences save automatically.</span><button class="settings-text-button" type="button" data-action="recommended-settings">Use recommended settings</button></div>
      </div>
    </section>
    <section class="settings-section" aria-labelledby="settings-app">
      ${heading("settings-app","Application")}
      <div class="settings-card">
        ${updateCard}
        ${activity?disclosure("web-migration","folder","Import web progress","Move your old web app progress here.",`
          <button type="button" class="web-dropzone" id="web-progress-drop" data-action="web-import"><strong>Drop your progress JSON here</strong><small>or choose a file</small></button>
          <p>Imports into an empty algebra history. Other study records stay intact.</p>
          <p id="web-import-status" role="status"></p>
        `):""}
        ${activity?disclosure("practice-history","clock","Practice history","Answers, results and measured time.",`
          <p>Foreground question time. Older records may have no duration. History export includes your submitted answers.</p>
          <div class="settings-data-actions">${btn("Export history","export-history","secondary")}</div>
          <div id="practice-history-list" aria-live="polite"></div>
          <div class="history-paging"><button type="button" class="btn secondary" data-action="history-prev">Previous</button><span id="history-page"></span><button type="button" class="btn secondary" data-action="history-next">Next</button></div>
        `):""}
        ${activity?disclosure("question-feedback","book","Question feedback","Private comments saved on this computer.",`
          <p>Nothing is sent automatically. Export encrypted comments to share with the developer.</p>
          <div class="settings-data-actions">${btn("Export encrypted feedback","export-feedback","secondary")}</div>
          <div id="question-feedback-list" aria-live="polite"></div>
        `):""}
        ${disclosure("settings-data","folder","Your progress","Saved on this computer, even when you are offline.",`
          <p>Choose a backup or export to keep a separate copy of your progress.${activity?" SQLite backups include local history and comments. Progress JSON contains learning records only.":""}</p>
          <div class="settings-data-path"><span>Data folder</span><code>${e(directory)}</code></div>
          <div class="settings-data-actions">${btn("Open folder","reveal-data","secondary")}${btn("Create backup","backup","secondary")}${btn("Export progress","export","secondary")}${btn("Import progress","import","secondary")}</div>
          <div class="settings-reset"><button type="button" class="settings-text-button settings-danger" data-action="reset">${activity?"Reset learning progress":"Reset all progress"}</button><small>Requires confirmation and creates a recovery backup.${activity?" History and comments are kept.":""}</small></div>
        `)}
        ${disclosure("answer-explanation","book","How answers are checked","Exact algebra, not numerical guesses.",`
          <p>Equivalent expressions are accepted using exact rational polynomial arithmetic. Some exercises also require an expanded or simplified final answer.</p>
          <p>Supported input includes integer powers, decimals, fractions, numerical absolute values and exact rational square roots. Symbolic rational expressions are compared on their common domain; the original domain restrictions still apply. The checker does not prove that domains are identical.</p>
          <p>MathLive, mathematical fonts and KaTeX are bundled for offline use. Legacy progress may have a conservative reconstructed victory count.</p>
        `)}
      </div>
    </section>
    <footer class="settings-bottom">${settingsIcon("shield")}<span>Private by design. Your learning progress stays on your device.</span></footer>
  </div>`;
}
export function syncSettingsPage(settings) {
  for (const input of document.querySelectorAll(".settings-page input[data-setting]")) {
    input.checked = String(settings[input.dataset.setting]) === input.value;
  }
  const sound = document.querySelector(".settings-page #sound-effects");
  if (sound) {
    sound.checked = settings.sound;
    document.querySelector(".settings-switch-state").textContent = settings.sound ? "On" : "Off";
  }
}
