/* بصمة النسخة: تُحسب من محتوى ملفات التطبيق المذكورة في sw.js وتُكتب في اسم المخزن،
   فيعرف كل جهاز أن هناك نسخة جديدة كلما تغيّر أي ملف.   التشغيل: node tests/stamp.mjs   (مع --check للفحص فقط) */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
export function stamp(write){
  const sw=readFileSync(new URL('sw.js',root),'utf8');
  const list=[...sw.match(/const SHELL=\[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1].split('?')[0]).filter(f=>f!=='./');
  const h=createHash('sha256');for(const f of list)h.update(f).update(readFileSync(new URL(f,root)));
  h.update(sw.replace(/(mahami-v\d+)-[0-9a-f]{8}/,'$1'));
  const want=h.digest('hex').slice(0,8),have=sw.match(/mahami-v\d+-([0-9a-f]{8})/)?.[1];
  if(write&&want!==have)writeFileSync(new URL('sw.js',root),sw.replace(/(mahami-v\d+)-[0-9a-f]{8}/,'$1-'+want));
  return {want,have,list};
}
if(process.argv[1]?.endsWith('stamp.mjs')){const chk=process.argv.includes('--check');const r=stamp(!chk);console.log(r.want===r.have?'البصمة صحيحة '+r.have:chk?'البصمة قديمة: شغّل node tests/stamp.mjs':'حُدّثت البصمة إلى '+r.want);if(chk&&r.want!==r.have)process.exit(1)}
