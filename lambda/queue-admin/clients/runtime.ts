import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from '@aws-sdk/client-secrets-manager';
import { MongoClient } from 'mongodb';
import { createClient, RedisClientType } from 'redis';

const secretsClient = new SecretsManagerClient({});

let redisClient: RedisClientType | null = null;
let mongoClient: MongoClient | null = null;
let redisUrlCache: string | null = null;
let mongoUrlCache: string | null = null;

const DEFAULT_REDIS_URL = 'redis://localhost:6379';
const DEFAULT_MONGO_URI = 'mongodb://localhost:27017/medical_queue_template';

const getSecretString = async (secretArn: string): Promise<string> => {
  const output = await secretsClient.send(new GetSecretValueCommand({ SecretId: secretArn }));
  if (!output.SecretString) {
    throw new Error(`Secret ${secretArn} has no SecretString`);
  }
  return output.SecretString;
};

const resolveRedisUrl = async (): Promise<string> => {
  if (redisUrlCache) return redisUrlCache;
  if (process.env.REDIS_URL) {
    redisUrlCache = process.env.REDIS_URL;
    return redisUrlCache;
  }

  if (process.env.REDIS_SECRET_ARN) {
    const secretValue = await getSecretString(process.env.REDIS_SECRET_ARN);
    try {
      const parsed = JSON.parse(secretValue) as { REDIS_URL?: string; redisUrl?: string };
      redisUrlCache = parsed.REDIS_URL || parsed.redisUrl || secretValue;
      return redisUrlCache;
    } catch {
      redisUrlCache = secretValue;
      return redisUrlCache;
    }
  }

  redisUrlCache = DEFAULT_REDIS_URL;
  return redisUrlCache;
};

const resolveMongoUri = async (): Promise<string | null> => {
  if (mongoUrlCache) return mongoUrlCache;
  if (process.env.MONGO_URI) {
    mongoUrlCache = process.env.MONGO_URI;
    return mongoUrlCache;
  }

  if (process.env.MONGO_SECRET_ARN) {
    const secretValue = await getSecretString(process.env.MONGO_SECRET_ARN);
    try {
      const parsed = JSON.parse(secretValue) as { MONGO_URI?: string; mongoUri?: string; uri?: string };
      mongoUrlCache = parsed.MONGO_URI || parsed.mongoUri || parsed.uri || secretValue;
      return mongoUrlCache;
    } catch {
      mongoUrlCache = secretValue;
      return mongoUrlCache;
    }
  }

  mongoUrlCache = DEFAULT_MONGO_URI;
  return mongoUrlCache;
};

export const getRedisClient = async (): Promise<RedisClientType> => {
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }
  const url = await resolveRedisUrl();
  redisClient = createClient({ url });
  redisClient.on('error', (error) => console.error('Redis error', error));
  await redisClient.connect();
  return redisClient;
};

export const getMongoClient = async (): Promise<MongoClient | null> => {
  if (mongoClient) return mongoClient;
  const mongoUri = await resolveMongoUri();
  if (!mongoUri) return null;
  mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  return mongoClient;
};
