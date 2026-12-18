import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

const {
  mockApplicationFindOne,
  mockResumeFindOne,
  mockResumeCreate,
  mockRecommendationFindOne,
  mockRecommendationCreate,
  mockGenerateTailoredCv,
} = vi.hoisted(() => ({
  mockApplicationFindOne: vi.fn(),
  mockResumeFindOne: vi.fn(),
  mockResumeCreate: vi.fn(),
  mockRecommendationFindOne: vi.fn(),
  mockRecommendationCreate: vi.fn(),
  mockGenerateTailoredCv: vi.fn(),
}));

vi.mock("../src/models/index.js", () => ({
  Application: { findOne: mockApplicationFindOne },
  Resume: { findOne: mockResumeFindOne, create: mockResumeCreate },
  Recommendation: { findOne: mockRecommendationFindOne, create: mockRecommendationCreate },
  User: {},
}));
vi.mock("../src/services/aiTailoringService.js", () => ({
  generateTailoredCv: mockGenerateTailoredCv,
}));
vi.stubEnv("JWT_SECRET", "test-secret-that-is-long-enough-for-hs256");
vi.stubEnv("AI_API_KEY", "");

const { env } = await import("../src/config/env.js");
const { default: app } = await import("../src/app.js");
const originalAiApiKey = env.aiApiKey;
const userId = "507f1f77bcf86cd799439011";
const applicationId = "507f1f77bcf86cd799439012";
const resumeId = "507f1f77bcf86cd799439013";
const recommendationId = "507f1f77bcf86cd799439014";
const token = (await import("jsonwebtoken")).default.sign({}, process.env.JWT_SECRET, {
  algorithm: "HS256",
  subject: userId,
});

const application = {
  _id: applicationId,
  companyName: "Example",
  jobTitle: "Developer",
  jobDescription: "",
};
const baseResume = {
  _id: resumeId,
  fileName: "base.pdf",
  extractedText: "Experienced React and JavaScript developer.",
};
const recommendation = {
  _id: recommendationId,
  applicationId,
  resumeId,
  matchScore: 67,
  missingKeywords: [{ keyword: "Node.js" }],
  recommendations: [{ keyword: "Node.js", reason: "Missing Node.js" }],
};

function authorized(method, path) {
  return request(app)[method](path).set("Authorization", `Bearer ${token}`);
}

describe("tailoring routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.aiApiKey = "";
    mockGenerateTailoredCv.mockImplementation(({ cvText }) => cvText);
  });

  afterAll(() => {
    env.aiApiKey = originalAiApiKey;
  });

  it("calculates and persists a deterministic, explainable score for owned records", async () => {
    mockApplicationFindOne.mockResolvedValue(application);
    mockResumeFindOne.mockResolvedValue(baseResume);
    mockRecommendationCreate.mockResolvedValue({ _id: recommendationId });

    const response = await authorized("post", "/api/tailoring/analyze").send({
      applicationId,
      jobDescription: "REQUIRED\nReact developer\nPREFERRED\nNode.js experience",
    });

    expect(response.status).toBe(200);
    expect(response.body.analysis).toMatchObject({
      score: 67,
      tailoringMode: "local",
      application: { company: "Example", jobTitle: "Developer" },
      recommendationId,
      missingKeywords: [
        {
          label: "Node.js",
          type: "preferred",
          sourceLine: "Node.js experience",
          lineNumber: 4,
        },
      ],
    });
    expect(mockApplicationFindOne).toHaveBeenCalledWith({ _id: applicationId, userId });
    expect(mockResumeFindOne).toHaveBeenCalledWith({ userId, isBaseResume: true });
    expect(mockRecommendationCreate).toHaveBeenCalledWith(
      expect.objectContaining({ userId, applicationId, resumeId, matchScore: 67 })
    );
  });

  it("reports when external AI rewriting is configured", async () => {
    env.aiApiKey = "configured-for-test";
    mockApplicationFindOne.mockResolvedValue(application);
    mockResumeFindOne.mockResolvedValue(baseResume);
    mockRecommendationCreate.mockResolvedValue({ _id: recommendationId });

    const response = await authorized("post", "/api/tailoring/analyze").send({
      applicationId,
      jobDescription: "React developer",
    });

    expect(response.status).toBe(200);
    expect(response.body.analysis.tailoringMode).toBe("external");
  });

  it("rejects analysis if the application is not owned by the user", async () => {
    mockApplicationFindOne.mockResolvedValue(null);

    const response = await authorized("post", "/api/tailoring/analyze").send({
      applicationId,
      jobDescription: "React developer",
    });

    expect(response.status).toBe(404);
    expect(mockResumeFindOne).not.toHaveBeenCalled();
  });

  it("requires a saved base CV before analyzing", async () => {
    mockApplicationFindOne.mockResolvedValue(application);
    mockResumeFindOne.mockResolvedValue(null);

    const response = await authorized("post", "/api/tailoring/analyze").send({
      applicationId,
      jobDescription: "React developer",
    });

    expect(response.status).toBe(409);
  });

  it.each(["Python backend developer", "Docker container platform"])(
    "returns an empty analysis and does not store unsupported advert: %s",
    async (jobDescription) => {
      mockApplicationFindOne.mockResolvedValue(application);
      mockResumeFindOne.mockResolvedValue(baseResume);

      const response = await authorized("post", "/api/tailoring/analyze").send({
        applicationId,
        jobDescription,
      });

      expect(response.status).toBe(200);
      expect(response.body.analysis).toMatchObject({
        score: null,
        recommendationId: null,
        keywords: [],
        matchedKeywords: [],
        missingKeywords: [],
      });
      expect(mockRecommendationCreate).not.toHaveBeenCalled();
    }
  );

  it("generates a linked CV copy after recommendation decisions and links it to the analysis", async () => {
    mockRecommendationFindOne.mockResolvedValue(recommendation);
    mockResumeFindOne.mockResolvedValue(baseResume);
    mockApplicationFindOne.mockResolvedValue(application);
    mockResumeCreate.mockResolvedValue({
      _id: "507f1f77bcf86cd799439015",
      fileName: "base.pdf - Example",
      extractedText: baseResume.extractedText,
      createdAt: new Date("2026-10-13T00:00:00.000Z"),
    });

    const response = await authorized("post", "/api/tailoring/save").send({
      recommendationId,
      decisions: [{ keyword: "Node.js", accepted: false }],
    });

    expect(response.status).toBe(201);
    expect(mockRecommendationFindOne).toHaveBeenCalledWith({ _id: recommendationId, userId });
    expect(mockResumeCreate).toHaveBeenCalledWith({
      userId,
      fileName: "base.pdf - Example",
      extractedText: expect.stringContaining(baseResume.extractedText),
      isBaseResume: false,
      tailoredFromResumeId: resumeId,
      applicationId,
    });
    expect(response.body.resume.extractedText).toBe(baseResume.extractedText);
  });

  it("uses confirmed missing keywords to shape the saved CV", async () => {
    mockRecommendationFindOne.mockResolvedValue(recommendation);
    mockResumeFindOne.mockResolvedValue(baseResume);
    mockApplicationFindOne.mockResolvedValue(application);
    env.aiApiKey = "";
    const { generateTailoredCv } = await vi.importActual("../src/services/aiTailoringService.js");
    mockGenerateTailoredCv.mockImplementation(generateTailoredCv);
    mockResumeCreate.mockImplementation(async (resume) => ({
      ...resume,
      _id: "507f1f77bcf86cd799439015",
      createdAt: new Date("2026-10-13T00:00:00.000Z"),
    }));

    const acceptedResponse = await authorized("post", "/api/tailoring/save").send({
      recommendationId,
      decisions: [{ keyword: "Node.js", accepted: true }],
    });
    const rejectedResponse = await authorized("post", "/api/tailoring/save").send({
      recommendationId,
      decisions: [{ keyword: "Node.js", accepted: false }],
    });

    expect(acceptedResponse.status).toBe(201);
    expect(rejectedResponse.status).toBe(201);
    expect(acceptedResponse.body.resume.extractedText).toContain("Node.js");
    expect(rejectedResponse.body.resume.extractedText).not.toContain("Node.js");
    expect(acceptedResponse.body.resume.extractedText).not.toBe(
      rejectedResponse.body.resume.extractedText
    );
    expect(mockGenerateTailoredCv).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ confirmedKeywords: ["Node.js"] })
    );
    expect(mockGenerateTailoredCv).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ confirmedKeywords: [] })
    );
  });

  it("uses the job description from analysis when saving a tailored CV", async () => {
    const analyzedJobDescription =
      "REQUIRED\nReact developer\nPREFERRED\nNode.js experience";
    mockApplicationFindOne.mockResolvedValue({
      ...application,
      jobDescription: "TypeScript developer",
    });
    mockResumeFindOne.mockResolvedValue(baseResume);
    mockRecommendationCreate.mockResolvedValue({ _id: recommendationId });
    mockResumeCreate.mockResolvedValue({
      _id: "507f1f77bcf86cd799439015",
      fileName: "base.pdf - Example",
      extractedText: baseResume.extractedText,
      createdAt: new Date("2026-10-13T00:00:00.000Z"),
    });

    const analysisResponse = await authorized("post", "/api/tailoring/analyze").send({
      applicationId,
      jobDescription: analyzedJobDescription,
    });

    expect(analysisResponse.status).toBe(200);
    expect(mockRecommendationCreate).toHaveBeenCalledWith(
      expect.objectContaining({ jobDescription: analyzedJobDescription })
    );

    mockRecommendationFindOne.mockResolvedValue({
      ...recommendation,
      jobDescription: mockRecommendationCreate.mock.calls[0][0].jobDescription,
    });
    const saveResponse = await authorized("post", "/api/tailoring/save").send({
      recommendationId: analysisResponse.body.analysis.recommendationId,
      decisions: [{ keyword: "Node.js", accepted: false }],
    });

    expect(saveResponse.status).toBe(201);
    expect(mockGenerateTailoredCv).toHaveBeenCalledWith(
      expect.objectContaining({ jobDescription: analyzedJobDescription })
    );
    expect(
      mockGenerateTailoredCv.mock.calls[0][0].matchedKeywords.map(({ label }) => label)
    ).toEqual(["React"]);
  });

  it("saves an analysis against its original CV after a base CV replacement", async () => {
    const originalJobDescription = "REQUIRED\nReact developer\nPREFERRED\nNode.js experience";
    const originalSourceResume = { ...baseResume, isBaseResume: false };
    mockApplicationFindOne.mockResolvedValue(application);
    mockResumeFindOne.mockImplementation(async ({ _id, isBaseResume }) => {
      if (isBaseResume) return _id ? null : baseResume;
      return _id === resumeId ? originalSourceResume : null;
    });
    mockRecommendationCreate.mockResolvedValue({ _id: recommendationId });
    mockRecommendationFindOne.mockResolvedValue({
      ...recommendation,
      jobDescription: originalJobDescription,
    });
    mockResumeCreate.mockResolvedValue({
      _id: "507f1f77bcf86cd799439017",
      fileName: "base.pdf - Example",
      extractedText: baseResume.extractedText,
      createdAt: new Date("2026-10-13T00:00:00.000Z"),
    });

    const analysisResponse = await authorized("post", "/api/tailoring/analyze").send({
      applicationId,
      jobDescription: originalJobDescription,
    });
    expect(analysisResponse.status).toBe(200);

    const saveResponse = await authorized("post", "/api/tailoring/save").send({
      recommendationId: analysisResponse.body.analysis.recommendationId,
      decisions: [{ keyword: "Node.js", accepted: false }],
    });

    expect(saveResponse.status).toBe(201);
    expect(mockResumeFindOne).toHaveBeenLastCalledWith({ _id: resumeId, userId });
    expect(mockGenerateTailoredCv).toHaveBeenCalledWith(
      expect.objectContaining({ cvText: baseResume.extractedText })
    );
    expect(mockResumeCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: "base.pdf - Example",
        tailoredFromResumeId: resumeId,
      })
    );
  });

  it("requires a decision for every missing keyword before saving", async () => {
    mockRecommendationFindOne.mockResolvedValue(recommendation);

    const response = await authorized("post", "/api/tailoring/save").send({
      recommendationId,
      decisions: [],
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "Review every missing-keyword recommendation before saving."
    );
    expect(mockResumeCreate).not.toHaveBeenCalled();
  });
});
