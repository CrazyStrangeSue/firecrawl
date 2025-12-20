import { genesisTest } from "../lib";
import { v1API } from "../lib";

describe("Genesis orchestration tests", () => {
  describe("POST /v1/genesis", () => {
    it("should create a genesis orchestration session", async () => {
      const response = await genesisTest.post("/v1/genesis").send({
        query: "What are the best practices for building scalable web applications?",
        maxIterations: 3,
        convergenceThreshold: 0.75,
        formats: ["markdown"],
      });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        id: expect.any(String),
      });
      expect(response.body.id).toMatch(/^[0-9a-f-]{36}$/);
    }, 20000);

    it("should return 400 for missing query", async () => {
      const response = await genesisTest.post("/v1/genesis").send({
        maxIterations: 3,
        convergenceThreshold: 0.75,
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /v1/genesis/status", () => {
    it("should get the status of a genesis session", async () => {
      // First create a session
      const createResponse = await genesisTest.post("/v1/genesis").send({
        query: "How to design a microservices architecture?",
        maxIterations: 2,
        convergenceThreshold: 0.8,
        formats: ["markdown"],
      });

      expect(createResponse.status).toBe(200);
      const { id } = createResponse.body;

      // Then check its status
      const statusResponse = await genesisTest
        .get("/v1/genesis/status")
        .query({ id });

      expect(statusResponse.status).toBe(200);
      expect(statusResponse.body.success).toBe(true);
      expect(statusResponse.body.data).toMatchObject({
        id: id,
        status: expect.stringMatching(/^(processing|completed|failed)$/),
        query: "How to design a microservices architecture?",
        currentPhase: expect.any(Number),
        currentIteration: expect.any(Number),
        maxIterations: 2,
        convergenceThreshold: 0.8,
        discussionHistory: expect.any(Array),
        activities: expect.any(Array),
        expertVotes: expect.any(Array),
        convergenceScore: expect.any(Number),
        finalPlan: expect.any(Object || null),
        confidenceScore: expect.any(Number || null),
      });
    }, 30000);

    it("should return 404 for invalid session id", async () => {
      const response = await genesisTest
        .get("/v1/genesis/status")
        .query({ id: "non-existent-id" });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe("Genesis session not found");
    });

    it("should return 400 for missing session id", async () => {
      const response = await genesisTest.get("/v1/genesis/status");

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toMatch(/Invalid or missing 'id' parameter/);
    });
  });

  describe("Genesis orchestration workflow", () => {
    it("should complete a full orchestration workflow with convergence", async () => {
      // This is a more comprehensive test that checks the entire flow
      const response = await genesisTest.post("/v1/genesis").send({
        query: "What are the key principles of clean code architecture?",
        maxIterations: 2,
        convergenceThreshold: 0.7,
        formats: ["markdown"],
      });

      expect(response.status).toBe(200);
      expect(response.body.id).toBeDefined();

      const { id } = response.body;

      // Poll for completion (with timeout)
      let attempts = 0;
      const maxAttempts = 30; // 30 seconds max
      let statusResponse;

      do {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        statusResponse = await genesisTest
          .get("/v1/genesis/status")
          .query({ id });
        attempts++;
      } while (
        statusResponse.body.data?.status === "processing" &&
        attempts < maxAttempts
      );

      expect(statusResponse.status).toBe(200);
      expect(statusResponse.body.data.status).toBe("completed");
      expect(statusResponse.body.data.finalPlan).toBeTruthy();
      expect(statusResponse.body.data.confidenceScore).toBeGreaterThan(0);
      expect(statusResponse.body.data.discussionHistory.length).toBeGreaterThan(0);
    }, 60000);
  });
});