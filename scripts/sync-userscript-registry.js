'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { inject } = require('./userscript-registry');
const dir = path.join(__dirname, '../src');
for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith('.user.js') || name === 'SharedMenuAllInOne.user.js') continue;
    const file = path.join(dir, name);
    const old = fs.readFileSync(file, 'utf8');
    const updated = inject(old);
    if (old !== updated) fs.writeFileSync(file, updated);
}
