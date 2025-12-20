import { Logger } from "winston";
import { updateGenesis } from "./genesis-redis";

export interface GenesisDiscussion {
  expertId: string;
  model: string;
  phase: number;
  iteration: number;
  response: string;
  timestamp: number;
  vote?: "agree" | "disagree" | "abstain";
}

export interface GenesisActivity {
  type: "initial" | "cross_validation" | "convergence" | "final";
  status: "processing" | "complete" | "error";
  message: string;
  timestamp: string;
  expertId?: string;
  phase: number;
  iteration: number;
}

export interface GenesisExpert {
  id: string;
  model: string;
  role: string;
  confidence: number;
}

export class GenesisStateManager {
  private discussionHistory: GenesisDiscussion[] = [];
  private activities: GenesisActivity[] = [];
  private currentPhase: number = 1;
  private currentIteration: number = 0;
  private expertVotes: Map<string, "agree" | "disagree" | "abstain"> = new Map();
  private convergenceScore: number = 0;

  constructor(
    private readonly sessionId: string,
    private readonly teamId: string,
    private readonly logger: Logger,
    private readonly experts: GenesisExpert[],
  ) {}

  async addDiscussion(discussions: GenesisDiscussion[]): Promise<void> {
    this.discussionHistory.push(...discussions);
    await updateGenesis(this.sessionId, {
      discussionHistory: discussions,
    });
  }

  async addActivity(activities: GenesisActivity[]): Promise<void> {
    this.activities.push(...activities);
    await updateGenesis(this.sessionId, {
      activities: activities,
    });
  }

  async setPhase(phase: number): Promise<void> {
    this.currentPhase = phase;
    await updateGenesis(this.sessionId, {
      currentPhase: phase,
    });
  }

  async setIteration(iteration: number): Promise<void> {
    this.currentIteration = iteration;
    await updateGenesis(this.sessionId, {
      currentIteration: iteration,
    });
  }

  async setConvergenceScore(score: number): Promise<void> {
    this.convergenceScore = score;
    await updateGenesis(this.sessionId, {
      convergenceScore: score,
    });
  }

  async setExpertVote(expertId: string, vote: "agree" | "disagree" | "abstain"): Promise<void> {
    this.expertVotes.set(expertId, vote);
    await updateGenesis(this.sessionId, {
      expertVotes: Array.from(this.expertVotes.entries()),
    });
  }

  getDiscussionHistory(): GenesisDiscussion[] {
    return this.discussionHistory;
  }

  getActivities(): GenesisActivity[] {
    return this.activities;
  }

  getCurrentPhase(): number {
    return this.currentPhase;
  }

  getCurrentIteration(): number {
    return this.currentIteration;
  }

  getExpertVotes(): Map<string, "agree" | "disagree" | "abstain"> {
    return this.expertVotes;
  }

  getConvergenceScore(): number {
    return this.convergenceScore;
  }

  getExperts(): GenesisExpert[] {
    return this.experts;
  }

  hasReachedConsensus(threshold: number): boolean {
    return this.convergenceScore >= threshold;
  }

  getRecentDiscussion(round: number, iteration: number): GenesisDiscussion[] {
    return this.discussionHistory.filter(
      (d) => d.phase === round && d.iteration === iteration
    );
  }
}