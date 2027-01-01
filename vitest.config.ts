import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] }, resolve: { alias: { 'virtual:pwa-register/react': '/tests/pwa-stub.ts' } } });
