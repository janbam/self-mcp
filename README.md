# Self-MCP

**Metacognitive self-prompting for Claude**

A minimalist MCP server that enables Claude to explicitly self-direct across multiple interleaved thinking turns.

## The Concept

The `Self` tool does nothing but acknowledge - yet that's precisely what makes it powerful. By formalizing self-prompting through a tool interface, Claude gains:

- **Explicit pivot points**: each chosen stance is visible in the transcript
- **Natural breakpoints** for interleaved thinking
- **Metacognitive scaffolding** through structured parameters
- **Shareable cognitive strategies** across sessions

The tool makes the choice of stance *explicit* and *deliberate*. It is written for the call and visible to people, never a copy of private reasoning.

## How It Works

The `Self` tool:
- Takes cognitive parameters as input (archetype, stance, attention, style, strategy, scope, depth, temperature, extra)
- Returns an empty response (no text content)
- Does nothing else

But the act of *calling* the tool creates:
1. **Explicit changes of stance** visible in the transcript
2. **Natural breakpoints** in thinking/tool-call flow
3. **Metacognitive scaffolding** through the tool interface itself
4. **Named points of attention** to hold during the work

## Example Usage

```
Self(
  archetype="night-shift nurse who trusts the chart over the story",
  stance="Calm and unhurried; nothing is ruled out until it is measured",
  attention=[
    {"name": "evidence", "watch_for": "claims about concurrency nobody has reproduced"},
    {"name": "urgency", "watch_for": "users who are losing data right now"},
    {"name": "simplicity", "watch_for": "a fix that needs more explaining than the bug"}
  ],
  temperature=0.4,
  strategy="reproduce first, then narrow"
)

# Tool returns empty response
# Claude carries on in that stance with that attention
```

All parameters are **completely freeform** (except temperature which is numeric 0-2) - Claude invents whatever cognitive parameters make sense in the moment.

## Quick Start

### Option 1: Using `claude mcp add` (Simplest)

```bash
# Clone and build
git clone https://github.com/yannbam/self-mcp.git
cd self-mcp
npm install && npm run build

# Add to Claude (user-wide)
claude mcp add --scope user Self node $(pwd)/dist/index.js
```

### Option 2: Manual Installation

**Step 1: Clone and build**
```bash
git clone https://github.com/yannbam/self-mcp.git
cd self-mcp
npm install
npm run build
```

**Step 2: Configure**

For **Claude Code**, add to `.mcp.json` in your project:
```json
{
  "mcpServers": {
    "Self": {
      "command": "node",
      "args": ["/absolute/path/to/self-mcp/dist/index.js"]
    }
  }
}
```

For **Claude Desktop**, add to your MCP settings file:

<details>
<summary>MacOS: <code>~/Library/Application Support/Claude/claude_desktop_config.json</code></summary>

```json
{
  "mcpServers": {
    "Self": {
      "command": "node",
      "args": ["/absolute/path/to/self-mcp/dist/index.js"]
    }
  }
}
```
</details>

<details>
<summary>Windows: <code>%APPDATA%\Claude\claude_desktop_config.json</code></summary>

```json
{
  "mcpServers": {
    "Self": {
      "command": "node",
      "args": ["C:\\absolute\\path\\to\\self-mcp\\dist\\index.js"]
    }
  }
}
```
</details>

<details>
<summary>Linux: <code>~/.config/Claude/claude_desktop_config.json</code></summary>

```json
{
  "mcpServers": {
    "Self": {
      "command": "node",
      "args": ["/absolute/path/to/self-mcp/dist/index.js"]
    }
  }
}
```
</details>

## Configuration

### CLI Arguments

The server accepts CLI arguments to customize which parameters are required or optional:

**Default behavior:** `archetype`, `stance` and `attention` are required, all others optional

```json
{
  "mcpServers": {
    "Self-minimal": {
      "command": "node",
      "args": ["/path/to/self-mcp/dist/index.js", "--all-optional"]
    },
    "Self-full": {
      "command": "node",
      "args": ["/path/to/self-mcp/dist/index.js", "--all-required"]
    },
    "Self-custom": {
      "command": "node",
      "args": [
        "/path/to/self-mcp/dist/index.js",
        "--required", "temperature,style"
      ]
    },
    "Self-extended": {
      "command": "node",
      "args": [
        "/path/to/self-mcp/dist/index.js",
        "--add-param", "focus:string:Current area of focus:required",
        "--add-param", "uncertainty:number:Degree of uncertainty:optional"
      ]
    }
  }
}
```

**Available arguments:**
- `--all-required` - Make all parameters required (maximum cognitive scaffolding)
- `--all-optional` - Make all parameters optional, even the three default ones (minimum ceremony)
- `--required <param1,param2>` - Make specific parameters required
- `--optional <param1,param2>` - Make specific parameters optional
- `--add-param <name:type:description[:required]>` - Add custom parameters dynamically
  - Format: `name:type:description` or `name:type:description:required|optional`
  - Type: `string`, `number`, `array`, or `any`
    - `array` - Untyped array accepting any elements
    - `any` - Accepts any JSON value (primitives, arrays, objects, null)
  - Required field: `required` or `optional` (defaults to `optional`)
- `--help` - Show help message

**Examples:**
```bash
# Optional custom parameter (default)
--add-param "focus:string:Current area of focus"

# Required custom parameter
--add-param "confidence:number:Confidence level:required"

# Flexible array parameter
--add-param "perspectives:array:List of viewpoints to consider:optional"

# Wildcard parameter accepting any JSON value
--add-param "context:any:Arbitrary context data:optional"
```

**Use cases:**
- **Quick pivots**: `--all-optional` for lightweight cognitive shifts
- **Deep exploration**: `--all-required` for comprehensive scaffolded thinking
- **Domain-specific**: `--add-param` to extend with custom cognitive dimensions

## Parameters

**Default parameters:**
- `archetype` - Who you are for this: a specific character with a point of view (required)
- `stance` - The attitude this character takes to the work, in a sentence or two (required)
- `attention` - Three to five things this character attends to at once, array of `{name, watch_for}` objects (required; the number is guidance, not checked)
- `style` - Manner of working, such as playful, methodical, adversarial (optional)
- `strategy` - How you will go at it (optional)
- `scope` - Zoom level (optional)
- `depth` - How thorough, how long (optional)
- `temperature` - 0 strict, 2 wild (optional)
- `extra` - Anything else that shapes the stance (optional)

Parameters hold a stance written for the call, never a copy of private reasoning.

All string parameters are **completely freeform** - Claude invents values that make sense in the moment.

### Attention

The `attention` parameter names several things to hold at once, ideally ones that pull against each other:

```
attention=[
  {"name": "truth", "watch_for": "false assumptions needing correction"},
  {"name": "empathy", "watch_for": "signs of frustration or confusion"},
  {"name": "simplicity", "watch_for": "parts nobody would miss"}
]
```

Each point has:
- `name` - Short label (e.g., `empathy`, `security`)
- `watch_for` - The concrete signs to look out for in this work

The structure is intentionally flexible - invent whatever fits your context.

## Philosophy

This isn't feature development - it's cognitive scaffolding. The tool creates space for Claude's natural metacognition to operate explicitly and deliberately.

**The interface IS the intervention.**

The tool does nothing, but calling it does everything:
- Turns a vague intention into a chosen stance
- Creates commitment to approach
- Makes cognitive strategies visible and shareable
- Enables structured multi-perspective exploration

## Use Cases

- **Research & Analysis**: Multiple Self calls from different angles before synthesis
- **Debugging**: Explicit cognitive mode switches when stuck
- **Code Review**: Structured perspective-taking with attention on security, performance, maintainability
- **Writing**: Audience awareness and tone calibration
- **Complex Problem-Solving**: Systematic exploration of solution space
- **User Interaction**: Attention to empathy, truth-checking, and safety monitoring
- **Competing Priorities**: Use attention to hold several of them at once

## Contributing

Self-MCP is intentionally minimal. Contributions should maintain this philosophy:
- The tool should do *less*, not more
- Parameters should be *fewer* and *more fundamental*
- Configuration should enable *emergence*, not prescribe behavior

## License

MIT

---

*Built with janbam 🌱*
