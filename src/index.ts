import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import type { Plugin, ViteDevServer } from 'vite';

export interface EnvSyncOptions {
    /**
     * Path to the .env file (relative to project root)
     * @default '.env'
     */
    envPath?: string;

    /**
     * Path to the .env.example file (relative to project root)
     * @default '.env.example'
     */
    examplePath?: string;

    /**
     * Enable watching for .env file changes during dev
     * @default true
     */
    watch?: boolean;
}

/**
 * Parses a .env file and returns an array of key names (preserving order)
 */
function parseEnvKeys(content: string): string[] {
    const keys: string[] = [];
    const lines = content.split(/\r?\n/);

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;

        const match = trimmed.match(/^([^=]+)=/);
        if (match) {
            keys.push(match[1].trim());
        }
    }

    return keys;
}

/**
 * Syncs .env.example with .env keys (values are empty)
 * @returns true if the file was updated, false if no changes were needed
 */
export function syncEnvExample(options: EnvSyncOptions = {}): boolean {
    const {
        envPath = '.env',
        examplePath = '.env.example',
    } = options;

    const rootDir = process.cwd();
    const envFullPath = resolve(rootDir, envPath);
    const exampleFullPath = resolve(rootDir, examplePath);

    if (!existsSync(envFullPath)) {
        console.log('[vite-plugin-env-sync] No .env file found, skipping sync.');
        return false;
    }

    const envContent = readFileSync(envFullPath, 'utf-8');
    const keys = parseEnvKeys(envContent);

    const exampleContent = keys.map(key => `${key}=""`).join('\n') + '\n';

    const currentExample = existsSync(exampleFullPath)
        ? readFileSync(exampleFullPath, 'utf-8')
        : '';

    if (currentExample === exampleContent) {
        return false;
    }

    writeFileSync(exampleFullPath, exampleContent, 'utf-8');
    console.log('[vite-plugin-env-sync] .env.example synced with', keys.length, 'keys');
    return true;
}

/**
 * Vite plugin that automatically syncs .env keys to .env.example
 */
export function envSyncPlugin(options: EnvSyncOptions = {}): Plugin {
    const {
        envPath = '.env',
        examplePath = '.env.example',
        watch = true,
    } = options;

    return {
        name: 'vite-plugin-env-sync',

        configResolved() {
            // Run sync on startup
            syncEnvExample({ envPath, examplePath });
        },

        configureServer(server: ViteDevServer) {
            if (!watch) return;

            const envFullPath = resolve(process.cwd(), envPath);
            server.watcher.add(envFullPath);

            server.watcher.on('change', (file: string) => {
                if (file.endsWith(envPath)) {
                    syncEnvExample({ envPath, examplePath });
                }
            });
        }
    };
}

export default envSyncPlugin;
