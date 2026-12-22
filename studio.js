/* Bead Studio 2.0 enhancements: portable library backups and reliable PNG export. */
"use strict";
function studioBlobDownload(blob,filename,shareTitle){
  return (async function(){
    try {
      if(typeof File!=="undefined"&&navigator.canShare&&navigator.share){
        const file=new File([blob],filename,{type:blob.type||"application/octet-stream"});
        if(navigator.canShare({files:[file]})){
          try {
            await navigator.share({files:[file],title:shareTitle||filename});
            projectMessage("File shared. Choose Save to Files to keep a copy.");
            return true;
          } catch(e) {
            if(e && e.name==="AbortError"){projectMessage("Sharing canceled. Nothing was deleted.");return false;}
          }
        }
      }
    } catch(e) {}
    try {
      const url=URL.createObjectURL(blob),a=document.createElement("a");
      a.href=url;a.download=filename;
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      projectMessage("Download requested: "+filename+". Check Downloads or your Files app.");
      return true;
    }catch(e){projectMessage("Download failed: "+e.message);return false;}
  })();
}
function studioAllProjects(){
  try{
    const projects=projectLibrary.map(p=>({name:p.name,updated:p.updated,data:projectCheck(p.data)}));
    return {format:"bead-pattern-library",version:1,exportedAt:new Date().toISOString(),
      projects:projects,current:projectCheck(projectCapture())};
  }catch(e){projectMessage("Cannot prepare backup: "+e.message);return null;}
}
function studioDownloadAll(){
  const data=studioAllProjects();
  if(!data)return;
  studioBlobDownload(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),
    "bead-studio-all-projects-"+new Date().toISOString().slice(0,10)+".json","Bead Studio full backup");
}
async function studioImportBackup(event){
  const input=event.target,file=input.files&&input.files[0];if(!file)return;
  try{
    if(file.size>10*1024*1024)throw Error("File is over 10 MB.");
    const content=JSON.parse(await file.text());
    if(content.format!=="bead-pattern-library"){
      await projectImport(event);
      return;
    }
    if(!Array.isArray(content.projects)||content.projects.length>200)throw Error("Invalid library backup.");
    const incoming=content.projects.map((p,i)=>{
      if(!p||typeof p!=="object"||typeof p.name!=="string")throw Error("Invalid project at index "+i);
      return {id:"beads-"+Date.now()+"-"+i+"-"+Math.random().toString(36).slice(2,7),
        name:p.name.trim().slice(0,100)||"Imported Pattern",
        updated:Date.now(),data:projectCheck(p.data)};
    });
    if(!confirm("Import "+incoming.length+" project(s) into My Projects? This will add them without removing your existing designs."))return;
    const original=projectLibrary.slice();
    projectLibrary=projectLibrary.concat(incoming);
    if(!projectStore()){
      projectLibrary=original;
      projectRender();
      return;
    }
    projectMessage("Imported "+incoming.length+" projects. Existing projects and your open design were kept.");
  }catch(e){projectMessage("Import failed: "+e.message);}
  finally{input.value="";}
}
function studioPatternPNG(){
  const rows=Array.from(document.querySelectorAll(".pattern-row")).map(r=>({
    label:(r.querySelector(".row-label")?.textContent||"").trim(),
    colors:Array.from(r.querySelectorAll(".bead"),b=>b.dataset.color||"#FFFFFF"),
    offset:r.classList.contains("peyote-offset")?0.5:0
  }));
  if(!rows.length){projectMessage("Create a pattern before exporting.");return;}
  const cols=Math.max(...rows.map(r=>r.colors.length));
  const counts={};rows.forEach(r=>r.colors.forEach(c=>{if(c.toUpperCase()!=="#FFFFFF")counts[c]=(counts[c]||0)+1;}));
  const countEntries=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
  const beadStep=27,diameter=22,padX=108,top=137,rowStep=29;
  const labelRows=Math.ceil(countEntries.length/5);
  const footerY=top+rows.length*rowStep+45;
  const w=Math.max(500,padX+cols*beadStep+80);
  const h=Math.max(390,footerY+Math.max(1,labelRows)*32+55);
  const scale=Math.max(0.4,Math.min(2,4500/w,4500/h));
  const canvas=document.createElement("canvas");
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const ctx=canvas.getContext("2d");
  if(!ctx){projectMessage("This device cannot render a PNG. Try downloading an editable project backup.");return;}
  ctx.scale(scale,scale);ctx.fillStyle="#ffffff";ctx.fillRect(0,0,w,h);
  ctx.textBaseline="middle";
  ctx.fillStyle="#31294a";ctx.font="bold 27px Arial,sans-serif";
  const active=projectLibrary.find(p=>p.id===activeProjectId);
  const name=active?active.name:"Bead Pattern";
  ctx.fillText(name.slice(0,38),28,39);
  ctx.font="14px Arial,sans-serif";ctx.fillStyle="#766a8c";
  ctx.fillText(document.getElementById("patternType").selectedOptions[0].text+
    " · "+rows.length+" rows · "+cols+" beads widest",28,76);
  ctx.fillText("Bead Studio · editable backup available separately",28,103);
  rows.forEach((r,ri)=>{
    const y=top+ri*rowStep;
    const start=padX+(cols-r.colors.length)*beadStep/2+r.offset*(beadStep/2);
    if(r.label){ctx.font="12px Arial,sans-serif";ctx.fillStyle="#867d94";ctx.textAlign="right";ctx.fillText(r.label,92,y+diameter/2);ctx.textAlign="left";}
    r.colors.forEach((color,ci)=>{
      const x=start+ci*beadStep;
      ctx.beginPath();ctx.arc(x+diameter/2,y+diameter/2,diameter/2,0,2*Math.PI);
      ctx.fillStyle=color;ctx.fill();ctx.strokeStyle="#b9b0c1";ctx.lineWidth=.8;ctx.stroke();
      ctx.beginPath();ctx.arc(x+diameter*.35,y+diameter*.34,diameter*.18,Math.PI,2*Math.PI);
      ctx.strokeStyle="rgba(255,255,255,.7)";ctx.lineWidth=1.7;ctx.stroke();
    });
  });
  ctx.fillStyle="#302947";ctx.font="bold 17px Arial,sans-serif";
  ctx.fillText("Bead counts",28,footerY-9);
  ctx.font="13px Arial,sans-serif";
  countEntries.forEach(([color,n],i)=>{
    const col=i%5,row=Math.floor(i/5);
    const x=28+col*Math.max(92,Math.min(145,(w-55)/5)),y=footerY+24+row*32;
    ctx.beginPath();ctx.arc(x+8,y,8,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
    ctx.strokeStyle="#b8b0bf";ctx.stroke();
    ctx.fillStyle="#514b5d";ctx.fillText(String(n),x+22,y);
  });
  canvas.toBlob(blob=>{
    if(blob)studioBlobDownload(blob,projectFilename(name)+"-pattern.png",name+" printable pattern");
    else projectMessage("PNG rendering failed. You can still download your editable backup.");
  },"image/png");
}
function studioPrint(){
  projectMessage("For a printable design, use Export PNG, then print the saved image or save it as a PDF from Files.");
}


/* Bead Studio 2.1: pointer-based paint/erase strokes.
   Every drag is one undoable action and saves when the finger/mouse is lifted.
   Uses hit-testing rather than target events, so touch pointer capture does not
   prevent painting adjacent beads. */
let studioStroke=null;
let studioPanGesture=null;
let studioMultiTouch=false;
function studioFinishStroke(){
  const stroke=studioStroke;
  studioStroke=null;
  if(!stroke)return;
  try {
    if(patternScroll.hasPointerCapture(stroke.pointerId))patternScroll.releasePointerCapture(stroke.pointerId);
  }catch(e){}
  if(stroke.changes.length){
    undoStack.push({changes:stroke.changes});
    redoStack=[];
    updateBeadCount();
    savePattern();
  }
}
function studioFinishPan(){
  const pan=studioPanGesture;
  studioPanGesture=null;
  patternScroll.classList.remove("dragging");
  if(pan)try{if(patternScroll.hasPointerCapture(pan.pointerId))patternScroll.releasePointerCapture(pan.pointerId);}catch(e){}
}
function studioPaintAt(x,y){
  if(!studioStroke)return;
  const element=document.elementFromPoint(x,y);
  const bead=element&&element.closest?element.closest(".bead"):null;
  if(!bead||!patternScroll.contains(bead))return;
  const i=studioStroke.indexOf.get(bead);
  if(i===undefined||studioStroke.seen.has(i))return;
  studioStroke.seen.add(i);
  const oldColor=bead.dataset.color||"#FFFFFF";
  const newColor=studioStroke.color;
  if(oldColor===newColor)return;
  bead.dataset.color=newColor;
  bead.style.backgroundColor=newColor;
  studioStroke.changes.push({beadIndex:i,oldColor,newColor});
}
function studioPaintLine(x1,y1,x2,y2){
  // Interpolate to avoid leaving gaps during quick finger swipes.
  const distance=Math.hypot(x2-x1,y2-y1);
  const gap=Math.max(2,Math.min(5,graphScale*7));
  const steps=Math.min(350,Math.max(1,Math.ceil(distance/gap)));
  for(let n=1;n<=steps;n++){
    const t=n/steps;
    studioPaintAt(x1+(x2-x1)*t,y1+(y2-y1)*t);
  }
}
(function studioInitializePainting(){
  const viewport=patternScroll;
  setTool(currentTool);
  viewport.addEventListener("pointerdown",function(event){
    if(event.isPrimary===false)return;
    if(event.pointerType==="mouse"&&event.button!==0)return;
    if(currentTool==="pan"){
      // On iPhone, native touch scrolling is preserved in Pan mode.
      if(event.pointerType!=="mouse")return;
      studioFinishStroke();
      studioFinishPan();
      studioPanGesture={pointerId:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
      viewport.classList.add("dragging");
      try{viewport.setPointerCapture(event.pointerId);}catch(e){}
      event.preventDefault();
      return;
    }
    if(studioMultiTouch)return;
    const bead=event.target&&event.target.closest?event.target.closest(".bead"):null;
    if(!bead||!viewport.contains(bead))return;
    studioFinishStroke();
    const beads=Array.from(document.querySelectorAll(".bead"));
    studioStroke={
      pointerId:event.pointerId,
      color:currentTool==="erase"?"#FFFFFF":document.getElementById("colorPicker").value.toUpperCase(),
      indexOf:new Map(beads.map((b,i)=>[b,i])),
      changes:[],seen:new Set(),x:event.clientX,y:event.clientY
    };
    try{viewport.setPointerCapture(event.pointerId);}catch(e){}
    studioPaintAt(event.clientX,event.clientY);
    event.preventDefault();
  });
  viewport.addEventListener("pointermove",function(event){
    if(studioPanGesture&&studioPanGesture.pointerId===event.pointerId){
      viewport.scrollLeft=studioPanGesture.left+(studioPanGesture.x-event.clientX);
      viewport.scrollTop=studioPanGesture.top+(studioPanGesture.y-event.clientY);
      event.preventDefault();
      return;
    }
    if(!studioStroke||studioStroke.pointerId!==event.pointerId||studioMultiTouch)return;
    studioPaintLine(studioStroke.x,studioStroke.y,event.clientX,event.clientY);
    studioStroke.x=event.clientX;
    studioStroke.y=event.clientY;
    event.preventDefault();
  });
  function endPointer(event){
    if(studioStroke&&studioStroke.pointerId===event.pointerId){
      if(event.type==="pointerup"&&!studioMultiTouch)studioPaintLine(studioStroke.x,studioStroke.y,event.clientX,event.clientY);
      studioFinishStroke();
    }
    if(studioPanGesture&&studioPanGesture.pointerId===event.pointerId)studioFinishPan();
  }
  viewport.addEventListener("pointerup",endPointer);
  viewport.addEventListener("pointercancel",endPointer);
  viewport.addEventListener("lostpointercapture",endPointer);
  viewport.addEventListener("touchstart",function(event){
    if(event.touches.length>1){
      studioFinishStroke();
      studioMultiTouch=true;
    }
  },{passive:true});
  viewport.addEventListener("touchend",function(event){
    if(event.touches.length<2)studioMultiTouch=false;
  },{passive:true});
  viewport.addEventListener("touchcancel",function(){studioMultiTouch=false;studioFinishStroke();},{passive:true});
  window.addEventListener("blur",function(){studioFinishStroke();studioFinishPan();});
  document.addEventListener("visibilitychange",function(){
    if(document.hidden){studioFinishStroke();studioFinishPan();}
  });
})();
