# Tailoring: current behavior and target

## Current implementation

Tailoring scoring is deterministic and does not require an AI service. The server requires an application
owned by the signed-in user and a saved base CV. It analyzes the application's saved job
description, or a non-empty replacement supplied with the request.

The server recognizes a fixed catalog of eight skills: JavaScript, React, TypeScript, Node.js,
REST APIs, Git, Accessibility, and Unit testing. It recognizes the aliases defined in
`server/src/services/tailoringService.js` (for example, `JS` for JavaScript and `Node` for
Node.js). A line marked `preferred`, `nice-to-have`, or `bonus` is preferred; other recognized
keywords are required. A standalone `required` heading switches subsequent lines back to required.
Only the first occurrence of each catalog keyword is included in an analysis.

Required keywords have weight 2 and preferred keywords weight 1:

```text
score = round(100 * matched keyword weight / total keyword weight)
```

The response contains the score, all recognized keywords, matched and missing keywords, and
the job-description source line and line number for each. If no catalog keyword is found, the
score and recommendation ID are `null`; no analysis record is created. Otherwise, the server
stores a recommendation/analysis record containing the job-description snapshot, score, missing
keywords, and explanatory text. Saving uses that snapshot to calculate matched keywords and
generate the tailored CV, even if the application's job description changes later.

The client displays the results and requires the user to review each missing-keyword
recommendation before saving. Saving creates a tailored CV record linked to the analysis,
application, and source CV. It finds the source CV by the recorded ID and owner, so replacing the
current base CV does not invalidate an unfinished analysis. Confirmed missing keywords are passed
to the generator and included in a `Skills` section; rejected keywords are not. Confirm a keyword
only when actual experience supports it. The CV manager lists saved copies and provides an
expandable preview of each copy's extracted text.

When `AI_API_KEY` is configured, an OpenAI-compatible endpoint (`AI_API_URL`) rewrites redacted
CV text with `AI_MODEL`. The provider is instructed to preserve the base CV and include user-
confirmed skills; the server rejects generated text that introduces any other catalog skill absent
from the source. This FR7 guard covers only the eight catalog skills; it does not detect skills
outside that catalog. Without an API key, the server preserves the source CV text and appends a
`Skills` section only when missing keywords were confirmed.
The analysis response's `tailoringMode` reports whether external rewriting is configured. Keyword
analysis and scoring always run locally. The results interface explains which data is sent when
external rewriting is enabled and that personal-data redaction may not catch every detail.

The server stores extracted CV text, not the uploaded file. Before external AI requests, it
attempts to redact a likely name in the first non-empty CV line, email addresses, phone numbers,
street and labeled addresses, labeled contact fields, URLs beginning with `http://` or `https://`,
and bare `linkedin.com` or `github.com` links from the CV, role title, and job description.
Other bare links and personal details may not be caught.
Successful external AI responses are passed through the same best-effort redactor again before
storage. Local output, including fallback output, is built from the source CV text and may retain
its personal details. The PDF/DOCX upload limits and extraction behavior are documented in
[API.md](./API.md).

## Provider configuration

Set `AI_API_KEY` to enable external rewriting. `AI_API_URL` defaults to the OpenAI chat
completions endpoint and `AI_MODEL` defaults to `gpt-4o-mini`. Track provider and deployment
status in [ROADMAP.md](./ROADMAP.md).
`AI_API_URL` and `AI_MODEL` may be set for Groq or any other OpenAI-compatible chat completions provider.

The following requirements are not implemented: password reset (FR2), reports and CSV export
(FR9) and email reminders (FR10).
