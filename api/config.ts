import dotenv from 'dotenv'
import path from 'path'
import type { LLMProvider } from './types.js'

dotenv.config()

const PROVIDER_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/',
  deepseek: 'https://api.deepseek.com/v1',
  ollama: 'http://localhost:11434/v1',
}

function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`)
  }
  return value
}

function getEnvNumber(key: string, defaultValue: number): number {
  const value = process.env[key]
  return value ? parseInt(value, 10) : defaultValue
}

const provider = getEnv('LLM_PROVIDER', 'openai') as LLMProvider

export const config = {
  port: getEnvNumber('PORT', 3001),
  llm: {
    provider,
    apiKey: getEnv('LLM_API_KEY', 'sk-placeholder'),
    baseUrl: getEnv('LLM_API_BASE_URL', PROVIDER_BASE_URLS[provider] || PROVIDER_BASE_URLS.openai),
    model: getEnv('LLM_MODEL', provider === 'anthropic' ? 'claude-sonnet-4-20250514' : 'gpt-4o'),
    batchSize: getEnvNumber('LLM_BATCH_SIZE', 15),
    maxTokens: getEnvNumber('LLM_MAX_TOKENS', 16384),
    timeout: getEnvNumber('LLM_TIMEOUT', 120000),
  },
  upload: {
    dir: path.resolve(getEnv('UPLOAD_DIR', 'api/uploads')),
    maxFileSize: getEnvNumber('MAX_FILE_SIZE', 2147483648),
  },
  frames: {
    dir: path.resolve(getEnv('FRAMES_DIR', 'api/frames')),
    interval: getEnvNumber('FRAME_INTERVAL', 0),
    maxFrames: getEnvNumber('MAX_FRAMES', 120),
    width: getEnvNumber('FRAME_WIDTH', 720),
    quality: getEnvNumber('FRAME_QUALITY', 80),
  },
  db: {
    path: path.resolve(getEnv('DB_PATH', 'api/data/video_timeline.db')),
  },
}
