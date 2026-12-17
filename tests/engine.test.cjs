const {test} = require('node:test');
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync('SkillKinship.html','utf8');
const code = html.split('<script id="engine">')[1].split('</script>')[0];
const {parseSkill,compare,analyze,cluster} = Function(code+';return {parseSkill,compare,analyze,cluster}')();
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
