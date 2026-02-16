import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as eventsources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as path from 'path';
import * as dotenv from 'dotenv';

dotenv.config();

export class MedicalQueueServiceStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const redisSecretName = process.env.REDIS_SECRET_NAME;
    const mongoSecretName = process.env.MONGO_SECRET_NAME;

    const redisSecret = redisSecretName
      ? secretsmanager.Secret.fromSecretNameV2(this, 'RedisSecret', redisSecretName)
      : undefined;
    const mongoSecret = mongoSecretName
      ? secretsmanager.Secret.fromSecretNameV2(this, 'MongoSecret', mongoSecretName)
      : undefined;

    const deadLetterQueue = new sqs.Queue(this, 'QueueDeadLetterFifo', {
      queueName: 'medical-queue-dlq.fifo',
      fifo: true,
      contentBasedDeduplication: true,
      retentionPeriod: cdk.Duration.days(14),
    });

    const intakeQueue = new sqs.Queue(this, 'IntakeFifoQueue', {
      queueName: 'medical-queue-intake.fifo',
      fifo: true,
      contentBasedDeduplication: false,
      visibilityTimeout: cdk.Duration.seconds(90),
      deadLetterQueue: {
        queue: deadLetterQueue,
        maxReceiveCount: 5,
      },
    });

    // Variables compartidas por todas las lambdas del template.
    // definciion variables 
    const commonEnvironment = {
      REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
      REDIS_SECRET_ARN: redisSecret?.secretArn || '',
      MONGO_URI: process.env.MONGO_URI || 'mongodb://localhost:27017/medical_queue_template',
      MONGO_SECRET_ARN: mongoSecret?.secretArn || '',
      REDIS_ORDER_ZSET: process.env.REDIS_ORDER_ZSET || 'queue:order',
      REDIS_ITEMS_HASH: process.env.REDIS_ITEMS_HASH || 'queue:items',
      REDIS_STREAM: process.env.REDIS_STREAM || 'queue:events',
      MONGO_DB_NAME: process.env.MONGO_DB_NAME || 'medical_queue_template',
    };

    // 1) Ingest API: entrada HTTP y pub en SQS FIFO.
    const apiHandler = new nodejs.NodejsFunction(this, 'QueueApiHandlerFn', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../lambda/ingest-api/index.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,//depende lo que usemos
      environment: {
        ...commonEnvironment,
        INTAKE_QUEUE_URL: intakeQueue.queueUrl,
      },
      bundling: {
        nodeModules: ['redis', 'mongodb'],
      },
    });

    // 2) Queue Admin: eje. remover del redis
    const queueAdminHandler = new nodejs.NodejsFunction(this, 'QueueAdminHandlerFn', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../lambda/queue-admin/index.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
      environment: {
        ...commonEnvironment,
      },
      bundling: {
        nodeModules: ['redis', 'mongodb'],
      },
    });

    // 3) Processor: consume FIFO y persiste en Redis + Mongo.
    const processorHandler = new nodejs.NodejsFunction(this, 'QueueProcessorFn', {
      runtime: lambda.Runtime.NODEJS_20_X,
      entry: path.join(__dirname, '../lambda/processor/index.ts'),
      handler: 'handler',
      timeout: cdk.Duration.seconds(60),
      memorySize: 512,
      environment: {
        ...commonEnvironment,
      },
      bundling: {
        nodeModules: ['redis', 'mongodb'],
      },
    });

    intakeQueue.grantSendMessages(apiHandler);
    intakeQueue.grantConsumeMessages(processorHandler);

    if (redisSecret) {
      redisSecret.grantRead(apiHandler);
      redisSecret.grantRead(queueAdminHandler);
      redisSecret.grantRead(processorHandler);
    }

    if (mongoSecret) {
      mongoSecret.grantRead(apiHandler);
      mongoSecret.grantRead(queueAdminHandler);
      mongoSecret.grantRead(processorHandler);
    }

    processorHandler.addEventSource(new eventsources.SqsEventSource(intakeQueue, {
      batchSize: 10,
      reportBatchItemFailures: true,
    }));

    const httpApi = new apigwv2.HttpApi(this, 'QueueHttpApi', {
      apiName: 'medical-queue-http-api',
      corsPreflight: {
        allowMethods: [
          apigwv2.CorsHttpMethod.GET,
          apigwv2.CorsHttpMethod.POST,
          apigwv2.CorsHttpMethod.OPTIONS,
        ],
        allowOrigins: ['*'],
        allowHeaders: ['content-type', 'x-idempotency-key'],
      },
    });

    const intakeIntegration = new integrations.HttpLambdaIntegration('QueueIntakeIntegration', apiHandler);
    const queueAdminIntegration = new integrations.HttpLambdaIntegration('QueueAdminIntegration', queueAdminHandler);

    httpApi.addRoutes({
      path: '/enqueue',
      methods: [apigwv2.HttpMethod.POST],
      integration: intakeIntegration,
    });

    // Endpoint de ejemplo para sacar un item de la cola Redis.
    httpApi.addRoutes({
      path: '/queue/remove',
      methods: [apigwv2.HttpMethod.POST],
      integration: queueAdminIntegration,
    });

    new cdk.CfnOutput(this, 'QueueApiUrl', {
      value: httpApi.apiEndpoint,
      description: 'HTTP API endpoint for queue ingestion and control',
    });

    new cdk.CfnOutput(this, 'IntakeQueueName', {
      value: intakeQueue.queueName,
      description: 'FIFO queue for ordered intake',
    });
  }
}
