package com.troysandal.enduroscorecards;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.os.Bundle;

import androidx.activity.EdgeToEdge;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // Text scale bounds. Keep in sync with MIN_TEXT_SCALE / MAX_TEXT_SCALE in src/lib/textScale.ts.
    private static final float MIN_TEXT_SCALE = 0.85f;
    private static final float MAX_TEXT_SCALE = 1.3f;

    // Portrait on every device, tablets included: the number keypad and its button bar are built for
    // an upright screen. (The web build can't lock; its layout copes.) Called again on every
    // configuration change: the manifest's configChanges stops Android from recreating the activity.
    private void applyOrientationLock(Configuration config) {
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applyOrientationLock(newConfig);
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Set before super.onCreate so the app never starts in landscape and then turns.
        applyOrientationLock(getResources().getConfiguration());
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Respect the system font size, clamped so dense screens stay usable.
        // fontScale is not in the manifest's configChanges, so changing the
        // system setting recreates the activity and this runs again.
        float fontScale = getResources().getConfiguration().fontScale;
        float clamped = Math.max(MIN_TEXT_SCALE, Math.min(MAX_TEXT_SCALE, fontScale));
        getBridge().getWebView().getSettings().setTextZoom(Math.round(clamped * 100));
    }
}
