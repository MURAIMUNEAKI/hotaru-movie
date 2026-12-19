const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync:run,spawn}=require('node:child_process')
const {once}=require('node:events')
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
const args=process.argv.slice(2)
const script=path.resolve(args[0]||path.join(__dirname,'demo.json'))
const {tag,title,scenes}=JSON.parse(fs.readFileSync(script,'utf8').replace(/^\uFEFF/,''))
const out=path.resolve(args[1]||'out'),silent=args.includes('--silent')
const ff=process.env.FFMPEG||require('@ffmpeg-installer/ffmpeg').path
const online=args.includes('--edge')
const localPython=path.join(__dirname,".venv",process.platform==="win32"?"Scripts/python.exe":"bin/python")
const py=process.env.PYTHON||(fs.existsSync(localPython)?localPython:null)||(process.platform==='win32'?'python':'python3')
if(process.env.HOTARU_FONT)GlobalFonts.registerFromPath(process.env.HOTARU_FONT,"Noto Sans JP")
const face=GlobalFonts.families.find(f=>/Noto Sans (CJK )?JP|Yu Gothic|Meiryo|Hiragino (Sans|Kaku)/i.test(f.family))
if(!face)throw Error('日本語フォント Noto Sans JP をインストールしてください')
function check(s,n){if(typeof s!=='string'||!s.trim()||[...s].length>n||/[\r\n]/.test(s))throw Error('文字数を確認（最大'+n+'） '+s)}
check(tag,14)
if(title.length!==2||!scenes.length)throw Error('タイトル2行とシーンが必要です')
title.forEach(t=>check(t,10))
for(const [p,h,s] of scenes){
 if(![1,2,3,4,5].includes(p))throw Error('pose 1〜5')
 check(h,12);check(s,42)
}
fs.mkdirSync(out,{recursive:true})
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hotaru-'))
const dest=f=>path.join(out,f)
const canvas=createCanvas(1080,1920),c=canvas.getContext('2d')
function label(s,x,y,size,color,width=940){
 c.font='bold '+size+'px "'+face.family+'"'
 c.fillStyle=color;c.textAlign='center';c.textBaseline='middle'
 c.fillText(s,x,y,width)
}
function box(x,y,w,h,r,color){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
const yellow='#ffe05a',white='#ffffff',ink='#101833'
function paint(img,i,caption,cover=false){
 const grad=c.createLinearGradient(0,0,920,1850)
 grad.addColorStop(0,ink);grad.addColorStop(1,['#174cc7','#6337c0','#007b86','#a42c51','#2343a7'][i%5])
 c.fillStyle=grad;c.fillRect(0,0,1080,1920)
 for(let j=0;j<3;j++){
  c.strokeStyle='#ffffff22';c.lineWidth=3;c.beginPath();c.arc(535,1360,510+50*j,0,7);c.stroke()
 }
 box(188,154,704,105,52,yellow)
 label(tag,540,202,50,ink,650)
 if(cover){
  title.forEach((line,k)=>label(line,540,405+k*190,166,k?yellow:white,990))
  c.drawImage(img,-45,750,1170,1170)
 }else{
  const h=scenes[i][1]
  label(h,510,409,125,yellow,914)
  const chars=[...caption],lines=[]
  while(chars.length){
   let n=Math.ceil(chars.length/Math.ceil(chars.length/14))
   if(chars.length>n&&'、。！？）」'.includes(chars[n]))n++
   lines.push(chars.splice(0,n).join(''))
  }
  box(48,555,922,365,38,'#ffffff')
  lines.forEach((t,k)=>label(t,509,726+(k-(lines.length-1)/2)*92,60,ink,850))
  c.drawImage(img,0,968,952,952)
  const step=940/scenes.length
  scenes.forEach((_,k)=>box(60+k*step,78,step-7,11,5,k<=i?yellow:'#ffffff44'))
 }
 return canvas.toBuffer('image/png')
}
const fps=10,coverFrames=Math.round(0.2*fps),rate=24000,chunk=rate*2/fps
function voice(i,s,recording){
 if(silent)return Buffer.alloc(chunk*Math.max(25,Math.ceil([...s].length*1.65)))
 const audio=recording?path.resolve(path.dirname(script),recording):path.join(tmp,i+(online?'.mp3':'.wav'))
 if(!recording)run(py,online?['-m','edge_tts','--voice','ja-JP-NanamiNeural','--text',s,'--write-media',audio]:[path.join(__dirname,'voice.py'),s,audio],{timeout:60000})
 const pcm=run(ff,['-loglevel','error','-i',audio,'-ac','1','-ar','24000','-f','s16le','-'],{maxBuffer:8000000})
 if(!pcm.length)throw Error('音声が空です')
 return Buffer.concat([pcm,Buffer.alloc(chunk*4-pcm.length%chunk)])
}
const time=t=>new Date(t*1000/fps).toISOString().slice(11,23).replace('.',',')
async function main(){
 const pic=async (p,j)=>loadImage(Buffer.from(require('./pose'+p+'.json')[j-1],'base64'))
 const cover=paint(await pic(1,1),0,'',true)
 fs.writeFileSync(dest('thumbnail.png'),cover)
 if(args.includes('--cover'))return
 const sound=scenes.map(([p,h,s,a],i)=>voice(i,s,a))
 if(!silent&&!online&&scenes.some(row=>!row[3]))fs.writeFileSync(dest('credits.txt'),'音声合成 HTS Voice Mei / MMDAgent Project Team, Nagoya Institute of Technology (CC BY 3.0) https://www.mmdagent.jp/ https://creativecommons.org/licenses/by/3.0/ 音量調整済み\n')
 const raw=path.join(tmp,'speech.raw')
 fs.writeFileSync(raw,Buffer.concat([Buffer.alloc(chunk*coverFrames),...sound]))
 const enc=spawn(ff,['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','png','-framerate','10','-i','pipe:0','-f','s16le','-ar','24000','-ac','1','-i',raw,'-c:v','libx264','-threads','4','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-r','30','-c:a','aac','-b:a','96k','-movflags','+faststart',dest('short.mp4')],{stdio:['pipe','ignore','inherit']})
 const exited=once(enc,'close')
 const frame=async b=>{if(!enc.stdin.write(b))await once(enc.stdin,'drain')}
 let start=coverFrames,srt=''
 try{
  for(let j=0;j<coverFrames;j++)await frame(cover)
  for(const [i,[p,h,s]] of scenes.entries()){
   const open=[2,3].includes(p)?2:1
   const a=paint(await pic(p,open),i,s),b=paint(await pic(p,3-open),i,s)
   const pcm=sound[i],n=pcm.length/chunk
   srt+=(i+1)+'\n'+time(start)+' --> '+time(start+n)+'\n'+s+'\n\n'
   start+=n
   for(let j=0;j<n;j++){
    let sum=0
    for(let k=j*chunk;k<(j+1)*chunk;k+=2)sum+=Math.abs(pcm.readInt16LE(k))
    const talking=!silent&&sum/(chunk/2)>220&&j%4!==3
    await frame((p===4?j>=n-9&&j<n-3:talking)?a:b)
   }
  }
 }finally{enc.stdin.end()}
 if((await exited)[0]!==0)throw Error('エンコード失敗')
 fs.writeFileSync(dest('captions.srt'),srt)
 console.log(out,start/fps+'秒',silent?'無音プレビュー':'音声付き')
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}))
