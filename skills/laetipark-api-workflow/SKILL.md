---
name: laetipark-api-workflow
description: Use when working in the LaetiPark API repository for NestJS/TypeScript API changes, TypeORM/MySQL migrations, chat or llama-server integration, environment configuration, deployment notes, PM2 operation, or validation with tests and builds.
---

# LaetiPark API Workflow

## Communication

- Answer users and provide work updates in Korean by default.
- Preserve original spelling for code, commands, logs, file paths, identifiers, and API field names.

## Project Context

- Treat this repository as a NestJS 11, TypeScript, TypeORM, and MySQL API server.
- Use existing local patterns before introducing new abstractions.
- Keep runtime configuration aligned across `.env.example` and `src/config/app-config.validation.ts`.
- Keep TypeORM `synchronize: false`; make DB schema changes through migrations.

## Development Workflow

- Inspect the relevant module before editing. For `chat` changes, review the controller, service, DTOs, entities, and specs under `src/chat`.
- When changing env-driven behavior, update validation defaults and required keys intentionally.
- When changing public API behavior, verify request DTO validation, response shape, and README examples when affected.
- For DB changes, add or update TypeORM migrations under `src/database/migrations` and check CLI datasource assumptions in `src/database/data-source.ts`.

## Validation

- Run `npm test` and `npm run build` after normal code changes.
- If tests or builds cannot run because required services or env values are missing, report the blocker and the closest validation completed.
- For migration-sensitive changes, build before running migration commands because the datasource loads compiled migration paths.

## Operations

- For deployment or runtime work, consult `docs/deploy.md` and `ecosystem.config.cjs`.
- Preserve the deployment flow around `npm run migration:run`, `npm run pm2:start`, PM2 logs, and `/health` checks.
- For llama-server connectivity, confirm `LLAMA_BASE_URL`, `LLAMA_MODEL`, timeout settings, and `/v1/models` reachability from the API host.
