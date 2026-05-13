const mongoose = require('mongoose');
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
require('dotenv').config({ path: '../.env' });

const userSchema = new mongoose.Schema({
    uid: String,
    name: String,
    email: String
});
const User = mongoose.model('User', userSchema);

const flatSchema = new mongoose.Schema({
    title: String,
    seller_id: String,
    status: String,
    approvedPlan: String,
    reraCertificate: String,
    brochure: String
});
const Flat = mongoose.model('Flat', flatSchema);

async function inspect() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to DB');

        const pendingFlats = await Flat.find({ status: 'Pending' });
        console.log(`Found ${pendingFlats.length} pending flats`);

        for (const flat of pendingFlats) {
            console.log('\n--- Flat Details ---');
            console.log('Title:', flat.title);
            console.log('Seller ID:', flat.seller_id);
            console.log('Docs:', {
                plan: !!flat.approvedPlan,
                rera: !!flat.reraCertificate,
                brochure: !!flat.brochure
            });

            const seller = await User.findOne({ uid: flat.seller_id });
            if (seller) {
                console.log('Seller Found:', {
                    name: seller.name,
                    email: seller.email,
                    uid: seller.uid
                });
            } else {
                console.log('Seller NOT FOUND for UID:', flat.seller_id);
            }
        }

        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
    }
}

inspect();
