package dev.sagnikstudio.hisabbilling;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.Purchase;
import com.getcapacitor.JSObject;
import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class BillingTest {

    @Test
    public void purchaseCarriesTokenAndProduct() throws Exception {
        JSObject o = HisabBillingPlugin.purchaseJson("tok", Arrays.asList("hd_yearly"), false, Purchase.PurchaseState.PURCHASED);
        assertEquals("tok", o.getString("purchaseToken"));
        assertEquals("hd_yearly", o.getString("productId"));
        assertFalse(o.getBool("acknowledged"));
        assertFalse(o.getBool("pending"));
        JSObject p = HisabBillingPlugin.purchaseJson("t2", Collections.emptyList(), true, Purchase.PurchaseState.PENDING);
        assertTrue(p.getBool("pending"));
        assertTrue(p.isNull("productId") || !p.has("productId"));
    }

    @Test
    public void productJsonKeepsPlayPrice() throws Exception {
        JSObject o = HisabBillingPlugin.productJson("hd_monthly", "offer", "₹99.00", 99_000_000L, "INR", "P1M");
        assertEquals("₹99.00", o.getString("price"));
        assertEquals(99_000_000L, o.getLong("priceMicros"));
        assertEquals("P1M", o.getString("period"));
        assertEquals("offer", o.getString("offerToken"));
    }

    @Test
    public void manageUrlOpensPlaySubscriptions() {
        assertEquals("https://play.google.com/store/account/subscriptions?package=dev.sagnikstudio.hisabdoot&sku=hd_monthly",
            HisabBillingPlugin.manageUrl("dev.sagnikstudio.hisabdoot", "hd_monthly"));
        assertEquals("https://play.google.com/store/account/subscriptions?package=dev.sagnikstudio.hisabdoot",
            HisabBillingPlugin.manageUrl("dev.sagnikstudio.hisabdoot", null));
    }

    @Test
    public void missingProductResultGivesEmptyList() {
        assertTrue(HisabBillingPlugin.foundProducts(null).isEmpty());
    }

    @Test
    public void errorCodesAreReadable() {
        assertEquals("cancelled", HisabBillingPlugin.errorCode(BillingClient.BillingResponseCode.USER_CANCELED));
        assertEquals("already_owned", HisabBillingPlugin.errorCode(BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED));
        assertEquals("play_unavailable", HisabBillingPlugin.errorCode(BillingClient.BillingResponseCode.BILLING_UNAVAILABLE));
        assertEquals("plan_unavailable", HisabBillingPlugin.errorCode(BillingClient.BillingResponseCode.ITEM_UNAVAILABLE));
    }
}
