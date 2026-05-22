import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const NIMBA_API_URL = "https://api.nimbasms.com/v1/messages";

Deno.serve(async (req: Request) => {
  const payload = await req.text();

  let user: { id?: string; phone: string };
  let sms: { otp: string };

  try {
    const rawSecret = Deno.env.get("SEND_SMS_HOOK_SECRET") ?? "";
    const base64Secret = rawSecret.replace("v1,whsec_", "");
    const wh = new Webhook(base64Secret);
    const verified = wh.verify(payload, Object.fromEntries(req.headers)) as {
      user: { id?: string; phone: string };
      sms: { otp: string };
    };
    user = verified.user;
    sms = verified.sms;
  } catch {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!user.phone || !sms.otp) {
    return new Response(JSON.stringify({ error: "Missing phone or otp" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Nimba expects bare digits without leading + (e.g. "224623..." not "+224623...")
  const phone = user.phone.replace(/^\+/, "");
  if (!phone) {
    return new Response(JSON.stringify({ error: "Invalid phone" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const accountSid = Deno.env.get("NIMBA_ACCOUNT_SID") ?? "";
  const authToken = Deno.env.get("NIMBA_AUTH_TOKEN") ?? "";
  const senderName = Deno.env.get("NIMBA_SENDER_NAME") ?? "WalyConn";

  const basicAuth = btoa(`${accountSid}:${authToken}`);

  let nimbaRes: Response;
  try {
    nimbaRes = await fetch(NIMBA_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: [phone],
        message: `Votre code WalyConnect : ${sms.otp}`,
        sender_name: senderName,
      }),
    });
  } catch (fetchErr) {
    console.error("Nimba fetch failed:", fetchErr);
    return new Response(
      JSON.stringify({ error: "Nimba unreachable" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!nimbaRes.ok) {
    const text = await nimbaRes.text();
    console.error(`Nimba error ${nimbaRes.status}:`, text);
    return new Response(
      JSON.stringify({ error: `Nimba SMS error ${nimbaRes.status}`, detail: text }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(JSON.stringify({}), {
    headers: { "Content-Type": "application/json" },
  });
});
