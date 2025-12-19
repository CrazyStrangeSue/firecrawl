# Expert Prompt System Configuration

This directory contains the configuration files for the 5-Expert Discussion Prompt System.

## Files

- `prompts.yaml` - Main configuration file containing all expert personas, system roles, discussion templates, and workflow settings

## Configuration Structure

### Experts
Defines the 5 AI experts with distinct personas:
- Gemini (Broad Knowledge Integrator)
- GPT-4o (Rigorous Validator)
- Grok (Practical Implementer)
- DeepSeek (Deep Reasoner)
- Claude (Ethical Guardrail + Documenter)

### Discussion Templates
Contains prompt templates for different discussion phases:
- Initial problem analysis
- Cross-validation between experts
- Iteration and convergence
- Clarifying questions
- Consensus summary

### Settings
Configuration parameters for the discussion workflow:
- Maximum iterations
- Convergence threshold
- Consensus requirements
- Documentation preferences

### Utilities
Additional prompt templates:
- Expert introduction
- Disagreement encouragement guidelines

## Usage

The configuration is loaded automatically by the `ExpertPromptSystem` class when initialized.

```typescript
import { ExpertPromptSystem } from '../src/lib/expert-prompt-system';

const promptSystem = new ExpertPromptSystem();
await promptSystem.loadConfig();
```

## Validation

The system automatically validates the configuration structure on load, ensuring:
- All required experts are defined
- All required templates are present
- Configuration settings are valid
- Expert personas are distinct and complete

## Extensibility

The configuration system is designed to be easily extensible:
- Add new experts by extending the `experts` section
- Add new discussion phases by extending `discussion_templates`
- Modify settings as needed for different workflows
- Add utility templates for specialized use cases