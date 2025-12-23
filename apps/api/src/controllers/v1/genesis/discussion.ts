import { Request, Response } from "express";
import { ErrorResponse, RequestWithAuth } from "../types";
import { GenesisPersistence } from "../../../lib/genesis";
import * as Sentry from "@sentry/node";

interface CreateDiscussionRequest {
  user_query: string;
}

interface CreateDiscussionResponse extends ErrorResponse {
  success: boolean;
  discussion_id?: string;
}

interface GetDiscussionResponse extends ErrorResponse {
  discussion?: any;
  success?: boolean;
}

interface ListDiscussionsResponse extends ErrorResponse {
  discussions?: any[];
  success?: boolean;
}

interface AddExpertResponseRequest {
  model: string;
  response: string;
  round: number;
}

interface AddExpertResponseResponse extends ErrorResponse {
  success: boolean;
}

interface SaveFinalPlanRequest {
  plan_content: string;
  confidence_score: number;
}

interface SaveFinalPlanResponse extends ErrorResponse {
  success: boolean;
}

interface ExportDatasetResponse extends ErrorResponse {
  success: boolean;
  export_path?: string;
}

interface DiscussionStatsResponse extends ErrorResponse {
  success: boolean;
  stats?: any;
}

/**
 * Create a new discussion
 */
export async function createDiscussionController(
  req: RequestWithAuth<{}, CreateDiscussionResponse, CreateDiscussionRequest>,
  res: Response<CreateDiscussionResponse>,
) {
  try {
    const { user_query } = req.body;
    
    if (!user_query || typeof user_query !== 'string') {
      return res.status(400).json({
        success: false,
        error: "user_query is required and must be a string",
      });
    }

    const persistence = new GenesisPersistence(req.logger);
    await persistence.initialize();

    const discussionId = await persistence.createDiscussion(user_query);

    req.logger.info("Created discussion", { discussionId: discussionId });

    return res.status(200).json({
      success: true,
      discussion_id: discussionId,
    });
  } catch (error) {
    req.logger.error("Error creating discussion", { error });
    Sentry.captureException(error);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}

/**
 * Get a discussion by ID
 */
export async function getDiscussionController(
  req: RequestWithAuth<{ discussion_id: string }, GetDiscussionResponse>,
  res: Response<GetDiscussionResponse>,
) {
  try {
    const { discussion_id } = req.params;

    const persistence = new GenesisPersistence(req.logger);
    await persistence.initialize();

    const discussion = await persistence.getDiscussion(discussion_id);

    if (!discussion) {
      return res.status(404).json({
        success: false,
        error: "Discussion not found",
      });
    }

    res.status(200).json({
      success: true,
      discussion,
    });
  } catch (error) {
    req.logger.error("Error getting discussion", { discussion_id: req.params.discussion_id, error });
    Sentry.captureException(error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}

/**
 * List all discussions with optional pagination
 */
export async function listDiscussionsController(
  req: RequestWithAuth<{}, ListDiscussionsResponse>,
  res: Response<ListDiscussionsResponse>,
) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
    const offset = req.query.offset ? parseInt(req.query.offset as string) : undefined;

    const persistence = new GenesisPersistence(req.logger);
    await persistence.initialize();

    const discussions = await persistence.listDiscussions(limit, offset);

    res.status(200).json({
      success: true,
      discussions,
    });
  } catch (error) {
    req.logger.error("Error listing discussions", { error });
    Sentry.captureException(error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}

/**
 * Add an expert response to a discussion
 */
export async function addExpertResponseController(
  req: RequestWithAuth<{ discussion_id: string }, AddExpertResponseResponse>,
  res: Response<AddExpertResponseResponse>,
) {
  try {
    const { discussion_id } = req.params;
    const { model, response, round } = req.body;

    if (!model || !response || round === undefined) {
      return res.status(400).json({
        success: false,
        error: "model, response, and round are required",
      });
    }

    const persistence = new GenesisPersistence(req.logger);
    await persistence.initialize();

    await persistence.addExpertResponse(discussion_id, model, response, round);

    req.logger.info("Added expert response", { discussion_id, model, round });

    res.status(200).json({
      success: true,
    });
  } catch (error) {
    req.logger.error("Error adding expert response", { 
      discussion_id: req.params.discussion_id, 
      error 
    });
    Sentry.captureException(error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}

/**
 * Save the final plan for a discussion
 */
export async function saveFinalPlanController(
  req: RequestWithAuth<{ discussion_id: string }, SaveFinalPlanResponse>,
  res: Response<SaveFinalPlanResponse>,
) {
  try {
    const { discussion_id } = req.params;
    const { plan_content, confidence_score } = req.body;

    if (!plan_content || confidence_score === undefined) {
      return res.status(400).json({
        success: false,
        error: "plan_content and confidence_score are required",
      });
    }

    const persistence = new GenesisPersistence(req.logger);
    await persistence.initialize();

    await persistence.saveFinalPlan(discussion_id, plan_content, confidence_score);

    req.logger.info("Saved final plan", { discussion_id, confidence_score });

    res.status(200).json({
      success: true,
    });
  } catch (error) {
    req.logger.error("Error saving final plan", { 
      discussion_id: req.params.discussion_id, 
      error 
    });
    Sentry.captureException(error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}

/**
 * Export training dataset
 */
export async function exportTrainingDatasetController(
  req: RequestWithAuth<{}, ExportDatasetResponse>,
  res: Response<ExportDatasetResponse>,
) {
  try {
    const persistence = new GenesisPersistence(req.logger);
    await persistence.initialize();

    const exportPath = await persistence.exportTrainingDataset();

    req.logger.info("Exported training dataset", { exportPath });

    res.status(200).json({
      success: true,
      export_path: exportPath,
    });
  } catch (error) {
    req.logger.error("Error exporting training dataset", { error });
    Sentry.captureException(error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}

/**
 * Get discussion statistics
 */
export async function getDiscussionStatsController(
  req: RequestWithAuth<{}, DiscussionStatsResponse>,
  res: Response<DiscussionStatsResponse>,
) {
  try {
    const persistence = new GenesisPersistence(req.logger);
    await persistence.initialize();

    const stats = await persistence.getDiscussionStats();

    res.status(200).json({
      success: true,
      stats,
    });
  } catch (error) {
    req.logger.error("Error getting discussion stats", { error });
    Sentry.captureException(error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}

/**
 * Query discussions by user query pattern
 */
export async function queryByUserQueryController(
  req: RequestWithAuth<{}, ListDiscussionsResponse>,
  res: Response<ListDiscussionsResponse>,
) {
  try {
    const { q } = req.query;
    
    if (!q || typeof q !== 'string') {
      return res.status(400).json({
        success: false,
        error: "Query parameter 'q' is required",
      });
    }

    const persistence = new GenesisPersistence(req.logger);
    await persistence.initialize();

    const discussions = await persistence.queryByUserQuery(q);

    res.status(200).json({
      success: true,
      discussions,
    });
  } catch (error) {
    req.logger.error("Error querying discussions", { error });
    Sentry.captureException(error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}

/**
 * Query discussions by model
 */
export async function queryByModelController(
  req: RequestWithAuth<{}, ListDiscussionsResponse>,
  res: Response<ListDiscussionsResponse>,
) {
  try {
    const { model } = req.query;
    
    if (!model || typeof model !== 'string') {
      return res.status(400).json({
        success: false,
        error: "Query parameter 'model' is required",
      });
    }

    const persistence = new GenesisPersistence(req.logger);
    await persistence.initialize();

    const discussions = await persistence.queryByModel(model);

    res.status(200).json({
      success: true,
      discussions,
    });
  } catch (error) {
    req.logger.error("Error querying discussions by model", { error });
    Sentry.captureException(error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}