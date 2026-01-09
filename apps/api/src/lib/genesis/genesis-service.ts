import { logger as _logger } from "../logger";
import { updateGenesis } from "./genesis-redis";
import { CostTracking } from "../cost-tracking";
import { generateCompletions } from "../../scraper/scrapeURL/transformers/llmExtract";
import { trimToTokenLimit } from "../../scraper/scrapeURL/transformers/llmExtract";
import { getModel } from "../generic-ai";
import { GenesisStateManager } from "./genesis-state";
import { ExtractOptions } from "../../controllers/v1/types";

export interface GenesisServiceOptions {
  sessionId: string;
  teamId: string;
  query: string;
  maxIterations: number;
  convergenceThreshold: number;
  systemPrompt?: string;
  formats: string[];
  jsonOptions?: ExtractOptions;
  subId?: string;
  apiKeyId: number | null;
  files?: Array<{
    name: string;
    content: string;
    type: string;
  }>;
}

export interface GenesisResponse {
  discussion_history: any[];
  final_plan: string;
  expert_votes: Record<string, "agree" | "disagree" | "abstain">;
  confidence_score: number;
}

const DEFAULT_EXPERTS = [
  { id: "openai-expert", model: "gpt-4o", role: "OpenAI Expert" },
  { id: "anthropic-expert", model: "claude-3-5-sonnet-latest", role: "Anthropic Expert" },
  { id: "google-expert", model: "gemini-2.5-pro", role: "Google Expert" },
  { id: "fireworks-expert", model: "llama-3.3-70b-versatile", role: "Fireworks Expert" },
  { id: "groq-expert", model: "llama3-70b-8192", role: "Groq Expert" },
];

export async function performGenesisOrchestration(
  options: GenesisServiceOptions
): Promise<{
  success: boolean;
  data: GenesisResponse;
}> {
  const costTracking = new CostTracking();
  const { sessionId, teamId, query, subId, apiKeyId, maxIterations, convergenceThreshold } = options;
  const startTime = Date.now();

  const logger = _logger.child({
    module: "genesis",
    method: "performGenesisOrchestration",
    sessionId,
  });

  logger.info("[Genesis] Starting orchestration with options:", { options });

  await updateGenesis(sessionId, {
    query,
    maxIterations,
    convergenceThreshold,
    status: "processing",
    createdAt: startTime,
  });

  const experts = DEFAULT_EXPERTS;
  const state = new GenesisStateManager(sessionId, teamId, logger, experts);

  try {
    // Phase 1: Initial parallel requests to all experts
    logger.info("[Genesis] Phase 1: Initial expert responses");
    await state.setPhase(1);
    await state.setIteration(0);

    await state.addActivity([
      {
        type: "initial",
        status: "processing",
        message: "Gathering initial expert opinions",
        timestamp: new Date().toISOString(),
        phase: 1,
        iteration: 0,
      },
    ]);

    const initialResponses = await Promise.all(
      experts.map((expert) => 
        getExpertInitialResponse(
          expert,
          query,
          options.files || [],
          costTracking,
          {
            teamId,
            functionId: "genesis/initialResponse",
            sessionId,
          }
        )
      )
    );

    const initialDiscussions = initialResponses.map((response, index) => ({
      expertId: experts[index].id,
      model: experts[index].model,
      phase: 1,
      iteration: 0,
      response: response.response,
      timestamp: Date.now(),
    }));

    await state.addDiscussion(initialDiscussions);
    
    await state.addActivity([
      {
        type: "initial",
        status: "complete",
        message: "Initial expert responses collected",
        timestamp: new Date().toISOString(),
        phase: 1,
        iteration: 0,
      },
    ]);

    // Phase 2 & 3: Cross-validation rounds with convergence detection
    let iteration = 1;
    let hasConverged = false;

    while (iteration <= maxIterations && !hasConverged) {
      logger.info(`[Genesis] Iteration ${iteration}: Cross-validation round`);
      await state.setPhase(2);
      await state.setIteration(iteration);

      await state.addActivity([
        {
          type: "cross_validation",
          status: "processing",
          message: `Starting cross-validation round ${iteration}`,
          timestamp: new Date().toISOString(),
          phase: 2,
          iteration,
        },
      ]);

      // Each expert reviews all other responses and provides counter-points
      const validationPromises = experts.map((expert) =>
        getExpertValidationResponse(
          expert,
          query,
          initialDiscussions,
          costTracking,
          {
            teamId,
            functionId: "genesis/crossValidation",
            sessionId,
          },
          iteration
        )
      );

      const validationResponses = await Promise.all(validationPromises);
      const validationDiscussions = validationResponses.map((response, index) => ({
        expertId: experts[index].id,
        model: experts[index].model,
        phase: 2,
        iteration,
        response: response.response,
        timestamp: Date.now(),
      }));

      await state.addDiscussion(validationDiscussions);

      // Check for convergence
      const convergenceScore = calculateConvergenceScore(initialDiscussions, validationDiscussions);
      await state.setConvergenceScore(convergenceScore);

      hasConverged = state.hasReachedConsensus(convergenceThreshold);
      logger.info(`[Genesis] Convergence score: ${convergenceScore}, threshold: ${convergenceThreshold}, reached: ${hasConverged}`);

      await state.addActivity([
        {
          type: "convergence",
          status: "processing",
          message: `Convergence check: ${convergenceScore.toFixed(2)} (threshold: ${convergenceThreshold})`,
          timestamp: new Date().toISOString(),
          phase: 2,
          iteration,
        },
      ]);

      if (hasConverged) {
        await state.addActivity([
          {
            type: "convergence",
            status: "complete",
            message: `Consensus reached after ${iteration} iterations`,
            timestamp: new Date().toISOString(),
            phase: 2,
            iteration,
          },
        ]);
      }

      iteration++;
    }

    // Phase 4: Final summary generation
    logger.info("[Genesis] Phase 4: Final summary generation");
    await state.setPhase(4);

    await state.addActivity([
      {
        type: "final",
        status: "processing",
        message: "Generating final unified action plan",
        timestamp: new Date().toISOString(),
        phase: 4,
      },
    ]);

    const finalSummary = await generateFinalSummary(
      query,
      state.getDiscussionHistory(),
      costTracking,
      {
        teamId,
        functionId: "genesis/finalSummary",
        sessionId,
      }
    );

    await state.addActivity([
      {
        type: "final",
        status: "complete",
        message: "Final plan generated",
        timestamp: new Date().toISOString(),
        phase: 4,
      },
    ]);

    // Prepare final response
    const expertVotes: Record<string, "agree" | "disagree" | "abstain"> = {};
    state.getExpertVotes().forEach((vote, expertId) => {
      expertVotes[expertId] = vote;
    });

    const confidenceScore = state.getConvergenceScore();

    await updateGenesis(sessionId, {
      status: "completed",
      finalPlan: finalSummary,
      confidenceScore,
    });

    const timeTaken = (Date.now() - startTime) / 1000;
    logger.info("[Genesis] Orchestration completed", {
      iterations: Math.min(iteration - 1, maxIterations),
      converged: hasConverged,
      confidenceScore,
      timeTaken,
    });

    return {
      success: true,
      data: {
        discussion_history: state.getDiscussionHistory(),
        final_plan: finalSummary,
        expert_votes: expertVotes,
        confidence_score: confidenceScore,
      },
    };

  } catch (error: any) {
    logger.error("Genesis orchestration error", { error });
    await updateGenesis(sessionId, {
      status: "failed",
      error: error.message,
    });
    throw error;
  }
}

async function getExpertInitialResponse(
  expert: { id: string; model: string; role: string },
  query: string,
  files: Array<{ name: string; content: string; type: string }>,
  costTracking: CostTracking,
  metadata: { teamId: string; functionId?: string; sessionId?: string },
): Promise<{ response: string }> {
  const filesContext = files.length > 0 
    ? `\n\nAdditional context:\n${files.map(f => `File: ${f.name}\n${f.content}`).join("\n\n")}`
    : "";

  const { extract } = await generateCompletions({
    logger: _logger.child({
      method: "getExpertInitialResponse",
      expertId: expert.id,
    }),
    options: {
      systemPrompt: `You are ${expert.role}. Provide your expert analysis and recommendations for the given question or problem.`,
      schema: {
        type: "object",
        properties: {
          analysis: {
            type: "string",
            description: "Your detailed analysis and recommendations",
          },
        },
        required: ["analysis"],
      },
      prompt: `Please analyze this question/problem: "${query}"${filesContext}\n\nProvide your expert analysis and recommendations.`,
    },
    model: getModel(expert.model),
    costTrackingOptions: {
      costTracking,
      metadata: {
        module: "genesis",
        method: "getExpertInitialResponse",
      },
    },
    metadata: {
      ...metadata,
      functionId: metadata.functionId ? `${metadata.functionId}/${expert.id}` : `initialResponse/${expert.id}`,
    },
  });

  return { response: extract.analysis };
}

async function getExpertValidationResponse(
  expert: { id: string; model: string; role: string },
  query: string,
  allResponses: any[],
  costTracking: CostTracking,
  metadata: { teamId: string; functionId?: string; sessionId?: string },
  iteration: number,
): Promise<{ response: string }> {
  const otherResponses = allResponses.filter(r => r.expertId !== expert.id);
  const responsesContext = otherResponses.map(r => 
    `${r.model}: ${r.response.substring(0, 500)}${r.response.length > 500 ? "..." : ""}`
  ).join("\n\n");

  const { extract } = await generateCompletions({
    logger: _logger.child({
      method: "getExpertValidationResponse",
      expertId: expert.id,
      iteration,
    }),
    options: {
      systemPrompt: `You are ${expert.role}. Review the other experts' responses and provide counter-points or validation. Consider different perspectives and identify areas of agreement/disagreement.`,
      schema: {
        type: "object",
        properties: {
          validation: {
            type: "string",
            description: "Your validation analysis and counter-points",
          },
        },
        required: ["validation"],
      },
      prompt: `Original question: "${query}"\n\nOther experts' responses:\n${responsesContext}\n\nReview these responses and provide your validation, counter-points, or areas of agreement/disagreement.`,
    },
    model: getModel(expert.model),
    costTrackingOptions: {
      costTracking,
      metadata: {
        module: "genesis",
        method: "getExpertValidationResponse",
      },
    },
    metadata: {
      ...metadata,
      functionId: metadata.functionId ? `${metadata.functionId}/${expert.id}` : `validation/${expert.id}`,
    },
  });

  return { response: extract.validation };
}

function calculateConvergenceScore(
  previousDiscussions: any[],
  currentDiscussions: any[],
): number {
  // Simple similarity score based on response overlap
  // This is a placeholder - in production, use more sophisticated NLP similarity
  const prevTexts = previousDiscussions.map(d => d.response).join(" ").toLowerCase();
  const currTexts = currentDiscussions.map(d => d.response).join(" ").toLowerCase();
  
  // Calculate Jaccard similarity between word sets
  const prevWords = new Set(prevTexts.split(/\s+/));
  const currWords = new Set(currTexts.split(/\s+/));
  
  const intersection = new Set([...prevWords].filter(w => currWords.has(w)));
  const union = new Set([...prevWords, ...currWords]);
  
  return intersection.size / union.size;
}

async function generateFinalSummary(
  query: string,
  discussionHistory: any[],
  costTracking: CostTracking,
  metadata: { teamId: string; functionId?: string; sessionId?: string },
): Promise<string> {
  const discussionContext = discussionHistory
    .map(d => `${d.model} (Phase ${d.phase}, Iteration ${d.iteration}): ${d.response}`)
    .join("\n\n");

  const { extract } = await generateCompletions({
    logger: _logger.child({
      method: "generateFinalSummary",
    }),
    options: {
      systemPrompt: "You are a master facilitator who synthesizes expert discussions into a unified action plan. Analyze all perspectives and create a comprehensive, actionable plan.",
      schema: {
        type: "object",
        properties: {
          finalPlan: {
            type: "string",
            description: "The unified action plan based on expert consensus",
          },
        },
        required: ["finalPlan"],
      },
      prompt: `Based on the following expert discussion, create a comprehensive, unified action plan:\n\nOriginal question: "${query}"\n\nExpert discussion:\n${discussionContext}\n\nProvide a detailed, actionable plan that incorporates insights from all experts.`,
    },
    model: getModel("gpt-4o"),
    costTrackingOptions: {
      costTracking,
      metadata: {
        module: "genesis",
        method: "generateFinalSummary",
      },
    },
    metadata: {
      ...metadata,
      functionId: metadata.functionId || "finalSummary",
    },
  });

  return extract.finalPlan;
}