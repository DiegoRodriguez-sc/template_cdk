export type QueueAdminConfig = {
  mongoDbName: string;
  redisOrderZset: string;
  redisItemsHash: string;
  redisStream: string;
};

export const getQueueAdminConfig = (): QueueAdminConfig => ({
  mongoDbName: process.env.MONGO_DB_NAME || 'medical_queue_template',
  redisOrderZset: process.env.REDIS_ORDER_ZSET || 'queue:order',
  redisItemsHash: process.env.REDIS_ITEMS_HASH || 'queue:items',
  // Configura aquí el stream Redis para auditoría/eventos de cola.
  redisStream: process.env.REDIS_STREAM || 'queue:events',
});
