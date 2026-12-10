const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{
 const fmt=process.argv[2]||'h', out=process.argv[3], fps=+(process.argv[4]||30), only=process.argv[5];
 const [w,h]=fmt==='v'?[1080,1920]:[1920,1080];
 const b=await chromium.launch();const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('file:///home/claude/vc/src/index.html#'+fmt);await p.waitForFunction('window.READY');
 await p.waitForTimeout(500);
 if(only){for(const t of only.split(',')){await p.evaluate(t=>render(+t),t);await p.screenshot({path:`${out}-${t}.jpg`,type:'jpeg',quality:80});}await b.close();return}
 const END=await p.evaluate('END');const N=Math.round(END*fps);
 const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-i','-','-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p',out]);
 for(let i=0;i<N;i++){await p.evaluate(t=>render(t),i/fps);const buf=await p.screenshot({type:'jpeg',quality:90});if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));if(i%300==0)console.error(fmt,i,'/',N)}
 ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();
})();
