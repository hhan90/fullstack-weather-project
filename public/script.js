class WeatherApp {
    constructor() {
        this.baseUrl = '/api/readings';
        this.currentPage = 1;
        this.itemsPerPage = 25;
        this.readingsToDelete = null;
        this.chart = null;
        
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadCurrentWeather();
        this.loadLast24Hours();
        this.loadAllReadings();
        this.setupChart();
        this.updateServerStatus();
    }

    bindEvents() {
        // Fetch Now button
        document.getElementById('fetch-now-btn').addEventListener('click', () => this.fetchNewReading());
        
        // Refresh button
        document.getElementById('refresh-btn').addEventListener('click', () => {
            this.currentPage = 1;
            this.loadAllReadings();
            this.loadCurrentWeather();
            this.loadLast24Hours();
        });
        
        // Limit selector
        document.getElementById('limit-select').addEventListener('change', (e) => {
            this.itemsPerPage = parseInt(e.target.value);
            this.currentPage = 1;
            this.loadAllReadings();
        });
        
        // Pagination
        document.getElementById('prev-btn').addEventListener('click', () => this.prevPage());
        document.getElementById('next-btn').addEventListener('click', () => this.nextPage());
        
        // Modal
        document.getElementById('cancelDelete').addEventListener('click', () => this.hideModal());
        document.getElementById('confirmDelete').addEventListener('click', () => this.confirmDelete());
        
        // Auto-refresh every 30 seconds for current weather
        setInterval(() => {
            this.loadCurrentWeather();
        }, 30000);
    }

    async fetchNewReading() {
        const button = document.getElementById('fetch-now-btn');
        const originalText = button.innerHTML;
        
        button.disabled = true;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Fetching...';
        
        try {
            const response = await fetch(`${this.baseUrl}/fetch-now`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.showStatus('✅ New reading fetched successfully!', 'success');
                
                // Refresh all data
                this.loadCurrentWeather();
                this.loadLast24Hours();
                this.loadAllReadings();
                
                // Show animation
                this.animateUpdate();
            } else {
                throw new Error(data.error || 'Failed to fetch new reading');
            }
        } catch (error) {
            console.error('Error:', error);
            this.showStatus(`❌ Error: ${error.message}`, 'error');
        } finally {
            button.disabled = false;
            button.innerHTML = originalText;
        }
    }

    async loadCurrentWeather() {
        try {
            const response = await fetch(`${this.baseUrl}/current`);
            
            if (response.status === 404) {
                // No readings found yet
                this.updateCurrentWeather({
                    temperature: 0,
                    humidity: 0,
                    timestamp: new Date(),
                    _id: 'empty'
                });
                this.showStatus('📊 Database is empty. Click "Fetch Now" to add first reading.', 'info');
                return;
            }
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const data = await response.json();
            this.updateCurrentWeather(data);
        } catch (error) {
            console.error('Error loading current weather:', error);
            // Show placeholder data
            this.updateCurrentWeather({
                temperature: 0,
                humidity: 0,
                timestamp: new Date(),
                _id: 'error'
            });
            this.showStatus('⚠️ Could not load current weather.', 'error');
        }
    }

    async loadLast24Hours() {
        try {
            const response = await fetch(`${this.baseUrl}/last24`);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const data = await response.json();
            this.updateLast24Table(data);
            this.updateChart(data);
        } catch (error) {
            console.error('Error loading last 24 hours:', error);
            const body = document.getElementById('last24-body');
            body.innerHTML = `<tr><td colspan="4" class="loading">Error loading data</td></tr>`;
        }
    }

    async loadAllReadings() {
        try {
            const limit = this.itemsPerPage === 0 ? '' : `?limit=${this.itemsPerPage}`;
            const response = await fetch(`${this.baseUrl}${limit}`);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const data = await response.json();
            this.updateAllReadingsTable(data);
            this.updatePagination();
        } catch (error) {
            console.error('Error loading all readings:', error);
            const body = document.getElementById('all-readings-body');
            body.innerHTML = `<tr><td colspan="4" class="loading">Error loading data</td></tr>`;
        }
    }

    updateCurrentWeather(data) {
        if (data._id === 'empty' || data._id === 'error') {
            document.getElementById('current-temp').textContent = '-- °C';
            document.getElementById('current-humidity').textContent = '-- %';
            document.getElementById('last-updated').textContent = '--';
            return;
        }
        
        document.getElementById('current-temp').textContent = `${data.temperature.toFixed(1)} °C`;
        document.getElementById('current-humidity').textContent = `${data.humidity.toFixed(1)} %`;
        
        const timestamp = new Date(data.timestamp);
        document.getElementById('last-updated').textContent = 
            timestamp.toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        
        // Update color based on temperature
        const tempElement = document.getElementById('current-temp');
        if (data.temperature > 30) {
            tempElement.style.color = '#e74c3c';
        } else if (data.temperature < 10) {
            tempElement.style.color = '#3498db';
        } else {
            tempElement.style.color = '#2ecc71';
        }
    }

    updateLast24Table(readings) {
        const body = document.getElementById('last24-body');
        
        if (!readings || readings.length === 0) {
            body.innerHTML = `<tr><td colspan="4" class="loading">No data available for last 24 hours</td></tr>`;
            return;
        }
        
        body.innerHTML = readings.map(reading => `
            <tr>
                <td>${new Date(reading.timestamp).toLocaleString()}</td>
                <td>${reading.temperature.toFixed(1)}</td>
                <td>${reading.humidity.toFixed(1)}</td>
                <td>
                    <button class="btn delete-btn" onclick="app.prepareDelete('${reading._id}')">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </td>
            </tr>
        `).join('');
    }

    updateAllReadingsTable(readings) {
        const body = document.getElementById('all-readings-body');
        
        if (!readings || readings.length === 0) {
            body.innerHTML = `<tr><td colspan="4" class="loading">No readings available. Click "Fetch Now" to start!</td></tr>`;
            return;
        }
        
        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = startIndex + this.itemsPerPage;
        const pageData = readings.slice(startIndex, endIndex);
        
        console.log(`📋 Displaying ${pageData.length} readings on page ${this.currentPage}`);
        console.log(`🆔 First reading ID: ${pageData[0]?._id}`);
        
        body.innerHTML = pageData.map(reading => {
            // Ensure we have a valid ID
            const readingId = reading._id ? reading._id.toString() : 'invalid-id';
            console.log(`📝 Reading ID for delete button: ${readingId}`);
            
            return `
            <tr>
                <td>${new Date(reading.timestamp).toLocaleString()}</td>
                <td>
                    <span class="temp-value ${reading.temperature > 30 ? 'hot' : reading.temperature < 10 ? 'cold' : 'normal'}">
                        ${reading.temperature.toFixed(1)}
                    </span>
                </td>
                <td>
                    <span class="humidity-value ${reading.humidity > 70 ? 'high' : reading.humidity < 30 ? 'low' : 'normal'}">
                        ${reading.humidity.toFixed(1)}
                    </span>
                </td>
                <td>
                    <button class="btn delete-btn" onclick="app.prepareDelete('${readingId}')" data-id="${readingId}">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                    <small style="display: block; font-size: 10px; color: #666;">${readingId.substring(0, 8)}...</small>
                </td>
            </tr>
            `;
        }).join('');
    }

    setupChart() {
        const ctx = document.getElementById('weatherChart').getContext('2d');
        this.chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: 'Temperature (°C)',
                        borderColor: '#e74c3c',
                        backgroundColor: 'rgba(231, 76, 60, 0.1)',
                        data: [],
                        tension: 0.4
                    },
                    {
                        label: 'Humidity (%)',
                        borderColor: '#3498db',
                        backgroundColor: 'rgba(52, 152, 219, 0.1)',
                        data: [],
                        tension: 0.4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                    }
                },
                scales: {
                    x: {
                        type: 'category',
                        title: {
                            display: true,
                            text: 'Time'
                        }
                    },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: {
                            display: true,
                            text: 'Temperature (°C)'
                        }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        title: {
                            display: true,
                            text: 'Humidity (%)'
                        },
                        grid: {
                            drawOnChartArea: false
                        }
                    }
                }
            }
        });
    }

    updateChart(readings) {
        if (!this.chart || !readings || readings.length === 0) {
            return;
        }
        
        // Take only last 12 readings for better chart display
        const chartData = readings.slice(0, 12).reverse();
        
        const labels = chartData.map(r => {
            const date = new Date(r.timestamp);
            return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
        });
        
        const temps = chartData.map(r => r.temperature);
        const humidities = chartData.map(r => r.humidity);
        
        this.chart.data.labels = labels;
        this.chart.data.datasets[0].data = temps;
        this.chart.data.datasets[1].data = humidities;
        this.chart.update();
    }

    updatePagination() {
        const prevBtn = document.getElementById('prev-btn');
        const nextBtn = document.getElementById('next-btn');
        const pageInfo = document.getElementById('page-info');
        
        prevBtn.disabled = this.currentPage === 1;
        // For now, always enable next button (simplified)
        nextBtn.disabled = false;
        
        pageInfo.textContent = `Page ${this.currentPage}`;
    }

    prevPage() {
        if (this.currentPage > 1) {
            this.currentPage--;
            this.loadAllReadings();
        }
    }

    nextPage() {
        this.currentPage++;
        this.loadAllReadings();
    }

    prepareDelete(id) {
        console.log(`🔄 Prepare delete for ID: ${id}`);
        this.readingsToDelete = id;
        this.showModal();
    }

    async confirmDelete() {
        if (!this.readingsToDelete) return;
        
        console.log(`🗑️  Attempting to delete reading with ID: ${this.readingsToDelete}`);
        
        try {
            const response = await fetch(`${this.baseUrl}/${this.readingsToDelete}`, {
                method: 'DELETE'
            });
            
            const data = await response.json();
            
            if (response.ok) {
                this.showStatus('✅ Reading deleted successfully', 'success');
                console.log(`✅ Deleted reading: ${JSON.stringify(data.deletedReading)}`);
                
                // Refresh all data
                this.loadCurrentWeather();
                this.loadLast24Hours();
                this.loadAllReadings();
            } else {
                console.error(`❌ Delete failed: ${data.error || 'Unknown error'}`);
                console.error(`📋 Available IDs: ${data.availableIds ? data.availableIds.join(', ') : 'Not provided'}`);
                
                let errorMessage = data.error || 'Failed to delete reading';
                if (data.message) errorMessage += `: ${data.message}`;
                
                throw new Error(errorMessage);
            }
        } catch (error) {
            console.error('Error deleting reading:', error);
            this.showStatus(`❌ Error: ${error.message}`, 'error');
        } finally {
            this.hideModal();
            this.readingsToDelete = null;
        }
    }

    showModal() {
        document.getElementById('deleteModal').style.display = 'flex';
    }

    hideModal() {
        document.getElementById('deleteModal').style.display = 'none';
        this.readingsToDelete = null;
    }

    showStatus(message, type = 'info') {
        const statusDiv = document.getElementById('fetch-status');
        statusDiv.textContent = message;
        statusDiv.className = `status-message ${type}`;
        statusDiv.style.display = 'block';
        
        setTimeout(() => {
            statusDiv.style.display = 'none';
        }, 5000);
    }

    animateUpdate() {
        const elements = document.querySelectorAll('.weather-value');
        elements.forEach(el => {
            el.style.transform = 'scale(1.1)';
            setTimeout(() => {
                el.style.transform = 'scale(1)';
            }, 300);
        });
    }

    async updateServerStatus() {
        try {
            const response = await fetch('/api/readings/current');
            const statusEl = document.getElementById('server-status');
            
            if (response.ok) {
                statusEl.textContent = 'Connected ✓';
                statusEl.style.color = '#2ecc71';
            } else {
                statusEl.textContent = 'Connected (No data yet)';
                statusEl.style.color = '#f39c12';
            }
        } catch (error) {
            document.getElementById('server-status').textContent = 'Server Error';
            document.getElementById('server-status').style.color = '#e74c3c';
        }
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new WeatherApp();
});