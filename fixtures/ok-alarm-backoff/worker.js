// Upstream is down. The alarm retries with exponential backoff and gives up
// after 8 attempts.
import { DurableObject } from "cloudflare:workers";

export class Delivery extends DurableObject {
  async start() {
    await this.ctx.storage.put("attempt", 0);
    await this.ctx.storage.setAlarm(Date.now() + 1000);
  }
  async alarm() {
    const attempt = (await this.ctx.storage.get("attempt")) + 1;
    const res = await fetch("https://upstream.example/hook", { method: "POST" });
    if (res.ok || attempt >= 8) return this.ctx.storage.deleteAll();
    await this.ctx.storage.put("attempt", attempt);
    await this.ctx.storage.setAlarm(Date.now() + 1000 * 2 ** attempt);
  }
}
export default {
  async fetch(request, env) {
    await env.OBJ.getByName("delivery").start();
    return new Response("ok");
  },
};
