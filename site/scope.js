// The globe is decorative. Draw the point field once and animate only the sweep.
function drawScope(canvas) {
  const ctx=canvas.getContext('2d')
  const {PI,cos,sin}=Math
  ctx.translate(480,480)
  ctx.scale(3,3)
  let seed=37
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  function arc(radius,start,end,color,width){
    ctx.beginPath()
    ctx.arc(0,0,radius,start,end)
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.stroke()
  }
  for(let j=0;j<240;j++){
    ctx.rotate(PI/120)
    ctx.fillStyle=j%10?'#65caff70':'#b9faff'
    ctx.fillRect(134,0,j%10?2:6,.6)
  }
  for(const r of [119,128,145])arc(r,0,2*PI,'#4dcbff50',.5)
  for(const angle of [.2,2.5,4.8])arc(128,angle,angle+.36,'#69edff',1.6)
  const glow=ctx.createRadialGradient(0,0,12,0,0,111)
  glow.addColorStop(0,'#05192d')
  glow.addColorStop(.77,'#073758')
  glow.addColorStop(1,'#2071bd88')
  ctx.beginPath()
  ctx.arc(0,0,111,0,2*PI)
  ctx.fillStyle=glow
  ctx.fill()
  ctx.rotate(-.32)
  for(let j=0;j<86;j++){
    const lat=PI*(j/86-.5)
    const count=Math.round(176*cos(lat))
    for(let i=0;i<count;i++){
      const lon=2*PI*i/count
      const x=cos(lon)*cos(lat),y=sin(lat),z=sin(lon)*cos(lat)
      const ripple=sin(5*x+3*y+2*z)+.55*cos(9*y-3*z)+.3*sin(15*x+8*y)
      const r=103+6*ripple
      ctx.globalAlpha=z<0?.16:.48+random()*.5
      ctx.fillStyle=ripple>.5?'#8fffff':ripple<-.6?'#599dff':'#26c8fc'
      const size=.85+random()*.75
      ctx.fillRect(x*r,(y*.96+z*.28)*r,size,size)
    }
  }
  ctx.globalAlpha=1
  for(let i=0;i<3;i++){
    ctx.save()
    ctx.rotate([-.15,.77,-.83][i])
    ctx.beginPath()
    ctx.ellipse(0,0,157,47,0,0,PI)
    ctx.lineWidth=.8
    ctx.strokeStyle=['#8dfbff','#78aaffbb','#74eaff99'][i]
    ctx.stroke()
    for(const a of [.5+i*.34,2.8-i*.28]){
      const x=157*cos(a),y=47*sin(a)
      ctx.shadowColor='#40edff'
      ctx.shadowBlur=18
      ctx.fillStyle='#d9ffff'
      ctx.beginPath()
      ctx.arc(x,y,2.6,0,PI*2)
      ctx.fill()
      ctx.fill()
    }
    ctx.restore()
  }
}
drawScope(document.getElementById('scope'))
