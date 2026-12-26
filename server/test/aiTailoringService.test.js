import { beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("AI_API_KEY", "test-api-key");
vi.stubEnv("AI_API_URL", "https://provider.example/v1/chat/completions");
vi.stubEnv("AI_MODEL", "test-model");

const { generateTailoredCv, redactPersonalData } = await import(
  "../src/services/aiTailoringService.js"
);
const { env } = await import("../src/config/env.js");

const personalDetails = [
  "Jane Mwangi | Software Engineer",
  "Email: jane.mwangi@example.test",
  "12 Ngong Road, Nairobi",
  "Phone: +254 712 345 678",
  "LinkedIn: https://linkedin.com/in/jane-mwangi",
  "",
  "Experience",
  "Built React interfaces.",
].join("\n");

describe("AI tailoring personal-data redaction", () => {
  beforeEach(() => {
    env.aiApiKey = "test-api-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "Jane Mwangi\nReact developer with relevant experience." } }],
        }),
      })
    );
  });

  it("redacts names, contact fields, street addresses, phones, emails, and links", () => {
    const redacted = redactPersonalData(personalDetails);

    expect(redacted).not.toContain("Jane Mwangi");
    expect(redacted).not.toContain("jane.mwangi@example.test");
    expect(redacted).not.toContain("12 Ngong Road");
    expect(redacted).not.toContain("Nairobi");
    expect(redacted).not.toContain("+254 712 345 678");
    expect(redacted).not.toContain("linkedin.com/in/jane-mwangi");
    expect(redacted).toContain("Built React interfaces.");
  });

  it("sends only redacted CV, role, and job-description data and redacts provider output", async () => {
    const tailoredText = await generateTailoredCv({
      cvText: personalDetails,
      jobTitle: "Engineer — jane.mwangi@example.test",
      jobDescription: "React role. Contact recruiter@example.test at +254 712 345 678.",
      matchedKeywords: [{ label: "React" }],
    });

    const requestBody = JSON.parse(fetch.mock.calls[0][1].body);
    const prompt = requestBody.messages[1].content;

    expect(prompt).not.toContain("Jane Mwangi");
    expect(prompt).not.toContain("jane.mwangi@example.test");
    expect(prompt).not.toContain("recruiter@example.test");
    expect(prompt).not.toContain("+254 712 345 678");
    expect(prompt).not.toContain("12 Ngong Road");
    expect(prompt).toContain("Built React interfaces.");
    expect(tailoredText).not.toContain("Jane Mwangi");
  });

  it("does not add an internal positioning block to saved local CV text", async () => {
    env.aiApiKey = "";

    const tailoredText = await generateTailoredCv({
      cvText: personalDetails,
      jobTitle: "Software Engineer",
      jobDescription: "React and Node.js developer",
      matchedKeywords: [{ label: "React" }],
      confirmedKeywords: [],
    });

    expect(tailoredText).toBe(personalDetails);
  });

  it("uses confirmed keywords in external rewrites even when the provider omits them", async () => {
    const tailoredText = await generateTailoredCv({
      cvText: personalDetails,
      jobTitle: "Software Engineer",
      jobDescription: "Node.js developer",
      matchedKeywords: [{ label: "React" }],
      confirmedKeywords: ["Node.js"],
    });

    const requestBody = JSON.parse(fetch.mock.calls[0][1].body);
    const prompt = requestBody.messages[1].content;

    expect(prompt).toContain("User-confirmed skills to include when relevant: Node.js");
    expect(tailoredText).toContain("Skills\nNode.js");
  });

  it("still rejects catalog skills that were neither in the CV nor confirmed", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "React and TypeScript developer." } }],
      }),
    });

    await expect(
      generateTailoredCv({
        cvText: personalDetails,
        jobTitle: "Software Engineer",
        jobDescription: "Node.js developer",
        matchedKeywords: [{ label: "React" }],
        confirmedKeywords: ["Node.js"],
      })
    ).rejects.toMatchObject({ status: 422 });
  });
});
