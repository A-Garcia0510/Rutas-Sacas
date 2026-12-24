/* Dibujo de etiquetas en <canvas>. Usa la librería global `qrcode` (qrcode-generator, cargada en index.html).
   - qView: versión para ver en pantalla (con precinto / colgante decorativo)
   - qPrint: versión para imprimir/descargar
   - qFicha / qScanV: vistas ampliadas de una saca desde la programación */
import { qPayload } from '../models/etiquetas.model.js';
import { DIAS, DCOL, DCRED } from '../config/constants.js';

/* pantallas chicas (móvil): las vistas usan versiones verticales con el QR a todo el ancho.
   Las descargas/impresiones (qPrint) no cambian. */
export const movil = () => matchMedia('(max-width: 700px)').matches;
/* achica la fuente hasta que el texto quepa en el ancho dado */
function fit(g, txt, w, peso, max, min, fam = 'Inter, Arial, sans-serif') {
  let f = max; g.font = `${peso} ${f}px ${fam}`;
  while (g.measureText(txt).width > w && f > min) { f -= 2; g.font = `${peso} ${f}px ${fam}`; }
}

/* contenedor verificado: placa amarilla con marco negro y sello verde ✓.
   contenedor calculado: placa blanca con marco a franjas y sello naranja ≈. El marco y el texto
   se distinguen también en impresión en blanco y negro. */
const SELLO = { ok: ['✓ VERIFICADO', '#176b34'], calc: ['≈ CALCULADO · SIN VERIFICAR', '#a84300'] };
const sello = x => x.ver ? SELLO.ok : SELLO.calc;
/* marco del contenedor: negro liso (verificado) o franjas diagonales negras y naranjas (calculado) */
function marco(g, x, y, w, h, r, liso) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = '#111'; g.fill();
  if (!liso) {
    g.clip(); g.strokeStyle = '#ffb066'; g.lineWidth = 16;
    for (let d = -h; d < w; d += 46) { g.beginPath(); g.moveTo(x + d, y + h); g.lineTo(x + d + h, y); g.stroke(); }
  }
  g.restore();
}

export function qDraw(x){
  const W=1200,H=340,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  marco(g,8,8,W-16,H-16,10,x.ver);
  g.fillStyle=x.ver?'#f3d56a':'#fff';g.fillRect(28,28,W-56,H-56);
  /* QR a la derecha */
  const q=qrcode(0,'M');q.addData(qPayload(x));q.make();
  const n=q.getModuleCount(),box=H-96,cell=Math.floor(box/n),sz=cell*n,qx=W-56-sz-20,qy=(H-sz)/2;
  g.fillStyle='#111';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))g.fillRect(qx+k*cell,qy+r*cell,cell,cell);
  /* texto grande a la izquierda */
  let fs=150;g.fillStyle='#111';g.textBaseline='middle';
  const maxW=qx-90;do{g.font=`700 ${fs}px "Inter Tight", Arial, sans-serif`;fs-=4}while(g.measureText(x.label).width>maxW&&fs>40);
  g.fillText(x.label,60,140);
  const [st,sc]=sello(x);pill(g,st,60,258,52,sc,'#fff','800 28px Inter, Arial, sans-serif');
  return c;
}
/* ---------- versiones para móvil (solo pantalla) ---------- */
const sp = (g, px) => { if ('letterSpacing' in g) g.letterSpacing = px + 'px'; };
const sombra = (g, a, blur, y) => { g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = blur; g.shadowOffsetY = y; };
const sinSombra = g => { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; };
/* marco de escaneo: esquinas en L alrededor del QR */
function esquinas(g, x, y, s, col, len, w) {
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
  [[x, y, 1, 1], [x + s, y, -1, 1], [x, y + s, 1, -1], [x + s, y + s, -1, -1]].forEach(([cx, cy, dx, dy]) => {
    g.beginPath(); g.moveTo(cx, cy + dy * len); g.lineTo(cx, cy); g.lineTo(cx + dx * len, cy); g.stroke();
  });
}
/* pastilla con texto; devuelve su ancho */
function pill(g, txt, x, y, h, bg, fg, font, alin = 'left') {
  g.font = font; const w = g.measureText(txt).width + h * .9, x0 = alin === 'right' ? x - w : alin === 'center' ? x - w / 2 : x;
  g.fillStyle = bg; g.beginPath(); g.roundRect(x0, y - h / 2, w, h, h / 2); g.fill();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x0 + w / 2, y + 1); g.textAlign = 'left';
  return w;
}

/* contenedor (móvil): placa amarilla con marco negro, QR grande, nombre y ciclo, ID en barra negra */
export function qContM(x){
  const W=720,H=1050,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  marco(g,0,0,W,H,40,x.ver);
  const gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#ffe066');gr.addColorStop(1,'#f2c919');
  g.fillStyle=x.ver?gr:'#fff';g.beginPath();g.roundRect(16,16,W-32,H-32,28);g.fill();
  /* encabezado */
  g.textBaseline='middle';g.fillStyle='#141413';
  const [st,sc]=sello(x);pill(g,st,56,74,48,sc,'#fff','800 23px Inter, Arial, sans-serif');
  if(x.fac)pill(g,x.fac,W-56,74,44,'#141413','#ffe066','700 22px Inter, Arial, sans-serif','right');
  /* QR */
  const px=56,py=118,ps=W-112;
  sombra(g,.18,28,10);g.fillStyle='#fff';g.beginPath();g.roundRect(px,py,ps,ps,28);g.fill();sinSombra(g);
  qrOn(g,qPayload(x),px+34,py+34,ps-68);
  /* nombre: A15 grande + ciclo en pastilla */
  const m=/^([A-Z]+\d+)_([A-Z0-9]+)$/.exec(x.label||''),main=m?m[1]:x.label,cyc=m?m[2]:'';
  const ny=py+ps+104,pf='800 44px "Inter Tight", Arial, sans-serif';
  g.font=pf;const pw=cyc?g.measureText(cyc).width+40+18:0;
  fit(g,main,W-112-pw,'800',128,50,'"Inter Tight", Arial, sans-serif');
  const mw=g.measureText(main).width,x0=(W-mw-pw)/2;
  g.fillStyle='#141413';g.textBaseline='middle';g.fillText(main,x0,ny+4);
  if(cyc)pill(g,cyc,x0+mw+18,ny,64,'#141413','#ffe066',pf);
  /* ID */
  const by=H-136;g.fillStyle='#141413';g.beginPath();g.roundRect(40,by,W-80,88,22);g.fill();
  g.textBaseline='middle';g.fillStyle='#ffe066';g.font='800 22px Inter, Arial, sans-serif';sp(g,3);g.fillText('ID',74,by+45);sp(g,0);
  g.fillStyle='#fff';g.textAlign='right';fit(g,String(x.id),W-240,'700',46,22);g.fillText(String(x.id),W-74,by+46);g.textAlign='left';
  return c;
}

/* saca NEX/DC (móvil): tarjeta blanca con banda del color de la serie, número grande, QR con marco de escaneo */
export function qSacaM(x){
  const t=x.ctx,dc=x.kind==='dc',col=(t&&t.col)||(dc?DCRED:(DCOL[+x.asg/10000|0]||'#0e6f68')),W=720,H=t?1290:1040,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.fillStyle='#fff';g.beginPath();g.roundRect(0,0,W,H,40);g.fill();
  /* banda superior */
  const bh=300;g.save();g.beginPath();g.roundRect(0,0,W,H,40);g.clip();
  const gr=g.createLinearGradient(0,0,W,bh);gr.addColorStop(0,col);gr.addColorStop(1,'#141413');g.fillStyle=gr;g.fillRect(0,0,W,bh);
  g.restore();
  pill(g,dc?'SACA DC':'SACA NEX',48,64,46,'rgba(255,255,255,.95)',col,'800 22px Inter, Arial, sans-serif');
  if(!dc&&x.dia){g.fillStyle='rgba(255,255,255,.85)';g.font='700 24px Inter, Arial, sans-serif';sp(g,3);g.textAlign='right';g.textBaseline='middle';g.fillText(x.dia.toUpperCase(),W-48,64);g.textAlign='left';sp(g,0);}
  g.fillStyle='#fff';g.textBaseline='alphabetic';fit(g,(dc?'DC ':'')+x.big,W-96,'800',124,50,'"Inter Tight", Arial, sans-serif');g.fillText((dc?'DC ':'')+x.big,44,200);
  /* QR montado sobre la banda */
  const ps=560,px=(W-ps)/2,py=238;
  sombra(g,.22,34,14);g.fillStyle='#fff';g.beginPath();g.roundRect(px,py,ps,ps,30);g.fill();sinSombra(g);
  qrOn(g,qPayload(x),px+50,py+50,ps-100);
  esquinas(g,px+20,py+20,ps-40,col,58,8);
  /* datos */
  const iy=py+ps+70;
  g.textBaseline='middle';g.fillStyle='#8a877e';g.font='800 20px Inter, Arial, sans-serif';sp(g,3);g.fillText('ID DE LA SACA',56,iy);sp(g,0);
  g.fillStyle='#141413';fit(g,String(x.id),W-112-(x.fac?150:0),'800',58,24,'"Inter Tight", Arial, sans-serif');g.fillText(String(x.id),54,iy+56);
  if(x.fac)pill(g,x.fac,W-56,iy+56,48,'#f1efe8','#55534c','700 22px Inter, Arial, sans-serif','right');
  /* ficha (desde la programación): dónde va la saca y estado de la ruta */
  if(t){
    const y0=iy+118;g.fillStyle='#ecebe5';g.fillRect(56,y0,W-112,2);
    const cel=(cx,cy,l,v,w)=>{g.textBaseline='middle';g.fillStyle='#8a877e';g.font='800 18px Inter, Arial, sans-serif';sp(g,3);g.fillText(l,cx,cy);sp(g,0);
      g.fillStyle='#141413';fit(g,String(v),w,'800',34,16,'"Inter Tight", Arial, sans-serif');g.fillText(String(v),cx,cy+40);};
    const cw=(W-112)/2-16;
    cel(56,y0+44,'ISLA · RUTA',t.isla+' · '+t.ruta,cw);cel(56+cw+32,y0+44,'CONTENEDOR',t.cont,cw);
    cel(56,y0+134,'MADRE',t.madre,cw);
    g.fillStyle='#8a877e';g.font='800 18px Inter, Arial, sans-serif';sp(g,3);g.fillText('ESTADO',56+cw+32,y0+134);sp(g,0);
    pill(g,t.ok?'✓ ASIGNADA':'● PENDIENTE',56+cw+32,y0+174,44,t.ok?'#1d7a3d':'#e0a800','#fff','800 20px Inter, Arial, sans-serif');
  }
  g.fillStyle=col;g.beginPath();g.roundRect(56,H-46,W-112,8,4);g.fill();
  return c;
}

/* etiqueta adhesiva de la saca (la que se imprime y se pega en el precinto): el QR manda */
export function qSticker(x){
  const W=760,H=470,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.fillStyle='#fff';g.beginPath();g.roundRect(0,0,W,H,26);g.fill();
  g.strokeStyle='#111';g.lineWidth=6;g.beginPath();g.roundRect(3,3,W-6,H-6,24);g.stroke();
  const q=qrcode(0,'M');q.addData(qPayload(x));q.make();
  const n=q.getModuleCount(),cell=Math.floor((H-56)/n),sz=cell*n,qx=28,qy=(H-sz)/2;
  g.fillStyle='#111';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))g.fillRect(qx+k*cell,qy+r*cell,cell,cell);
  const tx=qx+sz+26,tw=W-tx-24,isDC=x.kind==='dc';
  g.fillStyle='#ddd';g.fillRect(tx-14,40,2,H-80);
  g.textBaseline='middle';
  g.fillStyle=isDC?'#c8341f':'#0e6f68';g.beginPath();g.roundRect(tx,66,isDC?74:100,42,9);g.fill();
  g.fillStyle='#fff';g.font='700 26px "Inter Tight", Arial, sans-serif';g.fillText(isDC?'DC':'NEX',tx+13,88);
  g.fillStyle='#111';let fs=76;do{g.font=`700 ${fs}px "Inter Tight", Arial, sans-serif`;fs-=2}while(g.measureText(x.big).width>tw&&fs>30);
  g.fillText(x.big,tx-2,200);
  g.font='600 28px Inter, Arial, sans-serif';g.fillStyle='#333';
  let is='ID '+x.id,f2=28;while(g.measureText(is).width>tw&&f2>16){f2-=2;g.font=`600 ${f2}px Inter, Arial, sans-serif`}
  g.fillText(is,tx,280);
  g.font='500 24px Inter, Arial, sans-serif';g.fillStyle='#666';g.fillText(x.fac,tx,340);if(x.dia)g.fillText(x.dia,tx,376);
  return c;
}
/* adhesivo vertical: el que se imprime para las DC, y la vista móvil de las NEX */
export function qStickerV(x){
  const dc=x.kind==='dc',W=520,H=dc||!x.dia?760:800,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.fillStyle='#fff';g.beginPath();g.roundRect(0,0,W,H,26);g.fill();
  g.strokeStyle='#111';g.lineWidth=6;g.beginPath();g.roundRect(3,3,W-6,H-6,24);g.stroke();
  const q=qrcode(0,'M');q.addData(qPayload(x));q.make();
  const n=q.getModuleCount(),cell=Math.floor((W-90)/n),sz=cell*n,qx=(W-sz)/2,qy=40;
  g.fillStyle='#111';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))g.fillRect(qx+k*cell,qy+r*cell,cell,cell);
  g.textAlign='center';g.textBaseline='middle';
  const by=qy+sz+30,bw=dc?104:136;g.fillStyle=dc?'#c8341f':'#0e6f68';g.beginPath();g.roundRect(W/2-bw/2,by,bw,50,10);g.fill();
  g.fillStyle='#fff';g.font='700 32px "Inter Tight", Arial, sans-serif';g.fillText(dc?'DC':'NEX',W/2,by+26);
  g.fillStyle='#111';let fs=120;do{g.font=`700 ${fs}px "Inter Tight", Arial, sans-serif`;fs-=4}while(g.measureText(x.big).width>W-60&&fs>40);
  g.fillText(x.big,W/2,by+120);
  g.fillStyle='#333';fit(g,'ID '+x.id,W-60,'600',32,16);g.fillText('ID '+x.id,W/2,by+192);
  g.font='500 26px Inter, Arial, sans-serif';g.fillStyle='#666';g.fillText(x.fac,W/2,by+236);
  if(!dc&&x.dia)g.fillText(x.dia,W/2,by+272);
  return c;
}
/* etiqueta colgante de plástico amarillo (DC) con el adhesivo encima; solo para ver */
export function qTag(x){
  const W=760,H=1140,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const L=90,R=W-90,T=60,B=H-40,ch=150,hx=W/2,hy=T+95;
  /* cuerpo con esquinas cortadas */
  const shape=()=>{g.beginPath();g.moveTo(L,T+ch);g.lineTo(L+ch,T);g.lineTo(R-ch,T);g.lineTo(R,T+ch);g.lineTo(R,B-24);g.quadraticCurveTo(R,B,R-24,B);g.lineTo(L+24,B);g.quadraticCurveTo(L,B,L,B-24);g.closePath()};
  const gr=g.createLinearGradient(L,0,R,0);gr.addColorStop(0,'#e8c800');gr.addColorStop(.18,'#ffe94d');gr.addColorStop(.55,'#f5d90a');gr.addColorStop(1,'#d9bd00');
  g.save();g.shadowColor='rgba(40,30,0,.35)';g.shadowBlur=34;g.shadowOffsetY=18;g.fillStyle=gr;shape();g.fill();g.restore();
  g.strokeStyle='#c9ad00';g.lineWidth=4;shape();g.stroke();
  /* brillo plástico */
  g.save();shape();g.clip();g.fillStyle='rgba(255,255,255,.22)';g.beginPath();g.moveTo(L,T+ch);g.lineTo(L+ch,T);g.lineTo(L+ch+70,T);g.lineTo(L+70,B);g.lineTo(L,B);g.closePath();g.fill();g.restore();
  /* ojal reforzado */
  g.fillStyle='#e8c800';g.beginPath();g.arc(hx,hy,48,0,7);g.fill();g.strokeStyle='#c9ad00';g.lineWidth=4;g.stroke();
  g.save();g.globalCompositeOperation='destination-out';g.beginPath();g.arc(hx,hy,26,0,7);g.fill();g.restore();
  g.strokeStyle='rgba(110,90,0,.5)';g.lineWidth=3;g.beginPath();g.arc(hx,hy,26,0,7);g.stroke();
  /* adhesivo */
  const st=qStickerV(x),sw=480,sh=sw*st.height/st.width,sx=(W-sw)/2,sy=hy+90;
  g.save();g.shadowColor='rgba(0,0,0,.25)';g.shadowBlur=14;g.shadowOffsetY=5;g.fillStyle='#fff';g.beginPath();g.roundRect(sx,sy,sw,sh,22);g.fill();g.restore();
  g.drawImage(st,sx,sy,sw,sh);
  return c;
}
/* precinto plano (NEX): cuerpo grande con la etiqueta, cierre cuadrado y tira con ranuras; fondo transparente */
export function basePrecinto(card){
  const m=Math.round(card.height*.09),bh=card.height+m*2,k=bh/516,lw=Math.max(6,Math.round(16*k)),pad=lw,t=k*.72;
  const bw=card.width+m*2,x0=pad,cy=pad+bh/2,X=pad+bw,W=Math.ceil(X+902*t+pad),H=Math.ceil(bh+pad*2),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const hB=bh/2,hM=165*t,hS=66*t,r=Math.min(110*k,hB*.45),rs=12*t,P=(dx,dy)=>[X+dx*t,cy+dy*t];
  g.beginPath();
  g.moveTo(x0+r,cy-hB);g.lineTo(X,cy-hB);
  g.bezierCurveTo(X+75*t,cy-hB,X+85*t,cy-hM,X+165*t,cy-hM);
  g.lineTo(...P(370,-165));g.bezierCurveTo(...P(415,-165),...P(455,-hS/t),...P(555,-hS/t));
  g.lineTo(...P(902-rs/t,-hS/t));g.quadraticCurveTo(...P(902,-hS/t),...P(902,-hS/t+rs/t));
  g.lineTo(...P(902,hS/t-rs/t));g.quadraticCurveTo(...P(902,hS/t),...P(902-rs/t,hS/t));
  g.lineTo(...P(555,hS/t));g.bezierCurveTo(...P(455,hS/t),...P(415,165),...P(370,165));
  g.lineTo(X+165*t,cy+hM);g.bezierCurveTo(X+85*t,cy+hM,X+75*t,cy+hB,X,cy+hB);
  g.lineTo(x0+r,cy+hB);g.quadraticCurveTo(x0,cy+hB,x0,cy+hB-r);g.lineTo(x0,cy-hB+r);g.quadraticCurveTo(x0,cy-hB,x0+r,cy-hB);g.closePath();
  g.fillStyle='#fcd304';g.fill();g.lineJoin='round';g.lineWidth=lw;g.strokeStyle='#111';g.stroke();
  /* cierre: marco fino y ventana gruesa */
  g.lineWidth=Math.max(2,4*t);g.beginPath();g.roundRect(X+111*t,cy-128*t,280*t,256*t,26*t);g.stroke();
  g.lineWidth=Math.max(5,14*t);g.beginPath();g.roundRect(X+196*t,cy-74*t,110*t,148*t,6*t);g.stroke();
  /* ranuras de la tira */
  [585,712,838].forEach(d=>{g.fillStyle='#a88a00';g.beginPath();g.roundRect(X+(d-11)*t,cy-35*t,22*t,70*t,10*t);g.fill();g.fillStyle='#d9b400';g.beginPath();g.roundRect(X+(d-7)*t,cy-31*t,14*t,48*t,7*t);g.fill()});
  /* etiqueta encima del cuerpo */
  g.drawImage(card,x0+m,cy-card.height/2);
  return c;
}
/* QR personalizado: tarjeta blanca con el QR y su título */
export function qCustom(x){
  if(qrcode.stringToBytesFuncs)qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];
  const W=680,H=860,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.fillStyle='#fff';g.beginPath();g.roundRect(0,0,W,H,26);g.fill();g.strokeStyle='#141413';g.lineWidth=6;g.beginPath();g.roundRect(3,3,W-6,H-6,24);g.stroke();
  qrOn(g,x.text,60,50,560);
  g.textAlign='center';g.fillStyle='#111';
  const ttl=x.title||'';let y=680;
  if(ttl){let f=48;g.font=`800 ${f}px Inter, Arial, sans-serif`;while(g.measureText(ttl).width>W-60&&f>22){f-=2;g.font=`800 ${f}px Inter, Arial, sans-serif`}g.fillText(ttl,W/2,y);y+=48}
  g.fillStyle='#666';g.font='500 24px Inter, Arial, sans-serif';
  const one=x.text.replace(/\s+/g,' ');let line=one;while(g.measureText(line).width>W-70&&line.length>3)line=line.slice(0,-2);if(line!==one)line=line.slice(0,-1)+'…';
  g.fillText(line,W/2,ttl?y+6:y);
  return c;
}
/* rango del handheld (PC y descarga): credencial con banda verde (DESDE) o negra (HASTA), orden de escaneo,
   día de la serie, QR con marco, número grande y el rango completo abajo. Mide lo mismo que qCustom */
export function qRango(x){
  const W=680,H=860,ini=x.rango==='DESDE',col=ini?'#176b34':'#141413',c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.fillStyle='#fff';g.beginPath();g.roundRect(0,0,W,H,34);g.fill();
  /* banda superior */
  const bh=290;g.save();g.beginPath();g.roundRect(0,0,W,H,34);g.clip();
  const gr=g.createLinearGradient(0,0,W,bh);gr.addColorStop(0,ini?'#1f8a45':'#3a3934');gr.addColorStop(1,ini?'#0f4a24':'#141413');g.fillStyle=gr;g.fillRect(0,0,W,bh);
  g.fillStyle='rgba(255,255,255,.07)';g.beginPath();g.arc(W-70,40,170,0,7);g.fill();g.beginPath();g.arc(W-10,190,120,0,7);g.fill();
  g.restore();
  /* orden de escaneo, extremo del rango y día */
  g.textBaseline='middle';g.fillStyle='rgba(255,255,255,.85)';g.font='800 21px Inter, Arial, sans-serif';sp(g,3);g.fillText(ini?'1 · ESCANEA PRIMERO':'2 · ESCANEA DESPUÉS',48,52);sp(g,0);
  g.fillStyle='#fff';g.font='800 74px "Inter Tight", Arial, sans-serif';g.fillText(x.rango,45,116);
  if(x.dia)pill(g,x.dia.toUpperCase(),W-46,112,46,DCOL[+x.text/10000|0]||'#555','#fff','800 22px Inter, Arial, sans-serif','right');
  /* QR montado sobre la banda */
  const ps=500,px=(W-ps)/2,py=172;
  sombra(g,.22,32,12);g.fillStyle='#fff';g.beginPath();g.roundRect(px,py,ps,ps,28);g.fill();sinSombra(g);
  qrOn(g,x.text,px+60,py+60,ps-120);
  esquinas(g,px+20,py+20,ps-40,col,56,8);
  /* número */
  g.fillStyle='#141413';g.textAlign='center';g.textBaseline='middle';fit(g,x.text,W-120,'800',104,40,'"Inter Tight", Arial, sans-serif');g.fillText(x.text,W/2,728);g.textAlign='left';
  /* rango completo */
  const n=x.ha-x.de+1,by=782,b=54;g.fillStyle='#f5c400';g.beginPath();g.roundRect(40,by,W-80,b,16);g.fill();
  g.fillStyle='#141413';fit(g,`${x.de} → ${x.ha}`,340,'800',27,14,'"Inter Tight", Arial, sans-serif');g.fillText(`${x.de} → ${x.ha}`,64,by+b/2+1);
  g.textAlign='right';fit(g,`${n} etiqueta${n===1?'':'s'}`,190,'700',23,13);g.fillText(`${n} etiqueta${n===1?'':'s'}`,W-64,by+b/2+1);g.textAlign='left';
  /* borde: recorta la etiqueta al imprimir sobre blanco */
  g.strokeStyle=col;g.lineWidth=5;g.beginPath();g.roundRect(2.5,2.5,W-5,H-5,32);g.stroke();
  return c;
}
/* rango del handheld (móvil): mismo estilo que qRango en vertical. El QR ocupa el 76 % del ancho:
   si cambias el diseño, crece hacia abajo, no a costa del QR */
export function qRangoM(x){
  const W=580,H=860,ini=x.rango==='DESDE',col=ini?'#176b34':'#141413',tit='"Inter Tight", Arial, sans-serif',c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.beginPath();g.roundRect(0,0,W,H,36);g.clip();
  g.fillStyle='#fff';g.fillRect(0,0,W,H);
  /* banda: orden de escaneo y extremo del rango */
  const bh=128,gr=g.createLinearGradient(0,0,W,bh);gr.addColorStop(0,ini?'#1f8a45':'#3a3934');gr.addColorStop(1,ini?'#0f4a24':'#141413');g.fillStyle=gr;g.fillRect(0,0,W,bh);
  g.fillStyle='rgba(255,255,255,.08)';g.beginPath();g.arc(W-60,10,130,0,7);g.fill();
  g.textBaseline='middle';g.textAlign='center';g.fillStyle='#fff';g.beginPath();g.arc(76,bh/2,36,0,7);g.fill();
  g.fillStyle=col;g.font='800 46px '+tit;g.fillText(ini?'1':'2',76,bh/2+3);
  g.textAlign='left';g.fillStyle='#fff';g.font='800 78px '+tit;g.fillText(x.rango,132,bh/2+5);
  /* QR con marco de escaneo */
  qrOn(g,x.text,60,178,W-120);
  esquinas(g,28,146,W-56,col,60,9);
  /* número */
  g.fillStyle='#141413';g.textAlign='center';g.textBaseline='middle';fit(g,x.text,W-60,'800',104,40,tit);g.fillText(x.text,W/2,718);
  /* día de la serie y rango completo */
  const by=774,b=62,rg=`${x.de} → ${x.ha}`;let x0=24;
  g.save();g.beginPath();g.roundRect(24,by,W-48,b,18);g.clip();g.fillStyle='#f5c400';g.fillRect(24,by,W-48,b);
  if(x.dia){g.font='800 30px Inter, Arial, sans-serif';const d=x.dia.toUpperCase(),dw=g.measureText(d).width+40;g.fillStyle=DCOL[+x.text/10000|0]||'#555';g.fillRect(24,by,dw,b);g.fillStyle='#fff';g.fillText(d,24+dw/2,by+b/2+2);x0+=dw;}
  g.restore();
  g.fillStyle='#141413';fit(g,rg,W-24-x0-28,'800',38,16,tit);g.fillText(rg,(x0+W-24)/2,by+b/2+2);
  g.strokeStyle=col;g.lineWidth=6;g.beginPath();g.roundRect(3,3,W-6,H-6,33);g.stroke();
  return c;
}
export const qView=x=>x.rango?(movil()?qRangoM(x):qRango(x)):x.kind==='custom'?qCustom(x):movil()?(x.kind==='cont'?qContM(x):qSacaM(x)):x.kind==='cont'?qDraw(x):x.kind==='dc'?qTag(x):basePrecinto(qSticker(x));
export const qPrint=x=>x.rango?qRango(x):x.kind==='custom'?qCustom(x):x.kind==='cont'?qDraw(x):x.kind==='dc'?qStickerV(x):qSticker(x);
export function qrOn(g,txt,x0,y0,size){const q=qrcode(0,'M');q.addData(txt);q.make();const n=q.getModuleCount(),c=Math.floor(size/n),o=Math.floor((size-c*n)/2);g.fillStyle='#111';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))g.fillRect(x0+o+k*c,y0+o+r*c,c,c)}
/* ficha completa estilo credencial (horizontal para NEX, vertical para DC) */
export function qFicha(x,vert){
  const t=x.ctx,v=vert??x.kind==='dc',W=v?560:900,H=v?880:540,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),F=(w,sz)=>g.font=`${w} ${sz}px Inter, Arial, sans-serif`;
  const tipo=x.kind==='dc'?'DC':'NEX',dia=(t.diaProg||t.tag||'').toUpperCase();
  g.fillStyle='#fff';g.beginPath();g.roundRect(0,0,W,H,28);g.fill();
  const hh=v?200:170;
  g.save();g.beginPath();g.roundRect(0,0,W,H,28);g.clip();
  const gr=g.createLinearGradient(0,0,W,hh);gr.addColorStop(0,t.col);gr.addColorStop(1,'#141413');g.fillStyle=gr;g.fillRect(0,0,W,hh);
  g.globalAlpha=.12;g.fillStyle='#fff';F(900,v?180:200);g.fillText(tipo,v?W-250:W-340,hh+10);g.globalAlpha=1;g.restore();
  g.fillStyle='#fff';F(700,20);g.fillText(tipo+(x.kind==='dc'?'':' · '+(DIAS[+x.asg/10000|0]||'').toUpperCase()),32,46);
  let fs=v?60:64;F(800,fs);while(g.measureText(x.big).width>(v?W-60:W-460)&&fs>30){fs-=2;F(800,fs)}g.fillText(x.big,30,v?120:122);
  const qs=v?420:330,qx=v?(W-qs)/2:W-qs-50,qy=v?hh-60:70;
  g.save();g.shadowColor='rgba(0,0,0,.25)';g.shadowBlur=18;g.shadowOffsetY=6;g.fillStyle='#fff';g.beginPath();g.roundRect(qx-15,qy-15,qs+30,qs+30,22);g.fill();g.restore();
  qrOn(g,qPayload(x),qx,qy,qs);
  const ix=32,iy=v?qy+qs+66:hh+60,row=(i,l,val)=>{const y=iy+i*(v?46:58);g.fillStyle='#999';F(700,v?16:17);g.fillText(l,ix,y);const vx=ix+(v?160:170),vw=(v?W:qx-20)-vx-24;g.fillStyle='#111';fit(g,String(val),vw,'800',v?24:28,14);g.fillText(String(val),vx,y)};
  row(0,'ID',x.id);row(1,'ISLA · RUTA',t.isla+' · '+t.ruta);row(2,'CONTENEDOR',t.cont);row(3,'MADRE',t.madre);
  const ok=t.ok,txt=ok?'✓ RUTA ASIGNADA':'● PENDIENTE';F(800,20);const pw=g.measureText(txt).width+36,py=v?H-62:H-74;
  g.fillStyle=ok?'#1d7a3d':'#e0a800';g.beginPath();g.roundRect(ix,py,pw,44,22);g.fill();g.fillStyle='#fff';g.textBaseline='middle';g.fillText(txt,ix+18,py+22);
  return c;
}
/* base decorativa: etiqueta colgante amarilla (DC) */
export function baseColgante(card){
  const W=card.width+120,H=card.height+300,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),L=20,R=W-20,T=20,B=H-20,ch=150,hx=W/2,hy=T+110;
  const shape=()=>{g.beginPath();g.moveTo(L,T+ch);g.lineTo(L+ch,T);g.lineTo(R-ch,T);g.lineTo(R,T+ch);g.lineTo(R,B-30);g.quadraticCurveTo(R,B,R-30,B);g.lineTo(L+30,B);g.quadraticCurveTo(L,B,L,B-30);g.closePath()};
  const gr=g.createLinearGradient(L,0,R,0);gr.addColorStop(0,'#e8c800');gr.addColorStop(.18,'#ffe94d');gr.addColorStop(.55,'#f5d90a');gr.addColorStop(1,'#d9bd00');
  g.save();g.shadowColor='rgba(40,30,0,.3)';g.shadowBlur=30;g.shadowOffsetY=14;g.fillStyle=gr;shape();g.fill();g.restore();g.strokeStyle='#c9ad00';g.lineWidth=4;shape();g.stroke();
  g.fillStyle='#e8c800';g.beginPath();g.arc(hx,hy,52,0,7);g.fill();g.strokeStyle='#c9ad00';g.stroke();
  g.save();g.globalCompositeOperation='destination-out';g.beginPath();g.arc(hx,hy,28,0,7);g.fill();g.restore();
  g.save();g.shadowColor='rgba(0,0,0,.18)';g.shadowBlur=10;g.shadowOffsetY=3;g.drawImage(card,60,hy+90);g.restore();return c;
}
/* modo escaneo: minimalista, solo el QR y el número */
export function qScanV(x){
  const W=760,H=860,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.fillStyle='#fff';g.beginPath();g.roundRect(0,0,W,H,24);g.fill();
  qrOn(g,qPayload(x),60,60,640);
  g.fillStyle='#111';g.textAlign='center';g.font='700 52px Inter, Arial, sans-serif';g.fillText((x.kind==='dc'?'DC ':'')+(x.big||x.label),W/2,790);
  return c;
}
