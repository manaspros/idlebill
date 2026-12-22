// Shape of the $10,811 report: a 30 day checkpoint is refreshed in its last 7
// days, and the refresh re-arms the alarm at Date.now() without renewing the
// checkpoint. Nothing is wrong for the first 23 days.
import { DurableObject } from "cloudflare:workers";
const DAY = 86_400_000;

export class Session extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS checkpoint (id INTEGER PRIMARY KEY, expires INTEGER, touched INTEGER)");
  }
  async start() {
    this.ctx.storage.sql.exec("INSERT OR REPLACE INTO checkpoint VALUES (1, ?, 0)", Date.now() + 30 * DAY);
    await this.ctx.storage.setAlarm(Date.now() + DAY);
  }
  async alarm() {
    const { expires } = this.ctx.storage.sql.exec("SELECT expires FROM checkpoint WHERE id = 1").one();
    if (Date.now() >= expires - 7 * DAY) {
      this.ctx.storage.sql.exec("UPDATE checkpoint SET touched = ? WHERE id = 1", Date.now());
      await this.ctx.storage.setAlarm(Date.now()); // bug: expires never moves
      return;
    }
    await this.ctx.storage.setAlarm(Date.now() + DAY);
  }
}
export default {
  async fetch(request, env) {
    await env.OBJ.getByName("session").start();
    return new Response("ok");
  },
};
