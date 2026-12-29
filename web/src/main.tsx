import React,{useEffect,useState,type FormEvent} from "react";
import {createRoot} from "react-dom/client";
import type {Session} from "@supabase/supabase-js";
import {supabase,googleProviderEnabled} from "./backend";
import Dashboard from "./dashboard";
import "./style.css";
const APP_URL="https://loganlucky0601.github.io/Gestao_Equipe/";
function App(){
  const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true),[mode,setMode]=useState<"login"|"signup">("login"),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  useEffect(()=>{supabase.auth.getSession().then(({data,error})=>{setSession(data.session);if(error)setError(error.message);setLoading(false)});const {data}=supabase.auth.onAuthStateChange((_event,value)=>{setSession(value);setLoading(false)});return()=>data.subscription.unsubscribe()},[]);
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError("");setMessage("");try{
    const result=mode==="signup"?await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:location.origin+location.pathname}}):await supabase.auth.signInWithPassword({email:email.trim(),password});
    if(result.error)throw result.error;if(!result.data.session&&mode==="signup"){setMessage("Conta registrada. Confirme seu e-mail e depois volte para entrar.");setMode("login")}else setSession(result.data.session)
    }catch(e){setError((e as Error).message==="Invalid login credentials"?"E-mail ou senha incorretos.":(e as Error).message)}finally{setBusy(false)}
  }
  async function googleLogin(){
    setBusy(true);setError("");setMessage("");
    try{
      if(!await googleProviderEnabled())throw new Error("O login com Google ainda precisa ser ativado pelo administrador. Por enquanto, entre com e-mail.");
      const {data,error}=await supabase.auth.signInWithOAuth({
        provider:"google",
        options:{redirectTo:APP_URL,skipBrowserRedirect:true,queryParams:{prompt:"select_account"}}
      });
      if(error)throw error;
      if(!data.url)throw new Error("Não foi possível iniciar o login com Google.");
      window.location.assign(data.url);
    }catch(e){setError((e as Error).message||"Não foi possível entrar com Google.");setBusy(false)}
  }
  async function logout(){const {error}=await supabase.auth.signOut();if(error){setError(error.message);return}setSession(null);setPassword("");setMessage("")}
  if(session)return <Dashboard key={session.user.id} onLogout={logout} email={session.user.email||""}/>;
  return <main className="login-shell"><section className="login-card"><div className="brand"><div className="brand-mark">R</div><div><strong>Rullus · Gestão de equipes</strong><small>Área de acesso</small></div></div>{loading?<p>Conectando...</p>:<><div><h1>{mode==="login"?"Entrar":"Criar conta"}</h1><p>Use sua conta para consultar os cadastros salvos na nuvem.</p></div>{error&&<div role="alert" className="notice error">{error}</div>}{message&&<div role="status" className="toast">{message}</div>}<button className="secondary google-login" type="button" disabled={busy} onClick={googleLogin}><span className="google-g" aria-hidden="true">G</span>Continuar com Google</button><div className="login-divider"><span>ou entre com e-mail</span></div><form onSubmit={submit}><label className="field">E-mail<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="field">Senha<input type="password" required minLength={8} autoComplete={mode==="login"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={busy}>{busy?"Aguarde...":mode==="login"?"Entrar":"Cadastrar"}</button></form><button className="secondary" disabled={busy} onClick={()=>{setMode(mode==="login"?"signup":"login");setError("");setMessage("")}}>{mode==="login"?"Criar conta":"Já tenho conta"}</button></>}</section></main>
}
createRoot(document.getElementById("root")!).render(<App/>);
