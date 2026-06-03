/** claw-rl Bridge — JSON-RPC server for OpenClaw plugin (TS migration) */
export type RPCMethod = (params: Record<string, unknown>) => Promise<unknown>;

export class RLBridge {
  private methods = new Map<string, RPCMethod>();

  /** Register a JSON-RPC method */
  register(method: string, handler: RPCMethod): void {
    this.methods.set(method, handler);
  }

  /** Handle incoming JSON-RPC request */
  async handle(request: string): Promise<string> {
    try {
      const msg = JSON.parse(request) as { id?: string; method: string; params?: Record<string, unknown> };
      const handler = this.methods.get(msg.method);

      if (!handler) {
        return JSON.stringify({
          id: msg.id, jsonrpc: "2.0",
          error: { code: -32601, message: `Method not found: ${msg.method}` },
        });
      }

      const result = await handler(msg.params ?? {});
      return JSON.stringify({ id: msg.id, jsonrpc: "2.0", result });

    } catch (e) {
      return JSON.stringify({
        id: null, jsonrpc: "2.0",
        error: { code: -32603, message: String(e) },
      });
    }
  }

  /** List registered methods */
  listMethods(): string[] { return [...this.methods.keys()]; }
}
