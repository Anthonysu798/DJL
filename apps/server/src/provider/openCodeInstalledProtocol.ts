export class OpenCodeProtocolError extends Error {
  readonly code: "incompatible" | "timeout";
  constructor(code: "incompatible" | "timeout") {
    super(
      code === "timeout"
        ? "OpenCode compatibility check timed out. Check the CLI setup and try again."
        : "This OpenCode installation is incompatible with DJL. Install a supported OpenCode 1.x CLI.",
    );
    this.name = "OpenCodeProtocolError";
    this.code = code;
  }
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function validateOpenCodeProtocol(document: unknown, version: unknown): void {
  const doc = record(document);
  if (
    typeof version !== "string" ||
    !/^1\.\d+\.\d+(?:[-+].*)?$/.test(version) ||
    typeof doc.openapi !== "string" ||
    !doc.openapi.startsWith("3.")
  ) {
    throw new OpenCodeProtocolError("incompatible");
  }
  const paths = record(doc.paths);
  for (const [path, requiredFields] of [
    ["/session", ["permission"]],
    ["/session/{sessionID}/message", ["parts", "model"]],
    ["/session/{sessionID}/prompt_async", ["parts", "model"]],
    ["/permission/{requestID}/reply", ["reply"]],
  ] as const) {
    const operation = record(record(paths[path]).post);
    const schema = record(
      record(record(record(operation.requestBody).content)["application/json"]).schema,
    );
    const properties = record(schema.properties);
    if (
      schema.type !== "object" ||
      requiredFields.some((field) => {
        let property = record(properties[field]);
        if (
          typeof property.$ref === "string" &&
          property.$ref.startsWith("#/components/schemas/")
        ) {
          property = record(record(record(doc.components).schemas)[property.$ref.slice(21)]);
        }
        const expected = field === "model" ? "object" : field === "reply" ? "string" : "array";
        return property.type !== expected;
      }) ||
      Object.keys(record(operation.responses)).length === 0
    ) {
      throw new OpenCodeProtocolError("incompatible");
    }
  }
}

export async function assertOpenCodeServerCompatibility(
  url: string,
  password?: string,
): Promise<void> {
  const headers = password
    ? { Authorization: `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}` }
    : undefined;
  try {
    const [health, doc] = await Promise.all(
      ["/global/health", "/doc"].map(async (path) => {
        const response = await fetch(new URL(path, url), {
          headers,
          // A cold local server can announce its URL before protocol responses are ready.
          signal: AbortSignal.timeout(15_000),
        });
        if (!response.ok) throw new OpenCodeProtocolError("incompatible");
        return response.json() as Promise<unknown>;
      }),
    );
    validateOpenCodeProtocol(doc, record(health).version);
  } catch (error) {
    if (error instanceof OpenCodeProtocolError) throw error;
    throw new OpenCodeProtocolError(
      error instanceof Error && /Timeout|Abort/.test(error.name) ? "timeout" : "incompatible",
    );
  }
}
