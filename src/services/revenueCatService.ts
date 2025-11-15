// services/revenueCatService.ts
import {
	Purchases,
	LOG_LEVEL,
	PurchasesOfferings,
	CustomerInfo,
	PurchasesStoreProduct,
} from "@revenuecat/purchases-capacitor";
import { Capacitor } from "@capacitor/core";
import { supabase } from "@/integrations/supabase/client";

const PRO_ENTITLEMENT_ID = "pro";

export interface RevenueCatConfig {
	apiKey: string;
	appUserId?: string;
}

type Tier = "monthly" | "annual" | null;
type Status = "trial" | "active" | "grace" | "cancelled" | "expired" | "none";
const SYNC_DB_FROM_DEVICE = false; // keep false: webhook owns the DB

function inferTier(productId?: string | null): Tier {
	const id = (productId || "").toLowerCase();
	if (!id) return null;
	if (id.includes("year") || id.includes("annual")) return "annual";
	if (id.includes("month")) return "monthly";
	return null;
}

function isActiveNow(expiresAt?: string | null) {
	if (!expiresAt) return true;
	return new Date(expiresAt).getTime() > Date.now();
}

function statusFromEntitlement(ent: any): Status {
	const pt = String(ent?.periodType || "").toLowerCase(); // trial | intro | normal
	const expISO = ent?.expirationDate || null;
	const active = isActiveNow(expISO);

	if (!active) return "expired";
	if (pt === "trial") return "trial";
	if (ent?.willRenew === false) return "grace"; // cancelled but not yet expired
	return "active";
}

type ActiveSub = {
	productId: string | null;
	expiresAt: string | null;
	willRenew: boolean | null;
	status: Status;
	tier: Tier;
	store?: string | null;
};

class RevenueCatService {
	private isInitialized = false;
	private offerings: PurchasesOfferings | null = null;
	private customerInfo: CustomerInfo | null = null;
	private lastConfig: RevenueCatConfig | null = null;
	private initPromise: Promise<void> | null = null;
	private hasCustomerInfoListener = false;

	// ---------- Lifecycle ----------
	isNativePlatform() {
		return Capacitor.isNativePlatform();
	}
	getInitializationStatus() {
		return this.isInitialized;
	}

	// ---------- Internal: customer info listener ----------
	private attachCustomerInfoUpdateListener() {
		if (!this.isNativePlatform()) return;
		if (this.hasCustomerInfoListener) return;

		console.log("[RC] Attaching customerInfoUpdateListener");

		Purchases.addCustomerInfoUpdateListener((info: CustomerInfo) => {
			console.log("[RC] customerInfoUpdateListener fired");
			// Cache latest CustomerInfo in the service
			this.customerInfo = info;

			// Broadcast to the rest of the app (SubscriptionContext, Account, etc.)
			window.dispatchEvent(
				new CustomEvent("rc-customer-info-updated", {
					detail: { customerInfo: info },
				})
			);

			// Optional: if you ever flip this to true, device can sync DB
			if (SYNC_DB_FROM_DEVICE) {
				this.syncWithSupabase(info, "device").catch((err) => {
					console.warn(
						"[RC] syncWithSupabase from customerInfoUpdateListener failed",
						err
					);
				});
			}
		});

		this.hasCustomerInfoListener = true;
	}


	async initialize(config: RevenueCatConfig) {
		this.lastConfig = config;
		if (!this.isNativePlatform()) return; // web: do nothing
		if (this.isInitialized) return;
		if (this.initPromise) return this.initPromise;

		this.initPromise = (async () => {
			if (!config.apiKey || String(config.apiKey).includes("YOUR_")) {
				throw new Error("RevenueCat API key missing/invalid");
			}

			await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG });
			await Purchases.configure({
				apiKey: config.apiKey,
				...(config.appUserId ? { appUserID: config.appUserId } : {}),
			});

			const info = await Purchases.getCustomerInfo();
			this.customerInfo = info.customerInfo;
			this.isInitialized = true;
			this.attachCustomerInfoUpdateListener();
			console.log('rc-init');
			window.dispatchEvent(new CustomEvent("rc-initialized"));
		})().finally(() => (this.initPromise = null));

		return this.initPromise;
	}

	// ---------- Offerings ----------
	async getOfferings() {
		if (this.isNativePlatform()) {
			if (!this.isInitialized) {
				if (!this.lastConfig) throw new Error("RevenueCat not initialized");
				await this.initialize(this.lastConfig);
			}
			const res = await Purchases.getOfferings();
			this.offerings = res as any;
			return this.offerings;
		}
		// web fallback
		this.offerings = { all: {}, current: null } as any;
		return this.offerings;
	}

	// ---------- Info ----------
	async getCustomerInfo(): Promise<CustomerInfo | null> {
		if (!this.isNativePlatform()) return this.customerInfo;
		const res = await Purchases.getCustomerInfo();
		this.customerInfo = res.customerInfo;
		return this.customerInfo;
	}

	private pickActiveEntitlement(ci: CustomerInfo | null) {
		const map = ci?.entitlements?.active || {};
		if (PRO_ENTITLEMENT_ID in map) return (map as any)[PRO_ENTITLEMENT_ID];
		const first = Object.values(map)[0] as any;
		return first || null;
	}

	// ---------- Public helper: active subs (sync, from cache) ----------
	// Used by Account.tsx: revenueCatService.getActiveSubscriptions().length
	getActiveSubscriptions(): ActiveSub[] {
		const act = (this.customerInfo as any)?.entitlements?.active || {};
		const ents = Object.values(act) as any[];
		if (!ents?.length) return [];
		return ents.map((ent) => ({
			productId: ent?.productIdentifier ?? null,
			expiresAt: ent?.expirationDate ?? null,
			willRenew: typeof ent?.willRenew === "boolean" ? ent.willRenew : null,
			status: statusFromEntitlement(ent),
			tier: inferTier(ent?.productIdentifier),
			store: ent?.store ?? null,
		}));
	}

	// Optional async fetcher if you ever need it
	async getActiveSubscriptionsAsync(): Promise<ActiveSub[]> {
		await this.getCustomerInfo();
		return this.getActiveSubscriptions();
	}

	// Convenience: cached pro flag
	isProCached(): boolean {
		return this.getActiveSubscriptions().some((s) =>
			s.status === "active" || s.status === "trial" || s.status === "grace"
		);
	}

	// ---------- DB Sync (device) ----------
	/**
	 * Drop-in method name expected by your context / code.
	 * If a CustomerInfo argument is provided, uses it; otherwise fetches it.
	 * Upserts into public.subscriptions (1 row per user).
	 */
	async syncWithSupabase(ci?: CustomerInfo, source: "device" | "webhook" = "device") {
		const { data: { user } } = await supabase.auth.getUser();
		if (!user) return;

		// refresh if not provided
		const customerInfo = ci ?? (await this.getCustomerInfo());
		this.customerInfo = customerInfo;

		const ent = this.pickActiveEntitlement(customerInfo);
		// No entitlement: mark as none/expired (non-pro)
		if (!ent) {
			await supabase.from("subscriptions").upsert({
				user_id: user.id,
				rc_app_user_id: (customerInfo as any)?.originalAppUserId || user.id,
				store: null,
				platform: Capacitor.getPlatform(),
				product_id: null,
				tier: null,
				status: "none",
				is_pro: false,
				will_renew: null,
				cancel_at_period_end: null,
				purchase_date: null,
				expires_at: null,
				trial_end: null,
				transaction_id: null,
				original_transaction_id: null,
				last_event: "DEVICE_SYNC_EMPTY",
				last_sync_source: source,
				raw: customerInfo as any,
				updated_at: new Date().toISOString(),
			}, { onConflict: "user_id" });
			return;
		}

		const expiresAt = ent.expirationDate || null;
		const status: Status = statusFromEntitlement(ent);
		const tier: Tier = inferTier(ent.productIdentifier);

		await supabase.from("subscriptions").upsert({
			user_id: user.id,
			rc_app_user_id: (customerInfo as any)?.originalAppUserId || user.id,
			store: ent.store || null,
			platform: Capacitor.getPlatform(),
			product_id: ent.productIdentifier || null,
			tier,
			status,
			is_pro: isActiveNow(expiresAt),
			will_renew: typeof ent.willRenew === "boolean" ? ent.willRenew : null,
			cancel_at_period_end:
				typeof ent.willRenew === "boolean" ? !ent.willRenew : null,
			purchase_date: ent.latestPurchaseDate || null,
			expires_at: expiresAt,
			trial_end: status === "trial" ? expiresAt : null,
			transaction_id: ent.transactionIdentifier || null,
			original_transaction_id: ent.originalTransactionIdentifier || null,
			last_event: "DEVICE_SYNC",
			last_sync_source: source,
			raw: customerInfo as any,
			updated_at: new Date().toISOString(),
		}, { onConflict: "user_id" });
	}

	/**
	 * Back-compat alias used in some places in your codebase.
	 * Calls syncWithSupabase() after fetching fresh CustomerInfo.
	 */
	async syncFromCustomerInfo(source: "device" | "webhook" = "device") {
		const ci = await this.getCustomerInfo();
		if (SYNC_DB_FROM_DEVICE) {
			await this.syncWithSupabase(ci ?? undefined, source);
		}
	}

	/**
	 * Convenience for "refresh from RC then sync to DB"
	 */
	async refreshFromRevenueCat() {
		const ci = await this.getCustomerInfo();
		if (SYNC_DB_FROM_DEVICE) {
			await this.syncWithSupabase(ci ?? undefined, "device");
		}
		return { isPro: this.isProCached(), activeSubs: this.getActiveSubscriptions() };
	}

	// ---------- Purchasing ----------
	async purchasePackage(pkg: any) {
		if (!this.isNativePlatform()) {
			return { success: false, error: "Purchases not supported on web." };
		}
		console.log('pkg', pkg);
		const result = await Purchases.purchasePackage({ aPackage: pkg });
		Purchases.invalidateCustomerInfoCache();
		this.customerInfo = (await Purchases.getCustomerInfo()).customerInfo;

		window.dispatchEvent(
			new CustomEvent("purchase-completed", {
				detail: { productId: pkg?.product?.identifier },
			})
		);
		if (SYNC_DB_FROM_DEVICE) {
			await this.syncWithSupabase(result.customerInfo, "device");
		}
		return { success: true, customerInfo: result.customerInfo };
	}

	async purchaseProduct(product: PurchasesStoreProduct) {
		if (!this.isNativePlatform()) {
			return { success: false, error: "Purchases not supported on web." };
		}
		const result = await Purchases.purchaseStoreProduct({ product });
		this.customerInfo = result.customerInfo;

		window.dispatchEvent(
			new CustomEvent("purchase-completed", {
				detail: { productId: product?.identifier },
			})
		);
		if (SYNC_DB_FROM_DEVICE) {


			await this.syncWithSupabase(result.customerInfo, "device");
		}
		return { success: true, customerInfo: result.customerInfo };
	}

	async restorePurchases() {
		if (!this.isNativePlatform()) {
			return { success: false, error: "Restore is only available on mobile." };
		}
		const result = await Purchases.restorePurchases();
		Purchases.invalidateCustomerInfoCache();

		this.customerInfo = (await Purchases.getCustomerInfo()).customerInfo;

		window.dispatchEvent(
			new CustomEvent("purchase-completed", { detail: { action: "restore" } })
		);

		if (SYNC_DB_FROM_DEVICE) {

			await this.syncWithSupabase(result.customerInfo, "device");
		}
		return { success: true, customerInfo: result.customerInfo };
	}

	// ---------- Identity ----------
	async logIn(appUserId: string) {
		if (!this.isNativePlatform()) {
			// Allow web to proceed and just cache a pseudo state
			return { customerInfo: this.customerInfo, created: false };
		}
		const res = await Purchases.logIn({ appUserID: appUserId });
		this.customerInfo = res.customerInfo;
		if (SYNC_DB_FROM_DEVICE) {

			await this.syncWithSupabase(res.customerInfo, "device");
		}
		return res;
	}

	async logOut() {
		if (!this.isNativePlatform()) {
			this.customerInfo = null;
			if (SYNC_DB_FROM_DEVICE) {

				await this.syncWithSupabase(null as unknown as CustomerInfo, "device");
			}
			return { customerInfo: null };
		}
		const res = await Purchases.logOut();
		this.customerInfo = res.customerInfo;
		if (SYNC_DB_FROM_DEVICE) {
			await this.syncWithSupabase(res.customerInfo, "device");
		}
		return res;
	}

	// ---------- Optional helpers ----------
	validatePremiumAccess(): boolean {
		return this.isProCached();
	}
}

export const revenueCatService = new RevenueCatService();
