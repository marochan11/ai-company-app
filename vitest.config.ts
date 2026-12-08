import { defineConfig } from 'vitest/config';

// テストは画面と関係なく、プロジェクト直下から core とweb のテストを探す。
export default defineConfig({
  test: { include: ['core/test/**/*.test.ts', 'web/test/**/*.test.ts'] },
});
