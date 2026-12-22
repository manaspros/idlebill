// Once per round: posts IDLEBILL_BODY to IDLEBILL_POST with an Authorization
// header. {i} is the round number.
export default async (send) => {
  for (let i = 0; i < Number(process.env.IDLEBILL_ROUNDS ?? 1); i++) {
    const res = await send(process.env.IDLEBILL_POST, {
      method: "POST", body: process.env.IDLEBILL_BODY.replaceAll("{i}", String(i)),
      headers: { "content-type": "application/json", authorization: process.env.IDLEBILL_AUTH },
    });
    await res.arrayBuffer();
  }
};
