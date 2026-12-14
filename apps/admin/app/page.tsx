"use client";
import { useEffect, useState } from "react";
import { LayoutDashboard, ArrowLeftRight, Users, Wallet, HandCoins, ChartNoAxesColumn, CreditCard, ShieldCheck, Image, Settings, Bell, House, User, Search, CircleDollarSign } from "lucide-react";

const API=process.env.NEXT_PUBLIC_API_URL||"http://localhost:4000";
const menu=[["Dashboard",LayoutDashboard],["Transactions",ArrowLeftRight],["Customers",Users],["Balance Management",Wallet],["Debt Management",HandCoins],["Rate Management",ChartNoAxesColumn],["Payment Terminal",CreditCard],["KYC Approval",ShieldCheck],["App Customization",Image],["Settings",Settings]];

export default function Admin(){
 const[token,setToken]=useState("");
 const[mobile,setMobile]=useState("8801700000000");
 const[password,setPassword]=useState("Admin@123");
 const[data,setData]=useState<any>(null);
 const[tx,setTx]=useState<any[]>([]);
 const[active,setActive]=useState("Dashboard");
 const[error,setError]=useState("");
 async function login(e:any){e.preventDefault();const r=await fetch(API+"/api/v1/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mobile,password})});const j=await r.json();if(!r.ok)return setError(j.error);setToken(j.accessToken)}
 async function load(){if(!token)return;const h={Authorization:"Bearer "+token};const[d,t]=await Promise.all([fetch(API+"/api/v1/admin/dashboard",{headers:h}).then(r=>r.json()),fetch(API+"/api/v1/admin/transactions",{headers:h}).then(r=>r.json())]);setData(d);setTx(Array.isArray(t)?t:[])}
 useEffect(()=>{load()},[token]);
 async function action(id:string,type:"approve"|"reject"){const h={Authorization:"Bearer "+token,"Content-Type":"application/json"};await fetch(API+"/api/v1/admin/transactions/"+id+"/"+type,{method:"POST",headers:h,body:JSON.stringify(type==="reject"?{reason:"Admin review rejected this sandbox request"}:{})});load()}
 if(!token)return <main className="login"><form className="loginbox" onSubmit={login}><div className="logo">B</div><h1>Welcome back</h1><p>Sign in to BARKPAY Super Admin</p>{error&&<div style={{color:"#dc2626",fontSize:13}}>{error}</div>}<input className="field" value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="Mobile number"/><input className="field" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password"/><button className="primary">Secure sign in</button><p style={{fontSize:12,color:"#64748b"}}>Sandbox admin · synthetic credentials</p></form></main>;
 const cards=[["Total Available Balance","৳"+((data?.availableBalance||0)/100).toLocaleString(),Wallet],["Pending Transactions",data?.pendingTransactions||0,ArrowLeftRight],["Total Customers",data?.totalCustomers||0,Users],["Pending KYC",data?.pendingKyc||0,ShieldCheck]];
 return <main className="shell"><aside className="sidebar"><div className="brand"><div className="logo">B</div><strong>BARKPAY</strong></div><nav className="menu">{menu.map(([n,I]:any)=><button key={n} className={active===n?"active":""} onClick={()=>setActive(n)}><I size={18}/><span>{n}</span></button>)}</nav></aside><section className="main"><header className="top"><div className="title"><h1>{active}</h1><p>Monday · Live sandbox workspace</p></div><div className="profile"><span className="sandbox">● Sandbox</span><Bell size={20}/><div className="avatar"><User size={20}/></div></div></header><div className="cards">{cards.map(([l,v,I]:any)=><div className="card" key={l}><div className="metric"><div><span>{l}</span><b>{v}</b></div><I size={22}/></div></div>)}</div><div className="grid"><section className="card tablewrap"><h3>Recent transactions</h3>{tx.length===0&&<p style={{color:"#64748b",fontSize:13}}>No requests yet. Create one from the customer sandbox.</p>}<div>{tx.slice(0,8).map(t=><div className="tx" key={t.id}><b>{t.customerName}</b><span>{t.method}</span><span>৳{(t.amount/100).toLocaleString()}</span><span className={"badge "+t.status.toLowerCase()}>{t.status}</span><span>{t.status==="PENDING"?<><button className="approve" onClick={()=>action(t.id,"approve")}>YES</button><button className="reject" onClick={()=>action(t.id,"reject")}>NO</button></>:t.id.slice(-8)}</span></div>)}</div></section><aside className="notice"><h3>Quick actions</h3><div className="quick"><button onClick={()=>setActive("Balance Management")}>Add balance</button><button onClick={()=>setActive("Transactions")}>Approve payment</button><button onClick={()=>setActive("KYC Approval")}>Approve KYC</button><button onClick={()=>setActive("Rate Management")}>Update rate</button></div></aside></div></section></main>
}
