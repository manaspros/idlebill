// Sets the instance up, then per round: creates an agent, gives it a wake-up
// webhook (outbound calls are stubbed) and sends it a message.
export default async (send) => {
  let key;
  const call = async (method, path, body, headers = {}) => {
    const res = await send(`https://idlebill.test/api/v1${path}`, { method, body: JSON.stringify(body), headers: { "content-type": "application/json", ...(key ? { authorization: `Bearer ${key}` } : {}), ...headers } });
    const text = await res.text();
    if (!res.ok) console.error(method, path, res.status, text.slice(0, 200));
    return JSON.parse(text);
  };
  key = (await call("POST", "/setup", { setup_secret: "test".repeat(8), name: "owner" })).access_key;
  for (let i = 0; i < Number(process.env.IDLEBILL_ROUNDS ?? 1); i++) {
    const { principal } = await call("POST", "/agents", { name: `a${i}` });
    await call(process.env.WAKE_METHOD ?? "PUT", `/agents/${principal.id}/wake/config`, { provider: "grokbot", url: "https://api2.cursor.sh/automations/webhook/test", token: "test" });
    await call("POST", "/messages", { to: [principal.id], type: "text", content: "hi" }, { "idempotency-key": `k${i}` });
  }
};
