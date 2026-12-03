import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
    root: fileURLToPath(new URL('..', import.meta.url)),
    test: {
        environment: 'node',
        pool: 'threads',
        restoreMocks: true,
        env: { BCRYPT_ROUNDS: '4' },
        projects: [
            {
                extends: true,
                test: {
                    name: 'unit',
                    include: ['tests/unit/**/*.test.ts'],
                },
            },
            {
                extends: true,
                test: {
                    name: 'integration',
                    include: ['tests/integration/**/*.test.ts'],
                    globalSetup: ['tests/globalSetup.ts'],
                    fileParallelism: false,
                },
            },
        ],
    },
});
