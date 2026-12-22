// The WebSocket handler is set on the instance, as the Agents SDK does, and
// one message books one alarm.
import { DurableObject } from "cloudflare:workers";
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.webSocketMessage = async (ws, message) => {
      await ctx.storage.setAlarm(Date.now() + 60_000);
      ws.send(message);
    };
  }
  fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  alarm() {}
}
export default { fetch: (request, env) => env.ROOM.getByName("a").fetch(request) };
