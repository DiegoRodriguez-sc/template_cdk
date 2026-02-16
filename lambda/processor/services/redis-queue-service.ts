import { getRedisClient } from '../clients/runtime';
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

type QueueEventInput = {
  itemId: string;
  entityType: string;
  entityId: string;
  groupId: string;
  acceptedAt: string;
  payload: unknown;
};

export const persistQueuedItemInRedis = async (input: QueueEventInput): Promise<QueueItemRecord> => {
  const config = getProcessorConfig();
  const redis = await getRedisClient();
  const now = new Date().toISOString();

  const queueItem: QueueItemRecord = {
    itemId: input.itemId,
    entityType: input.entityType,
    entityId: input.entityId,
    groupId: input.groupId,
    payload: input.payload,
    status: 'queued',
    createdAt: input.acceptedAt || now,
    updatedAt: now,
  };

  const tail = await redis.zRangeWithScores(config.redisOrderZset, -1, -1);
  const nextScore = tail.length > 0 ? tail[0].score + 1 : Date.now();

  await redis.multi()
    .hSet(config.redisItemsHash, input.itemId, JSON.stringify(queueItem))
    .zAdd(config.redisOrderZset, [{ score: nextScore, value: input.itemId }])
    .xAdd(config.redisStream, '*', {
      event: 'queued',
      itemId: input.itemId,
      entityType: input.entityType,
      entityId: input.entityId,
      groupId: input.groupId,
      ts: now,
    })
    .exec();

  return queueItem;
};
