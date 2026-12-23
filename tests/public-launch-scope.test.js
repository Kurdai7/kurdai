import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('public homepage exposes only the approved chat and image tools in the launch view',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  assert.match(html,/class="public-tools"/);
  assert.match(html,/href="\/chat\.html"/);
  assert.match(html,/href="\/image\.html"/);
  assert.match(html,/id="account"/);
  assert.doesNotMatch(html,/id="public-beta-visibility"/,'no broad public-beta visibility override should hide the dashboard');
  assert.doesNotMatch(html,/#studio\.workspace,#preview\s*\{\s*display:none!important\s*\}/,'studio should remain visible as before');

});
