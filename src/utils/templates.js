export const templates = {
  researcher: {
    name: "AI Web Researcher & Writer",
    description: "Runs an AI agent with Web Search tool access, feeds its findings to a Writing agent powered by another LLM.",
    nodes: [
      {
        id: "trigger-1",
        type: "trigger",
        label: "Manual Trigger",
        position: { x: 50, y: 200 },
        data: { triggerValue: "Quantum Computing Advancements in 2026" }
      },
      {
        id: "llm-gemini",
        type: "llm",
        label: "Gemini 1.5 Pro",
        position: { x: 250, y: 50 },
        data: { provider: "Google", model: "gemini-1.5-pro", temperature: 0.3, maxTokens: 4096 }
      },
      {
        id: "agent-research",
        type: "agent",
        label: "Researcher Agent",
        position: { x: 300, y: 220 },
        data: {
          role: "Web Researcher",
          systemPrompt: "You are an elite research agent. Use the Web Search tool to look up details about the query. Gather references and synthesize them into structured bullet-point notes.",
          promptTemplate: "Analyze the current state and new breakthroughs of: {{trigger-1.output}}"
        }
      },
      {
        id: "tool-search",
        type: "tool",
        label: "Web Search Tool",
        position: { x: 580, y: 350 },
        data: {
          toolType: "web_search",
          description: "Search the web for up-to-date information.",
          simulatedResponse: "Search results for: 'Quantum Computing Advancements 2026'\n1. IBM unveiled Eagle II processor running at 1500 logical qubits.\n2. Topological qubits achieved gate error rates below 0.01%.\n3. Quantum error-correction codes successfully demonstrated on silicon-spin qubits."
        }
      },
      {
        id: "llm-claude",
        type: "llm",
        label: "Claude 3.5 Sonnet",
        position: { x: 620, y: 50 },
        data: { provider: "Anthropic", model: "claude-3.5-sonnet", temperature: 0.7, maxTokens: 4096 }
      },
      {
        id: "agent-writer",
        type: "agent",
        label: "Copywriter Agent",
        position: { x: 700, y: 220 },
        data: {
          role: "Tech Reporter",
          systemPrompt: "You are an expert technical reporter. Synthesize the provided raw research findings into an engaging, structured executive newsletter summary. Maintain an objective but exciting tone.",
          promptTemplate: "Here is the raw research data:\n{{agent-research.output}}\n\nWrite a 3-paragraph newsletter article about this."
        }
      }
    ],
    edges: [
      { id: "e1", source: "trigger-1", target: "agent-research", sourceHandle: "out", targetHandle: "in" },
      { id: "e2", source: "llm-gemini", target: "agent-research", sourceHandle: "out", targetHandle: "llm" },
      { id: "e3", source: "agent-research", target: "tool-search", sourceHandle: "out", targetHandle: "in" },
      { id: "e4", source: "tool-search", target: "agent-writer", sourceHandle: "out", targetHandle: "in" },
      { id: "e5", source: "llm-claude", target: "agent-writer", sourceHandle: "out", targetHandle: "llm" }
    ]
  },

  codeReviewer: {
    name: "Autonomous Code Guard (Logic Router)",
    description: "Generates code, passes it through an evaluation router block, and branches: either deploys or forwards to an editor agent for revision.",
    nodes: [
      {
        id: "trigger-1",
        type: "trigger",
        label: "Developer Commit",
        position: { x: 50, y: 250 },
        data: { triggerValue: "Create a TypeScript React button component that supports variants like 'primary', 'secondary', and 'outline' and is accessible." }
      },
      {
        id: "llm-gpt4",
        type: "llm",
        label: "GPT-4o",
        position: { x: 250, y: 80 },
        data: { provider: "OpenAI", model: "gpt-4o", temperature: 0.2, maxTokens: 2048 }
      },
      {
        id: "agent-coder",
        type: "agent",
        label: "Coder Agent",
        position: { x: 300, y: 250 },
        data: {
          role: "Senior Software Engineer",
          systemPrompt: "You write outstanding, production-ready frontend code. Only return the code inside single codeblocks and include comments.",
          promptTemplate: "Implement the following component request:\n{{trigger-1.output}}"
        }
      },
      {
        id: "router-eval",
        type: "router",
        label: "Code Quality Check",
        position: { x: 560, y: 250 },
        data: {
          condition: "inputs.code.includes('aria-') && inputs.code.includes('interface ButtonProps')",
          description: "Verify accessibility properties (aria-) and TypeScript interfaces are present."
        }
      },
      {
        id: "agent-fixer",
        type: "agent",
        label: "Linter/Fixer Agent",
        position: { x: 820, y: 120 },
        data: {
          role: "TypeScript & Accessibility Auditor",
          systemPrompt: "You audit React component code. Analyze standard code quality and inject missing ARIA roles or interface declarations, fixing the compiler issues.",
          promptTemplate: "This code failed the quality check:\n{{agent-coder.output}}\n\nFix it by adding appropriate ARIA labels and interface declarations."
        }
      },
      {
        id: "tool-deploy",
        type: "tool",
        label: "Deploy to Vercel",
        position: { x: 820, y: 380 },
        data: {
          toolType: "write_file",
          description: "Upload code artifact to remote production CDN.",
          simulatedResponse: "Deploy Successful!\nCDN URL: https://components-prod.vercel.app/button-react\nBundle Size: 1.4KB gzipped.\nAll accessibility compliance tests passed."
        }
      }
    ],
    edges: [
      { id: "e1", source: "trigger-1", target: "agent-coder", sourceHandle: "out", targetHandle: "in" },
      { id: "e2", source: "llm-gpt4", target: "agent-coder", sourceHandle: "out", targetHandle: "llm" },
      { id: "e3", source: "agent-coder", target: "router-eval", sourceHandle: "out", targetHandle: "in" },
      { id: "e4", source: "router-eval", target: "agent-fixer", sourceHandle: "true", targetHandle: "in" },
      { id: "e5", source: "router-eval", target: "tool-deploy", sourceHandle: "false", targetHandle: "in" },
      { id: "e6", source: "llm-gpt4", target: "agent-fixer", sourceHandle: "out", targetHandle: "llm" }
    ]
  },

  webhookHttp: {
    name: "API Weather Alerts & DB Writer",
    description: "Makes a live web request to fetch weather, extracts alerts via an AI agent, and records data to a file database.",
    nodes: [
      {
        id: "trigger-1",
        type: "trigger",
        label: "Manual Trigger",
        position: { x: 50, y: 220 },
        data: { triggerValue: "London" }
      },
      {
        id: "http-weather",
        type: "http",
        label: "Weather API Request",
        position: { x: 260, y: 220 },
        data: {
          url: "https://api.open-meteo.com/v1/forecast?latitude=51.5074&longitude=-0.1278&current_weather=true",
          method: "GET",
          headers: "{\n  \"Content-Type\": \"application/json\"\n}",
          body: ""
        }
      },
      {
        id: "llm-llama",
        type: "llm",
        label: "Llama 3.1 70B",
        position: { x: 450, y: 50 },
        data: { provider: "Meta", model: "llama-3.1-70b", temperature: 0.5, maxTokens: 1024 }
      },
      {
        id: "agent-alert",
        type: "agent",
        label: "Alert Processor Agent",
        position: { x: 520, y: 220 },
        data: {
          role: "Emergency Weather Dispatcher",
          systemPrompt: "Review the raw JSON weather forecast data. Extract temperature, windspeed, and warn if there is any potential stormy conditions or extremes.",
          promptTemplate: "Analyze this raw weather data for {{trigger-1.output}}:\n{{http-weather.output}}"
        }
      },
      {
        id: "tool-db",
        type: "tool",
        label: "DB Write Tool",
        position: { x: 800, y: 220 },
        data: {
          toolType: "write_file",
          description: "Append records to database logs.",
          simulatedResponse: "SUCCESS: Written weather analysis report to database log table. Transaction ID: TX-8729182."
        }
      }
    ],
    edges: [
      { id: "e1", source: "trigger-1", target: "http-weather", sourceHandle: "out", targetHandle: "in" },
      { id: "e2", source: "http-weather", target: "agent-alert", sourceHandle: "out", targetHandle: "in" },
      { id: "e3", source: "llm-llama", target: "agent-alert", sourceHandle: "out", targetHandle: "llm" },
      { id: "e4", source: "agent-alert", target: "tool-db", sourceHandle: "out", targetHandle: "in" }
    ]
  }
};
