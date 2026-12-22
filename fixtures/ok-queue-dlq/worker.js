// Every message fails. Retries run out and the message goes to a dead letter
// queue that nothing consumes.
export default {
  async fetch(request, env) {
    await env.JOBS.send({ url: request.url });
    return new Response("queued");
  },
  async queue(batch) {
    for (const message of batch.messages) message.retry();
  },
};
