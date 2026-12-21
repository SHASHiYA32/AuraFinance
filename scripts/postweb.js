// After `expo export --platform web`: stamp a build id so installed copies can detect a new deploy.
const fs = require('fs');
fs.writeFileSync('dist/version.json', JSON.stringify({ build: String(Date.now()) }));
console.log('wrote dist/version.json');
