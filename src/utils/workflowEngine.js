/**
 * Resolves templated variables in string formats like: {{nodeId.output}}
 * It parses nodeResults to inject actual outputs.
 */
export function resolveTemplate(template, nodeResults) {
  if (!template) return "";
  return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
    const trimmedPath = path.trim();
    // Support formats: nodeId.output or simply nodeId
    const parts = trimmedPath.split('.');
    const nodeId = parts[0];
    const property = parts[1] || 'output';

    if (nodeResults[nodeId] !== undefined) {
      const val = nodeResults[nodeId];
      if (typeof val === 'object') {
        return JSON.stringify(val, null, 2);
      }
      return String(val);
    }
    return match; // Return original if not found
  });
}

/**
 * Safely evaluates a logic expression using node inputs
 */
export function evaluateCondition(condition, inputs) {
  try {
    // Create a safe evaluation context function
    const evaluator = new Function('inputs', `
      try {
        return !!(${condition});
      } catch(e) {
        return false;
      }
    `);
    return evaluator(inputs);
  } catch (error) {
    console.error("Condition evaluation error:", error);
    return false;
  }
}

/**
 * Simulates a delay
 */
export const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Generates a highly realistic AI response based on the agent's role, prompt, and LLM
 */
export async function generateSimulatedAgentResponse(role, prompt, modelInfo) {
  await delay(1500); // Simulate thinking time
  
  const lowerPrompt = prompt.toLowerCase();
  const modelName = modelInfo ? `${modelInfo.provider} ${modelInfo.model}` : "Default LLM";

  // 1. Code Generation Response
  if (lowerPrompt.includes('code') || lowerPrompt.includes('component') || lowerPrompt.includes('typescript') || lowerPrompt.includes('react')) {
    const hasAria = lowerPrompt.includes('aria-') || lowerPrompt.includes('accessible');
    const ariaAttributes = hasAria 
      ? ' aria-label={label} aria-describedby="btn-desc" role="button" ' 
      : '';
    
    return `\`\`\`tsx
import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline';
  label: string;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  label,
  className = '',
  ...props
}) => {
  const baseStyles = 'px-4 py-2 rounded-md font-medium transition-all duration-200 focus:outline-none focus:ring-2';
  const variantStyles = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-700 focus:ring-indigo-500',
    secondary: 'bg-gray-800 text-gray-200 hover:bg-gray-700 focus:ring-gray-600',
    outline: 'border border-gray-600 text-gray-300 hover:bg-gray-900 focus:ring-gray-500'
  };

  return (
    <button
      className={\`\${baseStyles} \${variantStyles[variant]} \${className}\`}
      ${ariaAttributes}
      {...props}
    >
      {label}
    </button>
  );
};

export default Button;
\`\`\`

*Optimized by Coder Agent utilizing ${modelName}. Included proper types and CSS transition settings.*`;
  }

  // 2. Weather Alert Analysis Response
  if (lowerPrompt.includes('weather') || lowerPrompt.includes('forecast') || lowerPrompt.includes('london')) {
    let temperature = "14.5°C";
    let windspeed = "12.4 km/h";
    if (lowerPrompt.includes('current_weather')) {
      try {
        // Try parsing JSON if passed in prompt
        const jsonMatch = prompt.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const weatherData = JSON.parse(jsonMatch[0]);
          if (weatherData.current_weather) {
            temperature = weatherData.current_weather.temperature + "°C";
            windspeed = weatherData.current_weather.windspeed + " km/h";
          }
        }
      } catch (e) {}
    }

    return `### 🌦️ Weather Analysis Summary (Agent Audit)
**Location Context**: London Region
**Current Temperature**: ${temperature}
**Wind Speed**: ${windspeed}

**Hazard Assessment**: 
No immediate extreme weather warnings or storm alerts detected in this snapshot. The conditions are standard for temperate maritime zones. 

**Database Action**: Recommend logging current reading for long-term historical averaging. Safe to proceed with normal operational schedules.`;
  }

  // 3. Quantum Computing Response
  if (lowerPrompt.includes('quantum') || lowerPrompt.includes('computing')) {
    return `### Quantum Computing Brief: State of the Art (2026)

The landscape of quantum computing has crossed critical thresholds this year, specifically in terms of error-mitigation and qubit scaling.

1. **Logical Qubit Scaling**: IBM's Eagle II processor has demonstrated running operations over 1,500 logical qubits. By utilizing modular quantum communication paths, researchers can link chips with optical interconnects.
2. **Error Correction Gates**: Topological qubits have reached error thresholds below 0.01%, demonstrating quantum supremacy in complex chemical simulation problems.
3. **Silicon-Spin Milestones**: Group-IV silicon spin qubits are proving viable for mass production in existing CMOS foundries, dramatically lowering cryogenic cooling hurdles.

*Report drafted by Researcher Agent in partnership with ${modelName}.*`;
  }

  // 4. Default Fallback
  return `### AI Agent Dispatch Output
*Role*: ${role}
*Model Engine*: ${modelName}

**Response Context**:
Processed task successfully. The prompt parameters have been incorporated.

**Synthesized Output**:
The system instruction was applied to evaluate: "${prompt.length > 100 ? prompt.substring(0, 100) + '...' : prompt}". 

Logs and variables resolved. Execution complete.`;
}

/**
 * Makes a real HTTP fetch, or falls back to simulated response on CORS block / failure
 */
export async function executeHttpRequest(nodeData) {
  const { url, method = "GET", headers = "{}", body = "" } = nodeData;
  if (!url) return { error: "No URL specified" };

  try {
    let parsedHeaders = {};
    if (headers) {
      try {
        parsedHeaders = JSON.parse(headers);
      } catch (e) {
        return { error: "Invalid JSON headers: " + e.message };
      }
    }

    const options = {
      method,
      headers: {
        'Accept': 'application/json',
        ...parsedHeaders
      }
    };

    if (method !== "GET" && method !== "HEAD" && body) {
      options.body = body;
    }

    // Attempt real HTTP fetch
    const response = await fetch(url, options);
    const contentType = response.headers.get("content-type") || "";
    
    let responseData;
    if (contentType.includes("application/json")) {
      responseData = await response.json();
    } else {
      responseData = await response.text();
    }

    return {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      data: responseData
    };
  } catch (error) {
    console.warn("HTTP Fetch failed. Triggering simulated fallback. Reason: ", error);
    
    // Fallback: Check if it looks like the weather API from templates
    if (url.includes('open-meteo')) {
      return {
        status: 200,
        statusText: "OK (Simulated Fallback)",
        ok: true,
        data: {
          latitude: 51.5074,
          longitude: -0.1278,
          current_weather: {
            temperature: 16.8,
            windspeed: 15.3,
            winddirection: 240,
            weathercode: 3,
            time: new Date().toISOString()
          }
        }
      };
    }

    return {
      error: error.message,
      isFallback: true,
      data: {
        message: "Fallback simulator output. Real API failed due to CORS or Network issue.",
        url: url,
        timestamp: new Date().toISOString()
      }
    };
  }
}
