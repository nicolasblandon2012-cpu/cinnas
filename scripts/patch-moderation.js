const fs = require("fs");
const path = require("path");

const modPath = path.join(__dirname, "..", "systems", "moderation.js");
const genPath = path.join(__dirname, "..", "systems", "moderation-generated.js");

let mod = fs.readFileSync(modPath, "utf8");
let gen = fs.readFileSync(genPath, "utf8");

const aliasMatch = gen.match(/const GENERATED_ALIASES = ([\s\S]+);\s*$/);
if (!aliasMatch) throw new Error("GENERATED_ALIASES not found");

const generatedAliases = eval(aliasMatch[1]);
gen = gen.replace(/\nconst GENERATED_ALIASES = [\s\S]+;\s*$/, "");

if (!mod.includes("modlogsPath")) {
  mod = mod.replace(
    'const warnsPath = path.join(dataPath, "warns.json");',
    `const warnsPath = path.join(dataPath, "warns.json");
const modlogsPath = path.join(dataPath, "modlogs.json");
const notesPath = path.join(dataPath, "modnotes.json");
const strikesPath = path.join(dataPath, "strikes.json");
const blacklistPath = path.join(dataPath, "modblacklist.json");
const roleBackupPath = path.join(dataPath, "rolebackups.json");
const modConfigPath = path.join(dataPath, "modconfig.json");`
  );

  mod = mod.replace(
    `let warns = loadJSON(
  warnsPath,
  {}
);`,
    `let warns = loadJSON(
  warnsPath,
  {}
);

let modlogs = loadJSON(modlogsPath, {});
let modnotes = loadJSON(notesPath, {});
let strikes = loadJSON(strikesPath, {});
let modblacklist = loadJSON(blacklistPath, {});
let roleBackups = loadJSON(roleBackupPath, {});
let modconfig = loadJSON(modConfigPath, {
  jailRoleId: null,
  quarantineRoleId: null
});`
  );
}

const helpersStart = gen.indexOf("// EXTRA HELPERS");
const commandsStart = gen.indexOf("// HACKBAN");
const helpersBlock = gen.slice(helpersStart, commandsStart);

if (!mod.includes("function logModAction")) {
  mod = mod.replace(
    "// ─────────────────────────────────────\n// BASIC HELPERS",
    helpersBlock.trim() +
      "\n\n// ─────────────────────────────────────\n// BASIC HELPERS"
  );
}

const commandsBlock = gen.slice(commandsStart);

if (!mod.includes("async function hackban")) {
  mod = mod.replace(
    "// ─────────────────────────────────────\n// MODERATION ROUTER",
    commandsBlock.trim() +
      "\n\n// ─────────────────────────────────────\n// MODERATION ROUTER"
  );
}

const baseAliases = {
  masskick: { type: "mass", handler: "masskick" },
  massban: { type: "mass", handler: "massban" },
  masstimeout: { type: "mass", handler: "masstimeout" },
  massmute: { type: "mass", handler: "masstimeout" },
  massuntimeout: { type: "mass", handler: "massuntimeout" },
  massunmute: { type: "mass", handler: "massuntimeout" },
  masswarn: { type: "mass", handler: "masswarn" },
  massrole: { type: "mass", handler: "massRole" },
  massaddrole: { type: "mass", handler: "massRole" },
  massremoverole: { type: "mass", handler: "massRemoveRole" },
  "massremove-role": { type: "mass", handler: "massRemoveRole" },
  massunban: { type: "mass", handler: "massunban" },
  lock: { type: "noMember", handler: "lock" },
  unlock: { type: "noMember", handler: "unlock" },
  slowmode: { type: "noMember", handler: "slowmode" },
  banlist: { type: "noMember", handler: "banlist" },
  bans: { type: "noMember", handler: "banlist" },
  muted: { type: "noMember", handler: "muted" },
  timeouts: { type: "noMember", handler: "muted" },
  purge: { type: "noMember", handler: "purge" },
  clear: { type: "noMember", handler: "purge" },
  unban: { type: "noMember", handler: "unban" },
  warn: { type: "member", handler: "warn", reason: true },
  warnings: { type: "member", handler: "warnings" },
  warns: { type: "member", handler: "warnings" },
  unwarn: { type: "member", handler: "unwarn", passArgs: true },
  clearwarns: { type: "member", handler: "clearwarns" },
  clearwarnings: { type: "member", handler: "clearwarns" },
  kick: { type: "member", handler: "kick", reason: true },
  ban: { type: "member", handler: "ban", reason: true },
  softban: { type: "member", handler: "softban", reason: true },
  timeout: { type: "member", handler: "timeout", passArgs: true },
  mute: { type: "member", handler: "timeout", passArgs: true },
  untimeout: { type: "member", handler: "untimeout" },
  unmute: { type: "member", handler: "untimeout" },
  tempban: { type: "member", handler: "tempban", passArgs: true },
  nick: { type: "member", handler: "nick", passArgs: true },
  resetnick: { type: "member", handler: "resetnick" },
  resetnickname: { type: "member", handler: "resetnick" },
  role: { type: "member", handler: "addRole", passArgs: true },
  addrole: { type: "member", handler: "addRole", passArgs: true },
  "remove-role": { type: "member", handler: "removeRole", passArgs: true },
  removerole: { type: "member", handler: "removeRole", passArgs: true },
  delwarn: { type: "member", handler: "unwarn", passArgs: true },
  removewarn: { type: "member", handler: "unwarn", passArgs: true },
  warnremove: { type: "member", handler: "unwarn", passArgs: true },
  listwarns: { type: "member", handler: "warnings" },
  softkick: { type: "member", handler: "kick", reason: true },
  setnick: { type: "member", handler: "nick", passArgs: true },
  tempmute: { type: "member", handler: "timeout", passArgs: true },
  giverole: { type: "member", handler: "addRole", passArgs: true },
  takerole: { type: "member", handler: "removeRole", passArgs: true },
  forcenick: { type: "member", handler: "nick", passArgs: true },
  setnickname: { type: "member", handler: "nick", passArgs: true }
};

const allAliases = { ...baseAliases, ...generatedAliases };

const globalHandlersBlock = `const COMMAND_ALIASES = ${JSON.stringify(allAliases, null, 2)};

const globalHandlers = {
  lock,
  unlock,
  slowmode,
  banlist,
  muted,
  purge,
  unban,
  warn,
  warnings,
  unwarn,
  clearwarns,
  kick,
  ban,
  softban,
  timeout,
  untimeout,
  tempban,
  nick,
  resetnick,
  addRole,
  removeRole,
  masskick,
  massban,
  masstimeout,
  massuntimeout,
  masswarn,
  massRole,
  massRemoveRole,
  massunban,
  hackban,
  shadowban,
  baninfo,
  kickbot,
  banbot,
  vmute,
  vunmute,
  deafen,
  undeafen,
  disconnect,
  move,
  jail,
  unjail,
  quarantine,
  unquarantine,
  blacklist,
  unblacklist,
  note,
  notes,
  removenote,
  clearnotes,
  strike,
  strikes,
  removestrike,
  clearstrikes,
  whois,
  roleinfo,
  roles,
  permissions,
  warnscount,
  strip,
  restore,
  togglerole,
  extendtimeout,
  reducetimeout,
  permamute,
  freeze,
  unfreeze,
  verify,
  unverify,
  report,
  setjailrole,
  setqrole,
  modlogsCmd,
  blacklistlist,
  modstats,
  modleaderboard,
  hide,
  unhide,
  hidechannel,
  unhidechannel,
  nsfw,
  sfw,
  marknsfw,
  unmarknsfw,
  lockvoice,
  unlockvoice,
  vlock,
  vunlock,
  readonly,
  readwrite,
  ronly,
  topic,
  settopic,
  cleartopic,
  rename,
  renamechannel,
  lockdown,
  unlockdown,
  raidmode,
  antiraid,
  lockchannel,
  unlockchannel,
  slowmodeoff,
  clearslowmode,
  timeoutlist,
  untempban,
  channelinfo,
  ci,
  purgeuser,
  purgebots,
  purgeembeds,
  purgeattachments,
  purgelinks,
  purgehuman,
  purgemedia,
  purgestickers,
  purgeemoji,
  purgepins,
  massnick,
  massdeafen,
  massundeafen,
  massvmute,
  massvunmute,
  massdisconnect,
  massjail,
  massunjail,
  massquarantine,
  massunquarantine,
  massblacklist,
  massunblacklist,
  masstempban,
  massstrip,
  massnote,
  massstrike,
  kickbots,
  banbots,
  muteall,
  unmuteall,
  deafenall,
  undeafenall
};`;

const newRouter = `async function handleModeration(message) {
  if (message.author.bot) return false;
  if (!message.guild) return false;
  if (!message.content.startsWith(PREFIX)) return false;

  const rawArgs = message.content.slice(PREFIX.length).trim().split(/\\s+/);
  if (!rawArgs.length) return false;

  const command = rawArgs.shift().toLowerCase();
  const route = COMMAND_ALIASES[command];
  if (!route) return false;

  if (route.type === "mass") {
    return globalHandlers[route.handler](message, rawArgs);
  }

  if (route.type === "noMember") {
    return globalHandlers[route.handler](message, rawArgs);
  }

  let member = null;

  if (rawArgs[0]) {
    member = await getMember(message, rawArgs[0]);
    if (member) rawArgs.shift();
  }

  const args = rawArgs;
  const reason = getReason(args);
  const handler = globalHandlers[route.handler];

  if (route.passArgs) {
    return handler(message, member, args);
  }

  if (route.reason) {
    return handler(message, member, reason);
  }

  return handler(message, member, args);
}`;

mod = mod.replace(
  /async function handleModeration\([\s\S]*?\n}\n\nmodule\.exports/,
  globalHandlersBlock + "\n\n" + newRouter + "\n\nmodule.exports"
);

fs.writeFileSync(modPath, mod);
console.log("Patched moderation.js");
console.log("Total command aliases:", Object.keys(allAliases).length);
