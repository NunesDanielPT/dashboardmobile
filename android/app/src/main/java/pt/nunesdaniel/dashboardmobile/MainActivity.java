package pt.nunesdaniel.dashboardmobile;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.InputType;
import android.view.MotionEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/**
 * App do dashboardmobile: mostra o dashboard em ecrã inteiro, deitado, com o ecrã sempre aceso.
 *
 * A página fala com a app através de window.DashApp:
 *   DashApp.turnScreenOff()  -> apaga o ecrã (escurecer ou bloquear, conforme as definições)
 *   DashApp.turnScreenOn()   -> volta a acender o ecrã
 *
 * Definições: tocar 5 vezes seguidas no canto superior esquerdo.
 */
public class MainActivity extends Activity {

    private static final String URL_PADRAO = "http://192.168.0.221:8090";
    private static final String MODO_ESCURECER = "escurecer";
    private static final String MODO_BLOQUEAR = "bloquear";

    private WebView web;
    private SharedPreferences prefs;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock esperaLock;

    private boolean apagado = false;
    private int toques = 0;
    private long primeiroToque = 0;

    private final Runnable recarregar = () -> {
        String url = prefs.getString("url", "");
        if (!url.isEmpty()) web.loadUrl(url);
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences("config", Context.MODE_PRIVATE);

        Window janela = getWindow();
        janela.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = janela.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            janela.setAttributes(lp);
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " DashboardMobileApp/1");

        web.addJavascriptInterface(new Ponte(), "DashApp");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView v, WebResourceRequest pedido, WebResourceError erro) {
                if (pedido.isForMainFrame()) mostrarErro(String.valueOf(erro.getDescription()));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest pedido) {
                return false;
            }
        });

        esconderBarras();

        String url = prefs.getString("url", "");
        if (url.isEmpty()) {
            abrirDefinicoes(true);
        } else {
            web.loadUrl(url);
        }
    }

    // ---------- ecrã inteiro ----------

    @SuppressWarnings("deprecation")
    private void esconderBarras() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean temFoco) {
        super.onWindowFocusChanged(temFoco);
        if (temFoco) esconderBarras();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        esconderBarras();
    }

    // Não pausa a página em onPause: o JavaScript tem de continuar a correr
    // para saber quando o PC volta a ligar e acender o ecrã.

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // Modo quiosque: o botão de voltar não faz nada
    }

    @Override
    protected void onDestroy() {
        libertarEspera();
        handler.removeCallbacksAndMessages(null);
        web.destroy();
        super.onDestroy();
    }

    // ---------- erro de ligação ----------

    private void mostrarErro(String descricao) {
        String html = "<html><head><meta name='viewport' content='width=device-width'></head>"
                + "<body style='margin:0;height:100vh;display:flex;align-items:center;justify-content:center;"
                + "background:#0a0a10;color:#fff;font-family:sans-serif;text-align:center'><div>"
                + "<h2>Sem ligação ao dashboard</h2>"
                + "<p>" + escapar(descricao) + "</p>"
                + "<p>A tentar de novo dentro de 5 segundos…</p>"
                + "<p style='opacity:.6'>Toca 5 vezes no canto superior esquerdo para mudar o endereço.</p>"
                + "</div></body></html>";
        web.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
        handler.removeCallbacks(recarregar);
        handler.postDelayed(recarregar, 5000);
    }

    private static String escapar(String t) {
        return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    // ---------- definições (5 toques no canto superior esquerdo) ----------

    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
            float limite = 90 * getResources().getDisplayMetrics().density;
            if (e.getX() < limite && e.getY() < limite) {
                long agora = SystemClock.uptimeMillis();
                if (agora - primeiroToque > 2500) {
                    toques = 0;
                    primeiroToque = agora;
                }
                toques++;
                if (toques >= 5) {
                    toques = 0;
                    abrirDefinicoes(false);
                    return true;
                }
            }
        }
        return super.dispatchTouchEvent(e);
    }

    private void abrirDefinicoes(boolean primeiraVez) {
        int p = (int) (20 * getResources().getDisplayMetrics().density);
        LinearLayout caixa = new LinearLayout(this);
        caixa.setOrientation(LinearLayout.VERTICAL);
        caixa.setPadding(p, p / 2, p, 0);

        TextView rotUrl = new TextView(this);
        rotUrl.setText("Endereço do dashboard (IP do servidor e porta)");
        caixa.addView(rotUrl);

        EditText campoUrl = new EditText(this);
        campoUrl.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        campoUrl.setText(prefs.getString("url", URL_PADRAO));
        campoUrl.setSingleLine(true);
        caixa.addView(campoUrl);

        TextView rotModo = new TextView(this);
        rotModo.setText("\nQuando o PC de jogos desliga (ativa no admin do dashboard):");
        caixa.addView(rotModo);

        RadioGroup modos = new RadioGroup(this);
        RadioButton escurecer = new RadioButton(this);
        escurecer.setText("Escurecer: ecrã preto com o brilho no mínimo (recomendado)");
        escurecer.setId(View.generateViewId());
        RadioButton bloquear = new RadioButton(this);
        bloquear.setText("Bloquear o telemóvel e apagar o ecrã (precisa da autorização abaixo)");
        bloquear.setId(View.generateViewId());
        modos.addView(escurecer);
        modos.addView(bloquear);
        modos.check(MODO_BLOQUEAR.equals(prefs.getString("modo", MODO_ESCURECER)) ? bloquear.getId() : escurecer.getId());
        caixa.addView(modos);

        Button autorizar = new Button(this);
        autorizar.setText(adminAtivo() ? "Autorização de bloqueio: dada" : "Dar autorização de bloqueio");
        autorizar.setOnClickListener(v -> pedirAdmin());
        caixa.addView(autorizar);

        Button appInicial = new Button(this);
        appInicial.setText("Arrancar sozinha: escolher como app inicial");
        appInicial.setOnClickListener(v -> {
            try {
                startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));
            } catch (Exception ex) {
                Toast.makeText(this, "Abre as Definições > Apps > Apps predefinidas > App inicial", Toast.LENGTH_LONG).show();
            }
        });
        caixa.addView(appInicial);

        TextView dica = new TextView(this);
        dica.setText("\nPara voltar a abrir estas definições: toca 5 vezes seguidas no canto superior esquerdo.");
        dica.setAlpha(0.7f);
        caixa.addView(dica);

        ScrollView rolar = new ScrollView(this);
        rolar.addView(caixa);

        AlertDialog.Builder b = new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle("Dashboard: definições")
                .setView(rolar)
                .setCancelable(!primeiraVez)
                .setPositiveButton("Guardar", (d, i) -> {
                    String url = campoUrl.getText().toString().trim();
                    if (url.isEmpty()) url = URL_PADRAO;
                    if (!url.startsWith("http://") && !url.startsWith("https://")) url = "http://" + url;
                    prefs.edit()
                            .putString("url", url)
                            .putString("modo", modos.getCheckedRadioButtonId() == bloquear.getId() ? MODO_BLOQUEAR : MODO_ESCURECER)
                            .apply();
                    web.loadUrl(url);
                    esconderBarras();
                })
                .setNeutralButton("Sair da app", (d, i) -> finishAndRemoveTask());
        if (!primeiraVez) b.setNegativeButton("Cancelar", (d, i) -> esconderBarras());
        b.show();
    }

    // ---------- administrador (para bloquear o telemóvel) ----------

    private ComponentName componenteAdmin() {
        return new ComponentName(this, Administrador.class);
    }

    private boolean adminAtivo() {
        DevicePolicyManager dpm = (DevicePolicyManager) getSystemService(Context.DEVICE_POLICY_SERVICE);
        return dpm != null && dpm.isAdminActive(componenteAdmin());
    }

    private void pedirAdmin() {
        Intent i = new Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN);
        i.putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, componenteAdmin());
        i.putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                "Serve só para o Dashboard bloquear o ecrã quando o PC de jogos desliga.");
        startActivity(i);
    }

    // ---------- apagar e acender o ecrã ----------

    private void definirBrilho(float valor) {
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.screenBrightness = valor;
        getWindow().setAttributes(lp);
    }

    private void apagar() {
        apagado = true;
        // A página já está toda preta; o brilho no mínimo apaga o resto (num ecrã OLED fica mesmo escuro)
        definirBrilho(0f);
        if (MODO_BLOQUEAR.equals(prefs.getString("modo", MODO_ESCURECER)) && adminAtivo()) {
            // Mantém o processador acordado para a página saber quando o PC volta a ligar
            segurarEspera();
            DevicePolicyManager dpm = (DevicePolicyManager) getSystemService(Context.DEVICE_POLICY_SERVICE);
            dpm.lockNow();
        }
    }

    @SuppressWarnings("deprecation")
    private void acender() {
        apagado = false;
        definirBrilho(WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE);
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && !pm.isInteractive()) {
            PowerManager.WakeLock acordar = pm.newWakeLock(
                    PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE,
                    "dashboardmobile:acordar");
            acordar.acquire(5000);
        }
        libertarEspera();
        esconderBarras();
    }

    private void segurarEspera() {
        if (esperaLock == null) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            esperaLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "dashboardmobile:espera");
        }
        if (!esperaLock.isHeld()) esperaLock.acquire(12 * 60 * 60 * 1000L);
    }

    private void libertarEspera() {
        if (esperaLock != null && esperaLock.isHeld()) esperaLock.release();
    }

    /** Funções que a página pode chamar através de window.DashApp */
    private class Ponte {
        @JavascriptInterface
        public void turnScreenOff() {
            handler.post(MainActivity.this::apagar);
        }

        @JavascriptInterface
        public void turnScreenOn() {
            handler.post(MainActivity.this::acender);
        }

        @JavascriptInterface
        public boolean ecraApagado() {
            return apagado;
        }

        @JavascriptInterface
        public void abrirDefinicoes() {
            handler.post(() -> MainActivity.this.abrirDefinicoes(false));
        }
    }
}
