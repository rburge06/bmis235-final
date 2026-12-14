# Internship Interview Guide

A practical guide to internship interviews for college students. It covers recruiter screens, team interviews, final rounds, and turning campus experiences into specific, evidence-based answers.

- Compare two versions of the same sample answer.
- Build and review a STAR answer using real experiences.
- Filter a question bank and rehearse likely follow-ups.
- Compare a résumé and internship posting in the Resume Workshop, then bring a relevant example into the STAR builder.
- Prepare for the final round and record lessons after an interview.
- Ask questions that help you decide whether an internship fits your needs and goals.

## Run locally

No packages or build step are required. From the repository root, run:

```sh
python3 -m http.server 3000
```

Open http://localhost:3000. Using a local HTTP server gives the site a stable origin for draft storage and supports clipboard access in browsers that permit it.

Drafts and checklist progress are saved on the current device per practice question. The site has no backend and sends no draft data. Answer examples are illustrative. The hero image was generated for this site.

The Resume Workshop accepts pasted text, text-based PDF, DOCX, and plain text files. It extracts responsibilities and qualifications, compares their sentence embeddings with résumé examples, and prepares up to three examples and role-specific interview questions. It runs in the browser and keeps workshop documents and results in the current page only.

PDF.js 6.5.438 and Mammoth 1.13.1 are loaded on demand from `assets/vendor`. Sentence comparison uses the quantized [all-MiniLM-L6-v2 model](https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/751bff37182d3f1213fa05d7196b954e230abad9) and Transformers.js 3.8.1 with ONNX Runtime Web. The model and runtime are served from GitHub Pages and downloaded only when a comparison needs them. Licenses are stored with the browser distributions.
