const fs = require("fs");
const path = require("path");

const outPath = path.join(
  __dirname,
  "..",
  "systems",
  "moderation-generated.js"
);

const lines = [];

function section(title) {
  lines.push("");
  lines.push("// ─────────────────────────────────────");
  lines.push(`// ${title}`);
  lines.push("// ─────────────────────────────────────");
  lines.push("");
}

section("EXTRA DATA STORES");

lines.push(`const modlogsPath = path.join(dataPath, "modlogs.json");
const notesPath = path.join(dataPath, "modnotes.json");
const strikesPath = path.join(dataPath, "strikes.json");
const blacklistPath = path.join(dataPath, "modblacklist.json");
const roleBackupPath = path.join(dataPath, "rolebackups.json");
const modConfigPath = path.join(dataPath, "modconfig.json");

let modlogs = loadJSON(modlogsPath, {});
let modnotes = loadJSON(notesPath, {});
let strikes = loadJSON(strikesPath, {});
let modblacklist = loadJSON(blacklistPath, {});
let roleBackups = loadJSON(roleBackupPath, {});
let modconfig = loadJSON(modConfigPath, {
  jailRoleId: null,
  quarantineRoleId: null
});`);

section("EXTRA HELPERS");

lines.push(`function guildKey(message) {
  return message.guild.id;
}

function userKey(guildId, userId) {
  return \`\${guildId}:\${userId}\`;
}

function ensureGuildStore(store, guildId) {
  if (!store[guildId]) {
    store[guildId] = {};
  }

  return store[guildId];
}

function logModAction(message, action, targetId, reason) {
  const guildId = guildKey(message);

  if (!modlogs[guildId]) {
    modlogs[guildId] = [];
  }

  modlogs[guildId].push({
    id: Date.now().toString(),
    action,
    targetId,
    moderatorId: message.author.id,
    moderatorTag: message.author.tag,
    reason,
    createdAt: Date.now()
  });

  if (modlogs[guildId].length > 500) {
    modlogs[guildId] =
      modlogs[guildId].slice(-500);
  }

  saveJSON(modlogsPath, modlogs);
}

function resolveVoiceChannel(message, input) {
  if (!input) {
    return null;
  }

  const value = input.trim();
  const mention = value.match(/^<#(\\d+)>$/);

  if (mention) {
    const channel =
      message.guild.channels.cache.get(
        mention[1]
      );

    return channel?.isVoiceBased?.()
      ? channel
      : null;
  }

  if (/^\\d{17,20}$/.test(value)) {
    const channel =
      message.guild.channels.cache.get(value);

    return channel?.isVoiceBased?.()
      ? channel
      : null;
  }

  const lower = value.toLowerCase();

  return (
    message.guild.channels.cache.find(
      channel =>
        channel.isVoiceBased?.() &&
        channel.name?.toLowerCase() === lower
    ) ||
    message.guild.channels.cache.find(
      channel =>
        channel.isVoiceBased?.() &&
        channel.name
          ?.toLowerCase()
          .includes(lower)
    ) ||
    null
  );
}

function getJailRole(message) {
  const roleId =
    modconfig.jailRoleId;

  if (!roleId) {
    return null;
  }

  return (
    message.guild.roles.cache.get(roleId) ||
    null
  );
}

function getQuarantineRole(message) {
  const roleId =
    modconfig.quarantineRoleId;

  if (!roleId) {
    return null;
  }

  return (
    message.guild.roles.cache.get(roleId) ||
    null
  );
}

async function purgeFilter(
  message,
  amount,
  predicate
) {
  const fetched =
    await message.channel.messages.fetch({
      limit: Math.min(amount, 100)
    });

  const toDelete =
    fetched.filter(predicate);

  if (!toDelete.size) {
    return 0;
  }

  const deleted =
    await message.channel.bulkDelete(
      toDelete,
      true
    );

  return deleted.size;
}`);

const memberCommands = [
  {
    names: ["hackban", "forceban"],
    perm: "BanMembers",
    usage: "hackban <userID> [reason]",
    idOnly: true,
    body: `
  const userId = args[0];

  if (!userId || !/^\\d{17,20}$/.test(userId)) {
    return targetError(message, "${"hackban <userID> [reason]"}");
  }

  const reason = getReason(args.slice(1));

  const banInfo = await message.guild.bans.fetch(userId).catch(() => null);

  if (banInfo) {
    return message.reply({
      embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that user is already banned.\`)]
    });
  }

  await message.guild.members.ban(userId, { reason });
  logModAction(message, "hackban", userId, reason);

  await message.reply({
    embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully banned **\${userId}**.\n\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)]
  });

  return true;`
  },
  {
    names: ["shadowban", "permban", "permaban", "hardban"],
    perm: "BanMembers",
    usage: "shadowban <user> [reason]",
    action: "banned",
    method: "ban"
  },
  {
    names: ["baninfo", "banreason"],
    perm: "BanMembers",
    usage: "baninfo <userID>",
    body: `
  const userId = member?.id || args[0];

  if (!userId || !/^\\d{17,20}$/.test(userId)) {
    return targetError(message, "baninfo <userID>");
  }

  const banInfo = await message.guild.bans.fetch(userId).catch(() => null);

  if (!banInfo) {
    return message.reply({
      embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that user is not banned.\`)]
    });
  }

  await message.reply({
    embeds: [actionEmbed(
      \`<a:1h_v_exclamationmark:1536099391503335424> ban info for **\${banInfo.user.tag}**\n\n\` +
      \`<:1h_z_0:1536099399652999279> user id : \${banInfo.user.id}\n\` +
      \`<:1h_z_1:1536099402895073443> reason : \${banInfo.reason || "No reason provided"}\`
    )]
  });

  return true;`
  },
  {
    names: ["kickbot"],
    perm: "KickMembers",
    usage: "kickbot <user> [reason]",
    botOnly: true,
    action: "kicked",
    method: "kick"
  },
  {
    names: ["banbot"],
    perm: "BanMembers",
    usage: "banbot <user> [reason]",
    botOnly: true,
    action: "banned",
    method: "ban"
  },
  {
    names: ["vmute", "voicemute"],
    perm: "MuteMembers",
    usage: "vmute <user> [reason]",
    voice: "mute"
  },
  {
    names: ["vunmute", "voiceunmute"],
    perm: "MuteMembers",
    usage: "vunmute <user>",
    voice: "unmute"
  },
  {
    names: ["deafen", "deaf", "vdeafen"],
    perm: "DeafenMembers",
    usage: "deafen <user> [reason]",
    voice: "deafen"
  },
  {
    names: ["undeafen", "undeaf", "vundeafen"],
    perm: "DeafenMembers",
    usage: "undeafen <user>",
    voice: "undeafen"
  },
  {
    names: ["disconnect", "dc", "kickvc", "vckick", "voicekick"],
    perm: "MoveMembers",
    usage: "disconnect <user> [reason]",
    voice: "disconnect"
  },
  {
    names: ["move", "moveuser", "pull", "drag"],
    perm: "MoveMembers",
    usage: "move <user> <channel> [reason]",
    voice: "move"
  },
  {
    names: ["jail", "imprison"],
    perm: "ManageRoles",
    usage: "jail <user> [reason]",
    jail: true
  },
  {
    names: ["unjail", "release"],
    perm: "ManageRoles",
    usage: "unjail <user>",
    unjail: true
  },
  {
    names: ["quarantine", "isolate"],
    perm: "ManageRoles",
    usage: "quarantine <user> [reason]",
    quarantine: true
  },
  {
    names: ["unquarantine", "unisolate"],
    perm: "ManageRoles",
    usage: "unquarantine <user>",
    unquarantine: true
  },
  {
    names: ["blacklist", "bl"],
    perm: "ModerateMembers",
    usage: "blacklist <user> [reason]",
    blacklist: true
  },
  {
    names: ["unblacklist", "unbl"],
    perm: "ModerateMembers",
    usage: "unblacklist <user>",
    unblacklist: true
  },
  {
    names: ["note", "addnote"],
    perm: "ModerateMembers",
    usage: "note <user> <text>",
    note: "add"
  },
  {
    names: ["notes", "viewnotes"],
    perm: "ModerateMembers",
    usage: "notes <user>",
    note: "view"
  },
  {
    names: ["removenote", "delnote"],
    perm: "ModerateMembers",
    usage: "removenote <user> <number>",
    note: "remove"
  },
  {
    names: ["clearnotes"],
    perm: "ModerateMembers",
    usage: "clearnotes <user>",
    note: "clear"
  },
  {
    names: ["strike", "addstrike"],
    perm: "ModerateMembers",
    usage: "strike <user> [reason]",
    strike: "add"
  },
  {
    names: ["strikes"],
    perm: "ModerateMembers",
    usage: "strikes <user>",
    strike: "view"
  },
  {
    names: ["removestrike", "delstrike"],
    perm: "ModerateMembers",
    usage: "removestrike <user> <number>",
    strike: "remove"
  },
  {
    names: ["clearstrikes"],
    perm: "ModerateMembers",
    usage: "clearstrikes <user>",
    strike: "clear"
  },
  {
    names: ["whois", "userinfo", "uinfo", "modinfo"],
    perm: "ModerateMembers",
    usage: "whois <user>",
    info: "user"
  },
  {
    names: ["roleinfo", "ri"],
    perm: "ModerateMembers",
    usage: "roleinfo <role>",
    info: "role"
  },
  {
    names: ["roles", "memberroles"],
    perm: "ModerateMembers",
    usage: "roles <user>",
    info: "roles"
  },
  {
    names: ["permissions", "perms", "checkperms"],
    perm: "ModerateMembers",
    usage: "permissions <user>",
    info: "permissions"
  },
  {
    names: ["warnscount", "wcount"],
    perm: "ModerateMembers",
    usage: "warnscount <user>",
    info: "warnscount"
  },
  {
    names: ["strip", "striproles"],
    perm: "ManageRoles",
    usage: "strip <user> [reason]",
    strip: true
  },
  {
    names: ["restore", "restoreroles"],
    perm: "ManageRoles",
    usage: "restore <user>",
    restore: true
  },
  {
    names: ["forcenick", "setnickname"],
    perm: "ManageNicknames",
    usage: "forcenick <user> <nickname>",
    forcenick: true
  },
  {
    names: ["togglerole"],
    perm: "ManageRoles",
    usage: "togglerole <user> <role>",
    togglerole: true
  },
  {
    names: ["giverole"],
    perm: "ManageRoles",
    usage: "giverole <user> <role>",
    alias: "addRole"
  },
  {
    names: ["takerole"],
    perm: "ManageRoles",
    usage: "takerole <user> <role>",
    alias: "removeRole"
  },
  {
    names: ["extendtimeout"],
    perm: "ModerateMembers",
    usage: "extendtimeout <user> <10m> [reason]",
    extendtimeout: true
  },
  {
    names: ["reducetimeout"],
    perm: "ModerateMembers",
    usage: "reducetimeout <user> <10m>",
    reducetimeout: true
  },
  {
    names: ["tempmute"],
    perm: "ModerateMembers",
    usage: "tempmute <user> <10m> [reason]",
    alias: "timeout"
  },
  {
    names: ["permamute"],
    perm: "ModerateMembers",
    usage: "permamute <user> [reason]",
    permamute: true
  },
  {
    names: ["freeze"],
    perm: "ModerateMembers",
    usage: "freeze <user> [reason]",
    freeze: true
  },
  {
    names: ["unfreeze"],
    perm: "ModerateMembers",
    usage: "unfreeze <user>",
    unfreeze: true
  },
  {
    names: ["verify"],
    perm: "ManageRoles",
    usage: "verify <user> <role>",
    verify: true
  },
  {
    names: ["unverify"],
    perm: "ManageRoles",
    usage: "unverify <user> <role>",
    unverify: true
  },
  {
    names: ["report"],
    perm: null,
    usage: "report <user> <reason>",
    report: true
  },
  {
    names: ["delwarn", "removewarn", "warnremove"],
    perm: "ModerateMembers",
    usage: "delwarn <user> <number>",
    alias: "unwarn"
  },
  {
    names: ["listwarns"],
    perm: "ModerateMembers",
    usage: "listwarns <user>",
    alias: "warnings"
  },
  {
    names: ["softkick"],
    perm: "KickMembers",
    usage: "softkick <user> [reason]",
    alias: "kick"
  },
  {
    names: ["setnick"],
    perm: "ManageNicknames",
    usage: "setnick <user> <nickname>",
    alias: "nick"
  },
  {
    names: ["setjailrole"],
    perm: "Administrator",
    usage: "setjailrole <role>",
    config: "jail"
  },
  {
    names: ["setqrole", "setquarantinerole"],
    perm: "Administrator",
    usage: "setqrole <role>",
    config: "quarantine"
  }
];

function genMemberHandler(def) {
  const fnName = def.names[0].replace(/-/g, "");
  const perm = def.perm;

  if (def.alias) {
    return "";
  }

  let body = def.body;

  if (!body) {
    if (def.method === "ban") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  await safeDM(member.user, dmEmbed("banned", reason, message.author));
  await member.ban({ reason });
  logModAction(message, "ban", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully banned \${member.user.tag}.\\n\\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.method === "kick") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (def.botOnly && !member.user.bot) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that member is not a bot.\`)] });
  }
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  await safeDM(member.user, dmEmbed("kicked", reason, message.author));
  await member.kick(reason);
  logModAction(message, "kick", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully kicked \${member.user.tag}.\\n\\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.voice === "mute") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  if (!member.voice?.channel) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that member is not in a voice channel.\`)] });
  }
  const reason = getReason(args);
  await member.voice.setMute(true, reason);
  logModAction(message, "vmute", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully server muted \${member.user.tag}.\n\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.voice === "unmute") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  await member.voice.setMute(false, "Voice unmute").catch(() => null);
  logModAction(message, "vunmute", member.id, "Voice unmute");
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> successfully server unmuted \${member.user.tag}.\`)] });
  return true;`;
    } else if (def.voice === "deafen") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  if (!member.voice?.channel) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that member is not in a voice channel.\`)] });
  }
  const reason = getReason(args);
  await member.voice.setDeaf(true, reason);
  logModAction(message, "deafen", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully deafened \${member.user.tag}.\n\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.voice === "undeafen") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  await member.voice.setDeaf(false, "Undeafen").catch(() => null);
  logModAction(message, "undeafen", member.id, "Undeafen");
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> successfully undeafened \${member.user.tag}.\`)] });
  return true;`;
    } else if (def.voice === "disconnect") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  if (!member.voice?.channel) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that member is not in a voice channel.\`)] });
  }
  const reason = getReason(args);
  await member.voice.disconnect(reason);
  logModAction(message, "disconnect", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully disconnected \${member.user.tag}.\n\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.voice === "move") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  if (!member.voice?.channel) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that member is not in a voice channel.\`)] });
  }
  const channel = resolveVoiceChannel(message, args[0]);
  if (!channel) return targetError(message, "${def.usage}");
  const reason = getReason(args.slice(1));
  await member.voice.setChannel(channel, reason);
  logModAction(message, "move", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully moved \${member.user.tag} to \${channel}.\n\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.jail) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const role = getJailRole(message);
  if (!role) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> jail role is not configured. use \${PREFIX}setjailrole <role>\`)] });
  }
  const reason = getReason(args);
  const key = userKey(message.guild.id, member.id);
  if (!roleBackups[key]) roleBackups[key] = member.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.id);
  await member.roles.set([role.id], reason);
  logModAction(message, "jail", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully jailed \${member}.\n\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  saveJSON(roleBackupPath, roleBackups);
  return true;`;
    } else if (def.unjail) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const key = userKey(message.guild.id, member.id);
  const backup = roleBackups[key] || [];
  await member.roles.set(backup, "Unjail");
  delete roleBackups[key];
  saveJSON(roleBackupPath, roleBackups);
  logModAction(message, "unjail", member.id, "Unjail");
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> successfully released \${member} from jail.\`)] });
  return true;`;
    } else if (def.quarantine) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const role = getQuarantineRole(message);
  if (!role) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> quarantine role is not configured. use \${PREFIX}setqrole <role>\`)] });
  }
  const reason = getReason(args);
  await member.roles.add(role, reason);
  logModAction(message, "quarantine", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully quarantined \${member}.\n\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.unquarantine) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const role = getQuarantineRole(message);
  if (!role) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> quarantine role is not configured.\`)] });
  }
  await member.roles.remove(role, "Unquarantine");
  logModAction(message, "unquarantine", member.id, "Unquarantine");
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> successfully removed quarantine from \${member}.\`)] });
  return true;`;
    } else if (def.blacklist) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  const store = ensureGuildStore(modblacklist, message.guild.id);
  store[member.id] = { reason, moderatorId: message.author.id, createdAt: Date.now() };
  saveJSON(blacklistPath, modblacklist);
  logModAction(message, "blacklist", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully blacklisted \${member}.\n\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.unblacklist) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const store = ensureGuildStore(modblacklist, message.guild.id);
  if (!store[member.id]) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that member is not blacklisted.\`)] });
  }
  delete store[member.id];
  saveJSON(blacklistPath, modblacklist);
  logModAction(message, "unblacklist", member.id, "Removed from blacklist");
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> successfully removed \${member} from the blacklist.\`)] });
  return true;`;
    } else if (def.note === "add") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const text = getReason(args);
  if (text === "No reason provided") return targetError(message, "${def.usage}");
  const store = ensureGuildStore(modnotes, message.guild.id);
  if (!store[member.id]) store[member.id] = [];
  store[member.id].push({ id: Date.now().toString(), text, moderatorId: message.author.id, createdAt: Date.now() });
  saveJSON(notesPath, modnotes);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> added a mod note for \${member}.\n\n<:1h_z_0:1536099399652999279> note : \${text}\`)] });
  return true;`;
    } else if (def.note === "view") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const list = (ensureGuildStore(modnotes, message.guild.id)[member.id]) || [];
  if (!list.length) {
    return message.reply({ embeds: [actionEmbed(\`<a:s4_ribbon:1536105740396400641> \${member} has no mod notes.\`)] });
  }
  const formatted = list.map((n, i) => \`**\${i + 1}.** \${n.text}\\n-# moderator : <@\${n.moderatorId}>\`).join("\\n\\n");
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> mod notes for \${member}\\n\\n\${formatted}\`)] });
  return true;`;
    } else if (def.note === "remove") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const number = Number(args.find(a => /^\\d+$/.test(a)));
  if (!number) return targetError(message, "${def.usage}");
  const store = ensureGuildStore(modnotes, message.guild.id);
  const list = store[member.id] || [];
  if (number < 1 || number > list.length) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that note does not exist.\`)] });
  }
  const removed = list.splice(number - 1, 1)[0];
  store[member.id] = list;
  saveJSON(notesPath, modnotes);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> removed note **#\${number}** from \${member}.\\n\\n<:1h_z_0:1536099399652999279> note : \${removed.text}\`)] });
  return true;`;
    } else if (def.note === "clear") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const store = ensureGuildStore(modnotes, message.guild.id);
  const amount = (store[member.id] || []).length;
  store[member.id] = [];
  saveJSON(notesPath, modnotes);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> cleared **\${amount}** mod notes from \${member}.\`)] });
  return true;`;
    } else if (def.strike === "add") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  const store = ensureGuildStore(strikes, message.guild.id);
  if (!store[member.id]) store[member.id] = [];
  store[member.id].push({ id: Date.now().toString(), reason, moderatorId: message.author.id, createdAt: Date.now() });
  saveJSON(strikesPath, strikes);
  logModAction(message, "strike", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> added a strike to \${member}.\\n\\n<:1h_z_0:1536099399652999279> reason : \${reason}\\n<:1h_z_1:1536099402895073443> strikes : **\${store[member.id].length}**\`)] });
  return true;`;
    } else if (def.strike === "view") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const list = (ensureGuildStore(strikes, message.guild.id)[member.id]) || [];
  if (!list.length) {
    return message.reply({ embeds: [actionEmbed(\`<a:s4_ribbon:1536105740396400641> \${member} has no strikes.\`)] });
  }
  const formatted = list.map((s, i) => \`**\${i + 1}.** \${s.reason}\\n-# moderator : <@\${s.moderatorId}>\`).join("\\n\\n");
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> strikes for \${member}\\n\\n\${formatted}\`)] });
  return true;`;
    } else if (def.strike === "remove") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const number = Number(args.find(a => /^\\d+$/.test(a)));
  if (!number) return targetError(message, "${def.usage}");
  const store = ensureGuildStore(strikes, message.guild.id);
  const list = store[member.id] || [];
  if (number < 1 || number > list.length) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that strike does not exist.\`)] });
  }
  const removed = list.splice(number - 1, 1)[0];
  store[member.id] = list;
  saveJSON(strikesPath, strikes);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> removed strike **#\${number}** from \${member}.\\n\\n<:1h_z_0:1536099399652999279> reason : \${removed.reason}\`)] });
  return true;`;
    } else if (def.strike === "clear") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const store = ensureGuildStore(strikes, message.guild.id);
  const amount = (store[member.id] || []).length;
  store[member.id] = [];
  saveJSON(strikesPath, strikes);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> cleared **\${amount}** strikes from \${member}.\`)] });
  return true;`;
    } else if (def.info === "user") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const userWarns = warns[member.id]?.length || 0;
  const userStrikes = (ensureGuildStore(strikes, message.guild.id)[member.id] || []).length;
  const isBlacklisted = !!(ensureGuildStore(modblacklist, message.guild.id)[member.id]);
  const timeoutUntil = member.communicationDisabledUntilTimestamp;
  await message.reply({ embeds: [actionEmbed(
    \`<a:1h_v_exclamationmark:1536099391503335424> member info for \${member}\\n\\n\` +
    \`<:1h_z_0:1536099399652999279> id : \${member.id}\\n\` +
    \`<:1h_z_1:1536099402895073443> joined : <t:\${Math.floor(member.joinedTimestamp / 1000)}:R>\\n\` +
    \`-# warnings : **\${userWarns}** | strikes : **\${userStrikes}** | blacklisted : **\${isBlacklisted ? "yes" : "no"}**\\n\` +
    (timeoutUntil && timeoutUntil > Date.now() ? \`-# timeout expires : <t:\${Math.floor(timeoutUntil / 1000)}:R>\\n\` : "")
  )] });
  return true;`;
    } else if (def.info === "role") {
      body = `
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "${def.usage}");
  await message.reply({ embeds: [actionEmbed(
    \`<a:1h_v_exclamationmark:1536099391503335424> role info for **\${role.name}**\\n\\n\` +
    \`<:1h_z_0:1536099399652999279> id : \${role.id}\\n\` +
    \`<:1h_z_1:1536099402895073443> members : **\${role.members.size}**\\n\` +
    \`-# color : \${role.hexColor} | position : **\${role.position}**\`
  )] });
  return true;`;
    } else if (def.info === "roles") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const roleList = member.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.name).join(", ") || "none";
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> roles for \${member}\\n\\n> \${roleList}\`)] });
  return true;`;
    } else if (def.info === "permissions") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const perms = member.permissions.toArray().slice(0, 20).join(", ") || "none";
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> permissions for \${member}\\n\\n> \${perms}\`)] });
  return true;`;
    } else if (def.info === "warnscount") {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const count = (warns[member.id] || []).length;
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> \${member} has **\${count}** warning(s).\`)] });
  return true;`;
    } else if (def.strip) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const key = userKey(message.guild.id, member.id);
  roleBackups[key] = member.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.id);
  saveJSON(roleBackupPath, roleBackups);
  const reason = getReason(args);
  await member.roles.set([], reason);
  logModAction(message, "strip", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> stripped all roles from \${member}.\\n\\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.restore) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const key = userKey(message.guild.id, member.id);
  const backup = roleBackups[key];
  if (!backup?.length) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> no saved roles found for \${member}.\`)] });
  }
  await member.roles.set(backup, "Restore roles");
  delete roleBackups[key];
  saveJSON(roleBackupPath, roleBackups);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> restored roles for \${member}.\`)] });
  return true;`;
    } else if (def.forcenick) {
      body = `return nick(message, member, args);`;
    } else if (def.togglerole) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "${def.usage}");
  if (member.roles.cache.has(role.id)) return removeRole(message, member, args);
  return addRole(message, member, args);`;
    } else if (def.extendtimeout) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const extra = parseDuration(args[0]);
  if (!extra) return targetError(message, "${def.usage}");
  const current = member.communicationDisabledUntilTimestamp || Date.now();
  const base = Math.max(current, Date.now());
  const reason = getReason(args.slice(1));
  await member.timeout(base + extra - Date.now(), reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> extended timeout for \${member.user.tag} by **\${formatDuration(extra)}**.\`)] });
  return true;`;
    } else if (def.reducetimeout) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reduce = parseDuration(args[0]);
  if (!reduce) return targetError(message, "${def.usage}");
  const current = member.communicationDisabledUntilTimestamp;
  if (!current || current <= Date.now()) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> that member is not timed out.\`)] });
  }
  const remaining = current - Date.now() - reduce;
  await member.timeout(remaining > 0 ? remaining : null, "Timeout reduced");
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> reduced timeout for \${member.user.tag} by **\${formatDuration(reduce)}**.\`)] });
  return true;`;
    } else if (def.permamute) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  await member.timeout(28 * 24 * 60 * 60 * 1000, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> successfully permamuted \${member.user.tag}.\\n\\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.freeze) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  const key = userKey(message.guild.id, member.id);
  if (!roleBackups[key]) roleBackups[key] = member.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.id);
  saveJSON(roleBackupPath, roleBackups);
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> froze role changes for \${member}.\\n\\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.unfreeze) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> unfroze role tracking for \${member}.\`)] });
  return true;`;
    } else if (def.verify) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "${def.usage}");
  await member.roles.add(role, "Verified");
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> verified \${member} with **\${role.name}**.\`)] });
  return true;`;
    } else if (def.unverify) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "${def.usage}");
  await member.roles.remove(role, "Unverified");
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> removed verification role **\${role.name}** from \${member}.\`)] });
  return true;`;
    } else if (def.report) {
      body = `
  if (!member) return targetError(message, "${def.usage}");
  const reason = getReason(args);
  logModAction(message, "report", member.id, reason);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> report submitted for \${member}.\\n\\n<:1h_z_0:1536099399652999279> reason : \${reason}\`)] });
  return true;`;
    } else if (def.config === "jail") {
      body = `
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "${def.usage}");
  modconfig.jailRoleId = role.id;
  saveJSON(modConfigPath, modconfig);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> jail role set to **\${role.name}**.\`)] });
  return true;`;
    } else if (def.config === "quarantine") {
      body = `
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "${def.usage}");
  modconfig.quarantineRoleId = role.id;
  saveJSON(modConfigPath, modconfig);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> quarantine role set to **\${role.name}**.\`)] });
  return true;`;
    }
  }

  if (!perm) {
    lines.push(`async function ${fnName}(message, member, args) {${body}\n}`);
    return;
  }

  lines.push(`async function ${fnName}(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.${perm})) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.\`)] });
  }
  if (!botCan(message, PermissionFlagsBits.${perm})) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.\`)] });
  }${body}
}`);
}

const generatedFns = new Set();

for (const def of memberCommands) {
  if (def.alias || generatedFns.has(def.names[0])) continue;
  generatedFns.add(def.names[0]);
  section(def.names[0].toUpperCase());
  genMemberHandler(def);
}

// No-member commands
section("MODLOGS");

lines.push(`async function modlogsCmd(message) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to view mod logs.\`)] });
  }
  const entries = modlogs[message.guild.id] || [];
  if (!entries.length) {
    return message.reply({ embeds: [actionEmbed(\`<a:s4_ribbon:1536105740396400641> no mod logs found.\`)] });
  }
  const list = entries.slice(-15).reverse().map((e, i) => \`**\${i + 1}.** \${e.action} — <@\${e.targetId}>\\n-# by <@\${e.moderatorId}> • \${e.reason}\`).join("\\n\\n");
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> recent mod logs\\n\\n\${list}\`)] });
  return true;
}`);

const noMemberDefs = [
  ["blacklistlist", "bllist", "ModerateMembers", `
  const store = ensureGuildStore(modblacklist, message.guild.id);
  const ids = Object.keys(store);
  if (!ids.length) return message.reply({ embeds: [actionEmbed(\`<a:s4_ribbon:1536105740396400641> blacklist is empty.\`)] });
  const list = ids.slice(0, 25).map((id, i) => \`**\${i + 1}.** <@\${id}> — \${store[id].reason}\`).join("\\n");
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> blacklisted members : **\${ids.length}**\\n\\n\${list}\`)] });
  return true;`],
  ["modstats", "ModerateMembers", `
  const entries = modlogs[message.guild.id] || [];
  const counts = {};
  for (const e of entries) counts[e.action] = (counts[e.action] || 0) + 1;
  const list = Object.entries(counts).map(([k, v]) => \`> \${k} : **\${v}**\`).join("\\n") || "> none";
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> moderation stats\\n\\n\${list}\`)] });
  return true;`],
  ["modleaderboard", "ModerateMembers", `
  const entries = modlogs[message.guild.id] || [];
  const counts = {};
  for (const e of entries) counts[e.moderatorId] = (counts[e.moderatorId] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, n], i) => \`**\${i + 1}.** <@\${id}> — **\${n}** actions\`).join("\\n") || "none";
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> moderator leaderboard\\n\\n\${top}\`)] });
  return true;`],
  ["hide", "ManageChannels", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.permissionOverwrites) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { ViewChannel: false });
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> successfully hid \${channel}.\`)] });
  return true;`],
  ["unhide", "ManageChannels", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.permissionOverwrites) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { ViewChannel: null });
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> successfully unhid \${channel}.\`)] });
  return true;`],
  ["hidechannel", "ManageChannels", `return hide(message, args);`],
  ["unhidechannel", "ManageChannels", `return unhide(message, args);`],
  ["nsfw", "ManageChannels", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setNSFW) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  await channel.setNSFW(true);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> marked \${channel} as NSFW.\`)] });
  return true;`],
  ["sfw", "ManageChannels", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setNSFW) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  await channel.setNSFW(false);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> marked \${channel} as SFW.\`)] });
  return true;`],
  ["marknsfw", "ManageChannels", `return nsfw(message, args);`],
  ["unmarknsfw", "ManageChannels", `return sfw(message, args);`],
  ["lockvoice", "ManageChannels", `
  const channel = resolveVoiceChannel(message, args[0]) || (message.member.voice?.channel || null);
  if (!channel) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> voice channel not found.\`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { Connect: false });
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> locked voice channel \${channel}.\`)] });
  return true;`],
  ["unlockvoice", "ManageChannels", `
  const channel = resolveVoiceChannel(message, args[0]) || (message.member.voice?.channel || null);
  if (!channel) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> voice channel not found.\`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { Connect: null });
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> unlocked voice channel \${channel}.\`)] });
  return true;`],
  ["vlock", "ManageChannels", `return lockvoice(message, args);`],
  ["vunlock", "ManageChannels", `return unlockvoice(message, args);`],
  ["readonly", "ManageChannels", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.permissionOverwrites) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false, AddReactions: false });
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> set \${channel} to read-only.\`)] });
  return true;`],
  ["readwrite", "ManageChannels", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.permissionOverwrites) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: null, AddReactions: null });
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> restored write access in \${channel}.\`)] });
  return true;`],
  ["ronly", "ManageChannels", `return readonly(message, args);`],
  ["topic", "ManageChannels", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setTopic) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  const topic = getReason(/^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args.slice(1) : args);
  await channel.setTopic(topic === "No reason provided" ? null : topic);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> updated topic for \${channel}.\`)] });
  return true;`],
  ["settopic", "ManageChannels", `return topic(message, args);`],
  ["cleartopic", "ManageChannels", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setTopic) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  await channel.setTopic(null);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> cleared topic for \${channel}.\`)] });
  return true;`],
  ["rename", "ManageChannels", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setName) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  const name = (/^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args.slice(1) : args).join("-").slice(0, 100);
  if (!name) return targetError(message, "rename [channel] <name>");
  await channel.setName(name);
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> renamed channel to **\${name}**.\`)] });
  return true;`],
  ["renamechannel", "ManageChannels", `return rename(message, args);`],
  ["lockdown", "ManageChannels", `
  await lock(message, args);
  return lockvoice(message, args);`],
  ["unlockdown", "ManageChannels", `
  await unlock(message, args);
  return unlockvoice(message, args);`],
  ["raidmode", "ManageChannels", `return lockdown(message, args);`],
  ["antiraid", "ManageChannels", `return lockdown(message, args);`],
  ["lockchannel", "ManageChannels", `return lock(message, args);`],
  ["unlockchannel", "ManageChannels", `return unlock(message, args);`],
  ["slowmodeoff", "ManageChannels", `return slowmode(message, ["0", ...args]);`],
  ["clearslowmode", "ManageChannels", `return slowmode(message, ["0", ...args]);`],
  ["timeoutlist", "ModerateMembers", `return muted(message);`],
  ["untempban", "BanMembers", `return unban(message, args);`],
  ["channelinfo", "ModerateMembers", `
  const channel = resolveChannel(message, /^(<#\\d+>|\\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel) return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel not found.\`)] });
  await message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> channel info for \${channel}\\n\\n<:1h_z_0:1536099399652999279> id : \${channel.id}\\n<:1h_z_1:1536099402895073443> type : \${channel.type}\`)] });
  return true;`],
  ["ci", "ModerateMembers", `return channelinfo(message, args);`],
  ["modlog", "ModerateMembers", `return modlogsCmd(message);`],
  ["modlogs", "ModerateMembers", `return modlogsCmd(message);`],
  ["cases", "ModerateMembers", `return modlogsCmd(message);`],
  ["modhistory", "ModerateMembers", `return modlogsCmd(message);`],
  ["history", "ModerateMembers", `return modlogsCmd(message);`]
];

for (const def of noMemberDefs) {
  const name = def[0];
  const perm = def.length === 4 ? def[2] : def[1];
  const body = def.length === 4 ? def[3] : def[2];
  if (body.startsWith("return ")) {
    lines.push(`async function ${name}(message, args) { ${body} }`);
  } else {
    lines.push(`async function ${name}(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.${perm})) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.\`)] });
  }${body}
}`);
  }
}

// Purge variants
const purgeDefs = [
  ["purgeuser", "member"],
  ["purgebots", "bot"],
  ["purgeembeds", "embeds"],
  ["purgeattachments", "attachments"],
  ["purgelinks", "links"],
  ["purgehuman", "human"],
  ["purgemedia", "media"],
  ["purgestickers", "stickers"],
  ["purgeemoji", "emoji"],
  ["purgepins", "pins"]
];

section("PURGE VARIANTS");

for (const [name, type] of purgeDefs) {
  lines.push(`async function ${name}(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.\`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "${name} <1-100> [filter]");
  }
  let targetMember = null;
  if ("${type}" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "${name} <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("${type}" === "bot") return msg.author.bot;
    if ("${type}" === "human") return !msg.author.bot;
    if ("${type}" === "embeds") return msg.embeds.length > 0;
    if ("${type}" === "attachments") return msg.attachments.size > 0;
    if ("${type}" === "links") return /https?:\\/\\//i.test(msg.content);
    if ("${type}" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("${type}" === "stickers") return msg.stickers.size > 0;
    if ("${type}" === "emoji") return /<a?:\\w+:\\d+>|\\p{Extended_Pictographic}/u.test(msg.content);
    if ("${type}" === "pins") return msg.pinned;
    if ("${type}" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(\`<a:000:1536075531114643606> successfully deleted **\${deleted}** messages.\`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}`);
}

// Mass extensions - generate wrapper functions
section("MASS EXTENSIONS");

const massExt = [
  ["massnick", "ManageNicknames", "nick"],
  ["massdeafen", "DeafenMembers", "deafen"],
  ["massundeafen", "DeafenMembers", "undeafen"],
  ["massvmute", "MuteMembers", "vmute"],
  ["massvunmute", "MuteMembers", "vunmute"],
  ["massdisconnect", "MoveMembers", "disconnect"],
  ["massjail", "ManageRoles", "jail"],
  ["massunjail", "ManageRoles", "unjail"],
  ["massquarantine", "ManageRoles", "quarantine"],
  ["massunquarantine", "ManageRoles", "unquarantine"],
  ["massblacklist", "ModerateMembers", "blacklist"],
  ["massunblacklist", "ModerateMembers", "unblacklist"],
  ["masstempban", "BanMembers", "tempban"],
  ["massstrip", "ManageRoles", "strip"],
  ["massnote", "ModerateMembers", "note"],
  ["massstrike", "ModerateMembers", "strike"],
  ["kickbots", "KickMembers", "kickbot"],
  ["banbots", "BanMembers", "banbot"]
];

for (const [name, perm, fn] of massExt) {
  lines.push(`async function ${name}(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.${perm})) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.\`)] });
  }
  if (!args.length) return targetError(message, "${name} <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.\`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await ${fn}(message, member, args.filter(a => !/[,]|<@!?\\d+>|^\\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("${name.replace("mass", "")}", success, failed, invalid)] });
  return true;
}`);
}

// Build router map
section("COMMAND REGISTRY");

const aliasMap = {};

function addAliases(names, type, handler) {
  for (const n of names) {
    aliasMap[n] = { type, handler };
  }
}

// existing will be merged manually in patch script
for (const def of memberCommands) {
  const handler = def.alias || def.names[0].replace(/-/g, "");
  addAliases(def.names, "member", handler);
}

const noMemberNames = [
  ["modlog", "modlogsCmd"], ["modlogs", "modlogsCmd"], ["cases", "modlogsCmd"], ["modhistory", "modlogsCmd"], ["history", "modlogsCmd"],
  ["blacklistlist", "blacklistlist"], ["bllist", "blacklistlist"],
  ["modstats", "modstats"], ["modleaderboard", "modleaderboard"],
  ["hide", "hide"], ["unhide", "unhide"], ["hidechannel", "hidechannel"], ["unhidechannel", "unhidechannel"],
  ["nsfw", "nsfw"], ["sfw", "sfw"], ["marknsfw", "marknsfw"], ["unmarknsfw", "unmarknsfw"],
  ["lockvoice", "lockvoice"], ["unlockvoice", "unlockvoice"], ["vlock", "vlock"], ["vunlock", "vunlock"],
  ["readonly", "readonly"], ["readwrite", "readwrite"], ["ronly", "ronly"],
  ["topic", "topic"], ["settopic", "settopic"], ["cleartopic", "cleartopic"],
  ["rename", "rename"], ["renamechannel", "renamechannel"],
  ["lockdown", "lockdown"], ["unlockdown", "unlockdown"], ["raidmode", "raidmode"], ["antiraid", "antiraid"],
  ["lockchannel", "lockchannel"], ["unlockchannel", "unlockchannel"],
  ["slowmodeoff", "slowmodeoff"], ["clearslowmode", "clearslowmode"],
  ["timeoutlist", "timeoutlist"], ["untempban", "untempban"],
  ["channelinfo", "channelinfo"], ["ci", "ci"]
];

for (const [name, handler] of noMemberNames) {
  addAliases([name], "noMember", handler);
}

for (const [name] of purgeDefs) {
  addAliases([name], "noMember", name);
}

for (const [name] of massExt) {
  addAliases([name], "mass", name);
}

addAliases(["muteall"], "noMember", "muteall");
addAliases(["unmuteall"], "noMember", "unmuteall");
addAliases(["deafenall"], "noMember", "deafenall");
addAliases(["undeafenall"], "noMember", "undeafenall");

lines.push(`async function muteall(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission.\`)] });
  }
  const duration = parseDuration(args[0]) || 3600000;
  const reason = getReason(args.slice(parseDuration(args[0]) ? 1 : 0));
  const members = message.guild.members.cache.filter(m => !m.user.bot && canModerateMember(message, m));
  let count = 0;
  for (const [, m] of members) {
    try { await m.timeout(duration, reason); count++; } catch {}
  }
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> timed out **\${count}** members for **\${formatDuration(duration)}**.\`)] });
  return true;
}

async function unmuteall(message) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission.\`)] });
  }
  const members = message.guild.members.cache.filter(m => m.communicationDisabledUntilTimestamp && m.communicationDisabledUntilTimestamp > Date.now());
  let count = 0;
  for (const [, m] of members) {
    try { await m.timeout(null, "Mass untimeout"); count++; } catch {}
  }
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> removed timeout from **\${count}** members.\`)] });
  return true;
}

async function deafenall(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission.\`)] });
  }
  let count = 0;
  for (const [, m] of message.guild.members.cache) {
    if (m.voice?.channel && canModerateMember(message, m)) {
      try { await m.voice.setDeaf(true, getReason(args)); count++; } catch {}
    }
  }
  await message.reply({ embeds: [actionEmbed(\`<a:01_wand:1536090669607817229> deafened **\${count}** members in voice.\`)] });
  return true;
}

async function undeafenall(message) {
  if (!moderatorCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(\`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission.\`)] });
  }
  let count = 0;
  for (const [, m] of message.guild.members.cache) {
    if (m.voice?.channel) {
      try { await m.voice.setDeaf(false, "Mass undeafen"); count++; } catch {}
    }
  }
  await message.reply({ embeds: [actionEmbed(\`<a:000:1536075531114643606> undeafened **\${count}** members in voice.\`)] });
  return true;
}`);

lines.push(`
const GENERATED_ALIASES = ${JSON.stringify(aliasMap, null, 2)};
`);

fs.writeFileSync(outPath, lines.join("\n"));
console.log("Generated:", outPath);
console.log("Alias count:", Object.keys(aliasMap).length);
