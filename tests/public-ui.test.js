import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';

test('signed-in public accounts cannot expose owner generation and retain format/dialect choices',async()=>{
  const dom=new JSDOM(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),{url:'https://kurdai.net',runScripts:'outside-only'});
  const w=dom.window,$=id=>w.document.getElementById(id),calls=[];
  w.localStorage.setItem('kurdai_session_token','public-test-session');
  w.HTMLMediaElement.prototype.pause=w.HTMLMediaElement.prototype.load=()=>{};
  w.fetch=async(path,options)=>{
    calls.push(path);
    const data=path==='/api/me'?{email:'public@example.test',dailyCredits:30}:
      path==='/api/health'?{registrationConfigured:false}:
      path==='/api/video-capabilities'?{configured:true,accountAllowed:false,accountVerified:true}:{jobs:[]};
    return {ok:true,status:200,json:async()=>data};
  };
  w.eval(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'));
  await new Promise(resolve=>setTimeout(resolve,20));
  assert.equal($('longPanel').hidden,true);assert.equal($('generate').disabled,true);
  assert.equal($('nativeQuote').disabled,true);assert.equal($('registerBtn').disabled,true);
  $('generate').click();$('nativeQuote').click();
  assert.equal(calls.includes('/api/generate'),false);assert.equal(calls.includes('/api/video-quote'),false);
  assert.deepEqual(Array.from($('aspectRatio').options,o=>o.value),['16:9','9:16']);
  assert.deepEqual(Array.from($('language').options,o=>o.value),['sorani','badini','none']);
  assert.ok($('prompt').compareDocumentPosition($('referenceFields')) & w.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok($('referenceFields').compareDocumentPosition($('language')) & w.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.equal($('referenceImages').multiple,true);
  dom.window.close();
});

test('dialect recommendations choose existing routes without spending, exposing panels or changing extension inputs',async()=>{
 const dom=new JSDOM(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),{url:'https://kurdai.net',runScripts:'outside-only'});
 const w=dom.window,$=id=>w.document.getElementById(id),calls=[];
 w.fetch=async(path,options)=>{calls.push({path,options});return {ok:true,json:async()=>({})};};
 w.HTMLMediaElement.prototype.pause=w.HTMLMediaElement.prototype.load=()=>{};
 w.eval(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'));
 w.eval(readFileSync(new URL('../public/long-app.js',import.meta.url),'utf8'));
 await new Promise(resolve=>setTimeout(resolve,10));
 $('recommendSorani').click();assert.equal($('longPanel').hidden,true);
 $('recommendBadini').click();assert.equal($('model').value,'veo-3.1-lite-generate-preview');assert.equal($('language').value,'badini');
 $('videoMode').value='extend';$('model').value='veo-3.1-fast-generate-preview';$('recommendBadini').click();
 assert.equal($('videoMode').value,'extend');assert.equal($('model').value,'veo-3.1-fast-generate-preview');
 const before=$('prompt').value;$('recommendSorani').click();assert.equal($('prompt').value,before);
 assert.equal(calls.filter(c=>c.options?.method==='POST').length,0);
 dom.window.close();
});

test('public model selector exposes Pruna controls without enabling the legacy paid route or submitting',async()=>{
 const dom=new JSDOM(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'),{url:'https://kurdai.net',runScripts:'outside-only'});
 const w=dom.window,$=id=>w.document.getElementById(id),calls=[];
 w.fetch=async(path,options)=>{calls.push({path,options});return {ok:true,json:async()=>({})};};
 w.HTMLMediaElement.prototype.pause=w.HTMLMediaElement.prototype.load=()=>{};
 w.eval(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'));
 w.eval(readFileSync(new URL('../public/long-app.js',import.meta.url),'utf8'));
 await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal($('longPanel').hidden,true);
 $('model').value='p-video-2';$('model').dispatchEvent(new w.Event('change'));
 assert.equal($('longPanel').hidden,true); // owner-only long studio stays private to admins
 assert.equal($('generate').disabled,true);assert.equal($('nativeQuote').disabled,true);
 $('generate').click();$('nativeQuote').click();
 assert.equal(calls.filter(c=>c.options?.method==='POST').length,0);
 dom.window.close();
});


test('private admin entry points are absent from public navigation and excluded from crawlers',()=>{
 const index=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const admin=readFileSync(new URL('../public/admin.html',import.meta.url),'utf8');
 const video=readFileSync(new URL('../public/admin-video.html',import.meta.url),'utf8');
 const robots=readFileSync(new URL('../public/robots.txt',import.meta.url),'utf8');
 const sitemap=readFileSync(new URL('../public/sitemap.xml',import.meta.url),'utf8');
 assert.match(index,/<a id="adminNav" href="\/admin\.html" class="side-link" hidden><span>⚙<\/span> بەشی ئەدمین<\/a>/i);
 assert.doesNotMatch(index,/href=["']\/admin-video(?:\.html)?["']/i);
 assert.match(admin,/<meta name="robots" content="noindex,nofollow,noarchive">/i);
 assert.match(video,/<meta name="robots" content="noindex,nofollow,noarchive">/i);
 // Do not block crawlers in robots.txt: they must be able to read the noindex meta tags.
 assert.doesNotMatch(robots,/Disallow:\s*\/admin(?:-video)?(?:\.html)?/i);
 assert.doesNotMatch(sitemap,/\/admin(?:-video)?(?:\.html)?/i);
});
