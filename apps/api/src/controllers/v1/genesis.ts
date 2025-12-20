import { Request, Response } from "express";
import { ErrorResponse, RequestWithAuth, extractOptions } from "./types";
import { getGenesisQueue } from "../../services/queue-service";
import * as Sentry from "@sentry/node";
import { saveGenesis } from "../../lib/genesis/genesis-redis";
import { z } from "zod";

const genesisRequestSchema = z
  .object({
    query: z.string().describe("The main question or problem to solve"),
    maxIterations: z
      .number()
      .min(1)
      .max(10)
      .default(3)
      .describe("Maximum number of convergence iterations"),
    convergenceThreshold: z
      .number()
      .min(0.5)
      .max(1.0)
      .default(0.8)
      .describe("Convergence threshold (0.5-1.0) for expert consensus"),
    systemPrompt: z
      .string()
      .describe("Custom system prompt for the orchestration")
      .optional(),
    formats: z.array(z.enum(["markdown", "json"])).default(["markdown"]),
    jsonOptions: extractOptions.optional(),
    files: z
      .array(
        z.object({
          name: z.string(),
          content: z.string(),
          type: z.string(),
        })
      )
      .optional()
      .describe("Optional files to provide context to experts"),
  });

type GenesisRequest = z.infer<typeof genesisRequestSchema>;

type GenesisResponse =
  | ErrorResponse
  | {
      success: boolean;
      id: string;
    };

/**
 * Initiates a Genesis orchestration session with multiple AI experts collaborating on a problem.
 * @param req - The request object containing authentication and orchestration parameters.
 * @param res - The response object to send the session ID.
 * @returns A promise that resolves when the orchestration session is queued.
 */
export async function genesisController(
  req: RequestWithAuth<{}, GenesisResponse, GenesisRequest>,
  res: Response<GenesisResponse>,
) {
  if (req.acuc?.flags?.forceZDR) {
    return res.status(400).json({
      success: false,
      error:
        "Your team has zero data retention enabled. This feature is not currently available with ZDR. Please contact support@firecrawl.com.",
    });
  }

  req.body = genesisRequestSchema.parse(req.body);

  const sessionId = crypto.randomUUID();
  const jobData = {
    request: req.body,
    teamId: req.auth.team_id,
    subId: req.acuc?.sub_id ?? undefined,
    apiKeyId: req.acuc?.api_key_id ?? null,
    sessionId,
  };

  await saveGenesis(sessionId, {
    id: sessionId,
    teamId: req.auth.team_id,
    createdAt: Date.now(),
    status: "processing",
    query: req.body.query,
    currentPhase: 0,
    currentIteration: 0,
    maxIterations: req.body.maxIterations,
    convergenceThreshold: req.body.convergenceThreshold,
    discussionHistory: [],
    activities: [],
    expertVotes: [],
    convergenceScore: 0,
    finalPlan: null,
    confidenceScore: null,
  });

  await getGenesisQueue().add(sessionId, jobData, {
    jobId: sessionId,
  });

  return res.status(200).json({
    success: true,
    id: sessionId,
  });
}