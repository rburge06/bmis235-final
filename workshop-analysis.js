const sentenceSplitter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter("en", { granularity: "sentence" })
  : null;
const actionStart = /^(?:analy[sz]e|apply|assist|audit|automate|build|calculate|check|clean|coach|collaborate|collect|communicate|compare|conduct|coordinate|create|debug|deliver|design|develop|document|draft|evaluate|examine|facilitate|forecast|gather|handle|help|identify|implement|improve|inspect|interview|lead|maintain|manage|measure|model|monitor|operate|organize|partner|perform|plan|prepare|present|process|produce|provide|publish|record|reconcile|report|research|resolve|respond|review|schedule|sort|streamline|support|test|track|train|translate|troubleshoot|update|use|validate|verify|work|write)\b/i;
const practicalExperience = /\b(?:analy[sz]ed|built|coached|created|dealt|did|drove|found|gave|grew|helped|kept|led|made|met|oversaw|ran|read|reduced|rewrote|set up|showed|solved|spoke|taught|took|used|won|worked|wrote|[a-z]{3,}(?:ated|ed))\b/i;
const requirementHeading = /^(?:(?:key |primary |core )?(?:responsibilities|duties)|what you(?:’ll|'ll| will) do|the role|your impact|what you(?:’ll|'ll| will) bring|(?:minimum |preferred |required )?(?:requirements|qualifications|skills)|about (?:us|you|the role)|benefits|compensation)(?::|\s*$)/i;
const qualificationsHeading = /requirements|qualifications|skills|bring|about you/i;
const boilerplate = /\b(?:equal opportunity|reasonable accommodation|protected veteran|applicants will receive|competitive compensation|apply now|please apply|job id|visa sponsorship|legally authorized|authorized to work|background check|currently enrolled|pursuing a (?:bachelor|master|degree)|graduation date|minimum gpa|compensation range|salary range|full[- ]time availability)\b/i;

function blocks(text) {
  const lines = text.replace(/[•●▪◦]/g, "\n• ").split(/\r?\n/);
  const output = [];
  let previous = "";
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    const bullet = /^(?:[•*-]|\d+[.)])\s+/.test(line);
    const content = line.replace(/^(?:[•*-]|\d+[.)])\s+/, "").trim();
    if (!content) {
      previous = "";
      continue;
    }
    // PDF text often wraps a single bullet onto a lowercase continuation.
    if (!bullet && previous && !/[.!?;:]$/.test(previous) && /^[a-z]/.test(content)) {
      output[output.length - 1] += " " + content;
    } else {
      output.push(content);
    }
    previous = content;
  }
  return output.slice(0, 360);
}

function sentences(block) {
  const parts = sentenceSplitter
    ? Array.from(sentenceSplitter.segment(block), item => item.segment)
    : block.split(/(?<=[.!?])\s+(?=[A-Z])/);
  return parts.map(part => part.trim()).filter(part => part.length <= 900);
}

function removeLeadIn(text) {
  return text.replace(/^(?:(?:as (?:an?|the) [^,]+,?\s+)?you(?:’ll|'ll| will| would| should| must)\s+(?:be responsible for\s+|have the opportunity to\s+)?|the (?:intern|candidate|successful candidate) will\s+|responsible for\s+)/i, "")
    .replace(/[.!?;]+$/, "").trim();
}

function requirementsOf(text) {
  const requirements = new Map();
  let qualification = false;
  let responsibility = false;
  let ignore = false;
  for (const block of blocks(text)) {
    const heading = block.match(requirementHeading);
    if (heading) {
      qualification = qualificationsHeading.test(heading[0]);
      responsibility = /responsibilities|duties|what you|your impact|the role/i.test(heading[0]) && !qualification;
      ignore = /benefits|compensation|about us/i.test(heading[0]);
    }
    if (ignore) continue;
    const content = heading ? block.slice(heading[0].length).trim() : block;
    for (const line of sentences(content)) {
      const task = removeLeadIn(line);
      if (task.split(" ").length < 4 || boilerplate.test(task) || /https?:\/\/|@/.test(task)) continue;
      const action = actionStart.test(task);
      const ability = /^(?:(?:demonstrated|prior|proven|working|hands-on|professional|academic|some)\s+)*(?:experience|proficiency|familiarity|knowledge|ability|comfort|interest|understanding)\b/i.test(task)
        || /\b(?:skills|proficiency|experience)\b.+\b(?:required|preferred|a plus)\b/i.test(task);
      const direct = action || task !== line.replace(/[.!?;]+$/, "").trim();
      if (action || ability || direct || qualification || responsibility) {
        requirements.set(line, { line, task, action, ability, priority: direct ? 2 : ability || qualification ? 1 : 0 });
      }
    }
  }
  return [...requirements.values()].sort((first, second) => second.priority - first.priority).slice(0, 54);
}

function experiencesOf(text) {
  return [...new Set(blocks(text).flatMap(sentences))]
    .filter(line => line.split(" ").length >= 4 && practicalExperience.test(line) &&
      !/@|https?:\/\/|^(?:skills|contact|objective|summary|references)\s*:/i.test(line) &&
      !/^(?:seeking|looking for|interested in|eager to)\b/i.test(line))
    .slice(0, 72);
}

const topics = [
  {
    pattern: /\b(?:reports?|reporting|dashboards?|charts?|visual summaries|visuali[sz]\w*)\b/i,
    tip: "Explain who needed the summary, what you chose to show, and how they could use it to make a decision."
  },
  {
    pattern: /\b(?:analy[sz]\w*|forecast\w*|trend\w*|research\w*|survey\w*|inventor\w*|spreadsheet\w*|metrics?|data|dashboard\w*)\b/i,
    tip: "Explain the question you were trying to answer, what information you used, and how your findings shaped the next decision."
  },
  {
    pattern: /\b(?:prioriti[sz]\w*|coordinat\w*|schedul\w*|staffing|shift\w*|deadline\w*|logistic\w*|coverage|peak hours)\b/i,
    tip: "Describe the moving pieces you had to balance, how you made a trade-off, and how you knew the plan worked."
  },
  {
    pattern: /\b(?:communicat\w*|present\w*|brief\w*|explain\w*|stakeholder\w*|audience\w*|recommendation\w*)\b/i,
    tip: "Name who needed the information, how you adapted it for them, and what they could do afterward."
  },
  {
    pattern: /\b(?:customer\w*|shoppers?|inquir\w*|client\w*|resolv\w*|troubleshoot\w*|request\w*|complaints?)\b/i,
    tip: "Pick one request. Explain how you figured out what the person needed, what you tried, and how you followed up."
  },
  {
    pattern: /\b(?:test\w*|validat\w*|debug\w*|inspect\w*|check\w*|qualit\w*|error\w*)\b/i,
    tip: "Walk through how you checked the work, what you found, and what you did about it."
  },
  {
    pattern: /\b(?:collaborat\w*|partner\w*|teamwork|cross[- ]functional)\b/i,
    tip: "Describe how the group split the work, the part you owned, and a decision or handoff you helped make."
  }
];

function lowerStart(text) {
  return text.replace(/^[A-Z](?=[a-z])/, character => character.toLowerCase());
}

function questionFor(requirement) {
  const task = lowerStart(requirement.task);
  if (requirement.action) return `How would you ${task}? Walk me through a time you did similar work.`;
  if (requirement.ability) {
    const skill = task.replace(/^(?:(?:demonstrated|prior|proven|working|hands-on|professional|academic|some)\s+)*(?:experience|proficiency|familiarity|knowledge|ability|comfort|interest|understanding)\s+(?:with|in|of|to)\s+/i, "")
      .replace(/\s+(?:is\s+)?(?:required|preferred|a plus)$/, "");
    if (skill !== task && skill) return `What have you done that prepared you to work with ${skill}?`;
  }
  return "What experience has prepared you for this part of the role?";
}

function scorePair(requirement, evidence, score) {
  const topic = topics.find(item => item.pattern.test(requirement.task) && item.pattern.test(evidence));
  return {
    evidence,
    score: score + (topic ? 0.065 : 0),
    relatedTopic: Boolean(topic),
    tip: topic?.tip ?? "Start with the similar work you actually did. Explain your role, one decision you made, and how you would apply what you learned in this internship."
  };
}

function similarity(first, second) {
  return first.reduce((sum, value, index) => sum + value * second[index], 0);
}

export function prepareWorkshop(resumeText, roleText) {
  return { requirements: requirementsOf(roleText), experiences: experiencesOf(resumeText) };
}

export function suggestInterviewPractice({ requirements, experiences }, vectors) {
  const ranked = requirements.map((requirement, index) => {
    const candidates = vectors ? experiences.map((evidence, offset) =>
      scorePair(requirement, evidence, similarity(vectors[index], vectors[requirements.length + offset]))
    ).sort((first, second) => second.score - first.score) : [];
    // A weaker embedding score needs another signal: a shared type of work,
    // or a clear lead over the other résumé examples.
    const plausible = candidates.filter((item, position) => item.score >= 0.34 ||
      (item.relatedTopic && item.score >= 0.27) ||
      (position === 0 && candidates.length > 1 && item.score >= 0.24 &&
        item.score - candidates[1].score >= 0.10));
    return { requirement, candidates: plausible, question: questionFor(requirement) };
  });

  const selected = [];
  const available = [...ranked];
  const usedEvidence = new Set();
  // Choose a different responsibility and experience wherever there is enough evidence.
  while (selected.length < 3 && available.length) {
    let bestIndex = -1;
    let best;
    available.forEach((entry, index) => {
      const candidate = entry.candidates.find(item => !usedEvidence.has(item.evidence));
      const priority = (candidate?.score ?? 0) + entry.requirement.priority * 0.08;
      if (!best || priority > best.priority) {
        best = { entry, candidate, priority };
        bestIndex = index;
      }
    });
    available.splice(bestIndex, 1);
    const { entry, candidate } = best;
    if (candidate) usedEvidence.add(candidate.evidence);
    selected.push({ ...entry, match: candidate ?? entry.candidates[0] });
  }
  return selected;
}
