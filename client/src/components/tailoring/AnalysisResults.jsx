import { useState } from "react";

function getScoreBand(score) {
  if (score >= 75) return { label: "Match", color: "text-match-text" };
  if (score >= 50) return { label: "Score", color: "text-score-text" };
  return { label: "Gap", color: "text-gap-text" };
}

function KeywordRow({ keyword, isMatched }) {
  const sign = isMatched ? "+" : "-";
  const status = isMatched ? "Matched" : "Missing";
  const color = isMatched ? "border-match" : "border-gap";

  return (
    <li className={`border-l-2 ${color} py-2 pl-3`}>
      <p className="font-mono text-xs">
        <span aria-hidden="true">{sign} </span>
        {status}: {keyword.label}
        <span className="ml-2 text-[10px] text-slate">({keyword.type})</span>
      </p>
      {!isMatched && (
        <p className="mt-1 text-[11px] leading-5 text-slate">
          JD line {keyword.lineNumber}: “{keyword.sourceLine}”
        </p>
      )}
    </li>
  );
}

function ScoreSummary({ score }) {
  const band = getScoreBand(score);

  return (
    <section
      aria-label={`Match score ${score} out of 100, ${band.label}`}
      className="flex flex-wrap items-end justify-between gap-3 border-y border-slate/20 py-4"
    >
      <div>
        <p className="font-mono text-[10px] uppercase tracking-widest text-slate">Match score</p>
        <p className="mt-1 font-mono text-3xl font-semibold">
          {score}
          <span className="text-sm text-slate"> / 100</span>
        </p>
      </div>
      <p className={`font-mono text-xs font-medium ${band.color}`}>
        {band.label} · calculated from keyword weights
      </p>
    </section>
  );
}

export default function AnalysisResults({ isSaving, onSave, result, savedResume }) {
  const [decisions, setDecisions] = useState({});

  if (!result) {
    return (
      <section aria-label="Analysis results" className="border border-dashed border-slate/30 p-5">
        <p className="font-mono text-xs font-medium">Results appear here</p>
        <p className="mt-2 text-xs leading-5 text-slate">
          Run an analysis to see the score, matched keywords, missing keywords, and source lines.
        </p>
      </section>
    );
  }

  if (result.score === null) {
    return (
      <section aria-label="Analysis results" className="border-l-2 border-score bg-surface p-4">
        <p className="font-mono text-xs font-medium">No supported keywords found</p>
        <p className="mt-2 text-xs leading-5 text-slate">
          Add keywords from the built-in list (JavaScript, React, TypeScript, Node.js, REST APIs,
          Git, accessibility, or unit testing) to the job description.
        </p>
      </section>
    );
  }

  const allRecommendationsReviewed = result.missingKeywords.every(
    (keyword) => typeof decisions[keyword.label] === "boolean"
  );
  const reviewedRecommendationCount = result.missingKeywords.filter(
    (keyword) => typeof decisions[keyword.label] === "boolean"
  ).length;

  function updateDecision(keyword, accepted) {
    setDecisions((current) => ({ ...current, [keyword]: accepted }));
  }

  function saveWithDecisions() {
    onSave(
      result.recommendationId,
      result.missingKeywords.map((keyword) => ({
        keyword: keyword.label,
        accepted: decisions[keyword.label],
      }))
    );
  }

  const matchedLabels = new Set(result.matchedKeywords.map(({ label }) => label));

  return (
    <section aria-label="Analysis results" aria-live="polite" className="space-y-5">
      {result.application && (
        <p className="font-mono text-xs text-slate">
          Application: {result.application.company} — {result.application.jobTitle}
        </p>
      )}
      <ScoreSummary score={result.score} />
      <div className="border-l-2 border-score bg-surface px-4 py-3 text-xs leading-5 text-slate">
        {result.tailoringMode === "external" ? (
          <>
            <p className="font-medium text-ink">External AI rewriting is configured.</p>
            <p className="mt-1">
              Keyword analysis and scoring run on this server. When you save, redacted CV text, the
              role title, and the job description are sent to the configured external provider.
              Before sending, the server attempts to redact a likely name, emails, phone numbers,
              addresses, contact fields, URLs beginning with http:// or https://, and bare
              LinkedIn/GitHub links. Other bare links and personal details may not be caught. If
              the provider is unavailable, the server falls back to local tailoring.
            </p>
          </>
        ) : result.tailoringMode === "local" ? (
          <>
            <p className="font-medium text-ink">Local mode</p>
            <p className="mt-1">
              Keyword analysis and CV tailoring run on this server. Your CV text is not sent to an
              external AI provider.
            </p>
          </>
        ) : (
          <>
            <p className="font-medium text-ink">Processing mode unavailable</p>
            <p className="mt-1">
              The server did not report whether external AI is configured. Do not treat this
              analysis as local-only.
            </p>
          </>
        )}
      </div>
      <section aria-labelledby="keyword-diff-heading">
        <h2 className="font-mono text-lg font-semibold" id="keyword-diff-heading">
          Keyword diff
        </h2>
        <ul className="mt-3 space-y-1">
          {result.keywords.map((keyword) => (
            <KeywordRow
              isMatched={matchedLabels.has(keyword.label)}
              key={keyword.label}
              keyword={keyword}
            />
          ))}
        </ul>
      </section>

      <section aria-labelledby="recommendations-heading">
        <h2 className="font-mono text-lg font-semibold" id="recommendations-heading">
          Recommendations
        </h2>
        {result.missingKeywords.length ? (
          <ul className="mt-3 space-y-3">
            {result.missingKeywords.map((keyword) => (
              <li className="border border-slate/20 bg-surface p-3" key={keyword.label}>
                <p className="font-mono text-xs">
                  - {keyword.label} <span className="text-slate">({keyword.type})</span>
                </p>
                <p className="mt-2 text-xs leading-5 text-slate">
                  The job description asks for this on line {keyword.lineNumber}: “
                  {keyword.sourceLine}”
                </p>
                <p className="mt-2 text-xs leading-5 text-ink">
                  Confirm to include it in your tailored CV only if your actual experience supports
                  it. Do not claim a skill you do not have.
                </p>
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Decision for ${keyword.label}`}>
                  <button
                    aria-pressed={decisions[keyword.label] === true}
                    className={`min-h-11 border px-3 font-mono text-[10px] ${
                      decisions[keyword.label] === true ? "border-match bg-match text-ink" : "border-slate/30"
                    }`}
                    onClick={() => updateDecision(keyword.label, true)}
                    type="button"
                  >
                    Confirm
                  </button>
                  <button
                    aria-pressed={decisions[keyword.label] === false}
                    className={`min-h-11 border px-3 font-mono text-[10px] ${
                      decisions[keyword.label] === false ? "border-gap bg-gap text-ink" : "border-slate/30"
                    }`}
                    onClick={() => updateDecision(keyword.label, false)}
                    type="button"
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 border-l-2 border-match pl-3 text-xs leading-5 text-slate">
            + All supported keywords appear in the CV text.
          </p>
        )}
      </section>
      {result.recommendationId && (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 border border-slate/20 bg-surface p-4 shadow-lg">
          <div className="text-xs leading-5 text-slate">
            {savedResume
              ? `Saved ${savedResume.fileName}.`
              : result.missingKeywords.length
                ? `Reviewed ${reviewedRecommendationCount} of ${result.missingKeywords.length} recommendations.`
                : "Your tailored CV copy is ready to save."}
          </div>
          {savedResume ? (
            <span className="font-mono text-xs text-match-text" role="status">
              Saved
            </span>
          ) : (
            <button
              className="min-h-11 bg-score px-4 font-mono text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving || !allRecommendationsReviewed}
              onClick={saveWithDecisions}
              type="button"
            >
              {isSaving ? "Saving..." : "Save tailored CV"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
