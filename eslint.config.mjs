import { defineConfig, globalIgnores } from 'eslint/config';
import next from 'eslint-config-next/core-web-vitals';
export default defineConfig([...next, { rules: { 'react-hooks/set-state-in-effect': 'off' } }, globalIgnores(['.next/**','public/engine/**','next-env.d.ts'])]);
