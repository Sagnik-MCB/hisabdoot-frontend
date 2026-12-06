package dev.sagnikstudio.hisabshare;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class WaTest {
    @Test
    public void digitsAndJid() {
        assertEquals("919876543210", Wa.digits("+91 98765-43210"));
        assertEquals("919876543210@s.whatsapp.net", Wa.jid("+919876543210"));
        assertNull(Wa.jid(null));
        assertNull(Wa.jid("12345"));
        assertNull(Wa.jid("+1234567890123456"));
    }

    @Test
    public void labels() {
        assertEquals("whatsapp", Wa.label("com.whatsapp"));
        assertEquals("business", Wa.label("com.whatsapp.w4b"));
        assertEquals("none", Wa.label("x"));
    }
}
