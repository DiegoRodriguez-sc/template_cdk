import {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { enqueueItem } from './services/enqueue-service';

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

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const method = event.requestContext.http.method;
    const path = event.requestContext.http.path;

    if (method === 'POST' && path.endsWith('/enqueue')) {
      const body = parseBody(event);
      const result = await enqueueItem(event, body);
      return jsonResponse(202, result);
    }

    return jsonResponse(404, { ok: false, error: 'Route not found' });
  } catch (error) {
    console.error('API error', error);
    return jsonResponse(500, {
      ok: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
