const mongoose = require('mongoose');
const dns = require('dns');
require('dotenv').config();

dns.setServers(['8.8.8.8', '8.8.4.4']);

const uri = process.env.MONGODB_URI;

mongoose.connect(uri)
  .then(async () => {
    console.log('Connected to MongoDB');

    // Fix all flats that have no status - set them to 'Pending'
    const result = await mongoose.connection.db.collection('flats').updateMany(
      { status: { $exists: false } },
      { $set: { status: 'Pending' } }
    );
    console.log(`Fixed ${result.modifiedCount} flats with missing status -> set to 'Pending'`);

    // Also fix flats with null/undefined status
    const result2 = await mongoose.connection.db.collection('flats').updateMany(
      { status: null },
      { $set: { status: 'Pending' } }
    );
    console.log(`Fixed ${result2.modifiedCount} flats with null status -> set to 'Pending'`);

    // Show all flats with their status now
    const flats = await mongoose.connection.db.collection('flats').find({}).toArray();
    flats.forEach(f => {
      console.log(`Flat: ${f.title} | Status: ${f.status}`);
    });

    process.exit(0);
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
