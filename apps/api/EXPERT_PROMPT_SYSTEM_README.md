# 5-Expert Discussion Prompt System

This directory contains a comprehensive prompt management system for orchestrating structured discussions between 5 distinct AI experts.

## Overview

The 5-Expert Discussion Prompt System is designed to facilitate high-quality problem-solving through structured multi-expert dialogue. Each expert has a distinct persona and specialized approach:

- **Gemini** - Broad Knowledge Integrator: Synthesizes information across domains
- **GPT-4o** - Rigorous Validator: Ensures logical consistency and methodological rigor  
- **Grok** - Practical Implementer: Focuses on real-world feasibility
- **DeepSeek** - Deep Reasoner: Provides thorough analytical exploration
- **Claude** - Ethical Guardrail + Documenter: Ensures ethical considerations and comprehensive documentation

## Key Features

### ✅ Prompt Library (YAML Configuration)
- Comprehensive expert system roles and personas
- Initial problem statement prompts for each expert
- Cross-validation prompt templates
- Iteration/convergence prompt templates  
- "Ask clarifying questions" prompt templates
- Consensus summary prompt template

### ✅ Distinct Expert Personas
Each expert has unique:
- Knowledge domains and expertise
- Problem-solving approaches
- Language patterns and focus areas
- Complementary skills and perspectives

### ✅ Discussion Workflow Encouragement
- Productive disagreement and debate
- Cross-referencing other experts' points
- Asking clarifying questions to users
- Convergence toward optimal solutions

### ✅ Extensible Configuration
- YAML/JSON format for easy updates
- All prompts in structured configuration files
- Easy addition of new experts and templates
- Validation and error handling

## Files Created

### Core Implementation
- `/src/lib/expert-prompt-system.ts` - Main TypeScript service class
- `/config/prompts.yaml` - Comprehensive YAML configuration
- `/config/README.md` - Configuration documentation

### Testing
- `/src/lib/__tests__/expert-prompt-system.test.ts` - Unit tests
- `/src/__tests__/snips/expert-prompt-system.test.ts` - E2E workflow tests

### Documentation
- `/src/lib/EXPERT_PROMPT_SYSTEM.md` - Comprehensive documentation
- `/src/example-expert-prompt-system.ts` - Usage example and demo

### Package Dependencies
- Added `yaml@^2.7.0` to package.json

## Quick Start

```typescript
import { ExpertPromptSystem } from './lib/expert-prompt-system';

// Initialize system
const promptSystem = new ExpertPromptSystem();
await promptSystem.loadConfig();

// Generate initial problem prompt
const geminiPrompt = promptSystem.generateInitialProblemPrompt('gemini', {
  problem_statement: 'How should we design a scalable e-commerce platform?',
  context: 'The startup expects 1000x growth over 2 years...'
});

// Generate cross-validation prompt
const validationPrompt = promptSystem.generateCrossValidationPrompt('gpt4o', {
  previous_expert_name: 'Gemini',
  previous_persona: 'Broad Knowledge Integrator',
  previous_analysis: 'I suggest using microservices architecture...'
});
```

## Discussion Workflow

1. **Initial Problem Analysis** - Each expert provides perspective
2. **Cross-Validation** - Experts critique and validate each other
3. **Iteration/Convergence** - Work toward consensus
4. **Clarifying Questions** - Get clarification from user
5. **Consensus Summary** - Comprehensive documentation

## Testing

Run tests to validate implementation:
```bash
# Unit tests
npm test -- --testPathPattern="expert-prompt-system.test.ts"

# E2E workflow tests  
npm test -- --testPathPattern="expert-prompt-system.test.ts"
```

## Integration with Firecrawl

This system integrates seamlessly with Firecrawl's architecture:
- TypeScript implementation following existing patterns
- Compatible with existing lib directory structure
- Follows Firecrawl's testing conventions
- Uses YAML configuration like other Firecrawl systems
- Extensible for future enhancements

## Future Extensibility

The system is designed for easy extension:
- Add new expert personas
- Create custom discussion phases
- Integrate with actual LLM APIs
- Customize workflow parameters
- Add real-time discussion monitoring

This implementation provides a solid foundation for the Genesis: Expert Team Prompt System core requirements while maintaining extensibility for future enhancements.