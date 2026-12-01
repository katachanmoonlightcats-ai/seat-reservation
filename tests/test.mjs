import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../worker/worker.js',import.meta.url),'utf8').replace("import seats from './seats.json';",'const seats='+fs.readFileSync(new URL('../worker/seats.json',import.meta.url),'utf8')+';');
const worker=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default;
const sql=new DatabaseSync(':memory:');sql.exec(fs.readFileSync(new URL('../worker/schema.sql',import.meta.url),'utf8'));
class Stmt{constructor(q,a=[]){this.q=q;this.a=a}bind(...a){return new Stmt(this.q,a)}async all(){return {results:sql.prepare(this.q).all(...this.a)}}async first(){return sql.prepare(this.q).get(...this.a)??null}async run(){return {meta:{changes:sql.prepare(this.q).run(...this.a).changes}}}}
const db={prepare:q=>new Stmt(q),batch:async ss=>{sql.exec('BEGIN');try{const r=[];for(const s of ss)r.push(/^SELECT/i.test(s.q)?await s.all():await s.run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
const env={DB:db,ADMIN_PASSWORD:'test-only-very-long-password',ALLOWED_ORIGIN:'https://test.github.io'};
async function req(p,d,token,origin=env.ALLOWED_ORIGIN){return worker.fetch(new Request('https://test.workers.dev'+p,{method:d===undefined?'GET':'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Seat-Request':'1',...(token?{Authorization:'Bearer '+token}:{})},...(d===undefined?{}:{body:JSON.stringify(d)})}),env)}
const ok=async(r,s=200)=>{assert.equal(r.status,s,await r.clone().text());return r.json()};
await ok(await req('/api/admin/data'),401);await ok(await req('/api/status',undefined,undefined,'https://bad.example'),403);
const {token}=await ok(await req('/api/login',{password:env.ADMIN_PASSWORD}));
const prices=Object.fromEntries(['g','l','b'].flatMap(c=>[1,2,3].map(r=>[c+r,3000])));await ok(await req('/api/admin/prices',{prices},token));
const booking={seat:'A1',name:'テスト予約者',color:'g',rank:1,price:3000};
await ok(await req('/api/reserve',{...booking,rank:2}),400);const one=await ok(await req('/api/reserve',booking),201);await ok(await req('/api/reserve',booking),409);
const pub=await ok(await req('/api/status'));assert.deepEqual(pub.reserved,['A1']);assert(!JSON.stringify(pub).includes(booking.name));assert(!JSON.stringify(pub).includes(one.code));
const data=await ok(await req('/api/admin/data',undefined,token));assert.equal(data.bookings[0].name,booking.name);
await ok(await req('/api/admin/update',{seat:'A1',code:one.code,version:0,checked:true,collected:3000},token));await ok(await req('/api/admin/update',{seat:'A1',code:one.code,version:0,checked:false,collected:0},token),409);
await ok(await req('/api/admin/cash',{cash_count:3000},token));const after=await ok(await req('/api/admin/data',undefined,token));assert.equal(after.cash_count,3000);assert.equal(after.bookings[0].collected,3000);
const csv=await req('/api/admin/csv',undefined,token);assert.equal(csv.status,200);assert((await csv.text()).includes(booking.name));await ok(await req('/api/admin/cancel',{seat:'A1',code:one.code,version:1},token),409);
await ok(await req('/api/admin/update',{seat:'A1',code:one.code,version:1,checked:false,collected:0},token));await ok(await req('/api/admin/cancel',{seat:'A1',code:one.code,version:2},token));assert.deepEqual((await ok(await req('/api/status'))).reserved,[]);
await ok(await req('/api/admin/logout',{},token));await ok(await req('/api/admin/data',undefined,token),401);console.log('PASS: auth, CORS, price, seat validation, duplicate, privacy, check-in, stale version, cash, CSV, cancel, logout');
