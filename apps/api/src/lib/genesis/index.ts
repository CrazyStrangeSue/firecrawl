import { promises as fs } from 'fs';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Logger } from 'winston';

export interface Discussion {
  discussion_id: string;
  user_query: string;
  expert_rounds: ExpertRound[];
  final_plan?: FinalPlan;
  created_at: Date;
  status: 'active' | 'completed';
}

export interface ExpertRound {
  model: string;
  response: string;
  timestamp: Date;
  round: number;
}

export interface FinalPlan {
  plan_content: string;
  confidence_score: number;
  timestamp: Date;
}

export interface TrainingDatasetEntry {
  user_query: string;
  expert_responses: Array<{
    model: string;
    response: string;
    round: number;
  }>;
  final_decision: {
    plan_content: string;
    confidence_score: number;
  };
  outcome?: string;
}

export class GenesisPersistence {
  private dataDir: string;
  private discussionsDir: string;
  private trainingDatasetDir: string;

  constructor(private logger: Logger) {
    this.dataDir = join(process.cwd(), 'data');
    this.discussionsDir = join(this.dataDir, 'discussions');
    this.trainingDatasetDir = join(this.dataDir, 'training_dataset');
  }

  async initialize(): Promise<void> {
    await fs.mkdir(this.discussionsDir, { recursive: true });
    await fs.mkdir(this.trainingDatasetDir, { recursive: true });
    this.logger.info('Genesis persistence layer initialized', {
      discussionsDir: this.discussionsDir,
      trainingDatasetDir: this.trainingDatasetDir,
    });
  }

  async createDiscussion(userQuery: string): Promise<string> {
    const discussionId = uuidv4();
    const discussion: Discussion = {
      discussion_id: discussionId,
      user_query: userQuery,
      expert_rounds: [],
      created_at: new Date(),
      status: 'active',
    };

    const filePath = join(this.discussionsDir, `${discussionId}.json`);
    await fs.writeFile(filePath, JSON.stringify(discussion, null, 2));
    
    this.logger.info('Created new discussion', { discussionId });
    return discussionId;
  }

  async addExpertResponse(
    discussionId: string,
    model: string,
    response: string,
    round: number
  ): Promise<void> {
    const discussion = await this.getDiscussion(discussionId);
    
    if (!discussion) {
      throw new Error(`Discussion ${discussionId} not found`);
    }

    const expertRound: ExpertRound = {
      model,
      response,
      timestamp: new Date(),
      round,
    };

    discussion.expert_rounds.push(expertRound);
    await this.saveDiscussion(discussion);

    this.logger.info('Added expert response', { discussionId, model, round });
  }

  async saveFinalPlan(
    discussionId: string,
    planContent: string,
    confidenceScore: number
  ): Promise<void> {
    const discussion = await this.getDiscussion(discussionId);
    
    if (!discussion) {
      throw new Error(`Discussion ${discussionId} not found`);
    }

    discussion.final_plan = {
      plan_content: planContent,
      confidence_score: confidenceScore,
      timestamp: new Date(),
    };
    discussion.status = 'completed';
    
    await this.saveDiscussion(discussion);

    this.logger.info('Saved final plan', { discussionId, confidenceScore });
  }

  async getDiscussion(discussionId: string): Promise<Discussion | null> {
    try {
      const filePath = join(this.discussionsDir, `${discussionId}.json`);
      const data = await fs.readFile(filePath, 'utf-8');
      const discussion = JSON.parse(data);
      
      // Convert date strings back to Date objects
      discussion.created_at = new Date(discussion.created_at);
      discussion.expert_rounds.forEach((round: ExpertRound) => {
        round.timestamp = new Date(round.timestamp);
      });
      if (discussion.final_plan) {
        discussion.final_plan.timestamp = new Date(discussion.final_plan.timestamp);
      }

      return discussion;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        this.logger.warn('Discussion not found', { discussionId });
        return null;
      }
      this.logger.error('Error reading discussion', { discussionId, error });
      throw error;
    }
  }

  async listDiscussions(limit?: number, offset?: number): Promise<Discussion[]> {
    try {
      const files = await fs.readdir(this.discussionsDir);
      const discussionFiles = files.filter((file) => file.endsWith('.json'));
      
      let discussions: Discussion[] = [];
      for (const file of discussionFiles) {
        const discussionId = file.replace('.json', '');
        const discussion = await this.getDiscussion(discussionId);
        if (discussion) {
          discussions.push(discussion);
        }
      }

      // Sort by creation date (newest first)
      discussions.sort((a, b) => 
        b.created_at.getTime() - a.created_at.getTime()
      );

      // Apply pagination
      if (offset !== undefined && limit !== undefined) {
        discussions = discussions.slice(offset, offset + limit);
      } else if (limit !== undefined) {
        discussions = discussions.slice(0, limit);
      }

      return discussions;
    } catch (error) {
      this.logger.error('Error listing discussions', { error });
      return [];
    }
  }

  async exportTrainingDataset(): Promise<string> {
    const discussions = await this.listDiscussions();
    const trainingData: TrainingDatasetEntry[] = [];

    for (const discussion of discussions) {
      if (discussion.status === 'completed' && discussion.final_plan) {
        trainingData.push({
          user_query: discussion.user_query,
          expert_responses: discussion.expert_rounds.map((round) => ({
            model: round.model,
            response: round.response,
            round: round.round,
          })),
          final_decision: {
            plan_content: discussion.final_plan.plan_content,
            confidence_score: discussion.final_plan.confidence_score,
          },
          outcome: undefined, // Can be populated later
        });
      }
    }

    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `training_dataset_${timestamp}_${Date.now()}.json`;
    const filePath = join(this.trainingDatasetDir, filename);
    
    await fs.writeFile(filePath, JSON.stringify(trainingData, null, 2));

    this.logger.info('Exported training dataset', { 
      filename, 
      entries: trainingData.length 
    });

    return filePath;
  }

  async queryByUserQuery(queryPattern: string): Promise<Discussion[]> {
    const discussions = await this.listDiscussions();
    const regex = new RegExp(queryPattern, 'i');
    
    return discussions.filter((discussion) => 
      regex.test(discussion.user_query)
    );
  }

  async queryByModel(model: string): Promise<Discussion[]> {
    const discussions = await this.listDiscussions();
    
    return discussions.filter((discussion) => 
      discussion.expert_rounds.some((round) => round.model === model)
    );
  }

  private async saveDiscussion(discussion: Discussion): Promise<void> {
    const filePath = join(this.discussionsDir, `${discussion.discussion_id}.json`);
    await fs.writeFile(filePath, JSON.stringify(discussion, null, 2));
  }

  async getDiscussionStats(): Promise<{
    totalDiscussions: number;
    completedDiscussions: number;
    activeDiscussions: number;
    averageRounds: number;
    modelsUsed: string[];
    dateRange?: { earliest: Date; latest: Date };
  }> {
    const discussions = await this.listDiscussions();
    
    const completedDiscussions = discussions.filter((d) => d.status === 'completed');
    const activeDiscussions = discussions.filter((d) => d.status === 'active');
    
    const modelSet = new Set<string>();
    let totalRounds = 0;
    
    for (const discussion of discussions) {
      discussion.expert_rounds.forEach((round) => modelSet.add(round.model));
      totalRounds += discussion.expert_rounds.length;
    }
    
    const averageRounds = discussions.length > 0 ? totalRounds / discussions.length : 0;
    
    let dateRange: { earliest: Date; latest: Date } | undefined;
    if (discussions.length > 0) {
      const sortedDiscussions = [...discussions].sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
      dateRange = {
        earliest: sortedDiscussions[0].created_at,
        latest: sortedDiscussions[sortedDiscussions.length - 1].created_at,
      };
    }
    
    return {
      totalDiscussions: discussions.length,
      completedDiscussions: completedDiscussions.length,
      activeDiscussions: activeDiscussions.length,
      averageRounds,
      modelsUsed: Array.from(modelSet),
      dateRange,
    };
  }
}

export default GenesisPersistence;