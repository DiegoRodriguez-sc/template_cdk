import { SQSEvent, SQSBatchResponse } from 'aws-lambda';
import { IntakeMessage, processRecord } from './services/processor-service';

// Handler del consumidor SQS FIFO.
// Mantiene respuesta parcial de fallos para reintento por mensaje.
export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const failures: { itemIdentifier: string }[] = [];

  for (const record of event.Records) {
    try {
      const body = JSON.parse(record.body) as IntakeMessage;
      await processRecord(body);
    } catch (error) {
      console.error('Processor error for record', record.messageId, error);
      failures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures: failures };
};
