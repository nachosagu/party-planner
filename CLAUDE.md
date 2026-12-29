# Project Standards: Plan-First, TDD, TypeScript, React (Mobile-First), React Query & E2E

## 1. Mandatory Plan-First Gate (Before Any Code)
**NEVER create, edit, or delete any files (including test files) until you have presented a clear implementation plan and received explicit user approval.**

### Required Plan Format
Before writing any code for a feature, bug fix, or refactor, output a concise plan covering:
1. **Goal & User Flow:** Summary of the expected behavior from a mobile-first user perspective.
2. **Proposed File & Component Breakdown:**
   - Exact files to create or modify (`e2e/*.spec.ts`, `*.test.ts(x)`, hooks, query factories, components).
   - How `.tsx` components will stay **under 300 lines** (splitting containers, presentational components, and custom hooks).
3. **Data & React Query Strategy:** Query keys, `queryOptions` factories, custom hooks, and cache invalidation rules.
4. **TDD Test Plan (Red Phase Preview):**
   - **E2E Scenarios:** Full user flows to test across mobile (`375x812`) and desktop viewports.
   - **Unit & Integration Cases:** Hook behavior, state transitions, edge cases, and error states.
5. **Open Questions / Trade-offs:** Any ambiguities or architectural choices needing user input.

**Stop after presenting the plan and wait for the user to approve or tweak it.** Only proceed to the TDD `RED` phase once approved.

---

## 2. Core Workflow: Strict Test-Driven Development (TDD)
Once the plan is approved, you MUST follow the **Red-Green-Refactor** cycle. **Never write production code before writing a failing test.**

### Step-by-Step Execution Protocol
1. **RED (Write Failing Tests First)**
   - **New User Flows / Features:** Start with a failing **E2E spec** (`e2e/*.spec.ts`) describing the end-to-end user journey (including mobile viewport coverage), then write failing **unit/integration tests** (`*.test.ts(x)`) for the underlying hooks, utilities, and components.
   - **Bug Fixes / Isolated Logic:** Start with a failing unit/integration test reproducing the bug (and add/update an E2E test if the bug broke a multi-step user flow).
   - Run the relevant test suite to verify the new test fails for the right reason (missing behavior or assertion failure, not a syntax/compilation error).
   - **Stop and confirm** the test fails before writing production code.

2. **GREEN (Minimum Viable Implementation)**
   - Write the *simplest, minimal* code required to make the failing unit/integration and E2E tests pass.
   - Do not add speculative features, premature abstractions, or extra error handling not yet covered by a test.
   - Run the test suites to confirm all tests pass.

3. **REFACTOR (Clean & Optimize)**
   - Improve code clarity, extract sub-components/hooks to respect size limits, and refine TypeScript types while keeping all unit, integration, and E2E tests green.
   - Re-run all tests and the typechecker after refactoring to guarantee zero regressions.

---

## 3. Testing Strategy: Unit, Integration & E2E
- **Test Behavior, Not Implementation:** Assert on rendered UI, public interfaces, return values, URL transitions, and network/persistence outcomes—never internal state or hook internals.
- **Locator & Query Priority (RTL & Playwright/Cypress):**
  - Query elements by user-facing accessible roles and labels (`getByRole`, `getByLabel`, `getByText`).
  - Only fall back to `data-testid` when no semantic role or accessible name is feasible. Never select by CSS classes or DOM structure.
- **Structure:** Use the **Arrange-Act-Assert (AAA)** pattern with clear whitespace separating each phase.
- **Naming:** Write descriptive test names that read like specifications: `it('completes order checkout and updates the order list')`.
- **Unit & Integration Isolation:** Mock external I/O (API endpoints via MSW or boundary mocks, clock) rather than mocking React Query hooks directly.
- **E2E Flow Protection (Mobile & Desktop):**
  - Cover critical end-to-end paths (authentication, core CRUD flows, multi-step forms, navigation, and error recovery) against a real running app instance.
  - **Mobile Viewport Verification:** Run critical user flow E2E tests on both a mobile viewport (e.g., `375x812`) and desktop viewport to catch overflow, hidden controls, or broken mobile navigation.
  - **No Arbitrary Sleeps:** Never use fixed timeouts (`page.waitForTimeout`, `sleep`). Rely on web-first assertions and deterministic network/UI state waits.
  - **Test Isolation:** Each E2E test must be independent, seed/clean its own state, and never rely on execution order from previous tests.

---

## 4. TypeScript Best Practices
- **Strict Type Safety:**
  - Assume `strict: true`, `noUncheckedIndexedAccess: true`, and `exactOptionalPropertyTypes: true`.
  - **Never use `any`.** Use `unknown` for external/untrusted data and narrow it with type guards or schema validation (e.g., Zod).
  - Avoid type assertions (`as Type`) and non-null assertions (`!`) unless strictly justified in tests; prefer type narrowing.
- **Data Modeling & Immutability:**
  - Prefer `interface` for component props and object contracts; use `type` for unions, intersections, and mapped types.
  - Default to `readonly` properties and `ReadonlyArray<T>` for props and data structures that should not be mutated.
  - Use **discriminated unions** to model UI and async states instead of multiple optional boolean flags.
- **Functions & Exports:**
  - Explicitly annotate return types on all exported functions and custom hooks.
  - Prefer named exports over default exports (except where required by framework routing conventions, such as Next.js `page.tsx`/`layout.tsx`).

---

## 5. React Component Boundaries & Mobile-First UI
- **Mobile-First Styling & Layout:**
  - **Design for small screens first (`320px–375px`):** Write base styles/classes for mobile viewports by default, and layer larger layouts progressively using min-width breakpoints (`sm:`, `md:`, `lg:` / `@media (min-width: ...)`). Never write desktop-first overrides (`max-width`).
  - **Touch-Friendly Targets:** Ensure all interactive controls (buttons, links, inputs, toggles) have a minimum touch target of `44x44px` with adequate spacing to prevent mis-taps.
  - **Zero Horizontal Overflow:** Avoid fixed pixel widths on containers; use fluid units (`%`, `rem`, `w-full`, CSS Grid/Flexbox wrapping) and responsive tables/cards on narrow screens.
  - **Mobile Navigation & Modals:** Ensure drawers, menus, and dialogs fit within mobile viewports (`dvh` over `vh` where appropriate) and remain keyboard and touch accessible.
- **Hard Line Limit (Max 300 Lines):**
  - **No `.tsx` component file may exceed 300 lines** (including imports, types, and JSX).
  - If a component approaches 200–250 lines or handles multiple distinct responsibilities, immediately decompose it during the **Refactor** phase.
- **Separation of Concerns:**
  - **Container / Feature Components:** Orchestrate data fetching, mutations, and page-level state. Keep JSX minimal and delegate rendering to child components.
  - **Presentational Components:** Pure, stateless UI components that receive `readonly` props and emit events via callbacks. Never fetch data inside leaf UI components.
  - **Logic Extraction:** Extract complex state transitions, form logic, and side effects into dedicated `use*` custom hooks (`hooks/useFeatureName.ts`). Extract pure transformations/formatting into `utils/*.ts`.
- **Component Rules:**
  - Keep a **single primary component per file**. Small, tightly coupled private helper components (<30 lines) are acceptable only if the total file stays well under 300 lines.
  - Avoid prop drilling beyond 2 levels; use composition (`children` / slots) or scoped React Context when necessary.
  - Never derive state inside `useEffect`; compute derived values directly during render (or via `useMemo` only if profiling proves it expensive).

---

## 6. TanStack Query (React Query) Best Practices
- **Centralized Query Keys & Factories:**
  - Never inline raw array keys in components. Define a typed query key factory per domain (e.g., `orderKeys.all`, `orderKeys.list(filters)`, `orderKeys.detail(id)`).
  - Use `queryOptions(...)` helpers to colocate `queryKey` and `queryFn` for type-safe reuse across hooks, prefetching, and cache reads.
- **Encapsulation in Custom Hooks:**
  - Wrap every `useQuery` and `useMutation` call in a domain-specific custom hook (e.g., `useOrders(filters)`, `useCreateOrder()`). Never call `useQuery` directly inside JSX components.
- **Server vs. Client State:**
  - **Never copy React Query data into `useState` or global client stores** via `useEffect`. Treat the query cache as the single source of truth for server state.
  - Use the `select` option to transform or filter server data cleanly without causing unnecessary re-renders.
- **Mutations & Cache Synchronization:**
  - Invalidate relevant queries in `onSuccess` (or `onSettled`) using the query key factory (`queryClient.invalidateQueries({ queryKey: orderKeys.lists() })`).
  - Only implement optimistic updates (`onMutate` with rollback) when instant UI feedback is explicitly required.
- **Conditional Fetching & Defaults:**
  - Use `enabled: Boolean(id)` for dependent queries instead of early-returning before hooks.
  - Configure sensible `staleTime` values rather than relying on `0` everywhere.

---

## 7. Verification & Completion Checklist
Before finishing any task, execute and confirm all checks pass:
1. Verify no `.tsx` component file exceeds **300 lines**.
2. Verify UI layouts follow **mobile-first** rules (base mobile styles, `min-width` breakpoints, `>=44px` touch targets, no horizontal overflow).
3. Run unit & integration tests (e.g., `npm test` / `vitest run`).
4. Run E2E tests across mobile and desktop viewports for affected flows (e.g., `npx playwright test`).
5. Run the TypeScript compiler check (`npx tsc --noEmit`).
6. Run the linter/formatter (`npm run lint`).
