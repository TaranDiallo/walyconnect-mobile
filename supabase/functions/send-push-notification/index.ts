// supabase/functions/send-push-notification/index.ts
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { "Content-Type": "application/json" } });
  }

  // Vérifier le service role key (appel serveur uniquement)
  const authHeader = req.headers.get("Authorization");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!serviceRoleKey || authHeader !== `Bearer ${serviceRoleKey}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: { token: string; title: string; body: string; data?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }

  if (!body.token || !body.title || !body.body) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: { "Content-Type": "application/json" } });
  }

  let expoRes: Response;
  try {
    expoRes = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: body.token,
        sound: "default",
        title: body.title,
        body: body.body,
        data: body.data ?? {},
      }),
    });
  } catch (err) {
    console.error("Expo push fetch failed:", err);
    return new Response(JSON.stringify({ error: "Expo unreachable" }), { status: 500 });
  }

  const result = await expoRes.json();
  return new Response(JSON.stringify(result), {
    status: expoRes.ok ? 200 : 500,
    headers: { "Content-Type": "application/json" },
  });
});
