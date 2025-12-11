const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Reading = require('../models/Reading');
const fetchWeather = require('../utils/fetchWeather');

// Fetch and store new reading on demand
router.post('/readings/fetch-now', async (req, res) => {
    try {
        console.log('🔄 Manual fetch requested');
        const weatherData = await fetchWeather();
        
        if (!weatherData) {
            return res.status(500).json({ 
                error: 'Failed to fetch weather data from API' 
            });
        }

        // Always use current timestamp
        const reading = new Reading({
            temperature: weatherData.temperature,
            humidity: weatherData.humidity,
            timestamp: new Date() // Force current timestamp
        });

        const savedReading = await reading.save();
        
        console.log(`✅ Reading saved to MongoDB: ${savedReading.temperature}°C, ${savedReading.humidity}%`);
        console.log(`📅 Timestamp: ${savedReading.timestamp}`);
        console.log(`🆔 Reading ID: ${savedReading._id}`);
        
        res.status(201).json({
            message: 'New reading stored successfully in MongoDB',
            data: savedReading
        });
    } catch (error) {
        console.error('❌ Error in /fetch-now:', error.message);
        
        if (error.name === 'MongoError' || error.name === 'MongoServerError') {
            return res.status(503).json({ 
                error: 'Database error',
                message: 'MongoDB is not available. Please check if MongoDB is running.',
                details: error.message 
            });
        }
        
        res.status(500).json({ 
            error: 'Failed to store reading',
            details: error.message 
        });
    }
});

// Get the latest reading
router.get('/readings/current', async (req, res) => {
    try {
        const latestReading = await Reading.findOne().sort({ timestamp: -1 });
        
        if (!latestReading) {
            return res.status(404).json({ 
                error: 'No readings found',
                message: 'Database is empty. Click "Fetch Now" to add the first reading.'
            });
        }

        res.json(latestReading);
    } catch (error) {
        console.error('❌ Error in /current:', error.message);
        
        if (error.name === 'MongoError' || error.name === 'MongoServerError') {
            return res.status(503).json({ 
                error: 'Database error',
                message: 'Cannot connect to MongoDB',
                details: error.message 
            });
        }
        
        res.status(500).json({ 
            error: 'Failed to fetch current reading',
            details: error.message 
        });
    }
});

// Get readings from last 24 hours
router.get('/readings/last24', async (req, res) => {
    try {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        
        const readings = await Reading.find({
            timestamp: { $gte: twentyFourHoursAgo }
        }).sort({ timestamp: -1 });

        console.log(`📊 Found ${readings.length} readings in last 24 hours`);
        
        res.json(readings);
    } catch (error) {
        console.error('❌ Error in /last24:', error.message);
        
        if (error.name === 'MongoError' || error.name === 'MongoServerError') {
            return res.status(503).json({ 
                error: 'Database error',
                message: 'Cannot connect to MongoDB',
                details: error.message 
            });
        }
        
        res.status(500).json({ 
            error: 'Failed to fetch last 24 hours readings',
            details: error.message 
        });
    }
});

// Get all readings
router.get('/readings', async (req, res) => {
    try {
        const { limit = 100 } = req.query;
        const limitNum = limit === '0' ? 0 : parseInt(limit) || 100;
        
        let query = Reading.find().sort({ timestamp: -1 });
        
        if (limitNum > 0) {
            query = query.limit(limitNum);
        }
        
        const readings = await query;

        console.log(`📊 Returning ${readings.length} readings`);
        
        res.json(readings);
    } catch (error) {
        console.error('❌ Error in /readings:', error.message);
        
        if (error.name === 'MongoError' || error.name === 'MongoServerError') {
            return res.status(503).json({ 
                error: 'Database error',
                message: 'Cannot connect to MongoDB',
                details: error.message 
            });
        }
        
        res.status(500).json({ 
            error: 'Failed to fetch readings',
            details: error.message 
        });
    }
});

// Delete a specific reading - FIXED
router.delete('/readings/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        console.log(`🗑️  Attempting to delete reading with ID: ${id}`);
        console.log(`🔍 ID type: ${typeof id}, length: ${id.length}`);
        
        // Check if it's a valid MongoDB ObjectId
        if (!mongoose.Types.ObjectId.isValid(id)) {
            console.log(`❌ Invalid ObjectId format: ${id}`);
            return res.status(400).json({ 
                error: 'Invalid ID format',
                message: `ID "${id}" is not a valid MongoDB ObjectId`
            });
        }
        
        console.log(`✅ Valid ObjectId, searching for reading...`);
        
        // First, let's check if it exists
        const existingReading = await Reading.findById(id);
        if (!existingReading) {
            console.log(`❌ No reading found with ID: ${id}`);
            
            // List all available IDs for debugging
            const allReadings = await Reading.find({}, '_id').limit(10);
            const availableIds = allReadings.map(r => r._id.toString());
            console.log(`📋 Available IDs (first 10): ${availableIds.join(', ')}`);
            
            return res.status(404).json({ 
                error: 'Reading not found',
                message: `No reading found with ID: ${id}`,
                availableIds: availableIds
            });
        }
        
        console.log(`✅ Found reading to delete: ${existingReading.temperature}°C at ${existingReading.timestamp}`);
        
        const deletedReading = await Reading.findByIdAndDelete(id);
        
        if (!deletedReading) {
            console.log(`❌ Failed to delete reading with ID: ${id}`);
            return res.status(500).json({ 
                error: 'Delete failed',
                message: 'Failed to delete reading from database'
            });
        }

        console.log(`✅ Successfully deleted reading with ID: ${id}`);
        
        res.json({ 
            message: 'Reading deleted successfully from MongoDB',
            deletedReading 
        });
    } catch (error) {
        console.error('❌ Error in DELETE /readings/:id:', error.message);
        console.error('Full error:', error);
        
        if (error.name === 'MongoError' || error.name === 'MongoServerError') {
            return res.status(503).json({ 
                error: 'Database error',
                message: 'Cannot connect to MongoDB',
                details: error.message 
            });
        }
        
        res.status(500).json({ 
            error: 'Failed to delete reading',
            details: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
});

// Database statistics
router.get('/readings/stats', async (req, res) => {
    try {
        const totalCount = await Reading.countDocuments();
        
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const last24Count = await Reading.countDocuments({
            timestamp: { $gte: twentyFourHoursAgo }
        });
        
        const latest = await Reading.findOne().sort({ timestamp: -1 });
        
        // Get all IDs for debugging
        const allReadings = await Reading.find({}, '_id timestamp temperature').limit(5).sort({ timestamp: -1 });
        
        res.json({
            totalReadings: totalCount,
            last24Hours: last24Count,
            latestReading: latest,
            recentReadings: allReadings,
            database: 'MongoDB',
            timestamp: new Date()
        });
    } catch (error) {
        console.error('❌ Error in /stats:', error.message);
        
        if (error.name === 'MongoError' || error.name === 'MongoServerError') {
            return res.status(503).json({ 
                error: 'Database error',
                message: 'Cannot connect to MongoDB',
                details: error.message 
            });
        }
        
        res.status(500).json({ 
            error: 'Failed to get statistics',
            details: error.message 
        });
    }
});

module.exports = router;