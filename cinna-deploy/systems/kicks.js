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

// ─────────────────────────────────────
// KICK
// ─────────────────────────────────────

async function kick(message, args) {

  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.KickMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to kick members."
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

  const target = args.shift();

  if (!target) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}kick @user <reason>\``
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
          "<a:1h_v_exclamationmark:1536099391503335424> you cannot kick this member."
        )
      ]
    });

    return true;
  }

  const reason =
    getReason(args);

  // DM BEFORE KICK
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

  } catch (error) {

    console.error(
      "Kick error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't kick this member."
        )
      ]
    });

    return true;
  }

  addHistory(
    message.guild,
    member.id,
    "Kick",
    reason,
    message.author
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:01_wand:1536090669607817229> successfully kicked ${member}.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// SOFTKICK
// ─────────────────────────────────────

async function softkick(message, args) {

  if (
    !moderatorCan(
      message,
      PermissionFlagsBits.KickMembers
    )
  ) {
    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> you don't have permission to softkick members."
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

  const target = args.shift();

  if (!target) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}softkick @user <reason>\``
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
          "<a:1h_v_exclamationmark:1536099391503335424> you cannot softkick this member."
        )
      ]
    });

    return true;
  }

  const reason =
    getReason(args);

  // DM BEFORE SOFTKICK
  await safeDM(
    member.user,
    actionEmbed(
      `<a:1h_v_exclamationmark:1536099391503335424> you have been **softkicked** from the server.\n\n` +
      `<:1h_z_0:1536099399652999279> reason : ${reason}\n\n` +
      `<:1h_z_1:1536099402895073443> moderator : ${message.author}`
    )
  );

  try {

    // Softkick = kick without deleting messages.
    await member.kick(reason);

  } catch (error) {

    console.error(
      "Softkick error:",
      error
    );

    await message.reply({
      embeds: [
        actionEmbed(
          "<a:1h_v_exclamationmark:1536099391503335424> I couldn't softkick this member."
        )
      ]
    });

    return true;
  }

  addHistory(
    message.guild,
    member.id,
    "Softkick",
    reason,
    message.author
  );

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:01_wand:1536090669607817229> successfully softkicked ${member}.\n\n` +
        `<:1h_z_0:1536099399652999279> reason : ${reason}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleKicks(message) {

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

    case "kick":
      return kick(
        message,
        args
      );

    case "softkick":
    case "skick":
      return softkick(
        message,
        args
      );

    default:
      return false;
  }
}

module.exports = {
  handleKicks
};