#!/usr/bin/env node
import 'dotenv/config';
import * as cdk from 'aws-cdk-lib';
import { MedicalQueueServiceStack } from '../lib/medical-queue-service-stack';

const app = new cdk.App();

new MedicalQueueServiceStack(app, 'MedicalQueueServiceStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
});

app.synth();
