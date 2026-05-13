const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
const mongoose = require('mongoose');
require('dotenv').config();

const flatSchema = new mongoose.Schema({
    title: String,
    status: String,
});
const Flat = mongoose.model('Flat', flatSchema);

async function checkData() {
    try {
        console.log('Connecting to:', process.env.MONGODB_URI);
        await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 5000,
            autoSelectFamily: false,
            tls: true
        });
        console.log('Connected!');
        const count = await Flat.countDocuments({});
        console.log('Total Flats:', count);
        const flats = await Flat.find({});
        console.log('Flats:', JSON.stringify(flats, null, 2));
        process.exit(0);
    } catch (err) {
        console.error('Error:', err.message);
        process.exit(1);
    }
}

checkData();
