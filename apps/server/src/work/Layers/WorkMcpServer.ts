import { scopedAttachmentInputFiles } from "../scopedAttachments";
import { getMultiPost, multiPostScope } from "../../multipost/live";
import type { SqlClient } from "effect/unstable/sql/SqlClient";
import { COMPUTER_QA_TOOLS } from "@djl/shared/computerQaScope";
import { CuaComputerSession } from "../cuaComputerSession";
import { ComputerService } from "../../computer/Services/ComputerService";
import { isComputerActivityHistoryAuthorized } from "../computerTurnLifecycle";
import { reportAutomationRunResult } from "../../automation/runResultReporter";
import { requestBotApproval } from "../../bots/botApprovalRequester";
import { handOffToBot } from "../../bots/botHandoff";
import { createBotRoutine } from "../../bots/botRoutineCreator";
import { COMPUTER_TOOLS, executeComputerTool, computerToolMcpResult } from "../computerTools";
import { computerApprovalGate } from "../../computer/ComputerApprovalGate";
import { ComputerAuditLog } from "../../computer/computerAuditLog";
import { AgentDesktopClient } from "../../computerUse/agentDesktopClient";
import { AgentDesktopTrace } from "../../computerUse/agentDesktopTrace";
import { agentComputerHub } from "../../computerUse/agentComputerHub";
import {
  COMPUTER_USE_TOOL_NAMES,
  COMPUTER_USE_TOOLS,
  ComputerUse,
  computerUseEngine,
  type ComputerEngineKind,
  type ComputerUseResult,
} from "../../computerUse/computerUse";
import { mediaEvidenceMcpResult, type MediaEvidence } from "../../marketing/mediaEvidence";
import { MARKETING_TOOLS, type MarketingToolHandler } from "../../marketing/chatTools";
// FILE: WorkMcpServer.ts
// Purpose: Localhost-only, bearer-scoped Streamable HTTP MCP implementation for Work tools.

import { createHash, randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { lstat, mkdir, readdir, realpath, statfs } from "node:fs/promises";
import http from "node:http";
import { cpus, platform, release, tmpdir, totalmem } from "node:os";
import path from "node:path";

import {
  CommandId,
  EventId,
  ProjectId,
  SITE_READY_ACTIVITY_KIND,
  ThreadId,
  type SiteReadyActivityPayload,
} from "@djl/contracts";
import { ServerConfig } from "../../config";
import { OrchestrationEngineService } from "../../orchestration/Services/OrchestrationEngine";
import { SitePublishError, SitePublisher } from "../../sites/sitePublisher";
import { Effect, Layer, Ref, Option } from "effect";

import {
  comparePdfDeliverable,
  createOfficeDeliverable,
  mergePdfDeliverable,
  modifyOfficeDeliverable,
  redactPdfDeliverable,
  resolveAuthorizedInputPath,
  splitPdfDeliverable,
} from "../documentTools.ts";
import { normalizeWorkDocumentFile } from "../workDocumentPreview.ts";
import {
  WorkMcpServer,
  WorkMcpServerError,
  type WorkMcpServerShape,
} from "../Services/WorkMcpServer.ts";

const MAX_REQUEST_BYTES = 1024 * 1024;
const MAX_DIRECTORY_ENTRIES = 500;
const SUPPORTED_PROTOCOL_VERSIONS = new Set(["2025-06-18", "2025-03-26", "2024-11-05"]);

interface SessionScope {
  readonly computerEngine: ComputerEngineKind;
  readonly computerQa: boolean;
  readonly computer?: CuaComputerSession;
  /** The agent-desktop tools, bound to this chat and its approval card. */
  readonly computerUse?: (
    name: string,
    args: unknown,
    signal: AbortSignal,
  ) => Promise<ComputerUseResult>;
  readonly threadId: ThreadId;
  readonly projectId: ProjectId;
  readonly authorizedRoot: string;
  readonly attachmentsRoot?: string;
  readonly marketing?: MarketingToolHandler;
  /** Builds and checks the project as a website and shows a Publish card in the chat. */
  readonly prepareSite?: () => Promise<unknown>;
}

interface JsonRpcRequest {
  readonly jsonrpc?: unknown;
  readonly id?: unknown;
  readonly method?: unknown;
  readonly params?: unknown;
}

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Record<string, unknown>;
  readonly annotations: {
    readonly title: string;
    readonly readOnlyHint: boolean;
    readonly destructiveHint: boolean;
    readonly idempotentHint: boolean;
    readonly openWorldHint: boolean;
  };
  readonly _meta: {
    readonly "djl/tool-classification":
      | "read"
      | "write-new"
      | "modify-copy"
      | "destructive"
      | "external";
  };
}

const TOOLS: ReadonlyArray<ToolDefinition> = [
  ...COMPUTER_TOOLS,
  {
    name: "djl_publish_site",
    description:
      'Get the website in this project ready to publish on slcor.site. Runs the project\'s build (Next.js must use output: "export"), checks every file the way DJL Cloud will, and shows a Publish card in the chat. Publishing itself happens only when the user taps Publish on that card. Call it once the site is finished; on failure, fix what the error says and call it again.',
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: {
      title: "Prepare website to publish",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "write-new" },
  },
  {
    name: "djl_report_result",
    description:
      'Finish a routine run with its result card. Call it once, at the end of every routine run, before your final reply. headline: one line, numbers first ("3 new leads, 1 overdue invoice"). summary: a few plain sentences. metrics: up to 8 numbers worth tracking from run to run; use the same labels every run so the change shows. severity: info when all is well, warning when the person should look, alert when something is wrong. Only works while a routine run is in progress in this chat.',
    inputSchema: {
      type: "object",
      properties: {
        headline: { type: "string", maxLength: 120 },
        summary: { type: "string", maxLength: 2000 },
        metrics: {
          type: "array",
          maxItems: 8,
          items: {
            type: "object",
            properties: {
              label: { type: "string", maxLength: 40 },
              value: { type: "number" },
              unit: { type: "string", maxLength: 12 },
            },
            required: ["label", "value"],
            additionalProperties: false,
          },
        },
        severity: { type: "string", enum: ["info", "warning", "alert"] },
      },
      required: ["headline", "summary"],
      additionalProperties: false,
    },
    annotations: {
      title: "Report routine result",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "write-new" },
  },
  {
    name: "djl_request_approval",
    description:
      'Ask your owner to approve something before it goes out. Never send an email, post, message, reply, invoice or payment yourself: call this with the exact text instead, then stop and wait. kind: email, post, message, invoice or other. title: one short line saying what it is ("Reply to Dana about the refund"). body: the exact text to send, in full. recipient: who it goes to, when there is one. When your owner approves, a message starting with "Approved:" arrives in this chat with the final text (they may have edited it); send exactly that. If they skip it, don\'t send it. Only works in a bot\'s chat.',
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["email", "post", "message", "invoice", "other"] },
        title: { type: "string", maxLength: 120 },
        body: { type: "string", maxLength: 8000 },
        recipient: { type: "string", maxLength: 200 },
      },
      required: ["kind", "title", "body"],
      additionalProperties: false,
    },
    annotations: {
      title: "Ask owner to approve",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "write-new" },
  },
  {
    name: "djl_hand_off",
    description:
      "Hand a task to another of your owner's bots (listed under \"Your team\" in your instructions) when it is clearly that bot's job. bot: its name or id. task: what it should do, with everything it needs (it can't see this chat). The task arrives in that bot's own chat, marked as from you, and it starts working; it still asks your owner before anything goes out. Don't hand a task back to the bot that gave it to you. Only works in a bot's chat.",
    inputSchema: {
      type: "object",
      properties: {
        bot: { type: "string", maxLength: 200 },
        task: { type: "string", maxLength: 4000 },
      },
      required: ["bot", "task"],
      additionalProperties: false,
    },
    annotations: {
      title: "Hand off to another bot",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "write-new" },
  },
  {
    name: "djl_create_routine",
    description:
      'Save a job you have learned as a routine, so you do it again on your own. Use it when your owner asks you to keep doing something ("every morning", "whenever a file lands in Downloads", "when a PR is merged"), or after they taught you a job step by step. instruction: the whole job, written for a future you who can\'t see this chat: what to do, where, how your owner likes it, what to skip, and what to report. when.kind: daily, weekdays or weekly (with time "HH:MM", and day 0-6 for weekly), every (hours), once (at, an ISO date and time), new-file (folder: a full path; runs when a new file lands there), or github (repo "owner/name", on: issue-opened, pr-opened, pr-merged or check-failed). name: a short name, optional. The routine is saved switched off: your owner turns it on from the card it adds to this chat. Only works in a bot\'s chat.',
    inputSchema: {
      type: "object",
      properties: {
        instruction: { type: "string", maxLength: 4000 },
        name: { type: "string", maxLength: 60 },
        when: {
          type: "object",
          properties: {
            kind: {
              type: "string",
              enum: ["daily", "weekdays", "weekly", "every", "once", "new-file", "github"],
            },
            time: { type: "string", pattern: "^([01]\\d|2[0-3]):[0-5]\\d$" },
            day: { type: "integer", minimum: 0, maximum: 6 },
            hours: { type: "integer", minimum: 1, maximum: 168 },
            at: { type: "string" },
            folder: { type: "string", maxLength: 1024 },
            repo: { type: "string", maxLength: 140 },
            on: {
              type: "string",
              enum: ["issue-opened", "pr-opened", "pr-merged", "check-failed"],
            },
          },
          required: ["kind"],
          additionalProperties: false,
        },
      },
      required: ["instruction", "when"],
      additionalProperties: false,
    },
    annotations: {
      title: "Save as a routine",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "write-new" },
  },
  {
    name: "djl_system_info",
    description:
      "Read current OS, total RAM, CPU, and disk capacity facts from this computer. Use this instead of guessing hardware details.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      title: "Check this computer",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "read" },
  },
  {
    name: "djl_list_files",
    description:
      "List files inside this DJL Work task's authorized folder. Never accesses other tasks.",
    inputSchema: {
      type: "object",
      properties: {
        directory: {
          type: "string",
          description: "Relative directory; defaults to the task root.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "List task files",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "read" },
  },
  {
    name: "djl_read_document",
    description:
      "Extract cited text and structure from a PDF, Office document, image, or text file in this task.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string" } },
      required: ["path"],
      additionalProperties: false,
    },
    annotations: {
      title: "Read document",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "read" },
  },
  {
    name: "djl_create_document",
    description:
      "Create a new versioned Word, Excel, PowerPoint, or PDF deliverable. Originals are never overwritten.",
    inputSchema: {
      type: "object",
      properties: {
        format: { type: "string", enum: ["docx", "xlsx", "pptx", "pdf"] },
        name: {
          type: "string",
          description:
            "Output filename. When omitted, DJL safely derives it from title and format.",
        },
        title: { type: "string" },
        paragraphs: { type: "array", items: { type: "string" } },
        rows: { type: "array", items: { type: "array" } },
        slides: {
          type: "array",
          items: {
            type: "object",
            properties: { title: { type: "string" }, body: { type: "string" } },
            required: ["title", "body"],
            additionalProperties: false,
          },
        },
      },
      required: ["format", "title"],
      additionalProperties: false,
    },
    annotations: {
      title: "Create Office deliverable",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "write-new" },
  },
  {
    name: "djl_modify_office_copy",
    description:
      "Create a versioned modified copy of a DOCX, XLSX, or PPTX file. DOCX/PPTX use exact text replacements; XLSX uses cell updates and appended rows. Originals are never overwritten.",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string" },
        name: { type: "string" },
        replacements: {
          type: "array",
          items: {
            type: "object",
            properties: {
              find: { type: "string" },
              replace: { type: "string" },
              caseSensitive: { type: "boolean" },
            },
            required: ["find", "replace"],
            additionalProperties: false,
          },
        },
        cellUpdates: {
          type: "array",
          items: {
            type: "object",
            properties: {
              sheet: { type: "string" },
              cell: { type: "string" },
              value: {},
              formula: { type: "string" },
            },
            required: ["sheet", "cell"],
            additionalProperties: false,
          },
        },
        appendRows: {
          type: "array",
          items: {
            type: "object",
            properties: {
              sheet: { type: "string" },
              rows: { type: "array", items: { type: "array" } },
            },
            required: ["sheet", "rows"],
            additionalProperties: false,
          },
        },
      },
      required: ["inputPath", "name"],
      additionalProperties: false,
    },
    annotations: {
      title: "Modify an Office copy",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "modify-copy" },
  },
  {
    name: "djl_merge_pdfs",
    description: "Merge two or more PDFs from this task into a new versioned PDF deliverable.",
    inputSchema: {
      type: "object",
      properties: {
        inputPaths: { type: "array", minItems: 2, items: { type: "string" } },
        name: { type: "string" },
      },
      required: ["inputPaths", "name"],
      additionalProperties: false,
    },
    annotations: {
      title: "Merge PDFs",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "modify-copy" },
  },
  {
    name: "djl_split_pdf",
    description: "Split selected pages of a task PDF into new versioned PDF deliverables.",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string" },
        name: { type: "string" },
        pages: { type: "array", items: { type: "integer", minimum: 1 } },
      },
      required: ["inputPath", "name"],
      additionalProperties: false,
    },
    annotations: {
      title: "Split PDF",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "modify-copy" },
  },
  {
    name: "djl_compare_pdfs",
    description:
      "Compare the extracted text of two task PDFs and create a cited, versioned PDF comparison report.",
    inputSchema: {
      type: "object",
      properties: {
        beforePath: { type: "string" },
        afterPath: { type: "string" },
        name: { type: "string" },
      },
      required: ["beforePath", "afterPath", "name"],
      additionalProperties: false,
    },
    annotations: {
      title: "Compare PDFs",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "modify-copy" },
  },
  {
    name: "djl_export_text_pdf",
    description:
      "Create an accessible, text-first PDF export from a task document. This preserves extracted structure and citations, not the source page layout.",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string" },
        name: { type: "string" },
        title: { type: "string" },
      },
      required: ["inputPath", "name", "title"],
      additionalProperties: false,
    },
    annotations: {
      title: "Export a text-first PDF",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "write-new" },
  },
  {
    name: "djl_redact_pdf",
    description:
      "Securely rebuild a PDF with literal terms removed, then verify they are no longer extractable.",
    inputSchema: {
      type: "object",
      properties: {
        inputPath: { type: "string" },
        name: { type: "string" },
        searchTerms: { type: "array", minItems: 1, items: { type: "string" } },
      },
      required: ["inputPath", "name", "searchTerms"],
      additionalProperties: false,
    },
    annotations: {
      title: "Securely redact PDF",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    _meta: { "djl/tool-classification": "modify-copy" },
  },
];

function tokenKey(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isLoopbackAddress(address: string | undefined): boolean {
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Expected an object.");
  }
  return value as Record<string, unknown>;
}

function stringField(value: Record<string, unknown>, key: string): string {
  const field = value[key];
  if (typeof field !== "string" || field.trim().length === 0) {
    throw new Error(`'${key}' must be a non-empty string.`);
  }
  return field.trim();
}

function documentReadPath(value: Record<string, unknown>): string {
  return stringField(value, "path")
    .replace(/^(?:(?:please\s+)?(?:read|open|inspect|review)\s+|(?:读取|打开|检查|查看)\s*)/i, "")
    .trim();
}

function optionalStringArray(value: Record<string, unknown>, key: string): string[] | undefined {
  const field = value[key];
  if (field === undefined) return undefined;
  if (!Array.isArray(field) || field.some((item) => typeof item !== "string")) {
    throw new Error(`'${key}' must be an array of strings.`);
  }
  return field as string[];
}

async function normalizeScopedDocument(scope: SessionScope, filePath: string) {
  return normalizeWorkDocumentFile({
    filePath,
    threadId: scope.threadId,
    projectId: scope.projectId,
    scopeId: "mcp",
  });
}

function jsonRpcResult(id: unknown, result: unknown): Record<string, unknown> {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function jsonRpcError(id: unknown, code: number, message: string): Record<string, unknown> {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function toolSuccess(result: unknown): Record<string, unknown> {
  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    structuredContent: object(result),
    isError: false,
  };
}

function toolFailure(error: unknown): Record<string, unknown> {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: "text", text: message.slice(0, 4_000) }], isError: true };
}

function scopedDisplayPath(scope: SessionScope, value: string): string {
  const resolved = path.resolve(value);
  const relative = path.relative(scope.authorizedRoot, resolved);
  if (relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative))) {
    return (relative || ".").split(path.sep).join("/");
  }
  // Task-owned immutable uploads live in DJL's private attachment store. Never expose
  // that store's absolute path (which can include usernames and state-directory names)
  // to a remote model.
  return `Attachments/${path.basename(resolved)}`;
}

function sanitizeToolResultPaths(scope: SessionScope, result: unknown): Record<string, unknown> {
  const record = object(result);
  return {
    ...record,
    ...(typeof record.path === "string" ? { path: scopedDisplayPath(scope, record.path) } : {}),
    ...(Array.isArray(record.paths) && record.paths.every((value) => typeof value === "string")
      ? { paths: record.paths.map((value) => scopedDisplayPath(scope, value)) }
      : {}),
  };
}

async function executeTool(
  scope: SessionScope,
  name: string,
  rawArguments: unknown,
  computerTurnId?: string,
): Promise<unknown> {
  if (scope.computerEngine === "cua") {
    if (name.startsWith("computer_")) {
      if (!scope.computer) throw new Error("Computer control is unavailable in this runtime.");
      return scope.computer.execute(name, object(rawArguments ?? {}), computerTurnId);
    }
    if (
      name.startsWith("djl_computer_") &&
      name !== "djl_computer_activity" &&
      name !== "djl_computer_history"
    )
      throw new Error(
        "This task uses the Cua engine. Use its advertised computer_* tools; legacy control is disabled.",
      );
  }
  if (scope.computerQa)
    throw new Error("Only the scoped Computer QA tools may run in this test package.");
  if (
    scope.computerEngine === "agent-desktop" &&
    name.startsWith("djl_computer_") &&
    name !== "djl_computer_activity"
  )
    throw new Error(
      "Computer use runs through computer_apps, computer_observe, computer_act and computer_screenshot.",
    );
  if (COMPUTER_TOOLS.some((tool) => tool.name === name)) {
    if (
      scope.computerEngine === "cua" &&
      (name === "djl_computer_activity" || name === "djl_computer_history") &&
      !scope.computer?.canReadActivityHistory(computerTurnId)
    )
      throw new Error("This Computer history request is not authorized for the current turn.");
    const result = await executeComputerTool(
      { threadId: scope.threadId },
      name,
      rawArguments ?? {},
    );
    if (
      scope.computerEngine === "cua" &&
      (name === "djl_computer_activity" || name === "djl_computer_history") &&
      (!scope.computer?.canReadActivityHistory(computerTurnId) ||
        !isComputerActivityHistoryAuthorized(scope.threadId))
    )
      throw new Error("The Computer history turn ended before its result was returned.");
    return result;
  }
  const args = object(rawArguments ?? {});
  if (MARKETING_TOOLS.some((tool) => tool.name === name)) {
    if (!scope.marketing) throw new Error("Marketing tools are unavailable in this runtime.");
    return scope.marketing(
      {
        threadId: scope.threadId,
        authorizedRoot: scope.authorizedRoot,
        attachmentFiles: await scopedAttachmentInputFiles(scope),
      },
      name,
      args,
    );
  }
  switch (name) {
    case "djl_publish_site": {
      if (!scope.prepareSite) throw new Error("Publishing sites is unavailable in this runtime.");
      return scope.prepareSite();
    }
    case "djl_report_result":
      return reportAutomationRunResult(scope.threadId, rawArguments);
    case "djl_request_approval":
      return requestBotApproval(scope.threadId, rawArguments);
    case "djl_hand_off":
      return handOffToBot(scope.threadId, rawArguments);
    case "djl_create_routine":
      return createBotRoutine(scope.threadId, rawArguments);
    case "djl_system_info": {
      const processors = cpus();
      const disk = await statfs(scope.authorizedRoot);
      const memoryTotalBytes = totalmem();
      const diskFreeBytes = disk.bavail * disk.bsize;
      const diskTotalBytes = disk.blocks * disk.bsize;
      return {
        os: { platform: platform(), release: release() },
        memory: {
          totalBytes: memoryTotalBytes,
          totalGiB: Number((memoryTotalBytes / 1024 ** 3).toFixed(2)),
        },
        cpu: {
          model: processors[0]?.model.trim() || "Unknown CPU",
          logicalCores: processors.length,
        },
        disk: {
          freeBytes: diskFreeBytes,
          freeGiB: Number((diskFreeBytes / 1024 ** 3).toFixed(2)),
          totalBytes: diskTotalBytes,
          totalGiB: Number((diskTotalBytes / 1024 ** 3).toFixed(2)),
        },
        collectedAt: new Date().toISOString(),
      };
    }
    case "djl_list_files": {
      const directory = typeof args.directory === "string" ? args.directory : ".";
      const resolved =
        directory === "."
          ? scope.authorizedRoot
          : await resolveAuthorizedInputPath(scope.authorizedRoot, directory);
      const info = await lstat(resolved);
      if (!info.isDirectory()) throw new Error("The requested path is not a directory.");
      const entries = (await readdir(resolved, { withFileTypes: true })).slice(
        0,
        MAX_DIRECTORY_ENTRIES,
      );
      return {
        directory: path.relative(scope.authorizedRoot, resolved) || ".",
        entries: entries
          .filter((entry) => !entry.isSymbolicLink())
          .map((entry) => ({ name: entry.name, type: entry.isDirectory() ? "directory" : "file" })),
        truncated: entries.length === MAX_DIRECTORY_ENTRIES,
      };
    }
    case "djl_read_document": {
      const filePath = await resolveAuthorizedInputPath(
        scope.authorizedRoot,
        documentReadPath(args),
        await scopedAttachmentInputFiles(scope),
      );
      const artifact = await normalizeScopedDocument(scope, filePath);
      return {
        path: scopedDisplayPath(scope, filePath),
        extractionMethod: artifact.extractionMethod,
        warnings: artifact.warnings,
        blocks: artifact.blocks.slice(0, 2_000),
      };
    }
    case "djl_create_document": {
      const format = stringField(args, "format");
      if (format !== "docx" && format !== "xlsx" && format !== "pptx" && format !== "pdf") {
        throw new Error("Unsupported document format.");
      }
      const rows = args.rows;
      const slides = args.slides;
      const paragraphs = optionalStringArray(args, "paragraphs");
      const title = stringField(args, "title");
      const name =
        typeof args.name === "string" && args.name.trim().length > 0 ? args.name.trim() : title;
      return createOfficeDeliverable({
        authorizedRoot: scope.authorizedRoot,
        format,
        name,
        title,
        ...(paragraphs ? { paragraphs } : {}),
        ...(Array.isArray(rows)
          ? { rows: rows.map((row) => (Array.isArray(row) ? row : [row])) }
          : {}),
        ...(Array.isArray(slides)
          ? {
              slides: slides.map((slide) => {
                const value = object(slide);
                return { title: stringField(value, "title"), body: stringField(value, "body") };
              }),
            }
          : {}),
      });
    }
    case "djl_modify_office_copy": {
      const replacements = Array.isArray(args.replacements)
        ? args.replacements.map((entry) => {
            const replacement = object(entry);
            const replace = replacement.replace;
            if (typeof replace !== "string") throw new Error("'replace' must be a string.");
            const caseSensitive = replacement.caseSensitive;
            if (caseSensitive !== undefined && typeof caseSensitive !== "boolean") {
              throw new Error("'caseSensitive' must be a boolean.");
            }
            return {
              find: stringField(replacement, "find"),
              replace,
              ...(caseSensitive === undefined ? {} : { caseSensitive }),
            };
          })
        : undefined;
      const cellUpdates = Array.isArray(args.cellUpdates)
        ? args.cellUpdates.map((entry) => {
            const update = object(entry);
            return {
              sheet: stringField(update, "sheet"),
              cell: stringField(update, "cell"),
              ...(Object.hasOwn(update, "value") ? { value: update.value } : {}),
              ...(typeof update.formula === "string" ? { formula: update.formula } : {}),
            };
          })
        : undefined;
      const appendRows = Array.isArray(args.appendRows)
        ? args.appendRows.map((entry) => {
            const append = object(entry);
            if (!Array.isArray(append.rows) || append.rows.some((row) => !Array.isArray(row))) {
              throw new Error("'rows' must be an array of row arrays.");
            }
            return {
              sheet: stringField(append, "sheet"),
              rows: append.rows as unknown[][],
            };
          })
        : undefined;
      return modifyOfficeDeliverable({
        authorizedRoot: scope.authorizedRoot,
        authorizedInputFiles: await scopedAttachmentInputFiles(scope),
        inputPath: stringField(args, "inputPath"),
        name: stringField(args, "name"),
        ...(replacements ? { replacements } : {}),
        ...(cellUpdates ? { cellUpdates } : {}),
        ...(appendRows ? { appendRows } : {}),
      });
    }
    case "djl_merge_pdfs": {
      const inputPaths = optionalStringArray(args, "inputPaths");
      if (!inputPaths) throw new Error("'inputPaths' is required.");
      return mergePdfDeliverable({
        authorizedRoot: scope.authorizedRoot,
        authorizedInputFiles: await scopedAttachmentInputFiles(scope),
        inputPaths,
        name: stringField(args, "name"),
      });
    }
    case "djl_split_pdf": {
      const pages = args.pages;
      return splitPdfDeliverable({
        authorizedRoot: scope.authorizedRoot,
        authorizedInputFiles: await scopedAttachmentInputFiles(scope),
        inputPath: stringField(args, "inputPath"),
        name: stringField(args, "name"),
        ...(Array.isArray(pages) && pages.every((page) => Number.isInteger(page))
          ? { pages: pages as number[] }
          : {}),
      });
    }
    case "djl_compare_pdfs":
      return comparePdfDeliverable({
        authorizedRoot: scope.authorizedRoot,
        authorizedInputFiles: await scopedAttachmentInputFiles(scope),
        beforePath: stringField(args, "beforePath"),
        afterPath: stringField(args, "afterPath"),
        name: stringField(args, "name"),
      });
    case "djl_export_text_pdf": {
      const filePath = await resolveAuthorizedInputPath(
        scope.authorizedRoot,
        stringField(args, "inputPath"),
        await scopedAttachmentInputFiles(scope),
      );
      const artifact = await normalizeScopedDocument(scope, filePath);
      if (artifact.blocks.length === 0) {
        throw new Error("No native text was available for a text-first PDF export.");
      }
      const sourceName = path.basename(filePath);
      return createOfficeDeliverable({
        authorizedRoot: scope.authorizedRoot,
        format: "pdf",
        name: stringField(args, "name"),
        title: stringField(args, "title"),
        paragraphs: [
          `Accessible text-first export. Source layout is not preserved. Source: ${sourceName}.`,
          ...artifact.blocks.map((block) => {
            const locator =
              block.locator.page !== undefined
                ? `page ${block.locator.page}`
                : block.locator.slide !== undefined
                  ? `slide ${block.locator.slide}`
                  : block.locator.sheet !== undefined
                    ? `sheet ${block.locator.sheet}, ${block.locator.cellRange ?? "cells"}`
                    : `paragraph ${block.locator.paragraph ?? "unknown"}`;
            return `[Source: ${sourceName}, ${locator}] ${block.text}`;
          }),
        ],
      });
    }
    case "djl_redact_pdf": {
      const searchTerms = optionalStringArray(args, "searchTerms");
      if (!searchTerms) throw new Error("'searchTerms' is required.");
      return redactPdfDeliverable({
        authorizedRoot: scope.authorizedRoot,
        authorizedInputFiles: await scopedAttachmentInputFiles(scope),
        inputPath: stringField(args, "inputPath"),
        name: stringField(args, "name"),
        searchTerms,
      });
    }
    default:
      throw new Error(`Unknown Work tool '${name}'.`);
  }
}

async function handleRpcRequest(
  scope: SessionScope,
  request: JsonRpcRequest,
  computerTurnId?: string,
  signal: AbortSignal = new AbortController().signal,
): Promise<Record<string, unknown> | null> {
  if (request.jsonrpc !== "2.0" || typeof request.method !== "string") {
    return jsonRpcError(request.id, -32600, "Invalid Request");
  }
  if (request.id === undefined) return null;
  switch (request.method) {
    case "initialize": {
      const params =
        typeof request.params === "object" && request.params !== null
          ? (request.params as Record<string, unknown>)
          : {};
      const requestedVersion =
        typeof params.protocolVersion === "string" ? params.protocolVersion : "2025-03-26";
      return jsonRpcResult(request.id, {
        protocolVersion: SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
          ? requestedVersion
          : "2025-06-18",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "djl-work", title: "DJL Work Tools", version: "1.0.0" },
      });
    }
    case "ping":
      return jsonRpcResult(request.id, {});
    case "tools/list":
      return jsonRpcResult(request.id, {
        tools: [
          ...TOOLS.filter(
            (tool) =>
              !scope.computerQa &&
              (scope.computerEngine === "legacy" ||
                !tool.name.startsWith("djl_computer_") ||
                (scope.computerEngine === "agent-desktop"
                  ? tool.name === "djl_computer_activity" &&
                    isComputerActivityHistoryAuthorized(scope.threadId)
                  : (tool.name === "djl_computer_activity" ||
                      tool.name === "djl_computer_history") &&
                    scope.computer?.canReadActivityHistory(computerTurnId) &&
                    isComputerActivityHistoryAuthorized(scope.threadId))),
          ),
          ...(scope.computer?.requestDefinitions(computerTurnId) ?? []),
          ...(scope.computerUse ? COMPUTER_USE_TOOLS : []),
          ...(!scope.computerQa && scope.marketing ? MARKETING_TOOLS : []),
        ],
      });
    case "tools/call": {
      const params = object(request.params);
      const name = stringField(params, "name");
      try {
        if (scope.computerEngine === "agent-desktop" && COMPUTER_USE_TOOL_NAMES.has(name)) {
          if (!scope.computerUse)
            throw new Error("Computer use is not installed in this build of DJL.");
          return jsonRpcResult(request.id, await scope.computerUse(name, params.arguments, signal));
        }
        const result = await executeTool(scope, name, params.arguments, computerTurnId);
        return jsonRpcResult(
          request.id,
          scope.computerEngine === "cua" && name.startsWith("computer_")
            ? result
            : COMPUTER_TOOLS.some((tool) => tool.name === name)
              ? computerToolMcpResult(result as Record<string, unknown>)
              : name === "djl_inspect_social_media"
                ? mediaEvidenceMcpResult(result as unknown as MediaEvidence)
                : toolSuccess(sanitizeToolResultPaths(scope, result)),
        );
      } catch (error) {
        return jsonRpcResult(request.id, toolFailure(error));
      }
    }
    default:
      return jsonRpcError(request.id, -32601, "Method not found");
  }
}

async function readJsonBody(request: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += bytes.byteLength;
    if (size > MAX_REQUEST_BYTES) throw new Error("MCP request body is too large.");
    chunks.push(bytes);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const make = (
  marketing?: MarketingToolHandler,
  multiPostSql?: SqlClient,
  multiPostStateDir?: string,
) =>
  Effect.gen(function* () {
    if (multiPostSql) yield* Effect.promise(() => getMultiPost(multiPostSql));
    const computerService = yield* Effect.serviceOption(ComputerService);
    const engine = yield* Effect.serviceOption(OrchestrationEngineService);
    const serverConfig = yield* Effect.serviceOption(ServerConfig);
    const sitePublisher = Option.isSome(serverConfig)
      ? new SitePublisher({ secretsDir: serverConfig.value.secretsDir })
      : null;
    /** Build and check the site, then put a Publish card in the chat. Never publishes. */
    const prepareSiteForChat = async (threadId: ThreadId, root: string) => {
      const prepared = await sitePublisher!.prepare(root).catch((error: unknown) => {
        if (error instanceof SitePublishError)
          throw new Error(error.log ? `${error.message}\n\n${error.log}` : error.message);
        throw error;
      });
      const payload: SiteReadyActivityPayload = {
        fileCount: prepared.files.length,
        bytes: prepared.bytes,
        suggestedName: prepared.suggestedName,
        linkedSiteName: prepared.link?.name ?? null,
        linkedSiteUrl: prepared.link?.url ?? null,
      };
      if (Option.isSome(engine)) {
        const createdAt = new Date().toISOString();
        const id = randomBytes(12).toString("hex");
        await Effect.runPromise(
          engine.value.dispatch({
            type: "thread.activity.append",
            commandId: CommandId.makeUnsafe(`site-ready:${id}`),
            threadId,
            activity: {
              id: EventId.makeUnsafe(`site-ready-${id}`),
              tone: "info",
              kind: SITE_READY_ACTIVITY_KIND,
              summary: prepared.link
                ? `Ready to update ${prepared.link.url}`
                : "Website ready to publish",
              payload,
              turnId: null,
              createdAt,
            },
            createdAt,
          }),
        );
      }
      return {
        ready: true,
        files: payload.fileCount,
        bytes: payload.bytes,
        ...(prepared.link
          ? { publishesTo: prepared.link.url }
          : { suggestedName: payload.suggestedName }),
        next: "A Publish card is now in the chat. Tell the user in one short sentence to tap Publish on it. Do not claim the site is online.",
      };
    };
    const computerEngine = computerUseEngine();
    const cuaEnabled = computerEngine === "cua";
    // One pinned agent-desktop child for the whole server, started on first use. The server is a
    // child of DJL.app, so macOS asks for Accessibility once, for DJL.
    const stateDir = Option.isSome(serverConfig) ? serverConfig.value.stateDir : undefined;
    const enginePath = process.env.DJL_AGENT_DESKTOP_PATH;
    // A build without the engine (an unprovisioned dev checkout) offers no computer tools at all.
    const engineInstalled = !!enginePath && existsSync(enginePath);
    if (computerEngine === "agent-desktop" && !engineInstalled)
      yield* Effect.logWarning(
        "computer use is off: the agent-desktop engine is not installed (run node apps/desktop/scripts/provision-agent-desktop.mjs)",
      );
    const engineHome = path.join(stateDir ?? tmpdir(), "agent-desktop");
    // The engine reports each batch command as it runs (names and values redacted), so DJL's
    // cursor overlay follows every action as it lands. The file is emptied after each batch.
    const engineTrace = new AgentDesktopTrace(path.join(engineHome, "progress.jsonl"));
    const agentDesktop =
      computerEngine === "agent-desktop" && engineInstalled
        ? new AgentDesktopClient({
            binaryPath: enginePath,
            home: engineHome,
            traceFile: engineTrace.file,
          })
        : undefined;
    const computerUse = agentDesktop
      ? new ComputerUse({
          engine: agentDesktop,
          audit: new ComputerAuditLog(
            stateDir ? path.join(stateDir, "computer-audit.jsonl") : undefined,
          ),
          selfPids: [process.pid, process.ppid],
          activity: agentComputerHub,
          trace: engineTrace,
        })
      : undefined;
    // The pinned version, read once from the binary when Settings first asks.
    let installedVersion: Promise<string | null> | undefined;
    const readInstalledVersion = () =>
      (installedVersion ??= new Promise((resolve) => {
        if (!engineInstalled || !enginePath) return resolve(null);
        // Like the engine itself, the probe gets none of DJL's own variables.
        execFile(
          enginePath,
          ["--version"],
          { timeout: 5_000, env: { AGENT_DESKTOP_HOME: engineHome } },
          (error, stdout) => resolve(error ? null : (/\d+\.\d+\.\d+\S*/.exec(stdout)?.[0] ?? null)),
        );
      }));
    agentComputerHub.register({
      status: async () => ({
        engine: computerEngine,
        installed: computerEngine === "agent-desktop" && engineInstalled,
        running: agentDesktop?.running() ?? false,
        version:
          computerEngine === "agent-desktop"
            ? (agentDesktop?.version() ?? (await readInstalledVersion()))
            : null,
      }),
      stop: (threadId) => {
        const threads = threadId ? [threadId] : (computerUse?.activeThreads() ?? []);
        for (const thread of threads) computerUse?.stop(thread);
        return threads;
      },
      describe: (threadId, tool, input) => computerUse?.describe(threadId, tool, input),
      thumbnail: (windowId) => computerUse?.thumbnail(windowId) ?? Promise.resolve(null),
    });
    const addressRef = yield* Ref.make<string | null>(null);
    const scopes = new Map<string, SessionScope>();

    const requestHandler: http.RequestListener = (request, response) => {
      void (async () => {
        const address = await Effect.runPromise(Ref.get(addressRef));
        const expectedUrl = address ? new URL(address) : null;
        const expectedHost = expectedUrl?.host ?? null;
        if (
          !isLoopbackAddress(request.socket.remoteAddress) ||
          !expectedUrl ||
          !expectedHost ||
          (request.headers.host !== expectedHost &&
            request.headers.host !== `localhost:${expectedUrl.port}`)
        ) {
          response.writeHead(403, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
          response.end("Forbidden");
          return;
        }
        if (request.url !== "/mcp") {
          response.writeHead(404, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
          response.end("Not Found");
          return;
        }
        if (request.method !== "POST") {
          response.writeHead(405, {
            Allow: "POST",
            "Content-Type": "text/plain",
            "Cache-Control": "no-store",
          });
          response.end("Method Not Allowed");
          return;
        }
        const authorization = request.headers.authorization;
        const rawToken = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
        const scope = rawToken ? scopes.get(tokenKey(rawToken)) : undefined;
        if (!scope) {
          response.writeHead(401, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "WWW-Authenticate": "Bearer",
          });
          response.end(JSON.stringify(jsonRpcError(null, -32001, "Unauthorized")));
          return;
        }
        const disconnected = new AbortController();
        response.on("close", () => {
          if (!response.writableFinished) disconnected.abort();
        });
        const turnHeader = request.headers["x-djl-computer-turn"];
        const computerTurnId =
          typeof turnHeader === "string" && turnHeader.length <= 128 ? turnHeader : undefined;
        try {
          const body = await readJsonBody(request);
          const requests = Array.isArray(body) ? body : [body];
          const results = (
            await Promise.all(
              requests.map((entry) =>
                handleRpcRequest(
                  scope,
                  entry as JsonRpcRequest,
                  computerTurnId,
                  disconnected.signal,
                ),
              ),
            )
          ).filter((entry): entry is Record<string, unknown> => entry !== null);
          if (results.length === 0) {
            response.writeHead(202, { "Cache-Control": "no-store" });
            response.end();
            return;
          }
          response.writeHead(200, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          });
          response.end(JSON.stringify(Array.isArray(body) ? results : results[0]));
        } catch (error) {
          response.writeHead(400, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          });
          response.end(
            JSON.stringify(
              jsonRpcError(null, -32700, error instanceof Error ? error.message : "Parse error"),
            ),
          );
        }
      })().catch(() => {
        if (!response.headersSent) response.writeHead(500, { "Cache-Control": "no-store" });
        response.end();
      });
    };

    // Bind within the layer scope so the endpoint is ready before any provider
    // session can register and is always closed with the server runtime.
    const server = http.createServer(requestHandler);
    const address = yield* Effect.tryPromise({
      try: () =>
        new Promise<string>((resolve, reject) => {
          server.once("error", reject);
          server.listen(0, "127.0.0.1", () => {
            server.off("error", reject);
            const bound = server.address();
            if (!bound || typeof bound === "string")
              reject(new Error("MCP server has no TCP address"));
            else resolve(`http://127.0.0.1:${bound.port}/mcp`);
          });
        }),
      catch: (cause) =>
        new WorkMcpServerError({ operation: "start", detail: String(cause), cause }),
    });
    yield* Ref.set(addressRef, address);
    yield* Effect.addFinalizer(() =>
      Effect.promise(async () => {
        const ownedScopes = [...scopes.values()];
        scopes.clear();
        await Promise.all(ownedScopes.map((scope) => scope.computer?.end()));
        agentComputerHub.register(undefined);
        engineTrace.close();
        agentDesktop?.stop();
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }),
    );

    const start: WorkMcpServerShape["start"] = Effect.void;

    const multipostTokens = new Map<string, string>();
    const registerSession: WorkMcpServerShape["registerSession"] = (input) =>
      Effect.tryPromise({
        try: async () => {
          const address = await Effect.runPromise(Ref.get(addressRef));
          if (!address) throw new Error("Work MCP server is not started.");
          const root = await realpath(input.authorizedRoot);
          const info = await lstat(root);
          if (!info.isDirectory() || info.isSymbolicLink()) {
            throw new Error("The authorized Work root is not a safe directory.");
          }
          const bearerToken = randomBytes(32).toString("base64url");
          if (input.attachmentsRoot) {
            await mkdir(input.attachmentsRoot, { recursive: true, mode: 0o700 });
          }
          const attachmentsRoot = input.attachmentsRoot
            ? await realpath(input.attachmentsRoot)
            : undefined;
          if (attachmentsRoot) {
            const attachmentsInfo = await lstat(attachmentsRoot);
            if (!attachmentsInfo.isDirectory() || attachmentsInfo.isSymbolicLink()) {
              throw new Error("The Work attachment root is not a safe directory.");
            }
          }
          const computer =
            cuaEnabled && Option.isSome(computerService)
              ? new CuaComputerSession({
                  manager: computerService.value.manager,
                  threadId: input.threadId,
                  sessionKey: tokenKey(bearerToken),
                  provider: input.provider ?? "opencode",
                  workspaceRoot: root,
                  ...(process.env.DJL_COMPUTER_QA_PROFILE === "1"
                    ? { allowedTools: COMPUTER_QA_TOOLS, requireSemanticTextTarget: true }
                    : {}),
                  ...(input.requestComputerApproval
                    ? { requestApproval: input.requestComputerApproval }
                    : {}),
                  ...(input.publishComputerApproval
                    ? { publishApproval: input.publishComputerApproval }
                    : {}),
                })
              : undefined;
          // The user approves each app once per chat, on the chat's own approval card.
          const approveApp = async (
            app: {
              readonly name: string;
              readonly bundleId: string;
              readonly readOnly?: boolean;
            },
            signal: AbortSignal,
          ) => {
            const { requestComputerApproval, publishComputerApproval } = input;
            if (!requestComputerApproval && !publishComputerApproval) return false;
            const request = {
              tool: "computer_use",
              arguments: { app: app.name, ...(app.bundleId ? { bundleId: app.bundleId } : {}) },
              foreground: false,
              // Marks the card as DJL's own; the chat shows the short app card only for this.
              computerApp: app.name,
              computerAppBundleId: app.bundleId,
              ...(app.readOnly ? { computerAppReadOnly: true } : {}),
            };
            const decision = await computerApprovalGate
              .requestDecision({
                threadId: input.threadId,
                signal,
                allowSession: true,
                publish: async (requestId, decision) => {
                  if (publishComputerApproval) {
                    await publishComputerApproval({
                      requestId,
                      ...request,
                      ...(decision !== undefined ? { decision } : {}),
                    });
                    return;
                  }
                  if (decision !== undefined) return;
                  const reply = await requestComputerApproval!(request, signal);
                  computerApprovalGate.respond(
                    input.threadId,
                    requestId,
                    reply === "acceptForSession" ? "accept" : reply,
                  );
                },
              })
              .catch(() => "cancel" as const);
            // An expired, cancelled or replaced prompt is not a decline.
            return decision === "accept" || decision === "acceptForSession"
              ? true
              : decision === "decline"
                ? false
                : "cancelled";
          };
          scopes.set(tokenKey(bearerToken), {
            computerEngine,
            computerQa: process.env.DJL_COMPUTER_QA_PROFILE === "1",
            ...(computer ? { computer } : {}),
            ...(computerUse
              ? {
                  computerUse: (name: string, args: unknown, signal: AbortSignal) =>
                    computerUse.execute(
                      { threadId: input.threadId, approve: approveApp },
                      name,
                      args,
                      signal,
                    ),
                }
              : {}),
            threadId: input.threadId,
            projectId: input.projectId ?? ProjectId.makeUnsafe(`work-${input.threadId}`),
            authorizedRoot: root,
            ...(marketing ? { marketing } : {}),
            ...(attachmentsRoot ? { attachmentsRoot } : {}),
            ...(sitePublisher
              ? { prepareSite: () => prepareSiteForChat(input.threadId, root) }
              : {}),
          });
          const multipost =
            multiPostSql && process.env.DJL_COMPUTER_QA_PROFILE !== "1"
              ? await (
                  await getMultiPost(multiPostSql)
                ).mcp.register(await multiPostScope(root, input.threadId, multiPostStateDir))
              : undefined;
          if (multipost) multipostTokens.set(bearerToken, multipost.bearerToken);
          return {
            ...(multipost ? { multipost } : {}),
            name: `djl_work_${createHash("sha256").update(input.threadId).digest("hex").slice(0, 12)}`,
            url: address,
            bearerToken,
            ...(computerUse ? { stopComputer: () => computerUse.stop(input.threadId) } : {}),
            ...(computer
              ? {
                  computer: {
                    begin: computer.begin.bind(computer),
                    end: computer.end.bind(computer),
                    toolNames: () => computer.definitions().map((tool) => tool.name),
                    requestHeaders: computer.requestHeaders.bind(computer),
                  },
                }
              : {}),
          };
        },
        catch: (cause) =>
          new WorkMcpServerError({
            operation: "registerSession",
            detail: cause instanceof Error ? cause.message : String(cause),
            cause,
          }),
      });

    const unregisterSession: WorkMcpServerShape["unregisterSession"] = (bearerToken) =>
      Effect.promise(async () => {
        const scope = scopes.get(tokenKey(bearerToken));
        scopes.delete(tokenKey(bearerToken));
        const multipostToken = multipostTokens.get(bearerToken);
        if (multiPostSql && multipostToken)
          (await getMultiPost(multiPostSql)).mcp.unregister(multipostToken);
        multipostTokens.delete(bearerToken);
        await scope?.computer?.end();
        if (scope?.computerUse) computerUse?.stop(scope.threadId);
      });

    return { start, registerSession, unregisterSession } satisfies WorkMcpServerShape;
  });

export const makeWorkMcpServerLive = (
  marketing?: MarketingToolHandler,
  multiPostSql?: SqlClient,
  multiPostStateDir?: string,
) => Layer.effect(WorkMcpServer, make(marketing, multiPostSql, multiPostStateDir));
export const WorkMcpServerLive = makeWorkMcpServerLive();
