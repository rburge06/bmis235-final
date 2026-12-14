import { prepareWorkshop, suggestInterviewPractice } from "./workshop-analysis.js";

const form = document.querySelector("#workshop-form");
const resume = document.querySelector("#resume-text");
const role = document.querySelector("#role-text");
const compareButton = document.querySelector("#compare-resume");
const results = document.querySelector("#workshop-results");
const matches = document.querySelector("#workshop-matches");
const questionsList = document.querySelector("#workshop-questions");
const analysisStatus = document.querySelector("#workshop-analysis-status");
const referenceQuestion = document.querySelector("#star-reference-question");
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

let worker;
let activeAnalysis;
let requestId = 0;

function updateCompareButton() {
  compareButton.disabled = pendingFiles.size > 0 || Boolean(activeAnalysis);
}

function stopAnalysis() {
  if (activeAnalysis) {
    activeAnalysis.cancel();
    worker?.terminate();
    worker = undefined;
  }
}

function embedSentences(sentences) {
  worker ??= new Worker(new URL("./workshop-model.worker.js", import.meta.url), { type: "module" });
  const currentWorker = worker;
  const id = ++requestId;

  return new Promise((resolve, reject) => {
    function complete(callback, value) {
      clearTimeout(timeout);
      currentWorker.removeEventListener("message", receive);
      currentWorker.removeEventListener("error", fail);
      callback(value);
    }

    function fail() {
      currentWorker.terminate();
      if (worker === currentWorker) worker = undefined;
      complete(reject, new Error("Sentence comparison unavailable"));
    }

    function receive({ data }) {
      if (data.id !== id) return;
      if (data.error) fail();
      else complete(resolve, data.vectors);
    }

    const timeout = setTimeout(fail, 90000);
    activeAnalysis.cancel = () => complete(resolve, undefined);
    currentWorker.addEventListener("message", receive);
    currentWorker.addEventListener("error", fail);
    currentWorker.postMessage({ id, sentences });
  });
}

function clearReference() {
  reference.hidden = true;
  referenceQuestion.textContent = "";
  referenceEvidence.textContent = "";
  referenceTip.textContent = "";
}

function clearResults() {
  stopAnalysis();
  activeAnalysis = undefined;
  updateCompareButton();
  analysisStatus.textContent = "";
  results.hidden = true;
  matches.replaceChildren();
  questionsList.replaceChildren();
  resultsNote.textContent = "";
  clearReference();
}

function labeledLine(label, value, highlight = false) {
  const paragraph = document.createElement("p");
  const title = document.createElement("strong");
  title.textContent = label + " ";
  paragraph.append(title);
  if (highlight) {
    const mark = document.createElement("mark");
    mark.textContent = value;
    paragraph.append(mark);
  } else {
    paragraph.append(value);
  }
  return paragraph;
}

function practiceLink(question, match) {
  const link = document.createElement("a");
  link.className = "text-link";
  link.href = "#practice";
  link.textContent = "Practice this question in STAR";
  link.addEventListener("click", () => {
    referenceQuestion.textContent = question;
    referenceEvidence.textContent = match.evidence;
    referenceTip.textContent = match.tip;
    reference.hidden = false;
    requestAnimationFrame(() => document.querySelector("#star-reference-title").focus({ preventScroll: true }));
  });
  return link;
}

function renderResults(items, comparisonFailed) {
  const suggestions = new Set();
  matches.replaceChildren();
  questionsList.replaceChildren();
  for (const item of items) {
    const { question, requirement, match } = item;
    if (match && !suggestions.has(match.evidence)) {
      suggestions.add(match.evidence);
      const card = document.createElement("article");
      card.className = "workshop-match";
      card.append(
        labeledLine("From your résumé", match.evidence, true),
        labeledLine("What the role asks for", requirement.line),
        labeledLine("What to explain", match.tip)
      );
      matches.append(card);
    }

    const card = document.createElement("article");
    card.className = "workshop-match workshop-question";
    const title = document.createElement("h4");
    title.textContent = question;
    card.append(title, labeledLine("Why it may come up", requirement.line));
    if (match) {
      card.append(labeledLine("Example you could use", match.evidence, true), practiceLink(question, match));
    } else {
      const note = document.createElement("p");
      note.textContent = comparisonFailed
        ? "The comparison couldn’t load. Try again to see résumé examples."
        : "No clear example surfaced in your résumé. Think of a class, project, or campus job where you did similar work.";
      card.append(note);
    }
    questionsList.append(card);
  }
  resultsNote.textContent = comparisonFailed
    ? "The sentence comparison couldn’t load. You can use the questions below or try the comparison again."
    : suggestions.size
      ? "Use these examples as starting points. Check that each one reflects work you actually did."
      : "No clear examples surfaced. Try adding résumé bullets that explain what you did and what changed.";
  if (!items.length) {
    resultsNote.textContent = "Add the posting’s responsibilities or qualifications to get interview questions and example suggestions.";
  }
  document.querySelector("#workshop-question-section").hidden = !items.length;
  results.hidden = false;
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
    updateCompareButton();
    input.value = "";
    status.textContent = "";
  }

  input.addEventListener("change", async () => {
    const [file] = input.files;
    if (!file) return;
    const current = ++revision;
    pendingFiles.add(input);
    updateCompareButton();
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
        updateCompareButton();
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

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (pendingFiles.size || activeAnalysis) return;
  for (const field of [resume, role]) {
    if (!field.value.trim()) {
      field.setCustomValidity("Add some text to compare.");
      field.reportValidity();
      return;
    }
  }
  clearResults();
  const data = prepareWorkshop(resume.value, role.value);
  if (!data.requirements.length || !data.experiences.length) {
    renderResults(suggestInterviewPractice(data), false);
    return;
  }

  const request = {};
  activeAnalysis = request;
  updateCompareButton();
  analysisStatus.textContent = "Comparing sentences. The first comparison downloads the language model and may take a moment.";
  let vectors;
  try {
    vectors = await embedSentences([
      ...data.requirements.map(requirement => requirement.task),
      ...data.experiences
    ]);
  } catch {
    // Questions are still useful when the local model is unavailable.
  }
  if (activeAnalysis !== request) return;
  activeAnalysis = undefined;
  updateCompareButton();
  analysisStatus.textContent = "";
  renderResults(suggestInterviewPractice(data, vectors), !vectors);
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
