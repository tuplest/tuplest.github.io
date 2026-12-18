import { cp, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readPost } from './lib/post-source.mjs';
import { renderMarkdown } from './lib/markdown.mjs';

async function copyImage(folder, output, url) {
  const name = decodeURIComponent(url.split(/[?#]/)[0]);
  const path = await realpath(resolve(folder, name));
  const local = relative(await realpath(folder), path);
  if (isAbsolute(local) || local.startsWith('..') || name.split(/[\\/]/).includes('..') ||
      !/\.(png|jpe?g|gif|webp|avif|svg|bmp|ico)$/i.test(name)) {
    throw Error('Use an image path within the post folder: ' + url);
  }
  const target = join(output, name);
  await mkdir(dirname(target), { recursive:true });
  await cp(path, target);
}

export async function build(root = process.cwd()) {
  root = resolve(root);
  const output = join(root, 'dist');
  const stage = await mkdtemp(join(root, '.tuple-build-'));
  const posts = [];
  try {
    await cp(join(root, 'public'), stage, { recursive:true });
    const aboutSource = await readFile(join(stage, 'about.md'), 'utf8');
    const titleLine = /^\s*#\s+([^\r\n]+)(?:\r?\n|$)/.exec(aboutSource);
    if (!titleLine) throw Error('Start public/about.md with a Markdown heading (# Title).');
    const about = {
      title: titleLine[1].trim(),
      html: String(await renderMarkdown(aboutSource.slice(titleLine[0].length)))
    };
    await writeFile(join(stage, 'about.js'), 'const aboutPage = ' + JSON.stringify(about) + ';\n');
    for (const entry of await readdir(join(root,'posts'), {withFileTypes:true})) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const folder = join(root, 'posts', entry.name);
      const sources = (await readdir(folder,{withFileTypes:true})).filter(f=>f.isFile() && extname(f.name).toLowerCase()==='.md');
      if (sources.length!==1) throw Error('Expected exactly one Markdown file in ' + folder);
      const {metadata, body} = readPost(await readFile(join(folder,sources[0].name),'utf8'));
      if (metadata.draft || metadata.isPrivate) continue;
      const rendered = await renderMarkdown(body,'posts/'+encodeURIComponent(entry.name)+'/');
      for (const url of new Set(rendered.data.localImages)) {
        await copyImage(folder, join(stage,'posts',entry.name), url);
      }
      posts.push({id:entry.name, title:metadata.title, date:metadata.date, category:metadata.category,
        tags:metadata.tags, summary:metadata.desc, headings:rendered.data.headings,
        searchText:rendered.data.searchText, html:String(rendered)});
    }
    await writeFile(join(stage,'posts.js'),'const posts = '+JSON.stringify(posts)+';\n');
    await writeFile(join(stage,'.tuple-build'),'Tuple\n');
    const existing = await lstat(output).catch(e=>{if (e.code!=='ENOENT') throw e;});
    if (existing) {
      if (!existing.isDirectory() || await readFile(join(output,'.tuple-build'),'utf8')!=='Tuple\n') throw Error('The dist path must be a Tuple build directory.');
      await rm(output,{recursive:true});
    }
    await rename(stage,output);
    return posts.length;
  } finally {
    await rm(stage,{recursive:true,force:true});
  }
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  console.log('Built %d post(s) into dist/.', await build());
}

