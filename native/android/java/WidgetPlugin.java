package tz.uchumika.family;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Receives the next three activities from the app and refreshes the home-screen widget. */
@CapacitorPlugin(name = "UchumikaWidget")
public class WidgetPlugin extends Plugin {
    @PluginMethod
    public void setItems(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences.Editor e = ctx.getSharedPreferences(NextWidget.PREFS, Context.MODE_PRIVATE).edit();
        e.putString("items", call.getString("items", "[]"));
        e.putString("title", call.getString("title", "Next activities"));
        e.putString("empty", call.getString("empty", "Nothing coming up"));
        e.apply();
        NextWidget.updateAll(ctx);
        call.resolve();
    }
}
