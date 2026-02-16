#!/bin/bash

echo "🚀 Iniciando Despliegue Local..."

if [ -f .env ]; then
  export $(cat .env | xargs)
fi

./scripts/build_local.sh

echo "☁️ Desplegando Stack..."
npx cdk deploy --require-approval never

echo "✅ Despliegue Completado."
