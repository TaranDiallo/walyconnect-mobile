import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const NIMBA_API_URL = "https://api.nimbasms.com/v1/messages";

serve(async (req: Request) => {
  // Verify the request comes from Supabase Auth
  const hookSecret = Deno.env.get("HOOK_SECRET") ?? "";
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!hookSecret || authHeader !== `Bearer ${hookSecret}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const payload = await req.json();

  const phone: string = payload.user?.phone ?? "";
  const otp: string = payload.sms?.otp ?? "";

  if (!phone || !otp) {
    return new Response(JSON.stringify({ error: "Missing phone or otp" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const serviceId = Deno.env.get("NIMBA_SERVICE_ID") ?? "";
  const secretToken = Deno.env.get("NIMBA_SECRET_TOKEN") ?? "";
  const senderName = Deno.env.get("NIMBA_SENDER_NAME") ?? "WalyConn";

  const message = `Votre code WalyConnect : ${otp}`;

  const response = await fetch(NIMBA_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: [phone],
      message,
      sender_name: senderName,
      service_id: serviceId,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Nimba SMS error ${response.status}: ${text}`);
  }

  return new Response(JSON.stringify({}), {
    headers: { "Content-Type": "application/json" },
  });
});
