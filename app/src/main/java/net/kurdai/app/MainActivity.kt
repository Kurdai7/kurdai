package net.kurdai.app

import android.os.Bundle
import android.content.Intent
import android.net.Uri
import android.content.ContentValues
import android.provider.MediaStore
import android.os.Build
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.graphics.BitmapFactory
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

private val Forest = Color(0xFF103B2D)
private val ForestLight = Color(0xFF1D5943)
private val Gold = Color(0xFFE2BD54)
private val Canvas = Color(0xFFF5F7F2)
private val Ink = Color(0xFF18251F)
private val Muted = Color(0xFF69766F)
private val http = OkHttpClient.Builder()
    .connectTimeout(20, TimeUnit.SECONDS)
    .readTimeout(120, TimeUnit.SECONDS)
    .build()

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(16, 59, 45)
        window.navigationBarColor = android.graphics.Color.rgb(16, 59, 45)
        val prefs = getSharedPreferences("kurdai_session", MODE_PRIVATE)
        setContent {
            MaterialTheme(colorScheme = lightColorScheme(
                primary = Forest, secondary = Gold, background = Canvas,
                surface = Color.White, onBackground = Ink, onSurface = Ink
            )) {
                KurdAIApp(
                    initialToken = prefs.getString("token", null),
                    saveToken = { prefs.edit().putString("token", it).apply() },
                    clearToken = { prefs.edit().remove("token").apply() }
                )
            }
        }
    }
}

private suspend fun apiBytes(path: String, token: String): ByteArray = withContext(Dispatchers.IO) {
    val request = Request.Builder().url("https://kurdai.net$path").header("Authorization", "Bearer $token").build()
    val response = http.newCall(request).execute()
    if (!response.isSuccessful) throw IOException("داگرتنی ڤیدیۆ سەرکەوتوو نەبوو (${response.code}).")
    response.body?.bytes() ?: throw IOException("فایلی ڤیدیۆ بەتاڵە.")
}

private suspend fun api(path: String, body: JSONObject? = null, token: String? = null): JSONObject =
    withContext(Dispatchers.IO) {
        val builder = Request.Builder().url("https://kurdai.net$path").header("Accept", "application/json")
        if (token != null) builder.header("Authorization", "Bearer $token")
        if (body != null) builder.post(body.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
        val response = http.newCall(builder.build()).execute()
        val text = response.body?.string().orEmpty()
        val data = try { JSONObject(text) } catch (_: Exception) { JSONObject() }
        if (!response.isSuccessful) throw IOException(data.optString("error", "داواکاری سەرکەوتوو نەبوو."))
        data
    }

@Composable
private fun KurdAIApp(initialToken: String?, saveToken: (String) -> Unit, clearToken: () -> Unit) {
    var token by remember { mutableStateOf(initialToken) }
    var page by remember { mutableStateOf("home") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var account by remember { mutableStateOf("هەژمارەکەت") }
    var accountMessage by remember { mutableStateOf("") }
    var registerMode by remember { mutableStateOf(false) }
    var chatMode by remember { mutableStateOf("chat") }
    var chatLanguage by remember { mutableStateOf("auto") }
    var targetLanguage by remember { mutableStateOf("sorani") }
    val chatMessages = remember { mutableStateListOf<Pair<String, String>>() }
    val context = androidx.compose.ui.platform.LocalContext.current
    val localPrefs = remember { context.getSharedPreferences("kurdai_local", android.content.Context.MODE_PRIVATE) }
    val chatSessions = remember { mutableStateListOf<JSONObject>() }
    var showChatHistory by remember { mutableStateOf(false) }
    var activeChatTitle by remember { mutableStateOf("") }
    var pageBeforeSettings by remember { mutableStateOf("home") }
    var appLanguage by remember { mutableStateOf("ku") }
    var settingsNotice by remember { mutableStateOf("") }
    fun tr(ku: String, en: String): String = if (appLanguage == "en") en else ku
    LaunchedEffect(Unit) {
        appLanguage = localPrefs.getString("app_language", "ku") ?: "ku"
        try {
            val saved = org.json.JSONArray(localPrefs.getString("chat_sessions", "[]"))
            for (i in 0 until saved.length()) chatSessions.add(saved.getJSONObject(i))
        } catch (_: Exception) { }
    }
    var imageQuotaStatus by remember { mutableStateOf("پشکنینی بەردەستبوونی وێنە...") }
    var imageEnabled by remember { mutableStateOf(false) }
    var imageRemaining by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var chatInput by remember { mutableStateOf("") }
    var chatAnswer by remember { mutableStateOf("") }
    var imagePrompt by remember { mutableStateOf("") }
    var videoPrompt by remember { mutableStateOf("") }
    var videoStatus by remember { mutableStateOf("بۆ زانینی دۆخی ستۆدیۆ، دوگمەی پشکنین دابگرە.") }
    var videoConfigured by remember { mutableStateOf<Boolean?>(null) }
    var videoAccountAllowed by remember { mutableStateOf(false) }
    var videoIsAdmin by remember { mutableStateOf(false) }
    var videoIdentity by remember { mutableStateOf("") }
    var videoDialogue by remember { mutableStateOf("") }
    var videoLanguage by remember { mutableStateOf("sorani") }
    var videoDuration by remember { mutableIntStateOf(10) }
    var videoAspect by remember { mutableStateOf("16:9") }
    var videoReference by remember { mutableStateOf<String?>(null) }
    var videoReferenceName by remember { mutableStateOf("") }
    var videoQuote by remember { mutableStateOf<JSONObject?>(null) }
    var videoQuoteStatus by remember { mutableStateOf("") }
    var videoApproved by remember { mutableStateOf(false) }
    var videoJobId by remember { mutableStateOf("") }
    var videoJobStatus by remember { mutableStateOf("") }
    var adminOverview by remember { mutableStateOf<JSONObject?>(null) }
    var generatedImage by remember { mutableStateOf<android.graphics.Bitmap?>(null) }
    var notice by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val referencePicker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri != null) scope.launch {
            busy = true
            try {
                val mime = context.contentResolver.getType(uri) ?: ""
                if (mime !in listOf("image/png", "image/jpeg")) throw IOException("تەنها وێنەی PNG یان JPEG قبوڵە.")
                val bytes = withContext(Dispatchers.IO) { context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: throw IOException("نەتوانرا وێنەکە بخوێندرێتەوە.") }
                if (bytes.size > 4 * 1024 * 1024) throw IOException("قەبارەی وێنە نابێت لە 4MB زیاتر بێت.")
                val encoded = Base64.encodeToString(bytes, Base64.NO_WRAP)
                videoReference = "data:$mime;base64,$encoded"
                videoReferenceName = uri.lastPathSegment ?: "Reference image"
                videoQuote = null; videoApproved = false; videoQuoteStatus = "وێنەی ڕەفەرەنس ئامادەیە."
            } catch (e: Exception) { videoQuoteStatus = e.message ?: "هەڵە لە خوێندنەوەی وێنە." }
            busy = false
        }
    }

    LaunchedEffect(token) {
        if (token != null) {
            try {
                val me = api("/api/me", token = token)
                try { videoIsAdmin = api("/api/video-capabilities", token = token).optBoolean("isAdmin", false) } catch (_: Exception) { videoIsAdmin = false }
                account = me.optString("email").ifBlank { "هەژماری KurdAI" } +
                    " · کرێدیتی ئەمڕۆ: " + me.optInt("dailyCredits")
                val quota = api("/api/image", token = token)
                imageEnabled = quota.optBoolean("enabled", false)
                imageRemaining = quota.optInt("remaining", 0)
                imageQuotaStatus = if (imageEnabled) "٢ وێنەی بەخۆڕایی بۆ هەر ٥ کاتژمێر. ماوە: $imageRemaining" else "دروستکردنی وێنە لە سێرڤەرەوە هێشتا چالاک نەکراوە."
            } catch (e: Exception) { account = e.message ?: "هەژمار بەردەست نییە"; imageEnabled = false; imageQuotaStatus = e.message ?: "نەتوانرا دۆخی وێنە بپشکنرێت." }
        } else { account = "بۆ چوونەژوورەوە کرتە لێرە بکە"; imageEnabled = false; imageQuotaStatus = "بۆ بینینی کرێدیتی وێنە بچۆ ژوورەوە."; videoIsAdmin = false; adminOverview = null }
    }

    CompositionLocalProvider(LocalLayoutDirection provides if (appLanguage == "en") LayoutDirection.Ltr else LayoutDirection.Rtl) {
    Scaffold(
        containerColor = Canvas,
        topBar = {
            Row(
                Modifier.fillMaxWidth().background(Forest).padding(horizontal = 18.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Image(
                    painter = androidx.compose.ui.res.painterResource(id = R.drawable.ic_kurdai),
                    contentDescription = "KurdAI logo",
                    modifier = Modifier.size(48.dp).clip(RoundedCornerShape(13.dp))
                )
                Spacer(Modifier.width(11.dp))
                Column(Modifier.weight(1f)) {
                    Text("KurdAI", color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                    Text(tr("داهێنان بە زمانی کوردی", "Create in Kurdish"), color = Color.White.copy(alpha = .78f), fontSize = 11.sp)
                }
                IconButton(onClick = { page = "settings" }) {
                    Icon(Icons.Default.Settings, contentDescription = "Settings", tint = Color.White, modifier = Modifier.size(24.dp))
                }
                if (videoIsAdmin) IconButton(onClick = { page = "admin" }) { Icon(Icons.Default.AdminPanelSettings, contentDescription = "Admin", tint = Gold, modifier = Modifier.size(25.dp)) }
                IconButton(onClick = { page = "account" }) {
                    Icon(Icons.Default.AccountCircle, contentDescription = tr("هەژمار", "Account"), tint = Color.White, modifier = Modifier.size(27.dp))
                }
            }
        },
        bottomBar = {
            NavigationBar(containerColor = Color.White, tonalElevation = 8.dp) {
                NavigationBarItem(selected = page == "home", onClick = { page = "home" }, icon = { Icon(Icons.Default.Home, null) }, label = { Text(tr("سەرەتا", "Home")) })
                NavigationBarItem(selected = page == "chat", onClick = { page = "chat" }, icon = { Icon(Icons.Filled.Chat, null) }, label = { Text(tr("چات", "Chat")) })
                NavigationBarItem(selected = page == "image", onClick = { page = "image" }, icon = { Icon(Icons.Default.AutoAwesome, null) }, label = { Text(tr("وێنە", "Images")) })
                NavigationBarItem(selected = page == "account", onClick = { page = "account" }, icon = { Icon(Icons.Default.Person, null) }, label = { Text(tr("هەژمار", "Account")) })
            }
        }
    ) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            when (page) {
                "admin" -> {
                    SectionTitle(tr("داشبۆردی ئەدمین", "Admin Dashboard"), tr("بەشی تایبەتی بەڕێوەبردنی KurdAI", "KurdAI administration workspace"))
                    LaunchedEffect(token, page) {
                        if (page == "admin" && token != null) {
                            try { adminOverview = api("/api/admin/overview", token = token) }
                            catch (e: Exception) { notice = e.message ?: "دەستگەیشتنی ئەدمین پشتڕاست نەکرایەوە." }
                        }
                    }
                    adminOverview?.let { data ->
                        val users = data.optJSONObject("users") ?: JSONObject()
                        val videos = data.optJSONObject("video") ?: JSONObject()
                        val billing = data.optJSONObject("billing") ?: JSONObject()
                        Surface(color = Forest, shape = RoundedCornerShape(18.dp)) {
                            Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text("KurdAI ADMIN", color = Gold, fontWeight = FontWeight.Bold)
                                Text(tr("هەژمارەکان: ${users.optInt("total")} · پشتڕاستکراو: ${users.optInt("verified")}", "Accounts: ${users.optInt("total")} · verified: ${users.optInt("verified")}"), color = Color.White)
                                Text(tr("داواکاریی ڤیدیۆ: ${videos.optInt("total")} · ئامادە: ${videos.optInt("ready")} · سەرنەکەوتوو: ${videos.optInt("failed")}", "Video jobs: ${videos.optInt("total")} · ready: ${videos.optInt("ready")} · failed: ${videos.optInt("failed")}"), color = Color.White)
                                Text(tr("داواکاریی پارەدان: ${billing.optInt("orders")} · پارەی وەرگیراو: €${"%.2f".format(billing.optDouble("revenueCents") / 100.0)}", "Payment orders: ${billing.optInt("orders")} · received: €${"%.2f".format(billing.optDouble("revenueCents") / 100.0)}"), color = Color.White)
                            }
                        }
                    }
                    Text(tr("نرخی ئەدمین لە ستۆدیۆی ئەدمین جیاوازە؛ کرێدیتی کڕیار کەم ناکرێتەوە. سنووری مانگانەی سێرڤەر بەپێی ڕێکخستنەکانی ئەدمینە.", "Admin studio pricing is separate; customer credits are not deducted. The server enforces the admin monthly limit."), color = Muted, fontSize = 12.sp)
                    Button(onClick = { page = "adminVideo" }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.Movie, null); Spacer(Modifier.width(8.dp)); Text(tr("کردنەوەی ستۆدیۆی تایبەتی ڤیدیۆ", "Open admin video studio")) }
                    OutlinedButton(onClick = { scope.launch { try { adminOverview = api("/api/admin/overview", token = token) } catch (e: Exception) { notice = e.message ?: "نوێکردنەوە سەرکەوتوو نەبوو." } } }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.Refresh, null); Text(tr("نوێکردنەوەی داشبۆرد", "Refresh dashboard")) }
                    if (notice.isNotBlank()) Text(notice, color = Muted, fontSize = 12.sp)
                }
                "adminVideo" -> {
                    SectionTitle(tr("ستۆدیۆی تایبەتی ڤیدیۆی ئەدمین", "Admin Video Studio"), tr("P-Video 2 · 704p · دروستکردنی ٤ تا ٧٠ چرکە", "P-Video 2 · 704p · 4–70 second video generation"))
                    Surface(color = Forest, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text("ADMIN VIDEO WORKSPACE", color = Gold, fontWeight = FontWeight.Bold)
                            Text(tr("نرخی ئەدمین: ٠ کرێدیتی کڕیار. سنووری مانگانەی ئەدمین لە سێرڤەرەوە جێبەجێ دەکرێت (بنەڕەت: €10).", "Admin price: 0 customer credits. The server enforces the admin monthly limit (default: €10)."), color = Color.White, fontSize = 12.sp)
                            Text(tr("هیچ دروستکردنێک تا quote، ڕەزامەندی و پشتڕاستکردنەوەی سێرڤەر دەست پێ ناکات.", "Generation starts only after a quote, approval, and server verification."), color = Color.White.copy(alpha=.8f), fontSize = 11.sp)
                        }
                    }
                    Surface(color = Color.White, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(11.dp)) {
                            OutlinedTextField(videoPrompt, { videoPrompt = it; videoQuote = null; videoApproved = false }, label = { Text(tr("چیرۆک و کردارەکانی ڤیدیۆ", "Video story and action")) }, modifier = Modifier.fillMaxWidth(), minLines = 5)
                            OutlinedTextField(videoIdentity, { videoIdentity = it; videoQuote = null; videoApproved = false }, label = { Text(tr("ناسنامەی کارەکتەر، ڕوخسار و جل", "Character identity, appearance and clothing")) }, modifier = Modifier.fillMaxWidth(), minLines = 2)
                            OutlinedTextField(videoDialogue, { videoDialogue = it; videoQuote = null; videoApproved = false }, label = { Text(tr("دیالۆگی ڕاستەوخۆ (ناو: قسە)", "Spoken dialogue (name: line)")) }, modifier = Modifier.fillMaxWidth(), minLines = 2)
                            Text(tr("زمانی دەنگ", "Dialogue language"), fontWeight = FontWeight.Bold, color = Forest)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = videoLanguage == "sorani", onClick = { videoLanguage = "sorani"; videoQuote = null; videoApproved = false }, label = { Text(tr("کوردی سۆرانی", "Sorani Kurdish")) })
                                FilterChip(selected = videoLanguage == "badini", onClick = { videoLanguage = "badini"; videoQuote = null; videoApproved = false }, label = { Text(tr("کوردی بادینی", "Badini Kurdish")) })
                            }
                            Text(tr("ماوە: $videoDuration چرکە", "Duration: $videoDuration seconds"), color = Forest, fontWeight = FontWeight.Bold)
                            Slider(value = videoDuration.toFloat(), onValueChange = { videoDuration = it.toInt().coerceIn(3,70); videoQuote=null; videoApproved=false }, valueRange = 4f..70f, steps = 65)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = videoAspect == "16:9", onClick = { videoAspect = "16:9"; videoQuote=null; videoApproved=false }, label = { Text(tr("16:9 ئاسۆیی", "16:9 Landscape")) })
                                FilterChip(selected = videoAspect == "9:16", onClick = { videoAspect = "9:16"; videoQuote=null; videoApproved=false }, label = { Text(tr("9:16 ستوونی", "9:16 Portrait")) })
                            }
                            OutlinedButton(onClick = { referencePicker.launch("image/*") }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.AddPhotoAlternate, null); Spacer(Modifier.width(8.dp)); Text(if (videoReference == null) tr("زیادکردنی وێنەی ڕەفەرەنس", "Add reference image") else tr("گۆڕینی وێنەی ڕەفەرەنس", "Change reference image")) }
                            if (videoReference != null) Row(verticalAlignment = Alignment.CenterVertically) { Icon(Icons.Default.CheckCircle, null, tint = Forest); Text("وێنەی سەرچاوە ئامادەیە: $videoReferenceName", color = Muted, fontSize = 11.sp); TextButton(onClick = { videoReference=null; videoReferenceName=""; videoQuote=null; videoApproved=false }) { Text(tr("لابردن", "Remove")) } }
                            Button(onClick = {
                                scope.launch {
                                    busy = true; videoQuote = null; videoApproved = false; videoQuoteStatus = "نرخ و ئامادەبوونی سێرڤەر هەژمار دەکرێت..."
                                    try {
                                        if (token == null || !videoIsAdmin) throw IOException("تەنها ئەدمینی پشتڕاستکراو دەتوانێت ئەم ستۆدیۆیە بەکاربهێنێت.")
                                        if (videoPrompt.isBlank()) throw IOException("چیرۆکی ڤیدیۆ بنووسە.")
                                        val body = JSONObject().put("model", "p-video-2").put("mode", "new").put("prompt", videoPrompt.trim()).put("identity", videoIdentity.trim()).put("dialogueText", videoDialogue.trim()).put("language", videoLanguage).put("duration", videoDuration).put("resolution", "704p").put("aspectRatio", videoAspect)
                                        if (videoReference != null) body.put("image", videoReference)
                                        val q = api("/api/admin/video/quote", body, token)
                                        videoQuote = q
                                        videoQuoteStatus = if (q.optBoolean("canStart", false)) "نرخ هەژمار کرا؛ پێداچوونەوەی خەرجی و ڕەزامەندی پێویستە." else "ئەم داواکارییە هێشتا بۆ دروستکردنی پارەدار ئامادە نییە. هیچ ڤیدیۆیەک دروست نەکراوە."
                                    } catch (e: Exception) { videoQuoteStatus = e.message ?: "هەژمارکردنی نرخ سەرکەوتوو نەبوو." }
                                    busy = false
                                }
                            }, enabled = !busy && videoPrompt.isNotBlank() && videoIsAdmin, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.Calculate, null); Spacer(Modifier.width(8.dp)); Text(if (busy) "هەژمارکردن..." else "هەژمارکردنی نرخ و پشکنینی ئامادەبوون") }
                            Text(videoQuoteStatus, color = Muted, fontSize = 12.sp, lineHeight = 18.sp)
                            videoQuote?.let { q ->
                                val blockers = q.optJSONArray("blockedReasons")
                                Surface(color = Color(0xFFF4F7F2), shape = RoundedCornerShape(12.dp)) {
                                    Column(Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                        Text("کۆی خەرجی: ${if (q.isNull("totalEUR")) "هێشتا دیاری نەکراوە" else "€${q.optDouble("totalEUR")}"}", fontWeight = FontWeight.Bold, color = Forest)
                                        Text("خەرجی API: ${if (q.isNull("apiUSD")) "نادیار" else "${q.optDouble("apiUSD")}"} · نرخی کڕیار: ٠ کرێدیت (ئەدمین)", color = Ink, fontSize = 12.sp)
                                        Text("سنووری مانگانەی ئەدمین: €${q.optDouble("adminMonthlyLimitEUR", 10.0)} · ماوە: ${q.optInt("outputSeconds", videoDuration)} چرکە", color = Ink, fontSize = 12.sp)
                                        if (blockers != null) for (i in 0 until blockers.length()) Text("• ${blockers.optString(i)}", color = Color(0xFF8A5A16), fontSize = 11.sp)
                                        Row(verticalAlignment = Alignment.CenterVertically) { Checkbox(checked = videoApproved, onCheckedChange = { videoApproved = it }); Text(tr("من ئەم نرخ و سنوورانەم خوێندەوە و پەسەندم کرد", "I have reviewed and approve this quote and its limits")) }
                                        Button(onClick = {
                                            scope.launch {
                                                busy = true
                                                try {
                                                    val startBody = JSONObject().put("id", q.optString("id")).put("approved", true).put("approvedTotalEUR", q.optDouble("totalEUR"))
                                                    val started = api("/api/admin/video/start", startBody, token)
                                                    videoJobId = started.optString("id")
                                                    videoJobStatus = started.optString("status", "submitted")
                                                    videoQuoteStatus = "داواکاری نێردرا؛ بە هەمان ID دۆخی دەبینین. خۆکار دووبارە نانێردرێت."
                                                } catch (e: Exception) { videoQuoteStatus = e.message ?: "ناردنی داواکاری سەرکەوتوو نەبوو. هەمان quote دووبارە بەکارمەهێنە تا دۆخی داواکاری پشکنرێت." }
                                                busy = false
                                            }
                                        }, enabled = !busy && videoApproved && q.optBoolean("canStart", false) && !q.isNull("totalEUR"), modifier = Modifier.fillMaxWidth()) { Text(tr("پەسەندکردن و دەستپێکردنی ڤیدیۆ", "Approve and start video")) }
                                    }
                                }
                            }
                            if (videoJobId.isNotBlank()) {
                                Text("Job ID: $videoJobId · دۆخ: $videoJobStatus", color = Forest, fontSize = 12.sp)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedButton(onClick = {
                                        scope.launch {
                                            busy = true
                                            try {
                                                val job = api("/api/admin/video/status?id=${Uri.encode(videoJobId)}", token = token)
                                                videoJobStatus = job.optString("status", "unknown")
                                                videoQuoteStatus = "دۆخی ڤیدیۆ: $videoJobStatus · ${job.optString("error", "")}" 
                                                if (videoJobStatus == "ready") {
                                                    val bytes = apiBytes("/api/admin/video/file?id=${Uri.encode(videoJobId)}", token ?: throw IOException("سەرەتا بچۆ ژوورەوە."))
                                                    val values = ContentValues().apply { put(MediaStore.MediaColumns.DISPLAY_NAME, "KurdAI-${videoJobId.take(8)}.mp4"); put(MediaStore.MediaColumns.MIME_TYPE, "video/mp4"); put(MediaStore.MediaColumns.RELATIVE_PATH, "Download") }
                                                    val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: throw IOException("نەتوانرا شوێنی پاشەکەوتکردن دروست بکرێت.")
                                                    context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) } ?: throw IOException("نەتوانرا فایلەکە پاشەکەوت بکرێت.")
                                                    videoQuoteStatus = "ڤیدیۆکە ئامادەیە و لە Downloads پاشەکەوت کرا."
                                                }
                                            } catch (e: Exception) { videoQuoteStatus = e.message ?: "نەتوانرا دۆخی ڤیدیۆ بپشکنرێت." }
                                            busy = false
                                        }
                                    }, enabled = !busy) { Icon(Icons.Default.Refresh, null); Text(tr("نوێکردنەوەی دۆخ", "Refresh status")) }
                                }
                            }
                        }
                    }
                }
                "settings" -> {
                    SectionTitle(tr("ڕێکخستنەکانی KurdAI", "KurdAI Settings"), tr("کۆنترۆڵی ئەپ و زانیارییەکانی خۆت", "Manage app preferences and your data"))
                    Surface(color = Color.White, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            Text(tr("زمانی ئەپ", "App language"), fontWeight = FontWeight.Bold, color = Forest)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = appLanguage == "ku", onClick = { appLanguage = "ku"; localPrefs.edit().putString("app_language", "ku").apply(); settingsNotice = "زمانی ئەپ گۆڕدرا بۆ کوردی سۆرانی." }, label = { Text(tr("کوردی سۆرانی", "Sorani Kurdish")) })
                                FilterChip(selected = appLanguage == "en", onClick = { appLanguage = "en"; localPrefs.edit().putString("app_language", "en").apply(); settingsNotice = "App language changed to English." }, label = { Text("English") })
                            }
                            Divider()
                            Text(tr("هەژمار و پاراستن", "Account and security"), fontWeight = FontWeight.Bold, color = Forest)
                            Text(tr("هەمان هەژماری KurdAI.net بەکاردێت. وشەی نهێنی لە سێرڤەری KurdAI پارێزراوە و لەم ئەپەدا نیشان نادرێت.", "Use the same KurdAI.net account. Your password is protected on KurdAI servers and is never displayed in this app."), color = Muted, fontSize = 12.sp)
                            OutlinedButton(onClick = { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://kurdai.net"))) }, modifier = Modifier.fillMaxWidth()) { Text(tr("کردنەوەی وێبسایتی KurdAI", "Open KurdAI website")) }
                            OutlinedButton(onClick = { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://kurdai.net/chat.html"))) }, modifier = Modifier.fillMaxWidth()) { Text(tr("یارمەتی و چاتی وێبسایت", "Website help and chat")) }
                            Divider()
                            Text(tr("مێژووی چات", "Chat history"), fontWeight = FontWeight.Bold, color = Forest)
                            Text(tr("${chatSessions.size} چات لەسەر ئەم مۆبایلە خەزن کراوە.", "${chatSessions.size} chats are saved on this device."), color = Muted, fontSize = 12.sp)
                            OutlinedButton(onClick = { chatSessions.clear(); chatMessages.clear(); localPrefs.edit().remove("chat_sessions").apply(); settingsNotice = tr("مێژووی چات لەم مۆبایلە سڕایەوە.", "Chat history was deleted from this device.") }, modifier = Modifier.fillMaxWidth()) { Text(tr("سڕینەوەی مێژووی چات", "Clear chat history")) }
                            if (settingsNotice.isNotBlank()) Text(settingsNotice, color = Forest, fontSize = 12.sp)
                            Text("KurdAI Android · 1.1.0", color = Muted, fontSize = 11.sp)
                        }
                    }
                }
                "home" -> {
                    HomeHero(account = account, appLanguage = appLanguage, onAccount = { page = "account" })
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(tr("شوێنی کارەکەت", "Your workspace"), fontSize = 21.sp, fontWeight = FontWeight.Bold, color = Ink)
                            Text(tr("هەموو ئامرازەکانت بە ڕێکخراویی لێرەیە", "Everything you need, clearly organized"), fontSize = 12.sp, color = Muted)
                        }
                        Surface(color = Color(0xFFFFF4D5), shape = RoundedCornerShape(50)) {
                            Text("KURDAI", modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp), color = Forest, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    HomeToolRow(
                        title = tr("چاتی زیرەک", "AI Chat"),
                        subtitle = tr("پرسیار بکە، وەربگێڕە و گفتوگۆ بکە", "Ask, translate and have a conversation"),
                        icon = Icons.Filled.Chat,
                        accent = Color(0xFFE7F1EB),
                        onClick = { page = "chat" }
                    )
                    HomeToolRow(
                        title = tr("دروستکردنی وێنە", "Image creation"),
                        subtitle = tr("بیرۆکەکەت بکە بە وێنە", "Turn your idea into an image"),
                        icon = Icons.Default.AutoAwesome,
                        accent = Color(0xFFFFF3D8),
                        onClick = { page = "image" }
                    )
                    HomeToolRow(
                        title = tr("ستۆدیۆی ڤیدیۆ", "Video studio"),
                        subtitle = tr("دۆخی خزمەتەکە ببینە و بیرۆکەکەت ئامادە بکە", "Check availability and prepare your idea"),
                        icon = Icons.Default.Movie,
                        accent = Color(0xFFE9EFFA),
                        onClick = { page = "video" }
                    )
                    HomeToolRow(
                        title = tr("هەژمار و کرێدیت", "Account & credits"),
                        subtitle = tr("هەژمار، چوونەژوورەوە و زانیارییەکان", "Sign in and manage your account"),
                        icon = Icons.Default.AccountBalanceWallet,
                        accent = Color(0xFFF3EAF5),
                        onClick = { page = "account" }
                    )
                    if (notice.isNotBlank()) {
                        Surface(color = Color(0xFFFFF5DD), shape = RoundedCornerShape(14.dp)) {
                            Text(notice, modifier = Modifier.padding(14.dp), color = Ink, fontSize = 13.sp)
                        }
                    }
                    Surface(color = Forest, shape = RoundedCornerShape(18.dp)) {
                        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Lightbulb, null, tint = Gold, modifier = Modifier.size(26.dp))
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(tr("بیرۆکەکەت لێرە دەست پێ دەکات", "Your next idea starts here"), fontWeight = FontWeight.Bold, color = Color.White)
                                Text(tr("ئامرازێک هەڵبژێرە و دەست بە کار بکە.", "Choose a tool and get started."), fontSize = 12.sp, color = Color.White.copy(alpha = .78f))
                            }
                        }
                    }
                }
                "account" -> {
                    SectionTitle(tr("هەژماری KurdAI", "KurdAI Account"), tr("بە هەمان هەژماری KurdAI.net بەکاربهێنە", "Use your existing KurdAI.net account"))
                    OutlinedButton(onClick = { page = "settings" }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.Settings, null); Spacer(Modifier.width(8.dp)); Text(tr("ڕێکخستنەکان", "Settings")) }
                    Surface(color = Color.White, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Person, null, tint = Forest, modifier = Modifier.size(30.dp))
                                Spacer(Modifier.width(10.dp))
                                Column {
                                    Text(if (token == null) tr("بەخێربێیت", "Welcome") else tr("هەژمارەکەت چالاکە", "Your account is active"), fontWeight = FontWeight.Bold)
                                    Text(account, color = Muted, fontSize = 12.sp)
                                }
                            }
                            if (token == null) {
                                OutlinedTextField(email, { email = it }, label = { Text(tr("ئیمەیڵ", "Email")) }, modifier = Modifier.fillMaxWidth(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), singleLine = true, shape = RoundedCornerShape(13.dp))
                                OutlinedTextField(password, { password = it }, label = { Text(if (registerMode) tr("وشەی نهێنی (لانیکەم ١٢ پیت)", "Password (at least 12 characters)") else tr("وشەی نهێنی", "Password")) }, modifier = Modifier.fillMaxWidth(), visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), singleLine = true, shape = RoundedCornerShape(13.dp))
                                Button(
                                    onClick = {
                                        scope.launch {
                                            busy = true; accountMessage = ""
                                            try {
                                                if (registerMode) {
                                                    val result = api("/api/register", JSONObject().put("email", email.trim()).put("password", password))
                                                    accountMessage = result.optString("message", "ئیمەیڵەکەت بپشکنە و لینکی پشتڕاستکردنەوە بکەرەوە.")
                                                    registerMode = false
                                                } else {
                                                    val data = api("/api/login", JSONObject().put("email", email.trim()).put("password", password))
                                                    val newToken = data.optString("token")
                                                    if (newToken.isBlank()) throw IOException("توکنی چوونەژوورەوە وەرنەگیرا.")
                                                    token = newToken; saveToken(newToken); password = ""; accountMessage = "بە سەرکەوتوویی چوویتەژوورەوە."
                                                }
                                            } catch (e: Exception) { accountMessage = e.message ?: "هەڵەیەک ڕوویدا." }
                                            busy = false
                                        }
                                    }, enabled = !busy && email.isNotBlank() && password.isNotBlank() && (!registerMode || password.length >= 12),
                                    modifier = Modifier.fillMaxWidth().height(52.dp), shape = RoundedCornerShape(14.dp)
                                ) { Text(if (busy) tr("چاوەڕێ بکە...", "Please wait...") else if (registerMode) tr("دروستکردنی هەژمار", "Create account") else tr("چوونەژوورەوە", "Sign in")) }
                                TextButton(onClick = { registerMode = !registerMode; accountMessage = "" }) {
                                    Text(if (registerMode) tr("هەژماری هەیە؟ بچۆ ژوورەوە", "Already have an account? Sign in") else tr("هەژمارت نییە؟ هەژمار دروست بکە", "New to KurdAI? Create an account"))
                                }
                                Text(tr("هەژماری نوێ پێویستی بە پشتڕاستکردنەوەی ئیمەیڵ هەیە. ئەگەر هەژمارت پێشتر لە وێبسایت دروست کردووە، تەنها بچۆ ژوورەوە.", "New accounts require email verification. If you already created an account on the website, simply sign in."), fontSize = 12.sp, color = Muted)
                            } else {
                                Text(tr("دۆخی وێنە: $imageQuotaStatus", "Image status: $imageQuotaStatus"), color = Muted, fontSize = 12.sp)
                                OutlinedButton(onClick = {
                                    val old = token
                                    token = null; clearToken(); account = "چوویتە دەرەوە"
                                    scope.launch { try { api("/api/logout", JSONObject(), old) } catch (_: Exception) {} }
                                }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp)) { Text(tr("دەرچوون", "Sign out")) }
                            }
                            if (accountMessage.isNotBlank()) Text(accountMessage, color = Forest, fontSize = 13.sp)
                        }
                    }
                }
                "chat" -> {
                    SectionTitle("چاتی KurdAI", "چات و وەرگێڕان وەک وێبسایت")
                    Surface(color = Color.White, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = chatMode == "chat", onClick = { chatMode = "chat" }, label = { Text(tr("چات", "Chat")) })
                                FilterChip(selected = chatMode == "translate", onClick = { chatMode = "translate" }, label = { Text(tr("وەرگێڕان", "Translate")) })
                                Spacer(Modifier.weight(1f))
                                TextButton(onClick = { chatMessages.clear(); chatAnswer = ""; chatInput = ""; activeChatTitle = "" }) { Text(tr("چاتی نوێ", "New chat")) }
                TextButton(onClick = { showChatHistory = true }) { Text(tr("مێژوو (${chatSessions.size})", "History (${chatSessions.size})")) }
                            }
                            var langExpanded by remember { mutableStateOf(false) }
                            Box {
                                OutlinedButton(onClick = { langExpanded = true }, modifier = Modifier.fillMaxWidth()) {
                                    Text(tr("زمانی وەڵام: ", "Reply language: ") + when(chatLanguage) { "sorani" -> tr("سۆرانی", "Sorani"); "badini" -> tr("بادینی", "Badini"); "english" -> tr("ئینگلیزی", "English"); "finnish" -> tr("فینلەندی", "Finnish"); else -> tr("خۆکار", "Auto") })
                                }
                                DropdownMenu(expanded = langExpanded, onDismissRequest = { langExpanded = false }) {
                                    listOf("auto" to "خۆکار", "sorani" to "سۆرانی", "badini" to "بادینی", "english" to "ئینگلیزی", "finnish" to "فینلەندی").forEach { (value,label) ->
                                        DropdownMenuItem(text = { Text(label) }, onClick = { chatLanguage = value; langExpanded = false })
                                    }
                                }
                            }
                            if (chatMode == "translate") {
                                var targetExpanded by remember { mutableStateOf(false) }
                                Box {
                                    OutlinedButton(onClick = { targetExpanded = true }, modifier = Modifier.fillMaxWidth()) { Text(tr("وەرگێڕان بۆ: $targetLanguage", "Translate to: $targetLanguage")) }
                                    DropdownMenu(expanded = targetExpanded, onDismissRequest = { targetExpanded = false }) {
                                        listOf("sorani","badini","english","finnish","turkish","german","arabic","persian").forEach { value ->
                                            DropdownMenuItem(text = { Text(value) }, onClick = { targetLanguage = value; targetExpanded = false })
                                        }
                                    }
                                }
                            }
                            chatMessages.forEach { (role, content) ->
                                Surface(color = if (role == "user") Color(0xFFEAF2ED) else Color(0xFFF5F7F2), shape = RoundedCornerShape(14.dp)) {
                                    Column(Modifier.fillMaxWidth().padding(12.dp)) {
                                        Text(if (role == "user") tr("تۆ", "You") else "KurdAI", color = Forest, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                        Spacer(Modifier.height(4.dp))
                                        Text(content, color = Ink, lineHeight = 23.sp)
                                    }
                                }
                            }
                            OutlinedTextField(chatInput, { chatInput = it }, label = { Text(if (chatMode == "translate") tr("دەقەکەت بۆ وەرگێڕان بنووسە...", "Enter text to translate...") else tr("نامەکەت لێرە بنووسە...", "Type your message here...")) }, modifier = Modifier.fillMaxWidth(), minLines = 3, maxLines = 7, shape = RoundedCornerShape(14.dp))
                            Button(onClick = {
                                scope.launch {
                                    val prompt = chatInput.trim()
                                    if (prompt.isBlank()) return@launch
                                    busy = true; chatAnswer = ""
                                    try {
                                        val history = org.json.JSONArray()
                                        if (chatMode == "chat") chatMessages.takeLast(8).forEach { (role, content) -> history.put(JSONObject().put("role", role).put("content", content)) }
                                        val body = JSONObject().put("message", prompt).put("mode", chatMode).put("language", chatLanguage).put("targetLanguage", targetLanguage).put("history", history)
                                        chatMessages.add("user" to prompt)
                                        chatInput = ""
                                        val data = api("/api/chat", body)
                                        val answer = data.optString("answer", "وەڵام وەرنەگیرا.")
                                        chatMessages.add("assistant" to answer)
                                        chatAnswer = answer
                                        val title = activeChatTitle.ifBlank { (chatMessages.firstOrNull { it.first == "user" }?.second ?: prompt).take(42) }
                                        activeChatTitle = title
                                        val savedMessages = org.json.JSONArray()
                                        chatMessages.takeLast(30).forEach { (role, content) -> savedMessages.put(JSONObject().put("role", role).put("content", content)) }
                                        val session = JSONObject().put("title", title).put("updated", System.currentTimeMillis()).put("messages", savedMessages)
                                        val existingIndex = chatSessions.indexOfFirst { it.optString("title") == title }
                                        if (existingIndex >= 0) chatSessions[existingIndex] = session else chatSessions.add(0, session)
                                        while (chatSessions.size > 30) chatSessions.removeAt(chatSessions.lastIndex)
                                        val allSessions = org.json.JSONArray()
                                        chatSessions.forEach { allSessions.put(it) }
                                        localPrefs.edit().putString("chat_sessions", allSessions.toString()).apply()
                                    } catch (e: Exception) { chatAnswer = e.message ?: "چات بەردەست نییە."; chatMessages.add("assistant" to chatAnswer) }
                                    busy = false
                                }
                            }, enabled = !busy && chatInput.isNotBlank(), modifier = Modifier.fillMaxWidth().height(50.dp), shape = RoundedCornerShape(14.dp)) {
                                Icon(Icons.Filled.Send, null); Spacer(Modifier.width(8.dp)); Text(if (busy) tr("چاوەڕێ بکە...", "Please wait...") else if (chatMode == "translate") tr("وەرگێڕان", "Translate") else tr("ناردنی پرسیار", "Send message"))
                            }
                        }
                    }
                }
                "video" -> {
                    SectionTitle(tr("ستۆدیۆی ڤیدیۆ", "Video Studio"), tr("بیرۆکەکەت ئامادە بکە و دۆخی خزمەتەکە بپشکنە", "Prepare your idea and check service availability"))
                    Surface(color = Forest, shape = RoundedCornerShape(20.dp)) {
                        Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Movie, null, tint = Gold, modifier = Modifier.size(28.dp))
                                Spacer(Modifier.width(9.dp))
                                Text("KurdAI Video Studio", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                            }
                            Text(tr("پرۆمپتەکەت بنووسە؛ دەتوانیت پێش دروستکردن پلانی دیمەنەکانت ڕێک بخەیت.", "Describe your video idea and plan the scenes before generation."), color = Color.White.copy(alpha = .82f), fontSize = 12.sp)
                        }
                    }
                    Surface(color = Color.White, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            OutlinedTextField(videoPrompt, { videoPrompt = it }, label = { Text(tr("وەسفی ڤیدیۆکەت بنووسە...", "Describe your video...")) }, modifier = Modifier.fillMaxWidth(), minLines = 5, shape = RoundedCornerShape(14.dp))
                            Text(tr("دۆخی بەردەستبوون", "Availability"), color = Forest, fontWeight = FontWeight.Bold)
                            Text(videoStatus, color = Muted, fontSize = 12.sp, lineHeight = 19.sp)
                            Button(onClick = {
                                scope.launch {
                                    busy = true
                                    videoStatus = "پشکنینی دۆخی ستۆدیۆ..."
                                    try {
                                        val data = api("/api/video-capabilities", token = token)
                                        val configured = data.optBoolean("configured", false)
                                        val accountAllowed = data.optBoolean("accountAllowed", false)
                                        videoConfigured = configured
                                        videoAccountAllowed = accountAllowed
                                        videoIsAdmin = data.optBoolean("isAdmin", false)
                                        videoStatus = when {
                                            token == null -> "بۆ بەکارهێنانی ستۆدیۆ، سەرەتا بچۆ ژوورەوە."
                                            !accountAllowed -> "ئەم هەژمارە مۆڵەتی ستۆدیۆی تایبەتی نییە. چات و وێنە بەردەستن؛ دروستکردنی ڤیدیۆ بۆ هەموو هەژمارەکان هێشتا چالاک نەکراوە."
                                            !configured -> "ستۆدیۆ لە سێرڤەرەوە هێشتا ئامادە نییە. هیچ داواکارییەکی دروستکردن و هیچ خەرجییەک ئەنجام نەدرا."
                                            else -> "ستۆدیۆ ئامادەیە، بەڵام پێش هەر دروستکردنێک پێویستە نرخ و ڕەزامەندی پشتڕاست بکرێتەوە."
                                        }
                                    } catch (e: Exception) {
                                        videoStatus = e.message ?: "نەتوانرا دۆخی ستۆدیۆ بپشکنرێت."
                                    }
                                    busy = false
                                }
                            }, enabled = !busy, modifier = Modifier.fillMaxWidth().height(50.dp), shape = RoundedCornerShape(14.dp)) {
                                Icon(Icons.Default.Refresh, null)
                                Spacer(Modifier.width(8.dp))
                                Text(if (busy) tr("پشکنین...", "Checking...") else tr("پشکنینی بەردەستبوون", "Check availability"))
                            }
                            if (videoIsAdmin) Button(onClick = { page = "adminVideo" }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.AdminPanelSettings, null); Spacer(Modifier.width(8.dp)); Text(tr("ستۆدیۆی تایبەتی ئەدمین", "Admin video studio")) }
                            if (videoConfigured == false || (videoConfigured == true && !videoAccountAllowed)) {
                                Surface(color = Color(0xFFFFF5DD), shape = RoundedCornerShape(12.dp)) {
                                    Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.Top) {
                                        Icon(Icons.Default.Info, null, tint = Forest)
                                        Spacer(Modifier.width(8.dp))
                                        Text("پاراستنی خەرجی: هیچ دروستکردنێکی ڤیدیۆ بە خۆکار دەست پێ ناکات. تا ڕێکخستن و مۆڵەت و نرخەکان پشتڕاست نەکرێنەوە، تەنها دۆخی خزمەتەکە پیشان دەدرێت.", color = Ink, fontSize = 11.sp, lineHeight = 17.sp)
                                    }
                                }
                            }
                        }
                    }
                }
                "image" -> {
                    val context = androidx.compose.ui.platform.LocalContext.current
                    SectionTitle(tr("دروستکردنی وێنە", "Image Generator"), tr("وەسفی وێنەکەت بنووسە؛ بەکارهێنان و کرێدیت وەک وێبسایت", "Describe your image; usage and credits follow the website"))
                    Surface(color = Color.White, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Text(imageQuotaStatus, color = if (imageEnabled) Forest else Muted, fontSize = 12.sp, lineHeight = 19.sp)
                            OutlinedTextField(imagePrompt, { imagePrompt = it }, label = { Text(tr("چی دەتەوێت دروستی بکەیت؟", "What would you like to create?")) }, modifier = Modifier.fillMaxWidth(), minLines = 4, maxLines = 8, shape = RoundedCornerShape(14.dp))
                            Button(onClick = {
                                scope.launch {
                                    busy = true; notice = ""
                                    try {
                                        if (token == null) throw IOException("سەرەتا بچۆ ژوورەوە.")
                                        if (!imageEnabled) throw IOException("دروستکردنی وێنە لە سێرڤەرەوە چالاک نییە.")
                                        val data = api("/api/image", JSONObject().put("prompt", imagePrompt.trim()), token)
                                        val encoded = data.optString("image").substringAfter("base64,", "")
                                        val bytes = Base64.decode(encoded, Base64.DEFAULT)
                                        generatedImage = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                                        imageRemaining = data.optInt("remaining", (imageRemaining - 1).coerceAtLeast(0))
                                        notice = if (generatedImage != null) "وێنەکە دروست کرا. وێنەی بەخۆڕایی ماوە: $imageRemaining" else "وێنەکە نەخوێندرایەوە."
                                    } catch (e: Exception) { notice = e.message ?: "خزمەتی وێنە بەردەست نییە." }
                                    try {
                                        val quota = api("/api/image", token = token)
                                        imageEnabled = quota.optBoolean("enabled", false)
                                        imageRemaining = quota.optInt("remaining", imageRemaining)
                                        imageQuotaStatus = if (imageEnabled) "وێنەی بەخۆڕایی ماوە: $imageRemaining" else "دروستکردنی وێنە لە سێرڤەرەوە چالاک نییە."
                                    } catch (_: Exception) {}
                                    busy = false
                                }
                            }, enabled = !busy && imagePrompt.isNotBlank() && imageEnabled && token != null, modifier = Modifier.fillMaxWidth().height(50.dp), shape = RoundedCornerShape(14.dp)) {
                                Icon(Icons.Default.AutoAwesome, null); Spacer(Modifier.width(8.dp)); Text(if (busy) tr("وێنەکە دروست دەکرێت...", "Generating image...") else tr("دروستکردنی وێنە", "Generate image"))
                            }
                            if (notice.isNotBlank()) Text(notice, color = Forest, fontSize = 13.sp)
                            generatedImage?.let { bitmap ->
                                Image(bitmap.asImageBitmap(), contentDescription = "KurdAI generated image", modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).heightIn(max = 440.dp))
                                OutlinedButton(onClick = {
                                    try {
                                        val values = ContentValues().apply {
                                            put(MediaStore.Images.Media.DISPLAY_NAME, "KurdAI-${System.currentTimeMillis()}.jpg")
                                            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/KurdAI")
                                        }
                                        val uri = context.contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                                            ?: throw IOException("نەتوانرا فایل دروست بکرێت.")
                                        context.contentResolver.openOutputStream(uri)?.use { out ->
                                            if (!bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, 95, out)) throw IOException("پاشەکەوتکردن سەرکەوتوو نەبوو.")
                                        }
                                        notice = tr("وێنەکە لە گەلەری مۆبایل پاشەکەوت کرا.", "Image saved to your phone gallery.")
                                    } catch (e: Exception) { notice = e.message ?: "پاشەکەوتکردن سەرکەوتوو نەبوو." }
                                }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.Download, null); Spacer(Modifier.width(8.dp)); Text(tr("پاشەکەوتکردن لە گەلەری", "Save to gallery")) }
                            }
                        }
                    }
                }
            }
        }
    }
    }
    if (showChatHistory) {
        AlertDialog(
            onDismissRequest = { showChatHistory = false },
            title = { Text(tr("مێژووی چاتەکان", "Chat history")) },
            text = {
                Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (chatSessions.isEmpty()) Text(tr("هێشتا هیچ چاتێک خەزن نەکراوە.", "No chats have been saved yet."), color = Muted)
                    chatSessions.forEachIndexed { index, session ->
                        OutlinedButton(onClick = {
                            chatMessages.clear()
                            val savedMessages = session.optJSONArray("messages") ?: org.json.JSONArray()
                            for (i in 0 until savedMessages.length()) {
                                val item = savedMessages.optJSONObject(i) ?: continue
                                chatMessages.add(item.optString("role") to item.optString("content"))
                            }
                            activeChatTitle = session.optString("title")
                            showChatHistory = false
                            page = "chat"
                        }, modifier = Modifier.fillMaxWidth()) {
                            Text(session.optString("title", "چاتی ${index + 1}"), maxLines = 1)
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showChatHistory = false }) { Text(tr("داخستن", "Close")) } }
        )
    }
}

@Composable
private fun HomeHero(account: String, appLanguage: String, onAccount: () -> Unit) {
    val english = appLanguage == "en"
    Surface(
        color = Forest,
        shape = RoundedCornerShape(26.dp),
        shadowElevation = 3.dp
    ) {
        Column(
            Modifier.fillMaxWidth().padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(if (english) "WELCOME TO" else "بەخێربێیت بۆ", color = Gold, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.5.sp)
                    Text("KurdAI", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.ExtraBold)
                    Text(if (english) "AI made easier in Kurdish." else "زیرەکی دەستکرد بە زمانی کوردی.", color = Color.White.copy(alpha = .82f), fontSize = 13.sp)
                }
                Surface(color = Color.White.copy(alpha = .10f), shape = RoundedCornerShape(18.dp)) {
                    KurdFlagMark()
                }
            }
            Surface(
                color = Color.White.copy(alpha = .12f),
                shape = RoundedCornerShape(14.dp),
                onClick = onAccount
            ) {
                Row(
                    Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Default.AccountCircle, null, tint = Gold, modifier = Modifier.size(22.dp))
                    Spacer(Modifier.width(10.dp))
                    Text(account, color = Color.White, fontSize = 12.sp, maxLines = 1, modifier = Modifier.weight(1f))
                    Icon(Icons.Default.ChevronLeft, null, tint = Color.White.copy(alpha = .8f))
                }
            }
            Box(Modifier.fillMaxWidth().height(3.dp).clip(CircleShape).background(Gold))
        }
    }
}

@Composable
private fun KurdFlagMark() {
    Column(Modifier.width(54.dp).clip(RoundedCornerShape(8.dp))) {
        Box(Modifier.fillMaxWidth().height(9.dp).background(Color(0xFFED1C24)))
        Box(Modifier.fillMaxWidth().height(9.dp).background(Color.White), contentAlignment = Alignment.Center) {
            Icon(Icons.Default.WbSunny, null, tint = Color(0xFFF6D21A), modifier = Modifier.size(15.dp))
        }
        Box(Modifier.fillMaxWidth().height(9.dp).background(Color(0xFF007A3D)))
    }
}

@Composable
private fun SectionTitle(title: String, subtitle: String) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, fontSize = 22.sp, fontWeight = FontWeight.Bold, color = Forest)
        Text(subtitle, fontSize = 12.sp, color = Muted)
    }
}

@Composable
private fun HomeToolRow(
    title: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    accent: Color,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = Color.White),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 15.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                Modifier.size(50.dp).clip(RoundedCornerShape(15.dp)).background(accent),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, null, tint = Forest, modifier = Modifier.size(25.dp))
            }
            Spacer(Modifier.width(14.dp))
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(title, fontWeight = FontWeight.Bold, color = Ink, fontSize = 15.sp)
                Text(subtitle, color = Muted, fontSize = 11.sp, lineHeight = 16.sp)
            }
            Icon(Icons.Default.ChevronLeft, null, tint = Muted)
        }
    }
}
