export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const key = (url.searchParams.get("key") || "").trim().toUpperCase();

  const allowedKeys = String(env.DECK_ACCESS_KEYS || "")
    .split(",")
    .map((k) => k.trim().toUpperCase())
    .filter(Boolean);

  if (!key || !allowedKeys.includes(key)) {
    return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  }

  const obj = await env.DECK_BUCKET.get("sponsoring-deck.pdf");
  if (!obj) {
    return new Response(JSON.stringify({ ok: false, error: "Deck missing" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const pdfBytes = await obj.arrayBuffer();
  return new Response(pdfBytes, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="IT-DAYZ-12-Sponsorship-Deck.pdf"',
      "Cache-Control": "no-store, private",
    },
  });
}