const questions = [
  { id: "initiative", topic: "Initiative", prompt: "Tell me about a time you took initiative.",
    tip: "Describe the gap you noticed, how you got buy-in, and what changed after you acted.",
    follow: "How did you know that was the right thing to fix?" },
  { id: "teamwork", topic: "Teamwork", prompt: "Tell me about a team you worked well with.",
    tip: "Explain how the team divided the work and give one example of something you did to help the group deliver.",
    follow: "What would your teammates say they relied on you for?" },
  { id: "conflict", topic: "Teamwork", prompt: "Describe a disagreement on a team.",
    tip: "Describe the two priorities, how you heard the other person out, and how the team decided what to do.",
    follow: "What did you change your mind about?" },
  { id: "friction", topic: "Initiative", prompt: "Tell me about a process you improved.",
    tip: "Describe how the old process worked and what you tried. A before-and-after observation can be enough when no formal metric exists.",
    follow: "How would you check that the improvement held up?" },
  { id: "mistake", topic: "Growth", prompt: "Tell me about a mistake you made.",
    tip: "Own the decision, describe the repair, and give one specific change you made in your later work.",
    follow: "When did you apply that lesson again?" },
  { id: "feedback", topic: "Growth", prompt: "Tell me about feedback that changed your approach.",
    tip: "Explain what you were doing, what you heard, and which behavior you changed.",
    follow: "What evidence showed the new approach helped?" },
  { id: "deadline", topic: "Problem solving", prompt: "Tell me about a time you managed competing deadlines.",
    tip: "Name the competing commitments, the rule you used to prioritize, and who you kept informed.",
    follow: "What did you defer, and how did you communicate that choice?" },
  { id: "ambiguous", topic: "Problem solving", prompt: "Describe a problem with an unclear starting point.",
    tip: "Explain what was missing, how you tested an assumption, and how the result shaped your next step.",
    follow: "What would you do if your assumption were wrong?" },
  { id: "technical", topic: "Problem solving", prompt: "Walk me through a project you’re proud of.",
    tip: "Start with the goal and your contribution. Describe one trade-off and how you checked that the work met the requirements.",
    follow: "If you had one more week, what would you improve first?" },
  { id: "learning", topic: "Growth", prompt: "Tell me about a time you had to learn something quickly.",
    tip: "Name the gap, the resource or person you used, and what you did to verify you could apply it.",
    follow: "Where did you get stuck and how did you get unstuck?" },
  { id: "intro", topic: "Motivation", prompt: "Tell me about yourself.",
    tip: "Use a present–past–future structure. Say what you study, share one relevant example, and connect it to what you want to learn in the role.",
    follow: "Which part of your background best prepares you for this internship?", behavioral: false },
  { id: "interest", topic: "Motivation", prompt: "Why this internship?",
    tip: "Choose one responsibility from the posting and one specific thing you learned about the team. Connect them to what you’ve done and what you want to learn.",
    follow: "What would you want to take ownership of during the internship?", behavioral: false }
];

const practiceQuestions = [
  {
    id: "intro", prompt: "Tell me about yourself.",
    guidance: "Open with what you study or do now. Use STAR to prepare one relevant example, then close by connecting it to the internship."
  },
  {
    id: "project-challenge",
    prompt: "Walk me through a project you’ve worked on. What was the biggest challenge you faced? How did you handle it?"
  },
  { id: "learn-from-failure", prompt: "Tell me about a time you learned from failure." },
  { id: "unfamiliar-problem", prompt: "How do you approach a problem you don’t understand?" },
  { id: "didnt-work", prompt: "Describe a time something didn’t work." },
  { id: "team-disagreement", prompt: "Tell me about a time you worked on a team. How do you handle disagreements?" },
  {
    id: "different-personality",
    prompt: "Talk about a time when you had to work closely with someone whose personality was very different from yours."
  },
  {
    id: "overwhelming-responsibilities",
    prompt: "Sometimes it’s just not possible to get everything on your to-do list done. Tell me about a time your responsibilities got a little overwhelming. What did you do?"
  },
  { id: "under-pressure", prompt: "Tell me about a time you were under a lot of pressure. How did you get through it?" },
  { id: "persuade", prompt: "Give me an example of a time when you persuaded someone to see your point of view." },
  { id: "proudest-accomplishment", prompt: "Tell me about your proudest professional accomplishment." },
  {
    id: "weaknesses", prompt: "What are your weaknesses?",
    guidance: "Name one area you’re working to improve. Use STAR to show when you noticed it, what you changed, and how you know you’re making progress."
  },
  { id: "underqualified", prompt: "Tell me about a time when you felt underqualified. What did you do to find success?" }
];
const questionsById = new Map([...questions, ...practiceQuestions].map(question => [question.id, question]));

const select = document.querySelector("#prompt");
const selectedQuestion = document.querySelector("#selected-question");
const questionGuidance = document.querySelector("#practice-question-guidance");
const form = document.querySelector("#star-form");
const fields = [...form.querySelectorAll("textarea")];
const checkboxes = [...document.querySelectorAll(".checklist input")];
const progress = document.querySelector("#check-progress");
const output = document.querySelector("#review-output");
const answer = document.querySelector("#answer");
const copyStatus = document.querySelector("#copy-status");
const storageKey = "offer-playbook-drafts-v1";
const filters = document.querySelector("#filters");
const list = document.querySelector("#question-list");
const questionCount = document.querySelector("#question-count");
let drafts = {};
let activeFilter = "All";

function updateProgress() {
  const count = checkboxes.filter(checkbox => checkbox.checked).length;
  progress.textContent = `${count} of ${checkboxes.length} details checked`;
}

function loadDraft() {
  const question = questionsById.get(select.value);
  selectedQuestion.textContent = question.prompt;
  questionGuidance.textContent = question.guidance ?? "";
  questionGuidance.hidden = !question.guidance;
  const draft = drafts[select.value];
  fields.forEach(field => {
    field.value = draft?.fields?.[field.id] ?? "";
    field.setCustomValidity("");
  });
  checkboxes.forEach((checkbox, index) => {
    checkbox.checked = Boolean(draft?.checks?.[index]);
  });
  output.hidden = true;
  copyStatus.textContent = "";
  updateProgress();
}

function saveDraft() {
  drafts[select.value] = {
    fields: Object.fromEntries(fields.map(field => [field.id, field.value])),
    checks: checkboxes.map(checkbox => checkbox.checked)
  };
  try {
    localStorage.setItem(storageKey, JSON.stringify({ active: select.value, drafts }));
  } catch {
    document.querySelector("#save-note").textContent = "Browser storage is unavailable. Copy your answer before closing this page.";
  }
}

function selectQuestion(id) {
  const question = questionsById.get(id);
  if (!question) return;
  select.querySelector("optgroup")?.remove();
  if (!practiceQuestions.some(item => item.id === id)) {
    const group = document.createElement("optgroup");
    group.label = "From the Question Bank";
    group.append(new Option(question.prompt, id));
    select.append(group);
  }
  select.value = id;
}

function startQuestion(id) {
  saveDraft();
  selectQuestion(id);
  loadDraft();
  saveDraft();
}

function appendTip(container, label, value) {
  const paragraph = document.createElement("p");
  const heading = document.createElement("strong");
  heading.textContent = label + " ";
  paragraph.append(heading, value);
  container.append(paragraph);
}

function renderQuestions() {
  const visibleQuestions = questions.filter(question => activeFilter === "All" || question.topic === activeFilter);
  list.replaceChildren();
  visibleQuestions.forEach(question => {
    const disclosure = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = question.prompt;
    disclosure.append(summary);
    appendTip(disclosure, "What to cover", question.tip);
    appendTip(disclosure, "Likely follow-up", question.follow);
    if (question.behavioral !== false || practiceQuestions.some(item => item.id === question.id)) {
      const link = document.createElement("a");
      link.href = "#practice";
      link.className = "text-link";
      link.textContent = "Practice in the STAR builder";
      link.addEventListener("click", () => {
        startQuestion(question.id);
        requestAnimationFrame(() => select.focus({ preventScroll: true }));
      });
      disclosure.append(link);
    }
    list.append(disclosure);
  });
  questionCount.textContent = `${visibleQuestions.length} questions shown`;
}

practiceQuestions.forEach(question => {
  select.add(new Option(question.prompt, question.id));
});

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  drafts = saved?.drafts ?? {};
  selectQuestion(saved?.active);
} catch {
  document.querySelector("#save-note").textContent = "Saved drafts are unavailable in this browser.";
}
loadDraft();

select.addEventListener("change", () => {
  loadDraft();
  saveDraft();
});
fields.forEach(field => field.addEventListener("input", () => {
  field.setCustomValidity("");
  output.hidden = true;
  copyStatus.textContent = "";
  saveDraft();
}));
checkboxes.forEach(checkbox => checkbox.addEventListener("change", () => {
  updateProgress();
  saveDraft();
}));

form.addEventListener("submit", event => {
  event.preventDefault();
  const emptyField = fields.find(field => !field.value.trim());
  if (emptyField) {
    emptyField.setCustomValidity("Add a detail for this part of your answer.");
    emptyField.reportValidity();
    return;
  }
  answer.textContent = fields.map(field => field.value.trim()).join("\n\n");
  copyStatus.textContent = "";
  output.hidden = false;
  document.querySelector("#review-title").focus();
});

document.querySelector("#copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(answer.textContent);
    copyStatus.textContent = "Answer copied.";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(answer);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyStatus.textContent = "Answer selected. Use your device’s copy command.";
  }
});

const topics = ["All", ...new Set(questions.map(question => question.topic))];
topics.forEach(topic => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = topic;
  button.setAttribute("aria-pressed", String(topic === activeFilter));
  button.addEventListener("click", () => {
    filters.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    activeFilter = topic;
    renderQuestions();
  });
  filters.append(button);
});
renderQuestions();
