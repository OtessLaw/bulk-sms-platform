const SystemSetting = require('../models/SystemSetting');

const DEFAULT_RATE_PER_UNIT = 0.04; // 0.04 GHS default fallback
let cachedRate = DEFAULT_RATE_PER_UNIT;
let lastCacheTime = 0;

const getRatePerUnit = async () => {
  const now = Date.now();
  if (now - lastCacheTime < 5000) {
    return cachedRate;
  }
  try {
    const setting = await SystemSetting.findOne({ key: 'SMS_UNIT_RATE' });
    if (setting && !isNaN(Number(setting.value)) && Number(setting.value) > 0) {
      cachedRate = Number(Number(setting.value).toFixed(4));
    } else {
      cachedRate = DEFAULT_RATE_PER_UNIT;
    }
  } catch (err) {
    cachedRate = DEFAULT_RATE_PER_UNIT;
  }
  lastCacheTime = now;
  return cachedRate;
};

const hasEmojiOrUnicode = (text) => {
  if (!text) return false;
  // Detect emojis, non-ASCII symbols, and special Unicode characters
  return /[^\x00-\x7F]/.test(text);
};

const calculateSmsUnits = (content) => {
  const charLength = content ? content.length : 0;
  if (charLength === 0) return 0;
  
  // If message contains emojis or Unicode, limit is 70 chars per unit.
  // Standard text without emojis has a 160 char limit per unit.
  const isUnicode = hasEmojiOrUnicode(content);
  const charsPerUnit = isUnicode ? 70 : 160;

  return Math.ceil(charLength / charsPerUnit);
};

module.exports = {
  RATE_PER_UNIT: DEFAULT_RATE_PER_UNIT,
  getRatePerUnit,
  hasEmojiOrUnicode,
  calculateSmsUnits,
};
