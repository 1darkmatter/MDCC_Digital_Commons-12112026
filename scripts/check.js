const fs = require('node:fs');
const path = require('node:path');
const pkg = require('../package.json');
for (const field of ['name','version','main']) if (!pkg[field]) throw Error(`Missing package.json ${field}`);
for (const field of ['build','start']) if (!pkg.scripts?.[field]) throw Error(`Missing ${field} script`);
for (const asset of ['kling.js','kling-api.js','migrations/003_kling_tasks.sql','server.js','csv-api.js','characters-api.js','public/index.html','public/assets/csv.js','public/assets/app.js','public/assets/app.css','public/sw.js','public/manifest.webmanifest','worker/worker.py','schema.sql','migrations/001_csv_batches.sql','migrations/002_character_library.sql']) {
  if (!fs.existsSync(path.join(__dirname,'..',asset))) throw Error(`Missing ${asset}`);
}
console.log('GoDaddy Node.js package layout: PASS');

if(pkg.main!=='exhibition/host.cjs'||pkg.scripts.start!=='node exhibition/host.cjs')throw Error('Public deployment must start the disconnected exhibition.');
require('../exhibition/check.cjs');
