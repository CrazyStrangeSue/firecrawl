import { ProcessCallbackFunction, Job } from "bullmq";

import { logger as _logger } from "../lib/logger";
import { billTeam } from "../lib/billing/credit_billing";
import { performExtraction } from "../lib/extract/extract-service";
import { performDeepResearch } from "../lib/deep-research/deep-research-service";
import { performGenesisOrchestration } from "../lib/genesis/genesis-service";
import { generateLLMsTxtService } from "../lib/generate-llmstxt/generate-llmstxt-service";
import { logJob } from "./logging/log_job";
import * as Sentry from "@sentry/node";
import { withObservability } from "../lib/observability/service";
import {
  getPrecrawlQueue,
  precrawlQueueName,
} from "./queue-service";
import { indexDocument } from "./vectorstore";

const logger = _logger.child({
  module: "queue-worker",
  method: "processJob",
});

export const deepResearchProcessor: ProcessCallbackFunction<{
  request: any;
  teamId: string;
  subId?: string;
  reference?: string;
  webSocketId?: string;
  researchId?: string;
  apiKeyId: number | null;
}> = async (job) => {
  const {
    request,
    teamId,
    subId,
    researchId,
    apiKeyId,
  } = job.data;

  if (!researchId) {
    throw new Error("Missing researchId");
  }

  return performDeepResearch({
    researchId,
    teamId,
    query: request.query,
    maxDepth: request.maxDepth,
    maxUrls: request.maxUrls,
    timeLimit: request.timeLimit,
    analysisPrompt: request.analysisPrompt,
    systemPrompt: request.systemPrompt,
    formats: request.formats,
    jsonOptions: request.jsonOptions,
    subId,
    apiKeyId,
  });
};

export const genesisProcessor: ProcessCallbackFunction<{
  request: any;
  teamId: string;
  subId?: string;
  sessionId?: string;
  apiKeyId: number | null;
}> = async (job) => {
  const {
    request,
    teamId,
    subId,
    sessionId,
    apiKeyId,
  } = job.data;

  if (!sessionId) {
    throw new Error("Missing sessionId");
  }

  return performGenesisOrchestration({
    sessionId,
    teamId,
    query: request.query,
    maxIterations: request.maxIterations,
    convergenceThreshold: request.convergenceThreshold,
    systemPrompt: request.systemPrompt,
    formats: request.formats,
    jsonOptions: request.jsonOptions,
    files: request.files,
    subId,
    apiKeyId,
  });
}