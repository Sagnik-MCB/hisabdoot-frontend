package dev.sagnikstudio.hisabbilling;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryProductDetailsResult;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Google Play subscriptions (13 Dec 2026). The phone only buys and lists purchases; the server
 * checks every purchase token with Google before the app opens (see src/lib/billing.ts).
 */
@CapacitorPlugin(name = "HisabBilling")
public class HisabBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private BillingClient client;
    private final Map<String, ProductDetails> details = new HashMap<>();
    private PluginCall pendingBuy;

    private interface Ready { void run(); }

    /** Connects once and runs the task; rejects the call when Play is not available. */
    private void withClient(PluginCall call, Ready task) {
        if (client == null) {
            client = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                // Billing 8: Play reconnects by itself when the service drops
                .enableAutoServiceReconnection()
                .build();
        }
        if (client.isReady()) { task.run(); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) task.run();
                else call.reject(errorCode(r.getResponseCode()));
            }
            @Override public void onBillingServiceDisconnected() { /* reconnects on the next call */ }
        });
    }

    /** 13 Dec 2026: Android ID for one free month per phone (the server stores only an HMAC). */
    @PluginMethod
    public void deviceId(PluginCall call) {
        String id = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ANDROID_ID);
        JSObject o = new JSObject();
        o.put("id", id == null ? "" : id);
        call.resolve(o);
    }

    /** Prices of the plans as Play shows them to this user (local currency, taxes included). */
    @PluginMethod
    public void products(PluginCall call) {
        JSArray ids = call.getArray("ids");
        List<QueryProductDetailsParams.Product> list = new ArrayList<>();
        try {
            for (int i = 0; ids != null && i < ids.length(); i++) {
                list.add(QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(ids.getString(i)).setProductType(BillingClient.ProductType.SUBS).build());
            }
        } catch (Exception e) { call.reject("bad_ids"); return; }
        if (list.isEmpty()) { call.reject("bad_ids"); return; }
        withClient(call, () -> client.queryProductDetailsAsync(
            QueryProductDetailsParams.newBuilder().setProductList(list).build(),
            (r, result) -> {
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject(errorCode(r.getResponseCode())); return; }
                JSArray out = new JSArray();
                for (ProductDetails pd : foundProducts(result)) {
                    details.put(pd.getProductId(), pd);
                    List<ProductDetails.SubscriptionOfferDetails> offers = pd.getSubscriptionOfferDetails();
                    if (offers == null || offers.isEmpty()) continue;
                    ProductDetails.SubscriptionOfferDetails base = offers.get(0);
                    for (ProductDetails.SubscriptionOfferDetails o : offers) if (o.getOfferId() == null) { base = o; break; }
                    List<ProductDetails.PricingPhase> phases = base.getPricingPhases().getPricingPhaseList();
                    ProductDetails.PricingPhase last = phases.get(phases.size() - 1);
                    out.put(productJson(pd.getProductId(), base.getOfferToken(), last.getFormattedPrice(),
                        last.getPriceAmountMicros(), last.getPriceCurrencyCode(), last.getBillingPeriod()));
                }
                JSObject res = new JSObject();
                res.put("products", out);
                call.resolve(res);
            }));
    }

    /** Opens Play's purchase sheet; resolves with the purchase token once paid. */
    @PluginMethod
    public void buy(PluginCall call) {
        String productId = call.getString("productId");
        String offerToken = call.getString("offerToken");
        String accountId = call.getString("accountId");
        ProductDetails pd = productId == null ? null : details.get(productId);
        if (pd == null || offerToken == null) { call.reject("load_products_first"); return; }
        Activity activity = getActivity();
        if (activity == null) { call.reject("no_activity"); return; }
        withClient(call, () -> {
            BillingFlowParams.Builder b = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(pd).setOfferToken(offerToken).build()));
            // ties the purchase to this HisabDoot account (the server checks it)
            if (accountId != null && !accountId.isEmpty()) b.setObfuscatedAccountId(accountId);
            if (pendingBuy != null) pendingBuy.reject("replaced");
            pendingBuy = call;
            BillingResult r = client.launchBillingFlow(activity, b.build());
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                pendingBuy = null;
                call.reject(errorCode(r.getResponseCode()));
            }
        });
    }

    @Override
    public void onPurchasesUpdated(BillingResult r, List<Purchase> purchases) {
        PluginCall call = pendingBuy;
        pendingBuy = null;
        if (call == null) return;
        int code = r.getResponseCode();
        if (code != BillingClient.BillingResponseCode.OK || purchases == null || purchases.isEmpty()) {
            call.reject(errorCode(code));
            return;
        }
        Purchase p = purchases.get(0);
        call.resolve(purchaseJson(p.getPurchaseToken(), p.getProducts(), p.isAcknowledged(), p.getPurchaseState()));
    }

    /** The plans this Google account already pays for (restore on a new phone). */
    @PluginMethod
    public void restore(PluginCall call) {
        withClient(call, () -> client.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),
            (r, list) -> {
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject(errorCode(r.getResponseCode())); return; }
                JSArray out = new JSArray();
                for (Purchase p : list == null ? Collections.<Purchase>emptyList() : list) {
                    out.put(purchaseJson(p.getPurchaseToken(), p.getProducts(), p.isAcknowledged(), p.getPurchaseState()));
                }
                JSObject res = new JSObject();
                res.put("purchases", out);
                call.resolve(res);
            }));
    }

    /** Play's own subscription page, where the user cancels or changes the plan. */
    @PluginMethod
    public void manage(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_VIEW,
            Uri.parse(manageUrl(getContext().getPackageName(), call.getString("productId"))));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("no_play_store");
        }
    }

    // ── pure helpers (unit tested) ────────────────────────────────────────────

    /** Billing 8 wraps the found products in QueryProductDetailsResult (unknown ids are left out). */
    static List<ProductDetails> foundProducts(QueryProductDetailsResult result) {
        List<ProductDetails> list = result == null ? null : result.getProductDetailsList();
        return list == null ? Collections.<ProductDetails>emptyList() : list;
    }

    static JSObject productJson(String id, String offerToken, String price, long micros, String currency, String period) {
        JSObject o = new JSObject();
        o.put("productId", id);
        o.put("offerToken", offerToken);
        o.put("price", price);
        o.put("priceMicros", micros);
        o.put("currency", currency);
        o.put("period", period);
        return o;
    }

    static JSObject purchaseJson(String token, List<String> products, boolean acknowledged, int state) {
        JSObject o = new JSObject();
        o.put("purchaseToken", token);
        o.put("productId", products == null || products.isEmpty() ? null : products.get(0));
        o.put("acknowledged", acknowledged);
        o.put("pending", state == Purchase.PurchaseState.PENDING);
        return o;
    }

    static String manageUrl(String pkg, String productId) {
        String u = "https://play.google.com/store/account/subscriptions?package=" + Uri.encode(pkg);
        return productId == null || productId.isEmpty() ? u : u + "&sku=" + Uri.encode(productId);
    }

    static String errorCode(int code) {
        switch (code) {
            case BillingClient.BillingResponseCode.USER_CANCELED: return "cancelled";
            case BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED: return "already_owned";
            case BillingClient.BillingResponseCode.BILLING_UNAVAILABLE:
            case BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE:
            case BillingClient.BillingResponseCode.SERVICE_DISCONNECTED: return "play_unavailable";
            case BillingClient.BillingResponseCode.ITEM_UNAVAILABLE: return "plan_unavailable";
            case BillingClient.BillingResponseCode.NETWORK_ERROR: return "network_error";
            default: return "billing_error_" + code;
        }
    }
}
