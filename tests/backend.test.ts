import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

test("sandbox login and quote use connected API", async () => {
  const child = spawn("./node_modules/.bin/tsx", ["apps/backend/src/index.ts"], {cwd:"/root/barkpay",env:{...process.env,PORT:"4010"},stdio:"ignore"});
  await new Promise(r=>setTimeout(r,1800));
  try {
    const login = await fetch("http://localhost:4010/api/v1/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mobile:"8801800000001",password:"Customer@123"})});
    assert.equal(login.status,200);
    const j=await login.json() as any;
    assert.equal(j.user.role,"CUSTOMER");
    const quote=await fetch("http://localhost:4010/api/v1/customer/payment-quote",{method:"POST",headers:{Authorization:"Bearer "+j.accessToken,"Content-Type":"application/json"},body:'{"amount":10000,"charge":100}'});
    assert.equal(quote.status,200);
    const q=await quote.json() as any;
    assert.equal(q.total,10100);
    assert.equal(q.remaining,12489900);
  } finally { child.kill("SIGTERM"); }
});
