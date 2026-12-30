import { defineConfig } from '@playwright/test';

/**
 * End-to-end run of this UI against the live Spring API, loaded with the legacy regression seed data
 * (spring repo: seed.RegressionSeed, a translation of the legacy seed program).
 *
 * Both servers are started fresh for every run, so the seeded counts hold (the database is in memory),
 * and on their own ports (API 8081, UI 4300), so nothing clashes with dev servers on 8080/4200.
 * Needs: Node 24 and mvn on PATH, JAVA_HOME set to a JDK 21, the spring repo checked out next to this
 * one, and Microsoft Edge, used as installed (no browser download).
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4300', channel: 'msedge', headless: true, trace: 'retain-on-failure' },
  webServer: [
    {
      command:
        'mvn -q -f ../master-antique-repair-spring/api/pom.xml spring-boot:test-run ' +
        '-Dspring-boot.run.profiles=test-identity,seed -Dspring-boot.run.arguments=--server.port=8081',
      // Answers 401 (deny by default) once Tomcat is up; the tests then wait for the seed to finish.
      url: 'http://localhost:8081/actuator/health',
      reuseExistingServer: false,
      timeout: 240_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: 'npx ng serve --port 4300 --proxy-config e2e/proxy.e2e.json',
      url: 'http://localhost:4300',
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
