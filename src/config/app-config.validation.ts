interface AppEnvironment {
  NODE_ENV?: string;
  PORT?: string;
  ALLOWED_ORIGINS?: string;
  LLAMA_BASE_URL?: string;
  LLAMA_MODEL?: string;
  LLAMA_SYSTEM_PROMPT?: string;
  LLAMA_TEMPERATURE?: string;
  LLAMA_TOP_P?: string;
  LLAMA_TOP_K?: string;
  LLAMA_MIN_P?: string;
  LLAMA_MAX_TOKENS?: string;
  LLAMA_FREQUENCY_PENALTY?: string;
  LLAMA_PRESENCE_PENALTY?: string;
  LLAMA_REPEAT_PENALTY?: string;
  LLAMA_ENABLE_THINKING?: string;
  LLAMA_REASONING_FORMAT?: string;
  LLAMA_API_KEY?: string;
  LLAMA_TIMEOUT_MS?: string;
  DB_HOST?: string;
  DB_PORT?: string;
  DB_USER?: string;
  DB_PASSWORD?: string;
  DB_NAME?: string;
}

const requiredKeys: Array<keyof AppEnvironment> = [
  'ALLOWED_ORIGINS',
  'LLAMA_BASE_URL',
  'LLAMA_MODEL',
  'DB_HOST',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME'
];

const parseBoolean = (value: string | undefined, fallback: boolean): boolean => {
  if (!value) {
    return fallback;
  }

  const normalizedValue = value.trim().toLowerCase();

  if (['true', '1', 'yes', 'on'].includes(normalizedValue)) {
    return true;
  }

  if (['false', '0', 'no', 'off'].includes(normalizedValue)) {
    return false;
  }

  return fallback;
};

export const appConfigValidation = (config: AppEnvironment) => {
  const missingKeys = requiredKeys.filter((key) => !config[key]);

  if (missingKeys.length > 0) {
    throw new Error(`Missing required environment variables: ${missingKeys.join(', ')}`);
  }

  return {
    ...config,
    NODE_ENV: config.NODE_ENV ?? 'development',
    PORT: Number.parseInt(config.PORT ?? '3000', 10),
    DB_PORT: Number.parseInt(config.DB_PORT ?? '3306', 10),
    LLAMA_TEMPERATURE: Number.parseFloat(config.LLAMA_TEMPERATURE ?? '0.7'),
    LLAMA_TOP_P: Number.parseFloat(config.LLAMA_TOP_P ?? '0.8'),
    LLAMA_TOP_K: Number.parseInt(config.LLAMA_TOP_K ?? '20', 10),
    LLAMA_MIN_P: Number.parseFloat(config.LLAMA_MIN_P ?? '0'),
    LLAMA_MAX_TOKENS: Number.parseInt(config.LLAMA_MAX_TOKENS ?? '256', 10),
    LLAMA_FREQUENCY_PENALTY: Number.parseFloat(config.LLAMA_FREQUENCY_PENALTY ?? '0'),
    LLAMA_PRESENCE_PENALTY: Number.parseFloat(config.LLAMA_PRESENCE_PENALTY ?? '1.5'),
    LLAMA_REPEAT_PENALTY: Number.parseFloat(config.LLAMA_REPEAT_PENALTY ?? '1'),
    LLAMA_ENABLE_THINKING: parseBoolean(config.LLAMA_ENABLE_THINKING, false),
    LLAMA_REASONING_FORMAT: config.LLAMA_REASONING_FORMAT?.trim() || 'deepseek',
    LLAMA_API_KEY: config.LLAMA_API_KEY?.trim() || undefined,
    LLAMA_TIMEOUT_MS: Number.parseInt(config.LLAMA_TIMEOUT_MS ?? '120000', 10)
  };
};
