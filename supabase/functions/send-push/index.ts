// supabase/functions/send-push/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req: Request) => {
  try {
    const { user_id, title, body, data } = await req.json() as {
      user_id: string;
      title: string;
      body: string;
      data?: Record<string, unknown>;
    };

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: profile } = await supabase
      .from("profiles")
      .select("expo_push_token")
      .eq("user_id", user_id)
      .single();

    const token = profile?.expo_push_token as string | null;
    if (!token) {
      return new Response(JSON.stringify({ sent: false, reason: "no_token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const resp = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        to: token,
        title,
        body,
        data: data ?? {},
        sound: "default",
        priority: "high",
      }),
    });

    const result = await resp.json() as {
      data?: { status: string; details?: { error?: string } };
    };

    // Token expiré : nettoyer pour ne plus tenter d'envoyer
    if (result?.data?.status === "error" &&
        result?.data?.details?.error === "DeviceNotRegistered") {
      await supabase
        .from("profiles")
        .update({ expo_push_token: null })
        .eq("user_id", user_id);
    }

    return new Response(JSON.stringify({ sent: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
