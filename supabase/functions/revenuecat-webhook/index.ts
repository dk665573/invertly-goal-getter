import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function asISO(ms?: number | null) {
	return ms ? new Date(ms).toISOString() : null;
}

function toTier(productId?: string | null): "monthly" | "annual" | null {
	const id = (productId || "").toLowerCase();
	if (!id) return null;
	if (id.includes("year") || id.includes("annual")) return "annual";
	if (id.includes("month")) return "monthly";
	return null;
}

function toStatus(event: any): "trial" | "active" | "grace" | "cancelled" | "expired" {
	const t = String(event?.type || "").toUpperCase();
	const periodType = String(event?.period_type || "").toLowerCase(); // trial | intro | normal
	const expired = !!event?.expiration_at_ms && event.expiration_at_ms <= Date.now();

	if (expired && (t === "EXPIRATION")) return "expired";
	if (t === "CANCELLATION") {
		// still active until expiration — treat as 'grace' if not yet expired
		return expired ? "expired" : "grace";
	}
	if (t === "BILLING_ISSUE") return expired ? "expired" : "grace";
	if (periodType === "trial") return "trial";
	// initial purchase, renewal, product_change, uncancellation → active
	return "active";
}

serve(async (req) => {
	if (req.method === "OPTIONS") {
		return new Response(null, { headers: corsHeaders });
	}

	try {
		const supabase = createClient(
			Deno.env.get("SUPABASE_URL")!,
			Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
		);

		const webhook = await req.json();
		const { event } = webhook;

		// best-effort log
		await supabase.from("revenuecat_webhook_events").insert({
			event_type: event.type,
			app_user_id: event.app_user_id,
			original_app_user_id: event.original_app_user_id,
			product_id: event.product_id,
			entitlement_ids: event.entitlement_ids || [],
			store: event.store,
			environment: event.environment,
			event_timestamp_ms: event.event_timestamp_ms,
			raw_event: webhook,
			processed: false,
		});

		const platform =
			event.store === "APP_STORE" ? "ios" :
				event.store === "PLAY_STORE" ? "android" :
					"native";

		const expirationISO = asISO(event.expiration_at_ms);
		const status = toStatus(event);
		const tier = toTier(event.product_id);

		const upsertRow = {
			user_id: event.app_user_id,                 // <- your RC app_user_id == auth user id
			rc_app_user_id: event.app_user_id,
			store: event.store || "UNKNOWN",
			platform,
			product_id: event.product_id || null,
			tier,
			status,
			is_pro: status === "active" || status === "trial" || status === "grace",
			will_renew: event.will_renew ?? true,
			cancel_at_period_end: event.will_renew === false,
			purchase_date: asISO(event.purchased_at_ms) || asISO(event.event_timestamp_ms),
			expires_at: expirationISO,
			trial_end: (String(event.period_type || "").toLowerCase() === "trial") ? expirationISO : null,
			transaction_id: event.transaction_id || String(event.event_timestamp_ms),
			original_transaction_id: event.original_transaction_id || null,
			last_event: event.type,
			last_sync_source: "webhook",
			raw: webhook,
			updated_at: new Date().toISOString(),
		};

		// upsert on user_id
		const { error: upsertErr } = await supabase
			.from("subscriptions")
			.upsert(upsertRow, { onConflict: "user_id" });

		if (upsertErr) console.error("❌ subscriptions upsert error:", upsertErr);

		await supabase
			.from("revenuecat_webhook_events")
			.update({ processed: true, processed_at: new Date().toISOString() })
			.eq("app_user_id", event.app_user_id)
			.eq("event_timestamp_ms", event.event_timestamp_ms);

		return new Response(JSON.stringify({ ok: true }), {
			headers: { ...corsHeaders, "Content-Type": "application/json" },
		});
	} catch (e) {
		console.error("Webhook error:", e);
		return new Response(JSON.stringify({ ok: false, error: String(e?.message || e) }), {
			status: 500,
			headers: { ...corsHeaders, "Content-Type": "application/json" },
		});
	}
});
