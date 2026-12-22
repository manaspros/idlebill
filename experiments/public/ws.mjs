// Opens a WebSocket, sends one message, closes. Path from IDLEBILL_WS.
export default async (send) => {
  for (let i = 0; i < 3; i++) {
    const res = await send(process.env.IDLEBILL_WS, { headers: { Upgrade: "websocket" } });
    if (!res.webSocket) { await res.arrayBuffer(); continue; }
    res.webSocket.accept();
    res.webSocket.send(process.env.IDLEBILL_MSG ?? "hello");
    await new Promise((r) => setTimeout(r, 300));
    res.webSocket.close(1000);
    await new Promise((r) => setTimeout(r, 200));
  }
};
