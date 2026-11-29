package com.wispriya.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.File;
import java.util.Locale;

/** Android controls for the current listening session, context, and alerts. */
public class MainActivity extends Activity {
    private static final int INK = Color.rgb(24, 22, 35);
    private static final int MUTED = Color.rgb(163, 157, 181);
    private static final int BG = Color.rgb(16, 15, 24);
    private static final int PANEL = Color.rgb(30, 28, 41);
    private static final int LAV = Color.rgb(190, 167, 255);
    private static final int WHITE = Color.rgb(247, 245, 252);
    private static final int MINT = Color.rgb(153, 230, 203);
    private LinearLayout root, alertBox;
    private LinearLayout historyBox;
    private EditText dictation;
    private Button listeningLabel;
    private TextView alertTitle, alertBody;
    private TextView statusText;
    private TextView setupClarification;
    private TextView alertBadge;
    private Button resendButton;
    private boolean listening = false;
    private Session session;
    private Runnable observer = this::renderSession;
    private Uri pendingPhoto;
    private int selectedAlertId = -1;
    private float typeScale = 1f;
    private boolean highContrast, largeControls;
    private boolean lightTheme;
    private int lastNewestAlertId = -1;
    private Uri cameraPhoto;
    private TextView profileSummary;
    private TextView setupLanguage;
    private TextView replayControl;
    private ImageButton listeningIcon;
    private SpeechStream dictationStream;
    private boolean dictating, dictationFinishing, applyingSpeech, draftWasDictated;
    private boolean saveWhenDictationFinishes;
    private String detectedLanguage = "";
    private boolean startAmbientAfterDictation;
    private int dictationGeneration;
    private String dictationBase = "", speechCommitted = "", speechInterim = "";

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
        getWindow().getDecorView().setSystemUiVisibility(0);
        session = Session.get(this);
        android.content.SharedPreferences ui = getSharedPreferences("ui", MODE_PRIVATE);
        typeScale = ui.getFloat("typeScale", 1f);
        highContrast = ui.getBoolean("contrast", false);
        largeControls = ui.getBoolean("largeControls", false);
        lightTheme = ui.getBoolean("light", false);
        buildScreen();
        if (state != null) {
            applyingSpeech = true;
            dictation.setText(state.getString("draft", ""));
            applyingSpeech = false;
            pendingPhoto = state.getParcelable("photo");
            cameraPhoto = state.getParcelable("camera");
            draftWasDictated = state.getBoolean("dictated", false);
            detectedLanguage = state.getString("detectedLanguage", "");
            renderSession();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString("draft", dictation.getText().toString());
        state.putParcelable("photo", pendingPhoto);
        state.putParcelable("camera", cameraPhoto);
        state.putBoolean("dictated", draftWasDictated);
        state.putString("detectedLanguage", detectedLanguage);
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (session != null) {
            session.observe(observer);
            renderSession();
        }
    }

    @Override
    protected void onStop() {
        saveWhenDictationFinishes = false;
        startAmbientAfterDictation = false;
        cancelDictation();
        if (session != null) session.removeObserver(observer);
        super.onStop();
    }

    private void buildScreen() {
        String draft = dictation == null ? "" : dictation.getText().toString();
        int background = lightTheme ? Color.rgb(248, 246, 252) : (highContrast ? Color.BLACK : BG);
        getWindow().setStatusBarColor(background);
        getWindow().setNavigationBarColor(background);
        getWindow()
                .getDecorView()
                .setSystemUiVisibility(
                        lightTheme
                                ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                                        | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                                : 0);
        ScrollView scroller = new ScrollView(this);
        scroller.setFillViewport(true);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(22), dp(12), dp(22), dp(28));
        root.setBackgroundColor(background);
        scroller.addView(root);

        LinearLayout top = row();
        top.setGravity(Gravity.CENTER_VERTICAL);
        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_wispriya);
        mark.setContentDescription("Wispriya");
        top.addView(mark, lp(42, 42));
        LinearLayout brand = col();
        brand.setPadding(dp(11), 0, 0, 0);
        brand.addView(text("WISPRIYA", 14, WHITE, true));
        top.addView(brand, new LinearLayout.LayoutParams(0, -2, 1));
        Button demos = smallButton("Try a demo");
        demos.setMinimumWidth(dp(92));
        demos.setMinHeight(dp(48));
        demos.setOnClickListener(view -> showDemos());
        top.addView(demos);
        top.addView(space(10));
        TextView settings = text("⚙", 22, WHITE, false);
        settings.setGravity(Gravity.CENTER);
        settings.setContentDescription("Settings");
        settings.setBackground(shape(PANEL, 16));
        settings.setOnClickListener(v -> showSettings());
        top.addView(settings, lp(48, 48));
        root.addView(top);

        LinearLayout greeting = col();
        greeting.setPadding(0, dp(25), 0, dp(17));
        greeting.addView(text("Listen for announcements", 25, WHITE, true));
        TextView subtitle =
                text("Get an alert when you’re called or plans change.", 14, MUTED, false);
        subtitle.setPadding(0, dp(5), 0, 0);
        greeting.addView(subtitle);
        root.addView(greeting);

        LinearLayout status = row();
        status.setGravity(Gravity.CENTER_VERTICAL);
        status.setPadding(dp(14), dp(11), dp(14), dp(11));
        status.setBackground(
                shape(lightTheme ? Color.rgb(224, 244, 236) : Color.rgb(31, 45, 45), 16));
        TextView dot = text("●", 10, MINT, true);
        status.addView(dot);
        statusText = text("  READY TO LISTEN", 11, MINT, true);
        status.addView(statusText, new LinearLayout.LayoutParams(0, -2, 1));
        statusText.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        root.addView(status);
        LinearLayout control = row();
        control.setGravity(Gravity.CENTER_VERTICAL);
        control.setPadding(0, dp(12), 0, 0);
        listeningIcon = new ImageButton(this);
        listeningIcon.setImageResource(android.R.drawable.ic_btn_speak_now);
        listeningIcon.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        listeningIcon.setColorFilter(INK);
        listeningIcon.setBackground(shape(LAV, 16));
        listeningIcon.setOnClickListener(view -> toggleListening());
        int controlSize = largeControls ? 60 : 52;
        control.addView(listeningIcon, lp(controlSize, controlSize));
        control.addView(space(8));
        listeningLabel = smallButton("Start listening");
        listeningLabel.setTextSize(16 * typeScale);
        listeningLabel.setTextColor(INK);
        listeningLabel.setBackground(shape(LAV, 16));
        listeningLabel.setOnClickListener(view -> toggleListening());
        control.addView(listeningLabel, new LinearLayout.LayoutParams(0, dp(controlSize), 1));
        root.addView(control);

        TextView section = text("LATEST ALERT", 10, MUTED, true);
        section.setPadding(2, dp(23), 0, dp(10));
        root.addView(section);
        alertBox = col();
        alertBox.setPadding(dp(16), dp(14), dp(16), dp(14));
        alertBox.setBackground(shape(Color.rgb(45, 38, 61), 18));
        LinearLayout alertHead = row();
        alertHead.setGravity(Gravity.CENTER_VERTICAL);
        alertBadge = text("ANNOUNCEMENT", 9, MUTED, true);
        alertHead.addView(alertBadge, new LinearLayout.LayoutParams(0, -2, 1));
        TextView replay = text("↻  Replay transcript", 12, LAV, true);
        replayControl = replay;
        replay.setMinHeight(dp(48));
        replay.setGravity(Gravity.CENTER_VERTICAL);
        replay.setPadding(dp(8), dp(7), 0, dp(7));
        replay.setContentDescription("Replay alert transcript");
        replay.setOnClickListener(v -> replayAlert());
        alertHead.addView(replay);
        alertBox.addView(alertHead);
        alertTitle = text("No alerts yet", 16, WHITE, true);
        alertTitle.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        alertTitle.setPadding(0, dp(12), 0, dp(4));
        alertBox.addView(alertTitle);
        alertBody =
                text(
                        "Start listening or try a demo to see relevant updates here.",
                        13,
                        Color.rgb(205, 198, 220),
                        false);
        alertBody.setLineSpacing(dp(3), 1f);
        alertBox.addView(alertBody);
        resendButton = smallButton("Add missing detail  ↗");
        resendButton.setVisibility(View.GONE);
        resendButton.setOnClickListener(v -> showResend());
        LinearLayout.LayoutParams resendLp = fullWidth();
        resendLp.topMargin = dp(9);
        alertBox.addView(resendButton, resendLp);
        root.addView(alertBox);

        LinearLayout voiceCard = col();
        voiceCard.setPadding(dp(16), dp(14), dp(16), dp(13));
        voiceCard.setBackground(shape(PANEL, 20));
        voiceCard.addView(text("Your context", 16, WHITE, true));
        TextView setupHint =
                text("Add a name, token, ticket or what you’re waiting for.", 12, MUTED, false);
        setupHint.setPadding(0, dp(4), 0, dp(10));
        voiceCard.addView(setupHint);
        profileSummary = text("", 12, LAV, true);
        profileSummary.setPadding(0, 0, 0, dp(10));
        voiceCard.addView(profileSummary);
        LinearLayout editWrap = col();
        editWrap.setPadding(dp(13), dp(10), dp(13), dp(10));
        editWrap.setBackground(shape(Color.rgb(40, 37, 53), 14));
        LinearLayout editLabel = row();
        editLabel.setGravity(Gravity.CENTER_VERTICAL);
        editLabel.addView(
                text("TYPE OR DICTATE CONTEXT", 9, LAV, true),
                new LinearLayout.LayoutParams(0, -2, 1));
        setupLanguage = text(languageTag(), 9, MUTED, true);
        editLabel.addView(setupLanguage);
        editWrap.addView(editLabel);
        setupClarification = text("", 12, Color.rgb(255, 190, 170), true);
        setupClarification.setVisibility(View.GONE);
        setupClarification.setPadding(0, dp(6), 0, 0);
        editWrap.addView(setupClarification);
        dictation = new EditText(this);
        dictation.setTextColor(lightTheme ? INK : WHITE);
        dictation.setHintTextColor(
                lightTheme ? Color.rgb(122, 116, 138) : Color.rgb(128, 122, 145));
        dictation.setTextSize(14 * typeScale);
        dictation.setGravity(Gravity.TOP | Gravity.START);
        dictation.setMinLines(2);
        dictation.setMaxLines(4);
        dictation.setPadding(0, dp(8), 0, dp(2));
        dictation.setBackgroundColor(Color.TRANSPARENT);
        dictation.setHint("For example, Token 46");
        applyingSpeech = true;
        dictation.setText(draft);
        applyingSpeech = false;
        dictation.setContentDescription("Type or dictate your context");
        dictation.addTextChangedListener(
                new TextWatcher() {
                    @Override
                    public void beforeTextChanged(
                            CharSequence s, int start, int count, int after) {}

                    @Override
                    public void onTextChanged(CharSequence s, int start, int before, int count) {
                        if (!applyingSpeech) {
                            draftWasDictated = false;
                            detectedLanguage = "";
                        }
                    }

                    @Override
                    public void afterTextChanged(Editable s) {}
                });
        editWrap.addView(dictation);
        voiceCard.addView(editWrap, fullWidth());
        LinearLayout actions = row();
        actions.setGravity(Gravity.CENTER_VERTICAL);
        actions.setPadding(0, dp(10), 0, 0);
        int actionHeight = largeControls ? 56 : 48;
        Button photo = smallButton("＋  Add photo");
        photo.setOnClickListener(v -> photoOptions());
        actions.addView(photo, new LinearLayout.LayoutParams(0, dp(actionHeight), 1));
        View gap = new View(this);
        actions.addView(gap, lp(9, 1));
        Button send = smallButton("Save context  ↗");
        send.setTextColor(INK);
        send.setBackground(shape(LAV, 14));
        send.setOnClickListener(v -> sendContext());
        actions.addView(send, new LinearLayout.LayoutParams(0, dp(actionHeight), 1));
        voiceCard.addView(actions);
        Button interpret = smallButton("Dictate context");
        interpret.setTag("dictate_context_button");
        interpret.setTextColor(INK);
        interpret.setBackground(shape(LAV, 14));
        interpret.setOnClickListener(v -> toggleDictation());
        LinearLayout.LayoutParams interpretLp = fullWidth();
        interpretLp.topMargin = dp(8);
        interpret.setMinHeight(dp(actionHeight));
        voiceCard.addView(interpret, interpretLp);
        LinearLayout.LayoutParams contextLayout = fullWidth();
        contextLayout.topMargin = dp(16);
        root.addView(voiceCard, contextLayout);

        historyBox = col();
        root.addView(historyBox);
        setContentView(scroller);
        renderSession();
    }

    private void toggleListening() {
        if (dictationStream != null) {
            startAmbientAfterDictation = true;
            finishDictation();
            return;
        }
        if (!session.listening) {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                    != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, 12);
                return;
            }
            if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                            != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 13);
                return;
            }
            session.start();
        } else session.stop();
        renderSession();
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 12
                && grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                            != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 13);
                return;
            }
            session.start();
            renderSession();
        } else if (requestCode == 13 && grantResults.length > 0) {
            session.start();
            renderSession();
        } else if (requestCode == 14
                && grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            startDictationStream();
        }
    }

    private void showDemos() {
        new AlertDialog.Builder(this)
                .setTitle("Try a demo")
                .setItems(
                        new String[] {
                            "Direct call · Rahul",
                            "Broad announcement · Blood collection",
                            "Noisy call · Missing bay"
                        },
                        (dialog, scenario) -> session.demo(scenario))
                .setNegativeButton("Close", null)
                .show();
    }

    private Session.Alert selectedAlert() {
        if (session.alerts == null || session.alerts.isEmpty()) return null;
        for (Session.Alert a : session.alerts) if (a.id == selectedAlertId) return a;
        return session.alerts.get(0);
    }

    private void replayAlert() {
        Session.Alert a = selectedAlert();
        if (a != null) {
            session.replay(a.id);
            new AlertDialog.Builder(this)
                    .setTitle("Alert transcript")
                    .setMessage(
                            a.message
                                    + (blank(a.originalEvidence)
                                            ? ""
                                            : "\n\nHeard: “" + a.originalEvidence + "”")
                                    + (a.evidence.equals(a.originalEvidence)
                                            ? ""
                                            : "\n\nUpdate: “" + a.evidence + "”"))
                    .setPositiveButton("Close", null)
                    .show();
        }
    }

    private void showSettings() {
        String[] languages = {
            "English (US)", "English (India)", "Hindi", "Punjabi", "Preferences…", "Appearance…"
        };
        new AlertDialog.Builder(this)
                .setTitle("Wispriya settings · Language")
                .setItems(
                        languages,
                        (d, w) -> {
                            if (w < 4) {
                                String[] tags = {"en-US", "en-IN", "hi-IN", "pa-IN"};
                                session.setLanguage(tags[w]);
                            } else if (w == 4) showPreferences();
                            else showAppearance();
                        })
                .show();
    }

    private void showPreferences() {
        android.content.SharedPreferences ui = getSharedPreferences("ui", MODE_PRIVATE);
        String[] choices = {
            "Vibrate for important alerts",
            "Speak alerts aloud",
            "High contrast",
            "Larger controls",
            "Larger text"
        };
        boolean[] checks = {
            session.vibration, session.spoken, highContrast, largeControls, typeScale > 1f
        };
        new AlertDialog.Builder(this)
                .setTitle("Accessibility & alerts")
                .setMultiChoiceItems(
                        choices,
                        checks,
                        (dialog, which, checked) -> {
                            if (which == 0) session.setVibration(checked);
                            else if (which == 1) session.setSpoken(checked);
                            else if (which == 2) highContrast = checked;
                            else if (which == 3) largeControls = checked;
                            else typeScale = checked ? 1.18f : 1f;
                        })
                .setPositiveButton(
                        "Apply",
                        (d, w) -> {
                            ui.edit()
                                    .putBoolean("contrast", highContrast)
                                    .putBoolean("largeControls", largeControls)
                                    .putFloat("typeScale", typeScale)
                                    .apply();
                            buildScreen();
                        })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void showAppearance() {
        String[] choices = {"Dark", "Light"};
        new AlertDialog.Builder(this)
                .setTitle("Appearance")
                .setSingleChoiceItems(
                        choices,
                        lightTheme ? 1 : 0,
                        (d, w) -> {
                            lightTheme = w == 1;
                            getSharedPreferences("ui", MODE_PRIVATE)
                                    .edit()
                                    .putBoolean("light", lightTheme)
                                    .apply();
                            d.dismiss();
                            buildScreen();
                        })
                .setNegativeButton("Cancel", null)
                .show();
    }

    private void photoOptions() {
        new AlertDialog.Builder(this)
                .setTitle("Add a photo")
                .setItems(
                        new String[] {"Take photo", "Choose from library"},
                        (d, w) -> {
                            if (w == 0) openCamera();
                            else {
                                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                                i.setType("image/*");
                                i.addCategory(Intent.CATEGORY_OPENABLE);
                                startActivityForResult(i, 42);
                            }
                        })
                .show();
    }

    private void openCamera() {
        try {
            File dir = new File(getCacheDir(), "photos");
            dir.mkdirs();
            File file = new File(dir, "capture-" + System.currentTimeMillis() + ".jpg");
            cameraPhoto = FileProvider.getUriForFile(this, getPackageName() + ".photos", file);
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            i.putExtra(MediaStore.EXTRA_OUTPUT, cameraPhoto);
            i.addFlags(
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            startActivityForResult(i, 41);
        } catch (Exception e) {
            Toast.makeText(this, "Camera isn’t available on this device", Toast.LENGTH_SHORT)
                    .show();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == 41) {
            if (resultCode == RESULT_OK) pendingPhoto = cameraPhoto;
            else if (cameraPhoto != null) getContentResolver().delete(cameraPhoto, null, null);
            cameraPhoto = null;
        } else if (requestCode == 42 && resultCode == RESULT_OK && data != null) {
            pendingPhoto = data.getData();
        }
        renderSession();
    }

    private void showResend() {
        Session.Alert a = selectedAlert();
        if (a == null) return;
        EditText correction = new EditText(this);
        correction.setSingleLine(true);
        correction.setHint(blank(a.unclear) ? "Enter the missing detail" : a.unclear);
        correction.setContentDescription("Missing announcement detail");
        LinearLayout wrap = col();
        wrap.setPadding(dp(20), dp(8), dp(20), 0);
        wrap.addView(correction);
        new AlertDialog.Builder(this)
                .setTitle("Clarify the announcement")
                .setMessage(
                        "Enter the missing detail. The corrected alert will be resent silently.")
                .setView(wrap)
                .setNegativeButton("Cancel", null)
                .setPositiveButton(
                        "Resend", (d, w) -> session.resend(a.id, correction.getText().toString()))
                .show();
    }

    private void sendContext() {
        String value = dictation.getText().toString().trim();
        if (dictationStream != null) {
            saveWhenDictationFinishes = true;
            finishDictation();
            return;
        }
        if (value.trim().isEmpty() && pendingPhoto == null) {
            Toast.makeText(this, "Add context or a photo first", Toast.LENGTH_SHORT).show();
            return;
        }
        submitContext(value);
    }

    private void submitContext(String value) {
        if (draftWasDictated) session.setup(value, pendingPhoto, true, detectedLanguage);
        else session.setup(value, pendingPhoto, false);
        pendingPhoto = null;
        draftWasDictated = false;
        detectedLanguage = "";
        saveWhenDictationFinishes = false;
        dictation.setText("");
    }

    private void toggleDictation() {
        if (dictationFinishing) return;
        if (dictating) {
            finishDictation();
            return;
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, 14);
            return;
        }
        startDictationStream();
    }

    private void startDictationStream() {
        if (session.listening) session.stop();
        cancelDictation();
        detectedLanguage = "";
        draftWasDictated = false;
        dictationFinishing = false;
        dictationBase = dictation.getText().toString().trim();
        speechCommitted = "";
        speechInterim = "";
        final int generation = ++dictationGeneration;
        SpeechStream stream =
                new SpeechStream(
                        this,
                        new SpeechStream.Listener() {
                            @Override
                            public void onReady() {
                                runOnUiThread(
                                        () -> {
                                            if (generation == dictationGeneration
                                                    && dictationStream != null
                                                    && !dictationFinishing) {
                                                dictating = true;
                                                renderDictationControl();
                                            }
                                        });
                            }

                            @Override
                            public void onDetectedLanguage(String language) {
                                runOnUiThread(
                                        () -> {
                                            if (generation == dictationGeneration
                                                    && !blank(language)) {
                                                detectedLanguage = language;
                                                setupLanguage.setText(
                                                        language.toUpperCase(Locale.ROOT));
                                            }
                                        });
                            }

                            @Override
                            public void onResult(
                                    String text, boolean isFinal, long speechEndElapsedMs) {
                                runOnUiThread(
                                        () -> {
                                            if (generation != dictationGeneration || text == null)
                                                return;
                                            if (isFinal) {
                                                speechCommitted = joinSpeech(speechCommitted, text);
                                                speechInterim = "";
                                            } else speechInterim = text;
                                            String visible =
                                                    joinSpeech(
                                                            dictationBase,
                                                            joinSpeech(
                                                                    speechCommitted,
                                                                    speechInterim));
                                            applyingSpeech = true;
                                            dictation.setText(visible);
                                            dictation.setSelection(dictation.length());
                                            applyingSpeech = false;
                                            draftWasDictated =
                                                    !blank(speechCommitted)
                                                            || !blank(speechInterim);
                                            renderDictationControl();
                                        });
                            }

                            @Override
                            public void onError(String code, String message) {
                                runOnUiThread(
                                        () -> {
                                            if (generation != dictationGeneration) return;
                                            Toast.makeText(
                                                            MainActivity.this,
                                                            message,
                                                            Toast.LENGTH_LONG)
                                                    .show();
                                            boolean shouldSave = saveWhenDictationFinishes;
                                            closeDictation();
                                            String draft = dictation.getText().toString().trim();
                                            if (shouldSave
                                                    && (!draft.isEmpty() || pendingPhoto != null))
                                                submitContext(draft);
                                            else saveWhenDictationFinishes = false;
                                            if (startAmbientAfterDictation) {
                                                startAmbientAfterDictation = false;
                                                toggleListening();
                                            }
                                        });
                            }

                            @Override
                            public void onFinished() {
                                runOnUiThread(
                                        () -> {
                                            if (generation != dictationGeneration) return;
                                            SpeechStream finished = dictationStream;
                                            dictationStream = null;
                                            dictating = false;
                                            dictationFinishing = false;
                                            if (finished != null) finished.close();
                                            renderDictationControl();
                                            if (saveWhenDictationFinishes) {
                                                String text = dictation.getText().toString().trim();
                                                if (text.isEmpty() && pendingPhoto == null)
                                                    Toast.makeText(
                                                                    MainActivity.this,
                                                                    "No speech was captured",
                                                                    Toast.LENGTH_SHORT)
                                                            .show();
                                                else submitContext(text);
                                            }
                                            if (startAmbientAfterDictation) {
                                                startAmbientAfterDictation = false;
                                                toggleListening();
                                            }
                                        });
                            }
                        },
                        SpeechStream.Config.fromBuildConfig().forDictation());
        dictationStream = stream;
        dictating = true;
        renderDictationControl();
        stream.start();
    }

    private String joinSpeech(String left, String right) {
        String a = left == null ? "" : left.trim(), b = right == null ? "" : right.trim();
        if (a.isEmpty()) return b;
        if (b.isEmpty()) return a;
        return a + " " + b;
    }

    private void finishDictation() {
        SpeechStream stream = dictationStream;
        if (stream == null) {
            dictating = false;
            renderDictationControl();
            return;
        }
        if (dictationFinishing) return;
        dictating = false;
        dictationFinishing = true;
        renderDictationControl();
        stream.finish();
    }

    private void closeDictation() {
        dictationGeneration++;
        SpeechStream stream = dictationStream;
        dictationStream = null;
        dictating = false;
        dictationFinishing = false;
        if (stream != null) stream.close();
        renderDictationControl();
    }

    private void cancelDictation() {
        dictationGeneration++;
        if (dictationStream != null) {
            SpeechStream stream = dictationStream;
            dictationStream = null;
            dictating = false;
            dictationFinishing = false;
            stream.close();
        }
    }

    private void renderDictationControl() {
        if (root == null) return;
        View control = root.findViewWithTag("dictate_context_button");
        if (control instanceof Button) {
            Button button = (Button) control;
            button.setText(
                    dictationFinishing
                            ? "Finalizing dictation…"
                            : dictating ? "Finish dictation" : "Dictate context");
            button.setContentDescription(
                    dictationFinishing
                            ? "Finalizing speech transcription"
                            : dictating ? "Finish context dictation" : "Start context dictation");
            button.setEnabled(!dictationFinishing);
        }
        if (statusText != null && dictationStream != null)
            statusText.setText(
                    dictationFinishing ? "  FINALIZING DICTATION" : "  DICTATING CONTEXT");
        else if (statusText != null)
            statusText.setText(
                    blank(session.error)
                            ? (session.listening
                                    ? (session.streamReady
                                            ? "  LISTENING LIVE"
                                            : "  CONNECTING TO SPEECH")
                                    : "  READY TO LISTEN")
                            : "  " + session.error);
    }

    private void renderSession() {
        if (session == null || listeningLabel == null) return;
        listening = session.listening;
        listeningLabel.setText(listening ? "Stop listening" : "Start listening");
        listeningIcon.setContentDescription(listening ? "Stop listening" : "Start listening");
        setupLanguage.setText(languageTag());
        renderContext();
        String err = session.error == null ? "" : session.error;
        statusText.setText(
                blank(err)
                        ? (listening
                                ? (session.streamReady
                                        ? "  LISTENING LIVE"
                                        : "  CONNECTING TO SPEECH")
                                : "  READY TO LISTEN")
                        : "  " + err);
        statusText.setTextColor(
                blank(err)
                        ? (lightTheme ? Color.rgb(38, 112, 88) : MINT)
                        : Color.rgb(255, 172, 170));
        if (session.alerts != null && !session.alerts.isEmpty()) {
            Session.Alert newest = session.alerts.get(0);
            if (newest.id != lastNewestAlertId) {
                selectedAlertId = newest.id;
                lastNewestAlertId = newest.id;
            }
        }
        Session.Alert a = selectedAlert();
        replayControl.setVisibility(a == null ? View.INVISIBLE : View.VISIBLE);
        if (a != null) {
            alertTitle.setText(a.message);
            alertBadge.setText(a.demo ? "DEMO" : "ANNOUNCEMENT");
            String detail = a.evidence;
            if (a.latencyMs >= 0) detail += "\n" + a.latencyMs + " ms to vibration request";
            if (a.resendHint != null && !blank(a.resendHint)) detail += "\n" + a.resendHint;
            alertBody.setText(detail);
            resendButton.setVisibility(blank(a.unclear) ? View.GONE : View.VISIBLE);
        } else {
            selectedAlertId = -1;
            alertTitle.setText("No alerts yet");
            alertBadge.setText("WAITING");
            alertBody.setText(
                    blank(session.clarification)
                            ? "Start listening or try a demo to see relevant updates here."
                            : session.clarification);
            resendButton.setVisibility(View.GONE);
        }
        setupClarification.setText(session.clarification == null ? "" : session.clarification);
        setupClarification.setVisibility(blank(session.clarification) ? View.GONE : View.VISIBLE);
        historyBox.removeAllViews();
        if (session.alerts != null && session.alerts.size() > 1) {
            TextView head = text("RECENT ALERTS", 9, MUTED, true);
            head.setPadding(dp(3), dp(14), 0, dp(5));
            historyBox.addView(head);
            for (Session.Alert item : session.alerts) {
                TextView row =
                        text(
                                "•  " + item.message,
                                12,
                                item.id == selectedAlertId ? LAV : Color.rgb(205, 198, 220),
                                true);
                row.setPadding(dp(12), dp(10), dp(12), dp(10));
                row.setBackground(shape(PANEL, 12));
                row.setClickable(true);
                row.setOnClickListener(
                        v -> {
                            selectedAlertId = item.id;
                            renderSession();
                        });
                LinearLayout.LayoutParams rp = fullWidth();
                rp.bottomMargin = dp(5);
                historyBox.addView(row, rp);
            }
        }
    }

    private void renderContext() {
        java.util.List<String> details = new java.util.ArrayList<>();
        for (String kind : new String[] {"name", "token", "flight", "train", "venue", "passport"}) {
            String value = session.profile.identifiers.get(kind);
            if (blank(value)) continue;
            details.add(
                    switch (kind) {
                        case "passport" -> "Passport ••••";
                        case "flight" -> "Flight " + value;
                        case "train" -> "Train " + value;
                        case "token" -> "Token " + value;
                        default -> value;
                    });
        }
        if (!session.profile.notes.isEmpty()) details.add("Situation saved");
        if (pendingPhoto != null) details.add("Photo attached");
        profileSummary.setText(String.join("  ·  ", details));
        profileSummary.setVisibility(details.isEmpty() ? View.GONE : View.VISIBLE);
    }

    private Button smallButton(String label) {
        Button b = new Button(this);
        b.setText(label);
        b.setTextSize(11 * typeScale);
        b.setAllCaps(false);
        b.setTypeface(null, Typeface.BOLD);
        b.setTextColor(lightTheme ? INK : WHITE);
        b.setPadding(dp(5), 0, dp(5), 0);
        b.setBackground(shape(Color.rgb(52, 48, 67), 14));
        return b;
    }

    private LinearLayout row() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.HORIZONTAL);
        return l;
    }

    private LinearLayout col() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    private TextView text(String s, int size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size * typeScale);
        if (lightTheme) {
            if (color == WHITE) color = INK;
            else if (color == MUTED) color = Color.rgb(104, 98, 122);
            else if (color == Color.rgb(205, 198, 220)) color = Color.rgb(74, 68, 91);
            else if (color == LAV) color = Color.rgb(97, 68, 151);
        } else if (highContrast && color == MUTED) color = Color.rgb(225, 220, 238);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        return t;
    }

    private GradientDrawable shape(int color, int radius) {
        if (lightTheme) {
            if (color == BG) color = Color.rgb(248, 246, 252);
            else if (color == PANEL) color = Color.WHITE;
            else if (color == Color.rgb(45, 38, 61)) color = Color.rgb(239, 232, 255);
            else if (color == Color.rgb(40, 37, 53)) color = Color.rgb(246, 243, 251);
            else if (color == Color.rgb(52, 48, 67)) color = Color.rgb(235, 230, 244);
        }
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(radius));
        return d;
    }

    private LinearLayout.LayoutParams lp(int w, int h) {
        return new LinearLayout.LayoutParams(dp(w), dp(h));
    }

    private LinearLayout.LayoutParams fullWidth() {
        return new LinearLayout.LayoutParams(-1, -2);
    }

    private View space(int w) {
        View v = new View(this);
        v.setLayoutParams(lp(w, 1));
        return v;
    }

    private boolean blank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private String languageTag() {
        String l = session == null || session.profile == null ? "en" : session.profile.language;
        return l.toUpperCase(Locale.ROOT);
    }

    private int dp(float v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }
}
