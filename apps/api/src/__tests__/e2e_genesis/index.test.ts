import request from "supertest";
import { configDotenv } from "dotenv";

configDotenv();
const TEST_URL = "http://127.0.0.1:3002";

describe("Genesis API Tests", () => {
  describe("POST /v1/discuss", () => {
    it.concurrent("should require authorization", async () => {
      const response: any = await request(TEST_URL)
        .post("/v1/discuss")
        .send({ 
          text: "What are the benefits of artificial intelligence?",
          iterations: 2
        });

      expect(response.statusCode).toBe(401);
    });

    it.concurrent("should return error for empty request", async () => {
      const response: any = await request(TEST_URL)
        .post("/v1/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({});

      expect(response.statusCode).toBe(400);
      expect(response.body.error).toBe("Text or files required");
    });

    it.concurrent("should accept text with default iterations", async () => {
      const response: any = await request(TEST_URL)
        .post("/v1/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({ 
          text: "What are the benefits of artificial intelligence?"
        });

      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('text/event-stream');
    });

    it.concurrent("should accept text with custom iterations", async () => {
      const response: any = await request(TEST_URL)
        .post("/v1/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({ 
          text: "What are the benefits of artificial intelligence?",
          iterations: 5
        });

      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('text/event-stream');
    });

    it.concurrent("should accept files array", async () => {
      const response: any = await request(TEST_URL)
        .post("/v1/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({ 
          files: ["document1.pdf", "presentation.pptx"],
          iterations: 3
        });

      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('text/event-stream');
    });

    it.concurrent("should handle combined text and files", async () => {
      const response: any = await request(TEST_URL)
        .post("/v1/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({ 
          text: "Please analyze these documents and provide insights",
          files: ["report.pdf", "data.csv"],
          iterations: 2
        });

      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('text/event-stream');
    });

    it.concurrent("should validate iterations range", async () => {
      // Test minimum iterations (1)
      const minResponse: any = await request(TEST_URL)
        .post("/v1/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({ 
          text: "Test question",
          iterations: 1
        });

      expect(minResponse.statusCode).toBe(200);
      
      // Test higher iterations
      const maxResponse: any = await request(TEST_URL)
        .post("/v1/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({ 
          text: "Test question",
          iterations: 10
        });

      expect(maxResponse.statusCode).toBe(200);
    });
  });

  describe("Genesis SSE Stream Validation", () => {
    it.concurrent("should stream proper SSE format", async () => {
      const response: any = await request(TEST_URL)
        .post("/v1/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({ 
          text: "Test SSE streaming",
          iterations: 1
        });

      expect(response.statusCode).toBe(200);
      
      let data = "";
      response.on('data', (chunk: Buffer) => {
        data += chunk.toString();
      });

      return new Promise((resolve) => {
        response.on('end', () => {
          // Check for proper SSE format
          expect(data).toContain('data: ');
          expect(data).toContain('\n\n');
          
          // Parse messages
          const messages = data.split('\n\n').filter(msg => msg.startsWith('data: '));
          expect(messages.length).toBeGreaterThan(0);
          
          // Each message should be valid JSON
          messages.forEach(msg => {
            const jsonStr = msg.replace('data: ', '');
            if (jsonStr) {
              expect(() => JSON.parse(jsonStr)).not.toThrow();
            }
          });
          
          resolve(null);
        });
      });
    });

    it.concurrent("should send different message types", async () => {
      const response: any = await request(TEST_URL)
        .post("/v1/discuss")
        .set("Authorization", `Bearer ${process.env.TEST_API_KEY}`)
        .set("Content-Type", "application/json")
        .send({ 
          text: "Test message types",
          iterations: 1
        });

      expect(response.statusCode).toBe(200);
      
      let data = "";
      response.on('data', (chunk: Buffer) => {
        data += chunk.toString();
      });

      return new Promise((resolve) => {
        response.on('end', () => {
          const messages = data.split('\n\n').filter(msg => msg.startsWith('data: '));
          
          const messageTypes = messages.map(msg => {
            const jsonStr = msg.replace('data: ', '');
            if (jsonStr) {
              const parsed = JSON.parse(jsonStr);
              return parsed.type;
            }
            return null;
          }).filter(Boolean);

          // Should include various message types
          expect(messageTypes).toContain('round');
          expect(messageTypes).toContain('summary');
          
          resolve(null);
        });
      });
    });
  });
});