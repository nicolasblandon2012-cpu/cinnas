
// ─────────────────────────────────────
// EXTRA DATA STORES
// ─────────────────────────────────────

const modlogsPath = path.join(dataPath, "modlogs.json");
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
});

// ─────────────────────────────────────
// EXTRA HELPERS
// ─────────────────────────────────────

function guildKey(message) {
  return message.guild.id;
}

function userKey(guildId, userId) {
  return `${guildId}:${userId}`;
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
  const mention = value.match(/^<#(\d+)>$/);

  if (mention) {
    const channel =
      message.guild.channels.cache.get(
        mention[1]
      );

    return channel?.isVoiceBased?.()
      ? channel
      : null;
  }

  if (/^\d{17,20}$/.test(value)) {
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
}

// ─────────────────────────────────────
// HACKBAN
// ─────────────────────────────────────

async function hackban(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  const userId = args[0];

  if (!userId || !/^\d{17,20}$/.test(userId)) {
    return targetError(message, "hackban <userID> [reason]");
  }

  const reason = getReason(args.slice(1));

  const banInfo = await message.guild.bans.fetch(userId).catch(() => null);

  if (banInfo) {
    return message.reply({
      embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that user is already banned.`)]
    });
  }

  await message.guild.members.ban(userId, { reason });
  logModAction(message, "hackban", userId, reason);

  await message.reply({
    embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully banned **${userId}**.

<:1h_z_0:1536099399652999279> reason : ${reason}`)]
  });

  return true;
}

// ─────────────────────────────────────
// SHADOWBAN
// ─────────────────────────────────────

async function shadowban(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "shadowban <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  await safeDM(member.user, dmEmbed("banned", reason, message.author));
  await member.ban({ reason });
  logModAction(message, "ban", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully banned ${member.user.tag}.\n\n<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// BANINFO
// ─────────────────────────────────────

async function baninfo(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  const userId = member?.id || args[0];

  if (!userId || !/^\d{17,20}$/.test(userId)) {
    return targetError(message, "baninfo <userID>");
  }

  const banInfo = await message.guild.bans.fetch(userId).catch(() => null);

  if (!banInfo) {
    return message.reply({
      embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that user is not banned.`)]
    });
  }

  await message.reply({
    embeds: [actionEmbed(
      `<a:1h_v_exclamationmark:1536099391503335424> ban info for **${banInfo.user.tag}**

` +
      `<:1h_z_0:1536099399652999279> user id : ${banInfo.user.id}
` +
      `<:1h_z_1:1536099402895073443> reason : ${banInfo.reason || "No reason provided"}`
    )]
  });

  return true;
}

// ─────────────────────────────────────
// KICKBOT
// ─────────────────────────────────────

async function kickbot(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.KickMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.KickMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "kickbot <user> [reason]");
  if (def.botOnly && !member.user.bot) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that member is not a bot.`)] });
  }
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  await safeDM(member.user, dmEmbed("kicked", reason, message.author));
  await member.kick(reason);
  logModAction(message, "kick", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully kicked ${member.user.tag}.\n\n<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// BANBOT
// ─────────────────────────────────────

async function banbot(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "banbot <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  await safeDM(member.user, dmEmbed("banned", reason, message.author));
  await member.ban({ reason });
  logModAction(message, "ban", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully banned ${member.user.tag}.\n\n<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// VMUTE
// ─────────────────────────────────────

async function vmute(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.MuteMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.MuteMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "vmute <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  if (!member.voice?.channel) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that member is not in a voice channel.`)] });
  }
  const reason = getReason(args);
  await member.voice.setMute(true, reason);
  logModAction(message, "vmute", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully server muted ${member.user.tag}.

<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// VUNMUTE
// ─────────────────────────────────────

async function vunmute(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.MuteMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.MuteMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "vunmute <user>");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  await member.voice.setMute(false, "Voice unmute").catch(() => null);
  logModAction(message, "vunmute", member.id, "Voice unmute");
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully server unmuted ${member.user.tag}.`)] });
  return true;
}

// ─────────────────────────────────────
// DEAFEN
// ─────────────────────────────────────

async function deafen(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "deafen <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  if (!member.voice?.channel) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that member is not in a voice channel.`)] });
  }
  const reason = getReason(args);
  await member.voice.setDeaf(true, reason);
  logModAction(message, "deafen", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully deafened ${member.user.tag}.

<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// UNDEAFEN
// ─────────────────────────────────────

async function undeafen(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "undeafen <user>");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  await member.voice.setDeaf(false, "Undeafen").catch(() => null);
  logModAction(message, "undeafen", member.id, "Undeafen");
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully undeafened ${member.user.tag}.`)] });
  return true;
}

// ─────────────────────────────────────
// DISCONNECT
// ─────────────────────────────────────

async function disconnect(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.MoveMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.MoveMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "disconnect <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  if (!member.voice?.channel) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that member is not in a voice channel.`)] });
  }
  const reason = getReason(args);
  await member.voice.disconnect(reason);
  logModAction(message, "disconnect", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully disconnected ${member.user.tag}.

<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// MOVE
// ─────────────────────────────────────

async function move(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.MoveMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.MoveMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "move <user> <channel> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  if (!member.voice?.channel) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that member is not in a voice channel.`)] });
  }
  const channel = resolveVoiceChannel(message, args[0]);
  if (!channel) return targetError(message, "move <user> <channel> [reason]");
  const reason = getReason(args.slice(1));
  await member.voice.setChannel(channel, reason);
  logModAction(message, "move", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully moved ${member.user.tag} to ${channel}.

<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// JAIL
// ─────────────────────────────────────

async function jail(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "jail <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const role = getJailRole(message);
  if (!role) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> jail role is not configured. use ${PREFIX}setjailrole <role>`)] });
  }
  const reason = getReason(args);
  const key = userKey(message.guild.id, member.id);
  if (!roleBackups[key]) roleBackups[key] = member.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.id);
  await member.roles.set([role.id], reason);
  logModAction(message, "jail", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully jailed ${member}.

<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  saveJSON(roleBackupPath, roleBackups);
  return true;
}

// ─────────────────────────────────────
// UNJAIL
// ─────────────────────────────────────

async function unjail(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "unjail <user>");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const key = userKey(message.guild.id, member.id);
  const backup = roleBackups[key] || [];
  await member.roles.set(backup, "Unjail");
  delete roleBackups[key];
  saveJSON(roleBackupPath, roleBackups);
  logModAction(message, "unjail", member.id, "Unjail");
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully released ${member} from jail.`)] });
  return true;
}

// ─────────────────────────────────────
// QUARANTINE
// ─────────────────────────────────────

async function quarantine(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "quarantine <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const role = getQuarantineRole(message);
  if (!role) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> quarantine role is not configured. use ${PREFIX}setqrole <role>`)] });
  }
  const reason = getReason(args);
  await member.roles.add(role, reason);
  logModAction(message, "quarantine", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully quarantined ${member}.

<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// UNQUARANTINE
// ─────────────────────────────────────

async function unquarantine(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "unquarantine <user>");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const role = getQuarantineRole(message);
  if (!role) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> quarantine role is not configured.`)] });
  }
  await member.roles.remove(role, "Unquarantine");
  logModAction(message, "unquarantine", member.id, "Unquarantine");
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully removed quarantine from ${member}.`)] });
  return true;
}

// ─────────────────────────────────────
// BLACKLIST
// ─────────────────────────────────────

async function blacklist(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "blacklist <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  const store = ensureGuildStore(modblacklist, message.guild.id);
  store[member.id] = { reason, moderatorId: message.author.id, createdAt: Date.now() };
  saveJSON(blacklistPath, modblacklist);
  logModAction(message, "blacklist", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully blacklisted ${member}.

<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// UNBLACKLIST
// ─────────────────────────────────────

async function unblacklist(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "unblacklist <user>");
  const store = ensureGuildStore(modblacklist, message.guild.id);
  if (!store[member.id]) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that member is not blacklisted.`)] });
  }
  delete store[member.id];
  saveJSON(blacklistPath, modblacklist);
  logModAction(message, "unblacklist", member.id, "Removed from blacklist");
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully removed ${member} from the blacklist.`)] });
  return true;
}

// ─────────────────────────────────────
// NOTE
// ─────────────────────────────────────

async function note(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "note <user> <text>");
  const text = getReason(args);
  if (text === "No reason provided") return targetError(message, "note <user> <text>");
  const store = ensureGuildStore(modnotes, message.guild.id);
  if (!store[member.id]) store[member.id] = [];
  store[member.id].push({ id: Date.now().toString(), text, moderatorId: message.author.id, createdAt: Date.now() });
  saveJSON(notesPath, modnotes);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> added a mod note for ${member}.

<:1h_z_0:1536099399652999279> note : ${text}`)] });
  return true;
}

// ─────────────────────────────────────
// NOTES
// ─────────────────────────────────────

async function notes(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "notes <user>");
  const list = (ensureGuildStore(modnotes, message.guild.id)[member.id]) || [];
  if (!list.length) {
    return message.reply({ embeds: [actionEmbed(`<a:s4_ribbon:1536105740396400641> ${member} has no mod notes.`)] });
  }
  const formatted = list.map((n, i) => `**${i + 1}.** ${n.text}\n-# moderator : <@${n.moderatorId}>`).join("\n\n");
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> mod notes for ${member}\n\n${formatted}`)] });
  return true;
}

// ─────────────────────────────────────
// REMOVENOTE
// ─────────────────────────────────────

async function removenote(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "removenote <user> <number>");
  const number = Number(args.find(a => /^\d+$/.test(a)));
  if (!number) return targetError(message, "removenote <user> <number>");
  const store = ensureGuildStore(modnotes, message.guild.id);
  const list = store[member.id] || [];
  if (number < 1 || number > list.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that note does not exist.`)] });
  }
  const removed = list.splice(number - 1, 1)[0];
  store[member.id] = list;
  saveJSON(notesPath, modnotes);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> removed note **#${number}** from ${member}.\n\n<:1h_z_0:1536099399652999279> note : ${removed.text}`)] });
  return true;
}

// ─────────────────────────────────────
// CLEARNOTES
// ─────────────────────────────────────

async function clearnotes(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "clearnotes <user>");
  const store = ensureGuildStore(modnotes, message.guild.id);
  const amount = (store[member.id] || []).length;
  store[member.id] = [];
  saveJSON(notesPath, modnotes);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> cleared **${amount}** mod notes from ${member}.`)] });
  return true;
}

// ─────────────────────────────────────
// STRIKE
// ─────────────────────────────────────

async function strike(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "strike <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  const store = ensureGuildStore(strikes, message.guild.id);
  if (!store[member.id]) store[member.id] = [];
  store[member.id].push({ id: Date.now().toString(), reason, moderatorId: message.author.id, createdAt: Date.now() });
  saveJSON(strikesPath, strikes);
  logModAction(message, "strike", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> added a strike to ${member}.\n\n<:1h_z_0:1536099399652999279> reason : ${reason}\n<:1h_z_1:1536099402895073443> strikes : **${store[member.id].length}**`)] });
  return true;
}

// ─────────────────────────────────────
// STRIKES
// ─────────────────────────────────────

async function strikes(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "strikes <user>");
  const list = (ensureGuildStore(strikes, message.guild.id)[member.id]) || [];
  if (!list.length) {
    return message.reply({ embeds: [actionEmbed(`<a:s4_ribbon:1536105740396400641> ${member} has no strikes.`)] });
  }
  const formatted = list.map((s, i) => `**${i + 1}.** ${s.reason}\n-# moderator : <@${s.moderatorId}>`).join("\n\n");
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> strikes for ${member}\n\n${formatted}`)] });
  return true;
}

// ─────────────────────────────────────
// REMOVESTRIKE
// ─────────────────────────────────────

async function removestrike(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "removestrike <user> <number>");
  const number = Number(args.find(a => /^\d+$/.test(a)));
  if (!number) return targetError(message, "removestrike <user> <number>");
  const store = ensureGuildStore(strikes, message.guild.id);
  const list = store[member.id] || [];
  if (number < 1 || number > list.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that strike does not exist.`)] });
  }
  const removed = list.splice(number - 1, 1)[0];
  store[member.id] = list;
  saveJSON(strikesPath, strikes);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> removed strike **#${number}** from ${member}.\n\n<:1h_z_0:1536099399652999279> reason : ${removed.reason}`)] });
  return true;
}

// ─────────────────────────────────────
// CLEARSTRIKES
// ─────────────────────────────────────

async function clearstrikes(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "clearstrikes <user>");
  const store = ensureGuildStore(strikes, message.guild.id);
  const amount = (store[member.id] || []).length;
  store[member.id] = [];
  saveJSON(strikesPath, strikes);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> cleared **${amount}** strikes from ${member}.`)] });
  return true;
}

// ─────────────────────────────────────
// WHOIS
// ─────────────────────────────────────

async function whois(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "whois <user>");
  const userWarns = warns[member.id]?.length || 0;
  const userStrikes = (ensureGuildStore(strikes, message.guild.id)[member.id] || []).length;
  const isBlacklisted = !!(ensureGuildStore(modblacklist, message.guild.id)[member.id]);
  const timeoutUntil = member.communicationDisabledUntilTimestamp;
  await message.reply({ embeds: [actionEmbed(
    `<a:1h_v_exclamationmark:1536099391503335424> member info for ${member}\n\n` +
    `<:1h_z_0:1536099399652999279> id : ${member.id}\n` +
    `<:1h_z_1:1536099402895073443> joined : <t:${Math.floor(member.joinedTimestamp / 1000)}:R>\n` +
    `-# warnings : **${userWarns}** | strikes : **${userStrikes}** | blacklisted : **${isBlacklisted ? "yes" : "no"}**\n` +
    (timeoutUntil && timeoutUntil > Date.now() ? `-# timeout expires : <t:${Math.floor(timeoutUntil / 1000)}:R>\n` : "")
  )] });
  return true;
}

// ─────────────────────────────────────
// ROLEINFO
// ─────────────────────────────────────

async function roleinfo(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "roleinfo <role>");
  await message.reply({ embeds: [actionEmbed(
    `<a:1h_v_exclamationmark:1536099391503335424> role info for **${role.name}**\n\n` +
    `<:1h_z_0:1536099399652999279> id : ${role.id}\n` +
    `<:1h_z_1:1536099402895073443> members : **${role.members.size}**\n` +
    `-# color : ${role.hexColor} | position : **${role.position}**`
  )] });
  return true;
}

// ─────────────────────────────────────
// ROLES
// ─────────────────────────────────────

async function roles(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "roles <user>");
  const roleList = member.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.name).join(", ") || "none";
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> roles for ${member}\n\n> ${roleList}`)] });
  return true;
}

// ─────────────────────────────────────
// PERMISSIONS
// ─────────────────────────────────────

async function permissions(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "permissions <user>");
  const perms = member.permissions.toArray().slice(0, 20).join(", ") || "none";
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> permissions for ${member}\n\n> ${perms}`)] });
  return true;
}

// ─────────────────────────────────────
// WARNSCOUNT
// ─────────────────────────────────────

async function warnscount(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "warnscount <user>");
  const count = (warns[member.id] || []).length;
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> ${member} has **${count}** warning(s).`)] });
  return true;
}

// ─────────────────────────────────────
// STRIP
// ─────────────────────────────────────

async function strip(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "strip <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const key = userKey(message.guild.id, member.id);
  roleBackups[key] = member.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.id);
  saveJSON(roleBackupPath, roleBackups);
  const reason = getReason(args);
  await member.roles.set([], reason);
  logModAction(message, "strip", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> stripped all roles from ${member}.\n\n<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// RESTORE
// ─────────────────────────────────────

async function restore(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "restore <user>");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const key = userKey(message.guild.id, member.id);
  const backup = roleBackups[key];
  if (!backup?.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no saved roles found for ${member}.`)] });
  }
  await member.roles.set(backup, "Restore roles");
  delete roleBackups[key];
  saveJSON(roleBackupPath, roleBackups);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> restored roles for ${member}.`)] });
  return true;
}

// ─────────────────────────────────────
// FORCENICK
// ─────────────────────────────────────

async function forcenick(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageNicknames)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageNicknames)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }return nick(message, member, args);
}

// ─────────────────────────────────────
// TOGGLEROLE
// ─────────────────────────────────────

async function togglerole(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "togglerole <user> <role>");
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "togglerole <user> <role>");
  if (member.roles.cache.has(role.id)) return removeRole(message, member, args);
  return addRole(message, member, args);
}

// ─────────────────────────────────────
// EXTENDTIMEOUT
// ─────────────────────────────────────

async function extendtimeout(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "extendtimeout <user> <10m> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const extra = parseDuration(args[0]);
  if (!extra) return targetError(message, "extendtimeout <user> <10m> [reason]");
  const current = member.communicationDisabledUntilTimestamp || Date.now();
  const base = Math.max(current, Date.now());
  const reason = getReason(args.slice(1));
  await member.timeout(base + extra - Date.now(), reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> extended timeout for ${member.user.tag} by **${formatDuration(extra)}**.`)] });
  return true;
}

// ─────────────────────────────────────
// REDUCETIMEOUT
// ─────────────────────────────────────

async function reducetimeout(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "reducetimeout <user> <10m>");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reduce = parseDuration(args[0]);
  if (!reduce) return targetError(message, "reducetimeout <user> <10m>");
  const current = member.communicationDisabledUntilTimestamp;
  if (!current || current <= Date.now()) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> that member is not timed out.`)] });
  }
  const remaining = current - Date.now() - reduce;
  await member.timeout(remaining > 0 ? remaining : null, "Timeout reduced");
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> reduced timeout for ${member.user.tag} by **${formatDuration(reduce)}**.`)] });
  return true;
}

// ─────────────────────────────────────
// PERMAMUTE
// ─────────────────────────────────────

async function permamute(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "permamute <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  await member.timeout(28 * 24 * 60 * 60 * 1000, reason);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> successfully permamuted ${member.user.tag}.\n\n<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// FREEZE
// ─────────────────────────────────────

async function freeze(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "freeze <user> [reason]");
  if (!canModerateMember(message, member)) return hierarchyError(message);
  const reason = getReason(args);
  const key = userKey(message.guild.id, member.id);
  if (!roleBackups[key]) roleBackups[key] = member.roles.cache.filter(r => r.id !== message.guild.id).map(r => r.id);
  saveJSON(roleBackupPath, roleBackups);
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> froze role changes for ${member}.\n\n<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// UNFREEZE
// ─────────────────────────────────────

async function unfreeze(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "unfreeze <user>");
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> unfroze role tracking for ${member}.`)] });
  return true;
}

// ─────────────────────────────────────
// VERIFY
// ─────────────────────────────────────

async function verify(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "verify <user> <role>");
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "verify <user> <role>");
  await member.roles.add(role, "Verified");
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> verified ${member} with **${role.name}**.`)] });
  return true;
}

// ─────────────────────────────────────
// UNVERIFY
// ─────────────────────────────────────

async function unverify(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  if (!member) return targetError(message, "unverify <user> <role>");
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "unverify <user> <role>");
  await member.roles.remove(role, "Unverified");
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> removed verification role **${role.name}** from ${member}.`)] });
  return true;
}

// ─────────────────────────────────────
// REPORT
// ─────────────────────────────────────

async function report(message, member, args) {
  if (!member) return targetError(message, "report <user> <reason>");
  const reason = getReason(args);
  logModAction(message, "report", member.id, reason);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> report submitted for ${member}.\n\n<:1h_z_0:1536099399652999279> reason : ${reason}`)] });
  return true;
}

// ─────────────────────────────────────
// SETJAILROLE
// ─────────────────────────────────────

async function setjailrole(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.Administrator)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.Administrator)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "setjailrole <role>");
  modconfig.jailRoleId = role.id;
  saveJSON(modConfigPath, modconfig);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> jail role set to **${role.name}**.`)] });
  return true;
}

// ─────────────────────────────────────
// SETQROLE
// ─────────────────────────────────────

async function setqrole(message, member, args) {
  if (!moderatorCan(message, PermissionFlagsBits.Administrator)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!botCan(message, PermissionFlagsBits.Administrator)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> I don't have the required permissions.`)] });
  }
  const role = resolveRole(message, args.join(" "));
  if (!role) return targetError(message, "setqrole <role>");
  modconfig.quarantineRoleId = role.id;
  saveJSON(modConfigPath, modconfig);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> quarantine role set to **${role.name}**.`)] });
  return true;
}

// ─────────────────────────────────────
// MODLOGS
// ─────────────────────────────────────

async function modlogsCmd(message) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to view mod logs.`)] });
  }
  const entries = modlogs[message.guild.id] || [];
  if (!entries.length) {
    return message.reply({ embeds: [actionEmbed(`<a:s4_ribbon:1536105740396400641> no mod logs found.`)] });
  }
  const list = entries.slice(-15).reverse().map((e, i) => `**${i + 1}.** ${e.action} — <@${e.targetId}>\n-# by <@${e.moderatorId}> • ${e.reason}`).join("\n\n");
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> recent mod logs\n\n${list}`)] });
  return true;
}
async function blacklistlist(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const store = ensureGuildStore(modblacklist, message.guild.id);
  const ids = Object.keys(store);
  if (!ids.length) return message.reply({ embeds: [actionEmbed(`<a:s4_ribbon:1536105740396400641> blacklist is empty.`)] });
  const list = ids.slice(0, 25).map((id, i) => `**${i + 1}.** <@${id}> — ${store[id].reason}`).join("\n");
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> blacklisted members : **${ids.length}**\n\n${list}`)] });
  return true;
}
async function modstats(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const entries = modlogs[message.guild.id] || [];
  const counts = {};
  for (const e of entries) counts[e.action] = (counts[e.action] || 0) + 1;
  const list = Object.entries(counts).map(([k, v]) => `> ${k} : **${v}**`).join("\n") || "> none";
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> moderation stats\n\n${list}`)] });
  return true;
}
async function modleaderboard(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const entries = modlogs[message.guild.id] || [];
  const counts = {};
  for (const e of entries) counts[e.moderatorId] = (counts[e.moderatorId] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, n], i) => `**${i + 1}.** <@${id}> — **${n}** actions`).join("\n") || "none";
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> moderator leaderboard\n\n${top}`)] });
  return true;
}
async function hide(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.permissionOverwrites) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { ViewChannel: false });
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully hid ${channel}.`)] });
  return true;
}
async function unhide(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.permissionOverwrites) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { ViewChannel: null });
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully unhid ${channel}.`)] });
  return true;
}
async function hidechannel(message, args) { return hide(message, args); }
async function unhidechannel(message, args) { return unhide(message, args); }
async function nsfw(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setNSFW) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  await channel.setNSFW(true);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> marked ${channel} as NSFW.`)] });
  return true;
}
async function sfw(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setNSFW) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  await channel.setNSFW(false);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> marked ${channel} as SFW.`)] });
  return true;
}
async function marknsfw(message, args) { return nsfw(message, args); }
async function unmarknsfw(message, args) { return sfw(message, args); }
async function lockvoice(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveVoiceChannel(message, args[0]) || (message.member.voice?.channel || null);
  if (!channel) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> voice channel not found.`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { Connect: false });
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> locked voice channel ${channel}.`)] });
  return true;
}
async function unlockvoice(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveVoiceChannel(message, args[0]) || (message.member.voice?.channel || null);
  if (!channel) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> voice channel not found.`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { Connect: null });
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> unlocked voice channel ${channel}.`)] });
  return true;
}
async function vlock(message, args) { return lockvoice(message, args); }
async function vunlock(message, args) { return unlockvoice(message, args); }
async function readonly(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.permissionOverwrites) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false, AddReactions: false });
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> set ${channel} to read-only.`)] });
  return true;
}
async function readwrite(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.permissionOverwrites) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  await channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: null, AddReactions: null });
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> restored write access in ${channel}.`)] });
  return true;
}
async function ronly(message, args) { return readonly(message, args); }
async function topic(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setTopic) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  const topic = getReason(/^(<#\d+>|\d{17,20})$/.test(args[0]) ? args.slice(1) : args);
  await channel.setTopic(topic === "No reason provided" ? null : topic);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> updated topic for ${channel}.`)] });
  return true;
}
async function settopic(message, args) { return topic(message, args); }
async function cleartopic(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setTopic) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  await channel.setTopic(null);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> cleared topic for ${channel}.`)] });
  return true;
}
async function rename(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel?.setName) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  const name = (/^(<#\d+>|\d{17,20})$/.test(args[0]) ? args.slice(1) : args).join("-").slice(0, 100);
  if (!name) return targetError(message, "rename [channel] <name>");
  await channel.setName(name);
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> renamed channel to **${name}**.`)] });
  return true;
}
async function renamechannel(message, args) { return rename(message, args); }
async function lockdown(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  await lock(message, args);
  return lockvoice(message, args);
}
async function unlockdown(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageChannels)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  await unlock(message, args);
  return unlockvoice(message, args);
}
async function raidmode(message, args) { return lockdown(message, args); }
async function antiraid(message, args) { return lockdown(message, args); }
async function lockchannel(message, args) { return lock(message, args); }
async function unlockchannel(message, args) { return unlock(message, args); }
async function slowmodeoff(message, args) { return slowmode(message, ["0", ...args]); }
async function clearslowmode(message, args) { return slowmode(message, ["0", ...args]); }
async function timeoutlist(message, args) { return muted(message); }
async function untempban(message, args) { return unban(message, args); }
async function channelinfo(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  const channel = resolveChannel(message, /^(<#\d+>|\d{17,20})$/.test(args[0]) ? args[0] : null);
  if (!channel) return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel not found.`)] });
  await message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> channel info for ${channel}\n\n<:1h_z_0:1536099399652999279> id : ${channel.id}\n<:1h_z_1:1536099402895073443> type : ${channel.type}`)] });
  return true;
}
async function ci(message, args) { return channelinfo(message, args); }
async function modlog(message, args) { return modlogsCmd(message); }
async function modlogs(message, args) { return modlogsCmd(message); }
async function cases(message, args) { return modlogsCmd(message); }
async function modhistory(message, args) { return modlogsCmd(message); }
async function history(message, args) { return modlogsCmd(message); }

// ─────────────────────────────────────
// PURGE VARIANTS
// ─────────────────────────────────────

async function purgeuser(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgeuser <1-100> [filter]");
  }
  let targetMember = null;
  if ("member" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgeuser <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("member" === "bot") return msg.author.bot;
    if ("member" === "human") return !msg.author.bot;
    if ("member" === "embeds") return msg.embeds.length > 0;
    if ("member" === "attachments") return msg.attachments.size > 0;
    if ("member" === "links") return /https?:\/\//i.test(msg.content);
    if ("member" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("member" === "stickers") return msg.stickers.size > 0;
    if ("member" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("member" === "pins") return msg.pinned;
    if ("member" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}
async function purgebots(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgebots <1-100> [filter]");
  }
  let targetMember = null;
  if ("bot" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgebots <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("bot" === "bot") return msg.author.bot;
    if ("bot" === "human") return !msg.author.bot;
    if ("bot" === "embeds") return msg.embeds.length > 0;
    if ("bot" === "attachments") return msg.attachments.size > 0;
    if ("bot" === "links") return /https?:\/\//i.test(msg.content);
    if ("bot" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("bot" === "stickers") return msg.stickers.size > 0;
    if ("bot" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("bot" === "pins") return msg.pinned;
    if ("bot" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}
async function purgeembeds(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgeembeds <1-100> [filter]");
  }
  let targetMember = null;
  if ("embeds" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgeembeds <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("embeds" === "bot") return msg.author.bot;
    if ("embeds" === "human") return !msg.author.bot;
    if ("embeds" === "embeds") return msg.embeds.length > 0;
    if ("embeds" === "attachments") return msg.attachments.size > 0;
    if ("embeds" === "links") return /https?:\/\//i.test(msg.content);
    if ("embeds" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("embeds" === "stickers") return msg.stickers.size > 0;
    if ("embeds" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("embeds" === "pins") return msg.pinned;
    if ("embeds" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}
async function purgeattachments(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgeattachments <1-100> [filter]");
  }
  let targetMember = null;
  if ("attachments" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgeattachments <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("attachments" === "bot") return msg.author.bot;
    if ("attachments" === "human") return !msg.author.bot;
    if ("attachments" === "embeds") return msg.embeds.length > 0;
    if ("attachments" === "attachments") return msg.attachments.size > 0;
    if ("attachments" === "links") return /https?:\/\//i.test(msg.content);
    if ("attachments" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("attachments" === "stickers") return msg.stickers.size > 0;
    if ("attachments" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("attachments" === "pins") return msg.pinned;
    if ("attachments" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}
async function purgelinks(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgelinks <1-100> [filter]");
  }
  let targetMember = null;
  if ("links" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgelinks <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("links" === "bot") return msg.author.bot;
    if ("links" === "human") return !msg.author.bot;
    if ("links" === "embeds") return msg.embeds.length > 0;
    if ("links" === "attachments") return msg.attachments.size > 0;
    if ("links" === "links") return /https?:\/\//i.test(msg.content);
    if ("links" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("links" === "stickers") return msg.stickers.size > 0;
    if ("links" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("links" === "pins") return msg.pinned;
    if ("links" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}
async function purgehuman(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgehuman <1-100> [filter]");
  }
  let targetMember = null;
  if ("human" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgehuman <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("human" === "bot") return msg.author.bot;
    if ("human" === "human") return !msg.author.bot;
    if ("human" === "embeds") return msg.embeds.length > 0;
    if ("human" === "attachments") return msg.attachments.size > 0;
    if ("human" === "links") return /https?:\/\//i.test(msg.content);
    if ("human" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("human" === "stickers") return msg.stickers.size > 0;
    if ("human" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("human" === "pins") return msg.pinned;
    if ("human" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}
async function purgemedia(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgemedia <1-100> [filter]");
  }
  let targetMember = null;
  if ("media" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgemedia <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("media" === "bot") return msg.author.bot;
    if ("media" === "human") return !msg.author.bot;
    if ("media" === "embeds") return msg.embeds.length > 0;
    if ("media" === "attachments") return msg.attachments.size > 0;
    if ("media" === "links") return /https?:\/\//i.test(msg.content);
    if ("media" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("media" === "stickers") return msg.stickers.size > 0;
    if ("media" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("media" === "pins") return msg.pinned;
    if ("media" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}
async function purgestickers(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgestickers <1-100> [filter]");
  }
  let targetMember = null;
  if ("stickers" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgestickers <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("stickers" === "bot") return msg.author.bot;
    if ("stickers" === "human") return !msg.author.bot;
    if ("stickers" === "embeds") return msg.embeds.length > 0;
    if ("stickers" === "attachments") return msg.attachments.size > 0;
    if ("stickers" === "links") return /https?:\/\//i.test(msg.content);
    if ("stickers" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("stickers" === "stickers") return msg.stickers.size > 0;
    if ("stickers" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("stickers" === "pins") return msg.pinned;
    if ("stickers" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}
async function purgeemoji(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgeemoji <1-100> [filter]");
  }
  let targetMember = null;
  if ("emoji" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgeemoji <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("emoji" === "bot") return msg.author.bot;
    if ("emoji" === "human") return !msg.author.bot;
    if ("emoji" === "embeds") return msg.embeds.length > 0;
    if ("emoji" === "attachments") return msg.attachments.size > 0;
    if ("emoji" === "links") return /https?:\/\//i.test(msg.content);
    if ("emoji" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("emoji" === "stickers") return msg.stickers.size > 0;
    if ("emoji" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("emoji" === "pins") return msg.pinned;
    if ("emoji" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}
async function purgepins(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageMessages)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to purge messages.`)] });
  }
  const amount = Number(args[0]);
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
    return targetError(message, "purgepins <1-100> [filter]");
  }
  let targetMember = null;
  if ("pins" === "member") {
    targetMember = await getMember(message, args[1]);
    if (!targetMember) return targetError(message, "purgepins <1-100> <user>");
  }
  const deleted = await purgeFilter(message, amount, (msg) => {
    if (msg.author.id === message.client.user.id) return false;
    if ("pins" === "bot") return msg.author.bot;
    if ("pins" === "human") return !msg.author.bot;
    if ("pins" === "embeds") return msg.embeds.length > 0;
    if ("pins" === "attachments") return msg.attachments.size > 0;
    if ("pins" === "links") return /https?:\/\//i.test(msg.content);
    if ("pins" === "media") return msg.attachments.size > 0 || msg.embeds.length > 0;
    if ("pins" === "stickers") return msg.stickers.size > 0;
    if ("pins" === "emoji") return /<a?:\w+:\d+>|\p{Extended_Pictographic}/u.test(msg.content);
    if ("pins" === "pins") return msg.pinned;
    if ("pins" === "member") return msg.author.id === targetMember.id;
    return true;
  });
  const response = await message.channel.send({ embeds: [actionEmbed(`<a:000:1536075531114643606> successfully deleted **${deleted}** messages.`)] });
  setTimeout(() => response.delete().catch(() => {}), 5000);
  return true;
}

// ─────────────────────────────────────
// MASS EXTENSIONS
// ─────────────────────────────────────

async function massnick(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageNicknames)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massnick <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await nick(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("nick", success, failed, invalid)] });
  return true;
}
async function massdeafen(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massdeafen <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await deafen(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("deafen", success, failed, invalid)] });
  return true;
}
async function massundeafen(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massundeafen <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await undeafen(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("undeafen", success, failed, invalid)] });
  return true;
}
async function massvmute(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.MuteMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massvmute <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await vmute(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("vmute", success, failed, invalid)] });
  return true;
}
async function massvunmute(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.MuteMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massvunmute <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await vunmute(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("vunmute", success, failed, invalid)] });
  return true;
}
async function massdisconnect(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.MoveMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massdisconnect <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await disconnect(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("disconnect", success, failed, invalid)] });
  return true;
}
async function massjail(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massjail <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await jail(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("jail", success, failed, invalid)] });
  return true;
}
async function massunjail(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massunjail <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await unjail(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("unjail", success, failed, invalid)] });
  return true;
}
async function massquarantine(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massquarantine <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await quarantine(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("quarantine", success, failed, invalid)] });
  return true;
}
async function massunquarantine(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massunquarantine <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await unquarantine(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("unquarantine", success, failed, invalid)] });
  return true;
}
async function massblacklist(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massblacklist <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await blacklist(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("blacklist", success, failed, invalid)] });
  return true;
}
async function massunblacklist(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massunblacklist <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await unblacklist(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("unblacklist", success, failed, invalid)] });
  return true;
}
async function masstempban(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "masstempban <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await tempban(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("tempban", success, failed, invalid)] });
  return true;
}
async function massstrip(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ManageRoles)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massstrip <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await strip(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("strip", success, failed, invalid)] });
  return true;
}
async function massnote(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massnote <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await note(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("note", success, failed, invalid)] });
  return true;
}
async function massstrike(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "massstrike <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await strike(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("strike", success, failed, invalid)] });
  return true;
}
async function kickbots(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.KickMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "kickbots <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await kickbot(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("kickbots", success, failed, invalid)] });
  return true;
}
async function banbots(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.BanMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to use this command.`)] });
  }
  if (!args.length) return targetError(message, "banbots <user1, user2, ...> [args]");
  const { members, invalid } = await getMembers(message, args);
  if (!members.length) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> no valid members found.`)] });
  }
  const success = [];
  const failed = [];
  for (const member of members) {
    try {
      const ok = await banbot(message, member, args.filter(a => !/[,]|<@!?\d+>|^\d{17,20}$/.test(a)));
      if (ok) success.push(member.user.tag); else failed.push(member.user.tag);
    } catch { failed.push(member.user.tag); }
  }
  await message.reply({ embeds: [massSummaryEmbed("banbots", success, failed, invalid)] });
  return true;
}

// ─────────────────────────────────────
// COMMAND REGISTRY
// ─────────────────────────────────────

async function muteall(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission.`)] });
  }
  const duration = parseDuration(args[0]) || 3600000;
  const reason = getReason(args.slice(parseDuration(args[0]) ? 1 : 0));
  const members = message.guild.members.cache.filter(m => !m.user.bot && canModerateMember(message, m));
  let count = 0;
  for (const [, m] of members) {
    try { await m.timeout(duration, reason); count++; } catch {}
  }
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> timed out **${count}** members for **${formatDuration(duration)}**.`)] });
  return true;
}

async function unmuteall(message) {
  if (!moderatorCan(message, PermissionFlagsBits.ModerateMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission.`)] });
  }
  const members = message.guild.members.cache.filter(m => m.communicationDisabledUntilTimestamp && m.communicationDisabledUntilTimestamp > Date.now());
  let count = 0;
  for (const [, m] of members) {
    try { await m.timeout(null, "Mass untimeout"); count++; } catch {}
  }
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> removed timeout from **${count}** members.`)] });
  return true;
}

async function deafenall(message, args) {
  if (!moderatorCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission.`)] });
  }
  let count = 0;
  for (const [, m] of message.guild.members.cache) {
    if (m.voice?.channel && canModerateMember(message, m)) {
      try { await m.voice.setDeaf(true, getReason(args)); count++; } catch {}
    }
  }
  await message.reply({ embeds: [actionEmbed(`<a:01_wand:1536090669607817229> deafened **${count}** members in voice.`)] });
  return true;
}

async function undeafenall(message) {
  if (!moderatorCan(message, PermissionFlagsBits.DeafenMembers)) {
    return message.reply({ embeds: [actionEmbed(`<a:1h_v_exclamationmark:1536099391503335424> you don't have permission.`)] });
  }
  let count = 0;
  for (const [, m] of message.guild.members.cache) {
    if (m.voice?.channel) {
      try { await m.voice.setDeaf(false, "Mass undeafen"); count++; } catch {}
    }
  }
  await message.reply({ embeds: [actionEmbed(`<a:000:1536075531114643606> undeafened **${count}** members in voice.`)] });
  return true;
}

const GENERATED_ALIASES = {
  "hackban": {
    "type": "member",
    "handler": "hackban"
  },
  "forceban": {
    "type": "member",
    "handler": "hackban"
  },
  "shadowban": {
    "type": "member",
    "handler": "shadowban"
  },
  "permban": {
    "type": "member",
    "handler": "shadowban"
  },
  "permaban": {
    "type": "member",
    "handler": "shadowban"
  },
  "hardban": {
    "type": "member",
    "handler": "shadowban"
  },
  "baninfo": {
    "type": "member",
    "handler": "baninfo"
  },
  "banreason": {
    "type": "member",
    "handler": "baninfo"
  },
  "kickbot": {
    "type": "member",
    "handler": "kickbot"
  },
  "banbot": {
    "type": "member",
    "handler": "banbot"
  },
  "vmute": {
    "type": "member",
    "handler": "vmute"
  },
  "voicemute": {
    "type": "member",
    "handler": "vmute"
  },
  "vunmute": {
    "type": "member",
    "handler": "vunmute"
  },
  "voiceunmute": {
    "type": "member",
    "handler": "vunmute"
  },
  "deafen": {
    "type": "member",
    "handler": "deafen"
  },
  "deaf": {
    "type": "member",
    "handler": "deafen"
  },
  "vdeafen": {
    "type": "member",
    "handler": "deafen"
  },
  "undeafen": {
    "type": "member",
    "handler": "undeafen"
  },
  "undeaf": {
    "type": "member",
    "handler": "undeafen"
  },
  "vundeafen": {
    "type": "member",
    "handler": "undeafen"
  },
  "disconnect": {
    "type": "member",
    "handler": "disconnect"
  },
  "dc": {
    "type": "member",
    "handler": "disconnect"
  },
  "kickvc": {
    "type": "member",
    "handler": "disconnect"
  },
  "vckick": {
    "type": "member",
    "handler": "disconnect"
  },
  "voicekick": {
    "type": "member",
    "handler": "disconnect"
  },
  "move": {
    "type": "member",
    "handler": "move"
  },
  "moveuser": {
    "type": "member",
    "handler": "move"
  },
  "pull": {
    "type": "member",
    "handler": "move"
  },
  "drag": {
    "type": "member",
    "handler": "move"
  },
  "jail": {
    "type": "member",
    "handler": "jail"
  },
  "imprison": {
    "type": "member",
    "handler": "jail"
  },
  "unjail": {
    "type": "member",
    "handler": "unjail"
  },
  "release": {
    "type": "member",
    "handler": "unjail"
  },
  "quarantine": {
    "type": "member",
    "handler": "quarantine"
  },
  "isolate": {
    "type": "member",
    "handler": "quarantine"
  },
  "unquarantine": {
    "type": "member",
    "handler": "unquarantine"
  },
  "unisolate": {
    "type": "member",
    "handler": "unquarantine"
  },
  "blacklist": {
    "type": "member",
    "handler": "blacklist"
  },
  "bl": {
    "type": "member",
    "handler": "blacklist"
  },
  "unblacklist": {
    "type": "member",
    "handler": "unblacklist"
  },
  "unbl": {
    "type": "member",
    "handler": "unblacklist"
  },
  "note": {
    "type": "member",
    "handler": "note"
  },
  "addnote": {
    "type": "member",
    "handler": "note"
  },
  "notes": {
    "type": "member",
    "handler": "notes"
  },
  "viewnotes": {
    "type": "member",
    "handler": "notes"
  },
  "removenote": {
    "type": "member",
    "handler": "removenote"
  },
  "delnote": {
    "type": "member",
    "handler": "removenote"
  },
  "clearnotes": {
    "type": "member",
    "handler": "clearnotes"
  },
  "strike": {
    "type": "member",
    "handler": "strike"
  },
  "addstrike": {
    "type": "member",
    "handler": "strike"
  },
  "strikes": {
    "type": "member",
    "handler": "strikes"
  },
  "removestrike": {
    "type": "member",
    "handler": "removestrike"
  },
  "delstrike": {
    "type": "member",
    "handler": "removestrike"
  },
  "clearstrikes": {
    "type": "member",
    "handler": "clearstrikes"
  },
  "whois": {
    "type": "member",
    "handler": "whois"
  },
  "userinfo": {
    "type": "member",
    "handler": "whois"
  },
  "uinfo": {
    "type": "member",
    "handler": "whois"
  },
  "modinfo": {
    "type": "member",
    "handler": "whois"
  },
  "roleinfo": {
    "type": "member",
    "handler": "roleinfo"
  },
  "ri": {
    "type": "member",
    "handler": "roleinfo"
  },
  "roles": {
    "type": "member",
    "handler": "roles"
  },
  "memberroles": {
    "type": "member",
    "handler": "roles"
  },
  "permissions": {
    "type": "member",
    "handler": "permissions"
  },
  "perms": {
    "type": "member",
    "handler": "permissions"
  },
  "checkperms": {
    "type": "member",
    "handler": "permissions"
  },
  "warnscount": {
    "type": "member",
    "handler": "warnscount"
  },
  "wcount": {
    "type": "member",
    "handler": "warnscount"
  },
  "strip": {
    "type": "member",
    "handler": "strip"
  },
  "striproles": {
    "type": "member",
    "handler": "strip"
  },
  "restore": {
    "type": "member",
    "handler": "restore"
  },
  "restoreroles": {
    "type": "member",
    "handler": "restore"
  },
  "forcenick": {
    "type": "member",
    "handler": "forcenick"
  },
  "setnickname": {
    "type": "member",
    "handler": "forcenick"
  },
  "togglerole": {
    "type": "member",
    "handler": "togglerole"
  },
  "giverole": {
    "type": "member",
    "handler": "addRole"
  },
  "takerole": {
    "type": "member",
    "handler": "removeRole"
  },
  "extendtimeout": {
    "type": "member",
    "handler": "extendtimeout"
  },
  "reducetimeout": {
    "type": "member",
    "handler": "reducetimeout"
  },
  "tempmute": {
    "type": "member",
    "handler": "timeout"
  },
  "permamute": {
    "type": "member",
    "handler": "permamute"
  },
  "freeze": {
    "type": "member",
    "handler": "freeze"
  },
  "unfreeze": {
    "type": "member",
    "handler": "unfreeze"
  },
  "verify": {
    "type": "member",
    "handler": "verify"
  },
  "unverify": {
    "type": "member",
    "handler": "unverify"
  },
  "report": {
    "type": "member",
    "handler": "report"
  },
  "delwarn": {
    "type": "member",
    "handler": "unwarn"
  },
  "removewarn": {
    "type": "member",
    "handler": "unwarn"
  },
  "warnremove": {
    "type": "member",
    "handler": "unwarn"
  },
  "listwarns": {
    "type": "member",
    "handler": "warnings"
  },
  "softkick": {
    "type": "member",
    "handler": "kick"
  },
  "setnick": {
    "type": "member",
    "handler": "nick"
  },
  "setjailrole": {
    "type": "member",
    "handler": "setjailrole"
  },
  "setqrole": {
    "type": "member",
    "handler": "setqrole"
  },
  "setquarantinerole": {
    "type": "member",
    "handler": "setqrole"
  },
  "modlog": {
    "type": "noMember",
    "handler": "modlogsCmd"
  },
  "modlogs": {
    "type": "noMember",
    "handler": "modlogsCmd"
  },
  "cases": {
    "type": "noMember",
    "handler": "modlogsCmd"
  },
  "modhistory": {
    "type": "noMember",
    "handler": "modlogsCmd"
  },
  "history": {
    "type": "noMember",
    "handler": "modlogsCmd"
  },
  "blacklistlist": {
    "type": "noMember",
    "handler": "blacklistlist"
  },
  "bllist": {
    "type": "noMember",
    "handler": "blacklistlist"
  },
  "modstats": {
    "type": "noMember",
    "handler": "modstats"
  },
  "modleaderboard": {
    "type": "noMember",
    "handler": "modleaderboard"
  },
  "hide": {
    "type": "noMember",
    "handler": "hide"
  },
  "unhide": {
    "type": "noMember",
    "handler": "unhide"
  },
  "hidechannel": {
    "type": "noMember",
    "handler": "hidechannel"
  },
  "unhidechannel": {
    "type": "noMember",
    "handler": "unhidechannel"
  },
  "nsfw": {
    "type": "noMember",
    "handler": "nsfw"
  },
  "sfw": {
    "type": "noMember",
    "handler": "sfw"
  },
  "marknsfw": {
    "type": "noMember",
    "handler": "marknsfw"
  },
  "unmarknsfw": {
    "type": "noMember",
    "handler": "unmarknsfw"
  },
  "lockvoice": {
    "type": "noMember",
    "handler": "lockvoice"
  },
  "unlockvoice": {
    "type": "noMember",
    "handler": "unlockvoice"
  },
  "vlock": {
    "type": "noMember",
    "handler": "vlock"
  },
  "vunlock": {
    "type": "noMember",
    "handler": "vunlock"
  },
  "readonly": {
    "type": "noMember",
    "handler": "readonly"
  },
  "readwrite": {
    "type": "noMember",
    "handler": "readwrite"
  },
  "ronly": {
    "type": "noMember",
    "handler": "ronly"
  },
  "topic": {
    "type": "noMember",
    "handler": "topic"
  },
  "settopic": {
    "type": "noMember",
    "handler": "settopic"
  },
  "cleartopic": {
    "type": "noMember",
    "handler": "cleartopic"
  },
  "rename": {
    "type": "noMember",
    "handler": "rename"
  },
  "renamechannel": {
    "type": "noMember",
    "handler": "renamechannel"
  },
  "lockdown": {
    "type": "noMember",
    "handler": "lockdown"
  },
  "unlockdown": {
    "type": "noMember",
    "handler": "unlockdown"
  },
  "raidmode": {
    "type": "noMember",
    "handler": "raidmode"
  },
  "antiraid": {
    "type": "noMember",
    "handler": "antiraid"
  },
  "lockchannel": {
    "type": "noMember",
    "handler": "lockchannel"
  },
  "unlockchannel": {
    "type": "noMember",
    "handler": "unlockchannel"
  },
  "slowmodeoff": {
    "type": "noMember",
    "handler": "slowmodeoff"
  },
  "clearslowmode": {
    "type": "noMember",
    "handler": "clearslowmode"
  },
  "timeoutlist": {
    "type": "noMember",
    "handler": "timeoutlist"
  },
  "untempban": {
    "type": "noMember",
    "handler": "untempban"
  },
  "channelinfo": {
    "type": "noMember",
    "handler": "channelinfo"
  },
  "ci": {
    "type": "noMember",
    "handler": "ci"
  },
  "purgeuser": {
    "type": "noMember",
    "handler": "purgeuser"
  },
  "purgebots": {
    "type": "noMember",
    "handler": "purgebots"
  },
  "purgeembeds": {
    "type": "noMember",
    "handler": "purgeembeds"
  },
  "purgeattachments": {
    "type": "noMember",
    "handler": "purgeattachments"
  },
  "purgelinks": {
    "type": "noMember",
    "handler": "purgelinks"
  },
  "purgehuman": {
    "type": "noMember",
    "handler": "purgehuman"
  },
  "purgemedia": {
    "type": "noMember",
    "handler": "purgemedia"
  },
  "purgestickers": {
    "type": "noMember",
    "handler": "purgestickers"
  },
  "purgeemoji": {
    "type": "noMember",
    "handler": "purgeemoji"
  },
  "purgepins": {
    "type": "noMember",
    "handler": "purgepins"
  },
  "massnick": {
    "type": "mass",
    "handler": "massnick"
  },
  "massdeafen": {
    "type": "mass",
    "handler": "massdeafen"
  },
  "massundeafen": {
    "type": "mass",
    "handler": "massundeafen"
  },
  "massvmute": {
    "type": "mass",
    "handler": "massvmute"
  },
  "massvunmute": {
    "type": "mass",
    "handler": "massvunmute"
  },
  "massdisconnect": {
    "type": "mass",
    "handler": "massdisconnect"
  },
  "massjail": {
    "type": "mass",
    "handler": "massjail"
  },
  "massunjail": {
    "type": "mass",
    "handler": "massunjail"
  },
  "massquarantine": {
    "type": "mass",
    "handler": "massquarantine"
  },
  "massunquarantine": {
    "type": "mass",
    "handler": "massunquarantine"
  },
  "massblacklist": {
    "type": "mass",
    "handler": "massblacklist"
  },
  "massunblacklist": {
    "type": "mass",
    "handler": "massunblacklist"
  },
  "masstempban": {
    "type": "mass",
    "handler": "masstempban"
  },
  "massstrip": {
    "type": "mass",
    "handler": "massstrip"
  },
  "massnote": {
    "type": "mass",
    "handler": "massnote"
  },
  "massstrike": {
    "type": "mass",
    "handler": "massstrike"
  },
  "kickbots": {
    "type": "mass",
    "handler": "kickbots"
  },
  "banbots": {
    "type": "mass",
    "handler": "banbots"
  },
  "muteall": {
    "type": "noMember",
    "handler": "muteall"
  },
  "unmuteall": {
    "type": "noMember",
    "handler": "unmuteall"
  },
  "deafenall": {
    "type": "noMember",
    "handler": "deafenall"
  },
  "undeafenall": {
    "type": "noMember",
    "handler": "undeafenall"
  }
};
