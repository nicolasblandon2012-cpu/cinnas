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
  return (
    args.join(" ").trim() ||
    "No reason provided"
  );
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

function parseMembers(message, args) {
  const members = new Map();

  // Mentions
  for (const member of message.mentions.members.values()) {
    members.set(member.id, member);
  }

  // IDs / usernames / nicknames
  for (const input of args) {
    if (/^\d{17,20}$/.test(input)) {
      const member =
        message.guild.members.cache.get(input);

      if (member) {
        members.set(member.id, member);
      }

      continue;
    }

    const search =
      input.toLowerCase();

    const member =
      message.guild.members.cache.find(
        m =>
          m.user.username.toLowerCase() === search ||
          m.displayName.toLowerCase() === search ||
          m.user.tag.toLowerCase() === search
      );

    if (member) {
      members.set(member.id, member);
    }
  }

  return [...members.values()];
}

function canMassModerate(message, member) {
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

function getTargetArgs(args) {
  const targets = [];
  const reason = [];

  for (const arg of args) {
    if (
      /^<@!?\d{17,20}>$/.test(arg) ||
      /^\d{17,20}$/.test(arg)
    ) {
      targets.push(arg);
    } else {
      reason.push(arg);
    }
  }

  return {
    targets,
    reason
  };
}

// ─────────────────────────────────────
// MASS KICK
// ─────────────────────────────────────

async function masskick(message, args) {

  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.KickMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to mass kick members."
        )
      ]
    });

    return true;
  }

  if (
    !botCan(
      message,
      PermissionFlagsBits.KickMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I don't have permission to kick members."
        )
      ]
    });

    return true;
  }

  if (!args.length) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}masskick @user @user <reason>\``
        )
      ]
    });

    return true;
  }

  const {
    targets,
    reason: reasonArgs
  } = getTargetArgs(args);

  const members =
    parseMembers(
      message,
      targets
    );

  if (!members.length) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find any valid members."
        )
      ]
    });

    return true;
  }

  const reason =
    getReason(reasonArgs);

  const successful = [];
  const failed = [];

  for (const member of members) {

    if (
      !canMassModerate(
        message,
        member
      )
    ) {
      failed.push(member);
      continue;
    }

    await safeDM(
      member.user,
      actionEmbed(
        `<a:1h_v_exclamationmark:1536099391503335424> you have been **kicked** from the server.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}\n\n` +
        `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
      )
    );

    try {

      await member.kick(reason);

      addHistory(
        message.guild,
        member.id,
        "Mass kick",
        reason,
        message.author
      );

      successful.push(member);

    } catch {
      failed.push(member);
    }
  }

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:01_wand:1536090668579954739> successfully mass kicked **${successful.length}** member(s).\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}` +
        (
          failed.length
            ? `\n<:1h_z_1:1536099402895073443> failed : **${failed.length}**`
            : ""
        )
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// MASS BAN
// ─────────────────────────────────────

async function massban(message, args) {

  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.BanMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to mass ban members."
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

  if (!args.length) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}massban @user @user <reason>\``
        )
      ]
    });

    return true;
  }

  const {
    targets,
    reason: reasonArgs
  } = getTargetArgs(args);

  const members =
    parseMembers(
      message,
      targets
    );

  if (!members.length) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find any valid members."
        )
      ]
    });

    return true;
  }

  const reason =
    getReason(reasonArgs);

  const successful = [];
  const failed = [];

  for (const member of members) {

    if (
      !canMassModerate(
        message,
        member
      )
    ) {
      failed.push(member);
      continue;
    }

    await safeDM(
      member.user,
      actionEmbed(
        `<a:1h_v_exclamationmark:1536099391503335424> you have been **banned** from the server.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}\n\n` +
        `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
      )
    );

    try {

      await member.ban({
        reason
      });

      addHistory(
        message.guild,
        member.id,
        "Mass ban",
        reason,
        message.author
      );

      successful.push(member);

    } catch {
      failed.push(member);
    }
  }

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:01_wand:1536090668579954739> successfully mass banned **${successful.length}** member(s).\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}` +
        (
          failed.length
            ? `\n<:1h_z_1:1536099402895073443> failed : **${failed.length}**`
            : ""
        )
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// MASS TIMEOUT / JAIL
// ─────────────────────────────────────

async function massjail(message, args) {

  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.ModerateMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to mass jail members."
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

  const durationInput =
    args.shift();

  if (!durationInput) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}massjail <duration> @user @user <reason>\``
        )
      ]
    });

    return true;
  }

  const match =
    durationInput.match(
      /^(\d+)(s|m|h|d)$/i
    );

  if (!match) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> invalid duration. Use `10m`, `1h` or `1d`."
        )
      ]
    });

    return true;
  }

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

  if (
    duration >
    28 * 24 * 60 * 60 * 1000
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> the maximum timeout is 28 days."
        )
      ]
    });

    return true;
  }

  const {
    targets,
    reason: reasonArgs
  } = getTargetArgs(args);

  const members =
    parseMembers(
      message,
      targets
    );

  if (!members.length) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't find any valid members."
        )
      ]
    });

    return true;
  }

  const reason =
    getReason(reasonArgs);

  const successful = [];
  const failed = [];

  for (const member of members) {

    if (
      !canMassModerate(
        message,
        member
      )
    ) {
      failed.push(member);
      continue;
    }

    await safeDM(
      member.user,
      actionEmbed(
        `<a:1h_v_exclamationmark:1536099391503335424> you have been **jailed** for **${amount}${unit}**.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}\n\n` +
        `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
      )
    );

    try {

      await member.timeout(
        duration,
        reason
      );

      addHistory(
        message.guild,
        member.id,
        "Mass jail",
        reason,
        message.author
      );

      successful.push(member);

    } catch {
      failed.push(member);
    }
  }

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:01_wand:1536090668579954739> successfully mass jailed **${successful.length}** member(s) for **${amount}${unit}**.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}` +
        (
          failed.length
            ? `\n<:1h_z_1:1536099402895073443> failed : **${failed.length}**`
            : ""
        )
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleMass(message) {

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

    case "masskick":
      return masskick(
        message,
        args
      );

    case "massban":
      return massban(
        message,
        args
      );

    case "massjail":
      return massjail(
        message,
        args
      );

    case "massmute":
      return massjail(
        message,
        args
      );

    default:
      return false;
  }
}

module.exports = {
  handleMass
};