import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const NIMBA_API_URL = "https://api.nimbasms.com/v1/messages";

interface NimbaMessage {
  messageid?: string;
  contact?: string;
  status?: string;
}

interface NimbaResponse {
  messages?: NimbaMessage[];
  batch_id?: string;
}

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
);

async function logSms(fields: {
  user_id?: string;
  recipient: string;
  message: string;
  sender_name: string;
  message_id?: string;
  batch_id?: string;
  status: "sent" | "failed";
  error?: string;
  sent_at?: string;
}): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from("sms_logs").insert(fields);
    if (error) console.error("sms_logs insert error:", error.message, { recipient: fields.recipient, status: fields.status });
  } catch (err) {
    console.error("sms_logs insert failed:", err, { recipient: fields.recipient, status: fields.status });
  }
}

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
  const message = `Votre code WalyConnect : ${sms.otp}`;
  const basicAuth = btoa(`${accountSid}:${authToken}`);

  let nimbaRes: Response;
  try {
    nimbaRes = await fetch(NIMBA_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ to: [phone], message, sender_name: senderName }),
    });
  } catch (fetchErr) {
    console.error("Nimba fetch failed:", fetchErr);
    await logSms({
      user_id: user.id,
      recipient: phone,
      message,
      sender_name: senderName,
      status: "failed",
      error: "Nimba unreachable",
    });
    return new Response(
      JSON.stringify({ error: "Nimba unreachable" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!nimbaRes.ok) {
    const errorText = await nimbaRes.text();
    console.error(`Nimba error ${nimbaRes.status}:`, errorText);
    await logSms({
      user_id: user.id,
      recipient: phone,
      message,
      sender_name: senderName,
      status: "failed",
      error: `Nimba ${nimbaRes.status}: ${errorText}`,
    });
    return new Response(
      JSON.stringify({ error: `Nimba SMS error ${nimbaRes.status}`, detail: errorText }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  let nimbaData: NimbaResponse = {};
  try {
    nimbaData = (await nimbaRes.json()) as NimbaResponse;
  } catch {
    // Response body not parseable — log without message_id
  }

  await logSms({
    user_id: user.id,
    recipient: phone,
    message,
    sender_name: senderName,
    message_id: nimbaData.messages?.[0]?.messageid,
    batch_id: nimbaData.batch_id,
    status: "sent",
    sent_at: new Date().toISOString(),
  });

  return new Response(JSON.stringify({}), {
    headers: { "Content-Type": "application/json" },
  });
});
