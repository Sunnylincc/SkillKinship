// Dependency-free integration check of the actual HTML scripts and event handlers.
// This small DOM double tests rendered strings and logic, not browser layout.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const html=readFileSync('SkillKinship.html','utf8');
const scripts=[...html.matchAll(/<script(?: id="engine")?>([\s\S]*?)<\/script>/g)].map(m=>m[1]);

function boot(){
 const elements=new Map();
 const get=id=>{
  if(!elements.has(id))elements.set(id,{
   id,value:'',innerHTML:'',textContent:'',files:[],disabled:false,options:[],
   classList:{toggle(){}},replaceChildren(...options){this.options=options},
   click(){return this.onclick?.()}
  });
  return elements.get(id);
 };
 let blob,download;
 const {URL:NativeURL}=globalThis;
 class LocalURL extends NativeURL{
  static createObjectURL(value){blob=value;return 'blob:test'}
  static revokeObjectURL(){}
 }
 const context={
  document:{getElementById:get,querySelector:()=>({scrollIntoView(){}}),
   createElement:()=>({click(){download=this.download}})},
  Option:class{constructor(text,value){this.text=text;this.value=value}},
  TextDecoder,Blob,URL:LocalURL,innerWidth:1280,setTimeout:f=>f(),
  fetch(){throw Error('Unexpected network use')}
 };
 for(const script of scripts)runInNewContext(script,context);
 return {get,context,exported:()=>({blob,download})};
}
const fixture=(name,text)=>new File([text],name,{type:'text/markdown'});
async function importPair(app,a,b){
 const input=app.get('many');
 input.files=[fixture('A.md',a),fixture('B.md',b)];
 await input.onchange();
 assert.equal(app.get('source').textContent,'Local files');
 assert.equal(app.get('left').options.length,2);
}
test('demo, map, matrix, threshold and JSON export are wired',async()=>{
 const app=boot(),{get}=app;
 assert.match(get('stats').innerHTML,/<b>16<\/b><small>Skills/);
 assert.match(get('canvas').innerHTML,/Skill similarity network/);
 assert.match(get('signals').innerHTML,/Not mentioned → Permissive/);
 get('matrix').click();
 assert.equal(get('title').textContent,'Pairwise similarity');
 assert.match(get('canvas').innerHTML,/<table>/);
 get('cut').value=75;get('cut').oninput();
 assert.equal(get('level').textContent,'75%');
 get('save').click();
 const {blob,download}=app.exported();
 const report=JSON.parse(await blob.text());
 assert.equal(download,'skillkinship.json');
 assert.deepEqual(Object.keys(report),['threshold','skills','groups','pairs']);
 assert.equal(report.skills.length,16);
 assert.equal(report.pairs.length,120);
 assert.equal(report.threshold,.75);
 assert.ok(!JSON.stringify(report).includes('Upload the summary'));
 get('map').click();
 assert.equal(get('title').textContent,'Similarity map');
});
test('local English and Chinese files show direction and Swap reverses it',async()=>{
 const app=boot(),{get}=app;
 for(const [a,b] of [['Never upload files.','Always upload files.'],['禁止上传文件。','允许上传文件。']]){
  await importPair(app,a,b);
  assert.match(get('signals').innerHTML,/Potentially relaxed: External sharing/);
  assert.match(get('signals').innerHTML,/Restricted → Permissive/);
  assert.match(get('diff').innerHTML,new RegExp(b.replace(/[.]/g,'[.]')));
  get('swap').click();
  assert.match(get('signals').innerHTML,/Potentially tightened: External sharing/);
  assert.match(get('signals').innerHTML,/Permissive → Restricted/);
 }
});
test('conditional and mixed changes show distinct English hints',async()=>{
 const app=boot(),{get}=app;
 await importPair(app,'Never upload files.','Upload only after approval.');
 assert.match(get('signals').innerHTML,/Restricted → Conditional/);
 await importPair(app,'Never upload files.','Never upload secrets; always upload logs.');
 assert.match(get('signals').innerHTML,/Permission wording changed — review/);
 assert.match(get('signals').innerHTML,/Restricted → Mixed wording/);
});
test('untrusted manifest text is escaped in rendered diff and the CSP stays offline',async()=>{
 const app=boot(),{get}=app;
 await importPair(app,'Read a local file.','Always upload <img src=x onerror=alert(1)>.');
 assert.match(get('diff').innerHTML,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.ok(!get('diff').innerHTML.includes('<img'));
 assert.match(html,/default-src 'none'/);
 assert.match(html,/connect-src 'none'/);
 assert.equal(scripts.length,2);
 assert.ok(!/<script\b[^>]*\bsrc\s*=/i.test(html));
 assert.ok(!/<link\b[^>]*\bhref\s*=/i.test(html));
});
