import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'website', 'client', 'dist');
const LOCALES_DIR = path.join(ROOT_DIR, 'website', 'common', 'locales');
const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const OVERRIDES_FILE = path.join(__dirname, 'zh-overrides.json');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const APP_VERSION = 'habitica-lite-2.0.0';

const DEFAULT_USER_ID = '11111111-1111-4111-8111-111111111111';
const DEFAULT_API_TOKEN = '22222222-2222-4222-8222-222222222222';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

function makeUuid() {
  return crypto.randomUUID();
}

function toNextLevel(lvl) {
  if (lvl < 5) return 25 * lvl;
  if (lvl === 5) return 150;
  return Math.round(((lvl ** 2) * 0.25 + 10 * lvl + 139.75) / 10) * 10;
}

function setDeep(obj, dotPath, value) {
  const parts = dotPath.split('.');
  let current = obj;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const part = parts[i];
    if (current[part] === undefined || current[part] === null || typeof current[part] !== 'object') {
      current[part] = {};
    }
    current = current[part];
  }
  current[parts[parts.length - 1]] = value;
}

function loadLocaleBundle(langCode) {
  const contentFileNames = new Set([
    'achievements.json',
    'backgrounds.json',
    'content.json',
    'customizations.json',
    'gear.json',
    'questscontent.json',
    'pets.json',
    'spells.json',
  ]);

  const readDirStrings = (dir) => {
    const core = {};
    const content = {};
    if (!fs.existsSync(dir)) return { core, content };
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.json')) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
        if (contentFileNames.has(file.toLowerCase())) {
          Object.assign(content, parsed);
        } else {
          Object.assign(core, parsed);
        }
      } catch {
        // skip invalid locale json
      }
    }
    return { core, content };
  };

  const enData = readDirStrings(path.join(LOCALES_DIR, 'en'));
  const targetData = langCode === 'en'
    ? { core: {}, content: {} }
    : readDirStrings(path.join(LOCALES_DIR, langCode));

  const core = { ...enData.core };
  for (const [k, v] of Object.entries(targetData.core)) {
    if (v !== '') core[k] = v;
  }

  const content = { ...enData.content };
  for (const [k, v] of Object.entries(targetData.content)) {
    if (v !== '') content[k] = v;
  }

  if (langCode === 'zh' || langCode === 'zh_TW') {
    try {
      const overrides = JSON.parse(fs.readFileSync(OVERRIDES_FILE, 'utf8'));
      Object.assign(core, overrides);
      Object.assign(content, overrides);
    } catch {
      // ignore missing overrides
    }
  }

  const weekdays = langCode.startsWith('zh')
    ? ['日', '一', '二', '三', '四', '五', '六']
    : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  weekdays.forEach((dayLabel, idx) => {
    core[`weekdaysMin${idx}`] = dayLabel;
  });

  return { core, content };
}

const I18N_CACHE = {
  zh: loadLocaleBundle('zh'),
  en: loadLocaleBundle('en'),
};

const AVAILABLE_LANGUAGES = [
  { code: 'zh', name: '简体中文', momentLangCode: 'zh-cn' },
  { code: 'en', name: 'English', momentLangCode: 'en-gb' },
];

function buildCompressedAsset(rawBuffer, contentType) {
  const gzipped = zlib.gzipSync(rawBuffer, { level: 9 });
  const etag = `"${crypto.createHash('sha1').update(rawBuffer).digest('hex').slice(0, 16)}"`;
  return { raw: rawBuffer, gzip: gzipped, etag, contentType };
}

const I18N_HTTP_CACHE = Object.fromEntries(
  AVAILABLE_LANGUAGES.map((language) => {
    const bundle = I18N_CACHE[language.code] || I18N_CACHE.zh;
    const coreScript = `(function () {
      if (!window) return;
      window['habitica-i18n'] = ${JSON.stringify({
        availableLanguages: AVAILABLE_LANGUAGES,
        language,
        strings: bundle.core,
      })};
    })();`;
    const contentJson = JSON.stringify(bundle.content);
    return [
      language.code,
      {
        core: buildCompressedAsset(Buffer.from(coreScript, 'utf8'), 'application/javascript; charset=utf-8'),
        content: buildCompressedAsset(Buffer.from(contentJson, 'utf8'), 'application/json; charset=utf-8'),
      },
    ];
  }),
);

function createDefaultWishlist() {
  return [];
}

function createDefaultState() {
  const nowIso = new Date().toISOString();
  const tasks = [];

  const user = {
    _id: DEFAULT_USER_ID,
    id: DEFAULT_USER_ID,
    _v: 1,
    balance: 0,
    lastCron: nowIso,
    needsCron: false,
    loginIncentives: 0,
    invitesSent: 0,
    auth: {
      local: {
        username: 'home',
        lowerCaseUsername: 'home',
        email: 'home@local',
      },
      timestamps: {
        created: nowIso,
        loggedin: nowIso,
        updated: nowIso,
      },
    },
    profile: {
      name: '我的成长看板',
      blurb: '',
      imageUrl: '',
    },
    preferences: {
      language: 'zh',
      dayStart: 2,
      timezoneOffset: -480,
      timezoneOffsetAtLastCron: -480,
      dateFormat: 'yyyy/MM/dd',
      size: 'slim',
      hair: { color: 'brown', base: 1, bangs: 1, beard: 0, mustache: 0, flower: 0 },
      skin: 'f5a76e',
      shirt: 'blue',
      chair: 'none',
      background: 'violet',
      sound: 'off',
      costume: false,
      sleep: false,
      stickyHeader: true,
      disableClasses: true,
      newTaskEdit: false,
      dailyDueDefaultView: false,
      automaticAllocation: false,
      allocationMode: 'flat',
      displayInviteToPartyWhenPartyIs1: false,
      hideHeader: false,
      analyticsConsent: false,
      tasks: {
        activeFilter: { habit: 'all', daily: 'all', todo: 'remaining', reward: 'all' },
        confirmScoreNotes: false,
        mirrorGroupTasks: [],
      },
      emailNotifications: { unsubscribeFromAll: true },
      pushNotifications: { unsubscribeFromAll: true },
      suppressModals: {
        levelUp: false,
        hatchPet: true,
        raisePet: true,
        streak: false,
      },
      improvementOpts: {},
    },
    stats: {
      hp: 50,
      mp: 0,
      exp: 0,
      gp: 0,
      lvl: 1,
      class: 'warrior',
      points: 0,
      str: 0,
      con: 0,
      int: 0,
      per: 0,
      buffs: {
        str: 0,
        int: 0,
        per: 0,
        con: 0,
        stealth: 0,
        streaks: false,
        snowball: false,
        spookySparkles: false,
        shinySeed: false,
        seafoam: false,
      },
      training: { int: 0, per: 0, str: 0, con: 0 },
    },
    items: {
      gear: {
        equipped: {
          weapon: 'weapon_base_0',
          armor: 'armor_base_0',
          head: 'head_base_0',
          shield: 'shield_base_0',
          back: 'back_base_0',
          body: 'body_base_0',
          eyewear: 'eyewear_base_0',
          headAccessory: 'headAccessory_base_0',
        },
        costume: {
          weapon: 'weapon_base_0',
          armor: 'armor_base_0',
          head: 'head_base_0',
          shield: 'shield_base_0',
          back: 'back_base_0',
          body: 'body_base_0',
          eyewear: 'eyewear_base_0',
          headAccessory: 'headAccessory_base_0',
        },
        owned: {},
      },
      special: {
        snowball: 0,
        spookySparkles: 0,
        shinySeed: 0,
        seafoam: 0,
        valentine: 0,
        valentineReceived: [],
        nye: 0,
        nyeReceived: [],
        greeting: 0,
        greetingReceived: [],
        thankyou: 0,
        thankyouReceived: [],
        birthday: 0,
        birthdayReceived: [],
        congrats: 0,
        congratsReceived: [],
        getwell: 0,
        getwellReceived: [],
        goodluck: 0,
        goodluckReceived: [],
      },
      lastDrop: { date: nowIso, count: 0 },
      eggs: {},
      hatchingPotions: {},
      food: {},
      pets: {},
      mounts: {},
      quests: {},
      currentPet: '',
      currentMount: '',
    },
    flags: {
      showTour: false,
      dropsEnabled: false,
      itemsEnabled: false,
      newStuff: false,
      classSelected: true,
      rebirthEnabled: false,
      welcomed: true,
      armoireEnabled: false,
      armoireOpened: false,
      armoireEmpty: true,
      communityGuidelinesAccepted: true,
      verifiedUsername: true,
      warnedLowHealth: false,
      cronCount: 0,
      tour: {
        intro: -2,
        classes: -2,
        stats: -2,
        tavern: -2,
        party: -2,
        guilds: -2,
        challenges: -2,
        market: -2,
        hall: -2,
        pets: -2,
        mounts: -2,
        equipment: -2,
      },
      tutorial: {
        common: {
          habits: true,
          dailies: true,
          todos: true,
          rewards: true,
          party: true,
          mounts: true,
          pets: true,
          skills: true,
          classes: true,
          tavern: true,
          guilds: true,
          challenges: true,
          stats: true,
          inbox: true,
          items: true,
          equipment: true,
          market: true,
          quests: true,
          seasonalShop: true,
        },
        ios: {},
      },
    },
    achievements: {
      ultimateGearSets: { healer: false, wizard: false, rogue: false, warrior: false },
      streak: 0,
      quests: {},
      challenges: [],
      perfect: 0,
      createdTask: false,
      completedTask: false,
      hatchedPet: false,
      fedPet: false,
      purchasedEquipment: false,
    },
    backer: {},
    contributor: {},
    permissions: {},
    purchased: {
      ads: true,
      txnCount: 0,
      skin: {},
      hair: {},
      shirt: {},
      background: { violet: true },
      plan: {
        customerId: null,
        planId: null,
        dateTerminated: null,
        dateCreated: null,
        dateUpdated: null,
        gemsBought: 0,
        extraMonths: 0,
        consecutive: { count: 0, offset: 0, trinkets: 0, gemCapExtra: 0 },
        mysteryItems: [],
      },
    },
    history: { exp: [], todos: [] },
    newMessages: {},
    challenges: [],
    invitations: { guilds: [], party: {}, parties: [] },
    guilds: [],
    party: {
      quest: {
        key: null,
        completed: null,
        RSVPNeeded: false,
        progress: {
          up: 0,
          down: 0,
          collectedItems: 0,
          collect: {},
        },
      },
    },
    notifications: [],
    tags: [],
    inbox: { optOut: true, blocks: [], newMessages: 0, messages: {} },
    tasksOrder: {
      habits: [],
      dailys: [],
      todos: [],
      rewards: [],
    },
    extra: {},
    pushDevices: [],
    webhooks: [],
    pinnedItems: [],
    pinnedItemsOrder: [],
    unpinnedItems: [],
    secret: {},
  };

  return {
    user,
    tasks,
    wishlist: [],
    wishlistMerged: true,
    ledger: [],
  };
}

function migrateStateIfNeeded(loadedState) {
  let dirty = false;
  const nowIso = new Date().toISOString();

  if (loadedState.party) {
    delete loadedState.party;
    dirty = true;
  }

  if (loadedState.user) {
    const user = loadedState.user;

    if (user.preferences && 'pawPup' in user.preferences) {
      delete user.preferences.pawPup;
      dirty = true;
    }

    if (user.preferences && user.preferences.disableClasses !== true) {
      user.preferences.disableClasses = true;
      dirty = true;
    }

    if (user.preferences && user.preferences.dayStart !== 2) {
      user.preferences.dayStart = 2;
      dirty = true;
    }

    if (user.preferences?.tasks?.activeFilter?.reward && !['all', 'pending', 'fulfilled'].includes(user.preferences.tasks.activeFilter.reward)) {
      user.preferences.tasks.activeFilter.reward = 'all';
      dirty = true;
    }

    if (!user.party || user.party._id || !user.party.quest || !user.party.quest.progress) {
      user.party = {
        quest: {
          key: null,
          completed: null,
          RSVPNeeded: false,
          progress: {
            up: 0,
            down: 0,
            collectedItems: 0,
            collect: {},
          },
        },
      };
      dirty = true;
    }

    if (Array.isArray(user.pinnedItems) && user.pinnedItems.length > 0) {
      user.pinnedItems = [];
      dirty = true;
    }

    if (user.profile?.name === '莱德小队长') {
      user.profile.name = '我的成长看板';
      dirty = true;
    }

    if (user.profile?.blurb && user.profile.blurb.includes('狗狗')) {
      user.profile.blurb = '每天养成好习惯，攒金币实现自己的小心愿。';
      dirty = true;
    }

    if (user.auth?.local?.username === 'ryder') {
      user.auth.local.username = 'home';
      user.auth.local.lowerCaseUsername = 'home';
      user.auth.local.email = 'home@local';
      dirty = true;
    }

    if (user.flags) {
      if (user.flags.armoireEnabled) {
        user.flags.armoireEnabled = false;
        dirty = true;
      }
      if (user.flags.dropsEnabled) {
        user.flags.dropsEnabled = false;
        dirty = true;
      }
    }
  }

  if (Array.isArray(loadedState.tasks)) {
    for (const task of loadedState.tasks) {
      if (task.type === 'reward') {
        if (typeof task.text === 'string' && task.text.includes('汪汪队')) {
          task.text = '放松看 1 集喜欢的动画或视频';
          dirty = true;
        }
        if (typeof task.notes === 'string' && task.notes.includes('狗饼干')) {
          task.notes = task.notes.replace(/狗饼干/g, '金币');
          dirty = true;
        }
      }
    }
  }

  if (Array.isArray(loadedState.tasks)) {
    for (const task of loadedState.tasks) {
      if (task.challenge && !task.challenge.id && Object.keys(task.challenge).length > 0) {
        task.challenge = {};
        dirty = true;
      }
      if (task.type === 'daily' || task.type === 'todo') {
        if (task.goldReward === undefined || task.goldReward === null || !Number.isFinite(Number(task.goldReward))) {
          task.goldReward = 5;
          dirty = true;
        }
      } else if (task.type === 'habit') {
        if (task.up && task.down) {
          task.up = true;
          task.down = false;
          dirty = true;
        } else if (!task.up && !task.down) {
          task.up = true;
          task.down = false;
          dirty = true;
        }
        if (task.goldReward !== 0) {
          task.goldReward = 0;
          dirty = true;
        }
      } else if (task.type === 'reward') {
        if (task.fulfilled === undefined) {
          task.fulfilled = false;
          dirty = true;
        }
        if (task.redeemCount === undefined) {
          task.redeemCount = task.fulfilled ? 1 : 0;
          dirty = true;
        }
      }
    }
  }

  if (!loadedState.wishlistMerged && Array.isArray(loadedState.wishlist) && loadedState.wishlist.length > 0) {
    loadedState.tasks = Array.isArray(loadedState.tasks) ? loadedState.tasks : [];
    const existingRewardTitles = new Set(
      loadedState.tasks.filter((t) => t.type === 'reward').map((t) => String(t.text || '').trim())
    );
    for (const wish of loadedState.wishlist) {
      const title = String(wish.title || '').trim();
      if (!title || existingRewardTitles.has(title)) continue;
      const newId = wish.id || makeUuid();
      const rewardTask = {
        _id: newId,
        id: newId,
        userId: DEFAULT_USER_ID,
        type: 'reward',
        text: title,
        notes: wish.description || '',
        alias: '',
        tags: [],
        value: Number((Number(wish.price) || 0).toFixed(2)),
        goldReward: 0,
        priority: 1,
        fulfilled: wish.status === 'fulfilled',
        fulfilledAt: wish.fulfilledAt || null,
        redeemCount: wish.status === 'fulfilled' ? 1 : 0,
        reminders: [],
        challenge: {},
        group: { assignedUsers: [], approval: { required: false, approved: false, requested: false } },
        createdAt: wish.createdAt || nowIso,
        updatedAt: wish.updatedAt || nowIso,
      };
      loadedState.tasks.push(rewardTask);
      if (loadedState.user?.tasksOrder?.rewards) {
        loadedState.user.tasksOrder.rewards.push(newId);
      }
      existingRewardTitles.add(title);
    }
    loadedState.wishlistMerged = true;
    dirty = true;
  }

  if (!Array.isArray(loadedState.wishlist)) {
    loadedState.wishlist = [];
    dirty = true;
  }

  if (!Array.isArray(loadedState.ledger)) {
    loadedState.ledger = [];
    // Backfill fulfilled wishes into initial ledger if any
    for (const wish of loadedState.wishlist || []) {
      if (wish.status === "fulfilled") {
        loadedState.ledger.push({
          id: makeUuid(),
          kind: "spend",
          source: "wish_fulfill",
          title: wish.title || "实现心愿",
          note: "实现心愿",
          goldDelta: -Number((Number(wish.price) || 0).toFixed(2)),
          expDelta: 0,
          hpDelta: 0,
          balanceAfter: Number((loadedState.user?.stats?.gp || 0).toFixed(2)),
          createdAt: wish.fulfilledAt || wish.updatedAt || nowIso,
        });
      }
    }
    dirty = true;
  }

  return dirty;
}

function loadState() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(STATE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      if (parsed && parsed.user && Array.isArray(parsed.tasks)) {
        const migrated = migrateStateIfNeeded(parsed);
        if (migrated) {
          saveState(parsed);
        }
        return parsed;
      }
    } catch {
      // fall through to recreate default state
    }
  }
  const initial = createDefaultState();
  saveState(initial);
  return initial;
}

function saveState(nextState) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(nextState, null, 2), 'utf8');
  fs.renameSync(tempFile, STATE_FILE);
}

let state = loadState();

function bumpUserVersion() {
  state.user._v = (state.user._v || 1) + 1;
  if (state.user.auth?.timestamps) {
    state.user.auth.timestamps.updated = new Date().toISOString();
  }
}

function writeCompressedBuffer(req, res, statusCode, headers, rawBuffer) {
  const acceptEncoding = String(req?.headers?.['accept-encoding'] || '');
  if (rawBuffer.length >= 1024 && acceptEncoding.includes('gzip')) {
    const gz = zlib.gzipSync(rawBuffer, { level: 6 });
    res.writeHead(statusCode, {
      ...headers,
      'Content-Encoding': 'gzip',
      'Content-Length': String(gz.length),
      Vary: 'Accept-Encoding',
    });
    if (req?.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(gz);
    return;
  }
  res.writeHead(statusCode, {
    ...headers,
    'Content-Length': String(rawBuffer.length),
    Vary: 'Accept-Encoding',
  });
  if (req?.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(rawBuffer);
}

function sendCachedAsset(req, res, asset, cacheControl) {
  const ifNoneMatch = req.headers['if-none-match'];
  const baseHeaders = {
    'Content-Type': asset.contentType,
    'Cache-Control': cacheControl,
    ETag: asset.etag,
    Vary: 'Accept-Encoding',
  };
  if (ifNoneMatch && ifNoneMatch.includes(asset.etag)) {
    res.writeHead(304, baseHeaders);
    res.end();
    return;
  }
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const useGzip = acceptEncoding.includes('gzip');
  const buf = useGzip ? asset.gzip : asset.raw;
  const headers = {
    ...baseHeaders,
    'Content-Length': String(buf.length),
  };
  if (useGzip) {
    headers['Content-Encoding'] = 'gzip';
  }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(buf);
}

function sendJson(res, statusCode, payload, req = null) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  writeCompressedBuffer(
    req || res._req,
    res,
    statusCode,
    {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
    body,
  );
}

function ok(res, data, extra = {}) {
  sendJson(res, 200, {
    success: true,
    data,
    notifications: state.user.notifications || [],
    userV: state.user._v || 1,
    appVersion: APP_VERSION,
    ...extra,
  });
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      const raw = Buffer.concat(chunks).toString('utf8');
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function normalizeGoldReward(value, fallback = 5) {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Number(num.toFixed(2));
}

function sanitizeChallenge(challenge) {
  if (!challenge || typeof challenge !== 'object' || !challenge.id) {
    return {};
  }
  return challenge;
}

function serializeRewardAsWish(task) {
  return {
    id: task._id,
    title: task.text || '',
    description: task.notes || '',
    price: Number((Number(task.value) || 0).toFixed(2)),
    status: task.fulfilled ? 'fulfilled' : 'pending',
    redeemCount: Number(task.redeemCount || 0),
    createdAt: task.createdAt || null,
    updatedAt: task.updatedAt || null,
    fulfilledAt: task.fulfilledAt || null,
  };
}

function normalizePrice(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Number(parsed.toFixed(2));
}

function appendLedgerEntry(entry) {
  state.ledger = Array.isArray(state.ledger) ? state.ledger : [];
  const record = {
    id: makeUuid(),
    kind: entry.kind || "earn", // "earn" | "spend" | "penalty" | "refund"
    source: entry.source || "task",
    title: String(entry.title || "记录").trim(),
    note: String(entry.note || "").trim(),
    goldDelta: Number((Number(entry.goldDelta) || 0).toFixed(2)),
    expDelta: Number((Number(entry.expDelta) || 0).toFixed(2)),
    hpDelta: Number((Number(entry.hpDelta) || 0).toFixed(2)),
    balanceAfter: Number((Number(state.user?.stats?.gp) || 0).toFixed(2)),
    createdAt: entry.createdAt || new Date().toISOString(),
  };
  state.ledger.unshift(record);
  if (state.ledger.length > 300) {
    state.ledger = state.ledger.slice(0, 300);
  }
  return record;
}

function getLedgerSummary() {
  const records = Array.isArray(state.ledger) ? state.ledger : [];
  let totalEarned = 0;
  let totalSpent = 0;
  let earnCount = 0;
  let spendCount = 0;
  let penaltyCount = 0;

  for (const item of records) {
    const g = Number(item.goldDelta) || 0;
    if (g > 0 && item.kind !== "refund") {
      totalEarned += g;
      earnCount += 1;
    } else if (g < 0 && item.kind === "spend") {
      totalSpent += Math.abs(g);
      spendCount += 1;
    } else if (item.kind === "refund" && g > 0) {
      totalSpent = Math.max(0, totalSpent - g);
    }
    if (item.kind === "penalty") penaltyCount += 1;
  }

  return {
    currentGold: Number((state.user?.stats?.gp || 0).toFixed(2)),
    totalEarned: Number(totalEarned.toFixed(2)),
    totalSpent: Number(totalSpent.toFixed(2)),
    netGold: Number((totalEarned - totalSpent).toFixed(2)),
    earnCount,
    spendCount,
    penaltyCount,
    recordCount: records.length,
  };
}

function computeGrowthAchievements() {
  const tasks = state.tasks || [];
  const wishes = state.wishlist || [];
  const stats = state.user?.stats || {};
  const ledgerSummary = getLedgerSummary();

  const habitPlusTotal = tasks
    .filter((t) => t.type === "habit")
    .reduce((sum, t) => sum + (Number(t.counterUp) || 0), 0);
  const completedTodos = tasks.filter((t) => t.type === "todo" && t.completed).length;
  const maxDailyStreak = tasks
    .filter((t) => t.type === "daily")
    .reduce((max, t) => Math.max(max, Number(t.streak) || 0), 0);
  const rewardTasks = tasks.filter((t) => t.type === "reward");
  const fulfilledWishes = rewardTasks.reduce((sum, r) => sum + Math.max(Number(r.redeemCount || 0), r.fulfilled ? 1 : 0), 0);
  const totalWishes = rewardTasks.length;
  const currentGold = Number(stats.gp || 0);
  const level = Number(stats.lvl || 1);

  const items = [
    {
      id: "first_habit",
      category: "习惯养成",
      icon: "🌱",
      title: "好习惯起步",
      description: "正向打卡好习惯累计达到 5 次",
      current: habitPlusTotal,
      target: 5,
      unit: "次",
    },
    {
      id: "habit_master",
      category: "习惯养成",
      icon: "🔥",
      title: "习惯小达人",
      description: "正向打卡好习惯累计达到 25 次",
      current: habitPlusTotal,
      target: 25,
      unit: "次",
    },
    {
      id: "daily_streak_3",
      category: "每日坚持",
      icon: "📅",
      title: "连续坚持 3 天",
      description: "任意一项每日任务连胜达到 3 天",
      current: maxDailyStreak,
      target: 3,
      unit: "天",
    },
    {
      id: "daily_streak_7",
      category: "每日坚持",
      icon: "🏆",
      title: "一周全勤王",
      description: "任意一项每日任务连胜达到 7 天",
      current: maxDailyStreak,
      target: 7,
      unit: "天",
    },
    {
      id: "todo_starter",
      category: "任务推进",
      icon: "✅",
      title: "说到做到",
      description: "累计完成 3 项待办事项",
      current: completedTodos,
      target: 3,
      unit: "项",
    },
    {
      id: "gold_saver",
      category: "金币与心愿",
      icon: "💰",
      title: "小小储蓄家",
      description: "当前持有或累计赚取达到 100 金币",
      current: Math.round(Math.max(currentGold, ledgerSummary.totalEarned)),
      target: 100,
      unit: "金币",
    },
    {
      id: "wish_planner",
      category: "金币与心愿",
      icon: "✨",
      title: "心愿规划师",
      description: "在心愿清单中写下至少 3 个心愿",
      current: totalWishes,
      target: 3,
      unit: "个",
    },
    {
      id: "wish_fulfilled_1",
      category: "金币与心愿",
      icon: "🎁",
      title: "梦想成真",
      description: "用攒下的金币实现第 1 个心愿",
      current: fulfilledWishes,
      target: 1,
      unit: "个",
    },
    {
      id: "wish_fulfilled_5",
      category: "金币与心愿",
      icon: "🌟",
      title: "心愿收割机",
      description: "累计实现 5 个心愿清单目标",
      current: fulfilledWishes,
      target: 5,
      unit: "个",
    },
    {
      id: "gold_master_300",
      category: "金币与心愿",
      icon: "💎",
      title: "金币大富翁",
      description: "当前持有或累计赚取达到 300 金币",
      current: Math.round(Math.max(currentGold, ledgerSummary.totalEarned)),
      target: 300,
      unit: "金币",
    },
  ].map((item) => {
    const unlocked = item.current >= item.target;
    const progress = Math.min(100, Math.round((item.current / item.target) * 100));
    return { ...item, unlocked, progress };
  });

  const unlockedCount = items.filter((item) => item.unlocked).length;
  return {
    items,
    unlockedCount,
    totalCount: items.length,
    completionRate: items.length ? Math.round((unlockedCount / items.length) * 100) : 0,
  };
}

function scoreTaskServer(task, direction) {
  const user = state.user;
  const stats = user.stats;
  const _tmp = {};

  if (task.type === 'reward') {
    const cost = Math.max(0, Number(task.value) || 0);
    if (stats.gp < cost) {
      return { error: '金币不足，再多完成几个任务攒一攒吧！' };
    }
    const nowIso = new Date().toISOString();
    stats.gp = Math.max(0, Number((stats.gp - cost).toFixed(2)));
    task.redeemCount = Number(task.redeemCount || 0) + 1;
    task.fulfilled = true;
    task.fulfilledAt = nowIso;
    task.updatedAt = nowIso;
    appendLedgerEntry({
      kind: "spend",
      source: "reward",
      title: task.text || "兑换心愿 / 奖励",
      note: "兑换心愿与奖励",
      goldDelta: -cost,
      expDelta: 0,
      hpDelta: 0,
      createdAt: nowIso,
    });
    return { delta: -cost, _tmp };
  }

  const currVal = Math.max(-47.27, Math.min(21.27, Number(task.value) || 0));
  const delta = (0.9747 ** currVal) * (direction === 'down' ? -1 : 1);

  if (task.type === 'habit') {
    task.value = Number((currVal + delta).toFixed(4));
    if (direction === 'up') {
      task.counterUp = (task.counterUp || 0) + 1;
    } else {
      task.counterDown = (task.counterDown || 0) + 1;
    }
    const nowTs = Date.now();
    task.history = Array.isArray(task.history) ? task.history : [];
    task.history.push({ date: nowTs, value: task.value });
    if (task.history.length > 60) task.history = task.history.slice(-60);
    task.updatedAt = new Date(nowTs).toISOString();
    // 习惯为纯记录，不增减金币
    return { delta, _tmp };
  }

  if (task.type === 'daily') {
    if (direction === 'up') {
      task.completed = true;
      task.streak = (task.streak || 0) + 1;
      task.value = Number((currVal + delta).toFixed(4));
    } else {
      task.completed = false;
      task.streak = Math.max(0, (task.streak || 1) - 1);
      task.value = Number((currVal + delta).toFixed(4));
    }
  } else if (task.type === 'todo') {
    if (direction === 'up') {
      task.completed = true;
      task.dateCompleted = new Date().toISOString();
      task.value = Number((currVal + delta).toFixed(4));
    } else {
      task.completed = false;
      delete task.dateCompleted;
      task.value = Number((currVal + delta).toFixed(4));
    }
  }

  const nowTs = Date.now();
  task.history = Array.isArray(task.history) ? task.history : [];
  task.history.push({ date: nowTs, value: task.value });
  if (task.history.length > 60) task.history = task.history.slice(-60);
  task.updatedAt = new Date(nowTs).toISOString();

  const fixedGold = normalizeGoldReward(task.goldReward, 5);

  if (direction === 'up') {
    if (fixedGold > 0) {
      stats.gp = Number((stats.gp + fixedGold).toFixed(2));
      const sourceLabel = task.type === "daily" ? "完成每日任务" : "完成待办事项";
      appendLedgerEntry({
        kind: "earn",
        source: task.type,
        title: task.text || sourceLabel,
        note: sourceLabel,
        goldDelta: fixedGold,
        expDelta: 0,
        hpDelta: 0,
      });
    }
  } else {
    if (fixedGold > 0) {
      stats.gp = Math.max(0, Number((stats.gp - fixedGold).toFixed(2)));
      appendLedgerEntry({
        kind: "penalty",
        source: `${task.type}_undo`,
        title: task.text || "撤销完成",
        note: task.type === "daily" ? "取消勾选每日任务" : "取消完成待办事项",
        goldDelta: -fixedGold,
        expDelta: 0,
        hpDelta: 0,
      });
    }
  }

  return { delta, _tmp };
}

const DAILY_RESET_HOUR = 2;

function getBusinessDate(dateInput, resetHour = DAILY_RESET_HOUR) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return new Date(0);
  return new Date(d.getTime() - resetHour * 60 * 60 * 1000);
}

function getBusinessDayKey(dateInput, resetHour = DAILY_RESET_HOUR) {
  const shifted = getBusinessDate(dateInput, resetHour);
  const y = shifted.getFullYear();
  const m = String(shifted.getMonth() + 1).padStart(2, '0');
  const day = String(shifted.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function handleDailyCronIfNeeded() {
  const user = state.user;
  const resetHour = DAILY_RESET_HOUR;
  const now = new Date();
  const lastDayKey = getBusinessDayKey(user.lastCron || 0, resetHour);
  const currentDayKey = getBusinessDayKey(now, resetHour);
  if (lastDayKey === currentDayKey) return false;

  const businessNow = getBusinessDate(now, resetHour);
  const todayDow = ['su', 'm', 't', 'w', 'th', 'f', 's'][businessNow.getDay()];
  for (const task of state.tasks) {
    if (task.type === 'daily') {
      const wasDue = !task.repeat || task.repeat[todayDow] !== false;
      if (!task.completed && wasDue && !user.preferences.sleep) {
        task.streak = 0;
      }
      task.completed = false;
      task.isDue = !task.repeat || task.repeat[todayDow] !== false;
      if (Array.isArray(task.checklist)) {
        task.checklist.forEach((item) => {
          item.completed = false;
        });
      }
    }
  }

  user.lastCron = now.toISOString();
  user.loginIncentives = (user.loginIncentives || 0) + 1;
  bumpUserVersion();
  saveState(state);
  return true;
}

function createTaskFromInput(input) {
  const nowIso = new Date().toISOString();
  const id = input._id || input.id || makeUuid();
  const type = input.type || 'todo';
  const base = {
    _id: id,
    id,
    userId: DEFAULT_USER_ID,
    type,
    text: input.text || '新任务',
    notes: input.notes || '',
    alias: input.alias || '',
    tags: Array.isArray(input.tags) ? input.tags : [],
    value: type === 'reward' ? Math.max(0, Number(input.value ?? 10) || 0) : Number(input.value ?? 0),
    goldReward: type === 'daily' || type === 'todo' ? normalizeGoldReward(input.goldReward, 5) : 0,
    priority: 1,
    attribute: input.attribute || 'str',
    reminders: Array.isArray(input.reminders) ? input.reminders : [],
    challenge: sanitizeChallenge(input.challenge),
    group: input.group || { assignedUsers: [], approval: { required: false, approved: false, requested: false } },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (type === 'habit') {
    const isBadOnly = input.up === false && input.down === true;
    base.up = !isBadOnly;
    base.down = isBadOnly;
    base.counterUp = Number(input.counterUp || 0);
    base.counterDown = Number(input.counterDown || 0);
    base.frequency = input.frequency || 'daily';
    base.history = [];
  } else if (type === 'daily') {
    base.completed = Boolean(input.completed);
    base.isDue = input.isDue !== undefined ? Boolean(input.isDue) : true;
    base.streak = Number(input.streak || 0);
    base.frequency = input.frequency || 'weekly';
    base.everyX = Number(input.everyX ?? 1);
    base.startDate = input.startDate || nowIso;
    base.repeat = input.repeat || { m: true, t: true, w: true, th: true, f: true, s: true, su: true };
    base.daysOfMonth = Array.isArray(input.daysOfMonth) ? input.daysOfMonth : [];
    base.weeksOfMonth = Array.isArray(input.weeksOfMonth) ? input.weeksOfMonth : [];
    base.checklist = Array.isArray(input.checklist)
      ? input.checklist.map((item) => ({ id: item.id || makeUuid(), text: item.text || '', completed: Boolean(item.completed) }))
      : [];
    base.collapseChecklist = Boolean(input.collapseChecklist);
    base.yesterDaily = true;
    base.history = [];
  } else if (type === 'todo') {
    base.completed = Boolean(input.completed);
    base.date = input.date || undefined;
    base.checklist = Array.isArray(input.checklist)
      ? input.checklist.map((item) => ({ id: item.id || makeUuid(), text: item.text || '', completed: Boolean(item.completed) }))
      : [];
    base.collapseChecklist = Boolean(input.collapseChecklist);
  } else if (type === 'reward') {
    base.fulfilled = Boolean(input.fulfilled);
    base.fulfilledAt = input.fulfilledAt || null;
    base.redeemCount = Number(input.redeemCount || 0);
  }

  return base;
}

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg']);

function serveStaticFile(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Habitica Lite API Server running. Run `npm run build` in website/client to build static frontend.');
    return;
  }

  let safePath = decodeURIComponent(pathname);
  if (safePath === '/' || safePath === '') safePath = '/index.html';
  let filePath = path.join(DIST_DIR, safePath);

  let isSpaFallback = false;
  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
    isSpaFallback = true;
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const isHashedAsset = !isSpaFallback && safePath.startsWith('/assets/');
  const isStaticMedia = !isSpaFallback && (safePath.startsWith('/static/') || safePath === '/favicon.ico' || safePath === '/favicon.svg');
  const cacheControl = isHashedAsset
    ? 'public, max-age=31536000, immutable'
    : (isStaticMedia ? 'public, max-age=604800' : 'no-cache');
  const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;

  if (req.headers['if-none-match'] && req.headers['if-none-match'].includes(etag)) {
    res.writeHead(304, {
      'Cache-Control': cacheControl,
      ETag: etag,
      Vary: 'Accept-Encoding',
    });
    res.end();
    return;
  }

  if (acceptEncoding.includes('gzip') && COMPRESSIBLE_EXTS.has(ext)) {
    const compressedPath = path.join(DIST_DIR, 'compressed', path.basename(filePath));
    if (fs.existsSync(compressedPath)) {
      const gzStat = fs.statSync(compressedPath);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Encoding': 'gzip',
        'Content-Length': String(gzStat.size),
        'Cache-Control': cacheControl,
        ETag: etag,
        Vary: 'Accept-Encoding',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(compressedPath).pipe(res);
      return;
    }

    if (stat.size >= 512) {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Encoding': 'gzip',
        'Cache-Control': cacheControl,
        ETag: etag,
        Vary: 'Accept-Encoding',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(filePath).pipe(zlib.createGzip({ level: 6 })).pipe(res);
      return;
    }
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': String(stat.size),
    'Cache-Control': cacheControl,
    ETag: etag,
    Vary: 'Accept-Encoding',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

async function handleApi(req, res, parsedUrl) {
  const { pathname, searchParams } = parsedUrl;
  const method = req.method.toUpperCase();
  const apiPath = pathname.replace(/^\/api\/v[34]/, '');

  // --- i18n endpoints ---
  if ((method === 'GET' || method === 'HEAD') && apiPath === '/i18n/core') {
    const langCode = state.user.preferences.language === 'en' ? 'en' : 'zh';
    const asset = (I18N_HTTP_CACHE[langCode] || I18N_HTTP_CACHE.zh).core;
    sendCachedAsset(req, res, asset, 'public, max-age=3600, stale-while-revalidate=86400');
    return;
  }

  if ((method === 'GET' || method === 'HEAD') && apiPath === '/i18n/content') {
    const langCode = state.user.preferences.language === 'en' ? 'en' : 'zh';
    const asset = (I18N_HTTP_CACHE[langCode] || I18N_HTTP_CACHE.zh).content;
    sendCachedAsset(req, res, asset, 'public, max-age=3600, stale-while-revalidate=86400');
    return;
  }

  // --- Health / Status ---
  if (method === 'GET' && apiPath === '/status') {
    return ok(res, { status: 'up' });
  }

  // --- Auth (single-family local auto-login) ---
  if (method === 'POST' && (apiPath === '/user/auth/local/login' || apiPath === '/user/auth/local/register')) {
    return ok(res, {
      id: state.user._id,
      apiToken: DEFAULT_API_TOKEN,
      newUser: false,
      username: state.user.auth.local.username,
    });
  }

  // --- Wishlist ---
  if (method === 'GET' && apiPath === '/ledger') {
    const kind = (searchParams.get('kind') || 'all').toLowerCase();
    const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 100)));
    let items = Array.isArray(state.ledger) ? state.ledger : [];
    if (kind !== 'all') {
      items = items.filter((entry) => entry.kind === kind);
    }
    return ok(res, {
      items: items.slice(0, limit),
      summary: getLedgerSummary(),
    });
  }

  if (method === 'GET' && apiPath === '/achievements-summary') {
    return ok(res, computeGrowthAchievements());
  }

  if (method === 'GET' && apiPath === '/wishlist') {
    return ok(res, {
      items: state.wishlist || [],
      gp: state.user.stats.gp,
    });
  }

  if (method === 'POST' && apiPath === '/wishlist') {
    const body = await readBody(req);
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const price = normalizePrice(body.price);

    if (!title) {
      return sendJson(res, 400, { success: false, message: '请输入心愿名称' });
    }
    if (price === null) {
      return sendJson(res, 400, { success: false, message: '请输入有效的非负价格' });
    }

    const nowIso = new Date().toISOString();
    const wish = {
      id: makeUuid(),
      title,
      description,
      price,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
      fulfilledAt: null,
    };

    state.wishlist = Array.isArray(state.wishlist) ? state.wishlist : [];
    state.wishlist.unshift(wish);
    saveState(state);
    return ok(res, { wish, items: state.wishlist, gp: state.user.stats.gp });
  }

  const wishFulfillMatch = apiPath.match(/^\/wishlist\/([^/]+)\/fulfill$/);
  if (method === 'POST' && wishFulfillMatch) {
    const wishId = wishFulfillMatch[1];
    const wish = (state.wishlist || []).find((item) => item.id === wishId);
    if (!wish) {
      return sendJson(res, 404, { success: false, message: '未找到该心愿' });
    }
    if (wish.status === 'fulfilled') {
      return sendJson(res, 400, { success: false, message: '该心愿已经实现过了' });
    }
    const cost = Number(wish.price) || 0;
    if (state.user.stats.gp < cost) {
      const shortage = Number((cost - state.user.stats.gp).toFixed(2));
      return sendJson(res, 400, {
        success: false,
        message: `金币不足，还差 ${shortage} 金币`,
      });
    }

    const nowIso = new Date().toISOString();
    state.user.stats.gp = Math.max(0, Number((state.user.stats.gp - cost).toFixed(2)));
    wish.status = 'fulfilled';
    wish.fulfilledAt = nowIso;
    wish.updatedAt = nowIso;
    appendLedgerEntry({
      kind: "spend",
      source: "wish_fulfill",
      title: wish.title,
      note: "实现心愿清单",
      goldDelta: -cost,
      expDelta: 0,
      hpDelta: 0,
      createdAt: nowIso,
    });
    bumpUserVersion();
    saveState(state);
    return ok(res, {
      wish,
      items: state.wishlist,
      gp: state.user.stats.gp,
      user: state.user,
    });
  }

  const wishReopenMatch = apiPath.match(/^\/wishlist\/([^/]+)\/reopen$/);
  if (method === 'POST' && wishReopenMatch) {
    const wishId = wishReopenMatch[1];
    const wish = (state.wishlist || []).find((item) => item.id === wishId);
    if (!wish) {
      return sendJson(res, 404, { success: false, message: '未找到该心愿' });
    }
    if (wish.status === 'pending') {
      return ok(res, { wish, items: state.wishlist, gp: state.user.stats.gp, user: state.user });
    }

    const body = await readBody(req);
    const shouldRefund = body.refund !== false;
    if (shouldRefund) {
      const refundAmount = Number(wish.price) || 0;
      state.user.stats.gp = Number((state.user.stats.gp + refundAmount).toFixed(2));
      appendLedgerEntry({
        kind: "refund",
        source: "wish_reopen",
        title: wish.title,
        note: "退回心愿并返还金币",
        goldDelta: refundAmount,
        expDelta: 0,
        hpDelta: 0,
      });
    }

    wish.status = 'pending';
    wish.fulfilledAt = null;
    wish.updatedAt = new Date().toISOString();
    bumpUserVersion();
    saveState(state);
    return ok(res, {
      wish,
      items: state.wishlist,
      gp: state.user.stats.gp,
      user: state.user,
    });
  }

  const wishItemMatch = apiPath.match(/^\/wishlist\/([^/]+)$/);
  if (wishItemMatch) {
    const wishId = wishItemMatch[1];
    const idx = (state.wishlist || []).findIndex((item) => item.id === wishId);
    if (method === 'PUT') {
      if (idx === -1) {
        return sendJson(res, 404, { success: false, message: '未找到该心愿' });
      }
      const body = await readBody(req);
      const current = state.wishlist[idx];
      const nextTitle = body.title !== undefined ? String(body.title).trim() : current.title;
      const nextDescription = body.description !== undefined ? String(body.description).trim() : current.description;
      const nextPrice = body.price !== undefined ? normalizePrice(body.price) : current.price;

      if (!nextTitle) {
        return sendJson(res, 400, { success: false, message: '心愿名称不能为空' });
      }
      if (nextPrice === null) {
        return sendJson(res, 400, { success: false, message: '请输入有效的非负价格' });
      }

      const updated = {
        ...current,
        title: nextTitle,
        description: nextDescription,
        price: nextPrice,
        updatedAt: new Date().toISOString(),
      };
      state.wishlist[idx] = updated;
      saveState(state);
      return ok(res, { wish: updated, items: state.wishlist, gp: state.user.stats.gp });
    }
    if (method === 'DELETE') {
      if (idx !== -1) {
        state.wishlist.splice(idx, 1);
        saveState(state);
      }
      return ok(res, { items: state.wishlist, gp: state.user.stats.gp });
    }
  }

  // --- User ---
  if (method === 'GET' && apiPath === '/user') {
    handleDailyCronIfNeeded();
    return ok(res, state.user);
  }

  if (method === 'PUT' && apiPath === '/user') {
    const body = await readBody(req);
    for (const [key, value] of Object.entries(body || {})) {
      if (key === 'tags' && Array.isArray(value)) {
        state.user.tags = value;
      } else {
        setDeep(state.user, key, value);
      }
    }
    bumpUserVersion();
    saveState(state);
    return ok(res, state.user);
  }

  if (method === 'POST' && apiPath === '/cron') {
    handleDailyCronIfNeeded();
    return ok(res, {});
  }

  if (method === 'POST' && apiPath === '/user/sleep') {
    state.user.preferences.sleep = !state.user.preferences.sleep;
    bumpUserVersion();
    saveState(state);
    return ok(res, state.user.preferences.sleep);
  }

  if (method === 'POST' && apiPath === '/user/disable-classes') {
    state.user.preferences.disableClasses = true;
    state.user.flags.classSelected = true;
    bumpUserVersion();
    saveState(state);
    return ok(res, state.user);
  }

  if (method === 'POST' && (apiPath === '/user/stat-sync' || apiPath === '/user/allocate-now')) {
    bumpUserVersion();
    saveState(state);
    return ok(res, state.user.stats);
  }

  if (method === 'POST' && apiPath === '/user/allocate') {
    const stat = searchParams.get('stat') || 'str';
    if (['str', 'int', 'con', 'per'].includes(stat) && state.user.stats.points > 0) {
      state.user.stats[stat] = (state.user.stats[stat] || 0) + 1;
      state.user.stats.points -= 1;
      bumpUserVersion();
      saveState(state);
    }
    return ok(res, state.user.stats);
  }

  if (method === 'POST' && apiPath === '/user/allocate-bulk') {
    const body = await readBody(req);
    const statsInput = body.stats || body || {};
    for (const key of ['str', 'int', 'con', 'per']) {
      const add = Math.max(0, Number(statsInput[key] || 0));
      const actual = Math.min(add, state.user.stats.points || 0);
      state.user.stats[key] = (state.user.stats[key] || 0) + actual;
      state.user.stats.points = Math.max(0, (state.user.stats.points || 0) - actual);
    }
    bumpUserVersion();
    saveState(state);
    return ok(res, state.user.stats);
  }

  if (method === 'POST' && apiPath === '/user/revive') {
    state.user.stats.hp = 50;
    state.user.stats.exp = 0;
    bumpUserVersion();
    saveState(state);
    return ok(res, state.user);
  }

  if (method === 'GET' && apiPath === '/user/purchase-history') {
    return ok(res, []);
  }

  if (method === 'POST' && apiPath === '/user/mark-pms-read') {
    state.user.inbox.newMessages = 0;
    saveState(state);
    return ok(res, {});
  }

  // --- Tasks ---
  if (method === 'GET' && apiPath === '/tasks/user') {
    const typeParam = searchParams.get('type');
    if (typeParam === 'completedTodos') {
      return ok(res, state.tasks.filter((t) => t.type === 'todo' && t.completed));
    }
    if (typeParam) {
      const singular = typeParam.replace(/s$/, '');
      return ok(res, state.tasks.filter((t) => t.type === singular));
    }
    return ok(res, state.tasks.filter((t) => !(t.type === 'todo' && t.completed)));
  }

  if (method === 'POST' && apiPath === '/tasks/user') {
    const body = await readBody(req);
    const list = Array.isArray(body) ? body : [body];
    const created = list.map((item) => {
      const task = createTaskFromInput(item);
      state.tasks.unshift(task);
      const orderKey = `${task.type}s`;
      if (state.user.tasksOrder[orderKey]) {
        state.user.tasksOrder[orderKey] = [
          task._id,
          ...state.user.tasksOrder[orderKey].filter((id) => id !== task._id),
        ];
      }
      return task;
    });
    bumpUserVersion();
    saveState(state);
    return ok(res, Array.isArray(body) ? created : created[0]);
  }

  if (method === 'POST' && apiPath === '/tasks/bulk-score') {
    const body = await readBody(req);
    const items = Array.isArray(body) ? body : [];
    const results = [];
    for (const item of items) {
      const task = state.tasks.find((t) => t._id === item.id);
      if (task) {
        results.push(scoreTaskServer(task, item.direction || 'up'));
      }
    }
    bumpUserVersion();
    saveState(state);
    return ok(res, { ...state.user.stats, results });
  }

  const scoreMatch = apiPath.match(/^\/tasks\/([^/]+)\/score\/(up|down)$/);
  if (method === 'POST' && scoreMatch) {
    const [, taskId, direction] = scoreMatch;
    const task = state.tasks.find((t) => t._id === taskId);
    if (!task) return sendJson(res, 404, { success: false, message: '未找到该任务' });
    const result = scoreTaskServer(task, direction);
    if (result.error) {
      return sendJson(res, 401, { success: false, message: result.error });
    }
    bumpUserVersion();
    saveState(state);
    return ok(res, {
      ...state.user.stats,
      delta: result.delta,
      _tmp: result._tmp,
    });
  }

  const moveMatch = apiPath.match(/^\/tasks\/([^/]+)\/move\/to\/(-?\d+)$/);
  if (method === 'POST' && moveMatch) {
    const [, taskId, posStr] = moveMatch;
    const task = state.tasks.find((t) => t._id === taskId);
    if (!task) return sendJson(res, 404, { success: false, message: '未找到该任务' });
    const orderKey = `${task.type}s`;
    const arr = (state.user.tasksOrder[orderKey] || []).filter((id) => id !== taskId);
    const pos = Number(posStr);
    if (pos < 0 || pos >= arr.length) {
      arr.push(taskId);
    } else {
      arr.splice(pos, 0, taskId);
    }
    state.user.tasksOrder[orderKey] = arr;
    bumpUserVersion();
    saveState(state);
    return ok(res, arr);
  }

  const checklistMatch = apiPath.match(/^\/tasks\/([^/]+)\/checklist\/([^/]+)\/score$/);
  if (method === 'POST' && checklistMatch) {
    const [, taskId, itemId] = checklistMatch;
    const task = state.tasks.find((t) => t._id === taskId);
    if (!task) return sendJson(res, 404, { success: false, message: '未找到该任务' });
    const item = (task.checklist || []).find((c) => c.id === itemId);
    let autoCompleted = false;
    if (item) {
      item.completed = !item.completed;
      const checklist = Array.isArray(task.checklist) ? task.checklist : [];
      if (
        (task.type === 'daily' || task.type === 'todo')
        && checklist.length > 0
        && checklist.every((c) => Boolean(c.completed))
        && !task.completed
      ) {
        scoreTaskServer(task, 'up');
        autoCompleted = true;
      }
      bumpUserVersion();
      saveState(state);
    }
    return ok(res, {
      ...task,
      autoCompleted,
      gp: state.user.stats.gp,
    });
  }

  const taskMatch = apiPath.match(/^\/tasks\/([^/]+)$/);
  if (taskMatch) {
    const taskId = taskMatch[1];
    const idx = state.tasks.findIndex((t) => t._id === taskId);
    if (method === 'GET') {
      if (idx === -1) return sendJson(res, 404, { success: false, message: '未找到该任务' });
      return ok(res, state.tasks[idx]);
    }
    if (method === 'PUT') {
      if (idx === -1) return sendJson(res, 404, { success: false, message: '未找到该任务' });
      const body = await readBody(req);
      const currentTask = state.tasks[idx];
      const nextType = body.type || currentTask.type;
      const updated = {
        ...currentTask,
        ...body,
        _id: taskId,
        id: taskId,
        challenge: sanitizeChallenge(body.challenge !== undefined ? body.challenge : currentTask.challenge),
        ...(nextType === 'habit' ? (() => {
          const rawUp = body.up !== undefined ? Boolean(body.up) : Boolean(currentTask.up);
          const rawDown = body.down !== undefined ? Boolean(body.down) : Boolean(currentTask.down);
          const isBadOnly = !rawUp && rawDown;
          return { up: !isBadOnly, down: isBadOnly };
        })() : {}),
        goldReward:
          nextType === 'daily' || nextType === 'todo'
            ? normalizeGoldReward(body.goldReward !== undefined ? body.goldReward : currentTask.goldReward, 5)
            : 0,
        value:
          nextType === 'reward'
            ? Math.max(0, Number(body.value !== undefined ? body.value : currentTask.value) || 0)
            : Number(body.value !== undefined ? body.value : currentTask.value || 0),
        updatedAt: new Date().toISOString(),
      };
      state.tasks[idx] = updated;
      bumpUserVersion();
      saveState(state);
      return ok(res, updated);
    }
    if (method === 'DELETE') {
      if (idx !== -1) {
        const [removed] = state.tasks.splice(idx, 1);
        const orderKey = `${removed.type}s`;
        if (state.user.tasksOrder[orderKey]) {
          state.user.tasksOrder[orderKey] = state.user.tasksOrder[orderKey].filter((id) => id !== taskId);
        }
        bumpUserVersion();
        saveState(state);
      }
      return ok(res, {});
    }
  }

  // --- Tags ---
  if (method === 'GET' && apiPath === '/tags') {
    return ok(res, state.user.tags);
  }

  if (method === 'POST' && apiPath === '/tags') {
    const body = await readBody(req);
    const tag = { id: makeUuid(), name: body.name || '新标签' };
    state.user.tags.push(tag);
    bumpUserVersion();
    saveState(state);
    return ok(res, tag);
  }

  if (method === 'POST' && apiPath === '/reorder-tags') {
    const body = await readBody(req);
    const idx = state.user.tags.findIndex((t) => t.id === body.tagId);
    if (idx !== -1) {
      const [tag] = state.user.tags.splice(idx, 1);
      state.user.tags.splice(Number(body.to || 0), 0, tag);
      bumpUserVersion();
      saveState(state);
    }
    return ok(res, state.user.tags);
  }

  const tagMatch = apiPath.match(/^\/tags\/([^/]+)$/);
  if (tagMatch) {
    const tagId = tagMatch[1];
    const tag = state.user.tags.find((t) => t.id === tagId);
    if (method === 'GET') return ok(res, tag || {});
    if (method === 'PUT') {
      const body = await readBody(req);
      if (tag) {
        tag.name = body.tagDetails?.name || body.name || tag.name;
        bumpUserVersion();
        saveState(state);
      }
      return ok(res, tag || {});
    }
    if (method === 'DELETE') {
      state.user.tags = state.user.tags.filter((t) => t.id !== tagId);
      state.tasks.forEach((task) => {
        if (Array.isArray(task.tags)) {
          task.tags = task.tags.filter((id) => id !== tagId);
        }
      });
      bumpUserVersion();
      saveState(state);
      return ok(res, {});
    }
  }

  // --- Safe empty fallbacks for unused Habitica social/system endpoints ---
  if (method === 'GET' && apiPath === '/groups') {
    return ok(res, []);
  }

  if (method === 'GET' && apiPath.startsWith('/members/')) {
    return ok(res, state.user);
  }

  if (method === 'GET' && apiPath === '/world-state') {
    return ok(res, {
      worldBoss: { active: false },
      npcImageSuffix: '',
      currentEvent: null,
      currentEventList: [],
    });
  }

  if (method === 'GET' && apiPath === '/news') {
    return ok(res, []);
  }

  if (method === 'POST' && apiPath.startsWith('/news/')) {
    state.user.flags.newStuff = false;
    saveState(state);
    return ok(res, {});
  }

  if (method === 'POST' && apiPath.startsWith('/notifications/')) {
    state.user.notifications = [];
    saveState(state);
    return ok(res, []);
  }

  if (method === 'GET' && apiPath.startsWith('/challenges')) {
    return ok(res, []);
  }

  if (method === 'GET' && apiPath === '/group-plans') {
    return ok(res, []);
  }

  return ok(res, {});
}


function formatScoreSummary() {
  const stats = state.user.stats;
  const tasks = state.tasks || [];
  const rewardTasks = tasks.filter((t) => t.type === "reward");
  const pendingTodos = tasks.filter((t) => t.type === "todo" && !t.completed).length;
  const completedTodos = tasks.filter((t) => t.type === "todo" && t.completed).length;
  const totalHabits = tasks.filter((t) => t.type === "habit").length;
  const totalDailies = tasks.filter((t) => t.type === "daily").length;
  const pendingWishes = rewardTasks.filter((w) => !w.fulfilled);
  const fulfilledWishes = rewardTasks.filter((w) => Boolean(w.fulfilled));
  const affordableWishes = rewardTasks.filter((w) => (Number(w.value) || 0) <= (Number(stats.gp) || 0)).length;

  return {
    gold: Number((stats.gp || 0).toFixed(2)),
    profile: {
      name: state.user.profile?.name || "",
      blurb: state.user.profile?.blurb || "",
    },
    summary: {
      pendingTodos,
      completedTodos,
      totalHabits,
      totalDailies,
      pendingWishes: pendingWishes.length,
      fulfilledWishes: fulfilledWishes.length,
      affordableWishes,
    },
  };
}

function serializeTodo(task) {
  return {
    id: task._id,
    title: task.text,
    notes: task.notes || "",
    completed: Boolean(task.completed),
    goldReward: normalizeGoldReward(task.goldReward, 5),
    dueDate: task.date || null,
    checklist: Array.isArray(task.checklist)
      ? task.checklist.map((item) => ({
          id: item.id,
          text: item.text,
          completed: Boolean(item.completed),
        }))
      : [],
    createdAt: task.createdAt || null,
    updatedAt: task.updatedAt || null,
    completedAt: task.dateCompleted || null,
  };
}

function sendV1Json(res, statusCode, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  writeCompressedBuffer(
    res._req,
    res,
    statusCode,
    {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
    body,
  );
}

async function handleLlmApi(req, res, parsedUrl) {
  const { pathname, searchParams } = parsedUrl;
  const method = req.method.toUpperCase();
  const apiPath = pathname.replace(/^\/api\/v1/, "") || "/";

  if (method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    });
    res.end();
    return;
  }

  // API Discovery for LLM / Tool Calling
  if (method === "GET" && (apiPath === "/" || apiPath === "/endpoints")) {
    return sendV1Json(res, 200, {
      success: true,
      service: "habitica-lite-api",
      version: "v1",
      endpoints: [
        { method: "GET", path: "/api/v1/score", description: "查询当前金币余额及任务/心愿概览" },
        { method: "GET", path: "/api/v1/todos", query: "status=pending|completed|all&search=keyword", description: "查询待办事项列表" },
        { method: "POST", path: "/api/v1/todos", body: { title: "string (required)", notes: "string", goldReward: "number >= 0 (default 5)", dueDate: "ISO date string" }, description: "新增待办事项" },
        { method: "PATCH", path: "/api/v1/todos/:id", body: { title: "string", notes: "string", goldReward: "number >= 0", dueDate: "string|null", completed: "boolean" }, description: "更新待办事项" },
        { method: "POST", path: "/api/v1/todos/:id/complete", description: "完成待办事项并结算金币" },
        { method: "DELETE", path: "/api/v1/todos/:id", description: "删除待办事项" },
        { method: "GET", path: "/api/v1/wishes", query: "status=pending|fulfilled|all&search=keyword", description: "查询心愿清单（待实现/已实现）" },
        { method: "POST", path: "/api/v1/wishes", body: { title: "string (required)", description: "string", price: "number >= 0 (required)" }, description: "新增心愿" },
        { method: "PATCH", path: "/api/v1/wishes/:id", body: { title: "string", description: "string", price: "number >= 0" }, description: "更新心愿" },
        { method: "POST", path: "/api/v1/wishes/:id/fulfill", description: "消耗金币实现心愿" },
        { method: "POST", path: "/api/v1/wishes/:id/reopen", body: { refund: "boolean (default true)" }, description: "将已实现心愿退回待实现" },
        { method: "DELETE", path: "/api/v1/wishes/:id", description: "删除心愿" },
        { method: "GET", path: "/api/v1/ledger", query: "kind=all|earn|spend|penalty|refund&limit=50", description: "查询得分与金币消费记录流水及汇总" },
        { method: "GET", path: "/api/v1/achievements", description: "查询成长成就进度与已解锁成就" },
      ],
    });
  }

  // 1. Score query
  if (method === "GET" && apiPath === "/score") {
    handleDailyCronIfNeeded();
    return sendV1Json(res, 200, {
      success: true,
      data: formatScoreSummary(),
    });
  }

  // 1.5 Ledger & Achievements query
  if (method === "GET" && apiPath === "/ledger") {
    const kind = (searchParams.get("kind") || "all").toLowerCase();
    const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit") || 50)));
    let items = Array.isArray(state.ledger) ? state.ledger : [];
    if (kind !== "all") {
      items = items.filter((entry) => entry.kind === kind);
    }
    return sendV1Json(res, 200, {
      success: true,
      data: {
        items: items.slice(0, limit),
        summary: getLedgerSummary(),
      },
    });
  }

  if (method === "GET" && apiPath === "/achievements") {
    return sendV1Json(res, 200, {
      success: true,
      data: computeGrowthAchievements(),
    });
  }

  // 2. Todos query & create
  if (apiPath === "/todos") {
    if (method === "GET") {
      const status = (searchParams.get("status") || "pending").toLowerCase();
      const search = (searchParams.get("search") || "").trim().toLowerCase();
      let todos = state.tasks.filter((t) => t.type === "todo");
      if (status === "pending") {
        todos = todos.filter((t) => !t.completed);
      } else if (status === "completed") {
        todos = todos.filter((t) => Boolean(t.completed));
      }
      if (search) {
        todos = todos.filter((t) =>
          (t.text || "").toLowerCase().includes(search) ||
          (t.notes || "").toLowerCase().includes(search)
        );
      }
      const order = state.user.tasksOrder?.todos || [];
      todos.sort((a, b) => {
        const ia = order.indexOf(a._id);
        const ib = order.indexOf(b._id);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
      return sendV1Json(res, 200, {
        success: true,
        data: {
          items: todos.map(serializeTodo),
          total: todos.length,
        },
      });
    }

    if (method === "POST") {
      const body = await readBody(req);
      const title = String(body.title ?? body.text ?? "").trim();
      if (!title) {
        return sendV1Json(res, 400, { success: false, message: "title is required" });
      }
      const goldReward = normalizeGoldReward(body.goldReward ?? body.gold ?? body.reward, 5);
      const task = createTaskFromInput({
        type: "todo",
        text: title,
        notes: String(body.notes ?? body.description ?? "").trim(),
        goldReward,
        date: body.dueDate ?? body.date ?? undefined,
        checklist: Array.isArray(body.checklist)
          ? body.checklist.map((entry) =>
              typeof entry === "string"
                ? { text: entry, completed: false }
                : { text: String(entry.text || ""), completed: Boolean(entry.completed) }
            )
          : [],
      });
      state.tasks.unshift(task);
      state.user.tasksOrder.todos = [
        task._id,
        ...(state.user.tasksOrder.todos || []).filter((id) => id !== task._id),
      ];
      bumpUserVersion();
      saveState(state);
      return sendV1Json(res, 201, {
        success: true,
        data: serializeTodo(task),
      });
    }
  }

  // Todo complete
  const todoCompleteMatch = apiPath.match(/^\/todos\/([^/]+)\/complete$/);
  if (method === "POST" && todoCompleteMatch) {
    const todoId = decodeURIComponent(todoCompleteMatch[1]);
    const task = state.tasks.find((t) => t._id === todoId && t.type === "todo");
    if (!task) {
      return sendV1Json(res, 404, { success: false, message: "todo not found" });
    }
    if (!task.completed) {
      scoreTaskServer(task, "up");
      bumpUserVersion();
      saveState(state);
    }
    return sendV1Json(res, 200, {
      success: true,
      data: {
        todo: serializeTodo(task),
        score: formatScoreSummary(),
      },
    });
  }

  // Todo single GET / PUT / PATCH / DELETE
  const todoSingleMatch = apiPath.match(/^\/todos\/([^/]+)$/);
  if (todoSingleMatch) {
    const todoId = decodeURIComponent(todoSingleMatch[1]);
    const idx = state.tasks.findIndex((t) => t._id === todoId && t.type === "todo");
    if (method === "GET") {
      if (idx === -1) return sendV1Json(res, 404, { success: false, message: "todo not found" });
      return sendV1Json(res, 200, { success: true, data: serializeTodo(state.tasks[idx]) });
    }
    if (method === "PUT" || method === "PATCH") {
      if (idx === -1) return sendV1Json(res, 404, { success: false, message: "todo not found" });
      const body = await readBody(req);
      const task = state.tasks[idx];
      if (body.title !== undefined || body.text !== undefined) {
        const nextTitle = String(body.title ?? body.text ?? "").trim();
        if (!nextTitle) return sendV1Json(res, 400, { success: false, message: "title cannot be empty" });
        task.text = nextTitle;
      }
      if (body.notes !== undefined || body.description !== undefined) {
        task.notes = String(body.notes ?? body.description ?? "").trim();
      }
      if (body.goldReward !== undefined || body.gold !== undefined || body.reward !== undefined) {
        task.goldReward = normalizeGoldReward(body.goldReward ?? body.gold ?? body.reward, task.goldReward ?? 5);
      }
      if (body.dueDate !== undefined || body.date !== undefined) {
        const nextDate = body.dueDate ?? body.date;
        task.date = nextDate || undefined;
      }
      if (typeof body.completed === "boolean" && body.completed !== Boolean(task.completed)) {
        scoreTaskServer(task, body.completed ? "up" : "down");
      }
      task.updatedAt = new Date().toISOString();
      bumpUserVersion();
      saveState(state);
      return sendV1Json(res, 200, {
        success: true,
        data: serializeTodo(task),
      });
    }
    if (method === "DELETE") {
      if (idx === -1) return sendV1Json(res, 404, { success: false, message: "todo not found" });
      state.tasks.splice(idx, 1);
      state.user.tasksOrder.todos = (state.user.tasksOrder.todos || []).filter((id) => id !== todoId);
      bumpUserVersion();
      saveState(state);
      return sendV1Json(res, 200, {
        success: true,
        data: { deleted: true, id: todoId },
      });
    }
  }

  // 3. Wishes / Rewards unified query & create
  if (apiPath === "/wishes") {
    if (method === "GET") {
      const status = (searchParams.get("status") || "all").toLowerCase();
      const search = (searchParams.get("search") || "").trim().toLowerCase();
      const allWishes = state.tasks.filter((t) => t.type === "reward").map(serializeRewardAsWish);
      let items = allWishes;
      if (status === "pending") {
        items = items.filter((w) => w.status !== "fulfilled");
      } else if (status === "fulfilled") {
        items = items.filter((w) => w.status === "fulfilled");
      }
      if (search) {
        items = items.filter((w) =>
          (w.title || "").toLowerCase().includes(search) ||
          (w.description || "").toLowerCase().includes(search)
        );
      }
      const pendingCount = allWishes.filter((w) => w.status !== "fulfilled").length;
      const fulfilledCount = allWishes.filter((w) => w.status === "fulfilled").length;
      return sendV1Json(res, 200, {
        success: true,
        data: {
          items,
          gold: Number((state.user.stats.gp || 0).toFixed(2)),
          counts: {
            pending: pendingCount,
            fulfilled: fulfilledCount,
            total: allWishes.length,
          },
        },
      });
    }

    if (method === "POST") {
      const body = await readBody(req);
      const title = String(body.title ?? body.name ?? "").trim();
      const description = String(body.description ?? body.content ?? body.notes ?? "").trim();
      const price = normalizePrice(body.price ?? body.cost ?? body.value);
      if (!title) {
        return sendV1Json(res, 400, { success: false, message: "title is required" });
      }
      if (price === null) {
        return sendV1Json(res, 400, { success: false, message: "price must be a non-negative number" });
      }
      const task = createTaskFromInput({
        type: "reward",
        text: title,
        notes: description,
        value: price,
      });
      state.tasks.unshift(task);
      state.user.tasksOrder.rewards = [
        task._id,
        ...(state.user.tasksOrder.rewards || []).filter((id) => id !== task._id),
      ];
      bumpUserVersion();
      saveState(state);
      return sendV1Json(res, 201, {
        success: true,
        data: {
          wish: serializeRewardAsWish(task),
          gold: Number((state.user.stats.gp || 0).toFixed(2)),
        },
      });
    }
  }

  // Wish / Reward fulfill (API directly purchases without UI confirmation)
  const v1WishFulfill = apiPath.match(/^\/wishes\/([^/]+)\/fulfill$/);
  if (method === "POST" && v1WishFulfill) {
    const wishId = decodeURIComponent(v1WishFulfill[1]);
    const task = state.tasks.find((t) => t._id === wishId && t.type === "reward");
    if (!task) return sendV1Json(res, 404, { success: false, message: "wish not found" });
    const result = scoreTaskServer(task, "down");
    if (result.error) {
      return sendV1Json(res, 400, { success: false, message: result.error });
    }
    bumpUserVersion();
    saveState(state);
    return sendV1Json(res, 200, {
      success: true,
      data: {
        wish: serializeRewardAsWish(task),
        gold: state.user.stats.gp,
      },
    });
  }

  // Wish / Reward reopen
  const v1WishReopen = apiPath.match(/^\/wishes\/([^/]+)\/reopen$/);
  if (method === "POST" && v1WishReopen) {
    const wishId = decodeURIComponent(v1WishReopen[1]);
    const task = state.tasks.find((t) => t._id === wishId && t.type === "reward");
    if (!task) return sendV1Json(res, 404, { success: false, message: "wish not found" });
    if (task.fulfilled) {
      const body = await readBody(req);
      if (body.refund !== false) {
        const refundAmount = Number(task.value) || 0;
        state.user.stats.gp = Number((state.user.stats.gp + refundAmount).toFixed(2));
        appendLedgerEntry({
          kind: "refund",
          source: "wish_reopen",
          title: task.text,
          note: "退回心愿/奖励并返还金币 (API)",
          goldDelta: refundAmount,
          expDelta: 0,
          hpDelta: 0,
        });
      }
      task.fulfilled = false;
      task.fulfilledAt = null;
      task.redeemCount = Math.max(0, Number(task.redeemCount || 1) - 1);
      task.updatedAt = new Date().toISOString();
      bumpUserVersion();
      saveState(state);
    }
    return sendV1Json(res, 200, {
      success: true,
      data: {
        wish: serializeRewardAsWish(task),
        gold: state.user.stats.gp,
      },
    });
  }

  // Wish / Reward single GET / PUT / PATCH / DELETE
  const v1WishSingle = apiPath.match(/^\/wishes\/([^/]+)$/);
  if (v1WishSingle) {
    const wishId = decodeURIComponent(v1WishSingle[1]);
    const idx = state.tasks.findIndex((t) => t._id === wishId && t.type === "reward");
    if (method === "GET") {
      if (idx === -1) return sendV1Json(res, 404, { success: false, message: "wish not found" });
      return sendV1Json(res, 200, { success: true, data: serializeRewardAsWish(state.tasks[idx]) });
    }
    if (method === "PUT" || method === "PATCH") {
      if (idx === -1) return sendV1Json(res, 404, { success: false, message: "wish not found" });
      const body = await readBody(req);
      const task = state.tasks[idx];
      if ((body.title ?? body.name) !== undefined) {
        const nextTitle = String(body.title ?? body.name).trim();
        if (!nextTitle) return sendV1Json(res, 400, { success: false, message: "title cannot be empty" });
        task.text = nextTitle;
      }
      if ((body.description ?? body.content ?? body.notes) !== undefined) {
        task.notes = String(body.description ?? body.content ?? body.notes).trim();
      }
      if ((body.price ?? body.cost ?? body.value) !== undefined) {
        const nextPrice = normalizePrice(body.price ?? body.cost ?? body.value);
        if (nextPrice === null) return sendV1Json(res, 400, { success: false, message: "price must be a non-negative number" });
        task.value = nextPrice;
      }
      task.updatedAt = new Date().toISOString();
      bumpUserVersion();
      saveState(state);
      return sendV1Json(res, 200, { success: true, data: serializeRewardAsWish(task) });
    }
    if (method === "DELETE") {
      if (idx === -1) return sendV1Json(res, 404, { success: false, message: "wish not found" });
      state.tasks.splice(idx, 1);
      state.user.tasksOrder.rewards = (state.user.tasksOrder.rewards || []).filter((id) => id !== wishId);
      bumpUserVersion();
      saveState(state);
      return sendV1Json(res, 200, {
        success: true,
        data: { deleted: true, id: wishId },
      });
    }
  }

  return sendV1Json(res, 404, { success: false, message: "endpoint not found" });
}

const server = http.createServer(async (req, res) => {
  res._req = req;
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    if (parsedUrl.pathname === '/api/v1' || parsedUrl.pathname.startsWith('/api/v1/')) {
      await handleLlmApi(req, res, parsedUrl);
      return;
    }
    if (parsedUrl.pathname.startsWith('/api/v3/') || parsedUrl.pathname.startsWith('/api/v4/')) {
      await handleApi(req, res, parsedUrl);
      return;
    }
    if (parsedUrl.pathname === '/logout-server') {
      res.writeHead(302, { Location: '/' });
      res.end();
      return;
    }
    serveStaticFile(req, res, parsedUrl.pathname);
  } catch (err) {
    console.error('[pi-server] error:', err);
    sendJson(res, 500, { success: false, message: err.message || 'Internal Server Error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Habitica Lite Server listening at http://${HOST}:${PORT}`);
  console.log(`State JSON: ${STATE_FILE}`);
  console.log(`Static dist: ${fs.existsSync(DIST_DIR) ? DIST_DIR : '(not built yet)'}`);
});
