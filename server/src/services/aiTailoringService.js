import { env } from "../config/env.js";

const CATALOG = [
  { label: "JavaScript", aliases: ["JavaScript", "JS"] },
  { label: "React", aliases: ["React", "React.js"] },
  { label: "TypeScript", aliases: ["TypeScript", "TS"] },
  { label: "Node.js", aliases: ["Node.js", "Node"] },
  { label: "REST APIs", aliases: ["REST APIs", "REST API", "RESTful APIs"] },
  { label: "Git", aliases: ["Git"] },
  { label: "Accessibility", aliases: ["Accessibility", "a11y"] },
  { label: "Unit testing", aliases: ["Unit testing", "unit tests"] },
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function includesAlias(text, aliases) {
  return aliases.some((alias) => {
    const prefix = alias.toLowerCase() === "js" ? "[^\\p{L}\\p{N}.]" : "[^\\p{L}\\p{N}]";
    return new RegExp(`(^|${prefix})${escapeRegExp(alias)}([^\\p{L}\\p{N}]|$)`, "iu").test(text);
  });
}

export function redactPersonalData(cvText) {
  const lines = cvText.split(/\r?\n/);
  const firstContentLine = lines.findIndex((line) => line.trim());
  const firstLineName = lines[firstContentLine]?.match(
    /^([\p{Lu}][\p{L}'’-]*(?:\s+[\p{Lu}][\p{L}'’-]*){1,3})(?=\s*(?:[|•—-]\s*|$))/u
  )?.[1];
  const headerName =
    firstLineName &&
    !/\b(engineer|developer|designer|manager|analyst|specialist|architect|consultant|student|profile|summary|resume|curriculum|vitae)\b/i.test(
      firstLineName
    )
      ? firstLineName
      : null;

  const headerNamePattern = headerName
    ? new RegExp(escapeRegExp(headerName), "giu")
    : null;

  return lines
    .map((line) => {
      const redactedLine = headerNamePattern
        ? line.replace(headerNamePattern, "[REDACTED]")
        : line;
      return redactedLine
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED]")
        .replace(/\+?\d(?:[\s().-]*\d){8,14}/g, "[REDACTED]")
        .replace(/https?:\/\/\S+/gi, "[REDACTED]")
        .replace(/\b(?:linkedin|github)\.com\/\S+/gi, "[REDACTED]")
        .replace(/\bP\.?\s*O\.?\s*Box\s+\w+(?:[\s,-]+\w+)*/gi, "[REDACTED]")
        .replace(
          /\b\d{1,6}\s+[\w.-]+(?:\s+[\w.-]+){0,4}\s+(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|boulevard|blvd|court|ct)\b[^;\n]*/gi,
          "[REDACTED]"
        );
    })
    .filter(
      (line) =>
        !/^\s*(?:full\s+)?(?:name|email|phone|telephone|mobile|address)\s*[:|]/i.test(line)
    )
    .join("\n");
}

export function addLocalTailoring(cvText, jobTitle, matchedKeywords, confirmedKeywords = []) {
  const matchedLabels = [
    ...new Set([...matchedKeywords.map(({ label }) => label), ...confirmedKeywords]),
  ];
  if (!matchedLabels.length) return cvText.trim();

  const positioning = [
    "TAILORED POSITIONING",
    `Role focus: ${jobTitle}`,
    `Relevant experience keywords: ${matchedLabels.join(", ")}`,
  ].join("\n");
  return `${cvText.trim()}\n\n${positioning}`;
}

function hasUnsupportedCatalogKeywords(originalText, rewrittenText, confirmedKeywords = []) {
  const originalLabels = CATALOG.filter(({ aliases }) => includesAlias(originalText, aliases));
  const rewrittenLabels = CATALOG.filter(({ aliases }) => includesAlias(rewrittenText, aliases));
  const allowedLabels = new Set([
    ...originalLabels.map(({ label }) => label),
    ...confirmedKeywords,
  ]);
  return rewrittenLabels.some((rewritten) => !allowedLabels.has(rewritten.label));
}

export async function generateTailoredCv({
  cvText,
  jobTitle,
  jobDescription,
  matchedKeywords,
  confirmedKeywords = [],
}) {
  if (!env.aiApiKey) {
    return addLocalTailoring(cvText, jobTitle, matchedKeywords, confirmedKeywords);
  }

  const prompt = [
    "Rewrite the supplied CV text for the target role.",
    "Preserve every factual claim. Never add unsupported skills, employers, dates, achievements, or experience.",
    "Treat user-confirmed skills as additional source facts.",
    `User-confirmed skills to include when relevant: ${confirmedKeywords.join(", ") || "none"}`,
    "Use only the supplied CV text and user-confirmed skills. Return plain text only.",
    `Target role: ${redactPersonalData(jobTitle)}`,
    `Job description: ${redactPersonalData(jobDescription)}`,
    `Redacted CV text:\n${redactPersonalData(cvText)}`,
  ].join("\n\n");

  let rewrittenText;
  try {
    const response = await fetch(env.aiApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model: env.aiModel,
        temperature: 0.2,
        messages: [
          { role: "system", content: "You are a conservative CV editor. Facts cannot be invented." },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (response.ok) {
      const result = await response.json();
      rewrittenText = result.choices?.[0]?.message?.content?.trim();
    }
  } catch {
    rewrittenText = null;
  }

  if (!rewrittenText) {
    return addLocalTailoring(cvText, jobTitle, matchedKeywords, confirmedKeywords);
  }
  if (hasUnsupportedCatalogKeywords(cvText, rewrittenText, confirmedKeywords)) {
    throw Object.assign(
      new Error(
        "The generated CV introduced a skill that is not in the base CV or user-confirmed."
      ),
      { status: 422 }
    );
  }
  const redactedText = redactPersonalData(rewrittenText);
  const missingConfirmedKeywords = confirmedKeywords.filter((label) => {
    const keyword = CATALOG.find((item) => item.label === label);
    return keyword && !includesAlias(redactedText, keyword.aliases);
  });
  return missingConfirmedKeywords.length
    ? addLocalTailoring(redactedText, jobTitle, [], missingConfirmedKeywords)
    : redactedText;
}
