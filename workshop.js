const form = document.querySelector("#workshop-form");
const resume = document.querySelector("#resume-text");
const role = document.querySelector("#role-text");
const compareButton = document.querySelector("#compare-resume");
const results = document.querySelector("#workshop-results");
const matches = document.querySelector("#workshop-matches");
const resultsNote = document.querySelector("#workshop-results-note");
const reference = document.querySelector("#star-reference");
const referenceEvidence = document.querySelector("#star-reference-evidence");
const referenceTip = document.querySelector("#star-reference-tip");
const pendingFiles = new Set();
const maxFileSize = 8 * 1024 * 1024;

const exampleResume = `Campus Food Pantry Volunteer
• Built an Excel dashboard to track weekly inventory and flag low-stock items.
• Presented restocking recommendations to the student leadership team.
• Coordinated schedules for 12 volunteers during finals week.
Residence Hall Desk Assistant
• Checked in visitors and answered questions about campus services.`;

const exampleRole = `Operations Intern
Responsibilities
• Analyze inventory data and build weekly reports in spreadsheets.
• Communicate findings and recommendations to the operations team.
• Coordinate shift schedules with campus partners.`;

const concepts = [
  {
    label: "Spreadsheets",
    pattern: /\b(?:microsoft excel|excel|google sheets|spreadsheets?|pivot tables?)\b/gi,
    tip: "Explain what you tracked, how you organized or checked the data, and what someone could do with the spreadsheet."
  },
  {
    label: "Reporting",
    pattern: /\b(?:reports?|reporting|dashboards?|visuali[sz](?:ation|ations|e|ed))\b/gi,
    tip: "Describe who needed the information, what you chose to show, and how it informed a decision."
  },
  {
    label: "Data analysis",
    pattern: /\b(?:data analy(?:sis|tics)|analy[sz](?:e|ed|ing) data|analy[sz](?:e|ed|ing) [\w-]+ data|interpreted data|statistical analysis)\b/gi,
    tip: "Name the question you were trying to answer, your method, and the finding you could verify."
  },
  {
    label: "Communication",
    pattern: /\b(?:present(?:ed|ations?|ing)?|communicat(?:e|ed|ing|ion)|shared findings|briefed)\b/gi,
    tip: "Name your audience, how you adapted the message for them, and what they did or understood afterward."
  },
  {
    label: "Scheduling",
    pattern: /\b(?:schedules?|scheduled|scheduling|shift coverage|staffing|volunteer roster)\b/gi,
    tip: "Explain the constraints you had to balance, how you made trade-offs, and what changed once the plan was in place."
  },
  {
    label: "Customer support",
    pattern: /\b(?:customer service|customer support|client support|help desk|resolved (?:customer |client )?(?:issues|inquiries)|answered (?:customer |client )?(?:inquiries|questions))\b/gi,
    tip: "Pick one real request. Explain how you understood the issue, what you did, and how you knew it was resolved."
  },
  {
    label: "Teamwork",
    pattern: /\b(?:teamwork|collaborat(?:e|ed|ing|ion|ive)|cross[- ]functional|worked (?:with|alongside))\b/gi,
    tip: "Explain who did what, what you contributed, and how you handled a decision or handoff together."
  },
  {
    label: "Project coordination",
    pattern: /\b(?:project management|managed (?:a |the )?project|project coordination|deliverables?|milestones?)\b/gi,
    tip: "Describe the goal, a deadline or constraint, and how you kept your part of the project on track."
  },
  {
    label: "Quality checks",
    pattern: /\b(?:quality assurance|quality control|tested|testing|validat(?:ed|ion|ing)|troubleshoot(?:ing)?|debugg(?:ed|ing))\b/gi,
    tip: "Walk through what could go wrong, how you checked it, and what you fixed or learned."
  }
];

const commonWords = new Set(`a about across after all also an and are as at be by can could for from had has have how i in into is it its may more most of on or our s so than that the their them then these they this those to up use used using was we were what when where which who will with within would you your able ability assist basic college company complete completed created current degree developed demonstrate demonstrated duties education employers ensure equal equivalent excellent experience experienced good help helped include including individual intern internship interns knowledge learn learning level looking maintain maintained manage managed minimum new opportunity organization part position preferred related required requirements responsibilities relevant role seeking skills strong student students support supported team teams understanding university work worked working years year build built provide provided perform performed`.split(/\s+/));
const wordPattern = /[a-z][a-z0-9]*(?:[+#]+|(?:[.-][a-z0-9]+)*)/gi;

function splitLines(text) {
  return text.replace(/(?:^|[ \t])[•●▪◦]\s*/gm, "\n")
    .split(/\r\n?|\n/)
    .map(line => line.replace(/^\s*(?:[-*]\s+|\d+[.)]\s+)/, "").replace(/\s+/g, " ").trim())
    .filter(line => line.length >= 8 && line.length <= 850 && !/@|https?:\/\//i.test(line))
    .slice(0, 400);
}

function termsOf(line) {
  const spans = concepts.flatMap((concept, index) => Array.from(
    line.matchAll(concept.pattern),
    match => ({ key: "concept-" + index, label: concept.label, start: match.index, end: match.index + match[0].length, concept })
  ));
  for (const match of line.matchAll(wordPattern)) {
    const word = match[0].toLowerCase();
    const start = match.index;
    const end = start + word.length;
    if (word.length < 3 || commonWords.has(word) || spans.some(span => start < span.end && end > span.start)) continue;
    const key = word.replace(/ies$/, "y").replace(/(?<!s)s$/, "");
    spans.push({ key, label: match[0], start, end });
  }
  return spans.sort((first, second) => first.start - second.start);
}

function findMatches(resumeText, roleText) {
  const roleLines = splitLines(roleText).map(line => {
    const terms = termsOf(line);
    return { line, terms, keys: new Set(terms.map(term => term.key)) };
  }).filter(entry => entry.keys.size && entry.line.split(" ").length >= 2);
  const frequencies = new Map();
  for (const entry of roleLines) {
    for (const key of entry.keys) frequencies.set(key, (frequencies.get(key) ?? 0) + 1);
  }

  const candidates = [];
  for (const evidence of new Set(splitLines(resumeText))) {
    const evidenceTerms = termsOf(evidence);
    if (!evidenceTerms.length) continue;
    let best;
    for (const requirement of roleLines) {
      const shared = new Map(evidenceTerms.filter(term => requirement.keys.has(term.key)).map(term => [term.key, term]));
      if (!shared.size) continue;
      // Single generic overlaps are weak evidence, but a lone skill or tool can matter.
      const first = shared.values().next().value;
      if (shared.size === 1 && !first.concept && /^(campus|leadership|detail|process|tools?|business|technology|information|project|partner|environment|problem|people|service)$/i.test(first.key)) continue;
      const score = [...shared.values()].reduce((total, term) => total +
        (term.concept ? 3 : 1 + Math.min(term.label.length / 10, 1)) / Math.sqrt(frequencies.get(term.key)), 0);
      if (!best || score > best.score) best = { evidence, evidenceTerms, requirement, shared, score };
    }
    if (best) candidates.push(best);
  }
  candidates.sort((first, second) => second.score - first.score);
  // Give each distinct requirement a turn before using a second example for the same one.
  const seen = new Set();
  const firstMatches = [];
  const additional = [];
  for (const match of candidates) {
    (seen.has(match.requirement.line) ? additional : firstMatches).push(match);
    seen.add(match.requirement.line);
  }
  return [...firstMatches, ...additional].slice(0, 5);
}

function addMarkedText(parent, text, terms, shared) {
  let cursor = 0;
  for (const { key, start, end } of terms) {
    if (!shared.has(key) || start < cursor) continue;
    const mark = document.createElement("mark");
    mark.textContent = text.slice(start, end);
    parent.append(text.slice(cursor, start), mark);
    cursor = end;
  }
  parent.append(text.slice(cursor));
}

function clearReference() {
  reference.hidden = true;
  referenceEvidence.textContent = "";
  referenceTip.textContent = "";
}

function clearResults() {
  results.hidden = true;
  matches.replaceChildren();
  resultsNote.textContent = "";
  clearReference();
}

function renderResults(found) {
  results.hidden = false;
  matches.replaceChildren();
  resultsNote.textContent = found.length
    ? "These are starting points based on shared terms and related skills. Focus on the examples you can explain with real details."
    : "No clear overlap surfaced. Try pasting the role’s responsibilities and your most relevant résumé bullets. You can still use a class, campus job, or volunteer project that demonstrates the same skill in different words.";
  for (const match of found) {
    const card = document.createElement("article");
    card.className = "workshop-match";
    const evidence = document.createElement("p");
    const requirement = document.createElement("p");
    const how = document.createElement("p");
    const evidenceLabel = document.createElement("strong");
    const requirementLabel = document.createElement("strong");
    const howLabel = document.createElement("strong");
    evidenceLabel.textContent = "From your résumé ";
    requirementLabel.textContent = "From the posting ";
    howLabel.textContent = "How to use it ";
    evidence.append(evidenceLabel);
    requirement.append(requirementLabel);
    addMarkedText(evidence, match.evidence, match.evidenceTerms, match.shared);
    addMarkedText(requirement, match.requirement.line, match.requirement.terms, match.shared);
    const relatedConcept = [...match.shared.values()].find(term => term.concept)?.concept;
    const terms = [...match.shared.values()].slice(0, 3).map(term => term.label).join(", ");
    const tip = relatedConcept?.tip ??
      `Use this example when they ask about ${terms}. Explain your part, a decision you made, and the result you can describe with confidence.`;
    how.append(howLabel, tip);
    const link = document.createElement("a");
    link.className = "text-link";
    link.href = "#practice";
    link.textContent = "Practice this example in STAR";
    link.addEventListener("click", () => {
      referenceEvidence.textContent = match.evidence;
      referenceTip.textContent = tip;
      reference.hidden = false;
      requestAnimationFrame(() => document.querySelector("#star-reference-title").focus({ preventScroll: true }));
    });
    card.append(evidence, requirement, how, link);
    matches.append(card);
  }
  document.querySelector("#workshop-results-title").focus();
}

async function readPdf(file) {
  const pdfjs = await import("./assets/vendor/pdfjs/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("./assets/vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), useWasm: false, isEvalSupported: false, stopAtErrors: true });
  try {
    const doc = await task.promise;
    if (doc.numPages > 25) throw new Error("Choose a PDF of 25 pages or fewer, or paste the relevant text.");
    const pages = [];
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number);
      const { items } = await page.getTextContent();
      pages.push(items.map(item => item.str === undefined ? "" : item.str + (item.hasEOL ? "\n" : " ")).join(""));
    }
    return pages.join("\n");
  } finally {
    await task.destroy();
  }
}

let mammothLibrary;
function readDocx(file) {
  mammothLibrary ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("./assets/vendor/mammoth/mammoth.browser.min.js", import.meta.url).href;
    script.addEventListener("load", () => resolve(window.mammoth), { once: true });
    script.addEventListener("error", () => {
      mammothLibrary = undefined;
      script.remove();
      reject(new Error("The Word reader couldn’t load. Paste the text or try uploading again."));
    }, { once: true });
    document.head.append(script);
  });
  return Promise.all([mammothLibrary, file.arrayBuffer()])
    .then(([mammoth, arrayBuffer]) => mammoth.extractRawText({ arrayBuffer }))
    .then(result => result.value);
}

async function readFile(file) {
  if (file.size > maxFileSize) throw new Error("This file is over 8 MB. Choose a smaller file or paste the text.");
  const extension = file.name.split(".").pop().toLowerCase();
  let text;
  switch (extension) {
    case "pdf":
      text = await readPdf(file);
      break;
    case "docx":
      text = await readDocx(file);
      break;
    case "txt":
    case "md":
      text = await file.text();
      break;
    default:
      throw new Error("Choose a PDF, DOCX, or plain text file, or paste the text.");
  }
  if (!text.trim()) throw new Error("No selectable text was found. Paste the text or use a text-based copy of the document.");
  if (text.length > 60000) throw new Error("This document is too long. Paste the most relevant sections instead.");
  return text.trim();
}

function connectFile(inputId, textarea) {
  const input = document.getElementById(inputId);
  const status = document.getElementById(inputId + "-status");
  let revision = 0;

  function cancelRead() {
    revision++;
    pendingFiles.delete(input);
    compareButton.disabled = pendingFiles.size > 0;
    input.value = "";
    status.textContent = "";
  }

  input.addEventListener("change", async () => {
    const [file] = input.files;
    if (!file) return;
    const current = ++revision;
    pendingFiles.add(input);
    compareButton.disabled = true;
    status.textContent = "Reading the file…";
    try {
      const text = await readFile(file);
      if (current !== revision) return;
      textarea.value = text;
      textarea.setCustomValidity("");
      status.textContent = "Loaded " + file.name + ".";
      clearResults();
    } catch (error) {
      if (current !== revision) return;
      status.textContent = error instanceof Error && /^(Choose|This|No selectable|The Word reader)/.test(error.message)
        ? error.message
        : "This file couldn’t be read. Try an unlocked, text-based copy or paste the text.";
    } finally {
      if (current === revision) {
        pendingFiles.delete(input);
        compareButton.disabled = pendingFiles.size > 0;
        input.value = "";
      }
    }
  });

  textarea.addEventListener("input", () => {
    cancelRead();
    textarea.setCustomValidity("");
    clearResults();
  });

  return cancelRead;
}

const clearFiles = [connectFile("resume-file", resume), connectFile("role-file", role)];

form.addEventListener("submit", event => {
  event.preventDefault();
  if (pendingFiles.size) return;
  for (const field of [resume, role]) {
    if (!field.value.trim()) {
      field.setCustomValidity("Add some text to compare.");
      field.reportValidity();
      return;
    }
  }
  renderResults(findMatches(resume.value, role.value));
});

form.addEventListener("reset", () => {
  clearFiles.forEach(clear => clear());
  [resume, role].forEach(field => field.setCustomValidity(""));
  clearResults();
});

document.querySelector("#workshop-example").addEventListener("click", () => {
  if ([resume, role].some(field => field.value.trim()) &&
      !window.confirm("Replace the current workshop text with the example?")) return;
  form.reset();
  resume.value = exampleResume;
  role.value = exampleRole;
  form.requestSubmit();
});

document.querySelector("#clear-star-reference").addEventListener("click", () => {
  clearReference();
  document.querySelector("#prompt").focus();
});
