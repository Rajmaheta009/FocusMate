package com.focusmate.android

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Pure Kotlin Android Activity displayed when a restricted app reaches its
 * configured daily limit. Built without XML layout dependencies so it compiles
 * seamlessly with Expo Continuous Native Generation.
 */
class BlockingActivity : Activity() {
  companion object {
    const val EXTRA_PACKAGE_NAME = "extra_package_name"
    const val EXTRA_APP_NAME = "extra_app_name"
    const val EXTRA_USED_MINUTES = "extra_used_minutes"
    const val EXTRA_LIMIT_MINUTES = "extra_limit_minutes"
    const val EXTRA_RESET_TIME = "extra_reset_time"
  }

  private var blockedPackage: String = ""
  private var blockedAppName: String = ""
  private var usedMinutes: Int = 0
  private var limitMinutes: Int = 0

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      resources.displayMetrics
    ).toInt()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    window.statusBarColor = Color.parseColor("#10131C")
    window.navigationBarColor = Color.parseColor("#10131C")

    readExtras(intent)
    setContentView(buildUi(intent.getStringExtra(EXTRA_RESET_TIME) ?: FocusMatePrefs.getNextResetTimeLabel(this)))
  }

  override fun onNewIntent(intent: Intent?) {
    super.onNewIntent(intent)
    if (intent != null) {
      readExtras(intent)
      setContentView(buildUi(intent.getStringExtra(EXTRA_RESET_TIME) ?: FocusMatePrefs.getNextResetTimeLabel(this)))
    }
  }

  private fun readExtras(intent: Intent) {
    blockedPackage = intent.getStringExtra(EXTRA_PACKAGE_NAME) ?: ""
    blockedAppName = intent.getStringExtra(EXTRA_APP_NAME) ?: blockedPackage
    usedMinutes = intent.getIntExtra(EXTRA_USED_MINUTES, 0)
    limitMinutes = intent.getIntExtra(EXTRA_LIMIT_MINUTES, 0)
  }

  private fun buildUi(resetTimeLabel: String): View {
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#10131C"))
      setPadding(dp(24), dp(40), dp(24), dp(36))
    }

    val card = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(dp(24), dp(32), dp(24), dp(28))
      background = GradientDrawable().apply {
        setColor(Color.parseColor("#202637"))
        cornerRadius = dp(24).toFloat()
        setStroke(dp(1), Color.parseColor("#323B54"))
      }
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      )
    }

    val badge = TextView(this).apply {
      text = "DAILY LIMIT REACHED"
      setTextColor(Color.parseColor("#FF5C70"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      letterSpacing = 0.1f
      setPadding(dp(14), dp(6), dp(14), dp(6))
      background = GradientDrawable().apply {
        setColor(Color.parseColor("#2EFF5C70"))
        cornerRadius = dp(100).toFloat()
      }
    }

    val title = TextView(this).apply {
      text = blockedAppName
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 28f)
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      gravity = Gravity.CENTER
      setPadding(0, dp(20), 0, dp(8))
    }

    val subtitle = TextView(this).apply {
      text = "You have reached your configured daily limit for this app. Take a breather and refocus."
      setTextColor(Color.parseColor("#9299AA"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
      gravity = Gravity.CENTER
      setLineSpacing(dp(4).toFloat(), 1f)
      setPadding(dp(6), 0, dp(6), dp(24))
    }

    val statsRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      setPadding(dp(16), dp(14), dp(16), dp(14))
      background = GradientDrawable().apply {
        setColor(Color.parseColor("#171C2A"))
        cornerRadius = dp(16).toFloat()
      }
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(24)
      }
    }

    statsRow.addView(buildStatColumn("USED TODAY", "${usedMinutes}m", "#FF5C70"))
    statsRow.addView(buildStatColumn("DAILY LIMIT", "${limitMinutes}m", "#FFFFFF"))
    statsRow.addView(buildStatColumn("RESETS AT", resetTimeLabel, "#8075FF"))

    val homeButton = Button(this).apply {
      text = "Return to Home Screen"
      isAllCaps = false
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      background = GradientDrawable().apply {
        setColor(Color.parseColor("#8075FF"))
        cornerRadius = dp(14).toFloat()
      }
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(52)
      ).apply {
        bottomMargin = dp(12)
      }
      setOnClickListener { goHome() }
    }

    val overrideButton = Button(this).apply {
      text = "Emergency Override (5 min)"
      isAllCaps = false
      setTextColor(Color.parseColor("#FFB547"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      background = GradientDrawable().apply {
        setColor(Color.parseColor("#1AFFB547"))
        cornerRadius = dp(14).toFloat()
        setStroke(dp(1), Color.parseColor("#55FFB547"))
      }
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(48)
      ).apply {
        bottomMargin = dp(12)
      }
      setOnClickListener { grantEmergencyOverride() }
    }

    val openFocusMateBtn = Button(this).apply {
      text = "Open FocusMate Dashboard"
      isAllCaps = false
      setTextColor(Color.parseColor("#9299AA"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      background = null
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(42)
      )
      setOnClickListener { openFocusMate() }
    }

    val disclaimer = TextView(this).apply {
      text = "Protected locally by FocusMate · No activity data leaves your phone."
      setTextColor(Color.parseColor("#6B7387"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      gravity = Gravity.CENTER
      setPadding(0, dp(20), 0, 0)
    }

    card.addView(badge)
    card.addView(title)
    card.addView(subtitle)
    card.addView(statsRow)
    card.addView(homeButton)
    card.addView(overrideButton)
    card.addView(openFocusMateBtn)
    root.addView(card)
    root.addView(disclaimer)
    return root
  }

  private fun buildStatColumn(label: String, value: String, valueColor: String): View {
    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
      addView(TextView(context).apply {
        text = label
        setTextColor(Color.parseColor("#7D859B"))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        gravity = Gravity.CENTER
      })
      addView(TextView(context).apply {
        text = value
        setTextColor(Color.parseColor(valueColor))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        gravity = Gravity.CENTER
        setPadding(0, dp(4), 0, 0)
      })
    }
  }

  private fun grantEmergencyOverride() {
    if (blockedPackage.isNotEmpty()) {
      FocusMatePrefs.setTemporaryOverride(this, blockedPackage, 5)
      FocusMatePrefs.appendPendingViolation(
        context = this,
        packageName = blockedPackage,
        appName = blockedAppName,
        usedMinutes = usedMinutes,
        limitMinutes = limitMinutes,
        action = "override_5m"
      )
      // Relaunch the app for the temporary 5-minute emergency window
      try {
        val launchIntent = packageManager.getLaunchIntentForPackage(blockedPackage)
        if (launchIntent != null) {
          launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          startActivity(launchIntent)
        }
      } catch (_: Exception) {
      }
    }
    finish()
  }

  private fun goHome() {
    val homeIntent = Intent(Intent.ACTION_MAIN).apply {
      addCategory(Intent.CATEGORY_HOME)
      flags = Intent.FLAG_ACTIVITY_NEW_TASK
    }
    startActivity(homeIntent)
    finish()
  }

  private fun openFocusMate() {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
    if (launchIntent != null) {
      launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      startActivity(launchIntent)
    }
    finish()
  }

  @Suppress("DEPRECATION")
  override fun onBackPressed() {
    // Route back to home so pressing back doesn't immediately bounce back into the blocked app
    goHome()
  }
}
