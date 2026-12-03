'use strict';
const net=require('net'),crypto=require('crypto'),path=require('path');
function install(app){
 if(process.env.AKI_DEV!=='1'||process.argv.some(arg=>['--aki-self-test','--aki-motion-review','--aki-layer-review','--aki-size-review','--aki-hover-review','--aki-opacity-review'].includes(arg)))return;
 const root=path.resolve(__dirname,'../..').toLowerCase();
 const name='aki-pet-dev-'+crypto.createHash('sha256').update(root).digest('hex').slice(0,12);
 const server=net.createServer(socket=>{socket.once('data',data=>{const command=data.toString().trim();if(!['reload','quit'].includes(command))return socket.end();socket.end('ok');setTimeout(()=>{if(command==='reload')app.relaunch();app.quit();},100);});});
 server.on('error',error=>console.error('[dev-reload]',error.message));
 const slash=String.fromCharCode(92);server.listen([slash+slash+'.','pipe',name].join(slash));app.once('will-quit',()=>server.close());
}
module.exports={install};
