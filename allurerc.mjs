import { defineConfig } from 'allure';

export default defineConfig({
  name: 'Conduit E2E',
  output: 'reports/allure-report',
  // Failures are grouped so a reader immediately sees "product bug" vs "test problem".
  categories: [
    {
      name: 'Known product bugs (see BUGS.md)',
      matchers: { statuses: ['failed'], labels: { tag: 'known-bug' } },
      groupBy: [{ label: 'bug' }],
      expand: true,
    },
    { name: 'New failures – investigate', matchers: { statuses: ['failed'] } },
    { name: 'Broken tests (setup / test code)', matchers: { statuses: ['broken'] } },
  ],
  plugins: {
    // Single self-contained index.html → opens straight from disk or as a CI artifact.
    awesome: { options: { singleFile: true, reportLanguage: 'en', groupBy: ['parentSuite', 'suite', 'subSuite'] } },
  },
});
