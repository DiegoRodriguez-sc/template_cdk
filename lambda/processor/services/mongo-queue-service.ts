import { getMongoClient } from '../clients/runtime';
import { getProcessorConfig } from '../config/env';

type QueueItemRecord = {
  itemId: string;
  entityType: string;
  entityId: string;
  groupId: string;
  payload: unknown;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export const persistQueuedItemInMongo = async (queueItem: QueueItemRecord): Promise<void> => {
  const mongo = await getMongoClient();
  if (!mongo) return;

  const config = getProcessorConfig();
  const now = new Date().toISOString();

  await mongo.db(config.mongoDbName).collection('queue_items').updateOne(
    { itemId: queueItem.itemId },
    {
      $set: {
        ...queueItem,
        persistedAt: now,
      },
      $setOnInsert: {
        createdAt: queueItem.createdAt,
      },
    },
    { upsert: true },
  );
};
