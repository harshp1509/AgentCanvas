import React, { useState, useRef, useEffect } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import Canvas from './components/Canvas';
import ConfigPanel from './components/ConfigPanel';
import ExecutionPanel from './components/ExecutionPanel';
import { templates } from './utils/templates';
import {
  resolveTemplate,
  evaluateCondition,
  executeHttpRequest,
  generateSimulatedAgentResponse,
  delay
} from './utils/workflowEngine';

export default function App() {
  // Graph States
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  
  // Selection States
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);

  // Execution States
  const [isRunning, setIsRunning] = useState(false);
  const [runningNodeId, setRunningNodeId] = useState(null);
  const [visitedNodeIds, setVisitedNodeIds] = useState([]);
  const [nodeResults, setNodeResults] = useState({});
  const [logs, setLogs] = useState([]);

  // Ref to cancel execution loop
  const isRunningRef = useRef(false);

  // Load standard template on startup
  useEffect(() => {
    if (templates.researcher) {
      handleLoadTemplate(templates.researcher);
    }
  }, []);

  const addLog = (nodeId, nodeLabel, message, level = 'info') => {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs((prev) => [
      ...prev,
      { timestamp, nodeId, nodeLabel, message, level }
    ]);
  };

  // Node operations
  const handleAddNode = (type, label, position, defaultData) => {
    const id = `${type}-${Date.now().toString().slice(-4)}`;
    const newNode = {
      id,
      type,
      label: `${label} (${id})`,
      position,
      data: { ...defaultData }
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
  };

  const handleMoveNode = (nodeId, position) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, position } : n))
    );
  };

  const handleDeleteNode = (nodeId) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) => prev.filter((e) => e.source !== nodeId && e.target !== nodeId));
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }
  };

  const handleUpdateNodeData = (nodeId, data) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, data } : n))
    );
  };

  const handleUpdateNodeLabel = (nodeId, label) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, label } : n))
    );
  };

  // Edge operations
  const handleConnect = (source, sourceHandle, target, targetHandle) => {
    const edgeId = `e-${source}-${sourceHandle}-${target}-${targetHandle}`;
    
    // Check if duplicate connection exists
    const duplicate = edges.find(
      (e) =>
        e.source === source &&
        e.sourceHandle === sourceHandle &&
        e.target === target &&
        e.targetHandle === targetHandle
    );
    if (duplicate) return;

    const newEdge = {
      id: edgeId,
      source,
      sourceHandle,
      target,
      targetHandle
    };

    // UX Rule: Only allow one connection per input handle.
    // Clean up existing connections to the target handle before attaching new one.
    setEdges((prev) =>
      prev
        .filter((e) => !(e.target === target && e.targetHandle === targetHandle))
        .concat(newEdge)
    );
  };

  const handleDeleteEdge = (edgeId) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
    if (selectedEdgeId === edgeId) {
      setSelectedEdgeId(null);
    }
  };

  // Canvas Actions
  const handleClearCanvas = () => {
    if (window.confirm("Are you sure you want to clear the canvas?")) {
      setNodes([]);
      setEdges([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      handleStopExecution();
      setVisitedNodeIds([]);
      setNodeResults({});
      setLogs([]);
    }
  };

  const handleLoadTemplate = (template) => {
    // Deep clone template structures to avoid mutation side-effects
    const clonedNodes = JSON.parse(JSON.stringify(template.nodes));
    const clonedEdges = JSON.parse(JSON.stringify(template.edges));
    
    setNodes(clonedNodes);
    setEdges(clonedEdges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    
    // Reset execution
    handleStopExecution();
    setVisitedNodeIds([]);
    setNodeResults({});
    setLogs([]);
    
    addLog(null, null, `Loaded workflow template: ${template.name}`, 'info');
  };

  const handleImportCanvas = (importedNodes, importedEdges) => {
    setNodes(importedNodes);
    setEdges(importedEdges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    
    handleStopExecution();
    setVisitedNodeIds([]);
    setNodeResults({});
    setLogs([]);
    
    addLog(null, null, "Imported workflow JSON successfully", 'success');
  };

  const handleExportCanvas = () => {
    if (nodes.length === 0) {
      alert("Canvas is empty. Nothing to export.");
      return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ nodes, edges }, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `agentcanvas-workflow-${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    addLog(null, null, "Exported workflow configuration JSON", 'info');
  };

  // EXECUTION CORE
  const handleStopExecution = () => {
    isRunningRef.current = false;
    setIsRunning(false);
    setRunningNodeId(null);
    addLog(null, null, "Execution stopped by user", 'warn');
  };

  const handleRunExecution = async () => {
    if (nodes.length === 0) {
      alert("No nodes to execute.");
      return;
    }

    setIsRunning(true);
    isRunningRef.current = true;
    setVisitedNodeIds([]);
    setRunningNodeId(null);
    
    const results = {};
    setNodeResults(results);
    setLogs([]);

    addLog(null, null, "Initializing AgentCanvas execution...", 'info');
    await delay(500);

    // Build incoming edge dependencies map
    // We traverse from roots down
    const visited = new Set();
    const activeQueue = [];

    // Find trigger nodes or standalone nodes with no incoming edges (excluding LLM nodes)
    const incomingEdgesMap = {}; // target -> list of edges
    edges.forEach(e => {
      if (!incomingEdgesMap[e.target]) incomingEdgesMap[e.target] = [];
      incomingEdgesMap[e.target].push(e);
    });

    const triggerNodes = nodes.filter(n => n.type === 'trigger');
    const startNodes = triggerNodes.length > 0 
      ? triggerNodes 
      : nodes.filter(n => n.type !== 'llm' && (!incomingEdgesMap[n.id] || incomingEdgesMap[n.id].length === 0));

    startNodes.forEach(n => activeQueue.push(n.id));

    if (activeQueue.length === 0) {
      addLog(null, null, "Error: No entry nodes or triggers found in workflow.", 'error');
      setIsRunning(false);
      return;
    }

    addLog(null, null, `Starting path traversal. Queue: [${activeQueue.join(', ')}]`, 'info');

    // Exec loop
    while (activeQueue.length > 0 && isRunningRef.current) {
      const currNodeId = activeQueue.shift();
      const node = nodes.find(n => n.id === currNodeId);
      if (!node) continue;

      setRunningNodeId(currNodeId);
      addLog(node.id, node.label, "Node execution started", 'info');
      await delay(800); // Visual step delay

      if (!isRunningRef.current) break;

      // 1. Determine if this node should be skipped
      // A node is skipped if all its active control paths are skipped.
      let isSkipped = false;
      const parents = (incomingEdgesMap[currNodeId] || []).filter(edge => {
        const pNode = nodes.find(n => n.id === edge.source);
        return pNode && pNode.type !== 'llm';
      });
      if (parents.length > 0) {
        const pathStates = parents.map(edge => {
          const parentResult = results[edge.source];
          if (!parentResult) return 'pending'; // Safe fallback
          if (parentResult.skipped) return 'skipped';

          // Branch validation for logic router parent
          const parentNode = nodes.find(n => n.id === edge.source);
          if (parentNode && parentNode.type === 'router') {
            const cond = parentResult.conditionResult;
            if (edge.sourceHandle === 'true' && cond === false) return 'skipped';
            if (edge.sourceHandle === 'false' && cond === true) return 'skipped';
          }
          return 'active';
        });

        if (pathStates.every(s => s === 'skipped')) {
          isSkipped = true;
        }
      }

      if (isSkipped) {
        results[currNodeId] = {
          skipped: true,
          output: "Skipped (preceding execution path inactive)"
        };
        setNodeResults({ ...results });
        setVisitedNodeIds(prev => [...prev, currNodeId]);
        addLog(node.id, node.label, "Skipped: Preceding execution path did not resolve to this node", 'warn');
      } else {
        // 2. Resolve input data variables
        const parentInputs = {};
        parents.forEach(edge => {
          const parentNode = nodes.find(n => n.id === edge.source);
          if (!parentNode) return;
          const labelClean = parentNode.label.split(' (')[0].replace(/\s+/g, '').toLowerCase(); // e.g. coderagent
          const val = results[edge.source];
          
          if (val && !val.skipped) {
            parentInputs[edge.targetHandle] = val.output;
            parentInputs[edge.source] = val.output;
            parentInputs[labelClean] = val.output;
            parentInputs['output'] = val.output; // general fallback
            if (typeof val.output === 'string') {
              parentInputs['code'] = val.output; // Coder helper
            }
          }
        });

        // 3. RUN NODE SPECIFIC SIMULATIONS
        try {
          let outputValue = "";
          let conditionResult = null;
          let resolvedPrompt = "";

          switch (node.type) {
            case 'trigger':
              outputValue = node.data?.triggerValue || "";
              addLog(node.id, node.label, `Trigger payload loaded: "${outputValue}"`, 'success');
              break;

            case 'llm':
              outputValue = {
                provider: node.data.provider,
                model: node.data.model,
                temperature: node.data.temperature,
                maxTokens: node.data.maxTokens
              };
              addLog(node.id, node.label, `Loaded configuration: ${node.data.provider} - ${node.data.model}`, 'success');
              break;

            case 'http':
              addLog(node.id, node.label, `Fetching URL: ${node.data.url}...`, 'info');
              const httpResponse = await executeHttpRequest(node.data);
              if (httpResponse.error) {
                if (httpResponse.isFallback) {
                  addLog(node.id, node.label, `Network failure (CORS/SSL). Activated mock simulation weather API`, 'warn');
                } else {
                  throw new Error(httpResponse.error);
                }
              }
              outputValue = httpResponse.data;
              addLog(node.id, node.label, `HTTP Status ${httpResponse.status || 200}: Completed API call`, 'success');
              break;

            case 'agent':
              // Find connected LLM node
              const llmEdge = edges.find(e => e.target === currNodeId && e.targetHandle === 'llm');
              let llmConfig = null;
              if (llmEdge) {
                const llmNode = nodes.find(n => n.id === llmEdge.source);
                if (llmNode) {
                  llmConfig = llmNode.data;
                }
              }

              // Resolve prompt templates
              resolvedPrompt = resolveTemplate(node.data.promptTemplate, results);
              addLog(node.id, node.label, `Resolved template prompt. Dispatching task...`, 'info');

              // Run simulation
              outputValue = await generateSimulatedAgentResponse(
                node.data.role,
                resolvedPrompt,
                llmConfig
              );
              addLog(node.id, node.label, `Agent completed thinking trace and response.`, 'success');
              break;

            case 'tool':
              addLog(node.id, node.label, `Invoking MCP Tool action: ${node.data.toolType}`, 'info');
              await delay(1000);
              outputValue = node.data.simulatedResponse || "Success";
              addLog(node.id, node.label, `MCP action executed successfully.`, 'success');
              break;

            case 'router':
              conditionResult = evaluateCondition(node.data.condition, parentInputs);
              outputValue = parentInputs.in || parentInputs.output || "";
              addLog(node.id, node.label, `Checked rule: (${node.data.condition}). Outcome: ${conditionResult}`, 'success');
              break;

            default:
              outputValue = "Default run complete";
          }

          results[currNodeId] = {
            output: outputValue,
            conditionResult,
            resolvedPrompt,
            skipped: false
          };
          setNodeResults({ ...results });
          setVisitedNodeIds(prev => [...prev, currNodeId]);

        } catch (error) {
          results[currNodeId] = {
            error: error.message,
            skipped: false
          };
          setNodeResults({ ...results });
          setVisitedNodeIds(prev => [...prev, currNodeId]);
          addLog(node.id, node.label, `Execution failed: ${error.message}`, 'error');
        }
      }

      visited.add(currNodeId);

      // 4. Downstream Scheduling
      // Find children: nodes connected where source is currNode
      const childrenEdges = edges.filter(e => e.source === currNodeId);
      childrenEdges.forEach(edge => {
        const childId = edge.target;
        
        // Skip scheduling LLM configuration nodes
        const childNode = nodes.find(n => n.id === childId);
        if (childNode && childNode.type === 'llm') return;

        // Verify if all parent dependencies for this child node are satisfied (ignoring static LLM config nodes)
        const childParents = incomingEdgesMap[childId] || [];
        const executionParents = childParents.filter(pEdge => {
          const pNode = nodes.find(n => n.id === pEdge.source);
          return pNode && pNode.type !== 'llm';
        });
        const allParentsVisited = executionParents.every(pEdge => visited.has(pEdge.source));
        
        if (allParentsVisited && !activeQueue.includes(childId) && !visited.has(childId)) {
          activeQueue.push(childId);
        }
      });

      await delay(300);
    }

    setRunningNodeId(null);
    setIsRunning(false);
    isRunningRef.current = false;
    addLog(null, null, "Workflow execution finished.", 'success');
  };

  // Keyboard support for deleting items when selected
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        // Prevent deleting if typing in text inputs
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
          return;
        }
        
        if (selectedNodeId) {
          handleDeleteNode(selectedNodeId);
        } else if (selectedEdgeId) {
          handleDeleteEdge(selectedEdgeId);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNodeId, selectedEdgeId, nodes, edges]);

  // Find currently selected node details
  const selectedNode = nodes.find(n => n.id === selectedNodeId);

  return (
    <div className="app-container">
      {/* Top Navbar */}
      <Header
        isRunning={isRunning}
        onRun={handleRunExecution}
        onStop={handleStopExecution}
        onClear={handleClearCanvas}
        onLoadTemplate={handleLoadTemplate}
        onImport={handleImportCanvas}
        onExport={handleExportCanvas}
      />

      <div className="main-content">
        {/* Left Drag & Drop Blocks Sidebar */}
        <Sidebar />

        {/* Central SVG Canvas Workspace */}
        <Canvas
          nodes={nodes}
          edges={edges}
          selectedNodeId={selectedNodeId}
          selectedEdgeId={selectedEdgeId}
          runningNodeId={runningNodeId}
          visitedNodeIds={visitedNodeIds}
          nodeResults={nodeResults}
          onSelectNode={setSelectedNodeId}
          onSelectEdge={setSelectedEdgeId}
          onDeleteNode={handleDeleteNode}
          onDeleteEdge={handleDeleteEdge}
          onMoveNode={handleMoveNode}
          onConnect={handleConnect}
          onAddNode={handleAddNode}
        />

        {/* Right Settings Configuration Drawer */}
        {selectedNode && (
          <ConfigPanel
            node={selectedNode}
            onClose={() => setSelectedNodeId(null)}
            onChangeNodeData={handleUpdateNodeData}
            onChangeNodeLabel={handleUpdateNodeLabel}
          />
        )}

        {/* Bottom Logging & JSON Inspector Terminal */}
        <ExecutionPanel
          isRunning={isRunning}
          logs={logs}
          nodeResults={nodeResults}
          selectedNodeId={selectedNodeId}
          nodes={nodes}
          onClearLogs={() => setLogs([])}
          onSelectNode={setSelectedNodeId}
        />
      </div>
    </div>
  );
}
