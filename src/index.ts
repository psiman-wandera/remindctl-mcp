#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { exec } from "child_process";
import { promisify } from "util";
import { z } from "zod";

const execAsync = promisify(exec);

// Tool parameter schemas
const GetRemindersSchema = z.object({
  filter: z.string().describe("Filter: today, tomorrow, week, overdue, upcoming, completed, all, or a date (YYYY-MM-DD)"),
});

const GetListSchema = z.object({
  name: z.string().describe("Name of the reminder list"),
});

const CreateListSchema = z.object({
  name: z.string().describe("Name for the new list"),
});

const RenameListSchema = z.object({
  name: z.string().describe("Current list name"),
  newName: z.string().describe("New name for the list"),
});

const DeleteListSchema = z.object({
  name: z.string().describe("Name of the list to delete"),
});

const AddReminderSchema = z.object({
  title: z.string().describe("Reminder title"),
  list: z.string().optional().describe("Target list name"),
  due: z.string().optional().describe("Due date (today, tomorrow, YYYY-MM-DD, or YYYY-MM-DD HH:mm)"),
});

const EditReminderSchema = z.object({
  id: z.string().describe("Reminder ID"),
  title: z.string().optional().describe("New title"),
  due: z.string().optional().describe("New due date"),
});

const CompleteRemindersSchema = z.object({
  ids: z.array(z.string()).describe("Array of reminder IDs to mark complete"),
});

const DeleteReminderSchema = z.object({
  id: z.string().describe("Reminder ID to delete"),
});

// Helper function to execute remindctl commands
async function runRemindctl(args: string[]): Promise<{ success: boolean; data?: unknown; error?: string }> {
  try {
    const { stdout, stderr } = await execAsync(`remindctl ${args.join(" ")}`);
    if (stderr && !stdout) {
      return { success: false, error: stderr.trim() };
    }

    // Try to parse as JSON
    try {
      const data = JSON.parse(stdout);
      return { success: true, data };
    } catch {
      // Return raw output if not JSON
      return { success: true, data: stdout.trim() };
    }
  } catch (error) {
    const execError = error as { stderr?: string; message?: string };
    const errorMessage = execError.stderr || execError.message || "Unknown error";

    // Check for common errors
    if (errorMessage.includes("not found") || errorMessage.includes("command not found")) {
      return {
        success: false,
        error: "remindctl is not installed. Install with: brew install steipete/tap/remindctl",
      };
    }
    if (errorMessage.includes("permission") || errorMessage.includes("denied")) {
      return {
        success: false,
        error: "Reminders permission not granted. Run 'remindctl authorize' or enable in System Settings > Privacy & Security > Reminders",
      };
    }

    return { success: false, error: errorMessage.trim() };
  }
}

// Escape shell argument
function escapeArg(arg: string): string {
  return `"${arg.replace(/"/g, '\\"')}"`;
}

// Create the MCP server
const server = new Server(
  {
    name: "remindctl-mcp",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "get_reminders",
        description: "Get reminders with a filter (today, tomorrow, week, overdue, upcoming, completed, all, or a specific date)",
        inputSchema: {
          type: "object",
          properties: {
            filter: {
              type: "string",
              description: "Filter: today, tomorrow, week, overdue, upcoming, completed, all, or a date (YYYY-MM-DD)",
            },
          },
          required: ["filter"],
        },
      },
      {
        name: "get_lists",
        description: "Get all reminder lists",
        inputSchema: {
          type: "object",
          properties: {},
          required: [],
        },
      },
      {
        name: "get_list",
        description: "Get reminders from a specific list",
        inputSchema: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description: "Name of the reminder list",
            },
          },
          required: ["name"],
        },
      },
      {
        name: "create_list",
        description: "Create a new reminder list",
        inputSchema: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description: "Name for the new list",
            },
          },
          required: ["name"],
        },
      },
      {
        name: "rename_list",
        description: "Rename an existing reminder list",
        inputSchema: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description: "Current list name",
            },
            newName: {
              type: "string",
              description: "New name for the list",
            },
          },
          required: ["name", "newName"],
        },
      },
      {
        name: "delete_list",
        description: "Delete a reminder list",
        inputSchema: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description: "Name of the list to delete",
            },
          },
          required: ["name"],
        },
      },
      {
        name: "add_reminder",
        description: "Create a new reminder",
        inputSchema: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description: "Reminder title",
            },
            list: {
              type: "string",
              description: "Target list name (optional)",
            },
            due: {
              type: "string",
              description: "Due date: today, tomorrow, YYYY-MM-DD, or YYYY-MM-DD HH:mm (optional)",
            },
          },
          required: ["title"],
        },
      },
      {
        name: "edit_reminder",
        description: "Edit an existing reminder",
        inputSchema: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "Reminder ID",
            },
            title: {
              type: "string",
              description: "New title (optional)",
            },
            due: {
              type: "string",
              description: "New due date (optional)",
            },
          },
          required: ["id"],
        },
      },
      {
        name: "complete_reminders",
        description: "Mark reminder(s) as complete",
        inputSchema: {
          type: "object",
          properties: {
            ids: {
              type: "array",
              items: { type: "string" },
              description: "Array of reminder IDs to mark complete",
            },
          },
          required: ["ids"],
        },
      },
      {
        name: "delete_reminder",
        description: "Delete a reminder",
        inputSchema: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "Reminder ID to delete",
            },
          },
          required: ["id"],
        },
      },
      {
        name: "get_status",
        description: "Check remindctl permission status",
        inputSchema: {
          type: "object",
          properties: {},
          required: [],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "get_reminders": {
        const { filter } = GetRemindersSchema.parse(args);
        const validFilters = ["today", "tomorrow", "week", "overdue", "upcoming", "completed", "all"];
        const command = validFilters.includes(filter) ? filter : filter; // Date string passed directly
        const result = await runRemindctl([command, "--json"]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "get_lists": {
        const result = await runRemindctl(["list", "--json"]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "get_list": {
        const { name: listName } = GetListSchema.parse(args);
        const result = await runRemindctl(["list", escapeArg(listName), "--json"]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "create_list": {
        const { name: listName } = CreateListSchema.parse(args);
        const result = await runRemindctl(["list", escapeArg(listName), "--create", "--json"]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "rename_list": {
        const { name: listName, newName } = RenameListSchema.parse(args);
        const result = await runRemindctl(["list", escapeArg(listName), "--rename", escapeArg(newName), "--json"]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "delete_list": {
        const { name: listName } = DeleteListSchema.parse(args);
        const result = await runRemindctl(["list", escapeArg(listName), "--delete", "--force", "--json"]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "add_reminder": {
        const { title, list, due } = AddReminderSchema.parse(args);
        const cmdArgs = ["add", "--title", escapeArg(title)];
        if (list) {
          cmdArgs.push("--list", escapeArg(list));
        }
        if (due) {
          cmdArgs.push("--due", escapeArg(due));
        }
        cmdArgs.push("--json");
        const result = await runRemindctl(cmdArgs);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "edit_reminder": {
        const { id, title, due } = EditReminderSchema.parse(args);
        const cmdArgs = ["edit", id];
        if (title) {
          cmdArgs.push("--title", escapeArg(title));
        }
        if (due) {
          cmdArgs.push("--due", escapeArg(due));
        }
        cmdArgs.push("--json");
        const result = await runRemindctl(cmdArgs);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "complete_reminders": {
        const { ids } = CompleteRemindersSchema.parse(args);
        const result = await runRemindctl(["complete", ...ids, "--json"]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "delete_reminder": {
        const { id } = DeleteReminderSchema.parse(args);
        const result = await runRemindctl(["delete", id, "--force", "--json"]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      case "get_status": {
        const result = await runRemindctl(["status", "--json"]);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      default:
        return {
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true,
        };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: `Error: ${errorMessage}` }],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("remindctl MCP server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
