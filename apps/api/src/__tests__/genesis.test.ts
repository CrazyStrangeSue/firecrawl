import request from "supertest";
import { configDotenv } from "dotenv";
import path from "path";
import fs from "fs";

configDotenv();
const TEST_URL = "http://127.0.0.1:3002";

describe("Genesis API Routes", () => {
  beforeAll(() => {
    process.env.USE_DB_AUTHENTICATION = "true";
  });

  afterAll(() => {
    delete process.env.USE_DB_AUTHENTICATION;
  });

  describe("GET /api/health", () => {
    it.concurrent("should return health status without authentication", async () => {
      const response = await request(TEST_URL).get("/api/health");

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty("success", true);
      expect(response.body.data).toHaveProperty("status", "healthy");
      expect(response.body.data).toHaveProperty("service", "genesis");
      expect(response.body.data).toHaveProperty("timestamp");
      expect(response.body.data).toHaveProperty("uptime");
    });
  });

  describe("POST /api/upload", () => {
    it.concurrent("should require authentication", async () => {
      const testFile = Buffer.from("Test content", "utf-8");
      
      const response = await request(TEST_URL)
        .post("/api/upload")
        .attach("file", testFile, "test.txt");

      expect(response.statusCode).toBe(401);
    });

    it.concurrent("should upload text file successfully", async () => {
      const testContent = "This is a test text file for Genesis upload.";
      const testFile = Buffer.from(testContent, "utf-8");

      const response = await request(TEST_URL)
        .post("/api/upload")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .attach("file", testFile, "test.txt");

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty("success", true);
      expect(response.body.data).toHaveProperty("file_id");
      expect(response.body.data).toHaveProperty("file_type", "text");
      expect(response.body.data).toHaveProperty("status", "ready");
      expect(response.body.data).toHaveProperty("content", testContent);
    });

    it.concurrent("should upload markdown file successfully", async () => {
      const testContent = "# Test Markdown\n\nThis is a **bold** text.";
      const testFile = Buffer.from(testContent, "utf-8");

      const response = await request(TEST_URL)
        .post("/api/upload")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .attach("file", testFile, "test.md");

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty("success", true);
      expect(response.body.data).toHaveProperty("file_id");
      expect(response.body.data).toHaveProperty("file_type", "markdown");
      expect(response.body.data).toHaveProperty("status", "ready");
      expect(response.body.data).toHaveProperty("content", testContent);
    });

    it.concurrent("should reject invalid file types", async () => {
      const testFile = Buffer.from("This is not an allowed file type", "utf-8");

      const response = await request(TEST_URL)
        .post("/api/upload")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .attach("file", testFile, "test.xyz");

      expect(response.statusCode).toBe(500);
    });

    it.concurrent("should reject when no file is provided", async () => {
      const response = await request(TEST_URL)
        .post("/api/upload")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`);

      expect(response.statusCode).toBe(400);
      expect(response.body).toHaveProperty("success", false);
      expect(response.body).toHaveProperty("error", "No file uploaded");
    });
  });

  describe("POST /api/discuss", () => {
    it.concurrent("should require authentication", async () => {
      const response = await request(TEST_URL)
        .post("/api/discuss")
        .send({
          query: "Test query",
          max_iterations: 2
        });

      expect(response.statusCode).toBe(401);
    });

    it.concurrent("should accept valid discuss request", async () => {
      const query = "What are the benefits of using Firecrawl?";
      
      const response = await request(TEST_URL)
        .post("/api/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({
          query,
          max_iterations: 2
        });

      expect(response.statusCode).toBe(200);
      expect(response.headers["content-type"]).toContain("text/event-stream");
    }, 30000); // Increase timeout for SSE test

    it.concurrent("should validate query is required", async () => {
      const response = await request(TEST_URL)
        .post("/api/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({
          max_iterations: 2
        });

      expect(response.statusCode).toBe(400);
    });

    it.concurrent("should validate max_iterations range", async () => {
      const response = await request(TEST_URL)
        .post("/api/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({
          query: "Test query",
          max_iterations: 25 // Too high
        });

      expect(response.statusCode).toBe(400);
    });

    it.concurrent("should handle file uploads in discuss", async () => {
      const testContent = "Test file content for discuss";
      const testFile = Buffer.from(testContent, "utf-8");

      const response = await request(TEST_URL)
        .post("/api/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .field("query", "Test query with file")
        .field("max_iterations", "2")
        .attach("files", testFile, "test.txt");

      expect(response.statusCode).toBe(200);
      expect(response.headers["content-type"]).toContain("text/event-stream");
    }, 30000);
  });

  describe("GET /api/knowledge-base", () => {
    it.concurrent("should require authentication", async () => {
      const response = await request(TEST_URL).get("/api/knowledge-base");

      expect(response.statusCode).toBe(401);
    });

    it.concurrent("should return empty knowledge base initially", async () => {
      const response = await request(TEST_URL)
        .get("/api/knowledge-base")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`);

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty("success", true);
      expect(response.body.data).toHaveProperty("items");
      expect(response.body.data).toHaveProperty("pagination");
      expect(response.body.data.pagination).toHaveProperty("total", 0);
    });

    it.concurrent("should support pagination parameters", async () => {
      const response = await request(TEST_URL)
        .get("/api/knowledge-base?page=1&limit=5")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`);

      expect(response.statusCode).toBe(200);
      expect(response.body.data.pagination).toHaveProperty("page", 1);
      expect(response.body.data.pagination).toHaveProperty("limit", 5);
    });

    it.concurrent("should filter by date range", async () => {
      const fromDate = new Date(Date.now() - 86400000).toISOString(); // 1 day ago
      const toDate = new Date().toISOString(); // Now

      const response = await request(TEST_URL)
        .get(`/api/knowledge-base?date_from=${fromDate}&date_to=${toDate}`)
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`);

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty("success", true);
    });

    it.concurrent("should filter by model", async () => {
      const response = await request(TEST_URL)
        .get("/api/knowledge-base?model=fire-1")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`);

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty("success", true);
    });

    it.concurrent("should filter by status", async () => {
      const response = await request(TEST_URL)
        .get("/api/knowledge-base?status=completed")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`);

      expect(response.statusCode).toBe(200);
      expect(response.body).toHaveProperty("success", true);
    });
  });

  describe("Rate Limiting Headers", () => {
    it.concurrent("should include rate limit headers in responses", async () => {
      const response = await request(TEST_URL)
        .get("/api/health");

      expect(response.statusCode).toBe(200);
      expect(response.headers).toHaveProperty("x-ratelimit-limit");
      expect(response.headers).toHaveProperty("x-ratelimit-remaining");
      expect(response.headers).toHaveProperty("x-ratelimit-reset");
      expect(response.headers).toHaveProperty("x-ratelimit-type");
    });
  });

  describe("Error Handling", () => {
    it.concurrent("should handle malformed JSON in discuss endpoint", async () => {
      const response = await request(TEST_URL)
        .post("/api/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send("invalid json");

      expect(response.statusCode).toBe(400);
    });

    it.concurrent("should handle invalid query parameters in knowledge base", async () => {
      const response = await request(TEST_URL)
        .get("/api/knowledge-base?page=-1&limit=999")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`);

      expect(response.statusCode).toBe(400);
    });
  });
});