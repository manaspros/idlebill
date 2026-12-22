export default async (send) => {
  const { webSocket } = await send("/", { headers: { Upgrade: "websocket" } });
  webSocket.accept();
  const echoed = new Promise((r) => webSocket.addEventListener("message", r));
  webSocket.send("hi");
  await Promise.race([echoed, new Promise((r) => setTimeout(r, 5000))]);
  webSocket.close(1000);
};
