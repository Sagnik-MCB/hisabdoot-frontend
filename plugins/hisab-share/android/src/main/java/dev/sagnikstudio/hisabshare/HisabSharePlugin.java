package dev.sagnikstudio.hisabshare;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.ContactsContract;
import android.provider.MediaStore;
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
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Sprint 8: phone contact picker (HIS-73) and one-button WhatsApp share (HIS-75). See src/lib/shareNative.ts. */
@CapacitorPlugin(
    name = "HisabShare",
    permissions = { @Permission(alias = "contacts", strings = { Manifest.permission.READ_CONTACTS }) }
)
public class HisabSharePlugin extends Plugin {

    /** Android's own picker: the user picks one contact, the app only gets that name and number. */
    @PluginMethod
    public void pickContact(PluginCall call) {
        try {
            startActivityForResult(call, contactPicker(), "contactResult");
        } catch (ActivityNotFoundException e) {
            call.reject("no_picker");
        }
    }

    @ActivityCallback
    private void contactResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        try {
            call.resolve(contactFrom(getContext(), result.getResultCode(), result.getData()));
        } catch (RuntimeException e) {
            call.reject("read_failed");
        }
    }

    /** Android's own contact picker for one phone number (no contacts permission needed; tested). */
    static Intent contactPicker() {
        return new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
    }

    /** {name, phone} of the picked contact, or {cancelled}. Throws when it cannot be read (tested). */
    static JSObject contactFrom(Context ctx, int resultCode, Intent data) {
        JSObject ret = new JSObject();
        Uri uri = (resultCode == Activity.RESULT_OK && data != null) ? data.getData() : null;
        if (uri == null) {
            ret.put("cancelled", true);
            return ret;
        }
        String[] cols = {
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER,
        };
        try (Cursor c = ctx.getContentResolver().query(uri, cols, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                ret.put("name", c.getString(0));
                ret.put("phone", c.getString(1));
            } else {
                ret.put("cancelled", true);
            }
        }
        return ret;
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
        JSObject ret = new JSObject();
        ret.put("opened", openWhatsApp(getContext(), content, call.getString("phone"), call.getString("caption")));
        call.resolve(ret);
    }

    /**
     * Starts WhatsApp, else WhatsApp Business, with the file attached and (with a phone) that
     * person's chat; returns whatsapp | business | none (tested).
     */
    static String openWhatsApp(Context ctx, Uri content, String phone, String caption) {
        String jid = Wa.jid(phone);
        PackageManager pm = ctx.getPackageManager();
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
                ctx.startActivity(i);
                return Wa.label(pkg);
            } catch (ActivityNotFoundException ignored) {
                // try the next package
            }
        }
        return "none";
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
        ret.put("status", waStatus(getContext(), call.getString("phone")));
        call.resolve(ret);
    }

    /** yes | no | unknown: whether the phone's contacts show this number on WhatsApp (tested). */
    static String waStatus(Context ctx, String phone) {
        String jid = Wa.jid(phone);
        if (jid == null) return "unknown";
        String sel = ContactsContract.Data.MIMETYPE + " IN (?, ?) AND " + ContactsContract.Data.DATA1 + " = ?";
        String[] args = { Wa.MIME_PROFILE, Wa.MIME_PROFILE_W4B, jid };
        try (Cursor c = ctx.getContentResolver().query(
                ContactsContract.Data.CONTENT_URI, new String[] { ContactsContract.Data._ID }, sel, args, null)) {
            return c != null && c.moveToFirst() ? "yes" : "no";
        } catch (RuntimeException e) {
            return "unknown";
        }
    }

    /**
     * {name, data (text)} -> {name, folder}. Phone testing 09 Dec 2026: "Back up now" saves the
     * encrypted backup straight into the phone's Downloads folder instead of opening the share sheet.
     * Android 10+: MediaStore (no permission). Older: the public Downloads folder.
     */
    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String name = call.getString("name");
        String data = call.getString("data");
        if (name == null || data == null || name.contains("/")) { call.reject("bad_file"); return; }
        byte[] bytes = data.getBytes(StandardCharsets.UTF_8);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver cr = getContext().getContentResolver();
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/octet-stream");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) { call.reject("save_failed"); return; }
                try (OutputStream out = cr.openOutputStream(uri)) {
                    if (out == null) throw new IOException("no stream");
                    out.write(bytes);
                } catch (IOException e) {
                    cr.delete(uri, null, null);
                    throw e;
                }
                v.clear();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(uri, v, null, null);
                // The phone may add " (1)" when a file with this name exists
                try (Cursor c = cr.query(uri, new String[] { MediaStore.MediaColumns.DISPLAY_NAME }, null, null, null)) {
                    if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
                }
            } else {
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!dir.isDirectory() && !dir.mkdirs()) { call.reject("save_failed"); return; }
                try (OutputStream out = new FileOutputStream(new File(dir, name))) {
                    out.write(bytes);
                }
            }
        } catch (IOException | RuntimeException e) {
            call.reject("save_failed");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("name", name);
        ret.put("folder", "Downloads");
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
