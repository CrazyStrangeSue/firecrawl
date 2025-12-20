// Simple test for Genesis routes
const express = require('express');
const path = require('path');

// Load our Genesis routes
const { genesisRouter } = require('./src/routes/genesis-simple.js');

const app = express();
app.use(express.json({ limit: '10mb' }));

// Add the Genesis routes
app.use('/api', genesisRouter);

// Test route
app.get('/test', (req, res) => {
  res.json({ message: 'Server is running' });
});

const PORT = 3003;

const server = app.listen(PORT, () => {
  console.log(`Test server running on port ${PORT}`);
  
  // Test the health endpoint
  setTimeout(async () => {
    try {
      const response = await fetch(`http://localhost:${PORT}/api/health`);
      const data = await response.json();
      console.log('Health check response:', data);
      
      // Test the knowledge base endpoint
      const kbResponse = await fetch(`http://localhost:${PORT}/api/knowledge-base`, {
        headers: {
          'Authorization': 'Bearer test_token'
        }
      });
      const kbData = await kbResponse.json();
      console.log('Knowledge base response:', kbData);
      
      server.close();
      console.log('Test completed successfully!');
    } catch (error) {
      console.error('Test failed:', error);
      server.close();
    }
  }, 1000);
});