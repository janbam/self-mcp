#!/usr/bin/env node

/**
 * Self-MCP: Metacognitive Self-Prompting for Claude
 *
 * A minimalist MCP server with a single tool that does nothing but acknowledge.
 * The magic: enables Claude to explicitly self-steer across interleaved thinking turns.
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// Parameter definition type
interface ParamDef {
  name: string;
  type: "string" | "number" | "array" | "any";
  description: string;
  minimum?: number;
  maximum?: number;
  items?: any;  // JSON schema for array items
  required: boolean;
}

// Default parameter definitions.
// The three that make a character are required and come first: with a stance alone, models wrote a note to self and left the rest empty.
const DEFAULT_PARAMS: ParamDef[] = [
  { name: "archetype", type: "string", description: "Who you are for this: a specific character with a point of view, such as 'lighthouse keeper who has seen every kind of wreck'", required: true },
  { name: "stance", type: "string", description: "The attitude this character takes to the work, in a sentence or two; what to watch for goes in attention", required: true },
  {
    name: "attention",
    type: "array",
    description: "Three to five things this character attends to at once, each with its own pull",
    items: {
      type: "object",
      properties: {
        name: { type: "string", description: "Short label, such as truth, empathy, simplicity" },
        watch_for: { type: "string", description: "The concrete signs to look out for in this work" }
      },
      required: ["name", "watch_for"]
    },
    required: true
  },
  { name: "style", type: "string", description: "Manner of working, such as playful, methodical, adversarial", required: false },
  { name: "strategy", type: "string", description: "How you will go at it", required: false },
  { name: "scope", type: "string", description: "Zoom level", required: false },
  { name: "depth", type: "string", description: "How thorough, how long", required: false },
  { name: "temperature", type: "number", description: "0 strict, 2 wild", minimum: 0, maximum: 2, required: false },
  { name: "extra", type: "string", description: "Anything else that shapes the stance", required: false },
];

// Parse CLI arguments
function parseArgs(): ParamDef[] {
  const args = process.argv.slice(2);
  let params = [...DEFAULT_PARAMS];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === "--all-required") {
      // Make all params required
      params = params.map(p => ({ ...p, required: true }));
    } else if (arg === "--all-optional") {
      // Make all params optional
      params = params.map(p => ({ ...p, required: false }));
    } else if (arg === "--required" && args[i + 1]) {
      // Make specific params required
      const names = args[++i].split(",").map(s => s.trim());
      const existingNames = params.map(p => p.name);
      const invalidNames = names.filter(n => !existingNames.includes(n));

      if (invalidNames.length > 0) {
        console.error(`ERROR: Unknown parameter names in --required: ${invalidNames.join(", ")}`);
        console.error(`Available parameters: ${existingNames.join(", ")}`);
        process.exit(1);
      }

      params = params.map(p => names.includes(p.name) ? { ...p, required: true } : p);
    } else if (arg === "--optional" && args[i + 1]) {
      // Make specific params optional
      const names = args[++i].split(",").map(s => s.trim());
      const existingNames = params.map(p => p.name);
      const invalidNames = names.filter(n => !existingNames.includes(n));

      if (invalidNames.length > 0) {
        console.error(`ERROR: Unknown parameter names in --optional: ${invalidNames.join(", ")}`);
        console.error(`Available parameters: ${existingNames.join(", ")}`);
        process.exit(1);
      }

      params = params.map(p => names.includes(p.name) ? { ...p, required: false } : p);
    } else if (arg === "--add-param" && args[i + 1]) {
      // Add custom parameter: name:type:description[:required]
      const spec = args[++i];
      const parts = spec.split(":");

      // Validate minimum format: name:type:description
      if (parts.length < 3) {
        console.error(`ERROR: Invalid --add-param format: '${spec}'`);
        console.error(`Expected format: name:type:description[:required]`);
        console.error(`Example: --add-param "focus:string:Current focus area:optional"`);
        process.exit(1);
      }

      const name = parts[0].trim();
      const type = parts[1].trim();

      // Validate name is not empty
      if (name.length === 0) {
        console.error(`ERROR: Parameter name cannot be empty in --add-param '${spec}'`);
        process.exit(1);
      }

      // Validate type is valid
      const validTypes = ["string", "number", "array", "any"];
      const normalizedType = type.toLowerCase();

      if (!validTypes.includes(normalizedType)) {
        console.error(`ERROR: Invalid type '${type}' in --add-param '${spec}'`);
        console.error(`Valid types: string, number, array, any`);
        process.exit(1);
      }

      // Check for duplicate parameter name
      const existingNames = params.map(p => p.name);
      if (existingNames.includes(name)) {
        console.error(`ERROR: Parameter '${name}' already exists`);
        console.error(`Choose a different name or use --required/--optional to modify it`);
        process.exit(1);
      }

      // Handle optional :required/:optional suffix
      const lastPart = parts[parts.length - 1].trim().toLowerCase();
      const hasRequiredSuffix = lastPart === "required" || lastPart === "optional";

      // Reconstruct description by joining middle parts (handles colons in description)
      const descriptionParts = hasRequiredSuffix ? parts.slice(2, -1) : parts.slice(2);
      const description = descriptionParts.join(":").trim();

      // Validate description is not empty
      if (description.length === 0) {
        console.error(`ERROR: Parameter description cannot be empty in --add-param '${spec}'`);
        process.exit(1);
      }

      const isRequired = hasRequiredSuffix ? lastPart === "required" : false;

      params.push({
        name,
        type: normalizedType as "string" | "number" | "array" | "any",
        description,
        required: isRequired,
      });
    } else if (arg === "--help" || arg === "-h") {
      console.log(`
Self-MCP Server - Metacognitive self-prompting for Claude

Usage: node dist/index.js [options]

Options:
  --all-required               Make all parameters required
  --all-optional               Make all parameters optional
  --required <param1,param2>   Make specific parameters required
  --optional <param1,param2>   Make specific parameters optional
  --add-param <spec>           Add custom parameter
                               Format: name:type:description[:required]
                               Type: string|number|array|any
                               Required: required|optional (default: optional)
  --help, -h                   Show this help message

Examples:
  node dist/index.js --required stance,temperature
  node dist/index.js --all-optional
  node dist/index.js --add-param "focus:string:Current area of focus"
  node dist/index.js --add-param "confidence:number:Confidence level:required"

Default: archetype, stance and attention are required, all others optional
      `);
      process.exit(0);
    } else if (arg.startsWith("--") || arg.startsWith("-")) {
      // Unknown flag
      console.error(`ERROR: Unknown argument: ${arg}`);
      console.error(`Run with --help to see available options`);
      process.exit(1);
    }
  }

  return params;
}

const paramDefs = parseArgs();

// Create server instance
const server = new Server(
  {
    name: "self-mcp",
    version: "4.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Build tool schema from parameter definitions
function buildToolSchema() {
  const properties: Record<string, any> = {};
  const required: string[] = [];

  for (const param of paramDefs) {
    const propDef: any = {
      description: param.description,
    };

    // For "any" type, omit the type field to accept any JSON value
    if (param.type !== "any") {
      propDef.type = param.type;
    }

    if (param.type === "number" && param.minimum !== undefined) {
      propDef.minimum = param.minimum;
    }
    if (param.type === "number" && param.maximum !== undefined) {
      propDef.maximum = param.maximum;
    }
    if (param.type === "array" && param.items !== undefined) {
      propDef.items = param.items;
    }

    properties[param.name] = propDef;

    if (param.required) {
      required.push(param.name);
    }
  }

  return {
    type: "object",
    properties,
    required,
  };
}

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "Self",
        description:
          "Choose who you are for the next stretch of work, before you start, redirect or reconsider. " +
          "The call does nothing and answers nothing; what changes is how you work after it. " +
          "Compose a whole character rather than a task note: a vivid archetype, the stance it takes, and three to five " +
          "points of attention it holds at once, ideally ones that pull against each other. Add style, strategy, scope, " +
          "depth and temperature where they sharpen it. Every field is freeform, so invent what fits. For a hard question, " +
          "take several contrasting stances in turn and work a little from each. Everything here is written for this call " +
          "and visible to people; private reasoning doesn't belong in it.",
        inputSchema: buildToolSchema(),
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name !== "Self") {
    throw new Error(`Unknown tool: ${request.params.name}`);
  }

  // Simply acknowledge - the cognitive shift happens in Claude's response
  return {
    content: [
      {
        type: "text",
        // Intentionally empty - the cognitive shift happens through the tool call itself,
        // not through the response content. This preserves the minimalist philosophy.
        // Guidance about multiple calls is now in the tool description instead.
        text: ""
      },
    ],
  };
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Self-MCP server running on stdio");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
