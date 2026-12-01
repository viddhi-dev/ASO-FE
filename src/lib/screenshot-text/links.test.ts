import { describe, expect, it } from 'vitest';
import { looksLikeUrl, parseAppInput } from './links';

describe('parseAppInput', () => {
  it.each([
    ['https://apps.apple.com/us/app/habit-garden/id1234567890', 'appStore', 'us'],
    ['https://apps.apple.com/gb/app/habit-garden/id1234567890?platform=iphone', 'appStore', 'gb'],
    ['https://apps.apple.com/app/id1234567890', 'appStore', null],
    ['apps.apple.com/de/app/x/id42', 'appStore', 'de'],
    ['https://itunes.apple.com/us/app/habit-garden/id1234567890?mt=8', 'appStore', 'us'],
    ['https://play.google.com/store/apps/details?id=com.example.habit', 'play', null],
    ['https://play.google.com/store/apps/details?id=com.example.habit&hl=en&gl=IN', 'play', 'in'],
  ] as const)('reads the store link %s', (input, store, country) => {
    expect(parseAppInput(input, store === 'play' ? 'appStore' : 'play')).toEqual({ kind: 'app', input, store, country, isLink: true });
  });

  it.each([
    'https://example.com/app/id123',
    'https://apps.apple.com/us/developer/example/id123',
    'https://play.google.com/store/apps/dev?id=123',
    'https://play.google.com/store/apps/details?id=not a package',
    'https://user@apps.apple.com/us/app/x/id1',
    'https://apps.apple.com:8443/us/app/x/id1',
    'ftp://apps.apple.com/us/app/x/id1',
    'habit/tracker',
  ])('refuses the link %s', (input) => {
    expect(parseAppInput(input, 'appStore')).toEqual({ kind: 'unsupportedLink' });
  });

  it('takes a numeric App Store ID (with or without "id") only with the App Store selected', () => {
    expect(parseAppInput('1234567890', 'appStore')).toMatchObject({ kind: 'app', store: 'appStore', isLink: false });
    expect(parseAppInput('id1234567890', 'appStore')).toMatchObject({ kind: 'app', store: 'appStore' });
    expect(parseAppInput('1234567890', 'play')).toEqual({ kind: 'query', query: '1234567890' });
  });

  it('keeps short numbers and names as searches', () => {
    expect(parseAppInput('2048', 'appStore')).toEqual({ kind: 'query', query: '2048' });
    expect(parseAppInput('  habit tracker ', 'appStore')).toEqual({ kind: 'query', query: 'habit tracker' });
    expect(parseAppInput('Dr.Habit', 'play')).toEqual({ kind: 'query', query: 'Dr.Habit' });
    expect(parseAppInput('', 'play')).toEqual({ kind: 'query', query: '' });
  });

  it('takes a bundle ID on the App Store and a package name on Google Play', () => {
    expect(parseAppInput('com.example.habit-garden', 'appStore')).toMatchObject({ kind: 'app', store: 'appStore', isLink: false });
    expect(parseAppInput('com.example.habit_garden', 'play')).toMatchObject({ kind: 'app', store: 'play', isLink: false });
    expect(parseAppInput('com.example.habit-garden', 'play')).toEqual({ kind: 'query', query: 'com.example.habit-garden' });
  });

  it('treats anything with a path, query or scheme as a link, like the backend', () => {
    expect(looksLikeUrl('com.example.app')).toBe(false);
    expect(looksLikeUrl('example.com/x')).toBe(true);
    expect(looksLikeUrl('a?b')).toBe(true);
  });
});
