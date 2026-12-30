import { handleBilling } from './billing.js';
import { handleFib, handleFastPay } from './fib.js';
import { spendingPolicy } from './spending.js';
import { handleVideo } from './video.js';
import { handleLong } from './long-video.js';
import { authLimit, authBody } from './auth-guard.js';
import { handleChat } from './chat.js';
import { handleImage } from './image.js';
import { isVideoAdmin } from './video-access.js';

/**
 * KurdAI API for Cloudflare Workers + D1.
 *
 * Required bindings:
 * DB - Cloudflare D1 database
 * ASSETS - Static website assets
 *
 * Required email secrets:
 * EMAIL_API_KEY - Resend API key
 * EMAIL_FROM - Verified sender email
 *
 * Public generation is blocked by the verified-owner boundary in each video API.
 * Auth requests have bounded bodies and shared D1 rate limits.
 */

const corsHeaders = {
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff'
};
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders
  });
}

const nowIso = () => new Date().toISOString();

const id = () => crypto.randomUUID();

async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);

  return [...new Uint8Array(digest)]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

async function passwordDigest(password, saltHex) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const salt = new Uint8Array(
    saltHex.match(/.{2}/g).map(x => parseInt(x, 16))
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    key,
    256
  );

  return [...new Uint8Array(bits)]
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function helsinkiDay(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Helsinki',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const p = Object.fromEntries(
    parts.map(x => [x.type, x.value])
  );

  return `${p.year}-${p.month}-${p.day}`;
}

async function sendVerificationEmail(env, email, token, requestUrl) {
  if (!env.EMAIL_API_KEY || !env.EMAIL_FROM) {
    throw new Error('Email provider is not configured');
  }

  const verifyUrl =
    `${new URL(requestUrl).origin}/api/verify?token=${encodeURIComponent(token)}`;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.EMAIL_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: 'Verify your KurdAI account',
      html: `
        <p>Welcome to KurdAI.</p>
        <p>
          <a href="${verifyUrl}">
            Verify your email
          </a>
        </p>
        <p>This link expires in 30 minutes.</p>
      `
    })
  });

  if (!response.ok) {
    const error = new Error('Email provider rejected the message');
    error.providerStatus = response.status;
    throw error;
  }
}

async function currentUser(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);

  if (!match) return null;

  const sessionHash = await sha256(match[1]);

  const row = await env.DB.prepare(`
    SELECT u.id, u.email, u.verified
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
    AND s.expires_at > ?
  `)
    .bind(sessionHash, nowIso())
    .first();

  return row || null;
}

async function handleChatHistory(request, env, user) {
  const headers = { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff' };
  const json = (body,status=200) => new Response(JSON.stringify(body),{status,headers});
  if (!user) return json({error:'بۆ ئەم کارە بچۆ ژوورەوە.'},401);
  try {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS chat_conversations (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      conversation_id TEXT NOT NULL,
      title TEXT NOT NULL,
      messages_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY(user_id, conversation_id)
    )`).run();
    if (request.method === 'GET') {
      const result = await env.DB.prepare(
        'SELECT conversation_id AS id, title, messages_json AS messagesJson, updated_at AS updated FROM chat_conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 30'
      ).bind(user.id).all();
      const conversations = (result.results || []).map(row => {
        let messages=[];
        try { messages=JSON.parse(row.messagesJson); } catch (_) {}
        return {id:row.id,title:row.title,messages,updated:row.updated};
      });
      return json({ok:true,conversations});
    }
    if (request.method !== 'POST') return json({error:'تەنها GET و POST پەسەندن.'},405);
    const raw=await request.text();
    if (raw.length>65000) return json({error:'مێژووی چات زۆر گەورەیە.'},413);
    const body=JSON.parse(raw);
    if (!body || typeof body !== 'object' || !Array.isArray(body.conversations) || body.conversations.length>30) return json({error:'داتای مێژووی چات دروست نییە.'},400);
    const statements=[];
    for (const item of body.conversations) {
      if (!item || typeof item.id!=='string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(item.id) || typeof item.title!=='string' || !Array.isArray(item.messages) || item.messages.length>30) return json({error:'یەکێک لە چاتەکان دروست نییە.'},400);
      const messages=[];
      for (const message of item.messages) {
        if (!message || !['user','assistant'].includes(message.role) || typeof message.content!=='string' || message.content.length>2000) return json({error:'ناوەڕۆکی چات دروست نییە.'},400);
        messages.push({role:message.role,content:message.content});
      }
      const title=item.title.trim().slice(0,120) || 'KurdAI Chat';
      const updated=Number.isFinite(item.updated) ? Math.floor(item.updated) : Date.now();
      statements.push(env.DB.prepare(`INSERT INTO chat_conversations (user_id,conversation_id,title,messages_json,updated_at)
        VALUES (?,?,?,?,?) ON CONFLICT(user_id,conversation_id) DO UPDATE SET
        title=excluded.title,messages_json=excluded.messages_json,updated_at=excluded.updated_at`)
        .bind(user.id,item.id,title,JSON.stringify(messages),updated));
    }
    if (statements.length) await env.DB.batch(statements);
    // The submitted list is the caller's complete 30-chat snapshot; remove older rows
    // that fell out of the local history limit, without touching another account.
    if (body.conversations.length) {
      const ids=body.conversations.map(item=>item.id);
      const placeholders=ids.map(()=>'?').join(',');
      await env.DB.prepare(`DELETE FROM chat_conversations WHERE user_id=? AND conversation_id NOT IN (${placeholders})`)
        .bind(user.id,...ids).run();
    } else {
      await env.DB.prepare('DELETE FROM chat_conversations WHERE user_id=?').bind(user.id).run();
    }
    return json({ok:true,saved:statements.length});
  } catch (error) {
    if (error instanceof SyntaxError) return json({error:'JSON دروست نییە.'},400);
    console.error('KurdAI chat history failed',{name:error?.name||'Error'});
    return json({error:'پاشەکەوتکردنی مێژووی چات سەرکەوتوو نەبوو.'},503);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: corsHeaders
      });
    }

    const url = new URL(request.url);

    try {
      // Serve the KurdAI website.
      if (!url.pathname.startsWith('/api/')) {
        if (!env.ASSETS) {
          return new Response(
            'KurdAI static assets binding is not configured.',
            { status: 503 }
          );
        }

        return env.ASSETS.fetch(request);
      }

      if (url.pathname === '/api/health' && request.method === 'GET') {
        // A binding can exist while its database has no tables or an old schema.
        // Validate column names without reading or returning any account records.
        const missingSchema = [];
        if (env.DB) for (const [table, columns] of [
          ['users', 'id,email,password_hash,verified,created_at'],
          ['verification_tokens', 'token_hash,user_id,expires_at,created_at'],
          ['sessions', 'token_hash,user_id,expires_at,created_at'],
          ['credit_ledger', 'id,user_id,amount,reason,local_day,created_at']
        ]) {
          try { await env.DB.prepare(`SELECT ${columns} FROM ${table} LIMIT 0`).first(); }
          catch { missingSchema.push(table); }
        }
        const databaseReady = !!env.DB && missingSchema.length === 0;
        // Configuration names only: never expose the key, sender or account data.
        const missingEmailConfiguration = ['EMAIL_API_KEY','EMAIL_FROM'].filter(name=>!env[name]);
        return json({ ok: databaseReady && !!env.ASSETS, service: 'KurdAI API',
          version: 'public-readiness-v5', databaseConfigured: !!env.DB,
          databaseReady, missingSchema,
          assetsConfigured: !!env.ASSETS,
          registrationConfigured:databaseReady && missingEmailConfiguration.length===0,
          missingEmailConfiguration,
          emailDeliveryVerified:false,
          publicVideoEnabled:false,
          videoConfigured: !!env.GEMINI_API_KEY && env.VIDEO_GENERATION_ENABLED === 'true' && spendingPolicy(env).enabled
        }, databaseReady && env.ASSETS ? 200 : 503);
      }
      if (url.pathname === '/api/admin/users' && request.method === 'GET') {
        if (!env.DB) return json({error:'Database unavailable.'},503);
        const admin = await currentUser(request, env);
        if (!isVideoAdmin(env, admin)) return json({error:'Admin access required.'},403);
        const search = (url.searchParams.get('q') || '').trim().slice(0,120);
        const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 50));
        const rows = await env.DB.prepare(`
          SELECT u.id,u.email,u.verified,u.created_at AS createdAt,
            (SELECT COUNT(*) FROM sessions s WHERE s.user_id=u.id AND s.expires_at>?) AS activeSessions,
            (SELECT COALESCE(SUM(c.amount),0) FROM credit_ledger c WHERE c.user_id=u.id) AS credits
          FROM users u
          WHERE (?='' OR u.email LIKE ?)
          ORDER BY u.created_at DESC LIMIT ?
        `).bind(nowIso(), search, '%' + search.replaceAll('%','\\%').replaceAll('_','\\_') + '%', limit).all();
        return json({ok:true,currentAdminId:admin.id,users:rows.results||[]});
      }
      if (url.pathname === '/api/admin/users/revoke-sessions' && request.method === 'POST') {
        if (!env.DB) return json({error:'Database unavailable.'},503);
        const admin = await currentUser(request, env);
        if (!isVideoAdmin(env, admin)) return json({error:'Admin access required.'},403);
        let body;
        try { body = await authBody(request); } catch { return json({error:'Invalid request body.'},400); }
        const userId = String(body.userId || '');
        if (!userId || userId.length > 128) return json({error:'A valid user ID is required.'},400);
        if (userId === admin.id) return json({error:'You cannot revoke your own administrator session here.'},400);
        const result = await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(userId).run();
        return json({ok:true,revoked:result.meta?.changes||0});
      }
      if (url.pathname === '/api/admin/overview' && request.method === 'GET') {
        if (!env.DB) return json({error:'Database unavailable.'},503);
        const admin = await currentUser(request, env);
        if (!isVideoAdmin(env, admin)) return json({error:'Admin access required.'},403);
        const [users, verified, credits, recentUsers] = await Promise.all([
          env.DB.prepare('SELECT COUNT(*) AS total FROM users').first(),
          env.DB.prepare('SELECT COUNT(*) AS total FROM users WHERE verified=1').first(),
          env.DB.prepare('SELECT COALESCE(SUM(amount),0) AS total FROM credit_ledger').first(),
          env.DB.prepare('SELECT email,verified,created_at AS createdAt FROM users ORDER BY created_at DESC LIMIT 10').all()
        ]);
        let video = {total:0,ready:0,failed:0,recent:[]};
        try {
          const [counts,recent] = await Promise.all([
            env.DB.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status='ready' THEN 1 ELSE 0 END) AS ready, SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed FROM video_jobs").first(),
            env.DB.prepare("SELECT j.status,j.model,j.duration,j.created_at AS createdAt,u.email FROM video_jobs j JOIN users u ON u.id=j.user_id ORDER BY j.created_at DESC LIMIT 10").all()
          ]);
          video = {total:counts?.total||0,ready:counts?.ready||0,failed:counts?.failed||0,recent:recent.results||[]};
        } catch {}
        let billing = {orders:0,paid:0,revenueCents:0};
        try {
          const row=await env.DB.prepare("SELECT COUNT(*) AS orders,SUM(CASE WHEN status='paid' THEN 1 ELSE 0 END) AS paid,SUM(CASE WHEN status='paid' THEN amount_cents ELSE 0 END) AS revenueCents FROM billing_orders").first();
          billing={orders:row?.orders||0,paid:row?.paid||0,revenueCents:row?.revenueCents||0};
        } catch {}
        return json({ok:true,generatedAt:nowIso(),users:{total:users?.total||0,verified:verified?.total||0},creditsIssued:credits?.total||0,
          video,billing, recentUsers:recentUsers.results||[],
          controls:{videoGenerationEnabled:env.VIDEO_GENERATION_ENABLED==='true',publicVideoEnabled:env.PUBLIC_VIDEO_ENABLED==='true',
            stripeMode:env.STRIPE_MODE||'not-configured',checkoutEnabled:env.STRIPE_CHECKOUT_ENABLED==='true',
            billableRequestsEnabled:env.BILLABLE_REQUESTS_ENABLED==='true',apiMaxJobUSD:env.API_MAX_JOB_USD||'0',apiMaxDayUSD:env.API_MAX_DAY_USD||'0'}});
      }
      if (url.pathname.startsWith('/api/image')) {
        const user = env.DB ? await currentUser(request, env) : null;
        return handleImage(request, env, user);
      }
      if (url.pathname === '/api/chat') return handleChat(request, env);
      if (url.pathname === '/api/chat-history') {
        if (!env.DB) return new Response(JSON.stringify({error:'خزمەتی مێژووی چات بەردەست نییە.'}),{status:503,headers:corsHeaders});
        const user=await currentUser(request,env);
        return handleChatHistory(request,env,user);
      }
      if (url.pathname.startsWith('/api/fib/')) return handleFib(request);
      if (url.pathname.startsWith('/api/fastpay/')) return handleFastPay(request, env);
      if (url.pathname.startsWith('/api/billing/')) {
        const user=url.pathname==='/api/billing/webhook'?null:env.DB?await currentUser(request,env):null;
        return handleBilling(request,env,user);
      }
      if (env.DB && request.method === 'POST' && ['/api/generate','/api/video-quote','/api/long/quote','/api/long/start','/api/long/smoke','/api/admin/video/quote','/api/admin/video/start','/api/admin/video/smoke'].includes(url.pathname)) {
        const retry = await authLimit(request,env.DB,'video-write');
        if (retry) return new Response(JSON.stringify({error:'Too many video requests. Try again later.'}), {
          status:429,headers:{...corsHeaders,'Retry-After':String(retry)}});
      }
      if (url.pathname.startsWith('/api/admin/video/')) {
        const admin = env.DB ? await currentUser(request, env) : null;
        if (!isVideoAdmin(env, admin)) return json({error:'Admin access required.'},403);
        const suffix = url.pathname.slice('/api/admin/video'.length);
        if (!['/capabilities','/quote','/start','/status','/file','/jobs','/smoke'].includes(suffix))
          return json({error:'Unknown admin video route.'},404);
        const target = new URL(request.url);
        target.pathname = '/api/long' + suffix;
        return handleLong(new Request(target.toString(), request), env, admin);
      }
      if (url.pathname.startsWith('/api/long/')) {
        const user = env.DB ? await currentUser(request, env) : null;
        return handleLong(request, env, user);
      }
      if (['/api/generate', '/api/video-quote', '/api/video-status', '/api/video-file', '/api/video-jobs', '/api/video-capabilities'].includes(url.pathname)) {
        const user = env.DB ? await currentUser(request, env) : null;
        return handleVideo(request, env, user);
      }

      if (!env.DB) {
        return json({
          error: 'D1 database binding DB is not configured.'
        }, 503);
      }

      if(request.method==='POST' && ['/api/register','/api/login'].includes(url.pathname)) {
        const retry=await authLimit(request,env.DB,url.pathname);
        if(retry) return new Response(JSON.stringify({error:'Too many attempts. Try again later.'}),{
          status:429,headers:{...corsHeaders,'Retry-After':String(retry)}});
      }

      // Register.
      if (
        url.pathname === '/api/register' &&
        request.method === 'POST'
      ) {
        const body = await authBody(request);

        const email = String(body.email || '')
          .trim()
          .toLowerCase();

        const password = String(body.password || '');

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return json({
            error: 'Enter a valid email address.'
          }, 400);
        }

        if (password.length < 12) {
          return json({
            error: 'Use a password with at least 12 characters.'
          }, 400);
        }

        // Do not create an account until email delivery
        // has been configured.
        if (!env.EMAIL_API_KEY || !env.EMAIL_FROM) {
          console.error('Registration unavailable: email configuration missing');

          return json({
            error: 'Registration is not available yet. Email verification is not configured.'
          }, 503);
        }

        const userId = id();

        const salt = crypto.getRandomValues(
          new Uint8Array(16)
        );

        const saltHex = [...salt]
          .map(b => b.toString(16).padStart(2, '0'))
          .join('');

        const passwordHash = await passwordDigest(
          password,
          saltHex
        );

        const token =
          `${id()}${id().replaceAll('-', '')}`;

        const tokenHash = await sha256(token);
        const created = nowIso();

        let registrationStage = 'user';
        try {
          const inserted = await env.DB.prepare(`
            INSERT OR IGNORE INTO users
            (id, email, password_hash, verified, created_at)
            VALUES (?, ?, ?, ?, ?)
          `)
            .bind(
              userId,
              email,
              `${saltHex}:${passwordHash}`,
              0,
              created
            )
            .run();

          if (inserted.meta.changes === 0) return json({
            code:'ACCOUNT_ALREADY_EXISTS',
            error:'An account already exists for this email. Sign in instead.'
          },409);

          registrationStage = 'verification_token';
          await env.DB.prepare(`
            INSERT INTO verification_tokens
            (token_hash, user_id, expires_at, created_at)
            VALUES (?, ?, ?, ?)
          `)
            .bind(
              tokenHash,
              userId,
              new Date(
                Date.now() + 30 * 60 * 1000
              ).toISOString(),
              created
            )
            .run();

          registrationStage = 'email';
          await sendVerificationEmail(
            env,
            email,
            token,
            request.url
          );

        } catch (e) {
          const code = registrationStage === 'email' ? 'REGISTRATION_EMAIL_FAILED' : 'REGISTRATION_DATABASE_FAILED';
          console.error('Registration failed', {code,stage:registrationStage,errorType:e.name,
            ...(Number.isInteger(e.providerStatus) ? {providerStatus:e.providerStatus} : {})});

          await env.DB.prepare(
            'DELETE FROM users WHERE id=? AND verified=0'
          )
            .bind(userId)
            .run()
            .catch(() => {});

          return json({
            code,
            error:registrationStage === 'email'
              ? 'Verification email could not be sent. The operator must check email delivery.'
              : 'Account storage is unavailable. The operator must check the database schema.'
          }, 503);
        }

        return json({
          ok: true,
          message: 'Check your email for the verification link.'
        }, 201);
      }

      // Verify email.
      if (
        url.pathname === '/api/verify' &&
        request.method === 'GET'
      ) {
        const token =
          url.searchParams.get('token') || '';

        if (!token || token.length > 200) {
          return json({
            error: 'Invalid verification link.'
          }, 400);
        }

        const tokenHash = await sha256(token);

        const row = await env.DB.prepare(`
          SELECT user_id, expires_at
          FROM verification_tokens
          WHERE token_hash = ?
        `)
          .bind(tokenHash)
          .first();

        if (!row || row.expires_at < nowIso()) {
          return json({
            error: 'This verification link is invalid or expired.'
          }, 400);
        }

        await env.DB.prepare(
          'UPDATE users SET verified=1 WHERE id=?'
        )
          .bind(row.user_id)
          .run();

        await env.DB.prepare(
          'DELETE FROM verification_tokens WHERE user_id=?'
        )
          .bind(row.user_id)
          .run();

        return new Response(
          `<!doctype html>
          <html lang="en">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width">
            <title>KurdAI</title>
          </head>
          <body style="font-family:system-ui;text-align:center;padding:3rem">
            <h1>Email verified</h1>
            <p>Your KurdAI email is verified.</p>
            <p>You can now return to KurdAI and log in.</p>
          </body>
          </html>`,
          {
            headers: {
              'Content-Type': 'text/html; charset=utf-8'
            }
          }
        );
      }

      // Login.
      if (
        url.pathname === '/api/login' &&
        request.method === 'POST'
      ) {
        const body = await authBody(request);

        const email = String(body.email || '')
          .trim()
          .toLowerCase();

        const password = String(body.password || '');

        const user = await env.DB.prepare(`
          SELECT id, email, password_hash, verified
          FROM users
          WHERE email = ?
        `)
          .bind(email)
          .first();

        if (!user) {
          return json({
            error: 'Email or password is incorrect.'
          }, 401);
        }

        const [saltHex, storedHash] =
          user.password_hash.split(':');

        const candidate = await passwordDigest(
          password,
          saltHex
        );

        if (candidate !== storedHash) {
          return json({
            error: 'Email or password is incorrect.'
          }, 401);
        }

        if (!user.verified) {
          // Only a correct password can request another verification message.
          // A shared account counter also bounds requests across different IPs.
          const retry = await authLimit(request, env.DB, 'verification:' + user.id);
          if (retry) return json({
            error: 'Too many attempts. Try again later.'
          }, 429);
          const recent = await env.DB.prepare(
            'SELECT created_at FROM verification_tokens WHERE user_id=? ORDER BY created_at DESC LIMIT 1'
          ).bind(user.id).first();
          if (recent && Date.parse(recent.created_at) > Date.now() - 60000) {
            return json({code:'VERIFICATION_PENDING',
              error:'نامەی پشتڕاستکردنەوە نێردراوە؛ ئیمەیڵەکەت بپشکنە، بەشی Spam ـیش ببینە.'},403);
          }
          if (!env.EMAIL_API_KEY || !env.EMAIL_FROM) return json({
            code:'VERIFICATION_EMAIL_UNAVAILABLE',
            error:'ناردنی نامەی پشتڕاستکردنەوە ئێستا بەردەست نییە.'
          },503);
          const verificationToken = id() + id().replaceAll('-', '');
          const verificationHash = await sha256(verificationToken);
          await env.DB.prepare(
            'INSERT INTO verification_tokens (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)'
          ).bind(verificationHash,user.id,new Date(Date.now()+30*60000).toISOString(),nowIso()).run();
          try {
            await sendVerificationEmail(env,user.email,verificationToken,request.url);
          } catch (e) {
            await env.DB.prepare('DELETE FROM verification_tokens WHERE token_hash=?')
              .bind(verificationHash).run();
            console.error('Verification resend failed',{errorType:e.name});
            return json({code:'VERIFICATION_EMAIL_FAILED',
              error:'نامەکە نەنێردرا؛ تکایە دواتر هەوڵ بدەرەوە.'},503);
          }
          return json({code:'VERIFICATION_SENT',
            error:'نامەی پشتڕاستکردنەوە نێردرا؛ ئیمەیڵەکەت بکەرەوە و کرتە لە لینکەکە بکە.'},403);
        }

        const session =
          `${id()}${id().replaceAll('-', '')}`;

        await env.DB.prepare(`
          INSERT INTO sessions
          (token_hash, user_id, expires_at, created_at)
          VALUES (?, ?, ?, ?)
        `)
          .bind(
            await sha256(session),
            user.id,
            new Date(
              Date.now() + 7 * 86400000
            ).toISOString(),
            nowIso()
          )
          .run();

        return json({
          ok: true,
          token: session,
          email: user.email
        });
      }

      // Logout.
      if (
        url.pathname === '/api/logout' &&
        request.method === 'POST'
      ) {
        const auth =
          request.headers.get('Authorization') || '';

        const match =
          auth.match(/^Bearer\s+(.+)$/i);

        if (match) {
          await env.DB.prepare(
            'DELETE FROM sessions WHERE token_hash=?'
          )
            .bind(await sha256(match[1]))
            .run();
        }

        return json({ ok: true });
      }

      // Current user and daily credits.
      if (
        url.pathname === '/api/me' &&
        request.method === 'GET'
      ) {
        const user = await currentUser(
          request,
          env
        );

        if (!user) {
          return json({
            error: 'Please log in.'
          }, 401);
        }

        const day = helsinkiDay();

        const grantId =
          `daily:${user.id}:${day}`;

        await env.DB.prepare(`
          INSERT OR IGNORE INTO credit_ledger
          (id, user_id, amount, reason, local_day, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `)
          .bind(
            grantId,
            user.id,
            30,
            'daily_grant',
            day,
            nowIso()
          )
          .run();

        const total = await env.DB.prepare(`
          SELECT COALESCE(SUM(amount), 0) AS credits
          FROM credit_ledger
          WHERE user_id = ?
          AND local_day = ?
        `)
          .bind(user.id, day)
          .first();

        return json({
          email: user.email,
          verified: !!user.verified,
          dailyCredits: total.credits,
          localDay: day
        });
      }
   
   return json({
        error: 'Not found.'
      }, 404);

    } catch (e) {
      if([400,413,415].includes(e.status)) return json({error:e.message},e.status);
      console.error('KurdAI server error', {route:url.pathname,errorType:e.name});

      return json({
        error: 'Unexpected server error.'
      }, 500);
    }
  }
};

// Trigger KurdAI Cloudflare build
