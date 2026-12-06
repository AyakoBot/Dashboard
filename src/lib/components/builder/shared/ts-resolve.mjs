// Lets Node run the *.check.ts files: resolves the repo's "./x.js" import style to "./x.ts".
// Usage: node --import ./src/lib/components/builder/shared/ts-resolve.mjs <file>.check.ts
import { registerHooks } from 'node:module';

registerHooks({
 resolve(specifier, context, next) {
  try {
   return next(specifier, context);
  } catch (e) {
   if (!specifier.startsWith('.') || !specifier.endsWith('.js')) throw e;
   return next(`${specifier.slice(0, -3)}.ts`, context);
  }
 }
});
