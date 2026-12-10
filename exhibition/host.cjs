'use strict';
// GoDaddy entry point. PORT is the only hosting setting this public edition reads.
const {createPreviewServer}=require('./serve.cjs');
const port=process.env.PORT===undefined?3000:Number(process.env.PORT);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT must be an integer between 1 and 65535.');
createPreviewServer().listen(port,'0.0.0.0',()=>console.log(`MDCC disconnected exhibition listening on ${port}`));
