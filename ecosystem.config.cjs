module.exports = {
  apps: [
    {
      name: 'siraport-paud',
      script: 'server.ts',
      interpreter: 'node',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: '512M',
    },
  ],
};
