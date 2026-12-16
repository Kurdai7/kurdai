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
import androidx.compose.ui.graphics.Brush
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

private val Forest = Color(0xFF080B18)
private val ForestLight = Color(0xFF181C35)
private val Gold = Color(0xFFB94CFF)
private val Canvas = Color(0xFF070916)
private val Ink = Color(0xFFF4F3FF)
private val Muted = Color(0xFFA7A9C1)
private val Panel = Color(0xFF111426)
private val Field = Color(0xFF0B0E1B)
private val Line = Color(0xFF292D49)
private val Purple = Color(0xFF8B35F5)
private val Cyan = Color(0xFF16BDF2)
private val Pink = Color(0xFFE13BD1)
private val http = OkHttpClient.Builder()
    .connectTimeout(20, TimeUnit.SECONDS)
    .readTimeout(120, TimeUnit.SECONDS)
    .build()

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(7, 9, 22)
        window.navigationBarColor = android.graphics.Color.rgb(7, 9, 22)
        val prefs = getSharedPreferences("kurdai_session", MODE_PRIVATE)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(
                primary = Purple, secondary = Cyan, background = Canvas,
                surface = Panel, onBackground = Ink, onSurface = Ink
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
    var activeChatId by remember { mutableStateOf("") }
    var pageBeforeSettings by remember { mutableStateOf("home") }
    var appLanguage by remember { mutableStateOf("ku") }
    var settingsNotice by remember { mutableStateOf("") }
    var notifyAccount by remember { mutableStateOf(true) }
    var notifyProduct by remember { mutableStateOf(true) }
    var notifySecurity by remember { mutableStateOf(true) }
    fun tr(ku: String, en: String): String = if (appLanguage == "en") en else ku
    LaunchedEffect(Unit) {
        appLanguage = localPrefs.getString("app_language", "ku") ?: "ku"
        notifyAccount = localPrefs.getBoolean("notify_account", true)
        notifyProduct = localPrefs.getBoolean("notify_product", true)
        notifySecurity = localPrefs.getBoolean("notify_security", true)
        try {
            val saved = org.json.JSONArray(localPrefs.getString("chat_sessions", "[]"))
            for (i in 0 until saved.length()) {
                val session = saved.getJSONObject(i)
                if (session.optString("id").isBlank()) session.put("id", java.util.UUID.randomUUID().toString())
                chatSessions.add(session)
            }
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
    var videoDuration by remember { mutableIntStateOf(8) }
    var videoAspect by remember { mutableStateOf("16:9") }
    var videoResolution by remember { mutableStateOf("720p") }
    var videoModel by remember { mutableStateOf("p-video-2") }
    var videoMode by remember { mutableStateOf("new") }
    var videoStyle by remember { mutableStateOf("3D Animation") }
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
                val signedInEmail = me.optString("email").lowercase()
                val previousChatOwner = localPrefs.getString("chat_owner_email", "")?.lowercase().orEmpty()
                if (previousChatOwner != signedInEmail) {
                    chatSessions.clear()
                    localPrefs.edit().remove("chat_sessions").putString("chat_owner_email", signedInEmail).apply()
                }
                try {
                    val remote = api("/api/chat-history", token = token).optJSONArray("conversations") ?: org.json.JSONArray()
                    for (i in 0 until remote.length()) {
                        val session = remote.optJSONObject(i) ?: continue
                        val id = session.optString("id")
                        if (id.isBlank()) continue
                        val messages = session.optJSONArray("messages") ?: org.json.JSONArray()
                        val localIndex = chatSessions.indexOfFirst { it.optString("id") == id }
                        val restored = JSONObject().put("id", id).put("title", session.optString("title")).put("updated", session.optLong("updated")).put("messages", messages)
                        if (localIndex >= 0) chatSessions[localIndex] = restored else chatSessions.add(restored)
                    }
                    chatSessions.sortByDescending { it.optLong("updated") }
                    while (chatSessions.size > 30) chatSessions.removeAt(chatSessions.lastIndex)
                    val localJson = org.json.JSONArray()
                    chatSessions.forEach { localJson.put(it) }
                    localPrefs.edit().putString("chat_sessions", localJson.toString()).apply()
                    // Upload pre-existing device-only conversations after merging the account's cloud history.
                    api("/api/chat-history", JSONObject().put("conversations", localJson), token)
                } catch (_: Exception) { }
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
                Modifier.fillMaxWidth().background(Forest).padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = { page = "notifications" }) {
                    Icon(Icons.Default.NotificationsNone, contentDescription = "Notifications", tint = Color.White, modifier = Modifier.size(24.dp))
                }
                Spacer(Modifier.weight(1f))
                Image(
                    painter = androidx.compose.ui.res.painterResource(id = R.drawable.ic_kurdai),
                    contentDescription = "KurdAI logo",
                    modifier = Modifier.size(42.dp).clip(RoundedCornerShape(12.dp))
                )
                Spacer(Modifier.width(8.dp))
                Text("KurdAI", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
                Spacer(Modifier.weight(1f))
                IconButton(onClick = { page = "settings" }) {
                    Icon(Icons.Default.Menu, contentDescription = "Menu", tint = Color.White, modifier = Modifier.size(25.dp))
                }
            }
        },
        bottomBar = {
            NavigationBar(containerColor = Color(0xFF101326), tonalElevation = 0.dp) {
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
                    Surface(color = Panel, shape = RoundedCornerShape(18.dp)) {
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
                                        val body = JSONObject().put("model", videoModel).put("mode", "new").put("prompt", "Visual style: $videoStyle. $videoPrompt").put("identity", videoIdentity.trim()).put("dialogueText", videoDialogue.trim()).put("language", videoLanguage).put("duration", videoDuration).put("resolution", if (videoModel == "p-video-2") "704p" else "720p").put("aspectRatio", videoAspect)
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
                "appearance" -> {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(tr("ڕووکاری ئەپ", "App appearance"), color = Ink, fontSize = 23.sp, fontWeight = FontWeight.ExtraBold, modifier = Modifier.weight(1f))
                        IconButton(onClick = { page = "settings" }) { Icon(Icons.Default.ArrowBack, null, tint = Ink) }
                    }
                    Text(tr("شێوازی پیشاندانی KurdAI", "Choose how KurdAI is displayed"), color = Muted, fontSize = 12.sp)
                    Surface(color = Panel, shape = RoundedCornerShape(18.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Line)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.DarkMode, null, tint = Pink, modifier = Modifier.size(28.dp))
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(tr("شێوازی شەوانە", "Dark mode"), color = Ink, fontWeight = FontWeight.Bold)
                                    Text(tr("ئەم وەشانە بە شێوازی شەوانە کار دەکات.", "This release currently uses the dark theme."), color = Muted, fontSize = 11.sp)
                                }
                                Icon(Icons.Default.CheckCircle, null, tint = Color(0xFF39C98A))
                            }
                            Surface(color = Color(0xFF080B18), shape = RoundedCornerShape(14.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Line)) {
                                Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text("KurdAI", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.ExtraBold)
                                    Text(tr("پێشبینینی ڕووکاری شەوانە", "Dark appearance preview"), color = Color(0xFFA7A9C1), fontSize = 12.sp)
                                    Surface(color = Color(0xFF181C35), shape = RoundedCornerShape(10.dp)) {
                                        Text(tr("ئەمە نموونەی ڕووکاری ئێستای ئەپە.", "This is a preview of the current app appearance."), color = Color.White, modifier = Modifier.fillMaxWidth().padding(12.dp), fontSize = 12.sp)
                                    }
                                }
                            }
                            Text(tr("ڕووکاری ڕووناک لە وەشانی ئێستادا هێشتا ئامادە نییە؛ بۆیە هەڵبژاردەیەکی کارنەکەرمان دانەنـاوە.", "Light mode is not implemented in this release, so an inactive theme switch is not shown."), color = Muted, fontSize = 11.sp, lineHeight = 17.sp)
                        }
                    }
                    OutlinedButton(onClick = { page = "settings" }, modifier = Modifier.fillMaxWidth()) { Text(tr("گەڕانەوە بۆ ڕێکخستنەکان", "Back to settings")) }
                }
                "notifications" -> {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(tr("ئاگادارکردنەوەکان", "Notifications"), color = Ink, fontSize = 23.sp, fontWeight = FontWeight.ExtraBold, modifier = Modifier.weight(1f))
                        IconButton(onClick = { page = "settings" }) { Icon(Icons.Default.ArrowBack, null, tint = Ink) }
                    }
                    Text(tr("هەڵبژاردەکانی ئاگادارکردنەوە لەم مۆبایلە پاشەکەوت دەکرێن.", "Notification preferences are saved on this device."), color = Muted, fontSize = 12.sp)
                    Surface(color = Panel, shape = RoundedCornerShape(18.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Line)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text(tr("ئاگادارکردنەوەی هەژمار", "Account notifications"), color = Ink, fontWeight = FontWeight.SemiBold)
                                    Text(tr("زانیارییە پەیوەندیدارەکان بە هەژمار", "Updates related to your account"), color = Muted, fontSize = 11.sp)
                                }
                                Switch(checked = notifyAccount, onCheckedChange = { notifyAccount = it; localPrefs.edit().putBoolean("notify_account", it).apply() })
                            }
                            HorizontalDivider(color = Line)
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text(tr("نوێکارییەکانی KurdAI", "KurdAI product updates"), color = Ink, fontWeight = FontWeight.SemiBold)
                                    Text(tr("هەواڵی تایبەتمەندی و نوێکارییەکان", "News about features and improvements"), color = Muted, fontSize = 11.sp)
                                }
                                Switch(checked = notifyProduct, onCheckedChange = { notifyProduct = it; localPrefs.edit().putBoolean("notify_product", it).apply() })
                            }
                            HorizontalDivider(color = Line)
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                    Text(tr("ئاگادارکردنەوەی پاراستن", "Security notifications"), color = Ink, fontWeight = FontWeight.SemiBold)
                                    Text(tr("ئاگادارییە گرنگەکانی پاراستنی هەژمار", "Important account security alerts"), color = Muted, fontSize = 11.sp)
                                }
                                Switch(checked = notifySecurity, onCheckedChange = { notifySecurity = it; localPrefs.edit().putBoolean("notify_security", it).apply() })
                            }
                        }
                    }
                    Surface(color = Color(0xFF181C35), shape = RoundedCornerShape(14.dp)) {
                        Row(Modifier.fillMaxWidth().padding(13.dp), verticalAlignment = Alignment.Top) {
                            Icon(Icons.Default.Info, null, tint = Cyan)
                            Spacer(Modifier.width(9.dp))
                            Text(tr("تێبینی: ئەم هەڵبژاردانە لە مۆبایلەکەت پاشەکەوت دەکرێن. ناردنی ئاگادارکردنەوەی push لە سێرڤەرەوە هێشتا پێویستی بە تەواوکردنی Firebase و خزمەتی ئاگادارکردنەوە هەیە.", "Note: These preferences are saved locally. Server push delivery still requires Firebase and notification-service setup."), color = Muted, fontSize = 11.sp, lineHeight = 17.sp)
                        }
                    }
                    OutlinedButton(onClick = { page = "settings" }, modifier = Modifier.fillMaxWidth()) { Text(tr("گەڕانەوە بۆ ڕێکخستنەکان", "Back to settings")) }
                }
                "settings" -> {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                        Text(tr("ڕێکخستن", "Settings"), color = Ink, fontSize = 23.sp, fontWeight = FontWeight.ExtraBold, modifier = Modifier.weight(1f))
                        IconButton(onClick = { page = "home" }) { Icon(Icons.Default.ArrowBack, null, tint = Ink) }
                    }
                    Text(tr("ئەپەکەت بە ئارەزووی خۆت ڕێکبخە", "Personalize your KurdAI experience"), color = Muted, fontSize = 12.sp)
                    SettingsGroupTitle(tr("گشتی", "GENERAL"))
                    Surface(color = Panel, shape = RoundedCornerShape(16.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Line)) {
                        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Language, null, tint = Cyan)
                                Spacer(Modifier.width(10.dp))
                                Text(tr("زمان", "Language"), color = Ink, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                                FilterChip(selected = appLanguage == "ku", onClick = { appLanguage = "ku"; localPrefs.edit().putString("app_language", "ku").apply(); settingsNotice = "زمانی ئەپ گۆڕدرا بۆ کوردی سۆرانی." }, label = { Text("کوردی سۆرانی") })
                                FilterChip(selected = appLanguage == "en", onClick = { appLanguage = "en"; localPrefs.edit().putString("app_language", "en").apply(); settingsNotice = "App language changed to English." }, label = { Text("English") })
                            }
                        }
                    }
                    SettingsItem(tr("ڕووکاری ئەپ", "Appearance"), tr("شێوازی شەوانە", "Dark appearance"), Icons.Default.Palette, Pink) { page = "appearance"; settingsNotice = "" }
                    SettingsItem(tr("ئاگادارکردنەوەکان", "Notifications"), tr("ڕێکخستنی ئاگادارکردنەوە", "Notification preferences"), Icons.Default.Notifications, Color(0xFFFFB547)) { page = "notifications"; settingsNotice = "" }
                    SettingsGroupTitle(tr("هەژمار و پاراستن", "ACCOUNT & SECURITY"))
                    SettingsItem(tr("هەژمار و پاراستن", "Account security"), tr("هەمان هەژماری KurdAI.net", "Your KurdAI.net account"), Icons.Default.Security, Color(0xFF39C98A)) { page = "account" }
                    SettingsItem(tr("هەژمار و پلانەکان", "Billing & plans"), tr("بینینی زانیارییەکانی هەژمار", "View account information"), Icons.Default.CreditCard, Color(0xFFB96CFF)) { page = "account" }
                    if (videoIsAdmin) {
                        SettingsGroupTitle(tr("بەشی تایبەتی ئەدمین", "ADMINISTRATION"))
                        SettingsItem(tr("داشبۆردی ئەدمین", "Admin dashboard"), tr("بەڕێوەبردنی هەژمار، ڤیدیۆ و پارەدان", "Manage accounts, videos and billing"), Icons.Default.AdminPanelSettings, Gold) { page = "admin"; notice = "" }
                    }
                    SettingsGroupTitle(tr("زانیاری و یارمەتی", "INFORMATION & SUPPORT"))
                    SettingsItem(tr("دەربارەی KurdAI", "About KurdAI"), tr("KurdAI Android · 1.1.0", "KurdAI Android · 1.1.0"), Icons.Default.Info, Cyan) { settingsNotice = tr("KurdAI، یاریدەدەری زیرەکی دەستکرد بە زمانی کوردی.", "KurdAI — AI assistance in Kurdish.") }
                    SettingsItem(tr("یارمەتی و پشتیوانی", "Help & support"), tr("کردنەوەی وێبسایتی KurdAI", "Open KurdAI website"), Icons.Default.Help, Color(0xFFFFB547)) { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://kurdai.net"))) }
                    SettingsItem(tr("مێژووی چات", "Chat history"), tr("${chatSessions.size} چات لەم مۆبایلە خەزن کراوە", "${chatSessions.size} chats saved on this device"), Icons.Default.History, Pink) { showChatHistory = true; page = "chat" }
                    Surface(color = Panel, shape = RoundedCornerShape(16.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Line)) {
                        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                            Text(tr("پاککردنەوەی مێژووی چات", "Clear chat history"), color = Ink, fontWeight = FontWeight.Bold)
                            Text(tr("هەموو گفتوگۆ خەزنکراوەکان لەم مۆبایلە دەسڕێنەوە.", "Remove locally saved conversations from this device."), color = Muted, fontSize = 11.sp)
                            OutlinedButton(onClick = {
                                chatSessions.clear(); chatMessages.clear(); localPrefs.edit().remove("chat_sessions").apply()
                                val activeToken = token
                                scope.launch {
                                    try {
                                        if (activeToken != null) api("/api/chat-history", JSONObject().put("conversations", org.json.JSONArray()), activeToken)
                                        settingsNotice = tr("مێژووی چات لە مۆبایل و هەژمار سڕایەوە.", "Chat history cleared from this device and account.")
                                    } catch (_: Exception) {
                                        settingsNotice = tr("مێژوو لە مۆبایل سڕایەوە، بەڵام پاشەکەوتی سێرڤەر نەسڕایەوە؛ دووبارە هەوڵ بدە.", "Local history cleared, but server history could not be deleted. Please retry.")
                                    }
                                }
                            }, modifier = Modifier.fillMaxWidth()) {
                                Icon(Icons.Default.DeleteOutline, null); Spacer(Modifier.width(7.dp)); Text(tr("سڕینەوەی مێژوو", "Clear history"))
                            }
                        }
                    }
                    if (settingsNotice.isNotBlank()) Text(settingsNotice, color = Cyan, fontSize = 12.sp)
                }
                "home" -> {
                    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(24.dp),
                            color = Color.Transparent,
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF6540A8))
                        ) {
                            Row(
                                Modifier.background(Brush.linearGradient(listOf(Color(0xFF351078), Color(0xFF171D54), Color(0xFF082D5C))))
                                    .padding(start = 17.dp, top = 17.dp, bottom = 17.dp, end = 9.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                                    Text(tr("بەخێربێیت", "Welcome to KurdAI"), color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.ExtraBold)
                                    Text(tr("لەگەڵ KurdAI هەموو کارتێک بە زیرەکی و ئاسانترە", "Your Kurdish AI assistant, ready to help"), color = Color(0xFFE1D8FF), fontSize = 12.sp, lineHeight = 18.sp)
                                }
                                Text("🤖", fontSize = 65.sp)
                            }
                        }
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(18.dp),
                            color = Color.Transparent,
                            border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF67419B))
                        ) {
                            Row(
                                Modifier.background(Brush.horizontalGradient(listOf(Color(0xFF19132F), Color(0xFF111B37))))
                                    .padding(horizontal = 15.dp, vertical = 17.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Default.AutoAwesome, null, tint = Pink, modifier = Modifier.size(24.dp))
                                Spacer(Modifier.width(10.dp))
                                Text(tr("بیرۆکەکەت بنووسە و دەست پێ بکە...", "Describe your idea and get started..."), color = Muted, fontSize = 12.sp, modifier = Modifier.weight(1f))
                                Icon(Icons.Default.Send, null, tint = Cyan, modifier = Modifier.size(24.dp))
                            }
                        }
                        
                        Button(
                            onClick = { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://kurdai.net"))) },
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF176B52)),
                            shape = RoundedCornerShape(14.dp)
                        ) {
                            Icon(Icons.Default.Language, null)
                            Spacer(Modifier.width(8.dp))
                            Text(tr("کردنەوەی ماڵپەڕی KurdAI", "Open KurdAI website"))
                            Spacer(Modifier.width(4.dp))
                            Icon(Icons.Default.OpenInNew, null, modifier = Modifier.size(17.dp))
                        }
                        Text(tr("ئامرازەکان", "AI tools"), fontSize = 19.sp, fontWeight = FontWeight.Bold, color = Ink)
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            HomeShortcut(tr("گفتوگۆی زیرەک", "AI Chat"), tr("پرسیار بکە و وەڵام وەربگرە", "Ask and get answers"), Icons.Filled.Chat, Color(0xFF8D22EF), Modifier.weight(1f)) { page = "chat" }
                            HomeShortcut(tr("دروستکردنی وێنە", "Image creation"), tr("وێنەی تایبەت دروست بکە", "Create custom images"), Icons.Default.Image, Color(0xFF087FD9), Modifier.weight(1f)) { page = "image" }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            HomeShortcut(tr("دروستکردنی ڤیدیۆ", "Video creation"), tr("ڤیدیۆی خۆت دروست بکە", "Create your own video"), Icons.Default.Movie, Color(0xFFFF7519), Modifier.weight(1f)) { page = "video" }
                            HomeShortcut(tr("نووسین و دەستکاری", "Writing & editing"), tr("نووسین و وەرگێڕان", "Write and translate"), Icons.Default.Description, Color(0xFF08B77D), Modifier.weight(1f)) { page = "chat" }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            HomeShortcut(tr("دەنگ و وتار", "Voice & audio"), tr("دەنگ و وتار بەکاربهێنە", "Work with audio"), Icons.Default.GraphicEq, Color(0xFFD91EB5), Modifier.weight(1f)) { page = "chat" }
                            HomeShortcut(tr("وەرگێڕان", "Translation"), tr("لە نێوان زمانەکاندا", "Translate between languages"), Icons.Default.Translate, Color(0xFF2869F5), Modifier.weight(1f)) { page = "chat" }
                        }
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(18.dp),
                            color = Color.Transparent,
                            border = androidx.compose.foundation.BorderStroke(1.dp, Line)
                        ) {
                            Row(Modifier.background(Brush.horizontalGradient(listOf(Color(0xFF15152F), Color(0xFF101D36)))).padding(15.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.AutoAwesome, null, tint = Cyan, modifier = Modifier.size(27.dp))
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text("KurdAI", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
                                    Text(tr("یاریدەدەری زیرەکی دەستکرد بە زمانی کوردی", "Your AI assistant in Kurdish"), color = Muted, fontSize = 11.sp)
                                }
                            }
                        }
                        if (notice.isNotBlank()) Text(notice, color = Color(0xFFF2D9FF), fontSize = 13.sp)
                    }
                }
                "account" -> {
                    SectionTitle(tr("هەژماری KurdAI", "KurdAI Account"), tr("بە هەمان هەژماری KurdAI.net بەکاربهێنە", "Use your existing KurdAI.net account"))
                    OutlinedButton(onClick = { page = "settings" }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Default.Settings, null); Spacer(Modifier.width(8.dp)); Text(tr("ڕێکخستنەکان", "Settings")) }
                    Surface(color = Panel, shape = RoundedCornerShape(18.dp)) {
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
                                    chatSessions.clear(); chatMessages.clear(); activeChatTitle = ""; activeChatId = ""; showChatHistory = false
                                    localPrefs.edit().remove("chat_sessions").remove("chat_owner_email").apply()
                                    scope.launch { try { api("/api/logout", JSONObject(), old) } catch (_: Exception) {} }
                                }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp)) { Text(tr("دەرچوون", "Sign out")) }
                            }
                            if (accountMessage.isNotBlank()) Text(accountMessage, color = Forest, fontSize = 13.sp)
                        }
                    }
                }
                "chat" -> {
                    SectionTitle("چاتی KurdAI", "چات و وەرگێڕان وەک وێبسایت")
                    Surface(color = Panel, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = chatMode == "chat", onClick = { chatMode = "chat" }, label = { Text(tr("چات", "Chat")) })
                                FilterChip(selected = chatMode == "translate", onClick = { chatMode = "translate" }, label = { Text(tr("وەرگێڕان", "Translate")) })
                                Spacer(Modifier.weight(1f))
                                TextButton(onClick = { chatMessages.clear(); chatAnswer = ""; chatInput = ""; activeChatTitle = ""; activeChatId = "" }) { Text(tr("چاتی نوێ", "New chat")) }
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
                                        if (activeChatId.isBlank()) activeChatId = java.util.UUID.randomUUID().toString()
                                        val session = JSONObject().put("id", activeChatId).put("title", title).put("updated", System.currentTimeMillis()).put("messages", savedMessages)
                                        val existingIndex = chatSessions.indexOfFirst { it.optString("id") == activeChatId }
                                        if (existingIndex >= 0) chatSessions[existingIndex] = session else chatSessions.add(0, session)
                                        while (chatSessions.size > 30) chatSessions.removeAt(chatSessions.lastIndex)
                                        val allSessions = org.json.JSONArray()
                                        chatSessions.forEach { allSessions.put(it) }
                                        localPrefs.edit().putString("chat_sessions", allSessions.toString()).apply()
                                        if (token != null) {
                                            try { api("/api/chat-history", JSONObject().put("conversations", allSessions), token) } catch (_: Exception) { }
                                        }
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
                    var durationMenu by remember { mutableStateOf(false) }
                    var modelMenu by remember { mutableStateOf(false) }
                    var resolutionMenu by remember { mutableStateOf(false) }
                    SectionTitle(tr("ستۆدیۆی ڤیدیۆ", "Video Studio"), tr("وەک ویبسایت، ماوە و ڕێکخستنەکانی ڤیدیۆ هەڵبژێرە", "Choose video duration and settings, like the website"))
                    Surface(color = Forest, shape = RoundedCornerShape(20.dp)) {
                        Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Movie, null, tint = Gold, modifier = Modifier.size(28.dp))
                                Spacer(Modifier.width(9.dp))
                                Text("KurdAI Video Studio", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                            }
                            Text(tr("ماوە، قەبارە و مۆدێلی ڤیدیۆ وەک هەڵبژاردەکانی ویبسایت ڕێکبخە.", "Set duration, aspect ratio and model using the same choices as the website."), color = Color.White.copy(alpha = .82f), fontSize = 12.sp)
                        }
                    }
                    Surface(color = Panel, shape = RoundedCornerShape(18.dp)) {
                        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            OutlinedTextField(videoPrompt, { videoPrompt = it }, label = { Text(tr("وەسفی ڤیدیۆکەت بنووسە...", "Describe your video...")) }, modifier = Modifier.fillMaxWidth(), minLines = 5, shape = RoundedCornerShape(14.dp))
                            Text(tr("ماوەی ڤیدیۆ", "Video duration"), color = Ink, fontWeight = FontWeight.Bold)
                            Box {
                                OutlinedButton(onClick = { durationMenu = true }, modifier = Modifier.fillMaxWidth()) {
                                    Icon(Icons.Default.Timer, null)
                                    Spacer(Modifier.width(8.dp))
                                    Text("${videoDuration} ${tr("چرکە", "seconds")}")
                                    Spacer(Modifier.weight(1f))
                                    Icon(Icons.Default.ArrowDropDown, null)
                                }
                                DropdownMenu(expanded = durationMenu, onDismissRequest = { durationMenu = false }) {
                                    listOf(4, 8, 10, 15, 20, 25, 30, 40, 50, 60, 70).forEach { seconds ->
                                        DropdownMenuItem(
                                            text = { Text("${seconds} ${tr("چرکە", "seconds")}") },
                                            onClick = { videoDuration = seconds; durationMenu = false }
                                        )
                                    }
                                }
                            }
                            Text(tr("قەبارەی ڤیدیۆ", "Aspect ratio"), color = Ink, fontWeight = FontWeight.Bold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = videoAspect == "16:9", onClick = { videoAspect = "16:9" }, label = { Text("16:9 ${tr("ئاسۆیی", "Landscape")}") })
                                FilterChip(selected = videoAspect == "9:16", onClick = { videoAspect = "9:16" }, label = { Text("9:16 ${tr("ستوونی", "Portrait")}") })
                            }
                            Text(tr("کوالێتی", "Resolution"), color = Ink, fontWeight = FontWeight.Bold)
                            Box {
                                OutlinedButton(onClick = { resolutionMenu = true }, modifier = Modifier.fillMaxWidth()) {
                                    Text(videoResolution)
                                    Spacer(Modifier.weight(1f))
                                    Icon(Icons.Default.ArrowDropDown, null)
                                }
                                DropdownMenu(expanded = resolutionMenu, onDismissRequest = { resolutionMenu = false }) {
                                    listOf("720p", "1080p").forEach { quality ->
                                        DropdownMenuItem(text = { Text(quality) }, onClick = { videoResolution = quality; if (quality == "1080p") videoDuration = 8; resolutionMenu = false })
                                    }
                                }
                            }
                            Text(tr("مۆدێلی ڤیدیۆ", "Video model"), color = Ink, fontWeight = FontWeight.Bold)
                            Box {
                                OutlinedButton(onClick = { modelMenu = true }, modifier = Modifier.fillMaxWidth()) {
                                    Text(when(videoModel) {
                                        "p-video-2" -> "Pruna P-Video 2 — Kurdish voice & video"
                                        "veo-3.1-generate-preview" -> "Veo 3.1"
                                        "veo-3.1-lite-generate-preview" -> "Veo 3.1 Lite — no Reference/Extension"
                                        else -> "Veo 3.1 Fast"
                                    })
                                    Spacer(Modifier.weight(1f))
                                    Icon(Icons.Default.ArrowDropDown, null)
                                }
                                DropdownMenu(expanded = modelMenu, onDismissRequest = { modelMenu = false }) {
                                    listOf("p-video-2" to "Pruna P-Video 2 — Kurdish voice & video", "veo-3.1-fast-generate-preview" to "Veo 3.1 Fast — API route not connected here", "veo-3.1-generate-preview" to "Veo 3.1 — API route not connected here", "veo-3.1-lite-generate-preview" to "Veo 3.1 Lite — API route not connected here").forEach { (value, label) ->
                                        DropdownMenuItem(text = { Text(label) }, enabled = value == "p-video-2", onClick = { videoModel = value; modelMenu = false })
                                    }
                                }
                            }
                            Text(tr("شێوەزاری کوردی", "Kurdish dialect"), color = Ink, fontWeight = FontWeight.Bold)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                FilterChip(selected = videoLanguage == "sorani", onClick = { videoLanguage = "sorani" }, label = { Text(tr("سۆرانی", "Sorani")) })
                                FilterChip(selected = videoLanguage == "badini", onClick = { videoLanguage = "badini" }, label = { Text(tr("بادینی", "Badini")) })
                                FilterChip(selected = videoLanguage == "none", onClick = { videoLanguage = "none" }, label = { Text(tr("بێ دیالۆگ", "No dialogue")) })
                            }
                            Text(tr("ستایلی دروستکردنی ڤیدیۆ", "Video generation style"), color = Ink, fontWeight = FontWeight.Bold)
                            Text(tr("ستایلێک هەڵبژێرە بۆ دیمەن و شێوازی ڤیدیۆکەت.", "Choose the visual style for your video."), color = Muted, fontSize = 11.sp)
                            // Keep the native choices aligned with the styles accepted by the live /api/video endpoint.
                            val videoStyles = listOf(
                                "3D Animation" to "٣D ئەنیمەیشن",
                                "Cinematic" to "سینەمایی",
                                "Cartoon" to "کارتۆن",
                                "Realistic" to "ڕاستەقینە"
                            )
                            videoStyles.chunked(2).forEach { rowStyles ->
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    rowStyles.forEach { (style, label) ->
                                        FilterChip(selected = videoStyle == style, onClick = { videoStyle = style }, label = { Text(label) }, modifier = Modifier.weight(1f))
                                    }
                                    if (rowStyles.size == 1) Spacer(Modifier.weight(1f))
                                }
                            }
                            Text(tr("تێبینی: ئەم ڕێکخستنانە لە پەڕەکەدا ئامادەن. دروستکردنی ڤیدیۆ تەنها کاتێک چالاک دەبێت کە مۆڵەت و نرخ و ڕێکخستنی سێرڤەر پشتڕاست بکرێنەوە.", "These settings are available here. Video generation remains gated until server access, pricing and configuration are verified."), color = Muted, fontSize = 11.sp, lineHeight = 17.sp)
                            Text(tr("دۆخی بەردەستبوون", "Availability"), color = Ink, fontWeight = FontWeight.Bold)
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
                    Surface(color = Panel, shape = RoundedCornerShape(18.dp)) {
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
                            activeChatId = session.optString("id")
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
private fun SettingsGroupTitle(title: String) {
    Text(title.uppercase(), color = Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp, modifier = Modifier.padding(start = 5.dp, top = 7.dp))
}

@Composable
private fun SettingsItem(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector, tint: Color, onClick: () -> Unit) {
    Surface(color = Panel, shape = RoundedCornerShape(15.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Line), onClick = onClick) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(42.dp).clip(RoundedCornerShape(12.dp)).background(tint.copy(alpha = .15f)), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = tint, modifier = Modifier.size(21.dp))
            }
            Spacer(Modifier.width(13.dp))
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(title, color = Ink, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                Text(subtitle, color = Muted, fontSize = 10.sp)
            }
            Icon(Icons.Default.ChevronLeft, null, tint = Muted)
        }
    }
}

@Composable
private fun HomeHero(account: String, appLanguage: String, onAccount: () -> Unit) {
    val english = appLanguage == "en"
    Surface(color = Color(0xFF11152B), shape = RoundedCornerShape(24.dp), border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF34305E))) {
        Column(Modifier.fillMaxWidth().padding(17.dp), verticalArrangement = Arrangement.spacedBy(13.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("☀ KurdAI", color = Color.White, fontSize = 27.sp, fontWeight = FontWeight.ExtraBold)
                    Text(if (english) "Your Kurdish AI assistant" else "یاریدەدەری زیرەکی دەستکردی کوردی", color = Color(0xFFBFC5E4), fontSize = 11.sp)
                }
                Surface(color = Color(0xFF29204D), shape = CircleShape) {
                    Icon(Icons.Default.Notifications, null, tint = Color.White, modifier = Modifier.padding(10.dp).size(22.dp))
                }
            }
            Text(if (english) "Hello! What would you like to create?" else "سڵاو! دەتەوێت چی دروست بکەیت؟", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            Surface(color = Color(0xFF0B1022), shape = RoundedCornerShape(13.dp), onClick = onAccount, border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF45406C))) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.AccountCircle, null, tint = Cyan)
                    Spacer(Modifier.width(9.dp))
                    Text(account, color = Color(0xFFD7D9EA), fontSize = 11.sp, maxLines = 1, modifier = Modifier.weight(1f))
                    Icon(Icons.Default.ChevronLeft, null, tint = Pink)
                }
            }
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
        Text(title, fontSize = 22.sp, fontWeight = FontWeight.Bold, color = Ink)
        Text(subtitle, fontSize = 12.sp, color = Muted)
    }
}

@Composable
private fun HomeShortcut(
    title: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        modifier = modifier.height(145.dp),
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = Color.Transparent),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, accent.copy(alpha = .75f))
    ) {
        Column(
            Modifier.fillMaxSize().background(Brush.linearGradient(listOf(accent, accent.copy(red = (accent.red * .58f).coerceIn(0f,1f), green = (accent.green * .58f).coerceIn(0f,1f), blue = (accent.blue * .72f).coerceIn(0f,1f)), Color(0xFF11152D))))
                .padding(13.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Box(Modifier.size(45.dp).clip(RoundedCornerShape(13.dp)).background(Color.White.copy(alpha = .17f)), contentAlignment = Alignment.Center) {
                Icon(icon, null, tint = Color.White, modifier = Modifier.size(25.dp))
            }
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(title, fontWeight = FontWeight.Bold, color = Color.White, fontSize = 13.sp)
                Text(subtitle, color = Color(0xFFE2E4F8), fontSize = 10.sp, lineHeight = 14.sp)
            }
        }
    }
}
