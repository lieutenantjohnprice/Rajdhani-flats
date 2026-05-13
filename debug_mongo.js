const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
const mongoose = require('mongoose');
require('dotenv').config();

console.log('Resolving SRV record...');
dns.resolveSrv('_mongodb._tcp.cluster0.tsoyuce.mongodb.net', (err, addresses) => {
    if (err) {
        console.error('DNS Resolve Error:', err);
    } else {
        console.log('SRV Addresses:', addresses);
    }
});

const uri = process.env.MONGODB_URI;
console.log('Connecting with SRV URI (masked):', uri.replace(/:([^@]+)@/, ':****@'));

mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    tls: true,
    tlsAllowInvalidCertificates: true,
    autoSelectFamily: false,
})
.then(() => {
    console.log('Successfully connected to MongoDB');
    process.exit(0);
})
.catch(err => {
    console.error('Connection Error Details:');
    if (err.cause && err.cause.servers) {
        console.log('Servers Info:');
        for (const [address, description] of err.cause.servers) {
            console.log(`- ${address}:`, description);
        }
    } else {
        console.error(err);
    }
    process.exit(1);
});
