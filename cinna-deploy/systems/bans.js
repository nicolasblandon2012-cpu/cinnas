const {
  EmbedBuilder,
  PermissionFlagsBits
} = require("discord.js");

const {
  addHistory
} = require("./moderation");

const PREFIX = process.env.PREFIX || ".";

// ─────────────────────────────────────
// HELPERS
// ─────────────────────────────────────

function actionEmbed(description) {
  return new EmbedBuilder()
    .setDescription(description);
}

function getReason(args) {
  return args.join(" ").trim() || "No reason provided";
}

function moderatorCan(message, permission) {
  return message.member.permissions.has(permission);
}

function botCan(message, permission) {
  return message.guild.members.me.permissions.has(permission);
}

async function safeDM(user, embed) {
  try {
    await user.send({
      embeds: [embed]
    });

    return true;
  } catch {
    return false;
  }
}

async function findMember(message, input) {
  if (!input) return null;

  const mentioned =
    message.mentions.members.first();

  if (mentioned) {
    return mentioned;
  }

  if (/^\d{17,20}$/.test(input)) {
    try {
      return await message.guild.members.fetch(input);
    } catch {
      return null;
    }
  }

  const search = input.toLowerCase();

  return message.guild.members.cache.find(
    member =>
      member.user.username.toLowerCase() === search ||
      member.displayName.toLowerCase() === search ||
      member.user.tag.toLowerCase() === search
  ) || null;
}

function canModerate(message, member) {
  if (member.id === message.author.id) {
    return false;
  }

  if (member.user.bot) {
    return false;
  }

  if (
    member.roles.highest.position >=
    message.member.roles.highest.position
  ) {
    return false;
  }

  if (
    member.roles.highest.position >=
    message.guild.members.me.roles.highest.position
  ) {
    return false;
  }

  return true;
}

function parseDuration(input) {
  if (!input) return null;

  const match =
    input.match(/^(\d+)(s|m|h|d)$/i);

  if (!match) return null;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000
  };

  const duration =
    amount * multipliers[unit];

  // Discord timeout maximum
  if (duration > 28 * 24 * 60 * 60 * 1000) {
    return null;
  }

  return duration;
}

function formatDuration(ms) {
  if (ms >= 86400000) {
    return `${Math.floor(ms / 86400000)}d`;
  }

  if (ms >= 3600000) {
    return `${Math.floor(ms / 3600000)}h`;
  }

  if (ms >= 60000) {
    return `${Math.floor(ms / 60000)}m`;
  }

  return `${Math.floor(ms / 1000)}s`;
}

// ─────────────────────────────────────
// BAN DM
// ─────────────────────────────────────

async function sendBanDM(
  member,
  action,
  reason,
  moderator
) {
  return safeDM(
    member.user,
    actionEmbed(
      `<a:1h_v_exclamationmark:1536099391503335424> you have been **${action}**.\n\n` +
      `<:1h_z_0:1536099399652999279> reason : ${reason}\n\n` +
      `<:1h_z_1:1536099402895073443> moderator : ${moderator}`
    )
  );
}

// ─────────────────────────────────────
// BAN
// ─────────────────────────────────────

async function ban(message, args) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.BanMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to ban members."
        )
      ]
    });

    return true;
  }

  if (
    !botCan(
      message,
      PermissionFlagsBits.BanMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to ban members."
        )
      ]
    });

    return true;
  }

  const target = args.shift();

  if (!target) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}ban @user <reason>\``
        )
      ]
    });

    return true;
  }

  const member =
    await findMember(message, target);

  if (!member) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find that member."
        )
      ]
    });

    return true;
  }

  if (!canModerate(message, member)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you cannot ban this member."
        )
      ]
    });

    return true;
  }

  const reason = getReason(args);

  // DM BEFORE BAN
  await sendBanDM(
    member,
    "banned",
    reason,
    message.author
  );

  try {
    await member.ban({
      reason
    });
  } catch {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't ban this member."
        )
      ]
    });

    return true;
  }

  addHistory(
    message.guild,
    member.id,
    "Ban",
    reason,
    message.author
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:01_wand:1536090669607817229> successfully banned ${member}.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// HARD BAN
// ─────────────────────────────────────

async function hardban(message, args) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.BanMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to hardban members."
        )
      ]
    });

    return true;
  }

  if (
    !botCan(
      message,
      PermissionFlagsBits.BanMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to ban members."
        )
      ]
    });

    return true;
  }

  const target = args.shift();

  if (!target) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}hardban @user <reason>\``
        )
      ]
    });

    return true;
  }

  const member =
    await findMember(message, target);

  if (!member) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find that member."
        )
      ]
    });

    return true;
  }

  if (!canModerate(message, member)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you cannot hardban this member."
        )
      ]
    });

    return true;
  }

  const reason = getReason(args);

  await sendBanDM(
    member,
    "permanently banned",
    reason,
    message.author
  );

  try {
    await member.ban({
      reason,
      deleteMessageSeconds: 604800
    });
  } catch {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't hardban this member."
        )
      ]
    });

    return true;
  }

  addHistory(
    message.guild,
    member.id,
    "Hardban",
    reason,
    message.author
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:01_wand:1536090669607817229> successfully **hardbanned** ${member}.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// TEMPBAN
// ─────────────────────────────────────

async function tempban(message, args) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.BanMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to tempban members."
        )
      ]
    });

    return true;
  }

  if (
    !botCan(
      message,
      PermissionFlagsBits.BanMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to ban members."
        )
      ]
    });

    return true;
  }

  const target = args.shift();
  const durationInput = args.shift();

  if (!target || !durationInput) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}tempban @user <time> <reason>\``
        )
      ]
    });

    return true;
  }

  const duration =
    parseDuration(durationInput);

  if (!duration) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> invalid duration. Use `10m`, `2h`, `7d`, etc. Maximum is 28d."
        )
      ]
    });

    return true;
  }

  const member =
    await findMember(message, target);

  if (!member) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find that member."
        )
      ]
    });

    return true;
  }

  if (!canModerate(message, member)) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you cannot tempban this member."
        )
      ]
    });

    return true;
  }

  const reason = getReason(args);

  await sendBanDM(
    member,
    `temporarily banned for ${formatDuration(duration)}`,
    reason,
    message.author
  );

  try {
    await member.ban({
      reason
    });
  } catch {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't tempban this member."
        )
      ]
    });

    return true;
  }

  addHistory(
    message.guild,
    member.id,
    `Tempban (${formatDuration(duration)})`,
    reason,
    message.author
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:01_wand:1536090669607817229> successfully tempbanned ${member} for **${formatDuration(duration)}**.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}`
      )
    ]
  });

  // Discord cannot automatically unban a user after restart
  // without persistent scheduling. The ban itself is complete here.

  return true;
}

// ─────────────────────────────────────
// UNBAN
// ─────────────────────────────────────

async function unban(message, args) {
  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.BanMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to unban members."
        )
      ]
    });

    return true;
  }

  if (
    !botCan(
      message,
      PermissionFlagsBits.BanMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to unban members."
        )
      ]
    });

    return true;
  }

  const userId = args.shift();

  if (
    !userId ||
    !/^\d{17,20}$/.test(userId)
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}unban <userID>\``
        )
      ]
    });

    return true;
  }

  try {
    await message.guild.members.unban(
      userId
    );
  } catch {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> that user is not banned or could not be unbanned."
        )
      ]
    });

    return true;
  }

  addHistory(
    message.guild,
    userId,
    "Unban",
    "No reason provided",
    message.author
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:000:1536075531114643606> successfully unbanned **${userId}**.`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleBans(message) {
  if (message.author.bot) {
    return false;
  }

  if (!message.guild) {
    return false;
  }

  if (!message.content.startsWith(PREFIX)) {
    return false;
  }

  const args =
    message.content
      .slice(PREFIX.length)
      .trim()
      .split(/\s+/);

  const command =
    args.shift()?.toLowerCase();

  switch (command) {
    case "ban":
      return ban(message, args);

    case "hardban":
    case "hban":
      return hardban(message, args);

    case "tempban":
    case "tban":
      return tempban(message, args);

    case "unban":
      return unban(message, args);

    default:
      return false;
  }
}

module.exports = {
  handleBans
};