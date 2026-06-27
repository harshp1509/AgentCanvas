import React, { useState, useEffect, useRef } from 'react';
import { Terminal, Eye, Trash2 } from 'lucide-react';

export default function ExecutionPanel({
  isRunning,
  logs,
  nodeResults,
  selectedNodeId,
  nodes,
  onClearLogs,
  onSelectNode
}) {
  const [activeTab, setActiveTab] = useState('console'); // 'console' | 'inspector'
  const consoleBottomRef = useRef(null);

  // Auto-scroll logs to bottom as they arrive
  useEffect(() => {
    if (activeTab === 'console') {
      consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, activeTab]);

  // If a node is selected, auto-switch to inspector or make it easy to inspect
  const selectedNode = nodes.find(n => n.id === selectedNodeId);
  const selectedNodeResult = selectedNodeId ? nodeResults[selectedNodeId] : null;

  return (
    <div className="execution-panel">
      {/* Panel Header */}
      <div className="execution-header">
        <div style={{ display: 'flex', gap: '16px', height: '100%', alignItems: 'center' }}>
          <div className="execution-title">
            <Terminal size={14} className={isRunning ? "text-cyan spin" : ""} />
            <span>Execution Panel</span>
            {isRunning && (
              <span className="node-header-badge" style={{ background: 'rgba(6, 182, 212, 0.15)', color: 'var(--accent-cyan)' }}>
                Running...
              </span>
            )}
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: '4px', height: '100%', alignItems: 'center' }}>
            <button
              onClick={() => setActiveTab('console')}
              className={`btn ${activeTab === 'console' ? 'btn-primary' : ''}`}
              style={{ padding: '4px 10px', fontSize: '11px', border: 'none', background: activeTab === 'console' ? undefined : 'transparent' }}
            >
              Console Logs ({logs.length})
            </button>
            <button
              onClick={() => setActiveTab('inspector')}
              className={`btn ${activeTab === 'inspector' ? 'btn-primary' : ''}`}
              style={{ padding: '4px 10px', fontSize: '11px', border: 'none', background: activeTab === 'inspector' ? undefined : 'transparent' }}
            >
              <Eye size={12} style={{ marginRight: '4px' }} />
              Node Inspector {selectedNodeId ? `(${selectedNodeId})` : ''}
            </button>
          </div>
        </div>

        {activeTab === 'console' && (
          <button onClick={onClearLogs} className="btn" style={{ padding: '4px 8px', fontSize: '11px', border: 'none' }} title="Clear Logs">
            <Trash2 size={12} />
            Clear Logs
          </button>
        )}
      </div>

      {/* Panel Body */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {activeTab === 'console' ? (
          <div className="logs-content">
            {logs.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '40px', fontSize: '12px' }}>
                No active execution traces. Click "Run Flow" to execute the pipeline.
              </div>
            ) : (
              logs.map((log, index) => (
                <div key={index} className={`log-item log-${log.level || 'info'}`}>
                  <span className="log-time">[{log.timestamp}]</span>
                  {log.nodeId && (
                    <span
                      className="log-node"
                      style={{ cursor: 'pointer', textDecoration: 'underline' }}
                      onClick={() => onSelectNode(log.nodeId)}
                      title="Select this node"
                    >
                      {log.nodeLabel || log.nodeId}:
                    </span>
                  )}
                  <span className="log-msg">{log.message}</span>
                </div>
              ))
            )}
            <div ref={consoleBottomRef} />
          </div>
        ) : (
          <div style={{ flex: 1, display: 'flex', background: '#090a0d', overflow: 'hidden' }}>
            {/* Left Selection list */}
            <div style={{ width: '220px', borderRight: '1px solid var(--border-color)', overflowY: 'auto', padding: '10px' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>
                Workflow Nodes
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {nodes.map((n) => {
                  const hasResult = nodeResults[n.id] !== undefined;
                  const isNodeSelected = selectedNodeId === n.id;
                  return (
                    <button
                      key={n.id}
                      onClick={() => onSelectNode(n.id)}
                      style={{
                        background: isNodeSelected ? 'var(--border-color)' : 'transparent',
                        border: 'none',
                        color: hasResult ? 'var(--text-primary)' : 'var(--text-muted)',
                        padding: '6px 8px',
                        borderRadius: '4px',
                        textAlign: 'left',
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between'
                      }}
                    >
                      <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{n.label}</span>
                      {hasResult && (
                        <span style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          background: nodeResults[n.id]?.skipped ? 'var(--text-muted)' : 'var(--accent-emerald)'
                        }}></span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right JSON Preview */}
            <div style={{ flex: 1, padding: '15px', overflowY: 'auto', fontFamily: 'Fira Code, monospace', fontSize: '12px' }}>
              {selectedNode ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', marginBottom: '12px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--accent-cyan)' }}>{selectedNode.label} ({selectedNode.type})</span>
                    <span style={{ color: 'var(--text-muted)' }}>ID: {selectedNode.id}</span>
                  </div>

                  {selectedNodeResult ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {selectedNodeResult.resolvedPrompt && (
                        <div>
                          <div style={{ color: 'var(--text-secondary)', fontWeight: 500, marginBottom: '4px' }}>Resolved Prompt:</div>
                          <pre style={{ background: '#13151b', padding: '10px', borderRadius: '6px', overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                            {selectedNodeResult.resolvedPrompt}
                          </pre>
                        </div>
                      )}

                      {selectedNodeResult.error ? (
                        <div>
                          <div style={{ color: 'var(--accent-rose)', fontWeight: 500, marginBottom: '4px' }}>Error Details:</div>
                          <pre style={{ background: 'rgba(244, 63, 94, 0.1)', border: '1px solid rgba(244, 63, 94, 0.2)', padding: '10px', borderRadius: '6px', color: 'var(--accent-rose)', overflowX: 'auto' }}>
                            {selectedNodeResult.error}
                          </pre>
                        </div>
                      ) : (
                        <div>
                          <div style={{ color: 'var(--accent-emerald)', fontWeight: 500, marginBottom: '4px' }}>Execution Output:</div>
                          <pre style={{ background: '#13151b', padding: '10px', borderRadius: '6px', overflowX: 'auto', whiteSpace: 'pre-wrap' }}>
                            {typeof selectedNodeResult.output === 'object'
                              ? JSON.stringify(selectedNodeResult.output, null, 2)
                              : selectedNodeResult.output}
                          </pre>
                        </div>
                      )}

                      <div>
                        <div style={{ color: 'var(--text-secondary)', fontWeight: 500, marginBottom: '4px' }}>Full Node State:</div>
                        <pre style={{ background: '#13151b', padding: '10px', borderRadius: '6px', color: 'var(--text-muted)', overflowX: 'auto' }}>
                          {JSON.stringify(selectedNodeResult, null, 2)}
                        </pre>
                      </div>
                    </div>
                  ) : (
                    <div style={{ color: 'var(--text-muted)', fontStyle: 'italic', marginTop: '20px' }}>
                      This node has not been executed yet. Run the workflow to inspect outputs.
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ color: 'var(--text-muted)', textAlign: 'center', marginTop: '40px', fontStyle: 'italic' }}>
                  Select a node from the canvas or the list on the left to inspect its execution outputs.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
