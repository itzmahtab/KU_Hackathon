import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end smoke tests.
 *
 * They prove the built game boots, reaches a level, survives input, completes
 * a level, unlocks the next one, and starts it — all without a runtime error.
 *
 *   npx playwright install chromium
 *   npm run test:e2e
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  // The story intro plays the first time; Esc skips it.
  if ((await activeScenes(page)).includes('Intro')) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');
}

async function teleportToGoal(page: Page): Promise<void> {
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });
}

test('boots, starts 1-1, and survives movement input', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowRight');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('completing 1-1 unlocks 1-2 and Enter starts the next level', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  // The Cipher Gate stays locked until every Data Ring is collected.
  await teleportToGoal(page);
  await page.waitForTimeout(600);
  expect(await activeScenes(page)).toContain('Game');

  // Fly through each ring (teleporting, to keep the test short and stable),
  // then onto the now-open gate.
  const ringSpots = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    return (scene.levelDef.objects as Array<{ type: string; x: number; y: number }>)
      .filter((o) => o.type === 'ring')
      .map((o) => scene.level.tileToWorld(o.x, o.y));
  });
  for (const spot of ringSpots) {
    await page.evaluate(({ x, y }) => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      game.scene.getScene('Game').player.body.reset(x, y);
    }, spot);
    await page.waitForTimeout(250);
  }
  await teleportToGoal(page);

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('G on Level Select builds a generated sector offline and it can be beaten', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToTitle(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  if ((await activeScenes(page)).includes('Intro')) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }

  // The production build has no AI endpoint: the seeded offline plan is used.
  await page.keyboard.press('g');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && String(scene?.levelDef?.id).startsWith('sector-');
    },
    null,
    { timeout: 8000 },
  );
  const hint = await page.evaluate(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('Game').levelDef.hint,
  );
  expect(hint).toContain('offline seed plan');

  const ringSpots = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    return (scene.levelDef.objects as Array<{ type: string; x: number; y: number }>)
      .filter((o) => o.type === 'ring')
      .map((o) => scene.level.tileToWorld(o.x, o.y));
  });
  for (const spot of ringSpots) {
    await page.evaluate(({ x, y }) => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      game.scene.getScene('Game').player.body.reset(x, y);
    }, spot);
    await page.waitForTimeout(250);
  }
  await teleportToGoal(page);
  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  // A side room never triggers the ending; Enter plays it again.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  expect(await activeScenes(page)).toContain('Game');
  expect(errors, errors.join('\n')).toEqual([]);
});
