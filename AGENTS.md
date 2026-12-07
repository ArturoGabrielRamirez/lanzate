# AGENTS.md

This file contains guidelines and commands for agentic coding agents working in this repository.

## Project Overview

This is a Next.js 16 application with TypeScript, using:
- **Runtime**: Bun (package manager and runtime)
- **Framework**: Next.js 16 with App Router
- **Database**: PostgreSQL (Supabase) with Prisma ORM
- **Authentication**: Supabase Auth
- **Styling**: Tailwind CSS v4
- **UI Components**: Radix UI primitives with Shadcn built-in and custom components
- **Forms**: React Hook Form with Yup validation
- **Testing**: Bun test with Testing Library
- **Internationalization**: next-intl

## Build/Test/Lint Commands

```bash
# Development
bun dev                    # Start development server with Turbopack

# Build & Production
bun build                 # Build for production
bun start                  # Start production server

# Code Quality
bun lint                   # Run ESLint
bun typecheck              # Run TypeScript type checking (if available)

# Testing
bun run test               # Run all unit tests, one process per file (never touches a database)
bun run test billing       # Only the files whose path contains "billing"
bun test path/to/test.test.ts    # Run a single test file
bun run test:db            # Run the database tests (*.dbtest.ts); needs TEST_DATABASE_URL, see agent-os/test-database.md
```

## Project Structure

```
lanzate/
├── app/                    # Next.js App Router pages
│   └── [locale]/          # Internationalized routes
├── features/              # Feature-based organization
│   ├── auth/              # Authentication feature
│   ├── billing/           # Billing & subscriptions
│   ├── stores/            # Store management
│   ├── global/            # Shared components & utilities
│   └── ...
├── lib/                   # External library configurations
├── __tests__/             # Test files (mirroring features structure)
├── messages/              # Internationalization messages
├── prisma/                # Database schema & migrations
└── public/                # Static assets
```

## Code Style Guidelines

### Import Organization

Follow the ESLint import/order configuration:

1. **Node built-ins** (fs, path, etc.)
2. **External packages** (npm packages)
3. **Internal aliases** (@//*)
4. **Relative imports** (parent, sibling, index) - **AVOID THESE**
5. **Object imports**
6. **Type imports**

**IMPORTANT**: Always use `@/` aliases instead of relative imports. This is enforced by ESLint.

```typescript
// ✅ Good
import { Button } from '@/features/global/components';
import { getUserData } from '@/features/auth/data';
import type { User } from '@/features/auth/types';

// ❌ Bad - relative imports
import { Button } from '../../../global/components';
import { getUserData } from '../data';
```

### TypeScript & Types

- **Strict mode enabled**: All TypeScript strict rules apply
- **Type inference preferred**: Use `infer` types from Yup schemas
- **Generic components**: Use proper generic constraints
- **Server/Client separation**: Mark client components with `"use client"`

```typescript
// ✅ Good - Server action with proper typing
export async function handleSignupAction(
  data: SignupData
): Promise<ServerResponse<User>> {
  // Implementation
}

// ✅ Good - Generic component
interface DataTableProps<T> {
  data: T[];
  columns: ColumnConfig<T>[];
}

// ✅ Good - Client component
"use client";

export function InteractiveComponent() {
  // Client-side logic
}
```

### Component Patterns

- **Feature-based organization**: Group related components, actions, data, types
- **Index files**: Use index.ts for clean exports
- **Component composition**: Prefer composition over inheritance
- **Props interface**: Always define props interfaces

```typescript
// features/auth/components/login-form.tsx
interface LoginFormProps {
  onSubmit: (data: LoginData) => void;
  loading?: boolean;
}

export function LoginForm({ onSubmit, loading }: LoginFormProps) {
  // Implementation
}

// features/auth/components/index.ts
export { LoginForm } from './login-form';
export { SignupForm } from './signup-form';
```

### Server Actions & Service/Data Layer

- **Action wrapper**: Use `actionWrapper` for consistent error handling
- **Data functions**: Separate data access from actions
- **Service layer**: Business logic in services
- **Validation**: Yup schemas for all input validation

```typescript
// features/auth/actions/handleLogin.action.ts
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { validateCredentials } from '@/features/auth/services/validateCredentials.service';

export const handleLoginAction = actionWrapper(
  async (data: LoginData): Promise<ServerResponse<User>> => {
    const user = await validateCredentials(data);
    return { success: true, data: user };
  }
);

// features/auth/data/findUserByEmail.data.ts
export async function findUserByEmail(email: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { email } });
}
```

### Error Handling

- **Action wrapper**: All server actions use `actionWrapper` for consistent error responses
- **Validation errors**: Yup validation errors are automatically handled
- **Database errors**: Prisma errors are converted to user-friendly messages
- **Client errors**: Use try-catch with proper error states

```typescript
// ✅ Good - Using action wrapper
export const createUserAction = actionWrapper(
  async (userData: UserData): Promise<ServerResponse<User>> => {
    const user = await createUser(userData);
    return { success: true, data: user };
  }
);

// ✅ Good - Client-side error handling
const [error, setError] = useState<string | null>(null);

const handleSubmit = async (data: FormData) => {
  try {
    await createUserAction(data);
    setError(null);
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Unknown error');
  }
};
```

### Testing Guidelines

- **Test structure**: Mirror the features structure in `__tests__/`
- **Test-first approach**: Write tests before implementation
- **Integration tests**: Test complete flows when possible
- **Descriptive comments**: Explain what each test covers
- **Run the suite with `bun run test`, not `bun test`**: in one process `mock.module` is global, so a mock in one file leaks into the ones that run after it ("Export named 'x' not found"). `bun run test` gives every file its own process. Do not mock `next-intl`, `nuqs` or `@/i18n/navigation`; use `__tests__/helpers/render-with-intl.tsx`, and `__tests__/helpers/mock-barrel-exports.ts` when a test must mock a barrel (`index.ts`)
- **Database tests**: a test that creates or deletes real rows through `prisma` is named `*.dbtest.ts` (or `.dbtest.tsx`), so `bun test` does not discover it. `bun run test:db` runs them and refuses unless `TEST_DATABASE_URL` points at a throwaway database different from the one in `.env`. Never run a `*.dbtest.ts` file directly with `bun test` against the project's own database

```typescript
// __tests__/features/auth/actions.test.ts
/**
 * Server Actions Tests
 *
 * These tests verify that server actions work correctly by testing
 * the complete flow from validation through service layer to response.
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

describe('handleSignupAction', () => {
  it('should create user with valid data', async () => {
    // Test implementation
  });
});
```

### Database & Prisma

- **Schema location**: `prisma/schema.prisma`
- **Migrations**: Use Prisma migrate for schema changes
- **Client configuration**: Use `lib/prisma.ts` for client setup
- **Type safety**: Use generated types from Prisma

### Internationalization

- **Messages**: Store in `messages/[locale].json`
- **Usage**: Use `next-intl` for translations
- **Routing**: Internationalized routes via `[locale]` segment

### UI Components

- **Base components**: Radix UI primitives
- **Styling**: Tailwind CSS with custom components
- **Animation**: Framer Motion for animations
- **Icons**: Lucide React for icons

## Development Workflow

1. **Feature creation**: Create new feature directory under `features/`
2. **Test first**: Write tests in `__tests__/features/[feature]/`
3. **Implementation**: Build components, actions, data layer
4. **Type checking**: Ensure TypeScript compliance
5. **Linting**: Run `bun lint` to check code style
6. **Testing**: Run `bun test` to verify functionality

## Common Patterns

### File Naming
- **Components**: kebab-case (`login-form.tsx`)
- **Actions**: kebab-case with `.action.ts` suffix (`handle-login.action.ts`)
- **Data**: kebab-case with `.data.ts` suffix (`find-user.data.ts`)
- **Services**: kebab-case with `.service.ts` suffix (`validate-credentials.service.ts`)
- **Types**: kebab-case (`auth.types.ts`)
- **Schemas**: kebab-case (`.schema.ts` suffix)

### Export Patterns
```typescript
// index.ts - barrel exports
export { LoginForm } from './login-form';
export { SignupForm } from './signup-form';
export type { LoginFormData, SignupFormData } from './types';
```

### Environment Variables
- Use `.env` for local development
- Never commit secrets to the repository
- Use proper environment variable validation

## Performance Considerations

- **Dynamic imports**: Use for code splitting when appropriate
- **Image optimization**: Use Next.js Image component
- **Database queries**: Optimize Prisma queries with proper selects
- **Caching**: Implement appropriate caching strategies

## Security Best Practices

- **Input validation**: Always validate with Yup schemas
- **SQL injection**: Use Prisma parameterized queries
- **Authentication**: Use Supabase Auth properly
- **Environment variables**: Never expose secrets to client

## Dependencias congeladas: NO actualizar sin acordarlo (Arturo y Horacio)

**Prisma queda en la versión 7.2.0** (`prisma`, `@prisma/client`, `@prisma/adapter-pg` y `@prisma/nextjs-monorepo-workaround-plugin`). Salió una versión nueva que cambia comportamientos que el proyecto usa, y la actualización se decide entre Arturo y Horacio; hasta entonces **no se sube**.

- No correr `bun update`, `bun add prisma@latest`, `bun add @prisma/client@latest` ni `bunx prisma@latest ...`.
- No aceptar ni abrir PRs de Renovate, Dependabot o similares que toquen estos paquetes, ni cambiar sus versiones en `package.json` o `bun.lock`.
- Si un mensaje de la terminal sugiere actualizar Prisma (por ejemplo "npm i @prisma/client@latest"), **ignorarlo**.
- Los comandos de siempre siguen valiendo con la versión actual: `bunx prisma generate`, `bunx prisma migrate status` y `bunx prisma migrate deploy` (nunca `migrate dev` ni `migrate reset`, ver `agent-os/refactor-log.md`).
- Si una tarea parece necesitar una versión nueva de Prisma, **parar y avisar** en lugar de actualizar.

Cuando se decida actualizar, se hace en una rama propia, con la lista de cambios de esa versión revisada antes y la suite de tests corrida en un entorno sin la base real. Después se quita esta sección.

## UI: componentes globales y refactor en curso

Antes de escribir o cambiar interfaz, leé `agent-os/refactor-log.md`: tiene el catálogo "si necesitás X, usá Y" (botones, badges, chips, toggles, tablas, campos), el historial de qué se reemplazó y por qué, las excepciones y lo que viene. No hagas a mano un `<button>`, un badge o una fila de tabla si ya hay un componente global. **La tienda pública** (`features/storefront`, `app/[locale]/s/`) tiene sus propios componentes `Storefront*` en `features/storefront/components/ui/`: ahí se usan solo esos (nada de globales del admin ni de shadcn directo, ni elementos nativos), y el color apagado sale de `STOREFRONT_MUTED_TEXT_COLOR`. El catálogo "si necesitás X en la tienda, usá Y" está en el refactor-log y las comprobaciones con grep en la sección 8 de `agent-os/audits/storefront-ui-components.md`. Si mergeás una rama de refactor, sumá una fila al historial de ese archivo.

<!-- BEGIN:nextjs-agent-rules -->

## Cambios que tocan lo legal: anotarlos en `agent-os/legal/06`

Si un cambio de la app afecta lo que los textos legales dicen o deberían decir, agregá una fila al **Registro** de `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` (fecha, versión o rama, qué cambió, qué texto legal toca, estado «anotado»); si necesita explicación, sumá una sección numerada abajo y apuntala desde la fila. Va en el mismo PR del cambio o en uno de docs. Funciona como el historial de `agent-os/refactor-log.md`: ahí se consulta qué cambió y qué falta pasarle a la abogada. Cuenta como legal, por ejemplo:

- datos personales que se guardan o dejan de guardarse;
- cookies o almacenamiento del navegador;
- sesiones, cuentas y avisos de seguridad;
- emails que se envían;
- pagos, comisiones, devoluciones y arrepentimiento;
- proveedores externos y plazos de conservación.

Reglas:

- Si el cambio no toca nada de eso, no se anota nada.
- No editar `01` a `05` ni `provisional/` por cuenta propia: la abogada ya tiene esas versiones y se le pasa de una vez la lista de diferencias, no cada versión nueva.
- No publicar textos en `/es/legal` desde código ni desde agentes: se cargan a mano y cada publicación obliga a reaceptar.

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
