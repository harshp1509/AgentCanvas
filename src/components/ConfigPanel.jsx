import React from 'react';
import { X } from 'lucide-react';

export default function ConfigPanel({
  node,
  onClose,
  onChangeNodeData,
  onChangeNodeLabel
}) {
  if (!node) return null;

  const handleLabelChange = (e) => {
    onChangeNodeLabel(node.id, e.target.value);
  };

  const updateData = (key, value) => {
    onChangeNodeData(node.id, {
      ...node.data,
      [key]: value
    });
  };

  // Preset models based on provider selection
  const getModelsByProvider = (provider) => {
    switch (provider) {
      case 'Google': return ['gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-1.0-pro'];
      case 'OpenAI': return ['gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'];
      case 'Anthropic': return ['claude-3.5-sonnet', 'claude-3-opus', 'claude-3-haiku'];
      case 'Meta': return ['llama-3.1-70b', 'llama-3-8b'];
      default: return [];
    }
  };

  const renderConfigFields = () => {
    const data = node.data || {};
    
    switch (node.type) {
      case 'trigger':
        return (
          <div className="form-group">
            <label className="form-label">Trigger Input Value</label>
            <textarea
              className="form-textarea"
              value={data.triggerValue || ''}
              onChange={(e) => updateData('triggerValue', e.target.value)}
              placeholder="Enter text payload that will flow into downstream nodes..."
            />
          </div>
        );

      case 'llm':
        const models = getModelsByProvider(data.provider || 'Google');
        return (
          <>
            <div className="form-group">
              <label className="form-label">LLM Provider</label>
              <select
                className="form-select"
                value={data.provider || 'Google'}
                onChange={(e) => {
                  const prov = e.target.value;
                  const defaults = getModelsByProvider(prov);
                  onChangeNodeData(node.id, {
                    ...data,
                    provider: prov,
                    model: defaults[0] || ""
                  });
                }}
              >
                <option value="Google">Google Gemini</option>
                <option value="OpenAI">OpenAI</option>
                <option value="Anthropic">Anthropic</option>
                <option value="Meta">Meta Llama</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Model Name</label>
              <select
                className="form-select"
                value={data.model || ''}
                onChange={(e) => updateData('model', e.target.value)}
              >
                {models.map((model) => (
                  <option key={model} value={model}>{model}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <label className="form-label">Temperature</label>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{data.temperature ?? 0.7}</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                style={{ cursor: 'pointer' }}
                value={data.temperature ?? 0.7}
                onChange={(e) => updateData('temperature', parseFloat(e.target.value))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Max Output Tokens</label>
              <input
                type="number"
                className="form-input"
                value={data.maxTokens ?? 2048}
                onChange={(e) => updateData('maxTokens', parseInt(e.target.value) || 0)}
              />
            </div>
          </>
        );

      case 'agent':
        return (
          <>
            <div className="form-group">
              <label className="form-label">Agent Role Name</label>
              <input
                type="text"
                className="form-input"
                value={data.role || ''}
                onChange={(e) => updateData('role', e.target.value)}
                placeholder="e.g. Researcher, Code Reviewer"
              />
            </div>

            <div className="form-group">
              <label className="form-label">System Instructions (Behavior)</label>
              <textarea
                className="form-textarea"
                style={{ minHeight: '120px' }}
                value={data.systemPrompt || ''}
                onChange={(e) => updateData('systemPrompt', e.target.value)}
                placeholder="Instruct the agent on how to behave, tone of voice, guidelines..."
              />
            </div>

            <div className="form-group">
              <label className="form-label">Prompt Template</label>
              <textarea
                className="form-textarea"
                style={{ minHeight: '120px' }}
                value={data.promptTemplate || ''}
                onChange={(e) => updateData('promptTemplate', e.target.value)}
                placeholder="Task detail. Support variable binding using double braces: e.g. Analyze this payload: {{trigger-1.output}}"
              />
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                Use <code>{"{{nodeId.output}}"}</code> or <code>{"{{nodeId}}"}</code> to bind output from previous nodes.
              </span>
            </div>
          </>
        );

      case 'tool':
        return (
          <>
            <div className="form-group">
              <label className="form-label">MCP Tool Action</label>
              <select
                className="form-select"
                value={data.toolType || 'web_search'}
                onChange={(e) => updateData('toolType', e.target.value)}
              >
                <option value="web_search">Web Search (mcp::web_search)</option>
                <option value="read_file">Read Local File (mcp::read_file)</option>
                <option value="write_file">Write File Output (mcp::write_file)</option>
                <option value="run_command">Execute Command (mcp::run_command)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Tool Description</label>
              <input
                type="text"
                className="form-input"
                value={data.description || ''}
                onChange={(e) => updateData('description', e.target.value)}
                placeholder="Describe what this tool does for agents"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Simulated Tool Response</label>
              <textarea
                className="form-textarea"
                value={data.simulatedResponse || ''}
                onChange={(e) => updateData('simulatedResponse', e.target.value)}
                placeholder="Enter mock outcome payload..."
              />
            </div>
          </>
        );

      case 'router':
        return (
          <>
            <div className="form-group">
              <label className="form-label">Branch Rule (JavaScript)</label>
              <textarea
                className="form-textarea form-textarea-code"
                value={data.condition || ''}
                onChange={(e) => updateData('condition', e.target.value)}
                placeholder="e.g. inputs.code.includes('export default')"
              />
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                Evaluates truthiness on preceding node results. Use <code>inputs.PROPERTY</code> or check outputs directly.
              </span>
            </div>

            <div className="form-group">
              <label className="form-label">Logic Description</label>
              <input
                type="text"
                className="form-input"
                value={data.description || ''}
                onChange={(e) => updateData('description', e.target.value)}
                placeholder="e.g. Ensure valid exports exist"
              />
            </div>
          </>
        );

      case 'http':
        return (
          <>
            <div className="form-group">
              <label className="form-label">HTTP Method</label>
              <select
                className="form-select"
                value={data.method || 'GET'}
                onChange={(e) => updateData('method', e.target.value)}
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">API Endpoint URL</label>
              <input
                type="text"
                className="form-input"
                value={data.url || ''}
                onChange={(e) => updateData('url', e.target.value)}
                placeholder="https://api.example.com/endpoint"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Headers (JSON)</label>
              <textarea
                className="form-textarea form-textarea-code"
                value={data.headers || ''}
                onChange={(e) => updateData('headers', e.target.value)}
                placeholder={'{\n  "Content-Type": "application/json"\n}'}
              />
            </div>

            {data.method !== 'GET' && (
              <div className="form-group">
                <label className="form-label">Request Body (Text or JSON)</label>
                <textarea
                  className="form-textarea"
                  value={data.body || ''}
                  onChange={(e) => updateData('body', e.target.value)}
                  placeholder="Enter raw payload body..."
                />
              </div>
            )}
          </>
        );

      default:
        return <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>No configurable settings for this node type.</p>;
    }
  };

  return (
    <div className="config-panel">
      <div className="config-header">
        <h3 className="config-title">Configure Node</h3>
        <button onClick={onClose} className="btn" style={{ padding: '4px', border: 'none' }} title="Close Config Panel">
          <X size={16} />
        </button>
      </div>

      <div className="config-body">
        {/* Node Label Customization */}
        <div className="form-group" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
          <label className="form-label">Node Title</label>
          <input
            type="text"
            className="form-input"
            value={node.label || ''}
            onChange={handleLabelChange}
          />
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
            ID: <code style={{ fontFamily: 'Fira Code, monospace' }}>{node.id}</code>
          </span>
        </div>

        {/* Render Specific Node Fields */}
        {renderConfigFields()}
      </div>
    </div>
  );
}
