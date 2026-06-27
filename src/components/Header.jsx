import React, { useRef } from 'react';
import { Play, Square, Download, Upload, Trash2, Layers, Sparkles } from 'lucide-react';
import { templates } from '../utils/templates';

export default function Header({
  isRunning,
  onRun,
  onStop,
  onClear,
  onLoadTemplate,
  onImport,
  onExport
}) {
  const fileInputRef = useRef(null);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        if (data.nodes && data.edges) {
          onImport(data.nodes, data.edges);
        } else {
          alert("Invalid workflow format. Missing nodes or edges.");
        }
      } catch (err) {
        alert("Failed to parse JSON file: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  const handleTemplateChange = (e) => {
    const val = e.target.value;
    if (val && templates[val]) {
      onLoadTemplate(templates[val]);
      e.target.value = ''; // Reset dropdown
    }
  };

  return (
    <header className="app-header">
      <div className="brand">
        <div className="brand-logo">
          <Layers size={18} />
        </div>
        <span className="brand-title">AgentCanvas</span>
      </div>

      <div className="header-controls">
        {/* Templates Dropdown */}
        <select onChange={handleTemplateChange} className="select-control" defaultValue="">
          <option value="" disabled>Load Demo Template...</option>
          {Object.entries(templates).map(([key, value]) => (
            <option key={key} value={key}>
              {value.name}
            </option>
          ))}
        </select>

        <div className="hud-divider" style={{ height: '24px' }}></div>

        {/* Import / Export */}
        <button onClick={handleImportClick} className="btn" title="Import JSON workflow">
          <Upload size={15} />
          Import
        </button>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".json"
          style={{ display: 'none' }}
        />

        <button onClick={onExport} className="btn" title="Export workflow to JSON">
          <Download size={15} />
          Export
        </button>

        <button onClick={onClear} className="btn text-danger" title="Clear Canvas">
          <Trash2 size={15} />
          Clear
        </button>

        <div className="hud-divider" style={{ height: '24px' }}></div>

        {/* Run Controls */}
        {isRunning ? (
          <button onClick={onStop} className="btn btn-stop" title="Stop Workflow Execution">
            <Square size={15} fill="white" />
            Stop
          </button>
        ) : (
          <button onClick={onRun} className="btn btn-primary" title="Execute Workflow">
            <Play size={15} fill="white" />
            Run Flow
          </button>
        )}
      </div>
    </header>
  );
}
