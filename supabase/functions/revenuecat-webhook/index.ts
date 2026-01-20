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

// Verify RevenueCat webhook signature using HMAC-SHA256
async function verifySignature(body: string, signature: string | null, secret: string): Promise<boolean> {
	if (!signature || !secret) {
		return false;
	}

	try {
		const encoder = new TextEncoder();
		const key = await crypto.subtle.importKey(
			"raw",
			encoder.encode(secret),
			{ name: "HMAC", hash: "SHA-256" },
			false,
			["sign"]
		);

		const signatureBytes = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
		const expectedSignature = Array.from(new Uint8Array(signatureBytes))
			.map(b => b.toString(16).padStart(2, '0'))
			.join('');

		// Constant-time comparison to prevent timing attacks
		if (signature.length !== expectedSignature.length) {
			return false;
		}

		let result = 0;
		for (let i = 0; i < signature.length; i++) {
			result |= signature.charCodeAt(i) ^ expectedSignature.charCodeAt(i);
		}
		return result === 0;
	} catch (error) {
		console.error('Signature verification error:', error);
		return false;
	}
}

serve(async (req) => {
	if (req.method === "OPTIONS") {
		return new Response(null, { headers: corsHeaders });
	}

	try {
		// Get the raw body for signature verification
		const body = await req.text();
		
		// Verify webhook signature
		const signature = req.headers.get('X-RevenueCat-Signature');
		const webhookSecret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET');
		
		// If webhook secret is configured, verify signature
		if (webhookSecret) {
			const isValid = await verifySignature(body, signature, webhookSecret);
			if (!isValid) {
				console.error('Invalid RevenueCat webhook signature');
				return new Response(
					JSON.stringify({ error: 'Invalid signature' }),
					{ status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
				);
			}
			console.log('RevenueCat webhook signature verified successfully');
		} else {
			console.warn('REVENUECAT_WEBHOOK_SECRET not configured - skipping signature verification (NOT RECOMMENDED FOR PRODUCTION)');
		}

		const supabase = createClient(
			Deno.env.get("SUPABASE_URL")!,
			Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
		);

		const webhook = JSON.parse(body);
		const { event } = webhook;

		// Validate event structure
		if (!event || !event.type || !event.app_user_id) {
			console.error('Invalid webhook event structure');
			return new Response(
				JSON.stringify({ error: 'Invalid event structure' }),
				{ status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
			);
		}

		// Validate event timestamp (reject events older than 5 minutes)
		if (event.event_timestamp_ms) {
			const eventAge = Date.now() - event.event_timestamp_ms;
			const maxAgeMs = 5 * 60 * 1000; // 5 minutes
			if (eventAge > maxAgeMs) {
				console.warn(`Rejecting stale webhook event (${eventAge}ms old)`);
				return new Response(
					JSON.stringify({ error: 'Event too old' }),
					{ status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
				);
			}
		}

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
		return new Response(JSON.stringify({ ok: false, error: "Internal server error" }), {
			status: 500,
			headers: { ...corsHeaders, "Content-Type": "application/json" },
		});
	}
});
