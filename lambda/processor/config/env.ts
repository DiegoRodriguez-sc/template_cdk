export type ProcessorConfig = {
  mongoDbName: string;
  redisOrderZset: string;
  redisItemsHash: string;
  redisStream: string;
};

export const getProcessorConfig = (): ProcessorConfig => ({
  mongoDbName: process.env.MONGO_DB_NAME || 'medical_queue_template',
  redisOrderZset: process.env.REDIS_ORDER_ZSET || 'queue:order',
  redisItemsHash: process.env.REDIS_ITEMS_HASH || 'queue:items',
  // Cambia este valor para usar otro stream Redis (ej: queue:events:dev, queue:events:prod).
  redisStream: process.env.REDIS_STREAM || 'queue:events',
});
