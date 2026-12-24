// Prints the rule posixTz() makes for every time zone this computer knows, as "zone<TAB>rule".
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..');
const copies = ['components/wifiProvisioning/provisioning.html', 'data/app.js'].map(file => {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    const start = source.indexOf('function posixTz('), indent = source.slice(source.lastIndexOf('\n', start) + 1, start);
    const end = source.indexOf('\n' + indent + '}', start) + indent.length + 2;
    return source.slice(start, end).split('\n').map(line => line.startsWith(indent) ? line.slice(indent.length) : line).join('\n');
});
if (copies[0] !== copies[1]) throw new Error('The two copies of posixTz differ');
const posixTz = new Function(copies[0] + '; return posixTz')();
for (const zone of Intl.supportedValuesOf('timeZone')) {
    process.env.TZ = zone;
    console.log(zone + '\t' + posixTz(ms => new Date(ms).getTimezoneOffset(), 2027));
}
