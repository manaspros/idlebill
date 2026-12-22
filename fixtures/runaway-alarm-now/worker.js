// The smallest loop: an alarm that always re-arms itself for right now.
import { DurableObject } from "cloudflare:workers";

export class Poller extends DurableObject {
  async start() {
    await this.ctx.storage.setAlarm(Date.now());
  }
  async alarm() {
    const n = (await this.ctx.storage.get("n")) ?? 0;
    await this.ctx.storage.put("n", n + 1);
    await this.ctx.storage.setAlarm(Date.now());
  }
}
export default {
  async fetch(request, env) {
    await env.OBJ.getByName("poller").start();
    return new Response("ok");
  },
};
