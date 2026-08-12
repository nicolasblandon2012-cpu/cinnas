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

function moderatorCan(message, permission) {
  return message.member.permissions.has(permission);
}

function botCan(message, permission) {
  return message.guild.members.me.permissions.has(permission);
}

function getReason(args) {
  return args.join(" ").trim() || "No reason provided";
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

  const search =
    input.toLowerCase();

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

  const amount =
    Number(match[1]);

  const unit =
    match[2].toLowerCase();

  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000
  };

  const duration =
    amount * multipliers[unit];

  // Discord timeout maximum: 28 days
  if (
    duration >
    28 * 24 * 60 * 60 * 1000
  ) {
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
// TIMEOUT
// ─────────────────────────────────────

async function timeout(message, args) {

  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to timeout members."
        )
      ]
    });

    return true;
  }

  if (
    !botCan(
      message,
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to timeout members."
        )
      ]
    });

    return true;
  }

  const target =
    args.shift();

  const durationInput =
    args.shift();

  if (
    !target ||
    !durationInput
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}timeout @user <time> <reason>\``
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
          "<a:1h_v_exclamationmark:1536099391503335424> invalid duration. Use `10s`, `10m`, `2h` or `7d`. Maximum is 28d."
        )
      ]
    });

    return true;
  }

  const member =
    await findMember(
      message,
      target
    );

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
          "<a:1h_v_exclamationmark:1536099391503335424> you cannot timeout this member."
        )
      ]
    });

    return true;
  }

  const reason =
    getReason(args);

  const formatted =
    formatDuration(duration);

  // DM BEFORE TIMEOUT
  await safeDM(
    member.user,
    actionEmbed(
      `<a:1h_v_exclamationmark:1536099391503335424> you have been **timed out** for **${formatted}**.\n\n` +
      `<:1h_z_0:1536099399652999279> reason : ${reason}\n\n` +
      `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
    )
  );

  try {

    await member.timeout(
      duration,
      reason
    );

  } catch (error) {

    console.error(
      "Timeout error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't timeout this member."
        )
      ]
    });

    return true;
  }

  addHistory(
    message.guild,
    member.id,
    `Timeout (${formatted})`,
    reason,
    message.author
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:01_wand:1536090669607817229> successfully timed out ${member} for **${formatted}**.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// MUTE
// ─────────────────────────────────────

async function mute(message, args) {
  return timeout(
    message,
    args
  );
}

// ─────────────────────────────────────
// UNTIMEOUT
// ─────────────────────────────────────

async function untimeout(message, args) {

  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to remove timeouts."
        )
      ]
    });

    return true;
  }

  if (
    !botCan(
      message,
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to remove timeouts."
        )
      ]
    });

    return true;
  }

  const target =
    args.shift();

  if (!target) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}untimeout @user\``
        )
      ]
    });

    return true;
  }

  const member =
    await findMember(
      message,
      target
    );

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

  try {

    await member.timeout(
      null,
      "Timeout removed"
    );

  } catch (error) {

    console.error(
      "Untimeout error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't remove this timeout."
        )
      ]
    });

    return true;
  }

  addHistory(
    message.guild,
    member.id,
    "Untimeout",
    "Timeout removed",
    message.author
  );

  // DM AFTER SUCCESS
  await safeDM(
    member.user,
    actionEmbed(
      `<a:000:1536075531114643606> your **timeout** has been removed.\n\n` +
      `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
    )
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:000:1536075531114643606> successfully removed the timeout from ${member}.`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// UNMUTE
// ─────────────────────────────────────

async function unmute(message, args) {
  return untimeout(
    message,
    args
  );
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleTimeouts(message) {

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

    case "timeout":
      return timeout(
        message,
        args
      );

    case "mute":
      return mute(
        message,
        args
      );

    case "untimeout":
      return untimeout(
        message,
        args
      );

    case "unmute":
      return unmute(
        message,
        args
      );

    default:
      return false;
  }
}

module.exports = {
  handleTimeouts
};