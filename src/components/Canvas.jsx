import React, { useState, useRef, useEffect } from 'react';
import { Plus, Minus, Maximize, Trash2, Cpu, Bot, Wrench, GitFork, Globe, Play } from 'lucide-react';

// Static handle helper to determine coordinate on canvas
function getHandleCoordinates(node, handleId) {
  const x = node.position.x;
  const y = node.position.y;
  const w = 220; // Fixed width matching CSS
  
  if (handleId === 'llm') {
    return { x: x + 40, y: y }; // Top offset
  }
  
  // Height approximations
  let h = 100;
  if (node.type === 'trigger') h = 80;
  if (node.type === 'agent') h = 120;
  if (node.type === 'tool') h = 110;
  if (node.type === 'router') h = 120;
  if (node.type === 'http') h = 110;

  if (handleId === 'in') {
    return { x: x, y: y + h / 2 };
  }
  if (handleId === 'out') {
    return { x: x + w, y: y + h / 2 };
  }
  if (handleId === 'true') {
    return { x: x + w, y: y + h * 0.3 };
  }
  if (handleId === 'false') {
    return { x: x + w, y: y + h * 0.7 };
  }

  return { x: x + w / 2, y: y + h / 2 };
}

// Generate cubic Bezier path for connecting edges
function getBezierPath(x1, y1, x2, y2, sourceHandle = 'out', targetHandle = 'in') {
  const dx = Math.abs(x2 - x1);
  let cx1 = x1;
  let cy1 = y1;
  let cx2 = x2;
  let cy2 = y2;
  
  if (sourceHandle === 'out' || sourceHandle === 'true' || sourceHandle === 'false') {
    cx1 += Math.max(dx * 0.4, 50);
  }
  if (targetHandle === 'in') {
    cx2 -= Math.max(dx * 0.4, 50);
  } else if (targetHandle === 'llm') {
    // LLM connection comes from top, bend curve upwards
    cy2 -= Math.max(Math.abs(y2 - y1) * 0.4, 50);
  }
  
  return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
}

export default function Canvas({
  nodes,
  edges,
  selectedNodeId,
  selectedEdgeId,
  runningNodeId,
  visitedNodeIds,
  nodeResults,
  onSelectNode,
  onSelectEdge,
  onDeleteNode,
  onDeleteEdge,
  onMoveNode,
  onConnect,
  onAddNode
}) {
  const [pan, setPan] = useState({ x: 100, y: 100 });
  const [zoom, setZoom] = useState(1);
  const [draggedNode, setDraggedNode] = useState(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [canvasDragStart, setCanvasDragStart] = useState(null);
  
  // Connect handle states
  const [connecting, setConnecting] = useState(null); // { nodeId, handleId, type: 'source'|'target', x, y }
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [hoveredHandle, setHoveredHandle] = useState(null); // { nodeId, handleId }

  const viewportRef = useRef(null);

  // Drag over handler for dropping items from sidebar
  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/agentcanvas-type');
    const label = e.dataTransfer.getData('application/agentcanvas-label');
    const rawData = e.dataTransfer.getData('application/agentcanvas-data');
    
    if (!type || !viewportRef.current) return;
    
    const data = rawData ? JSON.parse(rawData) : {};
    const rect = viewportRef.current.getBoundingClientRect();
    
    // Convert screen coordinates to canvas space based on zoom and pan
    const dropX = (e.clientX - rect.left - pan.x) / zoom;
    const dropY = (e.clientY - rect.top - pan.y) / zoom;
    
    onAddNode(type, label, { x: dropX - 110, y: dropY - 50 }, data);
  };

  // Node Dragging Logic
  const handleNodeMouseDown = (e, node) => {
    e.stopPropagation();
    onSelectNode(node.id);
    onSelectEdge(null);
    
    // Only drag on left click
    if (e.button !== 0) return;
    
    setDraggedNode(node);
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      nodeX: node.position.x,
      nodeY: node.position.y
    });
  };

  // Canvas Viewport Pan Logic
  const handleCanvasMouseDown = (e) => {
    // Only pan if clicking on background or middle click
    if (e.button === 0 && e.target.classList.contains('canvas-viewport') || e.button === 1) {
      onSelectNode(null);
      onSelectEdge(null);
      setCanvasDragStart({
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y
      });
      e.preventDefault();
    }
  };

  // Shared Mouse Move Handler (Node move + Panning + Temp connection line)
  const handleMouseMove = (e) => {
    if (draggedNode && dragStart) {
      const dx = (e.clientX - dragStart.x) / zoom;
      const dy = (e.clientY - dragStart.y) / zoom;
      onMoveNode(draggedNode.id, {
        x: Math.round(dragStart.nodeX + dx),
        y: Math.round(dragStart.nodeY + dy)
      });
    } else if (canvasDragStart) {
      const dx = e.clientX - canvasDragStart.x;
      const dy = e.clientY - canvasDragStart.y;
      setPan({
        x: canvasDragStart.panX + dx,
        y: canvasDragStart.panY + dy
      });
    }

    if (connecting && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      // Mouse position in canvas coordinates
      const mx = (e.clientX - rect.left - pan.x) / zoom;
      const my = (e.clientY - rect.top - pan.y) / zoom;
      setMousePos({ x: mx, y: my });

      // Detect handle hover mathematically since browser mouse pointer capture during drag
      // blocks standard mouseenter / mouseleave triggers.
      let nearest = null;
      let minDistance = 24; // 24px proximity threshold

      nodes.forEach(node => {
        if (node.id === connecting.nodeId) return;

        const handles = [];
        if (node.type !== 'trigger' && node.type !== 'llm') {
          handles.push('in');
        }
        if (node.type === 'agent') {
          handles.push('llm');
        }

        handles.forEach(handleId => {
          const coords = getHandleCoordinates(node, handleId);
          const dist = Math.hypot(coords.x - mx, coords.y - my);
          if (dist < minDistance) {
            minDistance = dist;
            nearest = { nodeId: node.id, handleId };
          }
        });
      });

      setHoveredHandle(nearest);
    }
  };

  const handleMouseUp = () => {
    if (draggedNode) setDraggedNode(null);
    if (canvasDragStart) setCanvasDragStart(null);
    
    // If we were connecting and release mouse
    if (connecting) {
      if (hoveredHandle && hoveredHandle.nodeId !== connecting.nodeId) {
        // Successful connection
        onConnect(
          connecting.nodeId,
          connecting.handleId,
          hoveredHandle.nodeId,
          hoveredHandle.handleId
        );
      }
      setConnecting(null);
      setHoveredHandle(null);
    }
  };

  // Zoom on mouse wheel
  const handleWheel = (e) => {
    e.preventDefault();
    if (!viewportRef.current) return;
    
    const rect = viewportRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Canvas coordinate of mouse before zoom
    const cx = (mouseX - pan.x) / zoom;
    const cy = (mouseY - pan.y) / zoom;

    const zoomIntensity = 0.08;
    const nextZoom = e.deltaY < 0 
      ? Math.min(zoom * (1 + zoomIntensity), 2)
      : Math.max(zoom * (1 - zoomIntensity), 0.25);

    setZoom(nextZoom);
    // Adjust pan so mouse cursor remains in same canvas position
    setPan({
      x: mouseX - cx * nextZoom,
      y: mouseY - cy * nextZoom
    });
  };

  // Zoom Control Utilities
  const zoomIn = () => {
    setZoom(z => Math.min(z + 0.1, 2));
  };
  const zoomOut = () => {
    setZoom(z => Math.max(z - 0.1, 0.25));
  };
  const zoomReset = () => {
    setZoom(1);
    setPan({ x: 100, y: 100 });
  };

  // Connection Drag Initiation
  const startConnection = (e, nodeId, handleId, type) => {
    e.stopPropagation();
    e.preventDefault();
    const coords = getHandleCoordinates(nodes.find(n => n.id === nodeId), handleId);
    setConnecting({
      nodeId,
      handleId,
      type,
      x: coords.x,
      y: coords.y
    });
    setMousePos({ x: coords.x, y: coords.y });
  };

  // Attach global mouse listeners for dragging outside container
  useEffect(() => {
    if (draggedNode || canvasDragStart || connecting) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggedNode, canvasDragStart, connecting, hoveredHandle, zoom, pan]);

  // Helpers for visual icons
  const getNodeIcon = (type) => {
    switch (type) {
      case 'trigger': return <Play size={13} fill="currentColor" />;
      case 'llm': return <Cpu size={13} />;
      case 'agent': return <Bot size={13} />;
      case 'tool': return <Wrench size={13} />;
      case 'router': return <GitFork size={13} />;
      case 'http': return <Globe size={13} />;
      default: return null;
    }
  };

  // Check if a node is running, succeeded, or skipped
  const getNodeStatus = (nodeId) => {
    if (runningNodeId === nodeId) return 'running';
    if (visitedNodeIds.includes(nodeId)) {
      // Check if it was skipped or success
      const result = nodeResults[nodeId];
      if (result && result.skipped) return 'skipped';
      return 'success';
    }
    return 'idle';
  };

  return (
    <div
      className="canvas-viewport"
      ref={viewportRef}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onMouseDown={handleCanvasMouseDown}
      onWheel={handleWheel}
    >
      {/* Zoom / Pan HUD */}
      <div className="canvas-hud">
        <button onClick={zoomIn} className="hud-button" title="Zoom In">
          <Plus size={16} />
        </button>
        <button onClick={zoomOut} className="hud-button" title="Zoom Out">
          <Minus size={16} />
        </button>
        <span className="hud-zoom-text">{Math.round(zoom * 100)}%</span>
        <div className="hud-divider"></div>
        <button onClick={zoomReset} className="hud-button" title="Reset View">
          <Maximize size={16} />
        </button>
      </div>

      {nodes.length === 0 && (
        <div className="welcome-overlay">
          <h3>Welcome to AgentCanvas</h3>
          <p>Create autonomous multi-agent systems and APIs visualising workflows in real-time.</p>
          <ul>
            <li>Load a demo workflow from the top dropdown.</li>
            <li>Drag nodes from the left sidebar onto the grid.</li>
            <li>Connect output handles (right) to input handles (left).</li>
            <li>Configure nodes by clicking on them.</li>
            <li>Click <strong>Run Flow</strong> to watch execution sequence.</li>
          </ul>
        </div>
      )}

      {/* Pannable and Zoomable Wrapper */}
      <div
        className="canvas-transform"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
        }}
      >
        <div className="canvas-grid"></div>

        {/* SVG overlay for drawing paths */}
        <svg className="canvas-svg">
          {/* Defined arrows */}
          <defs>
            <marker
              id="arrow-success"
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--accent-emerald)" />
            </marker>
            <marker
              id="arrow-default"
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--text-muted)" />
            </marker>
            <marker
              id="arrow-selected"
              viewBox="0 0 10 10"
              refX="6"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--accent-cyan)" />
            </marker>
          </defs>

          {/* Render Connections */}
          {edges.map((edge) => {
            const srcNode = nodes.find((n) => n.id === edge.source);
            const tgtNode = nodes.find((n) => n.id === edge.target);
            if (!srcNode || !tgtNode) return null;

            const start = getHandleCoordinates(srcNode, edge.sourceHandle);
            const end = getHandleCoordinates(tgtNode, edge.targetHandle);

            const isSelected = selectedEdgeId === edge.id;
            const isVisited = visitedNodeIds.includes(edge.source) && visitedNodeIds.includes(edge.target);
            const isExecuting = runningNodeId === edge.source;

            let pathClass = "connection-path";
            let marker = "url(#arrow-default)";

            if (isSelected) {
              pathClass += " selected";
              marker = "url(#arrow-selected)";
            } else if (isExecuting) {
              pathClass += " active";
            } else if (isVisited) {
              // Check if output actually went to this branch (in case of Router true/false)
              const srcResult = nodeResults[edge.source];
              const routerConditionPassed = srcResult && srcResult.conditionResult;
              
              if (srcNode.type === 'router') {
                if (
                  (edge.sourceHandle === 'true' && routerConditionPassed === true) ||
                  (edge.sourceHandle === 'false' && routerConditionPassed === false)
                ) {
                  pathClass += " visited";
                  marker = "url(#arrow-success)";
                }
              } else {
                pathClass += " visited";
                marker = "url(#arrow-success)";
              }
            }

            const d = getBezierPath(start.x, start.y, end.x, end.y, edge.sourceHandle, edge.targetHandle);

            return (
              <g key={edge.id}>
                {/* Thick invisible path for easy clicking */}
                <path
                  d={d}
                  className="connection-path-interaction"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectEdge(edge.id);
                    onSelectNode(null);
                  }}
                />
                {/* Visual path */}
                <path
                  d={d}
                  className={pathClass}
                  markerEnd={marker}
                />
              </g>
            );
          })}

          {/* Render Temporary drag-to-connect line */}
          {connecting && (
            <path
              d={getBezierPath(connecting.x, connecting.y, mousePos.x, mousePos.y, connecting.handleId, 'in')}
              className="temp-path"
            />
          )}
        </svg>

        {/* Render Nodes */}
        {nodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          const status = getNodeStatus(node.id);
          const isExecuting = status === 'running';

          let nodeClass = `canvas-node node-${node.type}`;
          if (isSelected) nodeClass += " selected";
          if (isExecuting) nodeClass += " active-executing";
          if (status === 'success') nodeClass += " visited-success";
          if (status === 'skipped') nodeClass += " visited-skipped";

          // Compute sub-label descriptions
          let subText = "";
          if (node.type === 'trigger') subText = `Payload: ${node.data?.triggerValue || "None"}`;
          else if (node.type === 'llm') subText = `${node.data?.provider} - ${node.data?.model}`;
          else if (node.type === 'agent') subText = `Role: ${node.data?.role || "Agent"}`;
          else if (node.type === 'tool') subText = `MCP: ${node.data?.toolType || "Custom"}`;
          else if (node.type === 'router') subText = `Branch: ${node.data?.condition || ""}`;
          else if (node.type === 'http') subText = `${node.data?.method} - ${node.data?.url ? new URL(node.data.url).pathname : ""}`;

          return (
            <div
              key={node.id}
              className={nodeClass}
              style={{
                left: node.position.x,
                top: node.position.y
              }}
              onMouseDown={(e) => handleNodeMouseDown(e, node)}
            >
              {/* Node Header */}
              <div className="node-header">
                <div className="node-header-left">
                  <div className={`node-icon-wrapper ${node.type}`}>
                    {getNodeIcon(node.type)}
                  </div>
                  <span className="node-header-title">{node.label}</span>
                </div>
                <button
                  className="delete-node-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteNode(node.id);
                  }}
                  title="Delete node"
                >
                  <Trash2 size={13} />
                </button>
              </div>

              {/* Node Body */}
              <div className="node-body">
                <div style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                  {subText}
                </div>
                
                {/* Node Status Badge */}
                <div className="node-status-badge" style={{ marginTop: '8px' }}>
                  <div className={`node-status-dot ${status}`}></div>
                  <span style={{ fontSize: '10px', textTransform: 'capitalize' }}>{status}</span>
                </div>
              </div>

              {/* Port Handles */}
              {/* 1. Target inputs (usually left side) */}
              {node.type !== 'trigger' && node.type !== 'llm' && (
                <div
                  className="node-handle handle-input"
                  style={hoveredHandle && hoveredHandle.nodeId === node.id && hoveredHandle.handleId === 'in' ? { background: 'var(--node-accent)', borderColor: 'var(--text-primary)', transform: 'translateY(-50%) scale(1.4)' } : {}}
                  onMouseDown={(e) => startConnection(e, node.id, 'in', 'target')}
                  onMouseEnter={() => setHoveredHandle({ nodeId: node.id, handleId: 'in' })}
                  onMouseLeave={() => setHoveredHandle(null)}
                />
              )}

              {/* LLM connection port for Agents (top handle) */}
              {node.type === 'agent' && (
                <>
                  <div
                    className="node-handle handle-llm-input"
                    style={hoveredHandle && hoveredHandle.nodeId === node.id && hoveredHandle.handleId === 'llm' ? { background: 'var(--node-accent)', borderColor: 'var(--text-primary)', transform: 'scale(1.4)' } : {}}
                    onMouseDown={(e) => startConnection(e, node.id, 'llm', 'target')}
                    onMouseEnter={() => setHoveredHandle({ nodeId: node.id, handleId: 'llm' })}
                    onMouseLeave={() => setHoveredHandle(null)}
                  />
                  <div className="handle-label label-llm">llm</div>
                </>
              )}

              {/* 2. Source outputs (usually right side) */}
              {node.type !== 'router' && (
                <div
                  className="node-handle handle-output"
                  onMouseDown={(e) => startConnection(e, node.id, 'out', 'source')}
                  onMouseEnter={() => setHoveredHandle({ nodeId: node.id, handleId: 'out' })}
                  onMouseLeave={() => setHoveredHandle(null)}
                />
              )}

              {/* Router multiple output ports */}
              {node.type === 'router' && (
                <>
                  {/* True Handle */}
                  <div
                    className="node-handle handle-router-true"
                    onMouseDown={(e) => startConnection(e, node.id, 'true', 'source')}
                    onMouseEnter={() => setHoveredHandle({ nodeId: node.id, handleId: 'true' })}
                    onMouseLeave={() => setHoveredHandle(null)}
                  />
                  <div className="handle-label label-router-true">Pass</div>

                  {/* False Handle */}
                  <div
                    className="node-handle handle-router-false"
                    onMouseDown={(e) => startConnection(e, node.id, 'false', 'source')}
                    onMouseEnter={() => setHoveredHandle({ nodeId: node.id, handleId: 'false' })}
                    onMouseLeave={() => setHoveredHandle(null)}
                  />
                  <div className="handle-label label-router-false">Fail</div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
