const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const http=require('node:http');
const root=path.resolve(__dirname,'..');
const out=path.resolve(process.env.BROWSER_EVIDENCE_DIR||path.join(root,'browser-evidence'));
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const server=http.createServer(async(req,res)=>{
  try{
   const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   const file=path.resolve(root,'dist','.'+(name==='/'?'/index.html':name));
   if(!file.startsWith(path.join(root,'dist')+path.sep)){res.writeHead(403);return res.end();}
   const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.woff2':'font/woff2'};
   res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
   res.end(await fs.readFile(file));
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+'/';
 const core=await import(root+'/dist/core.js');
 const {SUPABASE}=await import(root+'/dist/supabase-config.js');
 const LEDGER_ID=SUPABASE.ledgerId;
 const OWNER='11111111-1111-4111-8111-111111111111';
 const FATHER='22222222-2222-4222-8222-222222222222';
 const customer={id:'browser-customer',name:'مشتری آزمایشی',phone:'',notes:'',policies:[core.makePolicy({title:'بیمه آزمایشی',number:'TEST',total:'1000000',down:'0',paymentDate:'1405/01/01',firstDate:'1405/02/15',count:'3',frequency:'monthly'})]};
 const initialA={...core.emptyLedger('toman'),customers:[customer],revision:'initial-business',updatedAt:'2026-11-07T10:00:00Z'};
 const initialB=core.emptyLedger('toman');
 const rows=new Map();let version=0,puts=0,refreshes=0,signins=0;
 const versionTime=()=>new Date(Date.UTC(2026,10,7,12,0,version++)).toISOString();
 const rowFor=(id)=>{const r=rows.get(id);return r?{customer_id:id,payload:r.payload,operation:r.operation,updated_at:r.updated_at}:null;};
 const bearer=req=>(req.headers().authorization||'').replace(/^Bearer\\s+/i,'');
 const userFromToken=token=>{
  for(const id of [OWNER,FATHER])if(token==='mock-initial-'+id||token==='mock-refreshed-'+id||token==='mock-expired-'+id)return id;
  return null;
 };
 const browser=await chromium.launch({...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),headless:true,args:['--no-sandbox']});
 const errors=[];
 const context=async(authUid,seedSession,initial)=>{
  const c=await browser.newContext({viewport:{width:360,height:660},acceptDownloads:true});
  await c.route(SUPABASE.url+'/**',async route=>{
   const req=route.request(),url=new URL(req.url()),path=url.pathname;
   const cors={'access-control-allow-origin':'*','access-control-allow-headers':'apikey,authorization,content-type,range,prefer','access-control-allow-methods':'GET,POST,OPTIONS'};
   const reply=(status,json)=>route.fulfill({status,json,headers:cors});
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   if(path==='/auth/v1/token'){
    const grant=url.searchParams.get('grant_type');
    if(grant==='password'){
     signins++;
     return reply(200,{access_token:'mock-initial-'+authUid,refresh_token:'mock-refresh-'+authUid,expires_in:0,user:{id:authUid}});
    }
    refreshes++;
    return reply(200,{access_token:'mock-refreshed-'+authUid,refresh_token:'mock-refresh-'+authUid,expires_in:3600,user:{id:authUid}});
   }
   const token=bearer(req),tokenUser=userFromToken(token);
   assert.equal(tokenUser,authUid,'request must use this browser account token: '+req.method()+' '+url.pathname+' '+token);
   if(path==='/rest/v1/ledger_members')return reply(200,[{user_id:authUid}]);
   if(path==='/rest/v1/ledger_meta')return reply(200,[{ledger_id:LEDGER_ID,schema_version:2,currency:'toman',created_at:'2026-11-07T10:00:00Z'}]);
   if(path==='/rest/v1/ledger_customers'){
    const id=url.searchParams.get('customer_id')?.replace(/^eq\./,'');
    const result=id?(rowFor(id)?[rowFor(id)]:[]):[...rows.keys()].sort().map(rowFor);
    return reply(200,result);
   }
   if(path==='/rest/v1/rpc/daftar_save_customer'&&req.method()==='POST'){
    const body=req.postDataJSON(),current=rows.get(body.p_customer_id);
    if(body.p_expected_updated_at===null){
     if(current)return reply(400,{code:'23505',message:'duplicate key'});
    }else if(!current||current.updated_at!==body.p_expected_updated_at){
     return reply(400,{code:'40001',message:'DAFTAR_STALE_VERSION'});
    }
    const saved={payload:body.p_payload,operation:body.p_operation,updated_at:versionTime()};
    rows.set(body.p_customer_id,saved);puts++;
    return reply(200,[rowFor(body.p_customer_id)]);
   }
   throw new Error('Unexpected Supabase request: '+req.method()+' '+url.href);
  });
  await c.addInitScript(({initial,authUid,seedSession})=>{
   if(!localStorage.getItem('daftar.ledger.v1')){
    localStorage.setItem('daftar.ledger.v1',JSON.stringify(initial));localStorage.setItem('daftar.mode.v1','own');
    if(seedSession)localStorage.setItem('daftar.supabase.session.v1',JSON.stringify({userId:authUid,accessToken:'mock-expired-'+authUid,refreshToken:'mock-refresh-'+authUid,expiresAt:0}));
   }
  },{initial,authUid,seedSession});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base);
  if(!seedSession){
   await p.locator('.mobile-nav [data-view="backup"]').click();
   await p.locator('[data-action="cloud-connect"]').click();
   await p.locator('#cloud-login-form [name="email"]').fill('dad@example.invalid');
   await p.locator('#cloud-login-form [name="password"]').fill('fictional-password');
   await p.locator('#cloud-login-form button[type="submit"]').click();
  }else{
   await p.locator('.mobile-nav [data-view="backup"]').click();
   await p.locator('[data-action="cloud-connect"]').click();
  }
  await p.locator('#cloud-join-confirm').waitFor();
  const backup=p.waitForEvent('download');await p.locator('[data-action="cloud-backup"]').click();
  await (await backup).saveAs(out+'/'+(authUid===OWNER?'owner':'father')+'-before-connect.json');
  await p.locator('#cloud-join-confirm').check();
  await p.locator('[data-action="cloud-join"]').click();
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('daftar.ledger.v1')).cloud.confirmedAt);
  return {c,p};
 };
 const read=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('daftar.ledger.v1')));
 const nav=async(p,view)=>p.locator('.mobile-nav [data-view="'+view+'"]').click();
 const sync=async p=>{
  const prior=(await read(p)).cloud.confirmedAt;
  await p.locator('[data-action="cloud-sync"]').click();
  await p.waitForFunction(prior=>JSON.parse(localStorage.getItem('daftar.ledger.v1')).cloud.confirmedAt!==prior,prior);
 };
 const pay=async(p,value)=>{
  await nav(p,'customers');await p.locator('.customer-name').click();await p.locator('[data-action="pay"]').click();
  await p.locator('#payment-form [name="amount"]').fill(value);
  await p.locator('#payment-form button[type="submit"]').click();
  await p.waitForFunction(()=>!document.querySelector('#dialog').open);
 };
 const a=await context(OWNER,true,initialA),b=await context(FATHER,false,initialB);
 assert.equal(signins,1);
 assert.equal((await b.p.evaluate(()=>JSON.parse(localStorage.getItem('daftar.supabase.session.v1')).userId)),FATHER);
 await nav(a.p,'backup');await nav(b.p,'backup');
 assert.equal(await a.p.locator('.cloud-status').count(),1);
 assert.equal(await a.p.locator('[data-action="cloud-settings"]').count(),0);
 assert.equal(await a.p.locator('.cloud-help').evaluate(e=>e.open),false);
 const download=a.p.waitForEvent('download');await a.p.locator('.backup-card [data-action="export"]').click();
 const d=await download;await d.saveAs(out+'/fictional-backup.json');
 const backed=await a.p.evaluate(()=>localStorage.getItem('daftar.backup-revision.own'));
 await sync(a.p);assert.equal((await read(a.p)).revision,backed);
 assert.match(await a.p.locator('.save-strip').innerText(),/فایل آخرین تغییرات آماده شده/);
 await a.p.screenshot({path:out+'/backup-mobile.png',fullPage:true});
 await pay(a.p,'100000');
 await a.p.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('daftar.ledger.v1')).cloud.pending).length===0);
 await sync(b.p);assert.equal(core.policySummary((await read(b.p)).customers[0].policies[0]).paid,100000);
 await a.p.reload();await a.p.waitForFunction(()=>document.querySelector('#app').textContent.includes('دفتر'));
 assert.equal(await a.p.locator('#cloud-login-form').count(),0);
 assert.equal((await a.p.evaluate(()=>JSON.parse(localStorage.getItem('daftar.supabase.session.v1')).accessToken)),'mock-refreshed-'+OWNER);
 await b.p.waitForFunction(()=>document.querySelector('#connection').textContent.includes('آماده استفاده آفلاین'));
 await b.c.setOffline(true);await pay(b.p,'200000');
 assert.ok(Object.keys((await read(b.p)).cloud.pending).length>0);
 await b.p.reload();await b.p.waitForFunction(()=>document.querySelector('#app').textContent.includes('دفتر'));
 assert.equal(core.policySummary((await read(b.p)).customers[0].policies[0]).paid,300000);
 await b.c.setOffline(false);await nav(b.p,'backup');await sync(b.p);
 await nav(a.p,'backup');await sync(a.p);
 const finalA=await read(a.p),finalB=await read(b.p);
 assert.deepEqual(finalA.customers,finalB.customers);
 assert.equal(core.policySummary(finalA.customers[0].policies[0]).paid,300000);
 assert.equal(finalA.customers[0].policies[0].payments.length,2);
 assert.notEqual(finalA.revision,backed);assert.equal(puts,3);
 const layouts=[];
 for(const size of [{width:360,height:660},{width:360,height:480},{width:1280,height:900}]){
  await a.p.setViewportSize(size);const metric=await a.p.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(metric.scroll<=metric.viewport,JSON.stringify(metric));layouts.push({...size,...metric});
 }
 await a.p.screenshot({path:out+'/backup-desktop.png',fullPage:true});
 assert.deepEqual(errors,[]);
 const result={result:'PASS',transport:'intercepted Supabase Auth/PostgREST; no production login or writes',contexts:2,signins,puts,refreshes,paid:300000,receipts:2,layouts,checks:['two distinct authorized accounts share the same ledger','father sign-in through the actual form','membership gate checked before session persistence','owner token refresh and persistent access after reload','backup-first first-device upload','second-device join downloads existing ledger','backup freshness after no-change sync','online payment exchange','offline payment survives offline reload','reconnect convergence with stable receipts','single sync message on backup screen','no horizontal overflow'],limits:['live Supabase RLS and physical devices are not exercised by intercepted browser tests','Iran network reachability and production two-device acceptance remain NOT CHECKED']};
 await fs.writeFile(out+'/browser-result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));await browser.close();await new Promise(resolve=>server.close(resolve));
})().catch(e=>{console.error(e);process.exit(1)});
