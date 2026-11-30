import { faker } from '@faker-js/faker';
import type { ArticleInput } from '../api/types';

/**
 * Test-data builders. Every call returns fresh, randomised data so tests never
 * collide when they run in parallel or across browsers, and every run exercises
 * slightly different input (length, words, tag combinations).
 *
 * Set FAKER_SEED to reproduce the exact data of a failed run.
 */
if (process.env.FAKER_SEED) faker.seed(Number(process.env.FAKER_SEED));

/** Short unique token added to titles/tags so data is traceable to the test run. */
export const uniqueId = () => `${Date.now().toString(36)}${faker.string.alphanumeric({ length: 4, casing: 'lower' })}`;

/** Tags are stored case-insensitively by the backend, so keep generated ones lowercase and unique. */
export const buildTag = () => `pw-${faker.word.noun({ length: { min: 3, max: 8 } }).toLowerCase()}-${faker.string.alphanumeric({ length: 4, casing: 'lower' })}`;

export function buildArticle(overrides: Partial<ArticleInput> = {}): ArticleInput {
  return {
    title: `PW ${faker.company.catchPhrase()} ${uniqueId()}`,
    description: faker.lorem.sentence({ min: 4, max: 10 }),
    body: faker.lorem.paragraphs({ min: 1, max: 3 }, '\n\n'),
    tagList: Array.from({ length: faker.number.int({ min: 1, max: 3 }) }, buildTag),
    ...overrides,
  };
}

export const buildBio = () => `QA bio ${uniqueId()}: ${faker.person.bio()}`;

/** Any absolute URL is accepted by the app; a stable placeholder image keeps the profile page tidy. */
export const buildImageUrl = () => `https://api.dicebear.com/9.x/identicon/svg?seed=${uniqueId()}`;
