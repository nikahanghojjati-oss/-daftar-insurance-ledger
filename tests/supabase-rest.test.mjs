import test from 'node:test';
import assert from 'node:assert/strict';
import {makePolicy} from '../dist/core.js';
import {SupabaseRest,CloudError} from '../dist/supabase-rest.js';
const USER='11111111-1111-4111-8111-111111111111';
const config={url:'https://example.supabase.co',publishableKey:'sb_publishable_test',ledgerId:'daftar-main-ledger'};
const customer={id:'customer-1',name:'مشتری آزمایشی',phone:'',notes:'',policies:[makePolicy({title:'بیمه',number:'1',total:'1000',down:'0',paymentDate:'1405/01/01',firstDate:'1405/02/15',count:'2',frequency:'monthly'})]};
function storage(){const values=new Map();return {values,getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};}
function json(data,status=200){return Response.json(data,{status});}
test('Supabase password login persists refresh access only after explicit ledger membership',async()=>{
 const store=storage(),calls=[];
 const client=new SupabaseRest({config,storage:store,fetcher:async(url,options)=>{calls.push({url,options});if(url.includes('/auth/v1/token'))return json({access_token:'access',refresh_token:'refresh',expires_in:3600,user:{id:USER}});if(url.includes('/ledger_members'))return json([{user_id:USER}]);throw Error('unexpected request');}});
 await client.signIn('owner@example.test','fictional-password');
 const saved=JSON.stringify([...store.values]);assert.match(saved,/refresh/);assert.doesNotMatch(saved,/fictional-password/);
 assert.equal(client.session().userId,USER);assert.equal(await client.token(),'access');
 assert.ok(calls.every(c=>c.options.headers.apikey==='sb_publishable_test'));
});
test('Supabase refuses a valid Auth user who is not a member and does not persist a session',async()=>{
 const store=storage(),client=new SupabaseRest({config,storage:store,fetcher:async url=>url.includes('/auth/v1/token')?json({access_token:'access',refresh_token:'refresh',user:{id:USER}}):json([])});
 await assert.rejects(client.signIn('other@example.test','fictional-password'),e=>e instanceof CloudError&&e.code==='DAFTAR_NOT_A_MEMBER');
 assert.equal(store.values.size,0);
});
test('Supabase reads schema metadata and validates customer envelopes',async()=>{
 const client=new SupabaseRest({config,storage:{getItem:()=>JSON.stringify({userId:USER,accessToken:'access',refreshToken:'refresh',expiresAt:Date.now()+60000})},fetcher:async url=>{
  if(url.includes('ledger_meta'))return json([{ledger_id:config.ledgerId,schema_version:2,currency:'rial',created_at:'2026-12-20T00:00:00Z'}]);
  if(url.includes('ledger_customers'))return json([{customer_id:customer.id,payload:customer,operation:'op-1',updated_at:'2026-12-20T00:00:01Z'}]);
  throw Error('unexpected request');
 }});
 assert.equal((await client.meta()).currency,'rial');
 const rows=await client.list('rial');assert.equal(rows.length,1);assert.deepEqual(rows[0].value,customer);assert.equal(rows[0].updateTime,'2026-12-20T00:00:01Z');
});
test('Supabase customer writes use the transactional compare-and-set RPC',async()=>{
 let call;
 const client=new SupabaseRest({config,storage:{getItem:()=>JSON.stringify({userId:USER,accessToken:'access',refreshToken:'refresh',expiresAt:Date.now()+60000})},fetcher:async(url,options)=>{call={url,options};return json([{customer_id:customer.id,payload:customer,operation:'op-2',updated_at:'2026-12-20T00:00:02Z'}]);}});
 const result=await client.put(customer,'2026-12-20T00:00:01Z','op-2');
 assert.equal(result.updateTime,'2026-12-20T00:00:02Z');assert.match(call.url,/rpc\/daftar_save_customer$/);
 const body=JSON.parse(call.options.body);assert.equal(body.p_ledger_id,config.ledgerId);assert.equal(body.p_expected_updated_at,'2026-12-20T00:00:01Z');assert.equal(body.p_operation,'op-2');
});
test('Supabase expired sessions refresh without retaining the password',async()=>{
 const store=storage();store.setItem('daftar.supabase.session.v1',JSON.stringify({userId:USER,accessToken:'old',refreshToken:'refresh',expiresAt:0}));
 const client=new SupabaseRest({config,storage:store,fetcher:async(url,options)=>{assert.match(url,/grant_type=refresh_token/);assert.equal(JSON.parse(options.body).refresh_token,'refresh');return json({access_token:'new',refresh_token:'rotated',expires_in:3600,user:{id:USER}});}});
 assert.equal(await client.token(),'new');assert.equal(client.session().refreshToken,'rotated');
});


test('Supabase schema locks writes behind the member-checked transactional RPC and seeds rial',async()=>{
 const fs=await import('node:fs/promises');
 const sql=await fs.readFile(new URL('../supabase/migrations/202612200001_daftar_backend.sql',import.meta.url),'utf8');
 assert.match(sql,/security definer/i);
 assert.match(sql,/set search_path = pg_catalog, public/i);
 assert.match(sql,/m\.ledger_id = p_ledger_id and m\.user_id = auth\.uid\(\)/);
 assert.match(sql,/revoke all on public\.ledger_meta, public\.ledger_members, public\.ledger_customers from anon, authenticated/i);
 assert.match(sql,/grant select on public\.ledger_meta, public\.ledger_members, public\.ledger_customers to authenticated/i);
 assert.doesNotMatch(sql,/grant insert, update on public\.ledger_customers to authenticated/i);
 assert.match(sql,/values \('daftar-main-ledger', 2, 'rial'\)/);
 assert.match(sql,/DAFTAR_STALE_VERSION/);
});
