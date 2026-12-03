'use strict';
const assert=require('node:assert/strict'),{create,step,tuning}=require('./src/aki/gait');
let count=0;function test(name,run){run();count++;console.log('PASS '+name);}
const input={min:0,max:1000,size:190,speed:52,enabled:true};
test('start accelerates instead of jumping to full speed',()=>{const s=create(100);step(s,input,.016);assert(s.velocity>0&&s.velocity<10);});
test('gait phase follows travelled distance',()=>{const s=create(100);for(let i=0;i<60;i++)step(s,input,.016);const expected=((s.x-100)/(190*tuning.strideRatio))%1;assert(Math.abs(s.phase-expected)<1e-9);});
test('fractional positions survive slow 60 Hz movement',()=>{const s=create(100);for(let i=0;i<120;i++)step(s,{...input,speed:16},1/60);assert(s.x>130&&s.x<133);});
test('pause cancels velocity without moving the pet',()=>{const s=create(100);for(let i=0;i<30;i++)step(s,input,.016);const x=s.x;step(s,{...input,paused:true},.016);assert.equal(s.x,x);assert.equal(s.active,false);assert.equal(s.velocity,0);});
test('stop decelerates to rest',()=>{const s=create(100);for(let i=0;i<60;i++)step(s,input,.016);step(s,{...input,enabled:false},.016);assert(s.velocity>0&&s.velocity<52);for(let i=0;i<30;i++)step(s,{...input,enabled:false},.016);assert.equal(s.velocity,0);assert.equal(s.active,false);});
test('border turn pauses and changes direction halfway through',()=>{const s=create(998);let sawTurn=false,pausedTurn=0;for(let i=0;i<160;i++){step(s,input,.016);if(s.mode==='turning'){sawTurn=true;pausedTurn++;assert.equal(s.velocity,0);}assert(s.x>=0&&s.x<=1000);}assert(sawTurn&&pausedTurn>10);assert.equal(s.direction,-1);});
test('speed scales with character size, preserving cadence',()=>{const a=create(100),b=create(100);for(let i=0;i<45;i++){step(a,input,.016);step(b,{...input,size:380,max:3000},.016);}assert(Math.abs(a.phase-b.phase)<1e-9);assert(Math.abs((b.x-100)-2*(a.x-100))<1e-9);});
test('many edge turns remain in the work area',()=>{const s=create(50);let turns=0,dir=1;for(let i=0;i<8000;i++){step(s,{...input,max:100},.016);assert(s.x>=0&&s.x<=100);if(s.direction!==dir){turns++;dir=s.direction;}}assert(turns>30);});
console.log(count+' motion checks passed');
