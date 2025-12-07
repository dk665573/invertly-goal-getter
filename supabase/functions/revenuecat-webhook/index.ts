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

		// best-effort log (keep as is, but fine to extend later)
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

		// Normalize type and handle product changes
		const eventType = String(event.type || "").toUpperCase();
		const isProductChange = eventType === "PRODUCT_CHANGE";

		// For PRODUCT_CHANGE the *new* product is in new_product_id
		const currentProductId =
			isProductChange && event.new_product_id
				? event.new_product_id
				: event.product_id ?? null;

		const platform =
			event.store === "APP_STORE"
				? "ios"
				: event.store === "PLAY_STORE"
					? "android"
					: "native";

		const expirationISO = asISO(event.expiration_at_ms);
		const status = toStatus(event);
		const tier = toTier(currentProductId);

		// For product changes, treat the event time as the "purchase" of the new plan.
		// For everything else, use purchased_at_ms (falling back to event_timestamp_ms).
		const purchaseISO = isProductChange
			? asISO(event.event_timestamp_ms)
			: asISO(event.purchased_at_ms) || asISO(event.event_timestamp_ms);

		const upsertRow = {
			user_id: event.app_user_id,
			rc_app_user_id: event.app_user_id,
			store: event.store || "UNKNOWN",
			platform,
			product_id: currentProductId,
			tier,
			status,
			is_pro: status === "active" || status === "trial" || status === "grace",
			will_renew: event.will_renew ?? true,
			cancel_at_period_end: event.will_renew === false,
			purchase_date: purchaseISO,
			expires_at: expirationISO,
			trial_end:
				String(event.period_type || "").toLowerCase() === "trial"
					? expirationISO
					: null,
			transaction_id: event.transaction_id || String(event.event_timestamp_ms),
			original_transaction_id: event.original_transaction_id || null,
			last_event: eventType,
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
	} catch (e: unknown) {
		console.error("Webhook error:", e);
		return new Response(JSON.stringify({ ok: false, error: e instanceof Error ? e.message : String(e) }), {
			status: 500,
			headers: { ...corsHeaders, "Content-Type": "application/json" },
		});
	}
});
