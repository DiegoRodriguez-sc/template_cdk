#!/bin/bash

echo "🚀 Iniciando Build Local..."

echo "📦 Instalando dependencias..."
pnpm install

echo "🔨 Compilando TypeScript..."
pnpm run build

echo "✅ Build Local Completado."
