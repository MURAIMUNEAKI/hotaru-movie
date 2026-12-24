const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync:run,spawn}=require('node:child_process')
const {once}=require('node:events')
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
const args=process.argv.slice(2)
const script=path.resolve(args[0]||path.join(__dirname,'demo.json'))
const {tag,title,scenes,readings={}}=JSON.parse(fs.readFileSync(script,'utf8').replace(/^\uFEFF/,''))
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
 return Buffer.from(c.getImageData(0,0,1080,1920).data.buffer)
}
const fps=30,coverFrames=Math.round(0.2*fps),rate=24000,chunk=rate*2/fps
// Pronunciation overrides affect synthesized speech only. Match longer phrases first.
if(!readings || typeof readings!=='object' || Array.isArray(readings))throw Error('readings は表記と読みの辞書にしてください')
const rules=Object.entries(readings).sort(([a],[b])=>b.length-a.length)
for(const [from,to] of rules){check(from,42);check(to,180)}
function narration(text){
 let spoken=''
 for(let i=0;i<text.length;){
  const rule=rules.find(([from])=>text.startsWith(from,i))
  if(rule){spoken+=rule[1];i+=rule[0].length;continue}
  if(/^給料日の方(?=も|は|が|に|を|へ|々|です|、|。|$)/.test(text.slice(i))){
   spoken+='給料日のかた';i+='給料日の方'.length;continue
  }
  spoken+=text[i++]
 }
 return spoken
}
function voice(i,s,recording){
 if(silent)return Buffer.alloc(chunk*Math.max(25,Math.ceil([...s].length*1.65)))
 const audio=recording?path.resolve(path.dirname(script),recording):path.join(tmp,i+(online?'.mp3':'.wav'))
 if(!recording)run(py,online?['-m','edge_tts','--voice','ja-JP-NanamiNeural','--text',s,'--write-media',audio]:[path.join(__dirname,'voice.py'),s,audio],{timeout:60000})
 const pcm=run(ff,['-loglevel','error','-i',audio,'-ac','1','-ar','24000','-f','s16le','-'],{maxBuffer:8000000})
 if(!pcm.length)throw Error('音声が空です')
 return Buffer.concat([pcm,Buffer.alloc(chunk*12-pcm.length%chunk)])
}
const time=t=>new Date(t*1000/fps).toISOString().slice(11,23).replace('.',',')
const mouthPatch=[
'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',
'AAA='
].join('')
async function talkingFace(closed,opened){
 // Blend only the mouth area so the eyes, hair and hand stay still.
 const layer=createCanvas(1254,1254),brush=layer.getContext('2d')
 brush.drawImage(opened,505,510,300,300)
 const mask=brush.createRadialGradient(655,660,96,655,660,142)
 mask.addColorStop(0,'#fff');mask.addColorStop(1,'rgba(255,255,255,0)')
 brush.globalCompositeOperation='destination-in'
 brush.fillStyle=mask;brush.fillRect(0,0,1254,1254)
 brush.globalCompositeOperation='destination-over'
 brush.drawImage(closed,0,0,1254,1254)
 return loadImage(layer.toBuffer('image/png'))
}
async function main(){
 const pic=async (p,j)=>loadImage(Buffer.from(require('./pose'+p+'.json')[j-1],'base64'))
 const cover=paint(await pic(1,1),0,'',true)
 fs.writeFileSync(dest('thumbnail.png'),canvas.toBuffer('image/png'))
 if(args.includes('--cover'))return
 const sound=scenes.map(([p,h,s,a],i)=>voice(i,narration(s),a))
 if(!silent&&!online&&scenes.some(row=>!row[3]))fs.writeFileSync(dest('credits.txt'),'音声合成 HTS Voice Mei / MMDAgent Project Team, Nagoya Institute of Technology (CC BY 3.0) https://www.mmdagent.jp/ https://creativecommons.org/licenses/by/3.0/ 音量調整済み\n')
 const raw=path.join(tmp,'speech.raw')
 fs.writeFileSync(raw,Buffer.concat([Buffer.alloc(chunk*coverFrames),...sound]))
 const enc=spawn(ff,['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1080x1920','-framerate',String(fps),'-i','pipe:0','-f','s16le','-ar','24000','-ac','1','-i',raw,'-c:v','libx264','-threads','4','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-r','30','-c:a','aac','-b:a','96k','-movflags','+faststart',dest('short.mp4')],{stdio:['pipe','ignore','inherit']})
 const exited=once(enc,'close')
 const frame=async b=>{if(!enc.stdin.write(b))await once(enc.stdin,'drain')}
 let start=coverFrames,srt=''
 try{
  for(let j=0;j<coverFrames;j++)await frame(cover)
  for(const [i,[p,h,s]] of scenes.entries()){
   const open=[2,3].includes(p)?2:1
   const closed=await pic(p,3-open)
   const bow=p===4?paint(await pic(4,1),i,s):null
   const speaking=p===4?await talkingFace(closed,await loadImage(Buffer.from(mouthPatch,'base64'))):await pic(p,open)
   const a=paint(speaking,i,s),b=paint(closed,i,s)
   const pcm=sound[i],n=pcm.length/chunk
   srt+=(i+1)+'\n'+time(start)+' --> '+time(start+n)+'\n'+s+'\n\n'
   start+=n
   const mouth=require('./lipsync.cjs')(p,b,a)
   const motion=JSON.parse(run(py,[path.join(__dirname,'lipsync.py')],{input:pcm,maxBuffer:8000000}))
   if(motion.length!==n)throw Error('音声と口形のフレーム数が一致しません')
   for(let j=0;j<n;j++){
    const nod=bow&&j>=n-12&&j<n-3
    await frame(nod?bow:mouth(...motion[j]))
   }
  }
 }finally{enc.stdin.end()}
 if((await exited)[0]!==0)throw Error('エンコード失敗')
 fs.writeFileSync(dest('captions.srt'),srt)
 console.log(out,(start/fps).toFixed(2)+'秒',silent?'無音プレビュー':'音声付き')
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}))
