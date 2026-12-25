const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: JSON_HEADERS,
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      Allow: "POST, OPTIONS",
      "Cache-Control": "no-store",
    },
  });
}

export async function onRequestPost({ request, env }) {
  const providedKey = (request.headers.get("x-staff-key") || "").trim();
  const expectedKey = (env.TICKET_STAFF_KEY || "").trim();

  if (!expectedKey) {
    return jsonResponse(
      { ok: false, status: "CONFIG_ERROR", error: "TICKET_STAFF_KEY is not configured." },
      500
    );
  }

  if (!providedKey || providedKey !== expectedKey) {
    return jsonResponse(
      { ok: false, status: "UNAUTHORIZED", error: "Invalid staff key." },
      401
    );
  }

  const appsScriptUrl = (env.APPS_SCRIPT_TICKET_URL || "").trim();
  if (!appsScriptUrl) {
    return jsonResponse(
      { ok: false, status: "CONFIG_ERROR", error: "APPS_SCRIPT_TICKET_URL is not configured." },
      500
    );
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, status: "BAD_REQUEST", error: "Invalid JSON body." }, 400);
  }

  const code = String(body.code || "").trim().toUpperCase();
  if (!code) {
    return jsonResponse({ ok: false, status: "BAD_REQUEST", error: "Missing ticket code." }, 400);
  }

  try {
    const upstream = await fetch(appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      redirect: "follow",
      body: JSON.stringify({ action: "verify", code }),
    });

    const rawText = await upstream.text();
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return jsonResponse(
        {
          ok: false,
          status: "UPSTREAM_ERROR",
          error: "Apps Script returned a non-JSON response.",
        },
        502
      );
    }

    const httpStatus = upstream.ok ? 200 : upstream.status;
    return jsonResponse(parsed, httpStatus);
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        status: "NETWORK_ERROR",
        error: err instanceof Error ? err.message : "Failed to reach Apps Script.",
      },
      502
    );
  }
}