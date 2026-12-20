import {SUPABASE} from './supabase-config.js';
import {validateLedger} from './core.js';
const AUTH_KEY='daftar.supabase.session.v1';
export class CloudError extends Error {
  constructor(status,code){super(code);this.status=status;this.code=code;}
}
export function explainLoginFailure(error){
  const code=String(error?.code||'').split(':')[0].trim().toUpperCase();
  if(['INVALID_LOGIN_CREDENTIALS','EMAIL_NOT_CONFIRMED','INVALID_GRANT'].includes(code))return 'ایمیل یا رمز حساب دفتر درست نیست، یا تأیید ایمیل کامل نشده است. مدیر دفتر باید حساب را در Supabase Auth بررسی کند.';
  if(code==='DAFTAR_NOT_A_MEMBER'||code==='42501')return 'این حساب هنوز برای دفتر مجاز نشده است. مدیر باید شناسه کاربر را به فهرست اعضای مجاز دفتر اضافه کند.';
  if(code==='DAFTAR_STALE_VERSION'||code==='40001'||error?.status===409||error?.status===412)return 'نسخه آنلاین هم‌زمان تغییر کرده است؛ برنامه دوباره اطلاعات را بررسی می‌کند.';
  if(['NETWORK_UNAVAILABLE','REQUEST_TIMEOUT','BAD_RESPONSE'].includes(code))return 'ارتباط با Supabase برقرار نشد. اینترنت را بررسی کنید و لینک را مستقیم در Safari یا Chrome باز کنید.';
  if(code==='STORAGE_UNAVAILABLE')return 'مرورگر نمی‌تواند دسترسی این دستگاه را نگه دارد. از Safari یا Chrome معمولی استفاده کنید.';
  if(code==='SUPABASE_SETUP_REQUIRED')return 'راه‌اندازی پایگاه داده هنوز کامل نشده است. مدیر باید دستورالعمل راه‌اندازی Supabase را انجام دهد.';
  return 'ورود یا همگام‌سازی کامل نشد. کد خطا: '+(/^[A-Z0-9_]{2,65}$/.test(code)?code:'UNKNOWN');
}
export class SupabaseRest {
  constructor({fetcher=(...args)=>globalThis.fetch(...args),storage=globalThis.localStorage,config=SUPABASE}={}){
    Object.assign(this,{fetcher,storage,config});this.requests=0;this.reads=0;this.writes=0;this.refreshing=null;
  }
  session(){
    try{const s=JSON.parse(this.storage.getItem(AUTH_KEY));return s&&typeof s.refreshToken==='string'&&typeof s.userId==='string'?s:null;}catch{return null;}
  }
  async request(path,{method='GET',body,token,prefer,range}={}){
    if(++this.requests>1500)throw new CloudError(429,'SESSION_LIMIT');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{
      let response;
      try{response=await this.fetcher(this.config.url+path,{method,cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,headers:{
        apikey:this.config.publishableKey,
        ...(token?{Authorization:'Bearer '+token}:{}),
        ...(body!==undefined?{'Content-Type':'application/json'}:{}),
        ...(prefer?{Prefer:prefer}:{}),
        ...(range?{Range:range}:{})
      },...(body!==undefined?{body:JSON.stringify(body)}:{})});}
      catch(e){throw new CloudError(0,e?.name==='AbortError'?'REQUEST_TIMEOUT':'NETWORK_UNAVAILABLE');}
      const raw=await response.text();let data=null;try{data=raw?JSON.parse(raw):null;}catch{throw new CloudError(response.status,'BAD_RESPONSE');}
      if(!response.ok){const msg=String(data?.msg||data?.message||data?.error_description||data?.error||'REQUEST_FAILED');const code=msg==='DAFTAR_STALE_VERSION'||data?.code==='40001'||data?.code==='23505'?'FAILED_PRECONDITION':msg==='DAFTAR_NOT_A_MEMBER'||data?.code==='42501'?'DAFTAR_NOT_A_MEMBER':(/^[A-Z0-9_]{2,65}$/.test(msg)?msg:(response.status===401?'INVALID_LOGIN_CREDENTIALS':response.status===403?'DAFTAR_NOT_A_MEMBER':response.status===409?'FAILED_PRECONDITION':'REQUEST_FAILED'));throw new CloudError(response.status,code);}
      return data;
    }finally{clearTimeout(timer);}
  }
  async auth(path,body){
    return this.request('/auth/v1/'+path,{method:'POST',body});
  }
  async signIn(email,password){
    const result=await this.auth('token?grant_type=password',{email,password});
    if(!result?.access_token||!result?.refresh_token||!result?.user?.id)throw new CloudError(401,'INVALID_SESSION');
    const session={userId:result.user.id,accessToken:result.access_token,refreshToken:result.refresh_token,expiresAt:Date.now()+Number(result.expires_in||3600)*1000-60000};
    try{
      const members=await this.request('/rest/v1/ledger_members?select=user_id&ledger_id=eq.'+encodeURIComponent(this.config.ledgerId)+'&user_id=eq.'+encodeURIComponent(session.userId),{token:session.accessToken});
      if(!Array.isArray(members)||!members.some(m=>m.user_id===session.userId))throw new CloudError(403,'DAFTAR_NOT_A_MEMBER');
      this.storage.setItem(AUTH_KEY,JSON.stringify(session));
    }catch(e){if(e instanceof CloudError)throw e;throw new CloudError(0,'STORAGE_UNAVAILABLE');}
    return true;
  }
  async token(){
    const s=this.session();if(!s)throw new CloudError(401,'SIGN_IN_REQUIRED');
    if(s.accessToken&&s.expiresAt>Date.now())return s.accessToken;
    if(!this.refreshing)this.refreshing=(async()=>{
      const r=await this.auth('token?grant_type=refresh_token',{refresh_token:s.refreshToken});
      if(r.user?.id!==s.userId||!r.access_token||!r.refresh_token)throw new CloudError(403,'DAFTAR_NOT_A_MEMBER');
      this.storage.setItem(AUTH_KEY,JSON.stringify({userId:s.userId,accessToken:r.access_token,refreshToken:r.refresh_token,expiresAt:Date.now()+Number(r.expires_in||3600)*1000-60000}));
      return r.access_token;
    })().finally(()=>this.refreshing=null);
    return this.refreshing;
  }
  async api(path,options={}){
    const token=await this.token();
    try{return await this.request(path,{...options,token});}
    catch(e){if(e.status!==401)throw e;const s=this.session();if(!s)throw e;this.storage.setItem(AUTH_KEY,JSON.stringify({...s,expiresAt:0}));return this.request(path,{...options,token:await this.token()});}
  }
  async meta(){
    this.reads++;
    const rows=await this.api('/rest/v1/ledger_meta?select=ledger_id,schema_version,currency&ledger_id=eq.'+encodeURIComponent(this.config.ledgerId));
    if(!rows?.length)return null;
    const m=rows[0];if(m.schema_version!==2||!['toman','rial'].includes(m.currency))throw new CloudError(422,'REMOTE_SCHEMA');
    return {currency:m.currency,updateTime:m.created_at||'configured'};
  }
  async createMeta(){throw new CloudError(503,'SUPABASE_SETUP_REQUIRED');}
  decode(row,currency){
    const value=row.payload;validateLedger({schemaVersion:2,currency,customers:[value]});
    if(row.customer_id!==value.id||typeof row.updated_at!=='string')throw new CloudError(422,'REMOTE_VERSION');
    return {value,updateTime:row.updated_at};
  }
  async list(currency){
    const result=[];let offset=0;
    while(true){
      const rows=await this.api('/rest/v1/ledger_customers?select=customer_id,payload,operation,updated_at&ledger_id=eq.'+encodeURIComponent(this.config.ledgerId)+'&order=customer_id.asc',{range:offset+'-'+(offset+999)});
      this.reads+=rows?.length||0;result.push(...(rows||[]).map(r=>this.decode(r,currency)));
      if(result.length>10000||this.reads>12000)throw new CloudError(429,'SESSION_LIMIT');
      if(!rows||rows.length<1000)break;offset+=1000;
    }
    return result;
  }
  async put(customer,updateTime,operation){
    if(!customer.id||customer.id.includes('/')||customer.id==='.'||customer.id==='..')throw new CloudError(422,'INVALID_ID');
    const payload=JSON.stringify(customer);if(new TextEncoder().encode(payload).length>700000)throw new CloudError(422,'CUSTOMER_TOO_LARGE');
    this.writes++;
    const rows=await this.api('/rest/v1/rpc/daftar_save_customer',{method:'POST',body:{
      p_ledger_id:this.config.ledgerId,p_customer_id:customer.id,p_payload:customer,p_operation:operation,p_expected_updated_at:updateTime||null
    }});
    if(!Array.isArray(rows)||!rows[0])throw new CloudError(502,'BAD_RESPONSE');
    return {updateTime:rows[0].updated_at};
  }
  async get(id,currency){
    this.reads++;
    const rows=await this.api('/rest/v1/ledger_customers?select=customer_id,payload,operation,updated_at&ledger_id=eq.'+encodeURIComponent(this.config.ledgerId)+'&customer_id=eq.'+encodeURIComponent(id));
    if(!rows?.length)throw new CloudError(404,'NOT_FOUND');
    return this.decode(rows[0],currency);
  }
}
