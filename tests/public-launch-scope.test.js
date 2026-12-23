import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('public homepage exposes only the approved chat and image tools in the launch view',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  assert.match(html,/class="public-tools"/);
  assert.match(html,/href="\/chat\.html"/);
  assert.match(html,/href="\/image\.html"/);
  assert.match(html,/Public beta launch scope: keep only verified public tools visible/);
  assert.match(html,/#studio\.workspace,#preview\s*\{\s*display:none!important\s*\}/,'video studio and preview must override earlier studio visibility rules');
  for(const selector of ['.workspace','#fibPaymentPanel','#billingPanel','#longPanel','.dashboard-sidebar']){
    assert.ok(html.includes(selector),`missing launch-scope hide rule: ${selector}`);
  }
  const stylesheet=html.indexOf('/studio.css');
  const visibility=html.indexOf('id="public-beta-visibility"');
  assert.ok(visibility>stylesheet,'public beta visibility rules must load after studio.css');
  for(const selector of ['html body #studio.workspace','html body #preview','html body .dashboard-sidebar','html body .dashboard-shortcuts','html body .studio-nav','html body #recentProjects','html body #fibPaymentPanel','html body #billingPanel','html body #longPanel','html body .features']){
    assert.ok(html.includes(selector),`missing final visibility override: ${selector}`);
  }
  assert.ok(!html.includes('هەژمار و ستۆدیۆ بەردەستن'),'public status must not claim the hidden studio is available');
  assert.match(html,/id="account"/);
});
