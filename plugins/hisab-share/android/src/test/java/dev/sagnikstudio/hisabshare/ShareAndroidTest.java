package dev.sagnikstudio.hisabshare;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.app.Activity;
import android.app.Application;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.provider.ContactsContract;
import androidx.test.core.app.ApplicationProvider;
import com.getcapacitor.JSObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/**
 * Sprint 8 and phone-fix rows that need Android: the phone's contact picker (HIS-73, HIS-76),
 * opening one person's WhatsApp chat with the report attached (HIS-75), the WhatsApp Business /
 * share-sheet fallback, and the "is this number on WhatsApp" check that keeps a number not on
 * WhatsApp out of an SMS invite (phone fixes, Reports #6). Robolectric, in CI.
 */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34)
public class ShareAndroidTest {

    static final String ON_WA = "919876543210@s.whatsapp.net";

    /** The phone's contacts: one picked contact, and WhatsApp's row for +91 98765 43210. */
    public static class FakeContacts extends ContentProvider {
        @Override public boolean onCreate() { return true; }
        @Override public Cursor query(Uri uri, String[] cols, String sel, String[] args, String order) {
            if (uri.getPath().startsWith("/data/phones")) {
                MatrixCursor c = new MatrixCursor(cols);
                c.addRow(new Object[] {"Ravi Kumar", "+91 98765 43210"});
                return c;
            }
            MatrixCursor c = new MatrixCursor(new String[] {ContactsContract.Data._ID});
            if (args != null && args.length == 3 && Wa.MIME_PROFILE.equals(args[0]) && ON_WA.equals(args[2])) c.addRow(new Object[] {1});
            return c;
        }
        @Override public String getType(Uri u) { return null; }
        @Override public Uri insert(Uri u, ContentValues v) { return null; }
        @Override public int delete(Uri u, String s, String[] a) { return 0; }
        @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
    }

    Context ctx;
    final Uri file = Uri.parse("content://dev.sagnikstudio.hisabdoot.fileprovider/cache/report.html");

    @Before
    public void setUp() {
        ctx = ApplicationProvider.getApplicationContext();
        Robolectric.buildContentProvider(FakeContacts.class).create(ContactsContract.AUTHORITY);
    }

    void install(String pkg) {
        PackageInfo p = new PackageInfo();
        p.packageName = pkg;
        shadowOf(ctx.getPackageManager()).installPackage(p);
    }

    Intent started() { return shadowOf((Application) ctx).getNextStartedActivity(); }

    // ── contact picker ───────────────────────────────────────────────────────

    @Test
    public void pickFromPhoneOpensAndroidsOwnPickerForPhoneNumbers_HIS73_5() {
        Intent i = HisabSharePlugin.contactPicker();
        assertEquals(Intent.ACTION_PICK, i.getAction());
        assertEquals(ContactsContract.CommonDataKinds.Phone.CONTENT_URI, i.getData());
    }

    @Test
    public void pickedContactFillsNameAndNumber_HIS73_6() {
        Uri picked = Uri.withAppendedPath(ContactsContract.CommonDataKinds.Phone.CONTENT_URI, "7");
        JSObject r = HisabSharePlugin.contactFrom(ctx, Activity.RESULT_OK, new Intent().setData(picked));
        assertEquals("Ravi Kumar", r.getString("name"));
        assertEquals("+91 98765 43210", r.getString("phone"));
    }

    @Test
    public void closingThePickerIsACancel() {
        assertTrue(HisabSharePlugin.contactFrom(ctx, Activity.RESULT_CANCELED, null).getBool("cancelled"));
    }

    // ── WhatsApp ─────────────────────────────────────────────────────────────

    @Test
    public void opensThatPersonsWhatsAppChatWithTheFile_HIS75_1() {
        install("com.whatsapp");
        String opened = HisabSharePlugin.openWhatsApp(ctx, file, "+91 98765 43210", "HisabDoot report · Dec 2026");
        assertEquals("whatsapp", opened);
        Intent i = started();
        assertEquals(Intent.ACTION_SEND, i.getAction());
        assertEquals("com.whatsapp", i.getPackage());
        assertEquals("text/html", i.getType());
        assertEquals(ON_WA, i.getStringExtra("jid"));
        assertEquals(file, i.getParcelableExtra(Intent.EXTRA_STREAM));
        assertEquals("HisabDoot report · Dec 2026", i.getStringExtra(Intent.EXTRA_TEXT));
        assertTrue("WhatsApp may read the file", (i.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION) != 0);
    }

    @Test
    public void onlyBusinessInstalledOpensBusiness_HIS75_4() {
        install("com.whatsapp.w4b");
        assertEquals("business", HisabSharePlugin.openWhatsApp(ctx, file, "+91 98765 43210", null));
        assertEquals("com.whatsapp.w4b", started().getPackage());
    }

    @Test
    public void noWhatsAppMeansNoneSoTheAppUsesTheShareSheet_HIS75_4() {
        assertEquals("none", HisabSharePlugin.openWhatsApp(ctx, file, "+91 98765 43210", null));
        assertNull(started());
    }

    @Test
    public void withoutANumberWhatsAppOpensItsChatList_phoneFixReports6() {
        install("com.whatsapp");
        HisabSharePlugin.openWhatsApp(ctx, file, null, null);
        Intent i = started();
        assertEquals("com.whatsapp", i.getPackage());
        assertFalse(i.hasExtra("jid"));
    }

    @Test
    public void opensOnlyHttpsPages() {
        assertTrue(HisabSharePlugin.isWebUrl("https://sagnik-mcb.github.io/hisabdoot-frontend/privacy.html"));
        assertFalse(HisabSharePlugin.isWebUrl("http://example.com"));
        assertFalse(HisabSharePlugin.isWebUrl("intent://x"));
        assertFalse(HisabSharePlugin.isWebUrl(null));
    }
}
