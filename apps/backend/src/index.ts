import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomBytes, randomUUID } from "crypto";
import { WebSocketServer, WebSocket } from "ws";
import { Pool } from "pg";

const app = express();
app.use(helmet({crossOriginResourcePolicy:false}));
app.use(cors({origin:true,credentials:true}));
app.use(express.json({limit:"10mb"}));
app.use(morgan("tiny"));
const pool = new Pool({connectionString:process.env.DATABASE_URL});
const JWT_SECRET=process.env.JWT_SECRET||"sandbox-only-change-me";
type User={id:string;name:string;mobile:string;passwordHash:string;role:"CUSTOMER"|"ADMIN"|"RESELLER";status:"PENDING"|"ACTIVE"|"SUSPENDED";kycStatus:"NOT_SUBMITTED"|"PENDING"|"APPROVED"|"REJECTED";balance:number};
const users=new Map<string,User>();
const transactions=new Map<string,any>();
const notifications:any[]=[];
const otps=new Map<string,{code:string;expires:number;used:boolean}>();
const config:any={appName:"BARKPAY",primaryColor:"#005C49",secondaryColor:"#00B978",announcement:"Secure sandbox payments — every outgoing payment requires admin approval.",sandbox:true,paymentMethods:[
{id:"bkash",name:"bKash",enabled:true,charge:15,color:"#E2136E"},
{id:"nagad",name:"Nagad",enabled:true,charge:10,color:"#F6921E"},
{id:"rocket",name:"Rocket",enabled:true,charge:10,color:"#8C3494"},
{id:"upay",name:"Upay",enabled:true,charge:10,color:"#E84E1B"},
{id:"bank",name:"Bank Transfer",enabled:true,charge:25,color:"#005C49"}]};

async function seed(){
 users.set("admin-1",{id:"admin-1",name:"BARKPAY Admin",mobile:process.env.ADMIN_MOBILE||"8801700000000",passwordHash:await bcrypt.hash(process.env.ADMIN_PASSWORD||"Admin@123",12),role:"ADMIN",status:"ACTIVE",kycStatus:"APPROVED",balance:0});
 users.set("customer-1",{id:"customer-1",name:"Demo Customer",mobile:"8801800000001",passwordHash:await bcrypt.hash("Customer@123",12),role:"CUSTOMER",status:"ACTIVE",kycStatus:"APPROVED",balance:12500000});
}
seed();
pool.query("select 1").catch(()=>console.warn("PostgreSQL unavailable; running the sandbox with an in-memory process store."));

let wss:any;
function emit(event:string,data:any){wss?.clients.forEach((c:any)=>{if(c.readyState===WebSocket.OPEN)c.send(JSON.stringify({event,data}))})}
function notify(userId:string,title:string,message:string,transactionId?:string){notifications.unshift({id:randomUUID(),userId,title,message,transactionId,read:false,createdAt:new Date().toISOString()})}
function auth(req:any,res:any,next:any){const token=req.headers.authorization?.replace(/^Bearer /,"");if(!token)return res.status(401).json({error:"Unauthorized"});try{req.user=jwt.verify(token,JWT_SECRET);next()}catch{return res.status(401).json({error:"Invalid or expired session"})}}
function admin(req:any,res:any,next:any){if(req.user.role==="ADMIN")next();else res.status(403).json({error:"Forbidden"})}

app.get("/health",(_req,res)=>res.json({ok:true,sandbox:true,database:"PostgreSQL configured"}));
app.get("/api/v1/app/configuration",(_req,res)=>res.json(config));
app.post("/api/v1/auth/register",async(req,res)=>{
 const{name,mobile,password}=req.body||{};if(!name||!mobile||password?.length<8)return res.status(400).json({error:"Name, mobile and an 8-character password are required"});
 if([...users.values()].some(u=>u.mobile===mobile))return res.status(409).json({error:"Mobile number is already registered"});
 const u:User={id:randomUUID(),name,mobile,passwordHash:await bcrypt.hash(password,12),role:"CUSTOMER",status:"PENDING",kycStatus:"NOT_SUBMITTED",balance:0};users.set(u.id,u);
 notify("admin-1","New customer registration",`${name} requested account approval`);
 res.status(201).json({id:u.id,status:"PENDING",kycRequired:true});
});
app.post("/api/v1/auth/send-otp",(req,res)=>{const mobile=req.body?.mobile;if(!mobile)return res.status(400).json({error:"Mobile number required"});const code=String(Math.floor(100000+Math.random()*900000));otps.set(mobile,{code,expires:Date.now()+300000,used:false});res.json({sent:true,expiresIn:300,sandboxCode:code})});
app.post("/api/v1/auth/verify-otp",(req,res)=>{const r=otps.get(req.body?.mobile);if(!r||r.used)return res.status(400).json({error:"OTP is invalid"});if(Date.now()>r.expires)return res.status(400).json({error:"OTP has expired"});if(r.code!==req.body?.code)return res.status(400).json({error:"Invalid OTP"});r.used=true;res.json({verified:true})});
app.post("/api/v1/auth/login",async(req,res)=>{const{mobile,password}=req.body||{};const u=[...users.values()].find(x=>x.mobile===mobile);if(!u||!await bcrypt.compare(password||"",u.passwordHash))return res.status(401).json({error:"Invalid mobile number or password"});if(u.status==="SUSPENDED")return res.status(403).json({error:"Account suspended"});const token=jwt.sign({sub:u.id,role:u.role,name:u.name},JWT_SECRET,{expiresIn:"15m"});res.json({accessToken:token,user:{id:u.id,name:u.name,mobile:u.mobile,role:u.role,status:u.status,kycStatus:u.kycStatus,balance:u.balance}})});
app.get("/api/v1/customer/profile",auth,(req,res)=>{const u=users.get(req.user.sub);res.json(u?{id:u.id,name:u.name,mobile:u.mobile,status:u.status,kycStatus:u.kycStatus}:null)});
app.get("/api/v1/customer/balance",auth,(req,res)=>{const u=users.get(req.user.sub);res.json({availableMinor:u?.balance||0,reservedMinor:0,currency:"BDT"})});
app.get("/api/v1/customer/history",auth,(req,res)=>res.json([...transactions.values()].filter(t=>t.customerId===req.user.sub)));
app.get("/api/v1/customer/notifications",auth,(req,res)=>res.json(notifications.filter(n=>n.userId===req.user.sub||n.userId==="admin-1")));
app.post("/api/v1/customer/kyc",auth,(req,res)=>{const u=users.get(req.user.sub);if(u)u.kycStatus="PENDING";notify("admin-1","New KYC submission",`${u?.name||"Customer"} submitted identity documents`);emit("kyc.submitted",{customerId:req.user.sub});res.status(201).json({status:"PENDING"})});
app.post("/api/v1/customer/payment-quote",auth,(req,res)=>{const amount=Number(req.body.amount),charge=Number(req.body.charge||0);if(!Number.isInteger(amount)||amount<1)return res.status(400).json({error:"Amount must be a positive integer minor unit"});const u=users.get(req.user.sub);res.json({amount,charge,total:amount+charge,remaining:(u?.balance||0)-amount-charge})});
app.post("/api/v1/customer/payment-request",auth,(req,res)=>{const u=users.get(req.user.sub);if(!u||u.status!=="ACTIVE"||u.kycStatus!=="APPROVED")return res.status(403).json({error:"Active account and approved KYC are required"});const amount=Number(req.body.amount),charge=Number(req.body.charge||0),total=amount+charge;if(!Number.isInteger(amount)||amount<1)return res.status(400).json({error:"Invalid amount"});if(u.balance<total)return res.status(422).json({error:"Insufficient Balance",requiredAdditional:total-u.balance});const idempotency=req.headers["idempotency-key"] as string;if(idempotency&&[...transactions.values()].some(t=>t.idempotency===idempotency))return res.status(409).json({error:"Duplicate transaction prevented"});u.balance-=total;const tx={id:"BP-"+randomBytes(5).toString("hex").toUpperCase(),customerId:u.id,customerName:u.name,method:req.body.method,receiverName:req.body.receiverName||"",receiverNumber:req.body.receiverNumber||"",amount,charge,total,previousBalance:u.balance+total,remainingBalance:u.balance,status:"PENDING",idempotency,createdAt:new Date().toISOString()};transactions.set(tx.id,tx);notify("admin-1","New payment request",`${u.name} requested ৳${(amount/100).toFixed(2)} via ${req.body.method}`,tx.id);emit("transaction.created",tx);res.status(201).json(tx)});
app.get("/api/v1/customer/transactions/:id",auth,(req,res)=>{const tx=transactions.get(req.params.id);if(!tx||tx.customerId!==req.user.sub)return res.status(404).json({error:"Transaction not found"});res.json(tx)});
app.get("/api/v1/customer/transactions/:id/receipt",auth,(req,res)=>{const tx=transactions.get(req.params.id);if(!tx||tx.customerId!==req.user.sub)return res.status(404).json({error:"Transaction not found"});res.json({...tx,receipt:true,organization:"BARKPAY"})});
app.post("/api/v1/customer/support-ticket",auth,(req,res)=>res.status(201).json({id:"TK-"+randomBytes(4).toString("hex").toUpperCase(),status:"OPEN",message:req.body.message}));

app.get("/api/v1/admin/dashboard",auth,admin,(_req,res)=>{const tx=[...transactions.values()];res.json({availableBalance:[...users.values()].reduce((n,u)=>n+u.balance,0),pendingTransactions:tx.filter(t=>t.status==="PENDING").length,totalCustomers:[...users.values()].filter(u=>u.role==="CUSTOMER").length,pendingKyc:[...users.values()].filter(u=>u.kycStatus==="PENDING").length,successfulTransactions:tx.filter(t=>t.status==="Successful").length,totalDebt:0,transactions:tx.slice(-8).reverse()})});
app.get("/api/v1/admin/customers",auth,admin,(_req,res)=>res.json([...users.values()].filter(u=>u.role==="CUSTOMER").map(({passwordHash,...u})=>u)));
app.post("/api/v1/admin/customers/:id/approve",auth,admin,(req,res)=>{const u=users.get(req.params.id);if(!u)return res.status(404).json({error:"Customer not found"});u.status="ACTIVE";u.kycStatus="APPROVED";notify(u.id,"Account approved","Your BARKPAY account is now active.");emit("customer.approved",{customerId:u.id});res.json(u)});
app.post("/api/v1/admin/customers/:id/suspend",auth,admin,(req,res)=>{const u=users.get(req.params.id);if(!u)return res.status(404).json({error:"Customer not found"});u.status=req.body.status==="ACTIVE"?"ACTIVE":"SUSPENDED";res.json(u)});
app.get("/api/v1/admin/transactions",auth,admin,(req,res)=>{let tx=[...transactions.values()];if(req.query.status)tx=tx.filter(t=>t.status===String(req.query.status));res.json(tx.reverse())});
app.post("/api/v1/admin/transactions/:id/approve",auth,admin,(req,res)=>{const tx=transactions.get(req.params.id);if(!tx||tx.status!=="PENDING")return res.status(409).json({error:"Only pending transactions can be approved"});tx.status="Processing";tx.approvedBy=req.user.name;tx.approvedAt=new Date().toISOString();notify(tx.customerId,"Payment processing","Your payment request is now being processed.",tx.id);emit("transaction.processing",tx);res.json(tx)});
app.post("/api/v1/admin/transactions/:id/reject",auth,admin,(req,res)=>{if(!req.body.reason)return res.status(400).json({error:"Reject reason required"});const tx=transactions.get(req.params.id);if(!tx||tx.status!=="PENDING")return res.status(409).json({error:"Only pending transactions can be rejected"});tx.status="Rejected";tx.rejectReason=req.body.reason;const u=users.get(tx.customerId);if(u)u.balance+=tx.total;notify(tx.customerId,"Payment rejected",`Your payment was rejected: ${req.body.reason}`,tx.id);emit("transaction.rejected",tx);res.json(tx)});
app.post("/api/v1/admin/balance/credit",auth,admin,(req,res)=>{const u=users.get(req.body.customerId);if(!u||!req.body.reason||!Number.isInteger(req.body.amountMinor))return res.status(400).json({error:"Customer, reason and integer amountMinor required"});u.balance+=req.body.amountMinor;notify(u.id,"Balance added",`৳${(req.body.amountMinor/100).toFixed(2)} was added to your wallet.`);emit("balance.updated",{customerId:u.id,balance:u.balance});res.json({customerId:u.id,balance:u.balance})});
app.get("/api/v1/admin/kyc",auth,admin,(_req,res)=>res.json([...users.values()].filter(u=>u.kycStatus==="PENDING").map(u=>({id:u.id,name:u.name,status:u.kycStatus,mobile:u.mobile}))));
app.post("/api/v1/admin/kyc/:id/approve",auth,admin,(req,res)=>{const u=users.get(req.params.id);if(!u)return res.status(404).json({error:"Not found"});u.kycStatus="APPROVED";u.status="ACTIVE";res.json(u)});
app.post("/api/v1/admin/kyc/:id/reject",auth,admin,(req,res)=>{const u=users.get(req.params.id);if(!u)return res.status(404).json({error:"Not found"});u.kycStatus="REJECTED";res.json(u)});
app.get("/api/v1/admin/payment-methods",auth,admin,(_req,res)=>res.json(config.paymentMethods));
app.put("/api/v1/admin/payment-methods/:id",auth,admin,(req,res)=>{const m=config.paymentMethods.find((x:any)=>x.id===req.params.id);if(!m)return res.status(404).json({error:"Not found"});Object.assign(m,req.body);res.json(m)});
app.get("/api/v1/admin/notifications",auth,admin,(_req,res)=>res.json(notifications.filter(n=>n.userId==="admin-1")));
app.put("/api/v1/admin/app-settings",auth,admin,(req,res)=>{Object.assign(config,req.body);emit("configuration.updated",config);res.json(config)});
app.get("/api/v1/admin/audit-logs",auth,admin,(_req,res)=>res.json([{id:1,action:"Sandbox system initialized",actor:"System",createdAt:new Date().toISOString()}]));
app.get("/api/v1/admin/reconciliation",auth,admin,(_req,res)=>res.json({status:"Sandbox only",unreconciled:0,settled:0}));

const server=app.listen(Number(process.env.PORT||4000),()=>console.log(`BARKPAY API listening on http://localhost:${process.env.PORT||4000}`));
wss=new WebSocketServer({server,path:"/ws"});
