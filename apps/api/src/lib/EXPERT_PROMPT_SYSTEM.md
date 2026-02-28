# 5-Expert Discussion Prompt System

A comprehensive prompt management system for orchestrating structured discussions between 5 distinct AI experts, each with unique personas and specialized approaches to problem-solving.

## Overview

This system implements a sophisticated prompt management framework designed to facilitate multi-expert AI discussions with distinct personas:

- **Gemini** - Broad Knowledge Integrator
- **GPT-4o** - Rigorous Validator  
- **Grok** - Practical Implementer
- **DeepSeek** - Deep Reasoner
- **Claude** - Ethical Guardrail + Documenter

## Features

### Expert Personas
Each expert has a distinct persona with specific expertise and approaches:
- **Gemini**: Synthesizes information across domains, identifies patterns and relationships
- **GPT-4o**: Validates logical consistency, maintains methodological rigor
- **Grok**: Focuses on real-world feasibility, identifies implementation challenges
- **DeepSeek**: Provides thorough analysis, explores edge cases and implications
- **Claude**: Ensures ethical considerations, documents decisions and rationales

### Discussion Workflows
The system supports multiple discussion phases:
1. **Initial Problem Analysis** - Each expert provides initial assessment
2. **Cross-Validation** - Experts critique and validate each other's analyses
3. **Iteration/Convergence** - Experts work toward consensus
4. **Clarifying Questions** - Experts ask targeted questions to user
5. **Consensus Summary** - Claude documents the final recommendation

### Encouraged Behaviors
- Productive disagreement and debate
- Cross-referencing other experts' points
- Asking clarifying questions
- Convergence toward optimal solutions

## Installation

1. The system requires the `yaml` package (already added to package.json):
```bash
npm install yaml@^2.7.0
```

2. Configuration file is located at: `config/prompts.yaml`

## Usage

### Basic Setup

```typescript
import { ExpertPromptSystem } from './lib/expert-prompt-system';

// Initialize the system
const promptSystem = new ExpertPromptSystem();

// Load configuration
await promptSystem.loadConfig();
```

### Generate Initial Problem Prompts

```typescript
// Get initial problem prompt for a specific expert
const initialPrompt = promptSystem.generateInitialProblemPrompt('gemini', {
  problem_statement: 'How should we design a scalable e-commerce platform?',
  context: 'The startup expects 1000x growth over 2 years with limited engineering resources.'
});

console.log(initialPrompt);
// Output: Comprehensive prompt tailored for Gemini's persona
```

### Cross-Validation Prompts

```typescript
// Generate cross-validation prompt for expert disagreement
const validationPrompt = promptSystem.generateCrossValidationPrompt('gpt4o', {
  previous_expert_name: 'Gemini',
  previous_persona: 'Broad Knowledge Integrator',
  previous_analysis: 'I suggest using microservices architecture for better integration...'
});

console.log(validationPrompt);
// Output: Structured prompt for GPT-4o to validate Gemini's analysis
```

### Iteration and Convergence

```typescript
// Guide experts toward convergence
const convergencePrompt = promptSystem.generateIterationConvergencePrompt('deepseek', {
  current_solution: 'Containerized microservices with API-first design',
  expert_summaries: 'Gemini supports integration, GPT-4o validates consistency...'
});
```

### Consensus Summary

```typescript
// Generate comprehensive consensus documentation
const consensusPrompt = promptSystem.generateConsensusSummaryPrompt({
  discussion_transcript: 'Full discussion between all experts...',
  expert_contributions: 'Summary of each expert\'s contributions...',
  convergence_points: 'Points where experts agreed...',
  remaining_disagreements: 'Areas where consensus wasn\'t reached...',
  final_recommendation: 'The synthesized final recommendation...'
});
```

### Access Expert Information

```typescript
// Get expert system roles
const geminiSystemRole = promptSystem.getExpertSystemRole('gemini');

// Get all experts
const allExperts = promptSystem.getExperts();

// Get specific expert info
const claude = promptSystem.getExpert('claude');
```

### Utility Prompts

```typescript
// Get expert introduction
const introduction = promptSystem.getExpertIntroductionPrompt();

// Get disagreement encouragement guidelines
const guidelines = promptSystem.getDisagreementEncouragementPrompt();
```

### Custom Prompts

```typescript
// Generate custom prompts using any template
const customPrompt = promptSystem.generateCustomPrompt(
  'initial_problem',
  {
    problem_statement: 'Custom problem',
    context: 'Custom context'
  },
  'claude' // Optional expert context
);
```

## Configuration

### YAML Structure

The configuration is stored in `config/prompts.yaml`:

```yaml
version: "1.0"
description: "Comprehensive prompt system for 5-expert discussion"

experts:
  gemini:
    name: "Gemini"
    model: "gemini-pro"
    persona: "Broad Knowledge Integrator"
    description: "Specializes in connecting diverse domains..."
    system_role: "You are Gemini, the Broad Knowledge Integrator..."

discussion_templates:
  initial_problem:
    template: |
      The user has presented: {problem_statement}
      As {expert_name}, the {persona}, provide your analysis...
      
settings:
  max_iterations: 5
  convergence_threshold: 0.8
  require_unanimous_consensus: false
```

### Adding New Experts

To add a new expert:

1. Add expert configuration to `prompts.yaml`:
```yaml
experts:
  new_expert:
    name: "New Expert"
    model: "new-model"
    persona: "Expert Persona"
    description: "Description of expertise"
    system_role: "System role content..."
```

2. The system will automatically validate the new expert configuration.

### Adding New Templates

Add new discussion templates to the `discussion_templates` section:

```yaml
discussion_templates:
  custom_template:
    template: |
      Custom template with {variable_1} and {variable_2}
      for {expert_name}, the {persona}.
```

## Testing

### Unit Tests

Run the comprehensive test suite:

```bash
npm test -- --testPathPattern="expert-prompt-system.test.ts"
```

The test suite validates:
- Configuration loading and validation
- Expert persona differentiation
- Prompt generation for all templates
- Variable substitution
- Error handling
- System robustness

### End-to-End Tests

Run the full workflow tests:

```bash
npm test -- --testPathPattern="expert-prompt-system.test.ts"
```

E2E tests verify:
- Complete 5-expert discussion workflow
- Cross-validation between experts
- Convergence toward consensus
- Consensus documentation
- Expert persona consistency

## API Reference

### ExpertPromptSystem Class

#### Methods

- `loadConfig(): Promise<PromptConfig>` - Load and validate configuration
- `getConfig(): PromptConfig` - Get loaded configuration
- `generateInitialProblemPrompt(expertKey, input): string` - Generate initial problem prompt
- `generateCrossValidationPrompt(expertKey, input): string` - Generate cross-validation prompt
- `generateIterationConvergencePrompt(expertKey, input): string` - Generate convergence prompt
- `generateClarifyingQuestionsPrompt(expertKey, input): string` - Generate clarifying questions
- `generateConsensusSummaryPrompt(input): string` - Generate consensus summary
- `getExpertSystemRole(expertKey): string` - Get expert's system role
- `getExperts(): Record<string, Expert>` - Get all experts
- `getExpert(expertKey): Expert | null` - Get specific expert
- `getExpertIntroductionPrompt(): string` - Get introduction
- `getDisagreementEncouragementPrompt(): string` - Get guidelines
- `generateCustomPrompt(templateName, variables, expertKey?): string` - Generate custom prompt
- `hasTemplate(templateName): boolean` - Check template existence
- `getSettings()` - Get configuration settings
- `isLoaded(): boolean` - Check if config is loaded
- `reloadConfig(): Promise<PromptConfig>` - Reload configuration

#### Types

```typescript
interface Expert {
  name: string;
  model: string;
  persona: string;
  description: string;
  system_role: string;
}

interface PromptConfig {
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
```

## Discussion Workflow

### 1. Initial Problem Presentation
- Each expert receives the problem statement and context
- Experts provide initial analysis from their unique perspective
- Focus on identifying challenges, opportunities, and potential approaches

### 2. Cross-Validation Round
- Each expert critiques others' analyses
- Focus on agreements, disagreements, additions, and alternatives
- Encourage productive disagreement and challenge of assumptions

### 3. Iteration and Convergence
- Experts evaluate progress toward a solution
- Identify unresolved issues and provide final contributions
- Work toward consensus while acknowledging valid points from others

### 4. Clarifying Questions (Optional)
- Experts ask targeted questions to clarify requirements
- Focus on information needed for better analysis

### 5. Consensus Summary
- Claude documents the complete discussion and recommendations
- Include executive summary, expert contributions, decision process, and next steps

## Design Principles

### Distinct Expert Personas
Each expert has:
- Unique approach to problem-solving
- Specific expertise and perspective
- Distinct language and focus areas
- Complementary skills and viewpoints

### Structured Discussion
- Clear phases with specific objectives
- Consistent prompt structure
- Emphasis on productive disagreement
- Path toward convergence and consensus

### Extensibility
- Easy to add new experts
- Flexible template system
- Configurable settings
- JSON/YAML configuration

### Quality Assurance
- Comprehensive validation
- Error handling and recovery
- Extensive testing coverage
- Clear documentation

## Integration with Firecrawl

This prompt system is designed to integrate with Firecrawl's existing architecture:

- Uses TypeScript with existing codebase patterns
- Compatible with Firecrawl's configuration management
- Integrates with the existing lib directory structure
- Follows Firecrawl's testing conventions (snips tests)
- Uses Zod for type safety (where applicable)

## Future Enhancements

Potential extensions:
- Additional expert personas
- Customizable discussion phases
- Multi-round iterations
- Integration with actual LLM APIs
- Real-time discussion monitoring
- Automated consensus scoring
- Custom prompt optimization
- Integration with Firecrawl's deep research capabilities

## License

Part of the Firecrawl project - see main project license.