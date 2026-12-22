// Shape of the $34,895 report: every wake-up schedules another alarm, so the
// alarm wakes the object, which schedules an alarm. The health check also scans
// a log that it appends to.
import { DurableObject } from "cloudflare:workers";

export class Agent extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS health (at INTEGER, ok INTEGER)");
    ctx.blockConcurrencyWhile(() => this.onStart());
  }
  async onStart() {
    await this.ctx.storage.setAlarm(Date.now() + 60_000); // bug: no getAlarm() check
  }
  async alarm() {
    this.ctx.storage.sql.exec("INSERT INTO health VALUES (?, 1)", Date.now());
    this.ctx.storage.sql.exec("SELECT count(*) AS n FROM health WHERE ok = 1").one();
  }
  hello() {
    return "ok";
  }
}
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    return new Response(await env.OBJ.getByName(pathname).hello());
  },
};
