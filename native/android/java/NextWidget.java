package tz.uchumika.family;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Home-screen widget: the next three activities, as last sent by the app. */
public class NextWidget extends AppWidgetProvider {
    static final String PREFS = "uchumika_widget";
    static final int[] ROWS = {R.id.w_row1, R.id.w_row2, R.id.w_row3};
    static final int[] TITLES = {R.id.w_t1, R.id.w_t2, R.id.w_t3};
    static final int[] WHENS = {R.id.w_d1, R.id.w_d2, R.id.w_d3};

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) draw(ctx, mgr, id);
    }

    static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, NextWidget.class));
        for (int id : ids) draw(ctx, mgr, id);
    }

    static void draw(Context ctx, AppWidgetManager mgr, int id) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_next);
        v.setTextViewText(R.id.w_title, p.getString("title", "Next activities"));
        int shown = 0;
        long cutoff = System.currentTimeMillis() - 3600000L;
        try {
            JSONArray a = new JSONArray(p.getString("items", "[]"));
            for (int i = 0; i < a.length() && shown < 3; i++) {
                JSONObject o = a.getJSONObject(i);
                long at = o.optLong("at", 0L);
                if (at > 0L && at < cutoff) continue;
                v.setViewVisibility(ROWS[shown], View.VISIBLE);
                v.setTextViewText(TITLES[shown], o.optString("title", ""));
                v.setTextViewText(WHENS[shown], o.optString("when", ""));
                shown++;
            }
        } catch (Exception ignored) {
        }
        for (int i = shown; i < 3; i++) v.setViewVisibility(ROWS[i], View.GONE);
        v.setTextViewText(R.id.w_empty, p.getString("empty", "Nothing coming up"));
        v.setViewVisibility(R.id.w_empty, shown == 0 ? View.VISIBLE : View.GONE);
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (open != null) {
            PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            v.setOnClickPendingIntent(R.id.w_root, pi);
        }
        mgr.updateAppWidget(id, v);
    }
}
