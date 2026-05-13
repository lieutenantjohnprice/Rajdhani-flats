require('dotenv').config();
const dns = require('dns');
// Use Google DNS to resolve MongoDB Atlas SRV records (fixes ECONNREFUSED on some networks)
dns.setServers(['8.8.8.8', '8.8.4.4']);

const express = require('express');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const crypto = require('crypto');

// Mongoose Models
const userSchema = new mongoose.Schema({
    uid: { type: String, required: true, unique: true }, 
    name: String,
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: String,
    phone: String,
    location: String,
    preferences: String,
    photo: String, // Base64 string
    status: { type: String, default: 'Active', enum: ['Active', 'Suspended', 'Blocked'] },
    flagged: { type: Boolean, default: false },
    resetPasswordToken: String,
    resetPasswordExpires: Date,
    showPropertiesDuringSuspension: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

const flatSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: String,
    price: { type: Number, required: true },
    location: { type: String, required: true },
    bedrooms: { type: Number, default: 1 },
    bathrooms: { type: Number, default: 1 },
    kitchen: { type: Number, default: 1 },
    hall: { type: Number, default: 1 },
    area: { type: Number, default: 1200 }, // in sqft
    seller_id: String, 
    status: { type: String, default: 'Pending', enum: ['Pending', 'Verified', 'Rejected', 'Inactive'] },
    showDuringSuspension: { type: Boolean, default: false },
    suspended_by_admin: { type: Boolean, default: false },
    // New Document Fields
    approvedPlan: String, // Base64 or URL
    reraNumber: String,
    reraCertificate: String, // Base64 or URL
    brochure: String, // Base64 or URL
    createdAt: { type: Date, default: Date.now }
});
const Flat = mongoose.model('Flat', flatSchema);

const photoSchema = new mongoose.Schema({
    flat_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Flat' },
    data: String, // Base64 image data
    createdAt: { type: Date, default: Date.now }
});
const Photo = mongoose.model('Photo', photoSchema);

const inquirySchema = new mongoose.Schema({
    flat_id: String,
    buyer_id: String,
    seller_id: String,
    buyer_name: String,
    buyer_phone: String,
    message: String,
    timestamp: { type: Date, default: Date.now }
});
const Inquiry = mongoose.model('Inquiry', inquirySchema);

const buyerInquirySchema = new mongoose.Schema({
    name: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    requirements: { type: String, required: true },
    sessionId: { type: String }, // For tracking buyer sessions
    timestamp: { type: Date, default: Date.now }
});
const BuyerInquiry = mongoose.model('BuyerInquiry', buyerInquirySchema);

const savedFlatSchema = new mongoose.Schema({
    user_id: String,
    flat_id: String,
    savedAt: { type: Date, default: Date.now }
});
const SavedFlat = mongoose.model('SavedFlat', savedFlatSchema);

// Connect to MongoDB with improved options for Node.js 18+ and Atlas
const mongooseOptions = {
    serverSelectionTimeoutMS: 5000,
    autoSelectFamily: false, // Fixes potential IPv6 issues in Node.js 18+
    tls: true,
};

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/rajdhani_flat', mongooseOptions)
  .then(() => console.log('Successfully connected to MongoDB Atlas'))
  .catch(err => {
      console.error('MongoDB connection error:', err.message);
      if (err.message.includes('SSL alert number 80') || err.code === 'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR') {
          console.error('CRITICAL: SSL/TLS Handshake failed (Alert 80).');
          console.error('This usually means your IP is NOT whitelisted in MongoDB Atlas.');
          console.error(`Please add this IP to your Atlas Whitelist: 49.37.74.67`);
      }
  });

const app = express();
app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

app.use((err, req, res, next) => {
    if (err) {
        console.error('Body Parser Error:', err);
        const status = err.status || 400;
        return res.status(status).json({ 
            error: err.message || 'Invalid request body',
            status 
        });
    }
    next();
});

// Request logger
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// DIAGNOSTIC ROUTE
app.get('/ping', (req, res) => res.json({ status: 'OK', message: 'Server is updated with visibility routes', time: new Date() }));

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkeyforrajdhaniflat';

// Models were moved to top

// --- Auth Middleware ---
const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        console.warn('Auth Failure: No token provided');
        return res.status(401).json({ error: 'Unauthorized: No token provided' });
    }
    const token = authHeader.split('Bearer ')[1];
    try {
        const decodedToken = jwt.verify(token, JWT_SECRET);
        req.user = decodedToken; 
        console.log(`Auth Success: User ${decodedToken.email} (${decodedToken.uid})`);
        next();
    } catch (error) {
        console.error('Auth Failure: Invalid token', error.message);
        return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }
};


// DEBUG: Check users (ADMIN ONLY)
app.get('/debug-users', authMiddleware, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const users = await User.find({});
        res.json(users.map(u => ({ email: u.email, uid: u.uid, role: u.role })));
    } catch (e) {
        res.status(500).send(e.message);
    }
});

// GET /api/admin/buyer-inquiries -> get all buyer inquiries (ADMIN ONLY)
app.get('/api/admin/buyer-inquiries', authMiddleware, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const inquiries = await BuyerInquiry.find({}).sort({ timestamp: -1 });
        res.json(inquiries);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/admin/sellers -> get all registered sellers with property counts (ADMIN ONLY)
app.get('/api/admin/sellers', authMiddleware, async (req, res) => {
    console.log(`Admin ${req.user.email} requesting sellers stats`);
    try {
        if (req.user.role !== 'admin') {
            console.warn(`Unauthorized access attempt to /api/admin/sellers by ${req.user.email}`);
            return res.status(403).json({ error: 'Forbidden: Admin access required' });
        }

        const sellers = await User.aggregate([
            { $match: { role: 'seller' } },
            {
                $lookup: {
                    from: 'flats',
                    localField: 'uid',
                    foreignField: 'seller_id',
                    as: 'properties'
                }
            },
            {
                $project: {
                    uid: 1,
                    name: 1,
                    email: 1,
                    phone: 1,
                    photo: 1,
                    status: 1,
                    flagged: 1,
                    showPropertiesDuringSuspension: 1,
                    totalProperties: { $size: '$properties' },
                    approvedProperties: {
                        $size: {
                            $filter: {
                                input: '$properties',
                                as: 'p',
                                cond: { $eq: ['$$p.status', 'Verified'] }
                            }
                        }
                    },
                    rejectedProperties: {
                        $size: {
                            $filter: {
                                input: '$properties',
                                as: 'p',
                                cond: { $eq: ['$$p.status', 'Rejected'] }
                            }
                        }
                    }
                }
            }
        ]);

        res.json(sellers);
    } catch (error) {
        console.error('Error fetching sellers stats:', error);
        res.status(500).json({ error: error.message });
    }
});

// Admin: Toggle property visibility for suspended seller (Seller Level)
app.put('/api/admin/seller/:uid/toggle-visibility', authMiddleware, async (req, res) => {
    try {
        console.log(`[ROUTE HIT] PUT /api/admin/seller/${req.params.uid}/toggle-visibility`);
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const { showProperties } = req.body;
        const user = await User.findOneAndUpdate(
            { uid: req.params.uid },
            { showPropertiesDuringSuspension: showProperties },
            { new: true }
        );
        if (!user) {
            console.warn(`[NOT FOUND] Seller ${req.params.uid}`);
            return res.status(404).json({ error: 'Seller not found' });
        }
        res.status(200).json({ message: 'Seller visibility updated', showPropertiesDuringSuspension: user.showPropertiesDuringSuspension });
    } catch (error) {
        console.error('[ERROR] Visibility toggle:', error);
        res.status(500).json({ error: error.message });
    }
});

// Admin: Toggle visibility for a SINGLE property (Property Level)
app.put('/api/admin/flat/:id/toggle-visibility', authMiddleware, async (req, res) => {
    try {
        console.log(`[ROUTE HIT] PUT /api/admin/flat/${req.params.id}/toggle-visibility`);
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const { showDuringSuspension } = req.body;
        const flat = await Flat.findByIdAndUpdate(
            req.params.id,
            { showDuringSuspension },
            { new: true }
        );
        if (!flat) {
            console.warn(`[NOT FOUND] Property ${req.params.id}`);
            return res.status(404).json({ error: 'Property not found' });
        }
        res.status(200).json({ message: 'Property visibility override updated', showDuringSuspension: flat.showDuringSuspension });
    } catch (error) {
        console.error('[ERROR] Property toggle:', error);
        res.status(500).json({ error: error.message });
    }
});

// Admin: Get all properties for a specific seller
app.get('/api/admin/seller/:uid/flats', authMiddleware, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const flats = await Flat.find({ seller_id: req.params.uid }).sort({ createdAt: -1 });
        
        const flatsWithPhotos = await Promise.all(flats.map(async (f) => {
            const firstPhoto = await Photo.findOne({ flat_id: f._id });
            return {
                ...f._doc,
                id: f._id.toString(),
                photos: firstPhoto ? [firstPhoto.data] : []
            };
        }));
        
        res.status(200).json(flatsWithPhotos);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Admin: Update seller account status (Block/Suspend/Activate)
app.put('/api/admin/seller/:uid/status', authMiddleware, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const { status, flagged } = req.body;
        
        const updateData = {};
        if (status) updateData.status = status;
        if (flagged !== undefined) updateData.flagged = flagged;
        
        const user = await User.findOneAndUpdate({ uid: req.params.uid }, updateData, { new: true });
        if (!user) return res.status(404).json({ error: 'Seller not found' });

        // Logic: Suspension hides properties by default in the GET /api/flats route.
        // We just need to reset the visibility override if they are suspended.
        if (status === 'Suspended') {
            user.showPropertiesDuringSuspension = false;
            await user.save();
        }
        
        res.status(200).json({ message: 'Seller status updated', user });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Admin: Update seller status [MOVED UP]

// Admin: Toggle single property [MOVED UP]

// Admin: Remove seller and all their listings
app.delete('/api/admin/seller/:uid', authMiddleware, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        
        // 1. Find all flats by this seller
        const flats = await Flat.find({ seller_id: req.params.uid });
        const flatIds = flats.map(f => f._id);
        
        // 2. Delete all photos for these flats
        await Photo.deleteMany({ flat_id: { $in: flatIds } });
        
        // 3. Delete all flats
        await Flat.deleteMany({ seller_id: req.params.uid });
        
        // 4. Delete all inquiries related to this seller (optional but recommended)
        await Inquiry.deleteMany({ seller_id: req.params.uid });
        
        // 5. Delete the user
        const result = await User.findOneAndDelete({ uid: req.params.uid });
        if (!result) return res.status(404).json({ error: 'Seller not found' });
        
        res.status(200).json({ message: 'Seller and all associated listings removed' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// DEBUG: Check flats (ADMIN ONLY)
app.get('/debug-flats', authMiddleware, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const flats = await Flat.find({});
        res.json(flats.map(f => ({ title: f.title, seller_id: f.seller_id, status: f.status })));
    } catch (e) {
        res.status(500).send(e.message);
    }
});

app.get('/ping', (req, res) => res.send('pong'));


// Models were moved to top



// --- API Endpoints ---

// POST /api/inquiry/buyer -> send buyer inquiry (no login required)
app.post('/api/inquiry/buyer', async (req, res) => {
    console.log('POST /api/inquiry/buyer hit');
    try {
        const { name, phone, address, requirements } = req.body;
        console.log('Inquiry Data:', { name, phone, address, requirements });
        
        if (!name || !phone || !address || !requirements) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Generate a simple session ID
        const sessionId = crypto.randomUUID();

        const inquiry = new BuyerInquiry({ 
            name, 
            phone, 
            address, 
            requirements,
            sessionId 
        });
        await inquiry.save();

        res.status(201).json({ 
            message: 'Your inquiry has been sent to our admin team. Redirecting to listings...', 
            id: inquiry._id,
            sessionId: sessionId,
            expiresAt: Date.now() + (48 * 60 * 60 * 1000) // 48 hours from now
        });
    } catch (error) {
        console.error('Error saving buyer inquiry:', error);
        res.status(500).json({ error: error.message });
    }
});
app.put('/api/user/profile', authMiddleware, async (req, res) => {
    console.log(`PUT /api/user/profile hit by user: ${req.user.uid}`);
    try {
        const { name, phone, location, preferences, photo } = req.body;
        console.log(`Updating profile for UID: ${req.user.uid}`, { name, phone, location, preferences, photo: photo ? 'IMAGE_DATA' : 'NONE' });
        
        const user = await User.findOne({ uid: req.user.uid });
        if (!user) return res.status(404).json({ error: 'User not found' });

        if (name && name.trim()) user.name = name.trim();
        if (phone !== undefined) user.phone = phone.trim();
        if (location !== undefined) user.location = location.trim();
        if (preferences !== undefined) user.preferences = preferences.trim();
        if (photo !== undefined) user.photo = photo;

        await user.save();
        console.log(`Profile successfully saved for ${user.email}. New Name: ${user.name}`);

        res.status(200).json({ 
            message: 'Profile updated successfully', 
            user: { 
                uid: user.uid, 
                name: user.name, 
                email: user.email, 
                role: user.role,
                phone: user.phone,
                location: user.location,
                preferences: user.preferences,
                photo: user.photo
            } 
        });
    } catch (error) {
        console.error('Error updating profile:', error);
        res.status(500).json({ error: error.message });
    }
});

// POST /api/user/change-password -> Change password for logged-in user
app.post('/api/user/change-password', authMiddleware, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const user = await User.findOne({ uid: req.user.uid });
        if (!user) return res.status(404).json({ error: 'User not found' });

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) return res.status(400).json({ error: 'Current password is incorrect' });

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();

        res.status(200).json({ message: 'Password changed successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST /api/user/forgot-password -> Send reset email
app.post('/api/user/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) return res.status(404).json({ error: 'User not found' });

        const token = crypto.randomBytes(20).toString('hex');
        user.resetPasswordToken = token;
        user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
        await user.save();

        const resetUrl = `${req.protocol}://${req.get('host')}/reset-password.html?token=${token}`;
        const mailOptions = {
            to: user.email,
            from: process.env.EMAIL_USER,
            subject: 'Rajdhani Flat Password Reset',
            text: `You are receiving this because you (or someone else) have requested the reset of the password for your account.\n\n` +
                `Please click on the following link, or paste this into your browser to complete the process:\n\n` +
                `${resetUrl}\n\n` +
                `If you did not request this, please ignore this email and your password will remain unchanged.\n`
        };

        await transporter.sendMail(mailOptions);
        res.status(200).json({ message: 'Reset email sent successfully' });
    } catch (error) {
        console.error('Forgot Password Error:', error);
        res.status(500).json({ error: 'Error sending email. Please check server logs.' });
    }
});

// POST /api/user/reset-password -> Reset password using token
app.post('/api/user/reset-password', async (req, res) => {
    try {
        const { token, newPassword } = req.body;
        const user = await User.findOne({
            resetPasswordToken: token,
            resetPasswordExpires: { $gt: Date.now() }
        });

        if (!user) return res.status(400).json({ error: 'Password reset token is invalid or has expired' });

        user.password = await bcrypt.hash(newPassword, 10);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        res.status(200).json({ message: 'Password has been reset' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


// TEMPORARY: Route to promote a user to admin via URL
app.get('/api/setup-admin', async (req, res) => {
    try {
        const { email } = req.query;
        if (!email) return res.status(400).send('Email is required');
        
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) return res.status(404).send('User not found');
        
        user.role = 'admin';
        await user.save();
        res.status(200).send(`Success! ${email} is now an ADMIN. Please LOG OUT and LOG IN again on the website.`);
    } catch (error) {
        res.status(500).send(error.message);
    }
});

// POST /api/user/register
app.post('/api/user/register', async (req, res) => {
    try {
        const { name, email, password, role, phone, address, profilePhoto } = req.body;
        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({ error: 'Email already exists' });

        const hashedPassword = await bcrypt.hash(password, 10);
        const uid = new mongoose.Types.ObjectId().toString(); 
        const user = new User({ 
            uid, 
            name, 
            email: email.toLowerCase(), 
            password: hashedPassword, 
            role: role || 'buyer',
            phone: phone || '',
            location: address || '',
            photo: profilePhoto || ''
        });
        await user.save();

        const token = jwt.sign({ uid, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
        res.status(201).json({ 
            message: 'User registered successfully', 
            user: { 
                uid, 
                name, 
                email: user.email, 
                role: user.role,
                phone: user.phone,
                location: user.location,
                photo: user.photo
            }, 
            token 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- Email Transporter ---
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// POST /api/user/login
app.post('/api/user/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
        
        const normalizedEmail = email.toLowerCase();
        const user = await User.findOne({ email: normalizedEmail });
        if (!user) return res.status(400).json({ error: 'Invalid credentials' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ error: 'Invalid credentials' });

        // Check account status
        if (user.status === 'Blocked') {
            return res.status(403).json({ error: 'Your account has been blocked by the administrator. Please contact support.' });
        }
        if (user.status === 'Suspended') {
            return res.status(403).json({ error: 'Your account is temporarily suspended. Please contact support.' });
        }

        const token = jwt.sign({ uid: user.uid, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
        res.status(200).json({ 
            message: 'Login successful', 
            user: { 
                uid: user.uid, 
                name: user.name, 
                email: user.email, 
                role: user.role,
                phone: user.phone,
                location: user.location,
                preferences: user.preferences,
                photo: user.photo
            }, 
            token 
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/user/:uid/public -> Get public profile info
app.get('/api/user/:uid/public', async (req, res) => {
    try {
        const user = await User.findOne({ uid: req.params.uid });
        if (!user) return res.status(404).json({ error: 'User not found' });
        
        // Return ONLY non-sensitive info
        res.status(200).json({
            uid: user.uid,
            name: user.name,
            role: user.role,
            createdAt: user.createdAt
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/user/:uid/flats -> Get all verified flats by a specific seller (public)
app.get('/api/user/:uid/flats', async (req, res) => {
    try {
        const flats = await Flat.find({ seller_id: req.params.uid, status: 'Verified' }).sort({ createdAt: -1 });
        
        const mappedFlats = await Promise.all(flats.map(async (f) => {
            const firstPhoto = await Photo.findOne({ flat_id: f._id });
            return {
                id: f._id.toString(),
                ...f._doc,
                photos: firstPhoto ? [firstPhoto.data] : []
            };
        }));
        
        res.status(200).json(mappedFlats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});





// Admin: Get all pending flats
app.get('/api/admin/pending-flats', authMiddleware, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const flats = await Flat.find({ status: 'Pending' }).sort({ createdAt: -1 });
        
        const flatsWithDetails = await Promise.all(flats.map(async (f) => {
            try {
                const firstPhoto = await Photo.findOne({ flat_id: f._id });
                const seller = await User.findOne({ uid: f.seller_id });
                
                const flatObj = f.toObject ? f.toObject() : f;

                return {
                    _id: flatObj._id.toString(),
                    id: flatObj._id.toString(),
                    title: flatObj.title || 'Untitled Property',
                    description: flatObj.description || 'No description provided.',
                    price: flatObj.price || 0,
                    location: flatObj.location || 'Unknown Location',
                    bedrooms: flatObj.bedrooms || 0,
                    bathrooms: flatObj.bathrooms || 0,
                    kitchen: flatObj.kitchen || 0,
                    hall: flatObj.hall || 0,
                    area: flatObj.area || 0,
                    status: flatObj.status || 'Pending',
                    approvedPlan: flatObj.approvedPlan || null,
                    reraNumber: flatObj.reraNumber || '',
                    reraCertificate: flatObj.reraCertificate || null,
                    brochure: flatObj.brochure || null,
                    createdAt: flatObj.createdAt,
                    photos: firstPhoto ? [firstPhoto.data] : [],
                    seller_name: seller ? (seller.name || 'Unknown Seller') : 'Unknown Seller',
                    seller_email: seller ? (seller.email || 'N/A') : 'N/A',
                    seller_phone: seller ? (seller.phone || 'N/A') : 'N/A'
                };
            } catch (err) {
                console.error(`Error processing flat ${f._id}:`, err);
                return { ...f._doc, id: f._id.toString(), error: true };
            }
        }));
        
        res.status(200).json(flatsWithDetails);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Admin: Get all buyer inquiries with full details
app.get('/api/admin/inquiries', authMiddleware, async (req, res) => {
    console.log(`[Admin] Fetching all inquiries for: ${req.user.email}`);
    try {
        if (req.user.role !== 'admin') {
            console.warn(`[Admin] Unauthorized inquiry fetch attempt by: ${req.user.email}`);
            return res.status(403).json({ error: 'Forbidden: Admin access required' });
        }
        
        const inquiries = await Inquiry.find().sort({ timestamp: -1 });
        console.log(`[Admin] Found ${inquiries.length} inquiries in DB`);
        
        const detailedInquiries = await Promise.all(inquiries.map(async (inq) => {
            try {
                // Robust lookup for Flat
                let flat = null;
                if (inq.flat_id) {
                    if (mongoose.Types.ObjectId.isValid(inq.flat_id)) {
                        flat = await Flat.findById(inq.flat_id);
                    } else {
                        // If it's a string ID that's not an ObjectId (though they should be)
                        flat = await Flat.findOne({ _id: inq.flat_id }).catch(() => null);
                    }
                }

                // Lookups for Buyer and Seller (using uid)
                const buyer = inq.buyer_id ? await User.findOne({ uid: inq.buyer_id }).catch(() => null) : null;
                const seller = inq.seller_id ? await User.findOne({ uid: inq.seller_id }).catch(() => null) : null;
                
                return {
                    id: inq._id,
                    message: inq.message || 'No message',
                    timestamp: inq.timestamp,
                    propertyName: flat ? flat.title : 'Property Unavailable',
                    buyerName: inq.buyer_name || (buyer ? buyer.name : 'Unknown Buyer'),
                    buyerPhone: inq.buyer_phone || (buyer ? buyer.phone : 'N/A'),
                    sellerName: seller ? seller.name : 'Unknown Seller'
                };
            } catch (innerError) {
                console.error(`[Admin] Error processing inquiry ${inq._id}:`, innerError);
                return {
                    id: inq._id,
                    message: inq.message,
                    timestamp: inq.timestamp,
                    propertyName: 'Error Loading Details',
                    buyerName: 'Error',
                    buyerPhone: 'N/A',
                    sellerName: 'Error'
                };
            }
        }));
        
        res.status(200).json(detailedInquiries);
    } catch (error) {
        console.error('[Admin] Critical error fetching admin inquiries:', error);
        res.status(500).json({ error: 'Failed to fetch inquiries. Please check server logs.' });
    }
});

// Admin: Update flat status (Accept/Reject)
app.patch('/api/admin/flat/:id/status', authMiddleware, async (req, res) => {
    try {
        if (req.user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
        const { status } = req.body;
        if (!['Verified', 'Rejected'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }
        const flat = await Flat.findByIdAndUpdate(req.params.id, { status }, { new: true });
        res.status(200).json(flat);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Admin: Toggle property visibility for suspended seller (Seller Level)
// [MOVED UP]

// Admin: Toggle visibility for a SINGLE property (Property Level)
// [MOVED UP]

// Seller: Get only my flats (regardless of status)
app.get('/api/seller/my-flats', authMiddleware, async (req, res) => {
    try {
        console.log(`Fetching flats for seller UID: ${req.user.uid}`);
        const flats = await Flat.find({ seller_id: req.user.uid }).sort({ createdAt: -1 });
        console.log(`Found ${flats.length} flats for seller ${req.user.uid}`);
        
        // Attach first photo as thumbnail
        const flatsWithPhotos = await Promise.all(flats.map(async (f) => {
            const firstPhoto = await Photo.findOne({ flat_id: f._id });
            return {
                ...f._doc,
                photos: firstPhoto ? [firstPhoto.data] : []
            };
        }));
        
        res.status(200).json(flatsWithPhotos);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/flat', authMiddleware, async (req, res) => {
    try {
        const { 
            title, description, price, location, bedrooms, 
            bathrooms, kitchen, hall, area,
            photos, approvedPlan, reraNumber, reraCertificate, brochure 
        } = req.body;
        
        // 1. Create the Flat document first
        const newFlat = new Flat({
            title,
            description,
            price: Number(price),
            location,
            bedrooms: parseInt(bedrooms) || 1,
            bathrooms: parseInt(bathrooms) || 1,
            kitchen: parseInt(kitchen) || 1,
            hall: parseInt(hall) || 1,
            area: parseInt(area) || 1200,
            seller_id: req.user.uid,
            approvedPlan,
            reraNumber,
            reraCertificate,
            brochure
        });

        await newFlat.save();

        // 2. Save photos in the separate collection
        if (photos && Array.isArray(photos)) {
            const photoDocs = photos.map(data => ({
                flat_id: newFlat._id,
                data: data
            }));
            await Photo.insertMany(photoDocs);
        }

        res.status(201).json({ message: 'Flat added successfully', id: newFlat._id });
    } catch (error) {
        console.error('Error adding flat:', error);
        res.status(500).json({ error: error.message });
    }
});

// GET /api/flats -> list flats
app.get('/api/flats', async (req, res) => {
    try {
        const { location, priceRange, minPrice, maxPrice, bedrooms, bathrooms, kitchen, hall } = req.query;
        let query = {};

        if (location && location.trim() !== '') {
            query.location = { $regex: location, $options: 'i' };
        }

        // Only show Verified properties to the public
        query.status = 'Verified';

        if (priceRange && priceRange !== 'Any Price') {
            if (priceRange === '$100k - $300k') query.price = { $gte: 100000, $lte: 300000 };
            if (priceRange === '$300k - $500k') query.price = { $gt: 300000, $lte: 500000 };
            if (priceRange === '$500k+') query.price = { $gt: 500000 };
        } else if (minPrice || maxPrice) {
            query.price = {};
            if (minPrice) query.price.$gte = Number(minPrice);
            if (maxPrice) query.price.$lte = Number(maxPrice);
        }

        if (bedrooms && bedrooms !== 'Any Beds') {
            const b = parseInt(bedrooms);
            if (bedrooms.toString().includes('+')) {
                query.bedrooms = { $gte: b };
            } else {
                query.bedrooms = b;
            }
        }

        if (bathrooms) {
            const bt = parseInt(bathrooms);
            if (bathrooms.toString().includes('+')) query.bathrooms = { $gte: bt };
            else query.bathrooms = bt;
        }

        if (kitchen) {
            const k = parseInt(kitchen);
            if (kitchen.toString().includes('+')) query.kitchen = { $gte: k };
            else query.kitchen = k;
        }

        if (hall) {
            const h = parseInt(hall);
            if (hall.toString().includes('+')) query.hall = { $gte: h };
            else query.hall = h;
        }

        const flats = await Flat.find(query).sort({ createdAt: -1 });
        
        const mappedFlats = (await Promise.all(flats.map(async (f) => {
            const seller = await User.findOne({ uid: f.seller_id });
            
            // UX Logic: 
            // 1. If seller is Blocked -> Hide all
            // 2. If seller is Suspended -> Hide unless seller-level override OR property-level override is true
            // 3. If seller is Active -> Show Verified ones
            if (!seller || seller.status === 'Blocked') return null;
            if (seller.status === 'Suspended') {
                const isSellerOverride = seller.showPropertiesDuringSuspension;
                const isPropertyOverride = f.showDuringSuspension;
                if (!isSellerOverride && !isPropertyOverride) return null;
            }

            const firstPhoto = await Photo.findOne({ flat_id: f._id });
            
            return {
                id: f._id.toString(),
                ...f._doc,
                photos: firstPhoto ? [firstPhoto.data] : [],
                seller_name: seller ? seller.name : 'Unknown Seller'
            };
        }))).filter(item => item !== null);
        res.status(200).json(mappedFlats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/flat/:id -> flat details
app.get('/api/flat/:id', async (req, res) => {
    try {
        const flat = await Flat.findById(req.params.id);
        if (!flat) return res.status(404).json({ error: 'Flat not found' });
        
        const seller = await User.findOne({ uid: flat.seller_id });
        const allPhotos = await Photo.find({ flat_id: flat._id }).sort({ createdAt: 1 });
        
        res.status(200).json({ 
            id: flat._id.toString(), 
            ...flat._doc,
            photos: allPhotos.map(p => p.data),
            seller_name: seller ? seller.name : 'Unknown Seller'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// PUT /api/flat/:id -> update flat
app.put('/api/flat/:id', authMiddleware, async (req, res) => {
    try {
        const flat = await Flat.findById(req.params.id);
        if (!flat) return res.status(404).json({ error: 'Flat not found' });
        
        // Allow owner OR admin to edit
        if (flat.seller_id !== req.user.uid && req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const { 
            title, description, price, location, bedrooms, 
            bathrooms, kitchen, hall, area,
            photos, approvedPlan, reraNumber, reraCertificate, brochure 
        } = req.body;
        
        if (title !== undefined) flat.title = title;
        if (description !== undefined) flat.description = description;
        if (price !== undefined) flat.price = Number(price);
        if (location !== undefined) flat.location = location;
        if (bedrooms !== undefined) flat.bedrooms = parseInt(bedrooms) || 0;
        if (bathrooms !== undefined) flat.bathrooms = parseInt(bathrooms) || 0;
        if (kitchen !== undefined) flat.kitchen = parseInt(kitchen) || 0;
        if (hall !== undefined) flat.hall = parseInt(hall) || 0;
        if (area !== undefined) flat.area = parseInt(area) || 0;
        if (approvedPlan !== undefined) flat.approvedPlan = approvedPlan;
        if (reraNumber !== undefined) flat.reraNumber = reraNumber;
        if (reraCertificate !== undefined) flat.reraCertificate = reraCertificate;
        if (brochure !== undefined) flat.brochure = brochure;
        
        // Reset status to Pending when edited so admin can re-verify
        flat.status = 'Pending';
        
        await flat.save();

        // Handle photo updates if provided
        if (photos && Array.isArray(photos)) {
            // Delete old photos for this flat
            await Photo.deleteMany({ flat_id: flat._id });
            
            // Insert new ones
            const photoDocs = photos.map(data => ({
                flat_id: flat._id,
                data: data
            }));
            await Photo.insertMany(photoDocs);
        }
        
        res.status(200).json({ message: 'Flat updated successfully' });
    } catch (error) {
        console.error('Error updating flat:', error);
        res.status(500).json({ error: error.message });
    }
});

// DELETE /api/flat/:id -> delete flat
app.delete('/api/flat/:id', authMiddleware, async (req, res) => {
    try {
        const flat = await Flat.findById(req.params.id);
        if (!flat) return res.status(404).json({ error: 'Flat not found' });
        if (flat.seller_id !== req.user.uid) return res.status(403).json({ error: 'Forbidden' });

        await Flat.findByIdAndDelete(req.params.id);
        res.status(200).json({ message: 'Flat deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST /api/inquiry -> send inquiry
app.post('/api/inquiry', authMiddleware, async (req, res) => {
    try {
        const { flat_id, buyer_id, seller_id, message, buyer_name, buyer_phone } = req.body;
        if (req.user.uid !== buyer_id) {
            return res.status(403).json({ error: 'Forbidden' });
        }
        const inquiry = new Inquiry({ 
            flat_id, 
            buyer_id, 
            seller_id, 
            message,
            buyer_name: buyer_name || req.user.name,
            buyer_phone: buyer_phone || req.user.phone
        });
        await inquiry.save();
        res.status(201).json({ message: 'Inquiry sent successfully', id: inquiry._id });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/inquiries/:seller_id -> seller's inquiries
app.get('/api/inquiries/:seller_id', authMiddleware, async (req, res) => {
    try {
        if (req.user.uid !== req.params.seller_id) {
            return res.status(403).json({ error: 'Forbidden' });
        }
        const inquiries = await Inquiry.find({ seller_id: req.params.seller_id }).sort({ timestamp: -1 });
        const mapped = inquiries.map(i => ({ id: i._id.toString(), ...i._doc }));
        res.status(200).json(mapped);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/buyer/inquiries -> buyer's inquiries
app.get('/api/buyer/inquiries', authMiddleware, async (req, res) => {
    try {
        const inquiries = await Inquiry.find({ buyer_id: req.user.uid }).sort({ timestamp: -1 });
        const mapped = inquiries.map(i => ({ id: i._id.toString(), ...i._doc }));
        res.status(200).json(mapped);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// POST /api/buyer/save_flat -> save a flat
app.post('/api/buyer/save_flat', authMiddleware, async (req, res) => {
    try {
        const { flat_id } = req.body;
        await SavedFlat.findOneAndUpdate(
            { user_id: req.user.uid, flat_id },
            { user_id: req.user.uid, flat_id },
            { upsert: true }
        );
        res.status(200).json({ message: 'Flat saved successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// GET /api/buyer/saved_flats -> get saved flats
app.get('/api/buyer/saved_flats', authMiddleware, async (req, res) => {
    try {
        const saved = await SavedFlat.find({ user_id: req.user.uid });
        if (saved.length === 0) return res.status(200).json([]);
        
        const flatIds = saved.map(s => s.flat_id);
        const flats = await Flat.find({ _id: { $in: flatIds } });
        const mapped = flats.map(f => ({ id: f._id.toString(), ...f._doc }));
        
        res.status(200).json(mapped);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- Error Handling ---

// 404 for API routes (Must be after all API routes but before static/fallback)
app.use('/api', (req, res) => {
    res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Serve all HTML/CSS/JS files from this directory
app.use(express.static(path.join(__dirname)));

// Fallback for SPA (serves index.html for unknown root paths, but ONLY if not an API request)
app.use((req, res) => {
    if (req.originalUrl.startsWith('/api')) {
        return res.status(404).json({ error: 'API endpoint not found' });
    }
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Global Error Handler (Ensures all errors return JSON)
app.use((err, req, res, next) => {
    console.error('Unhandled Error:', err);
    
    // If headers already sent, delegate to default Express handler
    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.status || err.statusCode || 500;
    res.status(statusCode).json({
        error: err.message || 'An unexpected error occurred',
        status: statusCode
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Rajdhani Flat API server running on port ${PORT}`);
});
