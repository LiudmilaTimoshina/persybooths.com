// Rebuild the isolated FAQPage overlay on top of the verified site release.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {transformSync} from 'esbuild'
import {createHash} from 'node:crypto'
const entry='dist/staging/header-v2-preview/bundle.js'
const base=execFileSync('git',['show','67fb79e150a60afe6576b02bf6ad12eb70cecad9:'+entry])
if(createHash('sha256').update(base).digest('hex')!=='3940c2b46abb730ea1cac5c0b1c378645bf9796250a18c33f7c752da09495d3c')throw Error('Base mismatch')
const source=readFileSync('src/modules/faqPage.js','utf8').replace('export function','function')
const tail="\n// Run after the existing bundle has registered its site initializer.\nif (document.readyState === 'loading') {\n  document.addEventListener('DOMContentLoaded', syncFaqPage, {once:true});\n} else {\n  syncFaqPage();\n}\n"
const result=transformSync(source+tail,{format:'iife',target:'es2020',minify:true})
writeFileSync(entry,Buffer.concat([base,Buffer.from('\n;'+result.code)]))
