import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(() => {
    controller = new HealthController();
  });

  it('returns a healthy process status', () => {
    const result = controller.getHealth();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('digital-world-api');
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
  });
});
