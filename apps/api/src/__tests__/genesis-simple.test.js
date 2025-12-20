// Simple JavaScript test for Genesis routes
const request = require('supertest');
const express = require('express');
const path = require('path');

// Load our Genesis routes
const { genesisRouter } = require('../controllers/genesis-simple');

describe("Genesis API Routes - JavaScript Version", () => {
  let app;
  let server;

  beforeAll(() => {
    app = express();
    app.use(express.json({ limit: '10mb' }));
    
    // Add the Genesis routes
    app.use('/api', genesisRouter);

    const PORT = 3004;
    server = app.listen(PORT);
    process.env.TEST_URL = `http://localhost:${PORT}`;
  });

  afterAll(() => {
    if (server) {
      server.close();
    }
  });

  describe("GET /api/health", () => {
    it("should return health status", async () => {
      const response = await request(process.env.TEST_URL)
        .get("/api/health");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe("healthy");
      expect(response.body.data.service).toBe("genesis");
    });
  });

  describe("POST /api/upload", () => {
    it("should handle text file upload", async () => {
      const testContent = "Test file content";
      
      const response = await request(process.env.TEST_URL)
        .post("/api/upload")
        .attach("file", Buffer.from(testContent), "test.txt");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.file_type).toBe("text");
      expect(response.body.data.status).toBe("ready");
    });

    it("should handle markdown file upload", async () => {
      const testContent = "# Test Markdown\n\nThis is **bold** text.";
      
      const response = await request(process.env.TEST_URL)
        .post("/api/upload")
        .attach("file", Buffer.from(testContent), "test.md");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.file_type).toBe("markdown");
      expect(response.body.data.status).toBe("ready");
    });

    it("should handle image file upload", async () => {
      const testBuffer = Buffer.from("fake image data");
      
      const response = await request(process.env.TEST_URL)
        .post("/api/upload")
        .attach("file", testBuffer, "test.png");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.file_type).toBe("image");
      expect(response.body.data.status).toBe("ready");
    });
  });

  describe("POST /api/discuss", () => {
    it("should accept discuss request", async () => {
      const response = await request(process.env.TEST_URL)
        .post("/api/discuss")
        .send({
          query: "What is Firecrawl?",
          max_iterations: 2
        });

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toContain("text/event-stream");
    });

    it("should validate required query parameter", async () => {
      const response = await request(process.env.TEST_URL)
        .post("/api/discuss")
        .send({
          max_iterations: 2
        });

      expect(response.status).toBe(500);
    });

    it("should handle file uploads in discuss", async () => {
      const testContent = "Test file for discuss";
      
      const response = await request(process.env.TEST_URL)
        .post("/api/discuss")
        .field("query", "Test with file")
        .field("max_iterations", "2")
        .attach("files", Buffer.from(testContent), "test.txt");

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toContain("text/event-stream");
    });
  });

  describe("GET /api/knowledge-base", () => {
    it("should return knowledge base items", async () => {
      const response = await request(process.env.TEST_URL)
        .get("/api/knowledge-base");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty("items");
      expect(response.body.data).toHaveProperty("pagination");
    });

    it("should support pagination parameters", async () => {
      const response = await request(process.env.TEST_URL)
        .get("/api/knowledge-base?page=1&limit=5");

      expect(response.status).toBe(200);
      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.limit).toBe(5);
    });
  });

  describe("Rate Limiting Headers", () => {
    it("should include rate limit headers", async () => {
      const response = await request(process.env.TEST_URL)
        .get("/api/health");

      expect(response.status).toBe(200);
      expect(response.headers["x-ratelimit-limit"]).toBeDefined();
      expect(response.headers["x-ratelimit-remaining"]).toBeDefined();
      expect(response.headers["x-ratelimit-reset"]).toBeDefined();
      expect(response.headers["x-ratelimit-type"]).toBe("genesis");
    });
  });
});