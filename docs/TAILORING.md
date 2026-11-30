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
stores a recommendation/analysis record containing the score, missing keywords, and explanatory
text.

The client displays the results and requires the user to review each missing-keyword
recommendation before saving. Saving creates a tailored CV record linked to the analysis,
application, and source CV.

When `AI_API_KEY` is configured, an OpenAI-compatible endpoint (`AI_API_URL`) rewrites redacted
CV text with `AI_MODEL`. The provider is instructed never to add facts or skills outside the base
CV, and the server rejects generated text that introduces a catalog skill absent from the source.
This FR7 guard covers only the eight catalog skills; it does not detect skills outside that catalog.
Without an API key, the server creates a deterministic tailored positioning section from matching
skills already found in the base CV.

The server stores extracted CV text, not the uploaded file. Before external AI requests, it
redacts a likely name in the first CV line, email addresses, phone numbers, street and labeled
addresses, labeled contact fields, and web links from the CV, role title, and job description.
Generated output is redacted again before storage. The PDF/DOCX upload limits and extraction
behavior are documented in [API.md](./API.md).

## Provider configuration

Set `AI_API_KEY` to enable external rewriting. `AI_API_URL` defaults to the OpenAI chat
completions endpoint and `AI_MODEL` defaults to `gpt-4o-mini`. Track provider and deployment
status in [ROADMAP.md](./ROADMAP.md).
`AI_API_URL` and `AI_MODEL` may be set for Groq or any other OpenAI-compatible chat completions provider.

The following requirements are not implemented: password reset (FR2), reports and CSV export
(FR9) and email reminders (FR10).
