// QR Code Model 2, versão 5-L, modo byte, máscara 0. Limitado a URLs ASCII de pareamento.
const N=37;
function mul(a:number,b:number){let c=0;while(b){if(b&1)c^=a;b>>=1;a<<=1;if(a&256)a^=285;}return c;}
export function matrizQr(texto:string):boolean[][]{
 const bytes=Array.from(Buffer.from(texto,'utf8'));
 if(bytes.length>106)throw new Error('URL de pareamento longa demais');
 const bits:number[]=[];
 const add=(val:number,n:number)=>{for(let i=n-1;i>=0;i--)bits.push((val>>>i)&1);};
 add(4,4);add(bytes.length,8);for(const byte of bytes)add(byte,8);
 add(0,Math.min(4,864-bits.length));while(bits.length%8)bits.push(0);
 const data:number[]=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a*2+b,0));
 for(let i=0;data.length<108;i++)data.push(i%2?17:236);
 let gen=[1],power=1;
 for(let i=0;i<26;i++){const next=Array<number>(gen.length+1).fill(0);for(let j=0;j<gen.length;j++){next[j]!^=gen[j]!;next[j+1]!^=mul(gen[j]!,power);}gen=next;power=mul(power,2);}
 const rem=Array<number>(26).fill(0);
 for(const byte of data){const factor=byte^rem.shift()!;rem.push(0);for(let i=0;i<26;i++)rem[i]!^=mul(gen[i+1]!,factor);}
 const stream=[...data,...rem].flatMap(x=>Array.from({length:8},(_,i)=>(x>>>(7-i))&1));
 const m=Array.from({length:N},()=>Array<boolean>(N).fill(false));
 const fixed=Array.from({length:N},()=>Array<boolean>(N).fill(false));
 const set=(x:number,y:number,b:boolean)=>{if(x>=0&&y>=0&&x<N&&y<N){m[y]![x]=b;fixed[y]![x]=true;}};
 for(let i=0;i<N;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
 for(const [cx,cy] of [[3,3],[N-4,3],[3,N-4]] as const)for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4);}
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(30+dx,30+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);
 // Format BCH para correção L e máscara 0.
 let code=8;let rest=code;for(let i=0;i<10;i++)rest=(rest<<1)^((rest>>>9)*0x537);
 code=((code<<10)|rest)^0x5412;
 const fmt=(i:number)=>((code>>>i)&1)!==0;
 for(let i=0;i<=5;i++)set(8,i,fmt(i));set(8,7,fmt(6));set(8,8,fmt(7));set(7,8,fmt(8));
 for(let i=9;i<15;i++)set(14-i,8,fmt(i));for(let i=0;i<8;i++)set(N-1-i,8,fmt(i));
 for(let i=8;i<15;i++)set(8,N-15+i,fmt(i));set(8,N-8,true);
 let pos=0;
 for(let right=N-1;right>=1;right-=2){if(right===6)right=5;for(let i=0;i<N;i++){const y=((right+1)&2)===0?N-1-i:i;for(let j=0;j<2;j++){const x=right-j;if(!fixed[y]![x]){m[y]![x]=((stream[pos++]??0)!==0)!==((x+y)%2===0);}}}}
 return m;
}
export function qrDataUrl(url:string):string{
 const path=matrizQr(url).flatMap((row,y)=>row.map((b,x)=>b?'M'+(x+4)+' '+(y+4)+'h1v1h-1z':'')).join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45" shape-rendering="crispEdges"><rect width="45" height="45" fill="white"/><path d="'+path+'" fill="black"/></svg>';
 return 'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64');
}
