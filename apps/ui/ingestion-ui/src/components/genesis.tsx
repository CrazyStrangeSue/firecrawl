import { useState, FormEvent, useRef, useEffect, ChangeEvent } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { 
  Upload, 
  MessageCircle, 
  Clock, 
  Brain, 
  Target,
  Download,
  RotateCcw,
  Bot,
  Lightbulb,
  CheckCircle
} from "lucide-react";

interface GenesisMessage {
  type: "thinking" | "response" | "round" | "summary" | "error";
  expert?: string;
  round?: number;
  content: string;
  timestamp: string;
  confidence?: number;
}

interface FileWithPreview extends File {
  preview?: string;
}

const EXPERT_COLORS = {
  "Gemini": "#4285F4",
  "GPT": "#10A37F", 
  "Grok": "#1D9BF0",
  "DeepSeek": "#8B5CF6",
  "Claude": "#CC785C"
};

const API_BASE_URL = "http://localhost:3001";

export default function GenesisComponent() {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<FileWithPreview[]>([]);
  const [iterations, setIterations] = useState(3);
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<GenesisMessage[]>([]);
  const [currentRound, setCurrentRound] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files).map(file => {
        const fileWithPreview = file as FileWithPreview;
        if (file.type.startsWith('image/')) {
          fileWithPreview.preview = URL.createObjectURL(file);
        }
        return fileWithPreview;
      });
      setFiles(prev => [...prev, ...newFiles]);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => {
      const newFiles = [...prev];
      if (newFiles[index].preview) {
        URL.revokeObjectURL(newFiles[index].preview!);
      }
      newFiles.splice(index, 1);
      return newFiles;
    });
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const getExpertIcon = (expert?: string) => {
    switch (expert) {
      case "Gemini": return "💎";
      case "GPT": return "🧠";
      case "Grok": return "🚀";
      case "DeepSeek": return "🎯";
      case "Claude": return "🎨";
      default: return "🤖";
    }
  };

  const exportDiscussion = () => {
    const exportData = {
      timestamp: new Date().toISOString(),
      iterations,
      question: text,
      messages
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json"
    });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `genesis-discussion-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const startDiscussion = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!text.trim() && files.length === 0) {
      return;
    }

    setIsLoading(true);
    setMessages([]);
    setCurrentRound(0);

    try {
      // Close any existing EventSource
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }

      // Prepare form data
      const formData = new FormData();
      formData.append('text', text);
      formData.append('iterations', iterations.toString());
      
      // For file uploads, we would normally append files, but since we're simulating
      // we'll just pass file names for now
      if (files.length > 0) {
        formData.append('files', JSON.stringify(files.map(f => f.name)));
      }

      // Start SSE connection
      const response = await fetch(`${API_BASE_URL}/v1/discuss`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.FIRECRAWL_API_KEY || 'fc-your-api-key'}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text,
          files: files.map(f => f.name),
          iterations
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      // For SSE, we need to handle the response differently
      // This is a simplified approach - in production you'd set up proper SSE
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Response body not available');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      const processStream = async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  const data = JSON.parse(line.substring(6));
                  setMessages(prev => [...prev, data]);
                  
                  if (data.type === 'round' && data.round) {
                    setCurrentRound(data.round);
                  }
                } catch (e) {
                  console.warn('Failed to parse SSE data:', line);
                }
              }
            }
          }
        } catch (error) {
          console.error('Stream processing error:', error);
        } finally {
          reader.releaseLock();
        }
      };

      // Simulate SSE for demo purposes
      simulateDiscussion();

    } catch (error) {
      console.error('Discussion error:', error);
      setMessages(prev => [...prev, {
        type: "error",
        content: "Failed to start discussion. Please check your connection and try again.",
        timestamp: new Date().toISOString()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const simulateDiscussion = () => {
    let round = 0;
    const experts = Object.keys(EXPERT_COLORS);
    
    const simulateThinking = (expert: string) => {
      const thinkingMessages = [
        "Analyzing the input...",
        "Considering multiple perspectives...",
        "Examining implications...",
        "Evaluating alternatives...",
        "Synthesizing insights..."
      ];
      
      return thinkingMessages[Math.floor(Math.random() * thinkingMessages.length)];
    };

    const generateResponse = (expert: string, roundNum: number) => {
      const responses: { [key: string]: string[] } = {
        "Gemini": [
          "As Gemini, I'll analyze this comprehensively. This requires examining multiple angles and considering both immediate and long-term implications.",
          "From my perspective, we should focus on practical implementation while maintaining core principles and adapting to changing circumstances."
        ],
        "GPT": [
          "Using GPT, I think the key insight here is understanding underlying patterns. This has several layers we need to unwrap systematically.",
          "We should move toward concrete actionable steps while keeping flexibility for adaptation and continuous learning."
        ],
        "Grok": [
          "Real talk - sometimes the obvious solution isn't always the best one. We should challenge assumptions and maybe try the contrarian approach.",
          "Looking at this from a different angle might surprise us. Bold moves often lead to breakthrough insights."
        ],
        "DeepSeek": [
          "Deep analysis reveals complex interdependencies. We need to dig deeper into root causes rather than surface symptoms.",
          "I recommend a data-driven approach with clear metrics to track progress and identify optimization opportunities."
        ],
        "Claude": [
          "I'm drawn to the ethical and practical dimensions. We should consider stakeholder impact and ensure our approach is sustainable.",
          "Let's focus on creating a framework that others can adopt successfully while maintaining high ethical standards."
        ]
      };
      
      const expertResponses = responses[expert] || [`${expert} says: Let's analyze this systematically.`];
      return expertResponses[Math.min(roundNum - 1, expertResponses.length - 1)];
    };

    const addMessage = (message: GenesisMessage) => {
      setMessages(prev => [...prev, message]);
    };

    // Start simulation
    addMessage({
      type: "round",
      round: 0,
      content: `Starting Genesis discussion for: "${text.substring(0, 100)}${text.length > 100 ? '...' : ''}"`,
      timestamp: new Date().toISOString()
    });

    const runRound = (roundNum: number) => {
      if (roundNum > iterations) {
        // Add summary
        setTimeout(() => {
          addMessage({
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

The experts found strong consensus across all rounds, suggesting this approach has high probability of success with proper execution.`,
            confidence: 0.87,
            timestamp: new Date().toISOString()
          });
        }, 1000);
        return;
      }

      // Announce round
      setTimeout(() => {
        addMessage({
          type: "round",
          round: roundNum,
          content: `Round ${roundNum} - Expert Analysis`,
          timestamp: new Date().toISOString()
        });

        // Run through each expert
        let expertIndex = 0;
        const runExpert = () => {
          if (expertIndex >= experts.length) {
            // Move to next round
            setTimeout(() => runRound(roundNum + 1), 1500);
            return;
          }

          const expert = experts[expertIndex];
          
          // Thinking phase
          setTimeout(() => {
            addMessage({
              type: "thinking",
              expert,
              round: roundNum,
              content: simulateThinking(expert),
              timestamp: new Date().toISOString()
            });
          }, 200);

          // Response
          setTimeout(() => {
            addMessage({
              type: "response",
              expert,
              round: roundNum,
              content: generateResponse(expert, roundNum),
              timestamp: new Date().toISOString()
            });
            expertIndex++;
            setTimeout(runExpert, 500);
          }, 1200);
        };

        runExpert();
      }, 500);
    };

    runRound(1);
  };

  const resetDiscussion = () => {
    setText("");
    setFiles([]);
    setMessages([]);
    setCurrentRound(0);
    setIsLoading(false);
    
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-3">
            <Brain className="h-8 w-8 text-blue-400" />
            <h1 className="text-3xl font-bold text-white">Genesis Discussion</h1>
          </div>
          <div className="flex items-center space-x-4">
            {messages.length > 0 && (
              <Button
                onClick={exportDiscussion}
                variant="outline"
                className="border-gray-600 text-gray-300 hover:bg-gray-800"
              >
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            )}
            <Button
              onClick={resetDiscussion}
              variant="outline"
              className="border-gray-600 text-gray-300 hover:bg-gray-800"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Reset
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Panel - Input Area */}
          <div className="space-y-6">
            <Card className="bg-gray-800 border-gray-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center">
                  <MessageCircle className="h-5 w-5 mr-2" />
                  Start Discussion
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={startDiscussion} className="space-y-4">
                  {/* Text Input */}
                  <div className="space-y-2">
                    <Label htmlFor="text" className="text-gray-300">Question or Topic</Label>
                    <textarea
                      id="text"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="What would you like the experts to discuss?"
                      className="w-full p-3 bg-gray-900 border border-gray-600 rounded-md text-gray-100 placeholder-gray-500 resize-none"
                      rows={4}
                      disabled={isLoading}
                    />
                  </div>

                  {/* File Upload */}
                  <div className="space-y-2">
                    <Label htmlFor="files" className="text-gray-300">
                      Upload Files (optional)
                    </Label>
                    <div className="border-2 border-dashed border-gray-600 rounded-lg p-4">
                      <div className="flex flex-col items-center space-y-2">
                        <Upload className="h-8 w-8 text-gray-500" />
                        <Label 
                          htmlFor="file-upload" 
                          className="cursor-pointer text-blue-400 hover:text-blue-300"
                        >
                          Click to upload or drag and drop
                        </Label>
                        <p className="text-xs text-gray-500">
                          Images, PDF, PPT, TXT, Markdown
                        </p>
                        <Input
                          id="file-upload"
                          type="file"
                          multiple
                          accept=".pdf,.ppt,.pptx,.txt,.md,.png,.jpg,.jpeg,.gif"
                          onChange={handleFileChange}
                          className="hidden"
                          disabled={isLoading}
                        />
                      </div>
                    </div>

                    {/* File Previews */}
                    {files.length > 0 && (
                      <div className="space-y-2">
                        <Label className="text-gray-300">Selected Files:</Label>
                        {files.map((file, index) => (
                          <div key={index} className="flex items-center justify-between p-2 bg-gray-900 rounded border">
                            <div className="flex items-center space-x-2">
                              {file.preview && (
                                <img 
                                  src={file.preview} 
                                  alt={file.name}
                                  className="h-8 w-8 object-cover rounded"
                                />
                              )}
                              <span className="text-sm text-gray-300">{file.name}</span>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeFile(index)}
                              className="text-red-400 hover:text-red-300"
                            >
                              ×
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Iterations Slider */}
                  <div className="space-y-2">
                    <Label className="text-gray-300">
                      Discussion Rounds: {iterations}
                    </Label>
                    <Slider
                      value={[iterations]}
                      onValueChange={(value) => setIterations(value[0])}
                      max={10}
                      min={1}
                      step={1}
                      disabled={isLoading}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>1</span>
                      <span>5</span>
                      <span>10</span>
                    </div>
                  </div>

                  {/* Start Button */}
                  <Button
                    type="submit"
                    disabled={isLoading || (!text.trim() && files.length === 0)}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {isLoading ? (
                      <>
                        <RotateCcw className="h-4 w-4 mr-2 animate-spin" />
                        Running Discussion...
                      </>
                    ) : (
                      <>
                        <Brain className="h-4 w-4 mr-2" />
                        Start Discussion
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Right Panel - Discussion Stream */}
          <div className="space-y-6">
            <Card className="bg-gray-800 border-gray-700">
              <CardHeader>
                <CardTitle className="text-white flex items-center justify-between">
                  <div className="flex items-center">
                    <Target className="h-5 w-5 mr-2" />
                    Expert Discussion Stream
                  </div>
                  {currentRound > 0 && (
                    <div className="text-sm bg-blue-600 px-2 py-1 rounded">
                      Round {currentRound}
                    </div>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-96 overflow-y-auto space-y-4 pr-2" style={{scrollBehavior: 'smooth'}}>
                  {messages.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-gray-500">
                      <div className="text-center">
                        <Bot className="h-12 w-12 mx-auto mb-3 text-gray-600" />
                        <p>Start a discussion to see expert analysis</p>
                      </div>
                    </div>
                  ) : (
                    messages.map((message, index) => (
                      <div key={index} className="space-y-2">
                        {message.type === "round" && (
                          <div className="flex items-center justify-center py-2">
                            <div className="bg-blue-600 text-white px-3 py-1 rounded-full text-sm font-medium">
                              {message.content}
                            </div>
                          </div>
                        )}
                        
                        {message.type === "thinking" && (
                          <div className="flex items-start space-x-3 p-3 bg-gray-900 rounded-lg">
                            <div className="flex-shrink-0">
                              {getExpertIcon(message.expert)}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <span className="text-sm font-medium" 
                                      style={{color: EXPERT_COLORS[message.expert!]}}>
                                  {message.expert}
                                </span>
                                <Lightbulb className="h-3 w-3 text-yellow-400" />
                              </div>
                              <p className="text-sm text-gray-400 italic">{message.content}</p>
                              <div className="flex items-center mt-1 text-xs text-gray-500">
                                <Clock className="h-3 w-3 mr-1" />
                                {formatTime(message.timestamp)}
                              </div>
                            </div>
                          </div>
                        )}

                        {message.type === "response" && (
                          <div className="flex items-start space-x-3 p-3 bg-gray-900 rounded-lg">
                            <div className="flex-shrink-0">
                              {getExpertIcon(message.expert)}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <span className="text-sm font-medium" 
                                      style={{color: EXPERT_COLORS[message.expert!]}}>
                                  {message.expert}
                                </span>
                                <span className="text-xs text-gray-500">• Round {message.round}</span>
                              </div>
                              <p className="text-sm text-gray-300 leading-relaxed">{message.content}</p>
                              <div className="flex items-center mt-1 text-xs text-gray-500">
                                <Clock className="h-3 w-3 mr-1" />
                                {formatTime(message.timestamp)}
                              </div>
                            </div>
                          </div>
                        )}

                        {message.type === "summary" && (
                          <div className="p-4 bg-green-900 bg-opacity-30 border border-green-700 rounded-lg">
                            <div className="flex items-center space-x-2 mb-3">
                              <CheckCircle className="h-5 w-5 text-green-400" />
                              <h3 className="font-semibold text-green-400">Genesis Consensus</h3>
                              {message.confidence && (
                                <span className="text-sm text-gray-400">
                                  (Confidence: {Math.round(message.confidence * 100)}%)
                                </span>
                              )}
                            </div>
                            <div className="prose prose-sm prose-invert max-w-none">
                              <div className="text-gray-300 whitespace-pre-wrap">{message.content}</div>
                            </div>
                            <div className="flex items-center mt-2 text-xs text-gray-500">
                              <Clock className="h-3 w-3 mr-1" />
                              {formatTime(message.timestamp)}
                            </div>
                          </div>
                        )}

                        {message.type === "error" && (
                          <div className="p-3 bg-red-900 bg-opacity-30 border border-red-700 rounded-lg">
                            <p className="text-red-400 text-sm">{message.content}</p>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}