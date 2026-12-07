package dev.sagnikstudio.hisabshare;

/** Pure helpers for opening a WhatsApp chat (unit-tested). */
public final class Wa {
    private Wa() {}

    public static final String[] PACKAGES = {"com.whatsapp", "com.whatsapp.w4b"};

    /** Contact data rows WhatsApp (and Business) add for numbers that are on WhatsApp. */
    public static final String MIME_PROFILE = "vnd.android.cursor.item/vnd.com.whatsapp.profile";
    public static final String MIME_PROFILE_W4B = "vnd.android.cursor.item/vnd.com.whatsapp.w4b.profile";

    /** Digits only: "+91 98765-43210" -> "919876543210"; null when too short to be a number. */
    public static String digits(String phone) {
        if (phone == null) return null;
        StringBuilder b = new StringBuilder();
        for (char c : phone.toCharArray()) if (c >= '0' && c <= '9') b.append(c);
        return b.length() >= 8 && b.length() <= 15 ? b.toString() : null;
    }

    /** The chat id WhatsApp uses to open one person's chat, or null. */
    public static String jid(String phone) {
        String d = digits(phone);
        return d == null ? null : d + "@s.whatsapp.net";
    }

    /** "opened" value for the JS side: whatsapp | business | none. */
    public static String label(String pkg) {
        if ("com.whatsapp".equals(pkg)) return "whatsapp";
        if ("com.whatsapp.w4b".equals(pkg)) return "business";
        return "none";
    }
}
