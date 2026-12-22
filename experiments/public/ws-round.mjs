// Once per round: opens a WebSocket at IDLEBILL_WS, sends each line of
// IDLEBILL_MSG, waits until the replies stop, closes. {i} is the round number.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export default async (send) => {
  for (let i = 0; i < Number(process.env.IDLEBILL_ROUNDS ?? 1); i++) {
    const fill = (s) => s.replaceAll("{i}", String(i));
    const res = await send(fill(process.env.IDLEBILL_WS), { headers: { Upgrade: "websocket", ...(process.env.IDLEBILL_ORIGIN && { Origin: process.env.IDLEBILL_ORIGIN }) } });
    if (!res.webSocket) { await res.arrayBuffer(); continue; }
    let last = 0;
    res.webSocket.addEventListener("message", (e) => {
      last = performance.now();
      if (process.env.IDLEBILL_WS_DEBUG) console.error(String(e.data).slice(0, 300));
    });
    res.webSocket.accept();
    const quiet = async (max) => {
      const start = performance.now();
      last = 0;
      while (performance.now() - start < max && !(last && performance.now() - last > 150)) await wait(20);
    };
    await quiet(300);
    for (const line of (process.env.IDLEBILL_MSG ?? "").split("\n").filter(Boolean)) {
      res.webSocket.send(fill(line));
      await quiet(3000);
    }
    res.webSocket.close(1000);
    await wait(50);
  }
};
