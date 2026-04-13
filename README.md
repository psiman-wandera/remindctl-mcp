# remindctl-mcp

MCP (Model Context Protocol) server for [remindctl](https://github.com/steipete/remindctl) - a CLI for Apple Reminders on macOS.

This server enables AI assistants like Claude to interact with your Apple Reminders through natural language.

## Requirements

- macOS 14+ (Sonoma or later)
- Node.js 18+
- [remindctl](https://github.com/steipete/remindctl) installed
- Reminders permission granted

## Quick Start

### 1. Install remindctl

```bash
brew install steipete/tap/remindctl
```

### 2. Grant Reminders Permission

```bash
remindctl authorize
```

### 3. Install the MCP Server

```bash
git clone https://github.com/psiman-wandera/remindctl-mcp.git
cd remindctl-mcp
npm install
npm run build
```

### 4. Configure Claude Desktop

Add to your Claude Desktop config (`~/Library/Application Support/Claude/claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "remindctl": {
      "command": "node",
      "args": ["/absolute/path/to/remindctl-mcp/build/index.js"]
    }
  }
}
```

Restart Claude Desktop to load the server.

## Available Tools

### Viewing Reminders

| Tool | Parameters | Description |
|------|------------|-------------|
| `get_reminders` | `filter` | Get reminders. Filter: `today`, `tomorrow`, `week`, `overdue`, `upcoming`, `completed`, `all`, or date (`YYYY-MM-DD`) |

### List Management

| Tool | Parameters | Description |
|------|------------|-------------|
| `get_lists` | - | Get all reminder lists |
| `get_list` | `name` | Get reminders from a specific list |
| `create_list` | `name` | Create a new reminder list |
| `rename_list` | `name`, `newName` | Rename an existing list |
| `delete_list` | `name` | Delete a list |

### Reminder Operations

| Tool | Parameters | Description |
|------|------------|-------------|
| `add_reminder` | `title`, `list`?, `due`? | Create a new reminder |
| `edit_reminder` | `id`, `title`?, `due`? | Edit an existing reminder |
| `complete_reminders` | `ids` | Mark reminder(s) as complete |
| `delete_reminder` | `id` | Delete a reminder |

### System

| Tool | Parameters | Description |
|------|------------|-------------|
| `get_status` | - | Check remindctl permission status |

## Example Prompts

Once configured, you can ask Claude things like:

- "What reminders do I have for today?"
- "Add a reminder to buy groceries tomorrow"
- "Show me all my reminder lists"
- "Mark reminder ABC123 as complete"
- "What's overdue?"

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Watch mode
npm run dev

# Run the server
npm start
```

## Troubleshooting

### "remindctl is not installed"

Install remindctl via Homebrew:
```bash
brew install steipete/tap/remindctl
```

### "Reminders permission not granted"

Run `remindctl authorize` or enable manually in System Settings > Privacy & Security > Reminders.

### Server not appearing in Claude

1. Ensure the path in `claude_desktop_config.json` is absolute
2. Verify the build exists: `ls build/index.js`
3. Restart Claude Desktop completely

## License

MIT
