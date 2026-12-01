// Copy for the keyword density tool: per-field hints and the "Try an example" sample listings.
// The sample app is made up; it is not a real store listing.
import type { AppStoreFieldKey, FieldKey, PlayFieldKey, Store } from '@/types/keywordDensity';

export const FIELD_HINTS: Readonly<Record<Store, Partial<Record<FieldKey, string>>>> = {
  play: {
    title: "Google Play's strongest ranking signal. Put your main keyword here.",
    shortDescription: 'Indexed for search and shown at the top of your listing.',
    fullDescription: 'Indexed by Google Play. Use your main keywords naturally, a few times each.',
  },
  appStore: {
    title: "Apple's strongest ranking signal.",
    subtitle: 'Indexed for search. Avoid repeating words from the app name.',
    keywordField: 'Hidden from users. Separate keywords with commas, without spaces.',
    promotionalText: 'Apple does not index this field for search. Use it to convert visitors.',
    fullDescription: 'Apple does not index the description for search. Write it for people.',
  },
};

export const NOT_INDEXED_LABEL = 'Not indexed by Apple';

/** Asked before "Try an example" overwrites what the user typed. */
export const REPLACE_WITH_EXAMPLE_PROMPT = 'Replace your text and target keywords with the example?';

export interface FieldsExample<K extends FieldKey> {
  fields: Record<K, string>;
  targetKeywords: string[];
}

export interface PasteExample {
  text: string;
  targetKeywords: string[];
}

const PLAY_DESCRIPTION = `Habit Tracker helps you build good habits and break bad ones, one day at a time. Plan your morning routine, set daily goals and see your progress on a clear calendar.

Why people love this habit tracker:
- Daily planner with reminders that fit your schedule
- Streaks and charts that keep you motivated
- Track any habit: water, workouts, reading, meditation or sleep
- Home screen widgets and dark mode

Start small. Pick one habit, check it off every day and watch your streak grow. The habit tracker shows which days you missed and which habits stick, so you can adjust your routine instead of giving up.

Your data stays on your device. No account is needed to start tracking habits.`;

const APP_STORE_DESCRIPTION = `Build habits that last with a simple habit tracker for iPhone, iPad and Apple Watch.

Set a goal, pick a reminder time and check off each habit with one tap. Your streak grows every day you keep going, and weekly charts show which habits stick.

Features:
- Unlimited habits and goals
- Smart reminders and a daily routine planner
- Streaks, charts and a yearly calendar
- Widgets, dark mode and iCloud sync

Habit Tracker is free to start. Upgrade for themes, advanced stats and data export.`;

export const PLAY_EXAMPLE: FieldsExample<PlayFieldKey> = {
  fields: {
    title: 'Habit Tracker: Daily Planner',
    shortDescription: 'Build good habits, track daily goals and keep your streak with smart reminders.',
    fullDescription: PLAY_DESCRIPTION,
  },
  targetKeywords: ['habit tracker', 'daily planner', 'morning routine'],
};

export const APP_STORE_EXAMPLE: FieldsExample<AppStoreFieldKey> = {
  fields: {
    title: 'Habit Tracker: Daily Goals',
    subtitle: 'Routine planner and streaks',
    keywordField: 'habit,routine,goal,streak,planner,reminder,self care,productivity,journal,water,mood',
    promotionalText: 'New: weekly reviews show which habits stick. Start a 7-day streak challenge today.',
    fullDescription: APP_STORE_DESCRIPTION,
  },
  targetKeywords: ['habit tracker', 'routine', 'streak'],
};

export const PASTE_EXAMPLE: PasteExample = {
  text: `How to build a morning routine that sticks

A good morning routine starts the night before. Decide what you want to do first, lay out what you need and go to bed on time.

Start with one small habit. Drink a glass of water, stretch for five minutes or write three lines in a journal. When the habit feels easy, add the next one.

Track your progress. A simple habit tracker or a paper calendar shows your streak and keeps you honest. Missing one day is fine; missing two days is the start of a new habit.

Review your morning routine every week and keep only what helps you.`,
  targetKeywords: ['morning routine', 'habit tracker'],
};
