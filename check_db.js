const mongoose = require('mongoose');
const dns = require('dns');
require('dotenv').config();

// Use Google DNS to resolve MongoDB Atlas SRV records
dns.setServers(['8.8.8.8', '8.8.4.4']);

const uri = process.env.MONGODB_URI;

mongoose.connect(uri)
  .then(async () => {
    console.log('Connected to MongoDB');
    
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log('Collections:', collections.map(c => c.name));

    // Try to find flats
    const flats = await mongoose.connection.db.collection('flats').find({}).toArray();
    console.log('Found', flats.length, 'flats');
    flats.forEach(f => {
        console.log(`Flat: ${f.title} | SellerID: ${f.seller_id} | Status: ${f.status}`);
    });

    // Try to find users
    const users = await mongoose.connection.db.collection('users').find({}).toArray();
    console.log('Found', users.length, 'users');
    users.forEach(u => {
        console.log(`User: ${u.email} | UID: ${u.uid} | Role: ${u.role}`);
    });

    process.exit(0);
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
