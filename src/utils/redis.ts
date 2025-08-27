import Redis from 'ioredis';
import { config } from './config.js';

let redis;

if (config.useRedisCache === true) {  // only connect if caching enabled
  redis = new Redis(config.redisUrl, {
    tls: {}
  });

  redis.on('error', (err) => {
    console.error('Redis connection error:', err);
  });

  redis.on('connect', () => {
    console.log('Redis connected');
  });
}

export default redis;
