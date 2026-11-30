# Chapter Six Evidence: System Implementation and Testing

**Test date:** 30 November 2026  
**Overall result:** Pass, with the scope limitations listed below.

This evidence pack records the implementation and test results for the Cursus application tracker
and CV-tailoring system. It is intended as source material for a formatted Chapter Six of three to
four pages. The implementation uses a React client, an Express API, MongoDB persistence through
Mongoose, and authenticated user-scoped records. The API contract and tailoring rules are described
in [API.md](./API.md) and [TAILORING.md](./TAILORING.md).

## 6.1 Tools used for coding and testing

Development was performed in Visual Studio Code with the Copilot SDK. The project uses Node.js
24.20.0 and npm 12.2.1; the package supports Node.js 20 or later. The client is built with React
18.3.1 and Vite (the tested build used Vite 6.4.4). The server uses Express 4.21.2 and Mongoose
8.9.5 to expose HTTP endpoints and persist records in MongoDB.

Testing tools were selected to cover code quality, individual behaviors, API integration, database
flows, and browser-visible behavior:

- **ESLint** checks JavaScript and JSX for lint errors.
- **Vitest 2.1.9** runs server tests. **Supertest 7** sends HTTP requests to the Express application
  without requiring a separately deployed API process.
- **Node.js `node:test`** runs client-side logic and server-response rendering tests.
- **MongoDB** provides a local, isolated database for the end-to-end persistence workflow.
- **Playwright browser automation** exercises the actual Vite client and API through the browser,
  including form entry, file upload, navigation, and result rendering.
- **Vite production build** verifies that the client bundles successfully.

## 6.2 System test plan

Testing followed a layered approach. Focused automated tests cover service and component behavior;
the MongoDB-backed system test checks persistence across the application workflow; and a browser
run checks that a user can complete the main workflow through the rendered interface. Test data
was synthetic and test databases were isolated from application data. The browser/API run used a
local-only configuration with no AI provider key.

| ID    | Test area and input                                                                                            | Expected result                                                                                                                                                                           | Outcome |
| ----- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| ST-01 | Register a synthetic user; load authenticated workspace routes.                                                | Registration succeeds, the session is recognized, and dashboard data loads.                                                                                                               | Pass    |
| ST-02 | Create an application with company, title, platform, date, and a four-line job description; change its status. | The application is stored, the status history is updated, and changing status does not change the selected status filter.                                                                 | Pass    |
| ST-03 | Upload a generated DOCX containing more than 100 characters of synthetic CV text.                              | Text is extracted and displayed; the original uploaded file is not retained.                                                                                                              | Pass    |
| ST-04 | Analyze the CV against required React and preferred TypeScript requirements.                                   | A deterministic 67/100 score is shown; React is matched and TypeScript is reported missing on line 4.                                                                                     | Pass    |
| ST-05 | Reject the unsupported TypeScript suggestion, then save.                                                       | Saving is disabled until every recommendation is reviewed; the generated CV retains the source text and does not add TypeScript.                                                          | Pass    |
| ST-06 | Reopen the CV library and dashboard after saving.                                                              | The tailored copy is linked to its application and source CV; the dashboard renders its timestamp without a date error.                                                                   | Pass    |
| ST-07 | Replace the current base CV.                                                                                   | The former base appears separately as an archived source, not as a generated copy. Saving an unfinished analysis against its original source is also covered by a server regression test. | Pass    |
| ST-08 | Use a second synthetic account to request applications.                                                        | The second account cannot see the first account's records.                                                                                                                                | Pass    |
| ST-09 | Validate invalid inputs, authentication, file constraints, health responses, and error formats.                | The API rejects invalid or unauthorized requests and returns the documented response shape.                                                                                               | Pass    |
| ST-10 | Run the client test suite, lint, and production build.                                                         | No lint or test failures; the client builds for production.                                                                                                                               | Pass    |

## 6.3 Testing data, approach, and findings

The browser workflow used a synthetic account (`chapter6-e2e-20261130@example.test`), a fictional
company and role, and a generated DOCX fixture. The fixture contained repeated generic developer
experience text mentioning React, JavaScript, Node.js, Git, and accessible interfaces. It
contained no real CV, personal contact details, or employer information. The job description was:

```text
REQUIRED
React
PREFERRED
TypeScript
```

The scoring result is reproducible from the configured weights: required React contributes two
points and is present in the CV; preferred TypeScript contributes one point and is absent. Thus
the result is `round(100 × 2/3) = 67`. The user rejected the TypeScript recommendation, and the
saved local output retained the source CV text and appended the local positioning section without
claiming the unsupported skill.

The server-side suite exercises authentication, application ownership, status history, CV
extraction, analysis, recommendation decisions, and persistence. The MongoDB-backed system test
registers two isolated accounts, creates an application, changes its status, uploads a DOCX,
analyzes it, saves a tailored copy, and confirms that the other account sees no applications.
The [system test](../server/test/system.test.js) cleans up records belonging to its generated test
accounts. Additional regression coverage checks that analysis uses its saved job-description
snapshot and original CV reference, even after the application description or current base CV
changes.

The browser test ran the actual client against a separate local API process and a database named
for this test run. The browser exercised registration, dashboard, application creation, status
change, CV upload, analysis, recommendation review, save, archive display, and dashboard
rendering. The application status filter remained set to “Applied” after the application moved
to “Interview”. The saved copy appeared in both the CV library and dashboard. Replacing the base
CV placed the previous base in “Archived base CVs”. The browser reported zero console errors and
zero warnings during the active workflow. After the Vite dev server was stopped during cleanup,
its hot-reload client logged WebSocket connection-refused messages; these were shutdown-time
development-server logs, not workflow errors. The observed browser API requests were to the local
test server.

No successful live external-provider response was verified. The final browser and full-check runs
used an isolated environment with no API key and displayed **Local mode**. An earlier standalone
database-test attempt ran before dotenv was explicitly isolated. Its saved output matched the
local-fallback format, but outbound server traffic was not captured, so it is not possible to
confirm whether a provider request was attempted. That attempt used only synthetic CV text. Unit
tests inspect the external-provider contract with a mocked request, including selected-data
redaction and output handling. Redaction is pattern-based rather than comprehensive; its
documented limitations remain applicable.

### Execution summary

The final `npm run check` completed successfully in the isolated local test environment. This
command runs lint, both workspace test suites, and the client production build:

- **Lint:** passed.
- **Server:** 51 tests passed across 8 test files, including the MongoDB-backed system workflow.
- **Client:** 18 tests passed.
- **Production build:** passed; Vite transformed 81 modules.
- **Diff whitespace check:** passed.

Early runs surfaced test-harness issues rather than application failures: the system test's
default five-second timeout was too short for the database-backed flow, and its assertion expected
the unmodified CV although local tailoring intentionally appends positioning text. The system
test now allows 30 seconds and verifies the intended output and absence of an unconfirmed skill.
A password-change test also received a 15-second timeout because bcrypt work can exceed the
five-second default when the suite runs concurrently. After these corrections, the full check
passed.

## 6.4 Proposed change-over technique

A **phased pilot change-over with a short parallel-validation period** is recommended for
deployment. A direct big-bang switch would make it harder to isolate problems in authentication,
CV extraction, database persistence, and provider configuration. Running two production versions
with duplicate writes should also be avoided because user records and analysis snapshots need one
authoritative owner.

1. **Prepare and protect data.** Back up MongoDB and verify that the backup can be restored.
   Configure production secrets and allowed client origin through deployment settings; never
   include credentials in source control. Keep external AI disabled unless the provider, data
   handling, and user disclosure have been explicitly approved.
2. **Deploy compatibly.** Deploy the API and client to a staging environment first. Keep
   schema/API changes backward-compatible during the transition; preserve existing application
   records, CV text, recommendation snapshots, and archived source CV references.
3. **Pilot with a small user group.** Run the acceptance workflow using test accounts, then invite
   a limited group of users. Monitor health, error rates, upload failures, analysis/save outcomes,
   and user-reported issues without logging CV contents or credentials.
4. **Expand in phases.** Increase access by cohort only after the pilot succeeds. Keep the prior
   release available for a traffic rollback, and avoid destructive database changes until the new
   release has been stable and backups verified.
5. **Complete cut-over or roll back.** After monitoring confirms stable operation, route all users
   to the new release. If a critical issue occurs, route traffic back to the prior release and
   restore data only from the verified backup when needed. Preserve new user data during rollback
   rather than dropping the database.

This is a proposed operational procedure; no production deployment or production change-over was
performed as part of this test.

## Appendix A: Sample system test code

The following excerpt from the MongoDB-backed system test demonstrates the analysis-to-save
contract. It verifies both the calculated result and that a rejected skill is not invented in the
saved CV.

```js
const analysis = await request(app)
  .post("/api/tailoring/analyze")
  .set("Authorization", `Bearer ${account.token}`)
  .send({ applicationId });

expect(analysis.status).toBe(200);
expect(analysis.body.analysis).toMatchObject({
  score: 67,
  missingKeywords: [{ label: "TypeScript", lineNumber: 4 }],
});

const savedCopy = await request(app)
  .post("/api/tailoring/save")
  .set("Authorization", `Bearer ${account.token}`)
  .send({
    recommendationId: analysis.body.analysis.recommendationId,
    decisions: [{ keyword: "TypeScript", accepted: false }],
  });

expect(savedCopy.status).toBe(201);
expect(savedCopy.body.resume.extractedText).toContain(resumeText);
expect(savedCopy.body.resume.extractedText).not.toContain("TypeScript");
expect(savedCopy.body.resume.applicationId).toBe(applicationId);
```

## 6.5 Test limitations

The results establish that the documented local workflows pass in the tested environment; they
are not a substitute for production acceptance. No live external AI provider, email delivery,
OAuth, report export, load/performance, penetration, multi-browser, or production rollback test was
performed. Password reset and reporting/export features are not implemented. Before release, run
the pilot change-over plan with production-like configuration and obtain user acceptance for the
privacy disclosure and generated CV output.
