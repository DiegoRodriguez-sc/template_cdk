export type QueueItem = {
  itemId: string;
  entityType: string;
  entityId: string;
  payload: unknown;
  groupId: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type QueueActionResult = {
  ok: boolean;
  statusCode: number;
  payload: Record<string, unknown>;
};
