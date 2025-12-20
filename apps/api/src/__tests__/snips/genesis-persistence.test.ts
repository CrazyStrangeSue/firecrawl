import { GenesisPersistence } from '../../../src/lib/genesis';
import * as fs from 'fs/promises';
import { join } from 'path';
import { Logger } from 'winston';

describe('Genesis Persistence Layer', () => {
  let persistence: GenesisPersistence;
  const dataDir = join(process.cwd(), 'data');
  const discussionsDir = join(dataDir, 'discussions');
  const trainingDatasetDir = join(dataDir, 'training_dataset');

  // Mock logger
  const logger: Logger = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    child: jest.fn(() => logger),
  } as any;

  beforeEach(async () => {
    persistence = new GenesisPersistence(logger);
    await persistence.initialize();
    
    // Clean up data directory for each test
    await fs.rm(dataDir, { recursive: true, force: true });
  });

  afterEach(async () => {
    // Clean up test data
    await fs.rm(dataDir, { recursive: true, force: true }).catch(() => {});
  });

  describe('Discussion Creation', () => {
    it('should create a new discussion with UUID', async () => {
      const discussionId = await persistence.createDiscussion('Test user query');

      expect(discussionId).toBeDefined();
      expect(typeof discussionId).toBe('string');
      expect(discussionId.length).toBeGreaterThan(0);

      const discussion = await persistence.getDiscussion(discussionId);
      expect(discussion).toBeDefined();
      expect(discussion?.user_query).toBe('Test user query');
      expect(discussion?.status).toBe('active');
      expect(discussion?.expert_rounds).toEqual([]);
    });
  });

  describe('Expert Response Addition', () => {
    it('should add expert responses to a discussion', async () => {
      const discussionId = await persistence.createDiscussion('What is the best cloud provider?');

      await persistence.addExpertResponse(discussionId, 'claude-3-sonnet', 'AWS is best for...', 1);
      await persistence.addExpertResponse(discussionId, 'gpt-4-turbo', 'Google Cloud is better...', 2);

      const discussion = await persistence.getDiscussion(discussionId);
      expect(discussion?.expert_rounds).toHaveLength(2);

      expect(discussion?.expert_rounds[0]).toMatchObject({
        model: 'claude-3-sonnet',
        response: 'AWS is best for...',
        round: 1,
      });

      expect(discussion?.expert_rounds[1]).toMatchObject({
        model: 'gpt-4-turbo',
        response: 'Google Cloud is better...',
        round: 2,
      });
    });

    it('should throw error when adding response to non-existent discussion', async () => {
      await expect(
        persistence.addExpertResponse('non-existent-id', 'claude-3-sonnet', 'Response', 1)
      ).rejects.toThrow('Discussion non-existent-id not found');
    });
  });

  describe('Final Plan Saving', () => {
    it('should save final plan and mark discussion as completed', async () => {
      const discussionId = await persistence.createDiscussion('How to deploy a React app?');
      
      await persistence.addExpertResponse(discussionId, 'claude-3-sonnet', 'Use Vercel...', 1);
      await persistence.saveFinalPlan(discussionId, 'Use Vercel with CI/CD pipeline', 0.95);

      const discussion = await persistence.getDiscussion(discussionId);
      expect(discussion?.status).toBe('completed');
      expect(discussion?.final_plan).toBeDefined();
      expect(discussion?.final_plan?.plan_content).toBe('Use Vercel with CI/CD pipeline');
      expect(discussion?.final_plan?.confidence_score).toBe(0.95);
    });

    it('should throw error when saving final plan for non-existent discussion', async () => {
      await expect(
        persistence.saveFinalPlan('non-existent-id', 'Plan content', 0.9)
      ).rejects.toThrow('Discussion non-existent-id not found');
    });
  });

  describe('Discussion Retrieval', () => {
    it('should retrieve discussion by ID', async () => {
      const discussionId = await persistence.createDiscussion('Test query');
      await persistence.addExpertResponse(discussionId, 'gpt-4', 'Test response', 1);

      const discussion = await persistence.getDiscussion(discussionId);
      expect(discussion).toBeDefined();
      expect(discussion?.discussion_id).toBe(discussionId);
      expect(discussion?.user_query).toBe('Test query');
    });

    it('should return null for non-existent discussion', async () => {
      const discussion = await persistence.getDiscussion('non-existent-id');
      expect(discussion).toBeNull();
    });
  });

  describe('Discussion Listing', () => {
    it('should list all discussions with pagination', async () => {
      const id1 = await persistence.createDiscussion('Query 1');
      const id2 = await persistence.createDiscussion('Query 2');
      const id3 = await persistence.createDiscussion('Query 3');

      // Add responses to make them more interesting
      await persistence.addExpertResponse(id1, 'claude-3-sonnet', 'Response 1', 1);
      await persistence.saveFinalPlan(id1, 'Final plan 1', 0.9);
      
      await persistence.addExpertResponse(id2, 'gpt-4', 'Response 2', 1);
      await persistence.saveFinalPlan(id2, 'Final plan 2', 0.8);

      const discussions = await persistence.listDiscussions(10);
      expect(discussions).toHaveLength(3);

      // Should be sorted by newest first
      expect(discussions[0].discussion_id).toBe(id3);
      expect(discussions[1].discussion_id).toBe(id2);
    });

    it('should respect pagination parameters', async () => {
      await persistence.createDiscussion('Query 1');
      await persistence.createDiscussion('Query 2');
      await persistence.createDiscussion('Query 3');

      const page1 = await persistence.listDiscussions(2, 0);
      expect(page1).toHaveLength(2);

      const page2 = await persistence.listDiscussions(2, 2);
      expect(page2).toHaveLength(1);
    });
  });

  describe('Training Dataset Export', () => {
    it('should export completed discussions as training dataset', async () => {
      // Create discussions
      const id1 = await persistence.createDiscussion('Cloud deployment question');
      await persistence.addExpertResponse(id1, 'claude-3-sonnet', 'AWS is great', 1);
      await persistence.addExpertResponse(id1, 'gpt-4', 'Google Cloud is better', 2);
      await persistence.saveFinalPlan(id1, 'Use hybrid cloud approach', 0.95);

      const id2 = await persistence.createDiscussion('Frontend framework question');
      await persistence.addExpertResponse(id2, 'gpt-4-turbo', 'React is best', 1);
      await persistence.saveFinalPlan(id2, 'Use React with TypeScript', 0.9);

      // Inactive discussion (should not be exported)
      await persistence.createDiscussion('Database question');

      const exportPath = await persistence.exportTrainingDataset();

      // Verify file was created
      const dataset = JSON.parse(await fs.readFile(exportPath, 'utf-8'));
      expect(dataset).toHaveLength(2);

      expect(dataset[0]).toMatchObject({
        user_query: 'Cloud deployment question',
        expert_responses: expect.arrayContaining([
          expect.objectContaining({ model: 'claude-3-sonnet' }),
          expect.objectContaining({ model: 'gpt-4' }),
        ]),
        final_decision: {
          plan_content: 'Use hybrid cloud approach',
          confidence_score: 0.95,
        },
      });
    });
  });

  describe('Query Interface', () => {
    it('should query discussions by user query pattern', async () => {
      const id1 = await persistence.createDiscussion('How to deploy on AWS?');
      const id2 = await persistence.createDiscussion('Best practices for React?');
      const id3 = await persistence.createDiscussion('AWS Lambda tips');

      // Mark one as completed
      await persistence.addExpertResponse(id1, 'gpt-4', 'Use EC2', 1);
      await persistence.saveFinalPlan(id1, 'Use EC2 instances', 0.9);

      const awsDiscussions = await persistence.queryByUserQuery('AWS');
      expect(awsDiscussions).toHaveLength(2);
      expect(awsDiscussions.map(d => d.discussion_id)).toContain(id1);
      expect(awsDiscussions.map(d => d.discussion_id)).toContain(id3);

      const reactDiscussions = await persistence.queryByUserQuery('React');
      expect(reactDiscussions).toHaveLength(1);
      expect(reactDiscussions[0].discussion_id).toBe(id2);
    });

    it('should query discussions by model', async () => {
      const id1 = await persistence.createDiscussion('Query 1');
      const id2 = await persistence.createDiscussion('Query 2');
      const id3 = await persistence.createDiscussion('Query 3');

      await persistence.addExpertResponse(id1, 'claude-3-sonnet', 'Response 1', 1);
      await persistence.addExpertResponse(id2, 'gpt-4', 'Response 2', 1);
      await persistence.addExpertResponse(id3, 'claude-3-sonnet', 'Response 3', 1);

      const claudeDiscussions = await persistence.queryByModel('claude-3-sonnet');
      expect(claudeDiscussions).toHaveLength(2);
      
      const gptDiscussions = await persistence.queryByModel('gpt-4');
      expect(gptDiscussions).toHaveLength(1);
      expect(gptDiscussions[0].discussion_id).toBe(id2);
    });
  });

  describe('Statistics', () => {
    it('should calculate discussion statistics correctly', async () => {
      // Create test data
      const id1 = await persistence.createDiscussion('Query 1');
      await persistence.addExpertResponse(id1, 'claude-3-sonnet', 'Response 1', 1);
      await persistence.addExpertResponse(id1, 'gpt-4', 'Response 2', 2);
      await persistence.saveFinalPlan(id1, 'Final plan 1', 0.95);

      const id2 = await persistence.createDiscussion('Query 2');
      await persistence.addExpertResponse(id2, 'claude-3-sonnet', 'Response 3', 1);
      // Incomplete discussion

      const id3 = await persistence.createDiscussion('Query 3');
      await persistence.addExpertResponse(id3, 'gpt-4-turbo', 'Response 4', 1);
      await persistence.saveFinalPlan(id3, 'Final plan 3', 0.9);

      const stats = await persistence.getDiscussionStats();

      expect(stats.totalDiscussions).toBe(3);
      expect(stats.completedDiscussions).toBe(2);
      expect(stats.activeDiscussions).toBe(1);
      expect(stats.averageRounds).toBeCloseTo((2 + 1 + 1) / 3);
      expect(stats.modelsUsed).toContain('claude-3-sonnet');
      expect(stats.modelsUsed).toContain('gpt-4');
      expect(stats.modelsUsed).toContain('gpt-4-turbo');
    });
  });

  describe('Persistence and Recovery', () => {
    it('should persist data between reinitialization', async () => {
      // Create and populate data
      const id1 = await persistence.createDiscussion('Persistent query');
      await persistence.addExpertResponse(id1, 'claude-3-sonnet', 'Persistent response', 1);
      await persistence.saveFinalPlan(id1, 'Persistent final plan', 0.95);

      // Create new instance and verify data persists
      const newPersistence = new GenesisPersistence(logger);
      const discussion = await newPersistence.getDiscussion(id1);

      expect(discussion).toBeDefined();
      expect(discussion?.user_query).toBe('Persistent query');
      expect(discussion?.final_plan?.plan_content).toBe('Persistent final plan');
    });

    it('should handle concurrent read/write operations', async () => {
      const discussionId = await persistence.createDiscussion('Concurrent test');
      
      // Run concurrent operations
      const promises = [
        persistence.addExpertResponse(discussionId, 'model1', 'Response 1', 1),
        persistence.addExpertResponse(discussionId, 'model2', 'Response 2', 2),
        persistence.addExpertResponse(discussionId, 'model3', 'Response 3', 3),
      ];

      await Promise.all(promises);

      const discussion = await persistence.getDiscussion(discussionId);
      expect(discussion?.expert_rounds).toHaveLength(3);
    });
  });
});