// Shape of the $36,000 report: the consumer calls the public API, whose default
// is to enqueue. The reported system eventually deduplicated; this one does not.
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
      await env.MEMORY.put(`status:${job.id}`, "processing");
      // bug: write_mode is not set, so the API queues the job again
      await env.SELF.fetch("https://api/v1/memory", { method: "POST", body: JSON.stringify(job) });
      await env.MEMORY.put(`status:${job.id}`, "done");
    }
  },
};
