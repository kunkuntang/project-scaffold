import { config } from 'dotenv';
import { resolve } from 'node:path';

export function loadEnvironment() {
  const environment = process.env.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(environment)) {
    throw new Error('NODE_ENV must be development, test or production');
  }
  // Existing process variables win, followed by local overrides and environment defaults.
  config({
    path: [
      resolve(`.env.${environment}.local`),
      resolve(`.env.${environment}`),
      resolve('.env'),
    ],
    quiet: true,
  });
}
loadEnvironment();

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.includes('CHANGE_ME'))
    throw new Error(`Configure ${name} for this environment`);
  return value;
}
