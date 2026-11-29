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

after(() => vite.close());

test("shows the save action and explains that recommendation decisions are required", () => {
  const markup = renderToStaticMarkup(
    React.createElement(AnalysisResults, {
      isSaving: false,
      onSave() {},
      result: {
        score: 75,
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
  assert.match(markup, /Reviewed 0 of 1 recommendations/);
  assert.match(markup, /disabled=""/);
  assert.ok(markup.indexOf("Reject") < markup.indexOf("Save tailored CV"));
});
