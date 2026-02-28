import { ExpertPromptSystem } from '../expert-prompt-system';
import fs from 'fs';
import path from 'path';

describe('ExpertPromptSystem', () => {
  let promptSystem: ExpertPromptSystem;

  beforeAll(async () => {
    promptSystem = new ExpertPromptSystem();
    await promptSystem.loadConfig();
  });

  describe('Configuration Loading', () => {
    it('should load configuration successfully', async () => {
      const config = await promptSystem.loadConfig();
      expect(config).toBeDefined();
      expect(config.version).toBe('1.0');
      expect(config.experts).toBeDefined();
      expect(Object.keys(config.experts)).toHaveLength(5);
    });

    it('should validate required expert configurations', () => {
      const experts = promptSystem.getExperts();
      
      const expectedExperts = ['gemini', 'gpt4o', 'grok', 'deepseek', 'claude'];
      expectedExperts.forEach(expertKey => {
        expect(experts[expertKey]).toBeDefined();
        expect(experts[expertKey].name).toBeDefined();
        expect(experts[expertKey].model).toBeDefined();
        expect(experts[expertKey].persona).toBeDefined();
        expect(experts[expertKey].system_role).toBeDefined();
      });
    });

    it('should validate required templates', () => {
      const requiredTemplates = [
        'initial_problem',
        'cross_validation', 
        'iteration_convergence',
        'clarifying_questions',
        'consensus_summary'
      ];

      requiredTemplates.forEach(template => {
        expect(promptSystem.hasTemplate(template)).toBe(true);
      });
    });

    it('should validate configuration settings', () => {
      const settings = promptSystem.getSettings();
      expect(settings.max_iterations).toBeGreaterThan(0);
      expect(settings.convergence_threshold).toBeGreaterThan(0);
      expect(settings.convergence_threshold).toBeLessThanOrEqual(1);
    });
  });

  describe('Expert Persona Validation', () => {
    it('should have distinct personas for each expert', () => {
      const experts = promptSystem.getExperts();
      const personas = Object.values(experts).map(expert => expert.persona);
      
      // Check that all personas are unique
      const uniquePersonas = new Set(personas);
      expect(uniquePersonas.size).toBe(5);
      
      // Check specific personas
      expect(experts.gemini.persona).toBe('Broad Knowledge Integrator');
      expect(experts.gpt4o.persona).toBe('Rigorous Validator');
      expect(experts.grok.persona).toBe('Practical Implementer');
      expect(experts.deepseek.persona).toBe('Deep Reasoner');
      expect(experts.claude.persona).toBe('Ethical Guardrail + Documenter');
    });

    it('should have distinct system roles for each expert', () => {
      const experts = promptSystem.getExperts();
      const systemRoles = Object.values(experts).map(expert => expert.system_role);
      
      // Check that all system roles are unique
      const uniqueRoles = new Set(systemRoles);
      expect(uniqueRoles.size).toBe(5);
      
      // Check that system roles contain relevant keywords
      expect(experts.gemini.system_role).toContain('synthesizing');
      expect(experts.gpt4o.system_role).toContain('rigor');
      expect(experts.grok.system_role).toContain('practical');
      expect(experts.deepseek.system_role).toContain('analysis');
      expect(experts.claude.system_role).toContain('ethical');
    });
  });

  describe('Initial Problem Prompt Generation', () => {
    it('should generate initial problem prompts for all experts', () => {
      const problemStatement = 'How should we design a scalable web application?';
      const context = 'This is for a startup with limited resources.';
      
      const expectedExperts = ['gemini', 'gpt4o', 'grok', 'deepseek', 'claude'];
      
      expectedExperts.forEach(expertKey => {
        const prompt = promptSystem.generateInitialProblemPrompt(expertKey, {
          problem_statement: problemStatement,
          context: context
        });
        
        expect(prompt).toContain(problemStatement);
        expect(prompt).toContain(context);
        expect(prompt).toContain('YOUR TASK');
        expect(prompt).toContain('initial analysis');
      });
    });

    it('should handle missing context gracefully', () => {
      const prompt = promptSystem.generateInitialProblemPrompt('gemini', {
        problem_statement: 'Test problem statement'
        // context is intentionally omitted
      });
      
      expect(prompt).toContain('Test problem statement');
      expect(prompt).toContain('No additional context provided');
    });
  });

  describe('Cross-Validation Prompt Generation', () => {
    it('should generate cross-validation prompts', () => {
      const input = {
        previous_expert_name: 'Gemini',
        previous_persona: 'Broad Knowledge Integrator',
        previous_analysis: 'I suggest using microservices architecture for better scalability.'
      };

      const prompt = promptSystem.generateCrossValidationPrompt('gpt4o', input);
      
      expect(prompt).toContain(input.previous_expert_name);
      expect(prompt).toContain(input.previous_persona);
      expect(prompt).toContain(input.previous_analysis);
      expect(prompt).toContain('CROSS-VALIDATION REQUEST');
      expect(prompt).toContain('AGREEMENTS');
      expect(prompt).toContain('DISAGREEMENTS');
    });

    it('should include rebuttal rules in cross-validation', () => {
      const input = {
        previous_expert_name: 'Gemini',
        previous_persona: 'Broad Knowledge Integrator',
        previous_analysis: 'Test analysis'
      };

      const prompt = promptSystem.generateCrossValidationPrompt('grok', input);
      
      expect(prompt).toContain('REBUTTAL RULES');
      expect(prompt).toContain('respectful but rigorous');
      expect(prompt).toContain('specific reasoning');
    });
  });

  describe('Iteration/Convergence Prompt Generation', () => {
    it('should generate iteration convergence prompts', () => {
      const input = {
        current_solution: 'Use a microservices architecture with Docker containers.',
        expert_summaries: 'Gemini: Supports integration of services. GPT-4o: Validates consistency.'
      };

      const prompt = promptSystem.generateIterationConvergencePrompt('deepseek', input);
      
      expect(prompt).toContain(input.current_solution);
      expect(prompt).toContain(input.expert_summaries);
      expect(prompt).toContain('ITERATION & CONVERGENCE');
      expect(prompt).toContain('SOLUTION QUALITY');
      expect(prompt).toContain('UNRESOLVED ISSUES');
    });

    it('should include convergence guidelines', () => {
      const prompt = promptSystem.generateIterationConvergencePrompt('claude', {
        current_solution: 'Test solution',
        expert_summaries: 'Test summaries'
      });
      
      expect(prompt).toContain('CONVERGENCE GUIDELINES');
      expect(prompt).toContain('acknowledge good points');
      expect(prompt).toContain('concrete improvements');
    });
  });

  describe('Clarifying Questions Prompt Generation', () => {
    it('should generate clarifying questions prompts', () => {
      const input = {
        problem_statement: 'How to implement user authentication?',
        questions: '1. What authentication methods do you prefer?\n2. Do you need social login?',
        question_context: 'Need to understand user preferences for authentication implementation.'
      };

      const prompt = promptSystem.generateClarifyingQuestionsPrompt('gpt4o', input);
      
      expect(prompt).toContain(input.problem_statement);
      expect(prompt).toContain(input.questions);
      expect(prompt).toContain(input.question_context);
      expect(prompt).toContain('PRIORITY QUESTIONS');
    });

    it('should include response format guidance', () => {
      const prompt = promptSystem.generateClarifyingQuestionsPrompt('grok', {
        problem_statement: 'Test problem',
        questions: 'Question 1',
        question_context: 'Context'
      });
      
      expect(prompt).toContain('RESPONSE FORMAT');
      expect(prompt).toContain('number your questions clearly');
    });
  });

  describe('Consensus Summary Prompt Generation', () => {
    it('should generate consensus summary prompts for Claude only', () => {
      const input = {
        discussion_transcript: 'Gemini: I suggest microservices...',
        expert_contributions: 'All experts contributed insights...',
        convergence_points: 'Consensus reached on using containers...',
        remaining_disagreements: 'Minor disagreement on database choice...',
        final_recommendation: 'Implement microservices with PostgreSQL...'
      };

      const prompt = promptSystem.generateConsensusSummaryPrompt(input);
      
      expect(prompt).toContain('CONSENSUS SUMMARY');
      expect(prompt).toContain(input.discussion_transcript);
      expect(prompt).toContain('EXPERT ANALYSIS OVERVIEW');
      expect(prompt).toContain('ETHICAL CONSIDERATIONS');
      expect(prompt).toContain('NEXT STEPS');
    });
  });

  describe('System Role and Expert Access', () => {
    it('should return correct system roles for each expert', () => {
      const experts = ['gemini', 'gpt4o', 'grok', 'deepseek', 'claude'];
      
      experts.forEach(expertKey => {
        const systemRole = promptSystem.getExpertSystemRole(expertKey);
        expect(systemRole).toBeDefined();
        expect(systemRole.length).toBeGreaterThan(100); // Should be substantial
      });
    });

    it('should return correct expert information', () => {
      const gemini = promptSystem.getExpert('gemini');
      expect(gemini).toBeDefined();
      expect(gemini!.name).toBe('Gemini');
      expect(gemini!.model).toBe('gemini-pro');
      
      const unknown = promptSystem.getExpert('unknown');
      expect(unknown).toBeNull();
    });
  });

  describe('Utility Prompts', () => {
    it('should return expert introduction prompt', () => {
      const intro = promptSystem.getExpertIntroductionPrompt();
      expect(intro).toContain('EXPERT INTRODUCTION');
      expect(intro).toContain('5-expert panel');
      expect(intro).toContain('Gemini');
      expect(intro).toContain('GPT-4o');
      expect(intro).toContain('Grok');
      expect(intro).toContain('DeepSeek');
      expect(intro).toContain('Claude');
    });

    it('should return disagreement encouragement prompt', () => {
      const disagreement = promptSystem.getDisagreementEncouragementPrompt();
      expect(disagreement).toContain('DISAGREEMENT & DEBATE GUIDELINES');
      expect(disagreement).toContain('IDENTIFY FLAWS');
      expect(disagreement).toContain('CHALLENGE ASSUMPTIONS');
      expect(disagreement).toContain('PROVIDE ALTERNATIVES');
    });
  });

  describe('Custom Prompt Generation', () => {
    it('should generate custom prompts using existing templates', () => {
      const customPrompt = promptSystem.generateCustomPrompt(
        'initial_problem',
        {
          problem_statement: 'Custom problem',
          context: 'Custom context'
        },
        'claude'
      );
      
      expect(customPrompt).toContain('Custom problem');
      expect(customPrompt).toContain('Custom context');
      expect(customPrompt).toContain('Claude');
      expect(customPrompt).toContain('Ethical Guardrail + Documenter');
    });

    it('should generate utility prompts', () => {
      const utilPrompt = promptSystem.generateCustomPrompt('expert_introduction');
      
      expect(utilPrompt).toContain('EXPERT INTRODUCTION');
      expect(utilPrompt).toContain('5-expert panel');
    });

    it('should throw error for non-existent templates', () => {
      expect(() => {
        promptSystem.generateCustomPrompt('non_existent_template', {});
      }).toThrow('Template "non_existent_template" not found');
    });

    it('should throw error for non-existent experts', () => {
      expect(() => {
        promptSystem.generateCustomPrompt('initial_problem', {}, 'non_existent');
      }).toThrow('Expert "non_existent" not found');
    });
  });

  describe('Error Handling', () => {
    it('should throw error when configuration is not loaded', () => {
      const unloadedSystem = new ExpertPromptSystem();
      
      expect(() => {
        unloadedSystem.getExperts();
      }).toThrow('Configuration not loaded. Call loadConfig() first.');
    });

    it('should validate configuration structure on load', async () => {
      // Create a temporary invalid config file
      const tempConfigPath = path.join(__dirname, 'temp_invalid_config.yaml');
      fs.writeFileSync(tempConfigPath, 'invalid: yaml: content');
      
      try {
        const invalidSystem = new ExpertPromptSystem(tempConfigPath);
        await expect(invalidSystem.loadConfig()).rejects.toThrow();
      } finally {
        fs.unlinkSync(tempConfigPath);
      }
    });

    it('should provide helpful error messages for missing experts', () => {
      expect(() => {
        promptSystem.generateInitialProblemPrompt('non_existent_expert', {
          problem_statement: 'Test'
        });
      }).toThrow('Expert "non_existent_expert" not found');
    });
  });

  describe('Template Variable Substitution', () => {
    it('should substitute all variables in templates', () => {
      const prompt = promptSystem.generateInitialProblemPrompt('gemini', {
        problem_statement: 'Test Problem',
        context: 'Test Context'
      });
      
      // Should not contain placeholders
      expect(prompt).not.toContain('{problem_statement}');
      expect(prompt).not.toContain('{context}');
      expect(prompt).not.toContain('{expert_name}');
      expect(prompt).not.toContain('{persona}');
      
      // Should contain substituted values
      expect(prompt).toContain('Test Problem');
      expect(prompt).toContain('Test Context');
      expect(prompt).toContain('Gemini');
      expect(prompt).toContain('Broad Knowledge Integrator');
    });
  });

  describe('Configuration Management', () => {
    it('should track configuration loading state', () => {
      expect(promptSystem.isLoaded()).toBe(true);
      
      const newSystem = new ExpertPromptSystem();
      expect(newSystem.isLoaded()).toBe(false);
    });

    it('should allow configuration reload', async () => {
      const originalConfig = promptSystem.getConfig();
      const reloadedConfig = await promptSystem.reloadConfig();
      
      expect(reloadedConfig.version).toBe(originalConfig.version);
      expect(reloadedConfig).not.toBe(originalConfig); // Should be a new object
    });
  });
});