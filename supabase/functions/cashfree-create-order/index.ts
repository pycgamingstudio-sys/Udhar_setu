import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const PROJECT_REF = "bvmrklbcigotmjzbptgt";
const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

function json(body: unknown, status = 200, origin = "*") {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "*";
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);
  if (Number(req.headers.get("content-length") ?? 0) > 16 * 1024) return json({ error: "Request body is too large." }, 413, origin);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const legacyServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
    // Prefer the legacy service-role JWT because it bypasses RLS for trusted server-side order operations.
    const adminKey = legacyServiceKey || (secretKeys ? JSON.parse(secretKeys).default : undefined);
    const clientId = Deno.env.get("CASHFREE_CLIENT_ID");
    const clientSecret = Deno.env.get("CASHFREE_CLIENT_SECRET");
    const appBaseUrl = Deno.env.get("APP_BASE_URL");
    const environment = Deno.env.get("CASHFREE_ENV") ?? "sandbox";

    if (!supabaseUrl || !adminKey || !clientId || !clientSecret || !appBaseUrl) {
      return json({ error: "Payment is not configured yet. Ask the app administrator to finish payment setup." }, 503, origin);
    }
    if (!["sandbox", "production"].includes(environment)) {
      return json({ error: "Invalid CASHFREE_ENV configuration." }, 500, origin);
    }

    const baseUrl = new URL(appBaseUrl);
    if (baseUrl.protocol !== "https:" && baseUrl.hostname !== "localhost") {
      return json({ error: "APP_BASE_URL must use HTTPS." }, 500, origin);
    }
    const allowedOrigin = baseUrl.origin;
    if (origin !== "*" && origin !== allowedOrigin && !/^http:\/\/localhost(:\d+)?$/.test(origin)) {
      return json({ error: "Origin not allowed." }, 403, origin);
    }

    const authHeader = req.headers.get("Authorization");
    const accessToken = authHeader?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return json({ error: "Sign in before purchasing a plan." }, 401, origin);

    const admin = createClient(supabaseUrl, adminKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await admin.auth.getUser(accessToken);
    if (authError || !authData.user) return json({ error: "Your session is invalid. Please sign in again." }, 401, origin);

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > 16 * 1024) return json({ error: "Request body is too large." }, 413, origin);
    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ error: "Invalid request body." }, 400, origin);
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid JSON body." }, 400, origin);
    }
    const plan = body.plan;
    if (plan !== "monthly" && plan !== "yearly" && plan !== "lifetime") return json({ error: "Choose a valid plan." }, 400, origin);

    if (plan === "lifetime") {
      const { data: slot, error: slotError } = await admin.from("founder_offer_slots")
        .select("slot").eq("user_id", authData.user.id).maybeSingle();
      const { data: trial, error: trialError } = await admin.from("user_trials")
        .select("ends_at").eq("user_id", authData.user.id).maybeSingle();
      if (slotError || trialError) return json({ error: "Could not verify offer eligibility." }, 503, origin);
      if (!slot || !trial || new Date(trial.ends_at).getTime() > Date.now())
        return json({ error: "Lifetime offer is not available for this account yet." }, 403, origin);
    }

    const { data: profileRow, error: profileError } = await admin
      .from("user_app_data")
      .select("data")
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (profileError || !profileRow) return json({ error: "Save your shop profile before purchasing a plan." }, 400, origin);
    const phone = String(profileRow.data?.shopPhone ?? "").replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(phone)) return json({ error: "A valid Indian mobile number is required in your profile." }, 400, origin);

    const reusableAfter = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { data: reusableOrder, error: reusableOrderError } = await admin
      .from("cashfree_orders")
      .select("order_id, payment_session_id, created_at, environment")
      .eq("user_id", authData.user.id)
      .eq("plan", plan)
      .eq("environment", environment)
      .eq("status", "PENDING")
      .not("payment_session_id", "is", null)
      .gte("created_at", reusableAfter)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (reusableOrderError) throw new Error("Could not check for an existing payment session.");
    if (reusableOrder?.payment_session_id) {
      return json({
        order_id: reusableOrder.order_id,
        payment_session_id: reusableOrder.payment_session_id,
        environment,
        reused: true,
      }, 200, origin);
    }

    const amount = plan === "monthly" ? 300 : 3000;
    const orderId = `udhar_${crypto.randomUUID().replaceAll("-", "")}`;
    const webhookUrl = `https://${PROJECT_REF}.supabase.co/functions/v1/cashfree-webhook`;
    const apiBase = environment === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";

    const { error: insertError } = await admin.from("cashfree_orders").insert({
      order_id: orderId,
      user_id: authData.user.id,
      plan,
      amount,
      currency: "INR",
      environment,
      status: "CREATED",
    });
    if (insertError) throw new Error("Could not create payment record.");

    const cashfreeResponse = await fetch(`${apiBase}/orders`, {
      method: "POST",
      headers: {
        "x-client-id": clientId,
        "x-client-secret": clientSecret,
        "x-api-version": "2025-01-01",
        "Content-Type": "application/json",
        "Accept": "application/json",
        "x-idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        order_id: orderId,
        order_amount: amount,
        order_currency: "INR",
        customer_details: {
          customer_id: authData.user.id,
          customer_phone: phone,
          ...(authData.user.email ? { customer_email: authData.user.email } : {}),
        },
        order_meta: {
          return_url: `${baseUrl.origin}/?payment=complete&order_id={order_id}`,
          notify_url: webhookUrl,
        },
        order_note: `Udhar Setu ${plan} plan`,
      }),
    });

    const result = await cashfreeResponse.json().catch(() => ({}));
    if (!cashfreeResponse.ok || typeof result.payment_session_id !== "string") {
      await admin.from("cashfree_orders").update({
        status: "FAILED", cf_order_status: "CREATE_FAILED", updated_at: new Date().toISOString(),
      }).eq("order_id", orderId);
      return json({ error: "Cashfree could not create the payment session. Check the payment credentials and try again." }, 502, origin);
    }

    const { error: saveSessionError } = await admin.from("cashfree_orders").update({
      status: "PENDING",
      cf_order_status: result.order_status ?? "ACTIVE",
      payment_session_id: result.payment_session_id,
      updated_at: new Date().toISOString(),
    }).eq("order_id", orderId);
    if (saveSessionError) {
      console.error("cashfree-create-order could not persist payment session", saveSessionError.message);
      return json({ error: "Payment session was created but could not be saved. Please retry safely." }, 500, origin);
    }

    return json({
      order_id: orderId,
      payment_session_id: result.payment_session_id,
      environment,
    }, 200, origin);
  } catch (error) {
    console.error("cashfree-create-order failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "Unable to start payment right now. Please try again." }, 500, origin);
  }
});
