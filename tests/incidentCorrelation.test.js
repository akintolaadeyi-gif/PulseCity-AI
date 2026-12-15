import test from 'node:test';
import assert from 'node:assert/strict';

import {
  distanceMetres,
  textSimilarity,
  findRelatedReports,
} from '../src/lib/incidentCorrelation.js';

const now = Date.parse('2026-12-15T12:00:00Z');

const primary = {
  id: 'synthetic-1',
  title: 'Blocked drainage causing flooding',
  description: 'Blocked drainage near buildings',
  category: 'drainage',
  city: 'Calabar',
  lat: 4.9757,
  lng: 8.3417,
  created_at: '2026-12-15T09:00:00Z',
  status: 'open',
};

const nearby = {
  ...primary,
  id: 'synthetic-2',
  title: 'Flooding near residential buildings',
  category: 'flood',
  lat: 4.9767,
};

const distant = {
  ...nearby,
  id: 'synthetic-3',
  lat: 5.1,
};

test('identical coordinates have zero distance', () => {
  assert.equal(distanceMetres(primary, primary), 0);
});

test('nearby coordinates are correctly measured', () => {
  assert.ok(distanceMetres(primary, nearby) < 150);
});

test('invalid coordinates are rejected', () => {
  assert.equal(
    distanceMetres(primary, { lat: null, lng: null }),
    Infinity
  );
});

test('identical text has similarity of one', () => {
  assert.equal(textSimilarity(primary, primary), 1);
});

test('related nearby incidents are suggested', () => {
  const results = findRelatedReports(
    primary,
    [nearby],
    { now }
  );

  assert.equal(results.length, 1);
  assert.equal(
    results[0].relationship,
    'related_concern'
  );
  assert.equal(results[0].requires_human_review, true);
});

test('distant incidents are excluded', () => {
  assert.equal(
    findRelatedReports(primary, [distant], { now }).length,
    0
  );
});

test('a report cannot match itself', () => {
  assert.equal(
    findRelatedReports(primary, [primary], { now }).length,
    0
  );
});

test('old incidents are excluded', () => {
  const old = {
    ...nearby,
    created_at: '2026-11-01T09:00:00Z',
  };

  assert.equal(
    findRelatedReports(primary, [old], { now }).length,
    0
  );
});

test('completed incidents are excluded', () => {
  const completed = {
    ...nearby,
    status: 'completed',
  };

  assert.equal(
    findRelatedReports(primary, [completed], { now }).length,
    0
  );
});

test('possible duplicates require human review', () => {
  const duplicate = {
    ...primary,
    id: 'synthetic-4',
    lat: 4.9758,
  };

  const result = findRelatedReports(
    primary,
    [duplicate],
    { now }
  );

  assert.equal(result.length, 1);
  assert.equal(
    result[0].relationship,
    'possible_duplicate'
  );
  assert.equal(result[0].requires_human_review, true);
});

test('reports in different cities are excluded', () => {
  const otherCity = {
    ...nearby,
    city: 'Ogoja',
  };

  assert.equal(
    findRelatedReports(primary, [otherCity], { now }).length,
    0
  );
});
