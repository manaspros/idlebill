// The alarm always throws. Cloudflare retries it up to 6 times, then drops it.
import { DurableObject } from "cloudflare:workers";

export class Broken extends DurableObject {
  async start() {
    await this.ctx.storage.setAlarm(Date.now() + 1000);
  }
  async alarm() {
    throw new Error("always fails");
  }
}
export default {
  async fetch(request, env) {
    await env.OBJ.getByName("broken").start();
    return new Response("ok");
  },
};
