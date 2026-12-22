// Closer to the $36,000 report as written: the same loop, but an idempotency
// check ends it after 7 trips. Expensive per request, yet it does stop.
export default {
  async fetch(request, env) {
    const job = await request.json();
    const mode = job.write_mode ?? "async";
    if (mode === "async") {
      await env.JOBS.send(job);
      return new Response(null, { status: 202 });
    }
    await env.MEMORY.put(job.id, JSON.stringify(job));
    return new Response("written");
  },
  async queue(batch, env) {
    for (const message of batch.messages) {
      const job = message.body;
      const trips = (job.trips ?? 0) + 1;
      if (trips > 7) continue;
      await env.MEMORY.put(`status:${job.id}`, "processing");
      // bug: write_mode is not set, so the API queues the job again
      await env.SELF.fetch("https://api/v1/memory", { method: "POST", body: JSON.stringify({ ...job, trips }) });
      await env.MEMORY.put(`status:${job.id}`, "done");
    }
  },
};
