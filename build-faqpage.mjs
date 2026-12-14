// Rebuild the isolated FAQPage overlay on top of the verified site release.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {transformSync} from 'esbuild'
import {createHash} from 'node:crypto'
const entry='dist/staging/header-v2-preview/bundle.js'
const base=execFileSync('git',['show','44387c87c387953fc0bf24459f96f8fa214f1449:'+entry])
if(createHash('sha256').update(base).digest('hex')!=='4e68500d8ab08741581b2523112e41ec253ce0422fa19b81323e6c121561f7b0')throw Error('Base mismatch')
const source=readFileSync('src/modules/faqPage.js','utf8').replace('export function','function')
const tail="\n// Run after the existing bundle has registered its site initializer.\nif (document.readyState === 'loading') {\n  document.addEventListener('DOMContentLoaded', syncFaqPage, {once:true});\n} else {\n  syncFaqPage();\n}\n"
const result=transformSync(source+tail,{format:'iife',target:'es2020',minify:true})
writeFileSync(entry,Buffer.concat([base,Buffer.from('\n;'+result.code)]))
