const fs = require('fs');
const env = fs.readFileSync('.env', 'utf8');
const portLine = env.split('\n').find(line => line.startsWith('PORT='));
fs.writeFileSync('detected_port.txt', portLine || 'PORT not found (defaulting to 5000)');
