const { GenesisPersistence } = require('./dist/lib/genesis');
const winston = require('winston');

async function test() {
  const logger = winston.createLogger({
    level: 'info',
    format: winston.format.simple(),
    transports: [new winston.transports.Console()],
  });

  const persistence = new GenesisPersistence(logger);
  await persistence.initialize();

  console.log('✓ Genesis persistence initialized');

  // Create a discussion
  const discussionId = await persistence.createDiscussion('What are the best practices for deploying a Node.js application?');
  console.log('✓ Created discussion:', discussionId);

  // Add expert responses
  await persistence.addExpertResponse(discussionId, 'gpt-4', 'Use a cloud provider like AWS or GCP for hosting...', 1);
  await persistence.addExpertResponse(discussionId, 'claude-3-sonnet', 'Consider using Docker containers...', 2);
  console.log('✓ Added expert responses');

  // Save final plan
  await persistence.saveFinalPlan(discussionId, 'Use Docker with Kubernetes on AWS with proper CI/CD', 0.95);
  console.log('✓ Saved final plan');

  // Retrieve and display discussion
  const discussion = await persistence.getDiscussion(discussionId);
  console.log('\n✓ Retrieved discussion:');
  console.log('- Query:', discussion.user_query);
  console.log('- Status:', discussion.status);
  console.log('- Expert rounds:', discussion.expert_rounds.length);
  console.log('- Final plan:', discussion.final_plan.plan_content);

  // Export training dataset
  const exportPath = await persistence.exportTrainingDataset();
  console.log('✓ Exported training dataset to:', exportPath);

  // Show statistics
  const stats = await persistence.getDiscussionStats();
  console.log('\n✓ Statistics:');
  console.log('- Total discussions:', stats.totalDiscussions);
  console.log('- Completed discussions:', stats.completedDiscussions);
  console.log('- Active discussions:', stats.activeDiscussions);
  console.log('- Models used:', stats.modelsUsed);

  console.log('\n✅ All Genesis tests passed!');
}

test().catch(console.error);