// Answers the two JSON-RPC calls soroban-events-queue makes: a live chain with no new events.
export default async (request) => {
  const { method } = await request.json();
  const result = method === "getLatestLedger" ? { sequence: 500000 } : { events: [], latestLedger: 500000 };
  return Response.json({ jsonrpc: "2.0", id: 1, result });
};
