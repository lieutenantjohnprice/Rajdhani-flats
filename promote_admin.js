require('dotenv').config();
const dns = require('dns');
// Use Google DNS to resolve MongoDB Atlas SRV records (fixes ECONNREFUSED on some networks)
dns.setServers(['8.8.8.8', '8.8.4.4']);

const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/rajdhani_flat';

const userSchema = new mongoose.Schema({
    uid: { type: String, required: true, unique: true }, 
    name: String,
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: String,
    createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

async function setupAdmin() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB');

        const email = process.argv[2];
        if (!email) {
            console.log('Usage: node promote_admin.js your-email@example.com');
            process.exit(1);
        }

        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            console.log(`User with email ${email} not found.`);
            process.exit(1);
        }

        user.role = 'admin';
        await user.save();
        console.log(`User ${email} has been promoted to ADMIN successfully!`);
        process.exit(0);
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

setupAdmin();
