// Run in a market checkout after npm ci. Keep the existing calculator chunk.
import {build} from 'esbuild';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const cwd = dirname(fileURLToPath(import.meta.url));
const outdir = resolve(cwd, 'dist/staging/header-v2-preview');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const compact = await readFile(resolve(outdir,'chunks/office-noise-compact.js'), 'utf8');
const market = {
  ffc12a663c537e466296b33853172c7481185f945756a93568f848d5bc55972d:'com',
  e6377152fa267be83c7e484ebaffea62db19737dd84b37f29d2954567af6ab46:'uk',
}[sha(compact.replaceAll('\r\n','\n'))];
if (!market) throw Error('Verify the market calculator chunk before updating the entry.');
const options = {absWorkingDir:cwd,bundle:true,format:'esm',minify:true,write:false};
const entry = await build({...options,entryPoints:['src/index-staging.js'],splitting:true,
  outdir,entryNames:'bundle',chunkNames:'chunks/[name]-[hash]'});
// Preserve the tested loader's evaluation order and relative import.meta.url.
const loader = await build({...options,entryPoints:['src/modules/officeNoiseCompactLoader.js'],target:'es2020'});
for (const file of entry.outputFiles) {
  await mkdir(dirname(file.path),{recursive:true});
  const contents = file.path===resolve(outdir,'bundle.js')
    ? file.text+'\n;(() => {\n'+loader.outputFiles[0].text+'})();\n' : file.contents;
  await writeFile(file.path,contents);
  console.log(market,sha(contents),file.path);
}
