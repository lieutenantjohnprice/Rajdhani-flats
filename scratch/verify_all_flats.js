const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
const mongoose = require('mongoose');
require('dotenv').config();

const flatSchema = new mongoose.Schema({
    status: String,
});
const Flat = mongoose.model('Flat', flatSchema);

async function verifyAll() {
    try {
        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 5000,
            autoSelectFamily: false,
            tls: true
        });
        console.log('Connected!');
        const result = await Flat.updateMany({}, { status: 'Verified' });
        console.log('Updated:', result.modifiedCount, 'flats to Verified');
        process.exit(0);
    } catch (err) {
        console.error('Error:', err.message);
        process.exit(1);
    }
}

verifyAll();
