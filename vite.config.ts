import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// GitHub Actions provides the repo name through the environment, otherwise the default applies.
const repository = process.env.GITHUB_REPOSITORY ?? 'markusbohne/chess-positions'
const repoName = repository.split('/')[1]

export default defineConfig({
  base: `/${repoName}/`,
  define: { __REPO_URL__: JSON.stringify(`https://github.com/${repository}`) },
  plugins: [vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'piece' } } })],
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
