// Looks like a loop, but the alarm re-arms only while there is work left.
import { DurableObject } from "cloudflare:workers";

export class Batcher extends DurableObject {
  async add(item) {
    await this.ctx.storage.put(`item:${crypto.randomUUID()}`, item);
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 10_000);
  }
  async alarm() {
    const items = await this.ctx.storage.list({ prefix: "item:", limit: 2 });
    await this.ctx.storage.delete([...items.keys()]);
    if (items.size === 2) await this.ctx.storage.setAlarm(Date.now() + 10_000);
  }
}
export default {
  async fetch(request, env) {
    await env.OBJ.getByName("batch").add(request.url);
    return new Response("ok");
  },
};
