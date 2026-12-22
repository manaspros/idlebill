// The consumer needs a table that only the migrations create.
export default {
  async queue(batch, env) {
    for (const m of batch.messages) {
      await env.DB.prepare("INSERT INTO jobs (id, state) VALUES (?, 'done')").bind(m.body.id).run();
      const { log } = await env.DB.prepare("SELECT count(*) AS log FROM job_log").first();
      if (log !== 1) throw new Error(`the trigger from 0002 did not run: ${log}`);
    }
  },
};
