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
// An oversized texture can decode successfully yet render as a black box in WebGL.
for (const {file,url} of assets) {
  if (!/\.(png|webp)$/i.test(url)) continue;
  const {width,height} = await sharp(file).metadata();
  if (Math.max(width,height) > 4096) {
    throw new Error(`Repack oversized mobile texture ${url} (${width}x${height})`);
  }
}
console.log('Verified lossless WebP replacements:',paths.size);
const rewrite = code => code.replace(/\/assets\/[^"'`\n]+?\.png/gi, url => paths.get(url) ?? url);
// Phone layouts render these illustrations far below their source dimensions.
// Keep original desktop assets and every animation frame. Only resize still art.
const mobileArt = {};
// Touch cards loop without hover. Pack every second frame of the 102-frame
// sheets at twice the frame duration so the loop keeps its original pace.
const cardLoops = {};
for (const {file,url} of [...assets]) {
  if (!url.includes('/chapter-select-idle/')) continue;
  const width = 168, pageHeight = 288, pages = 51;
  const sheet = await sharp(file).resize(width * 11, pageHeight * 10, {fit:'fill'})
    .ensureAlpha().raw().toBuffer();
  const pixels = Buffer.alloc(width * pageHeight * pages * 4);
  for (let page = 0; page < pages; page++) {
    const frame = page * 2;
    for (let y = 0; y < pageHeight; y++) {
      const row = Math.floor(frame / 11) * pageHeight + y;
      const offset = (row * 11 + frame % 11) * width * 4;
      sheet.copy(pixels, (page * pageHeight + y) * width * 4, offset, offset + width * 4);
    }
  }
  const dest = join(cache, 'card-' + url.split('/').pop() + '.webp');
  const raw = {width, height:pageHeight * pages, pageHeight, channels:4};
  const info = await sharp(pixels, {raw}).webp({quality:82, loop:0, delay:140}).toFile(dest);
  if (info.pages !== pages) throw new Error('Incomplete card animation: ' + url);
  cardLoops[url] = url.replace('/ui/', '/phone/').replace(/\.png$/, '.webp');
  assets.push({file:dest,url:cardLoops[url]});
}
for (const {file,url} of [...assets]) {
  if (!url.startsWith('/assets/ui/') || !url.endsWith('.webp')) continue;
  const path = url.slice('/assets/ui/'.length);
  let size;
  if (/^tutorials\/tuts/.test(path)) size = 960;
  else if (/^backgrounds\//.test(path)) size = 1280;
  else if (/^chapter-selection\/[^/]+\.webp$/.test(path)) size = 560;
  else if (/^(m|w|hand_gesture|keyboard_gesture)\.webp$/.test(path)) size = 420;
  else if (/^game-ui\/grid-second-bg/.test(path)) size = 1280;
  else if (/^game-ui\/grid\d?\.webp$/.test(path)) size = 720;
  else if (/^game-ui\/red_tile\.webp$/.test(path)) size = 192;
  else if (/^game-ui\/blood-screen\//.test(path)) size = 1024;
  else continue;
  const dest = file + '.' + size + '.webp';
  try { await stat(dest); }
  catch {
    await sharp(file).resize(size,size,{fit:'inside',withoutEnlargement:true})
      .webp({lossless:true}).toFile(dest);
  }
  if ((await stat(dest)).size >= (await stat(file)).size) continue;
  mobileArt[url] = '/assets/phone/' + path;
  assets.push({file:dest,url:mobileArt[url]});
}
const phoneQuery = '(pointer: coarse) and (max-width: 1024px) and (max-height: 1024px)';
// Inline both states so a late network revalidation cannot hide the controls.
const dpadImages = {};
for (const dir of ['up', 'down', 'left', 'right']) {
  for (const suffix of ['', '-pressed']) {
    const key = dir + suffix;
    const bytes = await readFile('public/assets/ui/dpad/arrow-' + key + '.png');
    dpadImages[key] = 'data:image/png;base64,' + bytes.toString('base64');
  }
}
function responsiveCss(css) {
  const overrides = [];
  const result = css.replace(/url\(['"]?(\/assets\/ui\/backgrounds\/[^)'"]+)['"]?\)/g, (full,url) => {
    if (!mobileArt[url]) return full;
    const key = '--phone-art-' + overrides.length;
    overrides.push(key + ':url("' + mobileArt[url] + '")');
    return 'var(' + key + ',' + full + ')';
  });
  return result + '@media ' + phoneQuery + '{:root{' + overrides.join(';') + '}}';
}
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
  define: {
    __CARD_LOOPS__: JSON.stringify(cardLoops),
    __PHONE_ART__: JSON.stringify(mobileArt),
    __PHONE_QUERY__: JSON.stringify(phoneQuery),
    __DPAD_IMAGES__: JSON.stringify(dpadImages)
  },
  build:{outDir,copyPublicDir:false},
  plugins:[{
    name:'guest-assets',enforce:'pre',
    transformIndexHtml: {order:'pre',handler: rewrite},
    transform(code,id) {
      if (id.endsWith('/src/index.css')) return responsiveCss(rewrite(code));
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
