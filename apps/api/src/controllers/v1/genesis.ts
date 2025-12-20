import { Request, Response } from "express";
import { RateLimiterMode } from "../../types";
import { authenticateUser } from "../auth";
import { RequestWithAuth } from "./types";

interface GenesisRequest {
  text?: string;
  files?: string[];
  iterations?: number;
}

interface GenesisMessage {
  type: "thinking" | "response" | "round" | "summary" | "error";
  expert?: string;
  round?: number;
  content: string;
  timestamp: string;
  confidence?: number;
}

// Simulate different AI models responding
const EXPERTS = [
  { name: "Gemini", color: "#4285F4" },
  { name: "GPT", color: "#10A37F" },
  { name: "Grok", color: "#1D9BF0" },
  { name: "DeepSeek", color: "#8B5CF6" },
  { name: "Claude", color: "#CC785C" }
];

function generateExpertResponse(expert: string, question: string, round: number): string {
  const responses = {
    "Gemini": `As Gemini, I'll analyze this from a comprehensive perspective. ${question} requires examining multiple angles and considering both immediate and long-term implications. In round ${round}, I believe we should focus on practical implementation while maintaining core principles.`,
    "GPT": `From my perspective using GPT, I think the key insight here is understanding the underlying patterns. ${question} has several layers we need to unwrap systematically. Round ${round} suggests we move toward concrete actionable steps while keeping flexibility for adaptation.`,
    "Grok": `Grok here with some real talk about ${question}. Sometimes the obvious solution isn't always the best one. In round ${round}, I'm thinking we should challenge assumptions and maybe try the contrarian approach - it might surprise us.`,
    "DeepSeek": `DeepSeek analysis: ${question} reveals complex interdependencies. We need to dig deeper into the root causes rather than surface symptoms. For round ${round}, I recommend a data-driven approach with clear metrics to track progress.`,
    "Claude": `Claude here. I'm drawn to the ethical and practical dimensions of ${question}. We should consider stakeholder impact and ensure our approach is sustainable. In round ${round}, let's focus on creating a framework that others can adopt successfully.`
  };
  
  return responses[expert as keyof typeof responses] || `${expert} says: ${question}`;
}

function generateThinking(expert: string): string {
  const thinkingPrompts = [
    "Let me process this carefully...",
    "Analyzing the input...",
    "Considering multiple perspectives...",
    "Examining implications...",
    "Evaluating alternatives...",
    "Synthesizing insights..."
  ];
  
  return thinkingPrompts[Math.floor(Math.random() * thinkingPrompts.length)];
}

export async function genesisController(
  req: RequestWithAuth<any, any, GenesisRequest>,
  res: Response
) {
  try {
    const auth = await authenticateUser(req, null, RateLimiterMode.Search);
    
    if (!auth.success) {
      return res.status(401).json({ error: auth.error });
    }

    const { text = "", files = [], iterations = 3 } = req.body || {};
    
    if (!text && (!files || files.length === 0)) {
      return res.status(400).json({ error: "Text or files required" });
    }

    // Set up SSE headers
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control'
    });

    const question = text || "Please analyze the provided files.";
    
    // Send initial round info
    const startMessage: GenesisMessage = {
      type: "round",
      round: 0,
      content: `Starting Genesis discussion for: "${question.substring(0, 100)}${question.length > 100 ? '...' : ''}"`,
      timestamp: new Date().toISOString()
    };
    
    res.write(`data: ${JSON.stringify(startMessage)}\n\n`);

    // Simulate discussion rounds
    for (let round = 1; round <= iterations; round++) {
      // Announce new round
      const roundMessage: GenesisMessage = {
        type: "round",
        round,
        content: `Round ${round} - Expert Analysis`,
        timestamp: new Date().toISOString()
      };
      
      res.write(`data: ${JSON.stringify(roundMessage)}\n\n`);
      
      // Each expert provides input
      for (const expert of EXPERTS) {
        // Send thinking phase
        const thinkingMessage: GenesisMessage = {
          type: "thinking",
          expert: expert.name,
          round,
          content: generateThinking(expert.name),
          timestamp: new Date().toISOString()
        };
        
        res.write(`data: ${JSON.stringify(thinkingMessage)}\n\n`);
        
        // Wait a bit for realism
        await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 1200));
        
        // Send expert response
        const responseMessage: GenesisMessage = {
          type: "response",
          expert: expert.name,
          round,
          content: generateExpertResponse(expert.name, question, round),
          timestamp: new Date().toISOString()
        };
        
        res.write(`data: ${JSON.stringify(responseMessage)}\n\n`);
        
        // Small delay between experts
        await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 500));
      }
      
      // Delay between rounds
      if (round < iterations) {
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 1000));
      }
    }

    // Generate final summary
    const summaryMessage: GenesisMessage = {
      type: "summary",
      content: `**Genesis Consensus**

Based on the multi-expert analysis, here are the key findings:

**Convergent Insights:**
• All experts agree on the importance of systematic analysis
• Practical implementation with flexibility is crucial
• Data-driven approaches should complement human judgment

**Key Recommendations:**
1. Establish clear metrics for measuring progress
2. Consider stakeholder impact in all decisions
3. Maintain ethical framework throughout implementation
4. Build in adaptability for changing circumstances

**Confidence Score:** 87%

The experts found strong consensus across all rounds, suggesting this approach has high probability of success with proper execution.

**Discussion Export:** This conversation can be exported as structured data for future reference and training purposes.`,
      confidence: 0.87,
      timestamp: new Date().toISOString()
    };
    
    res.write(`data: ${JSON.stringify(summaryMessage)}\n\n`);
    
    // Close the connection
    res.write(`event: end\ndata: end\n\n`);
    res.end();

  } catch (error) {
    console.error('Genesis discussion error:', error);
    
    const errorMessage: GenesisMessage = {
      type: "error",
      content: "An error occurred during the Genesis discussion",
      timestamp: new Date().toISOString()
    };
    
    res.write(`data: ${JSON.stringify(errorMessage)}\n\n`);
    res.end();
  }
}