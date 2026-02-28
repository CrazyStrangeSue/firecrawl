import { ExpertPromptSystem } from '../expert-prompt-system';

describe('5-Expert Discussion Workflow E2E', () => {
  let promptSystem: ExpertPromptSystem;

  beforeAll(async () => {
    promptSystem = new ExpertPromptSystem();
    await promptSystem.loadConfig();
  });

  describe('Full Expert Discussion Workflow', () => {
    it('should orchestrate a complete 5-expert discussion', async () => {
      // Setup problem statement
      const problemStatement = 'How should we design a scalable e-commerce platform for a growing startup?';
      const context = 'The startup expects 1000x growth over 2 years, has limited engineering resources, and needs to handle both web and mobile traffic efficiently.';

      // Step 1: Initial expert responses
      const expertKeys = ['gemini', 'gpt4o', 'grok', 'deepseek', 'claude'];
      const initialResponses: Record<string, string> = {};

      // Generate initial problem prompts for each expert
      for (const expertKey of expertKeys) {
        const prompt = promptSystem.generateInitialProblemPrompt(expertKey, {
          problem_statement: problemStatement,
          context: context
        });
        
        // Simulate expert response (in real implementation, this would call the actual LLM)
        const expertInfo = promptSystem.getExpert(expertKey);
        initialResponses[expertKey] = simulateExpertResponse(expertInfo, prompt);
      }

      // Step 2: Cross-validation round - each expert responds to others
      const crossValidationResults: Record<string, string> = {};
      
      for (const expertKey of expertKeys) {
        for (const otherExpertKey of expertKeys) {
          if (expertKey !== otherExpertKey) {
            const otherExpertInfo = promptSystem.getExpert(otherExpertKey);
            const prompt = promptSystem.generateCrossValidationPrompt(expertKey, {
              previous_expert_name: otherExpertInfo.name,
              previous_persona: otherExpertInfo.persona,
              previous_analysis: initialResponses[otherExpertKey].substring(0, 200) + '...'
            });
            
            const response = simulateExpertResponse(otherExpertInfo, prompt);
            crossValidationResults[`${expertKey}_validates_${otherExpertKey}`] = response;
          }
        }
      }

      // Step 3: Iteration toward convergence
      const convergenceInput = {
        current_solution: synthesizeCurrentSolution(initialResponses),
        expert_summaries: summarizeExpertViews(initialResponses)
      };

      const convergenceResponses: Record<string, string> = {};
      for (const expertKey of expertKeys) {
        const prompt = promptSystem.generateIterationConvergencePrompt(expertKey, convergenceInput);
        const expertInfo = promptSystem.getExpert(expertKey);
        convergenceResponses[expertKey] = simulateExpertResponse(expertInfo, prompt);
      }

      // Step 4: Generate consensus summary
      const consensusInput = {
        discussion_transcript: buildDiscussionTranscript(initialResponses, crossValidationResults),
        expert_contributions: summarizeExpertContributions(initialResponses),
        convergence_points: extractConvergencePoints(convergenceResponses),
        remaining_disagreements: extractRemainingDisagreements(convergenceResponses),
        final_recommendation: synthesizeFinalRecommendation(convergenceResponses)
      };

      const consensusSummary = promptSystem.generateConsensusSummaryPrompt(consensusInput);

      // Validate the complete workflow
      expect(Object.keys(initialResponses)).toHaveLength(5);
      expect(Object.keys(crossValidationResults)).toHaveLength(20); // 5 experts × 4 others each
      expect(Object.keys(convergenceResponses)).toHaveLength(5);
      expect(consensusSummary).toContain('CONSENSUS SUMMARY');

      // Verify expert personas are reflected in responses
      expect(initialResponses.gemini).toContain('integration'); // Gemini focuses on integration
      expect(initialResponses.gpt4o).toContain('validation'); // GPT-4o focuses on validation
      expect(initialResponses.grok).toContain('practical'); // Grok focuses on practical
      expect(initialResponses.deepseek).toContain('analysis'); // DeepSeek focuses on analysis
      expect(initialResponses.claude).toContain('ethical'); // Claude focuses on ethics

      // Verify discussion structure
      for (const response of Object.values(initialResponses)) {
        expect(response).toContain('initial analysis');
        expect(response).toContain('challenges and opportunities');
        expect(response).toContain('potential approaches');
      }

      // Verify cross-validation structure
      for (const response of Object.values(crossValidationResults)) {
        expect(response).toMatch(/AGREEMENTS|DISAGREEMENTS|ADDITIONS|CHALLENGES|ALTERNATIVE/);
      }

      // Verify convergence guidelines are followed
      for (const response of Object.values(convergenceResponses)) {
        expect(response).toMatch(/SOLUTION QUALITY|UNRESOLVED ISSUES|FINAL CONTRIBUTIONS/);
      }

      // Verify consensus summary structure
      expect(consensusSummary).toContain('EXECUTIVE SUMMARY');
      expect(consensusSummary).toContain('EXPERT ANALYSIS OVERVIEW');
      expect(consensusSummary).toContain('ETHICAL CONSIDERATIONS');
      expect(consensusSummary).toContain('NEXT STEPS');
    });
  });

  describe('Expert Persona Differentiation', () => {
    it('should maintain distinct expert personalities throughout discussion', () => {
      const problemStatement = 'How to implement real-time collaboration features?';
      
      const responses: Record<string, string> = {};
      for (const expertKey of ['gemini', 'gpt4o', 'grok', 'deepseek', 'claude']) {
        const prompt = promptSystem.generateInitialProblemPrompt(expertKey, {
          problem_statement: problemStatement,
          context: 'Team collaboration tool for remote work'
        });
        
        const expertInfo = promptSystem.getExpert(expertKey);
        responses[expertKey] = simulateExpertResponse(expertInfo, prompt);
      }

      // Gemini should focus on broad knowledge integration
      expect(responses.gemini).toMatch(/real-time|collaboration|integration|synerg/i);

      // GPT-4o should focus on rigorous validation
      expect(responses.gpt4o).toMatch(/validation|rigor|logical|consistency|error/i);

      // Grok should focus on practical implementation
      expect(responses.grok).toMatch(/practical|implementation|feasible|resource|challeng/i);

      // DeepSeek should focus on deep analysis
      expect(responses.deepseek).toMatch(/analysis|deep|thorough|systematic|implication/i);

      // Claude should focus on ethical considerations
      expect(responses.claude).toMatch(/ethical|privacy|security|accessible|responsible/i);
    });
  });

  describe('Cross-Expert Validation', () => {
    it('should facilitate meaningful cross-validation between experts', () => {
      const initialAnalysis = 'I recommend using microservices architecture with React frontend and Node.js backend for optimal scalability.';
      
      const validationPrompts: Record<string, string> = {};
      for (const expertKey of ['gpt4o', 'grok', 'deepseek', 'claude']) {
        validationPrompts[expertKey] = promptSystem.generateCrossValidationPrompt(expertKey, {
          previous_expert_name: 'Gemini',
          previous_persona: 'Broad Knowledge Integrator',
          previous_analysis: initialAnalysis
        });
      }

      // All validation prompts should include key sections
      for (const prompt of Object.values(validationPrompts)) {
        expect(prompt).toContain('CROSS-VALIDATION REQUEST');
        expect(prompt).toContain('AGREEMENTS');
        expect(prompt).toContain('DISAGREEMENTS');
        expect(prompt).toContain('ADDITIONS');
        expect(prompt).toContain('CHALLENGES');
        expect(prompt).toContain('ALTERNATIVE');
        expect(prompt).toContain('REBUTTAL RULES');
      }

      // Each expert's validation prompt should reference their unique perspective
      expect(validationPrompts.gpt4o).toContain('Rigorous Validator');
      expect(validationPrompts.grok).toContain('Practical Implementer');
      expect(validationPrompts.deepseek).toContain('Deep Reasoner');
      expect(validationPrompts.claude).toContain('Ethical Guardrail');
    });
  });

  describe('Convergence and Consensus', () => {
    it('should guide experts toward convergence on solutions', () => {
      const expertSummaries = `
        Gemini: Recommends microservices with containerization for integration flexibility.
        GPT-4o: Validates architectural consistency and recommends API-first design.
        Grok: Suggests practical MVP approach with gradual migration to microservices.
        DeepSeek: Proposes layered architecture with detailed analysis of scaling challenges.
        Claude: Emphasizes data privacy and accessibility considerations in design.
      `;

      const currentSolution = 'Containerized microservices with API-first design, implementing gradual migration strategy.';
      
      const convergencePrompts: Record<string, string> = {};
      for (const expertKey of ['gemini', 'gpt4o', 'grok', 'deepseek', 'claude']) {
        convergencePrompts[expertKey] = promptSystem.generateIterationConvergencePrompt(expertKey, {
          current_solution: currentSolution,
          expert_summaries: expertSummaries
        });
      }

      // All convergence prompts should include key evaluation areas
      for (const prompt of Object.values(convergencePrompts)) {
        expect(prompt).toContain('ITERATION & CONVERGENCE');
        expect(prompt).toContain('SOLUTION QUALITY');
        expect(prompt).toContain('UNRESOLVED ISSUES');
        expect(prompt).toContain('FINAL CONTRIBUTIONS');
        expect(prompt).toContain('CONVERGENCE ASSESSMENT');
        expect(prompt).toContain('NEXT STEPS');
        expect(prompt).toContain('CONVERGENCE GUIDELINES');
      }

      // Verify the guidelines encourage building consensus
      for (const prompt of Object.values(convergencePrompts)) {
        expect(prompt).toContain('acknowledge good points');
        expect(prompt).toContain('concrete improvements');
        expect(prompt).toContain('building consensus');
        expect(prompt).toContain('be willing to compromise');
      }
    });
  });

  describe('Clarifying Questions Workflow', () => {
    it('should generate appropriate clarifying questions for each expert', () => {
      const problemStatement = 'How should we approach database design for our analytics platform?';
      const questions = [
        'What type of analytics are you primarily focusing on?',
        'Do you need real-time analytics or batch processing is sufficient?',
        'What is your expected data volume and growth rate?',
        'Do you have specific compliance requirements (GDPR, HIPAA, etc.)?'
      ];

      const questionPrompts: Record<string, string> = {};
      for (const expertKey of ['gemini', 'gpt4o', 'grok', 'deepseek', 'claude']) {
        questionPrompts[expertKey] = promptSystem.generateClarifyingQuestionsPrompt(expertKey, {
          problem_statement: problemStatement,
          questions: questions.map((q, i) => `${i + 1}. ${q}`).join('\n'),
          question_context: 'Need to understand scope and constraints for database architecture decisions.'
        });
      }

      // All clarifying question prompts should have proper structure
      for (const prompt of Object.values(questionPrompts)) {
        expect(prompt).toContain('CLARIFYING QUESTIONS REQUEST');
        expect(prompt).toContain('PRIORITY QUESTIONS');
        expect(prompt).toContain('CONTEXT FOR EACH QUESTION');
        expect(prompt).toContain('WHAT YOU\'RE TRYING TO ACHIEVE');
        expect(prompt).toContain('RESPONSE FORMAT');
        expect(prompt).toContain('number your questions clearly');
      }

      // Each expert should get personalized prompts
      expect(questionPrompts.gemini).toContain('Broad Knowledge Integrator');
      expect(questionPrompts.gpt4o).toContain('Rigorous Validator');
      expect(questionPrompts.grok).toContain('Practical Implementer');
      expect(questionPrompts.deepseek).toContain('Deep Reasoner');
      expect(questionPrompts.claude).toContain('Ethical Guardrail');
    });
  });

  describe('Documentation and Summary', () => {
    it('should generate comprehensive consensus documentation', () => {
      const discussionData = {
        discussion_transcript: `
          Gemini: I see we need a comprehensive solution that integrates various data sources...
          GPT-4o: Let me validate the consistency of this approach...
          Grok: From a practical standpoint, we need to consider implementation complexity...
          DeepSeek: Let me analyze the implications more thoroughly...
          Claude: We must also consider ethical implications and accessibility...
        `,
        expert_contributions: `
          Gemini: Synthesized cross-domain knowledge for holistic approach.
          GPT-4o: Validated logical consistency and identified potential flaws.
          Grok: Evaluated practical feasibility and resource requirements.
          DeepSeek: Provided deep analysis of architectural implications.
          Claude: Ensured ethical considerations and accessibility compliance.
        `,
        convergence_points: `
          1. Agreement on microservices architecture
          2. Consensus on API-first design approach
          3. Alignment on gradual migration strategy
          4. Unified focus on scalability requirements
        `,
        remaining_disagreements: `
          1. Database technology choice (PostgreSQL vs MongoDB)
          2. Migration timeline (6 months vs 12 months)
          3. Team structure for implementation
        `,
        final_recommendation: `
          Implement containerized microservices with API-first design, 
          starting with PostgreSQL for core data, gradually expanding to 
          include specialized databases where needed. Timeline: 12-month 
          phased migration with continuous validation.
        `
      };

      const consensusSummary = promptSystem.generateConsensusSummaryPrompt(discussionData);

      // Verify comprehensive structure
      expect(consensusSummary).toContain('EXECUTIVE SUMMARY');
      expect(consensusSummary).toContain('EXPERT ANALYSIS OVERVIEW');
      expect(consensusSummary).toContain('DECISION PROCESS');
      expect(consensusSummary).toContain('SOLUTION DETAILS');
      expect(consensusSummary).toContain('ETHICAL CONSIDERATIONS');
      expect(consensusSummary).toContain('NEXT STEPS');
      expect(consensusSummary).toContain('APPENDIX: EXPERT VIEWS');

      // Verify content from inputs
      expect(consensusSummary).toContain(discussionData.final_recommendation.substring(0, 50));
      expect(consensusSummary).toContain('API-first design');
      expect(consensusSummary).toContain('containerized microservices');

      // Should reference expert contributions
      expect(consensusSummary).toContain('synthesized');
      expect(consensusSummary).toContain('validated');
      expect(consensusSummary).toContain('practical feasibility');
      expect(consensusSummary).toContain('deep analysis');
      expect(consensusSummary).toContain('ethical');
    });
  });
});

// Helper functions to simulate expert responses
function simulateExpertResponse(expertInfo: any, prompt: string): string {
  const responses: Record<string, string> = {
    gemini: `As ${expertInfo.name}, I see this as an opportunity to integrate insights from distributed systems, user experience design, and business strategy. The broad knowledge approach suggests we should consider how various technologies and methodologies can work together synergistically. I recommend exploring containerization, microservices, and progressive web technologies to create a comprehensive, scalable solution.`,
    
    gpt4o: `As ${expertInfo.name}, I need to validate the logical consistency of proposed solutions. Let me examine the architectural assumptions, data flow patterns, and error handling mechanisms. I recommend implementing rigorous API contracts, comprehensive testing strategies, and robust validation layers to ensure system reliability and maintainability.`,
    
    grok: `As ${expertInfo.name}, let's focus on what we can actually build with our current resources. The practical implementation challenges include: team skill sets, deployment complexity, maintenance overhead, and operational costs. I suggest starting with a Minimum Viable Product approach using proven technologies like Docker and established frameworks, then gradually expanding based on real usage patterns.`,
    
    deepseek: `As ${expertInfo.name}, let me conduct a thorough analysis of the problem space. We need to consider: data modeling implications, transaction processing requirements, caching strategies, load balancing approaches, disaster recovery scenarios, and long-term maintenance considerations. The systematic decomposition reveals we should address authentication, authorization, data consistency, and performance optimization as interconnected concerns.`,
    
    claude: `As ${expertInfo.name}, I want to ensure we address the ethical implications of this solution. Key considerations include: user data privacy and consent management, accessibility compliance (WCAG guidelines), inclusive design principles, security of sensitive information, transparency in algorithmic decisions, and compliance with relevant regulations like GDPR and CCPA. We should also consider the environmental impact of our infrastructure choices and ensure our solution promotes digital equity.`
  };
  
  return responses[expertInfo.model] || 'Default expert response based on the prompt.';
}

function synthesizeCurrentSolution(responses: Record<string, string>): string {
  return 'Containerized microservices architecture with API-first design, progressive migration strategy, and comprehensive validation layers.';
}

function summarizeExpertViews(responses: Record<string, string>): string {
  return Object.entries(responses)
    .map(([key, response]) => `${key}: ${response.substring(0, 100)}...`)
    .join('\n');
}

function buildDiscussionTranscript(initial: Record<string, string>, cross: Record<string, string>): string {
  let transcript = 'INITIAL RESPONSES:\n';
  for (const [expert, response] of Object.entries(initial)) {
    transcript += `${expert}: ${response}\n\n`;
  }
  
  transcript += '\nCROSS-VALIDATION ROUND:\n';
  for (const [key, response] of Object.entries(cross)) {
    transcript += `${key}: ${response.substring(0, 150)}...\n\n`;
  }
  
  return transcript;
}

function summarizeExpertContributions(responses: Record<string, string>): string {
  const contributions: Record<string, string> = {
    gemini: 'Integrated cross-domain insights and identified synergy opportunities',
    gpt4o: 'Validated logical consistency and identified potential flaws',
    grok: 'Evaluated practical feasibility and resource constraints',
    deepseek: 'Conducted thorough analysis of system implications',
    claude: 'Ensured ethical considerations and compliance requirements'
  };
  
  return Object.entries(contributions)
    .map(([expert, contribution]) => `${expert}: ${contribution}`)
    .join('\n');
}

function extractConvergencePoints(responses: Record<string, string>): string {
  return '1. Consensus on microservices architecture\n2. Agreement on progressive migration approach\n3. Alignment on scalability requirements';
}

function extractRemainingDisagreements(responses: Record<string, string>): string {
  return '1. Technology stack choices (framework preferences)\n2. Implementation timeline priorities\n3. Team structure and responsibilities';
}

function synthesizeFinalRecommendation(responses: Record<string, string>): string {
  return 'Implement containerized microservices with API-first design, adopting a phased approach that prioritizes core functionality while maintaining flexibility for future enhancements.';
}