// Runs forever on purpose, once an hour. Active while idle, but cheap.
import { DurableObject } from "cloudflare:workers";

export class Janitor extends DurableObject {
  async start() {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 3_600_000);
  }
  async alarm() {
    await this.ctx.storage.put("lastRun", Date.now());
    await this.ctx.storage.setAlarm(Date.now() + 3_600_000);
  }
}
export default {
  async fetch(request, env) {
    await env.OBJ.getByName("janitor").start();
    return new Response("ok");
  },
};
