import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { build } from '../build.mjs';
import { renderMarkdown } from '../lib/markdown.mjs';

test('renders repository cards and both admonition syntaxes', async () => {
  const html = String(await renderMarkdown([
    '::github{repo="saicaca/fuwari"}',
    '',
    ':::note[직접 **쓴** 제목]',
    '내용',
    ':::',
    '',
    '> [!TIP]',
    '> **유용한 팁**',
    '',
    '> 평범한 인용문',
    '',
    '::github{repo="../repo"}',
  ].join('\n')));
  assert.match(html, /href="https:\/\/github.com\/saicaca\/fuwari" class="repo-card"/);
  assert.match(html, /class="admonition admonition-note"/);
  assert.match(html, /직접 <strong>쓴<\/strong> 제목/);
  assert.match(html, /class="admonition admonition-tip"/);
  assert.match(html, /<strong>유용한 팁<\/strong>/);
  assert.match(html, /<blockquote>\s*<p>평범한 인용문/);
  assert.equal(html.match(/class="repo-card"/g).length, 1);
});

test('publish a Markdown folder and relative image, then remove both on rebuild',async t=>{
  const root=await mkdtemp(join(tmpdir(),'tuple-static-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const folder=join(root,'posts','회고');
  await mkdir(join(folder,'img'),{recursive:true});
  await mkdir(join(root,'public'));
  await writeFile(join(root,'public/about.md'),'# 작성자\n\n**소개**입니다.');
  const raw="---\ntitle: 회고\ndate: '2026-12-18'\ncategory: 개발\n---\n## 시작\n![설명](./img/test.png)";
  await writeFile(join(folder,'글.md'),raw);
  await writeFile(join(folder,'img/test.png'),'sample');
  assert.equal(await build(root),1);
  const output=join(root,'dist');
  const about=runInNewContext(await readFile(join(output,'about.js'),'utf8')+'\naboutPage');
  assert.equal(about.title,'작성자');
  assert.match(about.html,/<strong>소개<\/strong>/);
  const posts=runInNewContext(await readFile(join(output,'posts.js'),'utf8')+'\nposts');
  assert.equal(posts[0].headings[0].label,'시작');
  assert.ok(posts[0].html.includes('posts/'+encodeURIComponent('회고')+'/img/test.png'));
  assert.equal(await readFile(join(output,'posts/회고/img/test.png'),'utf8'),'sample');
  await writeFile(join(folder,'글.md'),raw.replace('./img/test.png','./img/missing.png'));
  await assert.rejects(build(root),/missing\.png/);
  assert.equal(await readFile(join(output,'posts/회고/img/test.png'),'utf8'),'sample');
  await writeFile(join(folder,'글.md'),raw.replace('category: 개발','category: 개발\ndraft: true'));
  assert.equal(await build(root),0);
  await assert.rejects(stat(join(output,'posts/회고/img/test.png')),{code:'ENOENT'});
});

