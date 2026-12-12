import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifySignature(rawBody: string, timestamp: string, signature: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(timestamp + rawBody),
  );
  const bytes = new Uint8Array(digest);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return safeEqual(btoa(binary), signature);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > 1024 * 1024) return json({ error: "Webhook body is too large." }, 413);

  try {
    const secret = Deno.env.get("CASHFREE_CLIENT_SECRET");
    const clientId = Deno.env.get("CASHFREE_CLIENT_ID");
    const environment = Deno.env.get("CASHFREE_ENV") ?? "sandbox";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const legacyServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
    // Prefer the legacy service-role JWT because it bypasses RLS for trusted server-side order operations.
    const adminKey = legacyServiceKey || (secretKeys ? JSON.parse(secretKeys).default : undefined);

    if (!secret || !clientId || !supabaseUrl || !adminKey || !["sandbox", "production"].includes(environment)) {
      return json({ error: "Webhook is not configured." }, 503);
    }

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > 1024 * 1024) return json({ error: "Webhook body is too large." }, 413);
    const timestamp = req.headers.get("x-webhook-timestamp") ?? "";
    const signature = req.headers.get("x-webhook-signature") ?? "";
    if (!timestamp || !signature || !(await verifySignature(rawBody, timestamp, signature, secret))) {
      return json({ error: "Invalid webhook signature." }, 401);
    }

    let event: {
      type?: unknown;
      data?: {
        order?: { order_id?: unknown };
        payment?: { payment_status?: unknown; cf_payment_id?: unknown };
      };
    };
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ error: "Invalid webhook body." }, 400);
      event = parsed as typeof event;
    } catch {
      return json({ error: "Invalid webhook JSON." }, 400);
    }
    const eventType = String(event?.type ?? "");
    const orderId = String(event?.data?.order?.order_id ?? "");
    const payment = event?.data?.payment ?? {};
    const paymentStatus = String(payment?.payment_status ?? "");
    if (!orderId) return json({ received: true, ignored: "missing_order_id" });

    const admin = createClient(supabaseUrl, adminKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: storedOrder, error: orderError } = await admin
      .from("cashfree_orders")
      .select("order_id, amount, currency, status, environment")
      .eq("order_id", orderId)
      .maybeSingle();

    if (orderError || !storedOrder) return json({ error: "Unknown order." }, 404);
    if (storedOrder.environment !== environment) return json({ error: "Cashfree environment does not match the stored order." }, 409);
    if (storedOrder.status === "PAID") return json({ received: true, status: "already_processed" });

    if (eventType === "PAYMENT_SUCCESS_WEBHOOK" && paymentStatus === "SUCCESS") {
      const apiBase = environment === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
      const orderResponse = await fetch(`${apiBase}/orders/${encodeURIComponent(orderId)}`, {
        headers: {
          "x-client-id": clientId,
          "x-client-secret": secret,
          "x-api-version": "2025-01-01",
          "Accept": "application/json",
        },
      });
      const confirmed = await orderResponse.json().catch(() => ({}));
      if (!orderResponse.ok || confirmed.order_status !== "PAID" ||
          confirmed.order_currency !== storedOrder.currency ||
          Number(confirmed.order_amount) !== Number(storedOrder.amount)) {
        return json({ error: "Cashfree order verification did not match." }, 409);
      }

      const paymentId = String(payment?.cf_payment_id ?? "");
      if (!paymentId) return json({ error: "Missing Cashfree payment ID." }, 400);
      const { error: completeError } = await admin.rpc("complete_cashfree_order", {
        p_order_id: orderId,
        p_cf_payment_id: paymentId,
      });
      if (completeError) throw new Error("Could not finalize subscription.");
      return json({ received: true, status: "paid" });
    }

    if (eventType.includes("FAILED") || ["FAILED", "USER_DROPPED", "CANCELLED"].includes(paymentStatus)) {
      const { error: updateError } = await admin.from("cashfree_orders").update({
        status: paymentStatus === "CANCELLED" ? "CANCELLED" : "FAILED",
        cf_order_status: paymentStatus || eventType,
        updated_at: new Date().toISOString(),
      }).eq("order_id", orderId).neq("status", "PAID");
      if (updateError) throw new Error("Could not save failed payment status.");
    }

    return json({ received: true, status: paymentStatus || eventType || "ignored" });
  } catch (error) {
    console.error("cashfree-webhook failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "Webhook processing failed." }, 500);
  }
});
