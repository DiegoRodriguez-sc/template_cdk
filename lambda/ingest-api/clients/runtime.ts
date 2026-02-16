import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from '@aws-sdk/client-secrets-manager';
import { MongoClient } from 'mongodb';

const secretsClient = new SecretsManagerClient({});

let mongoClient: MongoClient | null = null;
let mongoUrlCache: string | null = null;

const DEFAULT_MONGO_URI = 'mongodb://localhost:27017/medical_queue_template';

const getSecretString = async (secretArn: string): Promise<string> => {
  const output = await secretsClient.send(new GetSecretValueCommand({ SecretId: secretArn }));
  if (!output.SecretString) {
    throw new Error(`Secret ${secretArn} has no SecretString`);
  }
  return output.SecretString;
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

export const getMongoClient = async (): Promise<MongoClient | null> => {
  if (mongoClient) return mongoClient;
  const mongoUri = await resolveMongoUri();
  if (!mongoUri) return null;
  mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  return mongoClient;
};
