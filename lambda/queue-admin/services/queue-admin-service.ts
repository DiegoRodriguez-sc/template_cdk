import { getMongoClient, getRedisClient } from '../clients/runtime';
import { QueueActionResult } from '../types';
import { getQueueAdminConfig } from '../config/env';

const markMongoStatus = async (itemId: string, status: string): Promise<void> => {
  const mongo = await getMongoClient();
  if (!mongo) return;

  const config = getQueueAdminConfig();
  const db = mongo.db(config.mongoDbName);
  await db.collection('queue_items').updateOne(
    { itemId },
    {
      $set: {
        status,
        updatedAt: new Date().toISOString(),
      },
    },
    { upsert: false },
  );
};

// Ejemplo 
// sacar un item de la cola Redis usando itemId.
export const removeQueueItem = async (itemId: string): Promise<QueueActionResult> => {
  if (!itemId) {
    return { ok: false, statusCode: 400, payload: { ok: false, error: 'itemId is required' } };
  }

  const redis = await getRedisClient();
  const config = getQueueAdminConfig();
  const now = new Date().toISOString();

  const removedFromOrder = await redis.zRem(config.redisOrderZset, itemId);
  const removedFromItems = await redis.hDel(config.redisItemsHash, itemId);

  //redis stream 
  await redis.xAdd(config.redisStream, '*', {
    event: 'removed',
    itemId,
    ts: now,
  });

  await markMongoStatus(itemId, 'removed');

  return {
    ok: true,
    statusCode: 200,
    payload: {
      ok: true,
      itemId,
      status: 'removed',
      removedFromOrder,
      removedFromItems,
    },
  };
};
