require('dotenv').config();
const Redis = require('ioredis');

function createRedisClient() {
  console.log('🔍 Checking Redis configuration...');
  console.log('Environment variables loaded:', Object.keys(process.env).filter(key => key.includes('REDIS')));

  if (!process.env.REDIS_URL) {
    console.error('❌ REDIS_URL environment variable is required but not set!');
    console.error('📝 Please create a .env file with the following content:');
    console.error('   REDIS_URL=redis://localhost:6379');
    console.error('');
    console.error('🚀 To start Redis locally:');
    console.error('   - Install Redis: sudo apt-get install redis-server (Ubuntu/Debian)');
    console.error('   - Start Redis: sudo systemctl start redis-server');
    console.error('   - Or use Docker: docker run -d -p 6379:6379 redis:alpine');
    throw new Error('REDIS_URL environment variable is required.');
  }

  const isSecure = process.env.REDIS_URL.startsWith('rediss://');
  console.log(`🔗 Connecting to Redis using ${isSecure ? 'TLS (rediss)' : 'plain (redis)'}`);
  console.log(`📍 Redis URL: ${process.env.REDIS_URL}`);

  const client = new Redis(process.env.REDIS_URL, {
    tls: isSecure ? {} : undefined,
    retryDelayOnFailover: 100,
    lazyConnect: true
  });

  client.on('connect', () => {
    console.log('✅ Redis connected successfully');
  });

  client.on('ready', () => {
    console.log('🚀 Redis is ready to accept commands');
  });

  client.on('error', (err) => {
    console.error('❌ Redis connection error:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error('💡 Make sure Redis is running locally:');
      console.error('   - Check if Redis is installed: redis-server --version');
      console.error('   - Start Redis: sudo systemctl start redis-server');
      console.error('   - Or use Docker: docker run -d -p 6379:6379 redis:alpine');
    }
    console.error('Full error:', err);
  });

  client.on('close', () => {
    console.log('🔌 Redis connection closed');
  });

  return client;
}

module.exports = createRedisClient;
