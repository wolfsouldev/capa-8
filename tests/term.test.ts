import { describe, it, expect } from 'vitest';
import { netOf, bcastOf } from '../src/engine/term/net';

describe('utilidades IPv4', () => {
  it('red y broadcast', () => {
    expect(netOf('192.168.10.23', 24)).toBe('192.168.10.0');
    expect(bcastOf('192.168.10.23', 24)).toBe('192.168.10.255');
    expect(netOf('10.1.2.3', 8)).toBe('10.0.0.0');
  });
});
