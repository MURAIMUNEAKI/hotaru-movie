// Coordinates for the bundled portraits at 1080 x 1920.
// Center, half width, slope, curvature, inner lip edges, visible upper teeth.
const poses = {
  1: [511,1464,76,-.08,13,85,104,true],
  2: [530,1450,64,-.18,3,88,122,false],
  3: [412,1445,63,-.11,8,87,116,false],
  4: [498,1452,64,0,6,83,126,false],
  5: [532,1452,76,-.08,12,87,106,true]
}
function ease(x) {
  x=Math.max(0,Math.min(1,x))
  return x*x*(3-2*x)
}

// Render into a small region of the closed portrait. The surrounding face stays still.
module.exports=function mouth(pose,closed,open) {
  const [cx,cy,r,tilt,curve,top,bottom,teeth]=poses[pose]
  const frame=Buffer.from(closed)
  return function render(amount,width) {
    if(amount<.013)return closed
    const blend=ease(amount/.32)
    for(let y=34;y<174;y++) {
      const fade=ease((y-33)/23)*ease((174-y)/30)*(pose===2?ease((150-y)/12):1)
      for(let x=-132;x<=132;x++) {
        const k=4*((cy+y-90)*1080+cx+x)
        const u=x/(1+width*ease((132-Math.abs(x))/48)*ease((89-Math.abs(y-94))/46))
        const q=Math.max(0,1-(u/r)**2)
        const line=tilt*u-curve*(1-q)
        const up=90+line-(90-top)*amount
        const h=(bottom-top)*q
        const down=up+h*(teeth?1.18:.75)*amount
        const t=top+line
        let sy
        if(y<=up)sy=y+t-up
        else if(y>=down)sy=y+t+h-down
        else if(teeth) {
          // Keep tooth height stable as the lower lip moves.
          const visible=Math.min(15*q,(down-up)*.84)
          sy=y-up<visible?t+y-up:t+.85*h+(y-up-visible)*.15*h/(down-up-visible)
        } else sy=t+(y-up)*h/(down-up)
        sy=y+(sy-y)*ease((r+34-Math.abs(u))/37)*ease((y-36)/27)*ease((176-y)/43)
        const ix=Math.floor(u),iy=Math.floor(sy),dx=u-ix,dy=sy-iy
        const src=4*((cy+iy-90)*1080+cx+ix)
        const mix=blend*fade*ease((133-Math.abs(x))/36)
        for(let ch=0;ch<3;ch++) {
          const j=src+ch
          const a=open[j]*(1-dx)+open[j+4]*dx
          const b=open[j+4320]*(1-dx)+open[j+4324]*dx
          frame[k+ch]=Math.round(closed[k+ch]*(1-mix)+(a*(1-dy)+b*dy)*mix)
        }
      }
    }
    return frame
  }
}
