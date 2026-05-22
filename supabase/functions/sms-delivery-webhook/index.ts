import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

interface NimbaDeliveryReport {
  messageid: string;
  contact: string;
  status: string;
  error?: string;
}

// Maps Nimba delivery status to our sms_logs status values
const STATUS_MAP: Record<string, string> = {
  received: "delivered",
  failed: "failed",
  sent: "sent",
};

function timingSafeCompare(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const len = Math.max(aBytes.length, bBytes.length);
  let result = aBytes.length ^ bBytes.length;
  for (let i = 0; i < len; i++) {
    result |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return result === 0;
}

const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
);

Deno.serve(async (req: Request) => {
  // Nimba sends a GET to verify the URL is reachable before registering the webhook
  if (req.method === "GET") {
    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const webhookSecret = Deno.env.get("NIMBA_WEBHOOK_SECRET") ?? "";
  const signature =
    req.headers.get("x-nimba-signature") ??
    new URL(req.url).searchParams.get("secret") ??
    "";

  if (!webhookSecret || !timingSafeCompare(signature, webhookSecret)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  let report: NimbaDeliveryReport;
  try {
    report = (await req.json()) as NimbaDeliveryReport;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!report.messageid || !report.contact) {
    return new Response(
      JSON.stringify({ error: "Missing messageid or contact" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const status = STATUS_MAP[report.status];
  if (!status) {
    console.warn("Unknown Nimba delivery status, ignoring:", report.status, { messageid: report.messageid });
    return new Response(JSON.stringify({ ok: true }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const update: Record<string, unknown> = {
    status,
    error: report.error ?? null,
  };
  if (status === "delivered") {
    update.delivered_at = new Date().toISOString();
  }

  const recipient = report.contact.replace(/^\+/, "");

  const { error: dbError } = await supabaseAdmin
    .from("sms_logs")
    .update(update)
    .eq("message_id", report.messageid)
    .eq("recipient", recipient);

  if (dbError) {
    console.error("sms_logs update failed:", dbError.message, { messageid: report.messageid });
    return new Response(
      JSON.stringify({ error: "DB update failed" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
