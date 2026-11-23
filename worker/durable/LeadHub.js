import { DurableObject } from "cloudflare:workers";

/**
 * A single global instance that holds every open admin-dashboard WebSocket.
 * The Worker calls broadcast() when a lead is created or changed, and every
 * signed-in admin sees it instantly. Uses the WebSocket Hibernation API, so
 * idle connections cost nothing.
 */
export class LeadHub extends DurableObject {
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket upgrade", { status: 426 });
    }
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.send(JSON.stringify({ type: "hello", online: this.ctx.getWebSockets().length }));
    this.#broadcastPresence();
    return new Response(null, { status: 101, webSocket: client });
  }

  /** RPC from the Worker: push an event to every connected admin. */
  async broadcast(event) {
    const msg = JSON.stringify(event);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(msg);
      } catch {
        /* socket already closing */
      }
    }
  }

  async webSocketMessage(ws, message) {
    if (message === "ping") ws.send("pong");
  }

  async webSocketClose(ws, code) {
    try {
      ws.close(code === 1005 ? 1000 : code, "closing");
    } catch {
      /* already closed */
    }
    this.#broadcastPresence(ws);
  }

  async webSocketError(ws) {
    this.#broadcastPresence(ws);
  }

  #broadcastPresence(closing) {
    const sockets = this.ctx.getWebSockets().filter((s) => s !== closing);
    const msg = JSON.stringify({ type: "presence", online: sockets.length });
    for (const ws of sockets) {
      try {
        ws.send(msg);
      } catch {
        /* ignore */
      }
    }
  }
}
