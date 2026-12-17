import {assetUrl} from "./paths";
const base="https://rzyxflruqoqoacgekere.supabase.co/auth/v1";
const key="sb_publishable_7ZyFvkPkBw6ILvN4Xverow_oGoPUIKI";
type Session={access_token:string;expires_at:number;user:{email:string}};
let session:Session|null=null;
try { const s=JSON.parse(sessionStorage.getItem("lure-account")||"null"); if(s?.expires_at>Date.now())session=s; }catch{}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
export function accountEntry(){return `<button class="pixel-btn mint" type="button" id="account-open">${session?"账户与登录":"邮箱登录 / 注册"}</button><p class="fineprint">${session?esc(session.user.email):"游客进度保存在本机，可随时导出备份。"}</p>`;}
export function openAccount() {
 const old=document.getElementById("account-screen");old?.remove();
 const el=document.createElement("section");el.id="account-screen";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-label","邮箱账户");
 el.innerHTML=`<div class="account-art"><img src="${assetUrl("icon-512.png")}" alt="LURE FISHING 路亚图标"><span>YOUR NEXT CATCH</span><h1>在水边，<br>留下你的故事。</h1></div><div class="account-panel"><button class="account-close" type="button" aria-label="关闭登录">×</button><span class="account-eyebrow">LURE FISHING</span><h2>${session?"你的路亚账户":"欢迎回到水边"}</h2><p>记录真实鱼获，养大你的像素伙伴。</p>${session?`<p>${esc(session.user.email)}</p><button id="account-out" class="pixel-btn">退出账户</button>`:`<form id="email-form"><label>邮箱地址<input name="email" type="email" placeholder="you@example.com" autocomplete="email" required maxlength="254"></label><label>密码<span class="password-line"><input name="password" type="password" placeholder="至少 8 位密码" minlength="8" maxlength="128" autocomplete="current-password" required><button id="show-password" type="button" aria-label="显示密码">显示</button></span></label><p class="account-error" role="status" aria-live="polite"></p><button class="pixel-btn mint" type="submit">登录</button><button id="account-register" type="button" class="account-text">第一次来？用此邮箱注册</button></form>`}<button class="account-text" id="account-guest" type="button">以游客身份探索</button><small>课程版邮箱作为账号名，无需收验证邮件。邮箱账户用于身份验证。鱼获照片与养成进度保存在当前设备，换设备前请导出备份。</small></div>`;
 document.body.append(el);el.querySelector<HTMLInputElement>("input")?.focus();
 const close=()=>{el.remove();window.dispatchEvent(new Event("lure-account-change"));};
 el.querySelector(".account-close")!.addEventListener("click",close);el.querySelector("#account-guest")!.addEventListener("click",()=>{sessionStorage.setItem("lure-guest","1");close();});
 el.addEventListener("keydown",e=>{if(e.key==="Escape")close();if(e.key==="Tab"){let a=[...el.querySelectorAll<HTMLElement>("button,input")].filter(x=>!x.hasAttribute("disabled"));if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0]?.focus();}else if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1)?.focus();}}});
 el.querySelector("#show-password")?.addEventListener("click",e=>{const p=el.querySelector<HTMLInputElement>('[name=password]')!;p.type=p.type==="password"?"text":"password";(e.target as HTMLElement).textContent=p.type==="password"?"显示":"隐藏";});
 el.querySelector("#account-out")?.addEventListener("click",async()=>{try{await fetch(base+"/logout",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+session?.access_token},signal:AbortSignal.timeout(10000)})}catch{}session=null;sessionStorage.removeItem("lure-account");close();openAccount();});
 async function send(signup:boolean){
 const f=el.querySelector<HTMLFormElement>("form")!;if(!f.reportValidity())return;
 const email=(f.elements.namedItem("email") as HTMLInputElement).value.trim(),pw=(f.elements.namedItem("password") as HTMLInputElement).value;
 const msg=el.querySelector<HTMLElement>(".account-error")!; const controls=[...f.querySelectorAll<HTMLButtonElement>("button")];controls.forEach(b=>b.disabled=true);msg.textContent=signup?"正在注册…":"正在验证…";
 try{const r=await fetch(signup?"https://rzyxflruqoqoacgekere.supabase.co/functions/v1/lure-course-register":base+"/token?grant_type=password",{method:"POST",headers:{"Content-Type":"application/json",apikey:key},body:JSON.stringify({email,password:pw}),signal:AbortSignal.timeout(18000)});const result=await r.json();if(!r.ok)throw Error(result.error_code==="email_not_confirmed"?"请先完成邮箱验证，再登录。":r.status===429?"请求较多，请稍后再试。":signup?"注册未完成，若该邮箱已注册请直接登录。":"邮箱或密码不正确，请重新输入。");if(result.access_token){session={access_token:result.access_token,expires_at:Date.now()+result.expires_in*1000,user:result.user};sessionStorage.setItem("lure-account",JSON.stringify(session));(f.elements.namedItem("password") as HTMLInputElement).value="";close();}else msg.textContent="注册已处理，请使用此邮箱和密码登录。";}catch(e){msg.textContent=e instanceof Error&&/邮箱|密码|请求|注册/.test(e.message)?e.message:"网络暂不可用，请联网重试，也可以先以游客身份探索。";}finally{controls.forEach(b=>b.disabled=false);}
 }
 el.querySelector("form")?.addEventListener("submit",e=>{e.preventDefault();void send(false);});el.querySelector("#account-register")?.addEventListener("click",()=>void send(true));
}
document.addEventListener("click",e=>{if((e.target as Element).closest("#account-open"))openAccount();});
export function startAccount(){if(!new URLSearchParams(location.search).has("study")&&!session&&!sessionStorage.getItem("lure-guest"))openAccount();}
