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
  assert.match(html,/id="account"/);
});
