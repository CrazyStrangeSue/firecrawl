import { Response } from "express";
import { genesisRequestSchema } from "./genesis";
import { ErrorResponse, RequestWithAuth } from "./types";
import * as Sentry from "@sentry/node";
import { getGenesis } from "../../lib/genesis/genesis-redis";

export type GenesisStatus =
  | ErrorResponse
  | {
      success: boolean;
      data: {
        id: string;
        status: "processing" | "completed" | "failed" | "cancelled";
        query: string;
        currentPhase: number;
        currentIteration: number;
        maxIterations: number;
        convergenceThreshold: number;
        discussionHistory: any[];
        activities: any[];
        expertVotes: any[];
        convergenceScore: number;
        finalPlan: string | null;
        confidenceScore: number | null;
        error?: string;
      };
    };

/**
 * Retrieves the status and results of a Genesis orchestration session.
 * @param req - The request object containing the session ID.
 * @param res - The response object to send the session status.
 * @returns A promise that resolves with the current status of the Genesis session.
 */
export async function genesisStatusController(
  req: RequestWithAuth<{}, GenesisStatus, {}>,
  res: Response<GenesisStatus>,
) {
  try {
    const { id } = req.query;

    if (!id || typeof id !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid or missing 'id' parameter",
      });
    }

    const session = await getGenesis(id);

    if (!session) {
      return res.status(404).json({
        success: false,
        error: "Genesis session not found",
      });
    }

    // Check authorization - ensure the user can only access their own team's data
    if (session.teamId !== req.auth.team_id) {
      return res.status(403).json({
        success: false,
        error: "You don't have permission to access this Genesis session",
      });
    }

    return res.status(200).json({
      success: true,
      data: session,
    });
  } catch (error) {
    Sentry.captureException(error);
    return res.status(500).json({
      success: false,
      error: "Failed to retrieve Genesis session status",
    });
  }
}