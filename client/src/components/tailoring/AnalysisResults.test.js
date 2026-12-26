import assert from "node:assert/strict";
import { after, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const vite = await createServer({
  root: fileURLToPath(new URL("../../../", import.meta.url)),
  configFile: "vite.config.js",
  server: { middlewareMode: true },
  appType: "custom",
});
const { default: AnalysisResults } = await vite.ssrLoadModule(
  "/src/components/tailoring/AnalysisResults.jsx"
);
const { default: ArchivedBaseResumeList } = await vite.ssrLoadModule(
  "/src/components/resumes/ArchivedBaseResumeList.jsx"
);
const { default: TailoredResumeList } = await vite.ssrLoadModule(
  "/src/components/resumes/TailoredResumeList.jsx"
);
const { default: DeleteResumeDialog } = await vite.ssrLoadModule(
  "/src/components/resumes/DeleteResumeDialog.jsx"
);

after(() => vite.close());

test("shows the save action and explains that recommendation decisions are required", () => {
  const markup = renderToStaticMarkup(
    React.createElement(AnalysisResults, {
      isSaving: false,
      onSave() {},
      result: {
        score: 75,
        tailoringMode: "local",
        recommendationId: "analysis-id",
        application: { company: "Example", jobTitle: "Developer" },
        keywords: [],
        matchedKeywords: [],
        missingKeywords: [{ label: "TypeScript", type: "preferred", lineNumber: 1 }],
      },
      savedResume: null,
    })
  );

  assert.match(markup, /Save tailored CV/);
  assert.match(markup, /Local mode/);
  assert.match(markup, /not sent to an external AI provider/);
  assert.match(markup, /Reviewed 0 of 1 recommendations/);
  assert.match(markup, /disabled=""/);
  assert.ok(markup.indexOf("Reject") < markup.indexOf("Save tailored CV"));
});

test("explains external AI processing and its personal-data redaction", () => {
  const markup = renderToStaticMarkup(
    React.createElement(AnalysisResults, {
      isSaving: false,
      onSave() {},
      result: {
        score: 75,
        tailoringMode: "external",
        recommendationId: "analysis-id",
        application: { company: "Example", jobTitle: "Developer" },
        keywords: [],
        matchedKeywords: [],
        missingKeywords: [],
      },
      savedResume: null,
    })
  );

  assert.match(markup, /External AI rewriting is configured/);
  assert.match(markup, /redacted CV text, the role title, and the job description/);
  assert.match(markup, /attempts to redact a likely name/);
  assert.match(markup, /URLs beginning with http:\/\/ or https:\/\/, and bare LinkedIn\/GitHub links/);
  assert.match(markup, /Other bare links and personal details may not be caught/);
});

test("labels replaced base CVs separately and warns about unfinished analyses", () => {
  const markup = renderToStaticMarkup(
    React.createElement(ArchivedBaseResumeList, {
      onDelete() {},
      resumes: [{ id: "archive-id", fileName: "previous-resume.pdf" }],
    })
  );

  assert.match(markup, /Archived base CVs/);
  assert.match(markup, /previous-resume\.pdf/);
  assert.match(markup, /may prevent an unfinished analysis from being saved/);
});

test("lets users preview the saved tailored CV in the CV manager", () => {
  const markup = renderToStaticMarkup(
    React.createElement(TailoredResumeList, {
      onDelete() {},
      resumes: [
        {
          id: "tailored-id",
          fileName: "base.pdf - Example",
          extractedText: "TAILORED CV CONTENT",
          createdAt: "2026-12-18T00:00:00.000Z",
        },
      ],
    })
  );

  assert.match(markup, /View saved CV/);
  assert.match(markup, /TAILORED CV CONTENT/);
});

test("requires an explicit confirmation before deleting a CV copy", () => {
  const markup = renderToStaticMarkup(
    React.createElement(DeleteResumeDialog, {
      resume: { fileName: "base.pdf - Example" },
      onClose() {},
      onConfirm() {},
    })
  );

  assert.match(markup, /Delete CV copy/);
  assert.match(markup, /base\.pdf - Example/);
  assert.match(markup, /cannot be undone/);
  assert.match(markup, /Keep CV/);
  assert.match(markup, /Delete CV/);
});
