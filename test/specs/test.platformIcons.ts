import { describe, expect, it } from 'vitest';
import { iconPlatform } from '../../src/lib/platformIcons';

const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36';
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';

describe('iconPlatform', () => {
  it('follows the native platform, whatever the user agent says', () => {
    expect(iconPlatform('ios', ANDROID_UA)).toBe('ios');
    expect(iconPlatform('android', IPHONE_UA)).toBe('android');
  });

  it('reads the user agent on the web', () => {
    expect(iconPlatform('web', ANDROID_UA)).toBe('android');
    expect(iconPlatform('web', IPHONE_UA)).toBe('ios');
    expect(iconPlatform('web', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('ios');
  });
});
