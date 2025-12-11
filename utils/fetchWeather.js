const axios = require('axios');

async function fetchWeather() {
    try {
        console.log('🌐 Fetching weather from Open-Meteo API...');
        const latitude = process.env.LATITUDE || 36.75; // Algiers coordinates
        const longitude = process.env.LONGITUDE || 3.06;
        const timezone = process.env.TIMEZONE || 'auto';

        const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=relativehumidity_2m&timezone=${timezone}`;
        
        console.log(`📡 API URL: ${url}`);
        
        const response = await axios.get(url, { timeout: 10000 });
        const data = response.data;

        console.log('✅ Weather API response received');
        
        if (data.current_weather && data.hourly && data.hourly.relativehumidity_2m) {
            // Get current humidity from hourly data (first element)
            const currentHumidity = data.hourly.relativehumidity_2m[0] || 65.0;
            
            // ALWAYS use current timestamp for new readings
            const currentTimestamp = new Date();
            
            const weatherData = {
                temperature: data.current_weather.temperature,
                humidity: currentHumidity,
                timestamp: currentTimestamp // Use current time, not API time
            };
            
            console.log(`🌡️  Fetched: ${weatherData.temperature}°C, ${weatherData.humidity}% at ${currentTimestamp.toLocaleString()}`);
            return weatherData;
        } else {
            throw new Error('Invalid weather data structure');
        }
    } catch (error) {
        console.error('❌ Error fetching weather data:', error.message);
        
        // Return mock data with current timestamp
        const now = new Date();
        const hour = now.getHours();
        
        const baseTemp = 22;
        const tempVariation = Math.sin((hour - 6) * Math.PI / 12) * 8;
        const baseHumidity = 65;
        const humidityVariation = Math.cos((hour - 3) * Math.PI / 12) * 15;
        
        return {
            temperature: parseFloat((baseTemp + tempVariation + (Math.random() * 2 - 1)).toFixed(1)),
            humidity: parseFloat((baseHumidity + humidityVariation + (Math.random() * 5 - 2.5)).toFixed(1)),
            timestamp: now // Always current time
        };
    }
}

module.exports = fetchWeather;