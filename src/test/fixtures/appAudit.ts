// Mock responses for POST /api/v1/keyword-density/app and /compare, shared by the Vitest and Playwright specs.
// Type-only imports, so Playwright can load this file without the "@/" path alias.
import type { AppAuditResponse, CompareResponse } from '@/types/appAudit';
import { APP_STORE_RESPONSE } from './keywordDensity';

export const AUDIT_APP_ID = '1234567890';
export const AUDIT_APP_URL = `https://apps.apple.com/us/app/habit-tracker/id${AUDIT_APP_ID}`;

export const AUDIT_RESPONSE: AppAuditResponse = {
  app: {
    store: 'appStore',
    appId: AUDIT_APP_ID,
    title: 'Habit Tracker: Goal Planner',
    developer: 'Example Apps',
    iconUrl: '',
    rating: 4.7,
    ratingCount: 1200,
    url: AUDIT_APP_URL,
    country: 'us',
    genre: 'Productivity',
  },
  fields: {
    title: 'Habit Tracker: Goal Planner',
    subtitle: 'Daily routine & streak builder',
    fullDescription: 'Build better habits with a simple habit tracker. Keep your streak, plan your routine and reach every goal.',
  },
  subtitleFound: true,
  analysis: APP_STORE_RESPONSE,
};

/** The same audit when the subtitle page could not be read and no keyword field was typed. */
export const AUDIT_NO_SUBTITLE_RESPONSE: AppAuditResponse = {
  ...AUDIT_RESPONSE,
  fields: { title: AUDIT_RESPONSE.fields.title, fullDescription: AUDIT_RESPONSE.fields.fullDescription },
  subtitleFound: false,
};

export const COMPARE_RESPONSE: CompareResponse = {
  keyword: 'habit tracker',
  store: 'appStore',
  country: 'us',
  language: 'en',
  competitors: [
    {
      rank: 1,
      app: { store: 'appStore', appId: '111', title: 'Streaks', developer: 'Crunchy', iconUrl: '', rating: 4.8, ratingCount: 9000, url: 'https://apps.apple.com/us/app/id111' },
      fields: { title: 'Streaks', subtitle: 'The habit tracker to-do list' },
      placement: [
        { field: 'title', label: 'App name', found: false },
        { field: 'subtitle', label: 'Subtitle', found: true },
      ],
      descriptionCount: 2,
      score: 64,
      subtitleFound: true,
    },
    {
      rank: 3,
      app: { store: 'appStore', appId: '333', title: 'Habit Tracker - Daily Goals', developer: 'Dev Co', iconUrl: '', rating: 4.5, ratingCount: 300, url: 'https://apps.apple.com/us/app/id333' },
      fields: { title: 'Habit Tracker - Daily Goals', subtitle: 'Routine planner and to-do list' },
      placement: [
        { field: 'title', label: 'App name', found: true },
        { field: 'subtitle', label: 'Subtitle', found: false },
      ],
      descriptionCount: 5,
      score: 88,
      subtitleFound: true,
    },
  ],
  skipped: 1,
  gaps: [
    { phrase: 'to-do list', words: 2, usedBy: 2, appIds: ['111', '333'] },
    { phrase: 'daily', words: 1, usedBy: 2, appIds: ['111', '333'] },
  ],
};
