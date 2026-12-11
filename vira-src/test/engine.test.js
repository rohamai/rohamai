import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCaptions, generateDm, generateStory, humanize, lintCaption, scorePractice, DRILLS, SAMPLE_PRODUCT, SAMPLE_SHOP } from '../src/lib/engine.js';

test('captions follow the writing rules', () => {
  const made = generateCaptions({ ...SAMPLE_PRODUCT, tone: 'صمیمی', goal: 'فروش', type: 'پست' }, SAMPLE_SHOP);
  assert.equal(made.variants.length, 3);
  for (const variant of made.variants) {
    assert.equal(variant.lint.hook, true);
    assert.equal(variant.lint.oneCta, true);
    assert.equal(variant.lint.noLink, true);
    assert.equal(variant.lint.hashtags, true);
    assert.ok(variant.caption.includes('کیف چرم روزمره'));
    assert.ok(variant.caption.includes('۸۹۰'));
    assert.equal(/^سلام|^#/.test(variant.hook), false);
  }
  assert.equal(made.variants[0].caption.includes('٪'), false);
});

test('discount goal does not invent a percent', () => {
  const made = generateCaptions({ ...SAMPLE_PRODUCT, goal: 'تخفیف' }, SAMPLE_SHOP);
  assert.match(made.variants[0].warning, /تخفیف/);
  assert.equal(made.variants[0].caption.includes('۲۰'), false);
});

test('dm quotes shipping only when the rule exists', () => {
  const known = generateDm({ text: 'ارسال چطوره؟' }, SAMPLE_SHOP, [SAMPLE_PRODUCT]);
  assert.equal(known.unknown, false);
  assert.match(known.variants[0].text, /پیشتاز/);
  const missing = generateDm({ text: 'ارسال چطوره؟' }, { tone: 'صمیمی', rules: {} }, [SAMPLE_PRODUCT]);
  assert.equal(missing.unknown, true);
  assert.match(missing.prompt, /نمی‌دانم/);
});

test('expensive objection acknowledges before the price', () => {
  const reply = generateDm({ text: 'گرونه' }, SAMPLE_SHOP, [SAMPLE_PRODUCT]);
  assert.match(reply.variants[0].text, /درست می‌گویی/);
  assert.match(reply.variants[1].text, /۸۹۰/);
});

test('story has five frames and a request sticker', () => {
  const story = generateStory(SAMPLE_PRODUCT, SAMPLE_SHOP);
  assert.equal(story.frames.length, 5);
  assert.notEqual(story.frames[3].sticker, 'ندارد');
  assert.equal(story.frames[0].sticker, 'ندارد');
});

test('humanize removes the long dash', () => {
  assert.equal(humanize('سلام — دنیا').includes('—'), false);
});

test('practice score is stable', () => {
  const answer = 'بندش تنظیم می‌شود؟ کیف چرم روزمره را برای همین گذاشتیم.';
  const a = scorePractice(DRILLS[0], answer);
  const b = scorePractice(DRILLS[0], answer);
  assert.equal(a.score, b.score);
  assert.ok(a.score >= 70);
  assert.equal(lintCaption(a.feedback[2]).length, true);
});
