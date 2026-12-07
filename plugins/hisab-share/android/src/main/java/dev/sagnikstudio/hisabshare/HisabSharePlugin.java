package dev.sagnikstudio.hisabshare;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.IOException;

/** Sprint 8: phone contact picker (HIS-73) and one-button WhatsApp share (HIS-75). See src/lib/shareNative.ts. */
@CapacitorPlugin(
    name = "HisabShare",
    permissions = { @Permission(alias = "contacts", strings = { Manifest.permission.READ_CONTACTS }) }
)
public class HisabSharePlugin extends Plugin {

    /** Android's own picker: the user picks one contact, the app only gets that name and number. */
    @PluginMethod
    public void pickContact(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
        try {
            startActivityForResult(call, i, "contactResult");
        } catch (ActivityNotFoundException e) {
            call.reject("no_picker");
        }
    }

    @ActivityCallback
    private void contactResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        Intent data = result.getData();
        Uri uri = (result.getResultCode() == Activity.RESULT_OK && data != null) ? data.getData() : null;
        if (uri == null) {
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        String[] cols = {
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER,
        };
        try (Cursor c = getContext().getContentResolver().query(uri, cols, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                ret.put("name", c.getString(0));
                ret.put("phone", c.getString(1));
            } else {
                ret.put("cancelled", true);
            }
        } catch (RuntimeException e) {
            call.reject("read_failed");
            return;
        }
        call.resolve(ret);
    }

    /**
     * {path: file:// URI in the app cache, phone?: "+91…", caption?} -> {opened: whatsapp|business|none}.
     * Opens WhatsApp (or WhatsApp Business) with the file attached; with a phone, straight to that chat.
     * The user still taps Send (platform limit). "none" lets the app fall back to the share sheet.
     */
    @PluginMethod
    public void shareToWhatsApp(PluginCall call) {
        String path = call.getString("path");
        if (path == null) { call.reject("no_file"); return; }
        Uri content;
        try {
            File f = new File(Uri.parse(path).getPath()).getCanonicalFile();
            File cache = getContext().getCacheDir().getCanonicalFile();
            if (!f.getPath().startsWith(cache.getPath() + File.separator) || !f.isFile()) {
                call.reject("bad_file");
                return;
            }
            content = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
        } catch (IOException | IllegalArgumentException e) {
            call.reject("bad_file");
            return;
        }
        String jid = Wa.jid(call.getString("phone"));
        String caption = call.getString("caption");
        PackageManager pm = getContext().getPackageManager();
        for (String pkg : Wa.PACKAGES) {
            if (!installed(pm, pkg)) continue;
            Intent i = new Intent(Intent.ACTION_SEND);
            i.setPackage(pkg);
            i.setType("text/html");
            i.putExtra(Intent.EXTRA_STREAM, content);
            if (caption != null) i.putExtra(Intent.EXTRA_TEXT, caption);
            if (jid != null) i.putExtra("jid", jid);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(i);
                JSObject ret = new JSObject();
                ret.put("opened", Wa.label(pkg));
                call.resolve(ret);
                return;
            } catch (ActivityNotFoundException ignored) {
                // try the next package
            }
        }
        JSObject ret = new JSObject();
        ret.put("opened", "none");
        call.resolve(ret);
    }

    /**
     * {phone} -> {status: yes|no|unknown}. Whether WhatsApp (or Business) lists this number in the
     * phone's contacts, so a number that is not on WhatsApp is not sent to a chat that WhatsApp
     * would turn into an SMS invite (phone testing 07 Dec 2026). Asks for contacts access once;
     * "unknown" when it is refused.
     */
    @PluginMethod
    public void hasWhatsApp(PluginCall call) {
        if (getPermissionState("contacts") != PermissionState.GRANTED) {
            requestPermissionForAlias("contacts", call, "contactsPermission");
            return;
        }
        answerWhatsApp(call);
    }

    @PermissionCallback
    private void contactsPermission(PluginCall call) {
        if (getPermissionState("contacts") != PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("status", "unknown");
            call.resolve(ret);
            return;
        }
        answerWhatsApp(call);
    }

    private void answerWhatsApp(PluginCall call) {
        JSObject ret = new JSObject();
        String jid = Wa.jid(call.getString("phone"));
        if (jid == null) {
            ret.put("status", "unknown");
            call.resolve(ret);
            return;
        }
        String sel = ContactsContract.Data.MIMETYPE + " IN (?, ?) AND " + ContactsContract.Data.DATA1 + " = ?";
        String[] args = { Wa.MIME_PROFILE, Wa.MIME_PROFILE_W4B, jid };
        try (Cursor c = getContext().getContentResolver().query(
                ContactsContract.Data.CONTENT_URI, new String[] { ContactsContract.Data._ID }, sel, args, null)) {
            ret.put("status", c != null && c.moveToFirst() ? "yes" : "no");
        } catch (RuntimeException e) {
            ret.put("status", "unknown");
        }
        call.resolve(ret);
    }

    private static boolean installed(PackageManager pm, String pkg) {
        try {
            pm.getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }
}
