package dg.enforcement

import android.app.Activity
import android.os.Bundle

/** Minimal gate activity opened by the accessibility service. */
class MainGateActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(android.R.layout.list_content)
        setTitle("Digital Guardian")
    }
}