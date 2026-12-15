package net.kurdai.app

import android.app.Activity
import android.os.Bundle
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import android.graphics.BitmapFactory
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.util.concurrent.TimeUnit

private val KurdGreen = Color(0xFF103B2D)
private val KurdGold = Color(0xFFD8B64C)
private val KurdCream = Color(0xFFF7F8F3)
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
                primary = KurdGreen, secondary = KurdGold, background = KurdCream,
                surface = Color.White
            )) {
                KurdAIApp(
                    initialToken = prefs.getString("token", null),
                    saveToken = { value -> prefs.edit().putString("token", value).apply() },
                    clearToken = { prefs.edit().remove("token").apply() }
                )
            }
        }
    }
}

private suspend fun api(path: String, body: JSONObject? = null, token: String? = null): JSONObject =
    withContext(Dispatchers.IO) {
        val builder = Request.Builder().url("https://kurdai.net$path")
            .header("Accept", "application/json")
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
    var account by remember { mutableStateOf("") }
    var accountMessage by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var chatInput by remember { mutableStateOf("") }
    var chatAnswer by remember { mutableStateOf("") }
    var imagePrompt by remember { mutableStateOf("") }
    var generatedImage by remember { mutableStateOf<android.graphics.Bitmap?>(null) }
    var notice by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    LaunchedEffect(token) {
        if (token != null) {
            try {
                val me = api("/api/me", token = token)
                account = me.optString("email") + " · کرێدیتی ئەمڕۆ: " + me.optInt("dailyCredits")
            } catch (e: Exception) {
                account = e.message ?: "هەژمار بەردەست نییە"
            }
        } else account = "بۆ بەکارهێنانی هەژمار، بچۆ ژوورەوە"
    }

    Scaffold(
        containerColor = KurdCream,
        topBar = {
            Column(Modifier.fillMaxWidth().background(KurdGreen).padding(horizontal = 20.dp, vertical = 16.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("KurdAI", color = Color.White, fontSize = 26.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.width(10.dp))
                    Text("داهێنان بە زمانی کوردی", color = Color.White.copy(alpha = .85f), fontSize = 13.sp)
                }
                Spacer(Modifier.height(5.dp))
                Box(Modifier.fillMaxWidth().height(3.dp).background(KurdGold, RoundedCornerShape(4.dp)))
            }
        },
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                NavigationBarItem(selected = page == "home", onClick = { page = "home" }, icon = { Icon(Icons.Default.Home, null) }, label = { Text("ماڵەوە") })
                NavigationBarItem(selected = page == "chat", onClick = { page = "chat" }, icon = { Icon(Icons.Default.Chat, null) }, label = { Text("چات") })
                NavigationBarItem(selected = page == "image", onClick = { page = "image" }, icon = { Icon(Icons.Default.Image, null) }, label = { Text("وێنە") })
                NavigationBarItem(selected = page == "account", onClick = { page = "account" }, icon = { Icon(Icons.Default.Person, null) }, label = { Text("هەژمار") })
            }
        }
    ) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            when (page) {
                "home" -> {
                    Text("بەخێربێیت بۆ KurdAI", fontSize = 23.sp, fontWeight = FontWeight.Bold, color = KurdGreen)
                    Text("ئامرازەکانی داهێنان بە زمانی کوردی لە یەک شوێندا.", color = Color.DarkGray)
                    HomeTile("چاتی زیرەکی KurdAI", "پرسیار بکە، وەڵام وەربگرە و وەرگێڕان بکە.", Icons.Default.Chat) { page = "chat" }
                    HomeTile("دروستکردنی وێنە", "بیرۆکەکەت بکە بە وێنە.", Icons.Default.Image) { page = "image" }
                    HomeTile("ستۆدیۆی ڤیدیۆ", "دروستکردنی ڤیدیۆی کوردی.", Icons.Default.Movie) { notice = "بەشی ڤیدیۆی ئەپی سەربەخۆ هێشتا پێویستی بە گواستنەوەی تەواوی API و تاقیکردنەوە هەیە." }
                    HomeTile("هەژماری من", account, Icons.Default.Person) { page = "account" }
                    if (notice.isNotBlank()) Text(notice, color = KurdGreen)
                }
                "account" -> {
                    Text("هەژماری KurdAI", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = KurdGreen)
                    Text(account)
                    if (token == null) {
                        OutlinedTextField(email, { email = it }, label = { Text("ئیمەیڵ") }, modifier = Modifier.fillMaxWidth(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), singleLine = true)
                        OutlinedTextField(password, { password = it }, label = { Text("وشەی نهێنی") }, modifier = Modifier.fillMaxWidth(), visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password), singleLine = true)
                        Button(onClick = {
                            scope.launch {
                                busy = true; accountMessage = ""
                                try {
                                    val data = api("/api/login", JSONObject().put("email", email.trim()).put("password", password))
                                    val newToken = data.optString("token")
                                    if (newToken.isBlank()) throw IOException("توکنی چوونەژوورەوە وەرنەگیرا.")
                                    token = newToken; saveToken(newToken); password = ""; accountMessage = "بە سەرکەوتوویی چوویتە ژوورەوە."
                                } catch (e: Exception) { accountMessage = e.message ?: "هەڵەیەک ڕوویدا." }
                                busy = false
                            }
                        }, enabled = !busy && email.isNotBlank() && password.isNotBlank(), modifier = Modifier.fillMaxWidth()) {
                            Text(if (busy) "چاوەڕێ بکە..." else "چوونەژوورەوە")
                        }
                        Text("دروستکردنی ئەکاونت لە ئەپدا تا ئێستا نەخراوەتە کار؛ دەتوانیت ئەکاونتی خۆت لە KurdAI.net دروست بکەیت.")
                    } else {
                        Button(onClick = {
                            val old = token
                            token = null; clearToken(); account = "چوویتە دەرەوە"
                            scope.launch { try { api("/api/logout", JSONObject(), old) } catch (_: Exception) {} }
                        }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = KurdGreen)) { Text("دەرچوون") }
                    }
                    if (accountMessage.isNotBlank()) Text(accountMessage, color = KurdGreen)
                }
                "chat" -> {
                    Text("چاتی KurdAI", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = KurdGreen)
                    Text("وەڵام بە زمانی هەمان نامەکەت وەردەگریت.")
                    OutlinedTextField(chatInput, { chatInput = it }, label = { Text("نامەکەت بنووسە...") }, modifier = Modifier.fillMaxWidth(), minLines = 4)
                    Button(onClick = {
                        scope.launch {
                            busy = true; chatAnswer = ""
                            try {
                                val data = api("/api/chat", JSONObject().put("message", chatInput.trim()).put("mode", "chat").put("language", "auto").put("history", org.json.JSONArray()))
                                chatAnswer = data.optString("answer", "وەڵام وەرنەگیرا.")
                            } catch (e: Exception) { chatAnswer = e.message ?: "چات بەردەست نییە." }
                            busy = false
                        }
                    }, enabled = !busy && chatInput.isNotBlank(), modifier = Modifier.fillMaxWidth()) { Text(if (busy) "چاوەڕێ بکە..." else "ناردن") }
                    if (chatAnswer.isNotBlank()) Surface(shape = RoundedCornerShape(14.dp), color = Color.White, modifier = Modifier.fillMaxWidth()) { Text(chatAnswer, Modifier.padding(16.dp)) }
                }
                "image" -> {
                    Text("دروستکردنی وێنە", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = KurdGreen)
                    Text("بۆ دروستکردنی وێنە، پێویستە بە ئەکاونتی پشتڕاستکراوەوە بچیتە ژوورەوە.")
                    OutlinedTextField(imagePrompt, { imagePrompt = it }, label = { Text("وەسفی وێنەکە بنووسە") }, modifier = Modifier.fillMaxWidth(), minLines = 3)
                    Button(onClick = {
                        scope.launch {
                            busy = true; notice = ""
                            try {
                                if (token == null) throw IOException("سەرەتا بچۆ ژوورەوە.")
                                val data = api("/api/image", JSONObject().put("prompt", imagePrompt.trim()), token)
                                val encoded = data.optString("image").substringAfter("base64,", "")
                                val bytes = Base64.decode(encoded, Base64.DEFAULT)
                                generatedImage = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                                notice = if (generatedImage != null) "وێنەکە دروست کرا." else "وێنەکە نەخوێندرایەوە."
                            } catch (e: Exception) { notice = e.message ?: "خزمەتی وێنە بەردەست نییە." }
                            busy = false
                        }
                    }, enabled = !busy && imagePrompt.isNotBlank(), modifier = Modifier.fillMaxWidth()) { Text(if (busy) "وێنەکە دروست دەکرێت..." else "دروستکردنی وێنە") }
                    if (notice.isNotBlank()) Text(notice, color = KurdGreen)
                    generatedImage?.let { bitmap -> Image(bitmap.asImageBitmap(), contentDescription = "KurdAI generated image", modifier = Modifier.fillMaxWidth().heightIn(max = 420.dp)) }
                }
            }
        }
    }
}

@Composable
private fun HomeTile(title: String, subtitle: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    Card(onClick = onClick, modifier = Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = Color.White), elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, contentDescription = null, tint = KurdGreen, modifier = Modifier.size(32.dp))
            Spacer(Modifier.width(14.dp))
            Column(Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.Bold, color = KurdGreen)
                Text(subtitle, fontSize = 13.sp, color = Color.DarkGray)
            }
            Icon(Icons.Default.ChevronLeft, contentDescription = null, tint = KurdGreen)
        }
    }
}
