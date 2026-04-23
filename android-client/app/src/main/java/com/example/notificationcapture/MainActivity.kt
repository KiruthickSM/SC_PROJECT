package com.example.notificationcapture

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import com.example.notificationcapture.databinding.ActivityMainBinding
import com.onesignal.OneSignal
import org.json.JSONObject

class MainActivity : AppCompatActivity() {
    private lateinit var binding: ActivityMainBinding

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        setSupportActionBar(binding.topBar)
        configureWebView()
        requestNotificationPermissionIfNeeded()
        handleIntent(intent, isInitialLoad = true)

        binding.reloadButton.setOnClickListener {
            binding.webView.reload()
        }

        onBackPressedDispatcher.addCallback(this) {
            if (binding.webView.canGoBack()) {
                binding.webView.goBack()
            } else {
                finish()
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntent(intent, isInitialLoad = false)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(binding.webView, true)

        binding.webView.apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.loadsImagesAutomatically = true
            settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            addJavascriptInterface(AndroidBridge(), "AndroidBridge")
            webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                    binding.progressBar.progress = newProgress
                    binding.progressBar.visibility = if (newProgress >= 100) View.GONE else View.VISIBLE
                }
            }
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    val url = request?.url?.toString().orEmpty()
                    return if (shouldOpenExternally(url)) {
                        openExternalUrl(url)
                        true
                    } else {
                        false
                    }
                }
            }
        }
    }

    private fun handleIntent(intent: Intent?, isInitialLoad: Boolean) {
        val nextPath = intent?.getStringExtra(EXTRA_PATH)?.takeIf { it.isNotBlank() } ?: DEFAULT_PATH
        if (isInitialLoad) {
            loadPath(nextPath)
        } else {
            loadPath(nextPath)
        }
    }

    private fun loadPath(path: String) {
        val normalizedPath = if (path.startsWith("http")) {
            path
        } else {
            "${BuildConfig.WEB_APP_URL.removeSuffix("/")}/${path.removePrefix("/")}"
        }
        binding.webView.loadUrl(normalizedPath)
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }

        if (BuildConfig.ONESIGNAL_APP_ID.isNotBlank()) {
            OneSignal.Notifications.requestPermission(false)
        }
    }

    private fun shouldOpenExternally(url: String): Boolean {
        if (url.isBlank()) return false
        return !(url.startsWith(BuildConfig.WEB_APP_URL) || url.startsWith("about:blank"))
    }

    private fun openExternalUrl(url: String) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: ActivityNotFoundException) {
        }
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun setUserContext(rawJson: String) {
            try {
                val payload = JSONObject(rawJson)
                val userId = payload.optString("userId").trim()
                if (userId.isBlank() || BuildConfig.ONESIGNAL_APP_ID.isBlank()) return

                val role = payload.optString("role", "user")
                val preferences = payload.optJSONObject("notificationPreferences")
                val emailOn = preferences?.optBoolean("emailAlertsEnabled", true) ?: true
                val pushOn = preferences?.optBoolean("pushNotificationsEnabled", true) ?: true

                runOnUiThread {
                    OneSignal.login(userId)
                    OneSignal.User.addTags(
                        mapOf(
                            "role" to role,
                            "email_on" to emailOn.toString(),
                            "push_on" to pushOn.toString(),
                        )
                    )
                }
            } catch (_: Exception) {
            }
        }

        @JavascriptInterface
        fun clearUserContext() {
            if (BuildConfig.ONESIGNAL_APP_ID.isBlank()) return

            runOnUiThread {
                OneSignal.logout()
            }
        }

        @JavascriptInterface
        fun openPath(path: String) {
            runOnUiThread {
                loadPath(path.ifBlank { DEFAULT_PATH })
            }
        }

        @JavascriptInterface
        fun openExternal(url: String) {
            runOnUiThread {
                openExternalUrl(url)
            }
        }
    }

    companion object {
        const val EXTRA_PATH = "deep_link_path"
        private const val DEFAULT_PATH = "/dashboard"
    }
}
