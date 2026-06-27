import React from 'react';
import { Play, Cpu, Bot, Wrench, GitFork, Globe } from 'lucide-react';

const NODE_TYPES = [
  {
    category: "Triggers",
    items: [
      {
        type: 'trigger',
        label: 'Manual Trigger',
        description: 'Start execution with custom input text',
        icon: Play,
        className: 'trigger',
        defaultData: { triggerValue: "Start Input Text" }
      }
    ]
  },
  {
    category: "LLM Configuration",
    items: [
      {
        type: 'llm',
        label: 'LLM Engine',
        description: 'Configure provider (OpenAI, Anthropic, Gemini)',
        icon: Cpu,
        className: 'llm',
        defaultData: { provider: 'Google', model: 'gemini-1.5-pro', temperature: 0.7, maxTokens: 2048 }
      }
    ]
  },
  {
    category: "Autonomous Agents",
    items: [
      {
        type: 'agent',
        label: 'AI Agent',
        description: 'Performs specialized tasks using a linked LLM',
        icon: Bot,
        className: 'agent',
        defaultData: { role: 'Assistant Agent', systemPrompt: 'You are a helpful AI assistant.', promptTemplate: 'Process this input: {{trigger-1.output}}' }
      }
    ]
  },
  {
    category: "MCP Tools",
    items: [
      {
        type: 'tool',
        label: 'MCP Tool Node',
        description: 'Give agents capability to interact with code & APIs',
        icon: Wrench,
        className: 'tool',
        defaultData: { toolType: 'web_search', description: 'Search the web for up-to-date data.', simulatedResponse: 'Simulated tool result.' }
      }
    ]
  },
  {
    category: "Flow Logic",
    items: [
      {
        type: 'router',
        label: 'Logic Router',
        description: 'Split paths based on condition evaluations',
        icon: GitFork,
        className: 'router',
        defaultData: { condition: "inputs.output.includes('success')", description: 'Evaluate string result for branching' }
      },
      {
        type: 'http',
        label: 'HTTP Node',
        description: 'Make direct HTTP web API requests',
        icon: Globe,
        className: 'http',
        defaultData: { url: 'https://api.github.com', method: 'GET', headers: '{\n  "Content-Type": "application/json"\n}', body: '' }
      }
    ]
  }
];

export default function Sidebar() {
  const onDragStart = (event, nodeType, defaultData, label) => {
    event.dataTransfer.setData('application/agentcanvas-type', nodeType);
    event.dataTransfer.setData('application/agentcanvas-label', label);
    event.dataTransfer.setData('application/agentcanvas-data', JSON.stringify(defaultData));
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="sidebar">
      <div>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '15px' }}>
          Node Library
        </h3>
        <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '20px', lineHeight: 1.4 }}>
          Drag elements from the list below onto the canvas grid and connect their handles to form pipelines.
        </p>
      </div>

      {NODE_TYPES.map((cat, catIdx) => (
        <div key={catIdx} className="sidebar-section">
          <div className="sidebar-section-title">{cat.category}</div>
          <div className="sidebar-node-list">
            {cat.items.map((item, itemIdx) => {
              const Icon = item.icon;
              return (
                <div
                  key={itemIdx}
                  className="draggable-node"
                  draggable
                  onDragStart={(e) => onDragStart(e, item.type, item.defaultData, item.label)}
                >
                  <div className={`node-icon-wrapper ${item.className}`}>
                    <Icon size={16} />
                  </div>
                  <div className="draggable-node-info">
                    <h4>{item.label}</h4>
                    <p>{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </aside>
  );
}
