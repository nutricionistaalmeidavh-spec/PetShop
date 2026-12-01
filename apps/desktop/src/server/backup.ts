import { mkdirSync,readdirSync,statSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { Db } from './db.ts';
export function criarBackup(db:Db,dataDir:string):string{
 const pasta=join(dataDir,'backups');mkdirSync(pasta,{recursive:true});
 const arquivo=join(pasta,'petshop-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID()+'.sqlite');
 db.prepare('VACUUM INTO ?').run(arquivo);
 const copia=new DatabaseSync(arquivo,{readOnly:true});
 try{const r=copia.prepare('PRAGMA quick_check').get() as {quick_check:string};if(r.quick_check!=='ok')throw new Error('Backup não íntegro');}
 finally{copia.close();}
 return arquivo;
}
export function backupDiario(db:Db,dataDir:string):string|null{
 const pasta=join(dataDir,'backups');mkdirSync(pasta,{recursive:true});
 const recente=readdirSync(pasta).filter(n=>n.startsWith('petshop-')&&n.endsWith('.sqlite')).some(n=>Date.now()-statSync(join(pasta,n)).mtimeMs<86400000);
 return recente?null:criarBackup(db,dataDir);
}
