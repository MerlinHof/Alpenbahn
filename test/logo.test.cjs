const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');

test('offline loading mark matches the README artwork and is reused in carriage prints',()=>{
 const match=read('index.html').match(/id="steam-mark"[^>]+src="data:image\/svg\+xml;base64,([^"]+)"/);
 assert.ok(match);
 assert.equal(Buffer.from(match[1],'base64').toString('utf8'),read('assets/alpenbahn-steam.svg'));
 assert.match(read('README.md'),/src="\.\/assets\/alpenbahn-steam\.svg"/);
 assert.match(read('src/interior.js'),/drawImage\(mark,/);
});
