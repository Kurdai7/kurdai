import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('public homepage exposes only the approved chat and image tools in the launch view',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  assert.match(html,/class="public-tools"/);
  assert.match(html,/href="\/chat\.html"/);
  assert.match(html,/href="\/image\.html"/);
  assert.match(html,/Public beta launch scope: keep only verified public tools visible/);
  const stylesheet=html.indexOf('/studio.css');
  const visibility=html.indexOf('id="public-beta-visibility"');
  assert.ok(visibility>stylesheet,'public beta visibility rules must load after studio.css');
  assert.match(html,/html body #studio\.workspace,\s*html body #preview\{display:none!important\}/,'only the video studio and preview should be hidden');
  for(const selector of ['.dashboard-sidebar','.dashboard-shortcuts','.studio-nav','#recentProjects','#fibPaymentPanel','#billingPanel','#longPanel','.features']){
    assert.ok(!html.slice(visibility).includes(selector),`public beta override must not hide ${selector}`);
  }
  assert.ok(!html.includes('هەژمار و ستۆدیۆ بەردەستن'),'public status must not claim the hidden studio is available');
  assert.match(html,/id="account"/);
});
