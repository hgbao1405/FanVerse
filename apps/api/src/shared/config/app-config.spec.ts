import { describe, expect, it } from '@jest/globals';
import { parseSettings } from './settings';

describe('parseSettings', () => {
  it('parses valid local configuration', () => {
    expect(
      parseSettings({
        NODE_ENV: 'test',
        API_PORT: '3100',
        WEB_ORIGIN: 'http://localhost:5173',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/?replicaSet=rs0',
        MONGODB_DB: 'fanverse_test',
      }),
    ).toMatchObject({
      environment: 'test',
      port: 3100,
      mongoDatabase: 'fanverse_test',
      webOrigins: ['http://localhost:5173'],
    });
  });

  it('rejects a database name outside the expected safe format', () => {
    expect(() =>
      parseSettings({
        MONGODB_URI: 'mongodb://127.0.0.1:27017',
        MONGODB_DB: '../production',
      }),
    ).toThrow('MONGODB_DB');
  });
});
