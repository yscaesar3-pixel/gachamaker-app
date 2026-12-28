'use strict';
const assert=require('node:assert/strict'),G=require('./store');
const db=new Map(),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
assert.deepEqual(G.parseLines(' 寿司 \r\n\nカレー\r寿司 \n焼肉、ラーメン'),{items:['寿司','カレー','寿司','焼肉、ラーメン'],tooLong:-1});
assert.equal(G.parseLines('a\n'+'あ'.repeat(61)).tooLong,1);
let s=G.create(storage);
assert.equal(s.savePreset('夕食',['寿司','寿司','カレー']).ok,true);
assert.equal(s.savePreset('夕食',['寿司']).ok,false);
assert.equal(s.savePreset('不正',Array(31).fill('x')).ok,false);
assert.equal(s.savePreset('長文',['x'.repeat(61)]).ok,false);
const p=s.presets()[0];p.items.push('外部変更');assert.equal(s.presets()[0].items.length,3);
s.record('寿司','solo');s.record('焼肉','group');s=G.create(storage);
assert.deepEqual(s.presets()[0].items,['寿司','寿司','カレー']);assert.equal(s.history()[0].mode,'group');assert.equal(s.history()[1].text,'寿司');
s.deletePreset(s.presets()[0].id);assert.equal(G.create(storage).presets().length,0);
for(let i=0;i<51;i++)assert.equal(s.savePreset('p'+i,['x']).ok,i<50);
for(let i=0;i<220;i++)s.record('x'+i,'solo');
assert.equal(s.history().length,200);assert.equal(s.history()[0].text,'x219');assert.equal(s.history()[199].text,'x20');
s.deleteHistory(s.history()[0].id);assert.equal(G.create(storage).history().length,199);
s.clearHistory();assert.equal(G.create(storage).history().length,0);
const broken=G.create({getItem(){throw Error('denied')},setItem(){throw Error('denied')}});
assert.equal(broken.persistent(),false);const result=broken.savePreset('一時',['候補']);assert.equal(result.ok,true);assert.equal(result.persistent,false);assert.equal(broken.presets().length,1);
const corrupted=G.create({getItem:()=>'{broken',setItem:()=>{}});assert.equal(corrupted.presets().length,0);
console.log('PASS: parsing, duplicates, validation, persistence, limits, deletion, denied and corrupt storage');

const shareItems=['寿司','寿司','🍛カレー','"引用"','<b>文字</b>','改行\n候補'];
const shared=G.encodeShare('夕食ガチャ',shareItems);
assert.deepEqual(G.decodeShare(shared),{name:'夕食ガチャ',items:shareItems});
assert.deepEqual(G.decodeShare(shared.split('\n').at(-1)),{name:'夕食ガチャ',items:shareItems});
assert.deepEqual(G.decodeShare(shared.replace(/\n/g,'\r\n')),{name:'夕食ガチャ',items:shareItems});
assert.equal(G.decodeShare('ABC234'),null);
assert.equal(G.decodeShare('GM1:{'),null);
assert.equal(G.decodeShare('GM2:{"name":"x","items":["y"]}'),null);
assert.equal(G.decodeShare(shared+'\n'+shared),null);
assert.equal(G.encodeShare('x',Array(31).fill('x')),null);
assert.equal(G.encodeShare('x',['a'.repeat(61)]),null);
assert.equal(G.decodeShare('GM1:'+JSON.stringify({name:'x',items:[{}]})),null);
assert.equal(G.decodeShare('GM1:'+JSON.stringify({name:'x',items:['x'.repeat(61)]})),null);
assert.equal(G.decodeShare('x'.repeat(16001)),null);
assert.deepEqual(G.decodeShare(G.encodeShare('最大',Array(30).fill('🍣'.repeat(30)))).items,Array(30).fill('🍣'.repeat(30)));
console.log('PASS: versioned offline share roundtrip, emoji/duplicates/quotes, strict validation and size limits');

const mystery=G.encodeShare('秘密',shareItems,true);
assert.ok(mystery.includes('GM2:'));
for(const item of shareItems)assert.ok(!mystery.includes(item));
assert.deepEqual(G.decodeShare(mystery),{name:'秘密',items:shareItems,hidden:true});
assert.deepEqual(G.decodeShare(mystery.replace(/\n/g,'\r\n')),{name:'秘密',items:shareItems,hidden:true});
assert.equal(G.decodeShare(mystery+'\n'+shared),null);
assert.equal(G.decodeShare('GM2:////'),null); // invalid UTF-8
assert.equal(G.decodeShare('GM2:abc'),null);
assert.equal(G.decodeShare('GM2:'+btoa('{"name":"x","items":[1]}')),null);
const worst=Array(30).fill('\u0001'.repeat(60));
assert.deepEqual(G.decodeShare(G.encodeShare('\u0001'.repeat(40),worst,true)).items,worst);
assert.deepEqual(G.decodeShare(G.encodeShare('最大',Array(30).fill('🍣'.repeat(30)),true)).items,Array(30).fill('🍣'.repeat(30)));
console.log('PASS: hidden share encoding, old public format compatibility, malformed base64/UTF-8/JSON rejection, maximum-length payload');

for(const hidden of [false,true]){
 const url=G.encodeShareLink('共有',shareItems,hidden);
 assert.ok(url.startsWith('https://yscaesar3-pixel.github.io/gacha-share/#g='));
 assert.deepEqual(G.decodeShare(url),{name:'共有',items:shareItems,...(hidden?{hidden:true}:{})});
 assert.deepEqual(G.decodeShare(G.shareMessage('共有',shareItems,hidden)),G.decodeShare(url));
 assert.deepEqual(G.decodeShare(url.replace('https://yscaesar3-pixel.github.io/gacha-share/','gachamaker-yutaxxx://share/')),G.decodeShare(url));
 assert.equal(G.decodeShare(url+'!'),null);
 assert.equal(G.decodeShare(url.replace('yscaesar3-pixel.github.io','evil.example')),null);
 assert.equal(G.decodeShare(url+'\n'+shared),null);
}
assert.equal(G.encodeShareLink('長い',Array(30).fill('🍣'.repeat(30))),null);
assert.ok(G.shareMessage('長い',Array(30).fill('🍣'.repeat(30)),true).includes('GM2:'));
assert.equal(G.decodeShareLink('https://yscaesar3-pixel.github.io/gacha-share/#g=2.ab'),null);
console.log('PASS: HTTPS/custom scheme roundtrips, untrusted host rejected, long-message fallback');
