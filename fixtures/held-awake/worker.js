// No alarm and no queue, but a setInterval keeps the object from hibernating,
// so it is billed for duration the whole time.
import { DurableObject } from "cloudflare:workers";

export class Ticker extends DurableObject {
  start() {
    this.timer ??= setInterval(() => {}, 1000);
    return "ok";
  }
}
export default {
  async fetch(request, env) {
    return new Response(await env.OBJ.getByName("ticker").start());
  },
};
