// Importação de XLSX de uma folha: leitura ZIP limitada e XML sem entidades/fórmulas.
const MAX=8*1024*1024;
function erro(msg:string):never{throw new Error(msg);}
export async function xlsxParaCsv(file:File){
 if(file.size>2*1024*1024)erro('Planilha acima de 2 MB.');
 const b=new Uint8Array(await file.arrayBuffer()),d=new DataView(b.buffer);
 const u16=(p:number)=>d.getUint16(p,true),u32=(p:number)=>d.getUint32(p,true);
 let end=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){end=i;break;}
 if(end<0||u16(end+4)!==0||u16(end+6)!==0)erro('XLSX inválido.');
 const count=u16(end+10);if(count>200)erro('Planilha contém arquivos demais.');
 const files=new Map<string,{method:number;compressed:number;size:number;pos:number}>();
 let p=u32(end+16);
 for(let i=0;i<count;i++){
  if(p+46>b.length||u32(p)!==0x02014b50)erro('Estrutura ZIP inválida.');
  const flags=u16(p+8),method=u16(p+10),compressed=u32(p+20),size=u32(p+24),nl=u16(p+28),el=u16(p+30),cl=u16(p+32),pos=u32(p+42);
  if(flags&1||p+46+nl+el+cl>b.length||pos+30>b.length||u32(pos)!==0x04034b50)erro('XLSX criptografado ou inválido.');
  const name=new TextDecoder().decode(b.slice(p+46,p+46+nl));const start=pos+30+u16(pos+26)+u16(pos+28);
  if(start+compressed>b.length||files.has(name))erro('Arquivo ZIP inválido.');
  files.set(name,{method,compressed,size,pos:start});p+=46+nl+el+cl;
 }
 async function read(name:string,optional=false){
  const f=files.get(name);if(!f){if(optional)return null;return erro('Parte da planilha ausente: '+name);}
  if(f.size>MAX||f.compressed>2*1024*1024)erro('Parte da planilha excede limite.');
  let data:Uint8Array=b.slice(f.pos,f.pos+f.compressed);
  if(f.method===8){
   const reader=new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks:Uint8Array[]=[];let total=0;
   try{for(;;){const r=await reader.read();if(r.done)break;total+=r.value.length;if(total>MAX||total>f.size){await reader.cancel();erro('Planilha excede limite descompactado.');}chunks.push(r.value);}}finally{reader.releaseLock();}
   data=new Uint8Array(total);let offset=0;for(const c of chunks){data.set(c,offset);offset+=c.length;}
  }else if(f.method!==0)erro('Compressão não suportada.');
  if(data.length!==f.size)erro('Tamanho inválido na planilha.');
  const text=new TextDecoder().decode(data);if(/<!DOCTYPE|<!ENTITY/i.test(text))erro('XML com entidades externas não é permitido.');
  const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.getElementsByTagName('parsererror').length)erro('XML inválido.');
  return doc;
 }
 const wb=await read('xl/workbook.xml'),rels=await read('xl/_rels/workbook.xml.rels');
 const sheet=wb!.getElementsByTagNameNS('*','sheet')[0];if(!sheet)erro('Planilha vazia.');
 const rid=sheet!.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
 const relationship=Array.from(rels!.getElementsByTagNameNS('*','Relationship')).find(r=>r.getAttribute('Id')===rid);
 let target=relationship?.getAttribute('Target')??'';if(target.startsWith('/'))target=target.slice(1);else target='xl/'+target;
 if(!/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(target)||relationship?.getAttribute('TargetMode')==='External')erro('Folha externa ou não suportada.');
 const ss=await read('xl/sharedStrings.xml',true);
 const strings=ss?Array.from(ss.getElementsByTagNameNS('*','si')).map(si=>Array.from(si.getElementsByTagNameNS('*','t')).map(t=>t.textContent??'').join('')):[];
 const doc=await read(target),rows:string[][]=[];let width=0;
 for(const row of Array.from(doc!.getElementsByTagNameNS('*','row'))){
  if(rows.length>=1001)erro('Máximo de 1.000 registros.');
  const values:string[]=[];
  for(const c of Array.from(row.getElementsByTagNameNS('*','c'))){
   if(c.getElementsByTagNameNS('*','f').length)erro('Remova fórmulas antes de importar.');
   const letters=c.getAttribute('r')?.match(/^([A-Z]+)\d+$/)?.[1];if(!letters)erro('Célula sem referência.');
   let idx=0;for(const x of letters!)idx=idx*26+x.charCodeAt(0)-64;idx--;if(idx<0||idx>=64)erro('Máximo de 64 colunas.');
   const t=c.getAttribute('t'),val=c.getElementsByTagNameNS('*','v')[0]?.textContent??'';
   let v=t==='s'?strings[Number(val)]??'':t==='inlineStr'?Array.from(c.getElementsByTagNameNS('*','t')).map(t=>t.textContent??'').join(''):val;
   if(t==='e')erro('Célula com erro.');
   if(rows.length&&rows[0]?.[idx]==='nascimento'&&t!=='s'&&t!=='inlineStr'&&/^\d+$/.test(v)){const n=Number(v);if(n>60&&n<100000)v=new Date(Date.UTC(1899,11,30)+n*86400000).toISOString().slice(0,10);}
   values[idx]=v;
  }
  if(values.some(v=>v!=='')){width=Math.max(width,values.length);rows.push(values);}
 }
 const out=rows.map(r=>Array.from({length:width},(_,i)=>'"'+(r[i]??'').replaceAll('"','""')+'"').join(';')).join('\n');
 if(out.length>600000)erro('Conteúdo acima do limite.');return out;
}
