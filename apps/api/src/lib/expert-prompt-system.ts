import fs from 'fs';
import path from 'path';
import YAML from 'yaml';

export interface Expert {
  name: string;
  model: string;
  persona: string;
  description: string;
  system_role: string;
}

export interface DiscussionTemplate {
  template: string;
}

export interface PromptConfig {
  version: string;
  description: string;
  experts: Record<string, Expert>;
  discussion_templates: Record<string, DiscussionTemplate>;
  settings: {
    max_iterations: number;
    convergence_threshold: number;
    require_unanimous_consensus: boolean;
    allow_minority_reports: boolean;
    document_all_disagreements: boolean;
    preserve_discussion_context: boolean;
  };
  utilities: Record<string, DiscussionTemplate>;
}

export interface ProblemStatementInput {
  problem_statement: string;
  context?: string;
}

export interface CrossValidationInput {
  previous_expert_name: string;
  previous_persona: string;
  previous_analysis: string;
}

export interface IterationConvergenceInput {
  current_solution: string;
  expert_summaries: string;
}

export interface ClarifyingQuestionsInput {
  problem_statement: string;
  questions: string;
  question_context: string;
}

export interface ConsensusSummaryInput {
  discussion_transcript: string;
  expert_contributions: string;
  convergence_points: string;
  remaining_disagreements: string;
  final_recommendation: string;
}

export class ExpertPromptSystem {
  private config: PromptConfig | null = null;
  private configPath: string;

  constructor(configPath?: string) {
    this.configPath = configPath || path.join(process.cwd(), 'config', 'prompts.yaml');
  }

  /**
   * Load and parse the YAML configuration file
   */
  async loadConfig(): Promise<PromptConfig> {
    try {
      const configFile = fs.readFileSync(this.configPath, 'utf8');
      const parsedConfig = YAML.parse(configFile) as PromptConfig;
      
      // Basic validation
      this.validateConfig(parsedConfig);
      
      this.config = parsedConfig;
      return parsedConfig;
    } catch (error) {
      throw new Error(`Failed to load prompt configuration: ${error.message}`);
    }
  }

  /**
   * Get the loaded configuration
   */
  getConfig(): PromptConfig {
    if (!this.config) {
      throw new Error('Configuration not loaded. Call loadConfig() first.');
    }
    return this.config;
  }

  /**
   * Generate the initial problem statement prompt for a specific expert
   */
  generateInitialProblemPrompt(
    expertKey: string, 
    input: ProblemStatementInput
  ): string {
    this.ensureConfigLoaded();
    const expert = this.config!.experts[expertKey];
    if (!expert) {
      throw new Error(`Expert "${expertKey}" not found in configuration`);
    }

    const template = this.config!.discussion_templates.initial_problem.template;
    return this.substituteTemplate(template, {
      problem_statement: input.problem_statement,
      context: input.context || 'No additional context provided.',
      expert_name: expert.name,
      persona: expert.persona
    });
  }

  /**
   * Generate a cross-validation prompt for expert disagreement
   */
  generateCrossValidationPrompt(
    expertKey: string, 
    input: CrossValidationInput
  ): string {
    this.ensureConfigLoaded();
    const expert = this.config!.experts[expertKey];
    if (!expert) {
      throw new Error(`Expert "${expertKey}" not found in configuration`);
    }

    const template = this.config!.discussion_templates.cross_validation.template;
    return this.substituteTemplate(template, {
      previous_expert_name: input.previous_expert_name,
      previous_persona: input.previous_persona,
      previous_analysis: input.previous_analysis,
      expert_name: expert.name,
      persona: expert.persona
    });
  }

  /**
   * Generate an iteration/convergence prompt
   */
  generateIterationConvergencePrompt(
    expertKey: string, 
    input: IterationConvergenceInput
  ): string {
    this.ensureConfigLoaded();
    const expert = this.config!.experts[expertKey];
    if (!expert) {
      throw new Error(`Expert "${expertKey}" not found in configuration`);
    }

    const template = this.config!.discussion_templates.iteration_convergence.template;
    return this.substituteTemplate(template, {
      current_solution: input.current_solution,
      expert_summaries: input.expert_summaries,
      expert_name: expert.name,
      persona: expert.persona
    });
  }

  /**
   * Generate a clarifying questions prompt
   */
  generateClarifyingQuestionsPrompt(
    expertKey: string, 
    input: ClarifyingQuestionsInput
  ): string {
    this.ensureConfigLoaded();
    const expert = this.config!.experts[expertKey];
    if (!expert) {
      throw new Error(`Expert "${expertKey}" not found in configuration`);
    }

    const template = this.config!.discussion_templates.clarifying_questions.template;
    return this.substituteTemplate(template, {
      problem_statement: input.problem_statement,
      questions: input.questions,
      question_context: input.question_context,
      expert_name: expert.name,
      persona: expert.persona
    });
  }

  /**
   * Generate a consensus summary prompt (Claude only)
   */
  generateConsensusSummaryPrompt(input: ConsensusSummaryInput): string {
    this.ensureConfigLoaded();
    
    const template = this.config!.discussion_templates.consensus_summary.template;
    return this.substituteTemplate(template, {
      discussion_transcript: input.discussion_transcript,
      expert_contributions: input.expert_contributions,
      convergence_points: input.convergence_points,
      remaining_disagreements: input.remaining_disagreements,
      final_recommendation: input.final_recommendation
    });
  }

  /**
   * Get the system role for a specific expert
   */
  getExpertSystemRole(expertKey: string): string {
    this.ensureConfigLoaded();
    const expert = this.config!.experts[expertKey];
    if (!expert) {
      throw new Error(`Expert "${expertKey}" not found in configuration`);
    }
    return expert.system_role;
  }

  /**
   * Get all available experts
   */
  getExperts(): Record<string, Expert> {
    this.ensureConfigLoaded();
    return this.config!.experts;
  }

  /**
   * Get a specific expert configuration
   */
  getExpert(expertKey: string): Expert | null {
    this.ensureConfigLoaded();
    return this.config!.experts[expertKey] || null;
  }

  /**
   * Get the system prompt introduction for the 5-expert system
   */
  getExpertIntroductionPrompt(): string {
    this.ensureConfigLoaded();
    return this.config!.utilities.expert_introduction.template;
  }

  /**
   * Get disagreement encouragement guidelines
   */
  getDisagreementEncouragementPrompt(): string {
    this.ensureConfigLoaded();
    return this.config!.utilities.disagreement_encouragement.template;
  }

  /**
   * Check if the configuration supports a specific template
   */
  hasTemplate(templateName: string): boolean {
    this.ensureConfigLoaded();
    return this.config!.discussion_templates.hasOwnProperty(templateName);
  }

  /**
   * Get configuration settings
   */
  getSettings() {
    this.ensureConfigLoaded();
    return this.config!.settings;
  }

  /**
   * Generate a custom prompt using any template with variable substitution
   */
  generateCustomPrompt(
    templateName: string, 
    variables: Record<string, string>,
    expertKey?: string
  ): string {
    this.ensureConfigLoaded();
    
    let template: string;
    
    // Check discussion templates first
    if (this.config!.discussion_templates[templateName]) {
      template = this.config!.discussion_templates[templateName].template;
    }
    // Check utility templates
    else if (this.config!.utilities[templateName]) {
      template = this.config!.utilities[templateName].template;
    }
    else {
      throw new Error(`Template "${templateName}" not found in configuration`);
    }

    // Add expert context if provided
    if (expertKey) {
      const expert = this.config!.experts[expertKey];
      if (!expert) {
        throw new Error(`Expert "${expertKey}" not found in configuration`);
      }
      variables.expert_name = expert.name;
      variables.persona = expert.persona;
    }

    return this.substituteTemplate(template, variables);
  }

  /**
   * Validate the loaded configuration structure
   */
  private validateConfig(config: any): void {
    const requiredSections = ['experts', 'discussion_templates', 'settings'];
    
    for (const section of requiredSections) {
      if (!config[section]) {
        throw new Error(`Missing required configuration section: ${section}`);
      }
    }

    // Validate expert configurations
    const expectedExperts = ['gemini', 'gpt4o', 'grok', 'deepseek', 'claude'];
    for (const expertKey of expectedExperts) {
      if (!config.experts[expertKey]) {
        throw new Error(`Missing expert configuration: ${expertKey}`);
      }
      
      const expert = config.experts[expertKey];
      const requiredExpertFields = ['name', 'model', 'persona', 'description', 'system_role'];
      
      for (const field of requiredExpertFields) {
        if (!expert[field]) {
          throw new Error(`Expert ${expertKey} missing required field: ${field}`);
        }
      }
    }

    // Validate discussion templates
    const expectedTemplates = ['initial_problem', 'cross_validation', 'iteration_convergence', 'clarifying_questions', 'consensus_summary'];
    for (const template of expectedTemplates) {
      if (!config.discussion_templates[template]) {
        throw new Error(`Missing discussion template: ${template}`);
      }
      if (!config.discussion_templates[template].template) {
        throw new Error(`Template ${template} missing template string`);
      }
    }

    // Validate settings
    const requiredSettings = ['max_iterations', 'convergence_threshold', 'require_unanimous_consensus'];
    for (const setting of requiredSettings) {
      if (config.settings[setting] === undefined) {
        throw new Error(`Missing required setting: ${setting}`);
      }
    }
  }

  /**
   * Ensure configuration is loaded before operations
   */
  private ensureConfigLoaded(): void {
    if (!this.config) {
      throw new Error('Configuration not loaded. Call loadConfig() first.');
    }
  }

  /**
   * Substitute variables in template string
   */
  private substituteTemplate(template: string, variables: Record<string, string>): string {
    let result = template;
    
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = `{${key}}`;
      result = result.replace(new RegExp(placeholder, 'g'), value);
    }
    
    return result;
  }

  /**
   * Reload configuration from file
   */
  async reloadConfig(): Promise<PromptConfig> {
    return await this.loadConfig();
  }

  /**
   * Check if configuration is loaded
   */
  isLoaded(): boolean {
    return this.config !== null;
  }
}

// Export singleton instance for easy use
export const expertPromptSystem = new ExpertPromptSystem();

// Export convenience functions
export const {
  generateInitialProblemPrompt,
  generateCrossValidationPrompt,
  generateIterationConvergencePrompt,
  generateClarifyingQuestionsPrompt,
  generateConsensusSummaryPrompt,
  getExpertSystemRole,
  getExperts,
  getExpert,
  getExpertIntroductionPrompt,
  getDisagreementEncouragementPrompt,
  generateCustomPrompt,
  getSettings
} = expertPromptSystem;