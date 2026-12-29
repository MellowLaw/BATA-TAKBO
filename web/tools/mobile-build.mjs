import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, readdir, copyFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { build } from 'vite';
import { zipSync } from 'fflate';

const cache = 'node_modules/.cache/bata-lossless';
await mkdir(cache, { recursive: true });
async function files(root) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries.filter(e => e.isFile()).map(e => join(e.parentPath, e.name).replaceAll('\\','/'));
}

// Only literal asset URLs are rewritten. Keep all computed frame and D-pad paths intact.
const sources = (await files('src')).filter(f => /\.(js|css)$/.test(f));
const text = (await Promise.all([...sources, 'public/sw.js'].map(f => readFile(f, 'utf8')))).join('\n');
const paths = new Map();
const assets = [];
const queue = [];
for (const file of await files('public')) {
  const url = file.slice('public'.length);
  if (/\.aseprite$|^\/_redirects$|\/main-title-admin\.png$/.test(url)) continue;
  if (/^\/icons\/icon-\d+\.png$/.test(url)) {
    // The three source icons are all 1024px. Match the web manifest sizes.
    const size = Number(url.match(/icon-(\d+)/)[1]);
    const dest = join(cache, 'icon-' + size + '.png');
    await sharp(file).resize(size, size).png().toFile(dest);
    assets.push({file:dest,url});
    continue;
  }
  if (/\.png$/i.test(url) && url.startsWith('/assets/')) {
    if (text.includes(url)) {
      if ((await stat(file)).size > 8192) {
        queue.push({file,url});
        continue;
      }
    } else if (!url.startsWith('/assets/ui/dpad/') && !url.startsWith('/assets/ui/User Profiles/')) continue;
  }
  if (url === '/assets/fonts/GigaSaturn.ttf' && !text.includes(url)) continue;
  assets.push({file,url});
}

// Compare decoded sRGB and alpha, ignoring RGB only for fully transparent pixels.
async function pixels(input) {
  const {data,info} = await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for (let i=3;i<data.length;i+=4) if (!data[i]) data.fill(0,i-3,i);
  return [info.width,info.height,createHash('sha256').update(data).digest('hex')].join(':');
}
async function worker() {
  for (let job; (job = queue.pop());) {
    const {file,url} = job;
    const input = await readFile(file);
    const key = createHash('sha256').update(input).digest('hex');
    const cached = join(cache,key+'.webp');
    let output;
    try { output = await readFile(cached); }
    catch (err) {
      if (err.code !== 'ENOENT') throw err;
      const meta = await sharp(input).metadata();
      if (Math.max(meta.width,meta.height)>16383 || meta.depth !== 'uchar' || meta.pages>1) {
        assets.push(job);
        continue;
      }
      output = await sharp(input).webp({lossless:true,effort:4}).toBuffer();
      await writeFile(cached,output);
    }
    if (output.length >= input.length || await pixels(input) !== await pixels(output)) {
      assets.push(job);
      continue;
    }
    const dest = url.replace(/\.png$/i,'.webp');
    paths.set(url,dest);
    assets.push({file:cached,url:dest});
  }
}
await Promise.all([worker(), worker(), worker()]);
console.log('Verified lossless WebP replacements:',paths.size);
const rewrite = code => code.replace(/\/assets\/[^"'`\n]+?\.png/gi, url => paths.get(url) ?? url);
// Let Vite resolve generated CSS images against the same files we ship.
const publicDir = join(cache, 'public');
for (const {file,url} of assets) {
  const dest = publicDir + url;
  await mkdir(dirname(dest),{recursive:true});
  if (url === '/sw.js') await writeFile(dest,rewrite(await readFile(file,'utf8')));
  else await copyFile(file,dest);
}
const siteBuild = process.argv.includes('--site');
const outDir = siteBuild ? 'dist' : 'dist-mobile';
await build({
  publicDir,
  build:{outDir,copyPublicDir:false},
  plugins:[{
    name:'guest-assets',enforce:'pre',
    transformIndexHtml: {order:'pre',handler: rewrite},
    transform(code,id) {
      if (id.replaceAll('\\','/').includes('/src/') && /\.(js|css)$/.test(id)) return rewrite(code);
    }
  }]
});
for (const {file,url} of assets) {
  const dest = outDir + url;
  await mkdir(dirname(dest),{recursive:true});
  await copyFile(publicDir + url,dest);
}
const archive = {};
for (const file of await files(outDir)) {
  const name = file.slice(outDir.length+1);
  archive[name] = [await readFile(file),{level:/\.(mp[34]|ogg|webp|png)$/.test(name)?0:6}];
}
// Catch broken literal asset paths, including CSS URLs, before packaging.
for (const [name,[data]] of Object.entries(archive)) {
  if (!/^(index\.html|sw\.js|assets\/(GameScene|HUDScene|AudioManager|index)-.*\.(js|css))$/.test(name)) continue;
  for (const [,url] of data.toString().matchAll(/[("'`](\/(?:icons|assets)\/[^"'`)]+?\.\w{2,8})[)"'`]/g)) {
    if (!url.includes('$') && !archive[decodeURIComponent(url.slice(1))]) {
      throw new Error('Missing mobile asset in ' + name + ' ' + url);
    }
  }
}
if (!siteBuild) {
  const zip = zipSync(archive);
  await writeFile('Bata-Takbo-Mobile.zip',zip);
  console.log('Mobile ZIP bytes:',zip.length);
}
