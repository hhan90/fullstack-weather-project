const mongoose = require('mongoose');

const readingSchema = new mongoose.Schema({
    temperature: {
        type: Number,
        required: true
    },
    humidity: {
        type: Number,
        required: true
    },
    timestamp: {
        type: Date,
        required: true,
        default: Date.now
    }
}, {
    timestamps: false // We manage our own timestamp
});

// Create index for faster queries
readingSchema.index({ timestamp: -1 });

const Reading = mongoose.model('Reading', readingSchema);

module.exports = Reading;