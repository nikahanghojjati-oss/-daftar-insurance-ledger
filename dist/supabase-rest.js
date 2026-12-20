import {validateLedger} from './core.js';

const SESSION_KEY='daftar.supabase.session.v1';
const PAGE_SIZE=200;

export class CloudError extends Error {
  constructor(status,code) { super(code); this.status=status; this.code=code; }
}

export function explainLoginFailure(error) {
  const code=String(error?.code||'').toUpperCase();
  if(code==='INVALID_LOGIN_CREDENTIALS'||code==='400') return 'ایمیل یا رمز حساب دفتر پذیرفته نشد. حساب باید از قبل در Supabase ساخته شده باشد.';
  if(code==='LEDGER_MEMBERSHIP_REQUIRED'||code==='42501'||error?.status===403) return 'این حساب هنوز عضو مجاز دفتر نیست. مدیر دفتر باید دسترسی آن را در تنظیمات دیتابیس فعال کند.';
  if(code==='NETWORK_UNAVAILABLE'||code==='REQUEST_TIMEOUT') return 'ارتباط با سرور برقرار نشد. اینترنت و دسترسی به سرویس را بررسی کنید.';
  return 'اتصال به دفتر کامل نشد. کد خطا: '+(/^[A-Z0-9_]{2,65}$/.test(code)?code:'UNKNOWN');
}

export class SupabaseRest {
  constructor({fetcher=(...args)=>globalThis.fetch(...args),storage=globalThis.localStorage,config}={}) {
    if(!config?.url||!config?.publishableKey) throw new CloudError(0,'SUPABASE_CONFIG_MISSING');
    Object.assign(this,{fetcher,storage,config});
    this.url=config.url.replace(/\/$/,'');
    this.requests=0;this.reads=0;this.writes=0;this.refreshing=null;
  }
  session() {
    try {
      const s=JSON.parse(this.storage.getItem(SESSION_KEY));
      return s?.accessToken&&s?.refreshToken&&s?.userId?s:null;
    } catch { return null; }
  }
  async request(path,{method='GET',token=null,body,prefer,query,auth=false}={}) {
    if(++this.requests>1500) throw new CloudError(429,'SESSION_LIMIT');
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
    try {
      let response;
      try {
        response=await this.fetcher(this.url+(auth?'/auth/v1':'/rest/v1')+path,{
          method,cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,
          headers:{
            apikey:this.config.publishableKey,
            ...(token?{Authorization:'Bearer '+token}:{}),
            ...(body?{'Content-Type':'application/json'}:{}),
            ...(prefer?{Prefer:prefer}:{})
          },
          ...(body?{body:JSON.stringify(body)}:{})
        });
      } catch(e) { throw new CloudError(0,e?.name==='AbortError'?'REQUEST_TIMEOUT':'NETWORK_UNAVAILABLE'); }
      const raw=await response.text();
      let data=null;try{data=raw?JSON.parse(raw):null;}catch{}
      if(!response.ok) {
        const code=String(data?.code||data?.error_code||data?.msg||'REQUEST_FAILED').toUpperCase().replace(/[^A-Z0-9_]/g,'_').slice(0,65);
        throw new CloudError(response.status,code);
      }
      return data;
    } finally { clearTimeout(timer); }
  }
  async signIn(email,password) {
    const result=await this.request('/token?grant_type=password',{method:'POST',body:{email,password},auth:true});
    if(!result?.access_token||!result?.refresh_token||!result?.user?.id) throw new CloudError(401,'INVALID_SESSION');
    try {
      this.storage.setItem(SESSION_KEY,JSON.stringify({
        accessToken:result.access_token,refreshToken:result.refresh_token,
        expiresAt:Date.now()+Number(result.expires_in||3600)*1000-60000,userId:result.user.id
      }));
    } catch { throw new CloudError(0,'STORAGE_UNAVAILABLE'); }
    // Membership check is enforced by RLS; a direct self-row lookup gives a
    // friendly error before the sync screen offers cloud connection.
    const member=await this.request('/ledger_members?select=user_id&limit=1',{token:result.access_token});
    if(!Array.isArray(member)||!member.some(row=>row.user_id===result.user.id)) {
      this.storage.removeItem(SESSION_KEY);
      throw new CloudError(403,'LEDGER_MEMBERSHIP_REQUIRED');
    }
    return true;
  }
  async token() {
    const current=this.session();if(!current) throw new CloudError(401,'SIGN_IN_REQUIRED');
    if(current.expiresAt>Date.now()) return current.accessToken;
    if(!this.refreshing) this.refreshing=(async()=>{
      const r=await this.request('/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:current.refreshToken},auth:true});
      if(r?.user?.id!==current.userId||!r.access_token||!r.refresh_token) throw new CloudError(403,'SESSION_IDENTITY_CHANGED');
      this.storage.setItem(SESSION_KEY,JSON.stringify({...current,accessToken:r.access_token,refreshToken:r.refresh_token,expiresAt:Date.now()+Number(r.expires_in||3600)*1000-60000}));
      return r.access_token;
    })().finally(()=>this.refreshing=null);
    return this.refreshing;
  }
  async db(path,options={}) {
    const token=options.token||await this.token();
    try { return await this.request(path,{...options,token}); }
    catch(e) {
      if(e.status!==401||options.token) throw e;
      const s=this.session();if(!s) throw e;
      this.storage.setItem(SESSION_KEY,JSON.stringify({...s,expiresAt:0}));
      return this.request(path,{...options,token:await this.token()});
    }
  }
  async meta() {
    this.reads++;
    const rows=await this.db('/ledger_meta?select=id,schema_version,currency,updated_at&id=eq.main&limit=1');
    if(!rows?.length) return null;
    const row=rows[0];
    if(row.schema_version!==2||!['toman','rial'].includes(row.currency)) throw new CloudError(422,'REMOTE_SCHEMA');
    return {currency:row.currency,updateTime:row.updated_at};
  }
  async createMeta(currency) {
    this.writes++;
    try {
      await this.db('/ledger_meta',{method:'POST',body:{id:'main',schema_version:2,currency},prefer:'return=minimal'});
    } catch(e) { if(e.status===409) throw new CloudError(412,'FAILED_PRECONDITION'); throw e; }
  }
  decode(row,currency) {
    const value=row?.payload;
    validateLedger({schemaVersion:2,currency,customers:[value]});
    if(row.id!==value.id||!Number.isInteger(Number(row.version))||Number(row.version)<1) throw new CloudError(422,'REMOTE_VERSION');
    return {value,updateTime:String(row.version)};
  }
  async list(currency) {
    let offset=0,result=[];
    for(;;) {
      const rows=await this.db('/ledger_customers?select=id,payload,version&order=id.asc&limit='+PAGE_SIZE+'&offset='+offset);
      this.reads+=Math.max(1,rows?.length||0);
      result.push(...(rows||[]).map(row=>this.decode(row,currency)));
      if(result.length>10000||this.reads>12000) throw new CloudError(429,'SESSION_LIMIT');
      if(!rows||rows.length<PAGE_SIZE) break;
      offset+=PAGE_SIZE;
    }
    return result;
  }
  async put(customer,updateTime,operation) {
    if(!customer?.id||customer.id.includes('/')||customer.id==='.'||customer.id==='..') throw new CloudError(422,'INVALID_ID');
    const payload=JSON.stringify(customer);
    if(new TextEncoder().encode(payload).length>700000) throw new CloudError(422,'CUSTOMER_TOO_LARGE');
    this.writes++;
    const row={id:customer.id,payload:customer,operation_id:operation};
    if(updateTime===undefined||updateTime===null) {
      try { await this.db('/ledger_customers',{method:'POST',body:row,prefer:'return=minimal'}); }
      catch(e) { if(e.status===409) throw new CloudError(412,'FAILED_PRECONDITION'); throw e; }
      return;
    }
    const updated=await this.db('/ledger_customers?id=eq.'+encodeURIComponent(customer.id)+'&version=eq.'+encodeURIComponent(updateTime),{
      method:'PATCH',body:row,prefer:'return=representation'
    });
    if(!Array.isArray(updated)||updated.length!==1) throw new CloudError(412,'FAILED_PRECONDITION');
  }
  async get(id,currency) {
    this.reads++;
    const rows=await this.db('/ledger_customers?select=id,payload,version&id=eq.'+encodeURIComponent(id)+'&limit=1');
    if(!rows?.length) throw new CloudError(404,'NOT_FOUND');
    return this.decode(rows[0],currency);
  }
}
