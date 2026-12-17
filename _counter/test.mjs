import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
const env={DB:{prepare(sql){const q=db.prepare(sql);return {bind(...args){return {run:()=>q.run(...args)}},all(){return {results:q.all()}}}}}};
const origin='https://moneishkumar.com';
function call(method, country, options={}) {
 const r=new Request('https://counter.invalid/views'+(options.suffix||''),{method,headers:{Origin:options.origin||origin,'X-Page-View':options.flag??'1', 'CF-IPCountry':'JP'},body:options.body});
 Object.defineProperty(r,'cf',{value: {country}});
 return worker.fetch(r,env);
}
assert.deepEqual(await (await call('GET')).json(),[]);
assert.equal((await call('OPTIONS')).status,204);
assert.equal((await call('POST','US',{origin:'https://other.invalid'})).status,403);
assert.equal((await call('POST','US',{flag:''})).status,400);
assert.equal((await call('POST','US',{body:'{}'})).status,400);
assert.equal((await call('POST','US',{body:new Uint8Array([0])})).status,400);
// Unlike an omitted body in Node, workerd exposes an empty POST as a stream.
assert.equal((await call('POST','US',{body:''})).status,204);
assert.deepEqual(await (await call('GET')).json(),[{country:'US',views:1}]);
assert.equal((await call('POST','US',{suffix:'?country=CA'})).status,404);
assert.equal((await call('DELETE')).status,405);
for(const v of [undefined,'XX','T1','ZZ','usa','US','IN','US'])assert.equal((await call('POST',v)).status,204);
const response=await call('GET');assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
assert.deepEqual(await response.json(),[{country:'US',views:3},{country:'IN',views:1}]);
assert.deepEqual(db.prepare('pragma table_info(country_views)').all().map(c=>c.name),['country','views']);
console.log('Local Worker handler + in-memory SQLite passed: CORS, method and input checks, country-only writes, aggregation, no client country override.');db.close();
