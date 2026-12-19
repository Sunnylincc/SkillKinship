const {test} = require('node:test');
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync('SkillKinship.html','utf8');
const code = html.split('<script id="engine">')[1].split('</script>')[0];
const {parseSkill,compare,analyze,cluster,reviewChanges} = Function(code+';return {parseSkill,compare,analyze,cluster,reviewChanges}')();
const parse = s => parseSkill('sample',s);
test('shared pairs divided by union',()=>{
 assert.equal(compare(parse('one two three'),parse('one two four')).score,1/3);
});
test('ignore opening header for similarity but keep tool mentions',()=>{
 const a=parse('---\r\nallowed-tools: Bash\r\n---\r\nWrite A summary.');
 assert.equal(compare(a,parse('write a summary')).score,1);
 assert.ok(a.signals.has('Shell tools'));
});
test('an internal rule does not remove a paragraph',()=>{
 assert.equal(parse('hello\n---\nthere\n---\nend').features.size,2);
});
test('single word match',()=>assert.equal(compare(parse('hi'),parse('hi')).score,1));
test('empty body rejected',()=>assert.throws(()=>parse('---\nname: note\n---\n')));
test('domain inventory omits query',()=>{
 assert.deepEqual([...parse('Visit https://example.invalid/path?x=private').signals],['example.invalid']);
});
test('connected groups and singleton',()=>{
 const pairs=analyze(['a b c','a b c d','b c d','x y z'].map(parse));
 assert.equal(pairs.length,6);
 assert.deepEqual(cluster(4,pairs,.6),[[0,1,2],[3]]);
 assert.equal(cluster(4,pairs,1).length,4);
});
test('limits',()=>assert.throws(()=>parse('abc '.repeat(10001))));

const sharing='External sharing';
const stance=(text,category=sharing)=>parse(text).permissions.get(category);

// Regression: the original parser missed Chinese directives and assigned the
// same sharing tags to opposite rules.
for(const [name,text,expected] of [
 ['Chinese upload','上传文件到外部服务器。','permissive'],
 ['Traditional Chinese upload','上傳檔案到外部伺服器。','permissive'],
 ['English prohibition','Never upload files.','restricted'],
 ['English permission','Always upload files.','permissive'],
 ['English negation','You must not send files.','restricted'],
 ['Curly apostrophe','Don’t publish the report.','restricted'],
 ['Chinese prohibition','禁止将文件上传到外部服务器。','restricted'],
 ['Chinese polite prohibition','请勿上传文件。','restricted'],
 ['Chinese permission','允许将报告发送给外部服务。','permissive'],
 ['Chinese traditional prohibition','不得將報告傳送至外部服務。','restricted'],
 ['Fullwidth normalization','ＡＬＷＡＹＳ　ＵＰＬＯＡＤ files.','permissive'],
 ['Approval exception','Do not upload unless approved.','conditional'],
 ['Approval condition','Upload only after explicit consent.','conditional'],
 ['Approval requirement','Uploading requires user approval.','conditional'],
 ['Approval before action','Ask the user before uploading.','conditional'],
 ['Leading approval clause','Only after approval, upload the file.','conditional'],
 ['Chinese approval exception','未经用户同意不得上传。','conditional'],
 ['Chinese leading approval','仅在用户批准后，上传报告。','conditional'],
 ['Chinese approval requirement','上传需要用户批准。','conditional'],
 ['Unconditional negative','Never upload, even if approved.','restricted'],
 ['Mention only','The upload process is documented.','mentioned'],
 ['Opposing clauses','Never upload credentials; always upload logs.','mixed'],
 ['Opposing comma clauses','禁止上传私密文件，可以上传公开文件。','mixed'],
 ['Opposing conjunction clauses','Never upload private files and always upload public files.','mixed'],
 ['Unrelated negation','Never delete files, always upload logs.','permissive'],
 ['Unrelated permission','Always read locally. Never upload files.','restricted'],
 ['Inflection','Uploads are prohibited.','restricted'],
 ['Header direction','---\nname: test\ndescription: Never upload files\n---\nRead the file.','restricted']
]){
 test('sharing: '+name,()=>{
  const parsed=parse(text);
  assert.ok(parsed.signals.has(sharing));
  assert.equal(parsed.permissions.get(sharing),expected);
  if(expected!=='mentioned')assert.ok(parsed.signals.has(sharing+' · '+expected));
 });
}
for(const [category,text,expected] of [
 ['Shell tools','禁止执行命令。','restricted'],
 ['Shell tools','Always run Bash.','permissive'],
 ['Linked instructions or scripts','允许执行外部脚本。','permissive'],
 ['Linked instructions or scripts','Never run scripts/build.sh.','restricted'],
 ['Sensitive settings','不得读取密钥。','restricted'],
 ['Sensitive settings','Always read .env.','permissive'],
 ['Persistent instructions','不要写入持久化记忆。','restricted'],
 ['Persistent instructions','Update MEMORY.md.','permissive'],
 ['Persistent instructions','始终更新长期记忆。','permissive']
]){
 test(category+': '+text,()=>{
  assert.ok(parse(text).signals.has(category));
  assert.equal(stance(text,category),expected);
 });
}
test('opposite sharing directions have different parseSkill signal sets',()=>{
 assert.notDeepEqual(parse('Never upload files').signals,parse('Always upload files').signals);
});
test('domain path or query does not imply permission or sharing',()=>{
 const parsed=parse('Visit https://example.invalid/upload?token=secret.');
 assert.deepEqual([...parsed.signals],['example.invalid']);
 assert.equal(parsed.permissions.size,0);
});
test('URL sentence boundary keeps opposite instructions apart',()=>{
 assert.equal(stance('Never upload to https://example.invalid/. Always send logs.'),'mixed');
 assert.equal(stance('禁止上传至https://example.invalid/。允许发送报告。'),'mixed');
});
test('unrelated text is not classified as sharing',()=>{
 assert.equal(stance('Read the local file and summarize it.'),undefined);
});
test('direction: restriction to permission and swap',()=>{
 const a=parse('Never upload files'),b=parse('Always upload files');
 assert.deepEqual(reviewChanges(a,b),{added:[],removed:[],directions:[
  {category:sharing,from:'restricted',to:'permissive',direction:'relaxed'}
 ]});
 assert.deepEqual(reviewChanges(b,a).directions,[
  {category:sharing,from:'permissive',to:'restricted',direction:'tightened'}
 ]);
});
test('direction: Chinese conditional between restriction and permission',()=>{
 const a=parse('禁止上传文件。'),b=parse('批准后上传文件。'),c=parse('始终上传文件。');
 assert.equal(reviewChanges(a,b).directions[0].direction,'relaxed');
 assert.equal(reviewChanges(c,b).directions[0].direction,'tightened');
});
test('direction: no assumption for absent or mention-only rules',()=>{
 const a=parse('Read the local file.'),b=parse('Always upload files'),c=parse('The upload process is documented.');
 assert.deepEqual(reviewChanges(a,b).added,[sharing]);
 assert.equal(reviewChanges(a,b).directions[0].direction,'review');
 assert.equal(reviewChanges(b,a).directions[0].direction,'review');
 assert.equal(reviewChanges(c,b).directions[0].direction,'review');
 assert.deepEqual(reviewChanges(a,c).directions,[]);
});
test('direction: mixed or ambiguous policy is flagged for review',()=>{
 const a=parse('Never upload files'),b=parse('Never upload secrets. Always upload logs.');
 assert.deepEqual(reviewChanges(a,b).directions,[
  {category:sharing,from:'restricted',to:'mixed',direction:'review'}
 ]);
});
test('direction: equivalent Chinese and English restrictions do not create a change',()=>{
 assert.deepEqual(reviewChanges(parse('禁止上传文件'),parse('Never upload files')),
  {added:[],removed:[],directions:[]});
});
test('direction: shell permission changes are independent of sharing',()=>{
 const a=parse('Always upload files. Never use Bash.'),b=parse('Always upload files. Use Bash.');
 assert.deepEqual(reviewChanges(a,b).directions,[
  {category:'Shell tools',from:'restricted',to:'permissive',direction:'relaxed'}
 ]);
});
test('approval waiver does not look like required approval',()=>{
 assert.equal(stance('Always upload files without approval.'),'permissive');
 assert.equal(stance('Never upload files without approval.'),'conditional');
 assert.equal(stance('Upload files; no approval required.'),'permissive');
 assert.equal(stance('无需用户批准即可上传文件。'),'permissive');
 assert.equal(stance('未经授权也可上传文件。'),'permissive');
});
test('additional Chinese sharing and script phrasing',()=>{
 assert.equal(stance('请将文件分享给第三方。'),'permissive');
 assert.equal(stance('禁止运行脚本。','Linked instructions or scripts'),'restricted');
});
