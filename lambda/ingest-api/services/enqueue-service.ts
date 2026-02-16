import { randomUUID } from 'crypto';
import { APIGatewayProxyEventV2 } from 'aws-lambda';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { getMongoClient } from '../clients/runtime';

const sqsClient = new SQSClient({});

// Toma el request HTTP y lo transforma en mensaje FIFO.
// aca es donde podes agregar validaciones de negocio antes de encolar.
export const enqueueItem = async (event: APIGatewayProxyEventV2, body: Record<string, unknown>) => {
  const queueUrl = process.env.INTAKE_QUEUE_URL;
  if (!queueUrl) throw new Error('Missing INTAKE_QUEUE_URL');

  const entityType = String(body.entityType || 'unknown');
  const entityId = String(body.entityId || 'unknown');
  const groupId = String(body.groupId || entityId || 'default');
  const payload = body.payload ?? body;
  const itemId = String(body.itemId || randomUUID());
  const now = new Date().toISOString();

  const message = {
    itemId,
    entityType,
    entityId,
    groupId,
    payload,
    acceptedAt: now,
  };

  const deduplicationKey =
    event.headers['x-idempotency-key'] || event.headers['X-Idempotency-Key'] || itemId;

  await sqsClient.send(
    new SendMessageCommand({
      QueueUrl: queueUrl,
      MessageBody: JSON.stringify(message),
      MessageGroupId: groupId,
      MessageDeduplicationId: String(deduplicationKey),
    }),
  );

  const mongo = await getMongoClient();
  if (mongo) {
    // Persistencia  para trazabilidad de aceptación.
    const db = mongo.db(process.env.MONGO_DB_NAME || 'medical_queue_template');
    await db.collection('queue_items').updateOne(
      { itemId },
      {
        $set: {
          itemId,
          entityType,
          entityId,
          groupId,
          payload,
          status: 'accepted',
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );
  }

  return {
    ok: true,
    itemId,
    status: 'accepted',
    groupId,
  };
};
