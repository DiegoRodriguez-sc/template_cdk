import { persistQueuedItemInMongo } from './mongo-queue-service';
import { persistQueuedItemInRedis } from './redis-queue-service';

export type IntakeMessage = {
  itemId: string;
  entityType: string;
  entityId: string;
  groupId: string;
  payload: unknown;
  acceptedAt: string;
};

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

export const processRecord = async (message: IntakeMessage): Promise<void> => {
  // Redis = estado operativo de cola (orden, datos, eventos).
  const queueItem: QueueItemRecord = await persistQueuedItemInRedis({
    itemId: message.itemId,
    entityType: message.entityType,
    entityId: message.entityId,
    groupId: message.groupId,
    acceptedAt: message.acceptedAt,
    payload: message.payload,
  });

  // Mongo = persistencia 
  // P metadatos aca
  await persistQueuedItemInMongo(queueItem);
};
