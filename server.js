require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const readingRoutes = require('./routes/readingRoutes');
const Reading = require('./models/Reading'); // Import Reading model for debug endpoint

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Database connection for Mongoose 8.x
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/weatherDB';

// Connect to MongoDB
async function connectDB() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('✅ Connected to MongoDB successfully!');
        
        // Check connection state
        console.log('📊 MongoDB connection state:', mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected');
        
    } catch (error) {
        console.error('❌ MongoDB connection failed:', error.message);
        console.log('💡 Please make sure MongoDB is running:');
        console.log('   Windows: net start MongoDB');
        console.log('   Mac/Linux: sudo systemctl start mongod');
        console.log('   Or run: mongod');
        process.exit(1); // Exit if MongoDB is not available
    }
}

// Initialize database connection
connectDB();

// Routes - MUST BE BEFORE 404 handler
app.use('/api', readingRoutes);

// Debug endpoint to check all readings
app.get('/api/debug/readings', async (req, res) => {
    try {
        const readings = await Reading.find({}, '_id timestamp temperature humidity')
            .sort({ timestamp: -1 })
            .limit(20);
        
        res.json({
            count: readings.length,
            readings: readings.map(r => ({
                id: r._id.toString(),
                timestamp: r.timestamp,
                temperature: r.temperature,
                humidity: r.humidity,
                idLength: r._id.toString().length
            })),
            databaseInfo: {
                name: mongoose.connection.name,
                host: mongoose.connection.host,
                port: mongoose.connection.port,
                readyState: mongoose.connection.readyState
            },
            timestamp: new Date()
        });
    } catch (error) {
        console.error('❌ Error in debug endpoint:', error.message);
        res.status(500).json({ 
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
});

// Debug endpoint to check specific ID
app.get('/api/debug/readings/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        console.log(`🔍 Debug checking ID: ${id}`);
        console.log(`📏 ID length: ${id.length}`);
        console.log(`🔢 Valid ObjectId? ${mongoose.Types.ObjectId.isValid(id)}`);
        
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.json({
                isValid: false,
                message: 'Invalid MongoDB ObjectId format',
                id: id,
                length: id.length
            });
        }
        
        const reading = await Reading.findById(id);
        
        if (!reading) {
            return res.json({
                isValid: true,
                exists: false,
                message: 'No reading found with this ID',
                id: id
            });
        }
        
        res.json({
            isValid: true,
            exists: true,
            reading: {
                id: reading._id.toString(),
                temperature: reading.temperature,
                humidity: reading.humidity,
                timestamp: reading.timestamp
            },
            rawId: reading._id
        });
    } catch (error) {
        console.error('❌ Error in debug ID endpoint:', error.message);
        res.status(500).json({ 
            error: error.message,
            id: req.params.id
        });
    }
});

// Health check endpoint
app.get('/health', async (req, res) => {
    try {
        const mongoConnected = mongoose.connection.readyState === 1;
        const dbStatus = mongoConnected ? 'connected' : 'disconnected';
        
        // Get some stats
        let totalReadings = 0;
        if (mongoConnected) {
            totalReadings = await Reading.countDocuments();
        }
        
        res.json({ 
            status: 'ok', 
            timestamp: new Date(),
            database: {
                status: dbStatus,
                name: mongoose.connection.name,
                host: mongoose.connection.host,
                port: mongoose.connection.port,
                totalReadings: totalReadings
            },
            server: {
                uptime: process.uptime(),
                memory: process.memoryUsage()
            }
        });
    } catch (error) {
        res.status(500).json({ 
            status: 'error',
            error: error.message 
        });
    }
});

// Server info endpoint
app.get('/api/server-info', (req, res) => {
    res.json({
        server: {
            nodeVersion: process.version,
            platform: process.platform,
            uptime: process.uptime(),
            env: process.env.NODE_ENV || 'development'
        },
        app: {
            name: 'IoT Weather Monitoring',
            version: '1.0.0',
            endpoints: [
                '/api/readings/fetch-now (POST)',
                '/api/readings/current (GET)',
                '/api/readings/last24 (GET)',
                '/api/readings (GET)',
                '/api/readings/:id (DELETE)',
                '/api/debug/readings (GET)',
                '/api/debug/readings/:id (GET)',
                '/health (GET)',
                '/api/server-info (GET)'
            ]
        }
    });
});

// Handle 404 errors - THIS MUST BE LAST
app.use((req, res) => {
    console.log(`❌ 404: ${req.method} ${req.url}`);
    res.status(404).json({ 
        error: 'Route not found',
        requestedUrl: req.url,
        method: req.method,
        availableEndpoints: [
            '/',
            '/health',
            '/api/readings/*',
            '/api/debug/readings',
            '/api/server-info'
        ]
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('❌ Server error:', err.message);
    console.error('Stack:', err.stack);
    res.status(500).json({ 
        error: 'Something went wrong!',
        message: err.message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log('📊 MongoDB database: weatherDB');
    console.log('🔧 Health check: http://localhost:3000/health');
    console.log('🐛 Debug endpoint: http://localhost:3000/api/debug/readings');
    console.log('📋 Server info: http://localhost:3000/api/server-info');
    console.log('🌐 Open your browser: http://localhost:3000');
    console.log('\n📡 Available endpoints:');
    console.log('   POST /api/readings/fetch-now  - Fetch new weather reading');
    console.log('   GET  /api/readings/current    - Get latest reading');
    console.log('   GET  /api/readings/last24     - Get last 24 hours readings');
    console.log('   GET  /api/readings            - Get all readings');
    console.log('   DELETE /api/readings/:id      - Delete specific reading');
    console.log('   GET  /api/debug/readings      - Debug: list all readings');
    console.log('   GET  /health                  - Health check');
});