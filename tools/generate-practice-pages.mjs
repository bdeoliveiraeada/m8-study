import {execFileSync} from "node:child_process";
import {mkdir, readFile, writeFile} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";

const require=createRequire(import.meta.url);
global.window=global;
require("../question-bank.js");
const safeQuestions=window.COURSE_BANK.filter(q=>q.solutionSame&&q.practiceSafe!==false);
const pages=new Map();
for(const q of safeQuestions) {
  const file=q.file.split("/").pop();
  if(!pages.has(file)) pages.set(file,new Set());
  pages.get(file).add(q.page);
}
const poppler=process.env.PDFTOHTML||"/Users/biafreitas/.cache/codex-runtimes/codex-primary-runtime/dependencies/native/poppler/poppler/bin/pdftohtml";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const outDir=path.join(root,"materials/practice-pages");
await mkdir(outDir,{recursive:true});

function attrs(source) {
  return Object.fromEntries([...source.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
}

for(const [file,pageNumbers] of pages) {
  const pdf=path.join(root,"materials",file);
  for(const pageNo of pageNumbers) {
    const prefix=path.join(os.tmpdir(),`m8-pdf-${process.pid}-${file.replace(/\W/g,"-")}-${pageNo}`);
    execFileSync(poppler,["-xml","-i","-f",String(pageNo),"-l",String(pageNo),pdf,prefix],{stdio:"ignore"});
    const xml=await readFile(`${prefix}.xml`,"utf8");
    const pageAttrs=attrs(xml.match(/<page\b([^>]*)>/)?.[1]||"");
    const width=Number(pageAttrs.width),height=Number(pageAttrs.height),colors=new Map();
    for(const match of xml.matchAll(/<fontspec\b([^>]*)\/>/g)) {
      const font=attrs(match[1]);
      colors.set(font.id,(font.color||"#000000").toLowerCase());
    }
    const masks=[];
    for(const match of xml.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
      const item=attrs(match[1]),color=colors.get(item.font)||"#000000";
      const rgb=color.match(/^#([0-9a-f]{6})$/i)?.[1];
      if(!rgb) continue;
      const [red,green,blue]=[0,2,4].map(i=>parseInt(rgb.slice(i,i+2),16));
      if(Math.max(red,green,blue)-Math.min(red,green,blue)<22) continue;
      const x=Number(item.left),y=Number(item.top),w=Number(item.width),h=Number(item.height);
      if(![x,y,w,h].every(Number.isFinite)||!w||!h) continue;
      masks.push(`<rect x="${Math.max(0,x-1.5)}" y="${Math.max(0,y-1.5)}" width="${w+3}" height="${h+3}" fill="#fff"/>`);
    }
    const basename=file.replace(/\.pdf$/i,"");
    const pagePng=await readFile(path.join(root,"materials/page-images",`${basename}-p${String(pageNo).padStart(2,"0")}.png`));
    const image=`data:image/png;base64,${pagePng.toString("base64")}`;
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image href="${image}" width="${width}" height="${height}"/>${masks.join("")}</svg>`;
    await writeFile(path.join(outDir,`${basename}-p${String(pageNo).padStart(2,"0")}.svg`),svg);
    console.log(`${basename} page ${pageNo}: hid ${masks.length} colored answer fragments`);
  }
}
