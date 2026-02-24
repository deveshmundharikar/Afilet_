module.exports = {
  apps: [
    {
      name: 'bulk-email-sender',
      script: 'app.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '2G',
      env_file: './.env', // Load environment variables from .env file
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      error_file: './logs/err.log',
      out_file: './logs/out.log',
      log_file: './logs/combined.log',
      time: true
    },
    {
      name: 'bulk-email-worker',
      script: 'workprocess/mailer.js',
      instances: 2, // One worker per CPU core (2 vCPU)
      exec_mode: 'cluster', // Enable cluster mode for better CPU utilization
      autorestart: true,
      watch: false,
      max_memory_restart: '3G', // 3GB per worker (6GB total for 2 workers, leaving 2GB for system)
      kill_timeout: 5000,
      listen_timeout: 10000,
      env_file: './.env', // Load environment variables from .env file
      env: {
        NODE_ENV: 'production',
        WORKER_CONCURRENCY: '15' // 15 concurrent jobs per worker = 30 total parallel emails
      },
      env_production: {
        NODE_ENV: 'production',
        WORKER_CONCURRENCY: '15'
      },
      error_file: './logs/worker-err.log',
      out_file: './logs/worker-out.log',
      log_file: './logs/worker-combined.log',
      time: true,
      merge_logs: true
    }
  ]
};
