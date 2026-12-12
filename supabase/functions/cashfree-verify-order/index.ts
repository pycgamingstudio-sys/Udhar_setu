import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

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
    const environment = Deno.env.get("CASHFREE_ENV") ?? "sandbox";
    const appBaseUrl = Deno.env.get("APP_BASE_URL");
    if (!supabaseUrl || !adminKey || !clientId || !clientSecret || !appBaseUrl) {
      return json({ error: "Payment is not configured yet." }, 503, origin);
    }

    if (!["sandbox", "production"].includes(environment)) return json({ error: "Invalid payment environment configuration." }, 500, origin);

    const baseUrl = new URL(appBaseUrl);
    if (baseUrl.protocol !== "https:" && baseUrl.hostname !== "localhost") {
      return json({ error: "APP_BASE_URL must use HTTPS." }, 500, origin);
    }
    if (origin !== "*" && origin !== baseUrl.origin && !/^http:\/\/localhost(:\d+)?$/.test(origin)) {
      return json({ error: "Origin not allowed." }, 403, origin);
    }

    const token = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return json({ error: "Sign in required." }, 401, origin);
    const admin = createClient(supabaseUrl, adminKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return json({ error: "Invalid session." }, 401, origin);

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
    const orderId = body.order_id;
    if (typeof orderId !== "string" || !/^udhar_[a-f0-9-]{32,36}$/i.test(orderId)) {
      return json({ error: "Invalid order ID." }, 400, origin);
    }

    const { data: storedOrder, error: orderError } = await admin
      .from("cashfree_orders")
      .select("order_id, user_id, status, amount, currency, environment")
      .eq("order_id", orderId)
      .eq("user_id", authData.user.id)
      .maybeSingle();
    if (orderError || !storedOrder) return json({ error: "Order not found." }, 404, origin);
    if (storedOrder.environment !== environment) return json({ error: "This order belongs to a different Cashfree environment. Contact support before retrying." }, 409, origin);
    if (storedOrder.status === "PAID") return json({ status: "paid" }, 200, origin);

    const apiBase = environment === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
    const headers = {
      "x-client-id": clientId,
      "x-client-secret": clientSecret,
      "x-api-version": "2025-01-01",
      "Accept": "application/json",
    };
    const [orderRes, paymentsRes] = await Promise.all([
      fetch(`${apiBase}/orders/${encodeURIComponent(orderId)}`, { headers }),
      fetch(`${apiBase}/orders/${encodeURIComponent(orderId)}/payments`, { headers }),
    ]);
    const order = await orderRes.json().catch(() => ({}));
    const payments = await paymentsRes.json().catch(() => []);
    if (!orderRes.ok || !paymentsRes.ok) return json({ error: "Could not verify payment with Cashfree." }, 502, origin);
    if (order.order_currency !== storedOrder.currency || Number(order.order_amount) !== Number(storedOrder.amount)) {
      return json({ error: "Cashfree order amount or currency did not match." }, 409, origin);
    }

    const success = Array.isArray(payments)
      ? payments.find((p) => p.payment_status === "SUCCESS")
      : null;
    if (order.order_status === "PAID" && success?.cf_payment_id) {
      const { error: completeError } = await admin.rpc("complete_cashfree_order", {
        p_order_id: orderId,
        p_cf_payment_id: String(success.cf_payment_id),
      });
      if (completeError) throw new Error("Could not activate subscription.");
      return json({ status: "paid" }, 200, origin);
    }
    const paymentStatuses = Array.isArray(payments) ? payments.map((payment) => String(payment.payment_status)) : [];
    const cancelled = paymentStatuses.includes("CANCELLED") || ["TERMINATED"].includes(String(order.order_status));
    const failed = paymentStatuses.some((status) => ["FAILED", "USER_DROPPED"].includes(status)) ||
      ["EXPIRED"].includes(String(order.order_status));
    if (cancelled || failed) {
      const { error: updateError } = await admin.from("cashfree_orders").update({
        status: cancelled ? "CANCELLED" : "FAILED",
        cf_order_status: String(order.order_status ?? (cancelled ? "CANCELLED" : "FAILED")),
        updated_at: new Date().toISOString(),
      }).eq("order_id", orderId).neq("status", "PAID");
      if (updateError) throw new Error("Could not save failed payment status.");
      return json({ status: cancelled ? "cancelled" : "failed" }, 200, origin);
    }
    return json({ status: "pending" }, 200, origin);
  } catch (error) {
    console.error("cashfree-verify-order failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "Unable to verify payment yet." }, 500, origin);
  }
});
