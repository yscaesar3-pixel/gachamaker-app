const assert=require('node:assert/strict'),{createClock}=require('./clock-sync');
let actual=100000;
const a=createClock(()=>actual+45000),b=createClock(()=>actual-180000);
a.sample(99990,144980,145000);
b.sample(99980,-80040,-80000);
assert.equal(a.now(),actual);assert.equal(b.now(),actual);
a.sample(100010,145000,145600); // slower sample cannot displace a good one
actual+=1100;assert.equal(a.now(),b.now());assert.equal(a.now(),101100);
a.reset();assert.equal(a.now(),actual+45000);
console.log('PASS: two skewed clocks, midpoint estimation, slow sample rejection, resets');
