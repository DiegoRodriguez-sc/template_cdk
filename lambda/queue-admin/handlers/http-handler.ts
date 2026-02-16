import {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { removeQueueItem } from '../services/queue-admin-service';

const jsonResponse = (
  statusCode: number,
  payload: Record<string, unknown>,
): APIGatewayProxyStructuredResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(payload),
});

const parseBody = (event: APIGatewayProxyEventV2): Record<string, unknown> => {
  if (!event.body) return {};
  try {
    return JSON.parse(event.body) as Record<string, unknown>;
  } catch {
    throw new Error('Invalid JSON body');
  }
};

export const handleQueueAdminRequest = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> => {
  const method = event.requestContext.http.method;
  const path = event.requestContext.http.path;

  if (method === 'POST' && path.endsWith('/queue/remove')) {
    const body = parseBody(event);
    const result = await removeQueueItem(String(body.itemId || ''));
    return jsonResponse(result.statusCode, result.payload);
  }

  return jsonResponse(404, { ok: false, error: 'Route not found' });
};
