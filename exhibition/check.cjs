'use strict';
const fs=require('node:fs'),path=require('node:path');
const assets=['index.html','host.cjs','serve.cjs','retire-sw.js','assets/style.css','assets/demo.js','assets/csv.js','assets/example.js','assets/media/character-anchor.png','assets/media/motion-reference.mp4','assets/media/kling-output.mp4'];
assets.push('assets/mdcc-emblem.png','assets/media/output-poster.jpg','assets/media/motion-poster.jpg');
for(const asset of assets)if(!fs.statSync(path.join(__dirname,asset)).isFile())throw Error(`Missing exhibition asset: ${asset}`);
if(!fs.readFileSync(path.join(__dirname,'index.html'),'utf8').includes("connect-src 'none'"))throw Error('Exhibition connection policy missing.');
console.log('Disconnected exhibition package: PASS');
